import mongoose from 'mongoose';
import { Ticket } from '../models/ticket.js';
import { User } from '../models/user.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // Wait for the unique email index before accepting registration.
  await Promise.all([User.init(), Ticket.init()]);
}
