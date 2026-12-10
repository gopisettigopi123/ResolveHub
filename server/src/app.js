import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { verifyOrigin } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRoutes } from './routes/auth.js';
import { ticketRoutes } from './routes/tickets.js';

const clientDist = fileURLToPath(new URL('../../client/dist/', import.meta.url));

export function createApp(env, { users, tickets } = {}) {
  const app = express();
  app.use(helmet());
  app.use('/api/v1', verifyOrigin(env.APP_ORIGIN), express.json({ limit: '16kb' }), cookieParser());
  app.get('/api/v1/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/v1/auth', authRoutes(env, users));
  app.use('/api/v1', ticketRoutes(env, users, tickets));
  app.use('/api', notFound);

  if (env.NODE_ENV === 'production') {
    app.use(express.static(clientDist));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: clientDist }));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
