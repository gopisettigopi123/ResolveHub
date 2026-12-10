import { ticketService } from '../services/tickets.js';

export function ticketController(tickets) {
  const service = ticketService(tickets);
  return {
    async create(req, res) {
      const ticket = await service.create(req.user, req.validatedBody);
      res.location('/api/v1/tickets/' + ticket.id).status(201).json({ ticket });
    },
    async list(req, res) {
      res.json(await service.list(req.user, req.ticketQuery));
    },
    async get(req, res) {
      res.json({ ticket: await service.get(req.user, req.params.id) });
    },
    async update(req, res) {
      const ticket = await service.update(req.user, req.params.id, req.ticketVersion, req.validatedBody);
      res.json({ ticket });
    },
    async archive(req, res) {
      await service.archive(req.user, req.params.id, req.ticketVersion);
      res.status(204).end();
    },
    async stats(req, res) {
      res.json(await service.stats(req.user));
    },
  };
}
