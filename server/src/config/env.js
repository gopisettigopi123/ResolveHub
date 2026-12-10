import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_ORIGIN: z.url().default('http://localhost:5173'),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
  JWT_SECRET: z.string().min(32),
}).superRefine((env, context) => {
  const origin = URL.parse(env.APP_ORIGIN);
  if (!origin) return; // z.url already reports malformed input.
  if (!['http:', 'https:'].includes(origin.protocol) ||
      (env.NODE_ENV === 'production' && origin.protocol !== 'https:')) {
    context.addIssue({ code: 'custom', path: ['APP_ORIGIN'], message: 'Invalid origin protocol' });
  }
});

export function readEnv() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error('Invalid environment variables: ' + fields.join(', '));
  }
  return { ...result.data, APP_ORIGIN: new URL(result.data.APP_ORIGIN).origin };
}
