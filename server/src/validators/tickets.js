import { z } from 'zod';
import { categories, priorities, statuses } from '../models/ticket.js';
import { ApiError } from '../middleware/errors.js';

const status = z.enum(statuses);
const fields = {
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(3000),
  category: z.enum(categories),
  priority: z.enum(priorities),
};

export const newTicket = z.strictObject(fields);
export const ticketUpdate = z.strictObject({ ...fields, status }).partial().refine(
  (value) => Object.keys(value).length > 0,
  'Provide at least one field to update.',
);

function integerQuery(min, max) {
  return z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(min).max(max));
}

const listQuery = z.strictObject({
  q: z.string().trim().max(120).optional(),
  status: status.optional(),
  category: fields.category.optional(),
  priority: fields.priority.optional(),
  page: integerQuery(1, 10000).default(1),
  limit: integerQuery(1, 100).default(20),
});

export function validateTicketQuery(req, res, next) {
  const result = listQuery.safeParse(req.query);
  if (!result.success) {
    const fields = Object.fromEntries(result.error.issues.map((issue) => [
      issue.path.join('.') || 'query', issue.message,
    ]));
    return next(new ApiError(400, 'VALIDATION_ERROR', 'Check the query filters.', fields));
  }
  req.ticketQuery = result.data;
  next();
}

export function validateTicketId(req, res, next, id) {
  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return next(new ApiError(400, 'INVALID_TICKET_ID', 'Ticket ID must be a valid ObjectId.'));
  }
  next();
}

export function requireTicketVersion(req, res, next) {
  const header = req.get('If-Match');
  if (header === undefined) {
    return next(new ApiError(428, 'VERSION_REQUIRED', 'Send the ticket version in the If-Match header.'));
  }
  const match = /^"(0|[1-9]\d*)"$/.exec(header);
  if (!match || !Number.isSafeInteger(Number(match[1]))) {
    return next(new ApiError(400, 'INVALID_VERSION', 'If-Match must be a quoted ticket version.'));
  }
  req.ticketVersion = Number(match[1]);
  next();
}
