import { api } from './client';

export const ticketStatuses = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const ticketPriorities = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
export const ticketCategories = {
  hardware: 'Hardware', software: 'Software', network: 'Network', access: 'Access', other: 'Other',
};

const transitions = {
  open: ['in_progress'], in_progress: ['resolved'], resolved: ['closed', 'in_progress'], closed: [],
};

export function ticketActions(ticket, user) {
  const admin = user.role === 'admin';
  const ownOpen = ticket.createdBy === user.id && ticket.status === 'open';
  return {
    edit: admin ? ticket.status !== 'closed' : ownOpen,
    archive: admin || ownOpen,
    nextStatuses: admin ? transitions[ticket.status] : [],
  };
}

function versionHeader(version) {
  return { 'If-Match': '"' + version + '"' };
}

export async function createTicket(values) {
  const { data } = await api.post('/tickets', values);
  return data.ticket;
}

export async function updateTicket(ticket, values) {
  const { data } = await api.patch('/tickets/' + ticket._id, values, {
    headers: versionHeader(ticket.version),
  });
  return data.ticket;
}

export function archiveTicket(ticket) {
  return api.delete('/tickets/' + ticket._id, { headers: versionHeader(ticket.version) });
}
