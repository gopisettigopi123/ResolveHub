import jwt from 'jsonwebtoken';
import { User } from '../models/user.js';
import { ApiError } from './errors.js';

export const SESSION_COOKIE = 'resolvehub_session';
export const SESSION_SECONDS = 60 * 60 * 2;
const issuer = 'resolvehub';

export function createSession(userId, secret) {
  return jwt.sign({}, secret, {
    algorithm: 'HS256', issuer, subject: String(userId), expiresIn: SESSION_SECONDS,
  });
}

export function authenticate(secret, users = User) {
  return async (req, res, next) => {
    const unauthorized = new ApiError(401, 'UNAUTHENTICATED', 'Please sign in.');
    let claims;
    try {
      claims = jwt.verify(req.cookies[SESSION_COOKIE], secret, {
        algorithms: ['HS256'], issuer,
      });
    } catch {
      return next(unauthorized);
    }
    if (!/^[a-f0-9]{24}$/i.test(claims.sub ?? '')) return next(unauthorized);

    const user = await users.findById(claims.sub);
    if (!user) return next(unauthorized);
    req.user = user;
    next();
  };
}

// Compose after authenticate on role-restricted routes.
export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'UNAUTHENTICATED', 'Please sign in.'));
    if (req.user.role !== role) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action.'));
    }
    next();
  };
}

export function verifyOrigin(origin) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.get('origin') === origin) {
      return next();
    }
    next(new ApiError(403, 'INVALID_ORIGIN', 'Request origin is not allowed.'));
  };
}
