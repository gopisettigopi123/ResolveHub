import bcrypt from 'bcrypt';
import { User } from '../models/user.js';
import { ApiError } from '../middleware/errors.js';
import { createSession, SESSION_COOKIE, SESSION_SECONDS } from '../middleware/auth.js';

export const BCRYPT_COST = 12;
// Compare against a dummy hash when email does not exist to avoid skipping bcrypt work.
const dummyHash = bcrypt.hash('resolvehub-unused-password', BCRYPT_COST);

function publicProfile({ id, name, email, role }) {
  return { id, name, email, role };
}

export function authController(env, users = User) {
  const cookie = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1',
  };

  return {
    async register(req, res) {
      const { name, email, password } = req.validatedBody;
      const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
      const user = await users.create({ name, email, passwordHash, role: 'user' });
      res.status(201).json({ user: publicProfile(user) });
    },

    async login(req, res) {
      const { email, password } = req.validatedBody;
      const user = await users.findOne({ email }).select('+passwordHash');
      const matches = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash);
      if (!user || !matches) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }
      res.cookie(SESSION_COOKIE, createSession(user.id, env.JWT_SECRET), {
        ...cookie, maxAge: SESSION_SECONDS * 1000,
      });
      res.json({ user: publicProfile(user) });
    },

    logout(req, res) {
      res.clearCookie(SESSION_COOKIE, cookie).status(204).end();
    },

    me(req, res) {
      res.json({ user: publicProfile(req.user) });
    },
  };
}
