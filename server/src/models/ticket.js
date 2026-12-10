import mongoose from 'mongoose';

export const categories = ['hardware', 'software', 'network', 'access', 'other'];
export const priorities = ['low', 'medium', 'high', 'urgent'];
export const statuses = ['open', 'in_progress', 'resolved', 'closed'];

const { ObjectId, Mixed } = mongoose.Schema.Types;
const changeSchema = new mongoose.Schema({
  field: { type: String, required: true },
  before: Mixed,
  after: Mixed,
}, { _id: false });

const activitySchema = new mongoose.Schema({
  actorId: { type: ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ['created', 'updated', 'status_changed', 'archived'], required: true },
  changes: [changeSchema],
  at: { type: Date, required: true },
});

const ticketSchema = new mongoose.Schema({
  title: { type: String, trim: true, required: true, minlength: 3, maxlength: 120 },
  description: { type: String, trim: true, required: true, minlength: 10, maxlength: 3000 },
  category: { type: String, enum: categories, required: true },
  priority: { type: String, enum: priorities, required: true },
  status: { type: String, enum: statuses, default: 'open', required: true },
  createdBy: { type: ObjectId, ref: 'User', immutable: true, required: true },
  deletedAt: { type: Date, default: null },
  activity: [activitySchema],
}, { timestamps: true, versionKey: 'version', optimisticConcurrency: true });

ticketSchema.index({ createdBy: 1, deletedAt: 1, createdAt: -1, _id: -1 });
ticketSchema.index({ deletedAt: 1, createdAt: -1, _id: -1 });

export const Ticket = mongoose.model('Ticket', ticketSchema);
