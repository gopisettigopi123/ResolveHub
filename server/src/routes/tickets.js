import { Router } from 'express';
import { ticketController } from '../controllers/tickets.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../validators/auth.js';
import {
  newTicket, requireTicketVersion, ticketUpdate, validateTicketId, validateTicketQuery,
} from '../validators/tickets.js';

export function ticketRoutes(env, users, tickets) {
  const router = Router();
  const controller = ticketController(tickets);
  router.use(['/tickets', '/dashboard'], (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, authenticate(env.JWT_SECRET, users));

  router.param('id', validateTicketId);
  router.get('/tickets', validateTicketQuery, controller.list);
  router.post('/tickets', validateBody(newTicket), controller.create);
  router.get('/tickets/:id', controller.get);
  router.patch('/tickets/:id', requireTicketVersion, validateBody(ticketUpdate), controller.update);
  router.delete('/tickets/:id', requireTicketVersion, controller.archive);
  router.get('/dashboard/stats', controller.stats);

  return router;
}
