import { z } from 'zod';
import { ApiError } from '../middleware/errors.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Password must not exceed 72 UTF-8 bytes.',
);

export const registration = z.strictObject({
  name: z.string().trim().min(2).max(80),
  email,
  password: password.min(12),
});

export const login = z.strictObject({ email, password: password.min(1) });

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const fields = Object.fromEntries(result.error.issues.map((issue) => [
        issue.path.join('.') || 'body', issue.message,
      ]));
      return next(new ApiError(400, 'VALIDATION_ERROR', 'Check the submitted fields.', fields));
    }
    req.validatedBody = result.data;
    next();
  };
}
