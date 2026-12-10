import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { readEnv } from '../src/config/env.js';
import { BCRYPT_COST } from '../src/controllers/auth.js';
import { User } from '../src/models/user.js';
import { registration } from '../src/validators/auth.js';

try {
  const env = readEnv();
  const result = registration.safeParse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!result.success) {
    throw new Error('Set valid ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD values.');
  }

  await connectDatabase(env.MONGODB_URI);
  const { name, email, password } = result.data;
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  await User.create({ name, email, passwordHash, role: 'admin' });
  console.log('Admin account created.');
} catch (error) {
  if (error.code === 11000) {
    console.error('That email is already registered; no account was changed.');
  } else if (error.message.startsWith('Set valid') || error.message.startsWith('Invalid environment variables')) {
    console.error(error.message);
  } else {
    console.error('Admin setup failed. Check MongoDB connectivity and credentials.');
  }
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
