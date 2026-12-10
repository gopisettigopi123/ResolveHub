import mongoose from 'mongoose';
import { ApiError } from '../middleware/errors.js';
import { statuses, Ticket } from '../models/ticket.js';

const transitions = {
  open: ['in_progress'],
  in_progress: ['resolved'],
  resolved: ['in_progress', 'closed'],
  closed: [],
};

function visibleTo(user) {
  const filter = { deletedAt: null };
  if (user.role !== 'admin') filter.createdBy = new mongoose.Types.ObjectId(user.id);
  return filter;
}

function activity(user, action, changes = [], at = new Date()) {
  return { actorId: user.id, action, changes, at };
}

function staleTicket() {
  return new ApiError(409, 'STALE_TICKET', 'This ticket changed. Reload it and try again.');
}

async function saveChange(ticket, event) {
  ticket.activity.push(event);
  try {
    // Optimistic concurrency makes the field edits and the activity append one versioned write.
    return await ticket.save();
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) throw staleTicket();
    throw error;
  }
}

export function ticketService(tickets = Ticket) {
  async function get(user, id) {
    const ticket = await tickets.findOne({ ...visibleTo(user), _id: id });
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.');
    return ticket;
  }

  return {
    get,

    create(user, input) {
      return tickets.create({ ...input, createdBy: user.id, activity: [activity(user, 'created')] });
    },

    async list(user, { page, limit, q, ...filters }) {
      const filter = { ...visibleTo(user), ...filters };
      if (q) {
        const escaped = q.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&');
        const literal = new RegExp(escaped, 'i');
        filter.$or = [{ title: literal }, { description: literal }];
      }
      const [items, total] = await Promise.all([
        tickets.find(filter).select('-activity').sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit).limit(limit).lean(),
        tickets.countDocuments(filter),
      ]);
      return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    },

    async update(user, id, version, input) {
      const ticket = await get(user, id);
      const admin = user.role === 'admin';
      if ((!admin && (ticket.status !== 'open' || input.status !== undefined)) || ticket.status === 'closed') {
        throw new ApiError(403, 'FORBIDDEN', 'You cannot make this change to the ticket.');
      }
      if (ticket.version !== version) throw staleTicket();

      const changes = Object.entries(input)
        .filter(([field, value]) => ticket[field] !== value)
        .map(([field, after]) => ({ field, before: ticket[field], after }));
      const statusChanged = changes.some(({ field }) => field === 'status');
      if (statusChanged && !transitions[ticket.status].includes(input.status)) {
        throw new ApiError(409, 'INVALID_STATUS_TRANSITION', 'That status change is not allowed.');
      }
      if (!changes.length) return ticket;

      ticket.set(input);
      return saveChange(ticket, activity(user, statusChanged ? 'status_changed' : 'updated', changes));
    },

    async archive(user, id, version) {
      const ticket = await get(user, id);
      if (user.role !== 'admin' && ticket.status !== 'open') {
        throw new ApiError(403, 'FORBIDDEN', 'You can only archive an open ticket.');
      }
      if (ticket.version !== version) throw staleTicket();

      const at = new Date();
      ticket.deletedAt = at;
      await saveChange(ticket, activity(user, 'archived', [
        { field: 'deletedAt', before: null, after: at },
      ], at));
    },

    async stats(user) {
      const rows = await tickets.aggregate([
        { $match: visibleTo(user) },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]);
      const byStatus = Object.fromEntries(statuses.map((status) => [status, 0]));
      for (const row of rows) byStatus[row._id] = row.count;
      return { total: rows.reduce((total, row) => total + row.count, 0), byStatus };
    },
  };
}
