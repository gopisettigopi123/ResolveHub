import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authController } from '../controllers/auth.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError } from '../middleware/errors.js';
import { login, registration, validateBody } from '../validators/auth.js';

export function authRoutes(env, users) {
  const router = Router();
  const controller = authController(env, users);
  const limitAttempts = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(req, res, next) {
      next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts. Try again later.'));
    },
  });

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.post('/register', limitAttempts, validateBody(registration), controller.register);
  router.post('/login', limitAttempts, validateBody(login), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', authenticate(env.JWT_SECRET, users), controller.me);

  return router;
}
