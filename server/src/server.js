import { once } from 'node:events';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { readEnv } from './config/env.js';

try {
  const env = readEnv();
  await connectDatabase(env.MONGODB_URI);
  const server = createApp(env).listen(env.PORT);
  await once(server, 'listening');
  console.log('ResolveHub API listening on port ' + env.PORT);
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => mongoose.disconnect()));
  }
} catch (error) {
  const detail = error.message.startsWith('Invalid environment variables')
    ? error.message
    : error.code === 'EADDRINUSE'
      ? 'The API port is already in use. Stop the other process or change PORT.'
      : 'Check the MongoDB connection and database permissions (' + error.name + ').';
  console.error('ResolveHub could not start. ' + detail);
  await mongoose.disconnect();
  process.exitCode = 1;
}
