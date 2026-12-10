import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { createSession, SESSION_COOKIE } from '../src/middleware/auth.js';
import { Ticket } from '../src/models/ticket.js';
import { User } from '../src/models/user.js';

const env = {
  NODE_ENV: 'test',
  APP_ORIGIN: 'http://localhost:5173',
  JWT_SECRET: 'test-only-secret-not-for-real-sessions',
};

async function start(t, options) {
  const server = createApp(env, options).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1';

  return (path, { user, method = 'GET', body, version } = {}) => {
    const headers = { Origin: env.APP_ORIGIN };
    if (user) headers.Cookie = SESSION_COOKIE + '=' + createSession(user.id, env.JWT_SECRET);
    if (body) headers['Content-Type'] = 'application/json';
    if (version !== undefined) headers['If-Match'] = '"' + version + '"';
    return fetch(base + path, { headers, method, body: JSON.stringify(body) });
  };
}

const input = {
  title: 'VPN [west] unavailable',
  description: 'VPN fails to connect from home.',
  category: 'network',
  priority: 'high',
};

test('ticket routes require a session and reject invalid requests before querying tickets', async (t) => {
  const user = { id: '000000000000000000000001', role: 'user' };
  const request = await start(t, { users: { findById: async () => user } });
  assert.equal((await request('/tickets')).status, 401);
  assert.equal((await request('/dashboard/stats')).status, 401);
  assert.equal((await request('/tickets/bad-id', { user })).status, 400);
  assert.equal((await request('/tickets?page=0&limit=101', { user })).status, 400);
  assert.equal((await request('/tickets?status=open&status=closed', { user })).status, 400);
  assert.equal((await request('/tickets', { user, method: 'POST', body: { ...input, status: 'closed' } })).status, 400);
  const id = '/tickets/000000000000000000000002';
  assert.equal((await request(id, { user, method: 'DELETE' })).status, 428);
  assert.equal((await request(id, { user, method: 'DELETE', version: 'wrong' })).status, 400);
});

const uri = process.env.MONGODB_TEST_URI;
test('ticket lifecycle, visibility and version conflicts on MongoDB', {
  skip: !uri && 'Set MONGODB_TEST_URI to run the MongoDB integration suite.',
}, async (t) => {
  const dbName = 'resolvehub_test_' + randomUUID().replaceAll('-', '');
  t.after(async () => {
    try {
      if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
  await Promise.all([Ticket.init(), User.init()]);

  const [other, admin] = await User.create([
    { name: 'Other', email: 'other@example.com', passwordHash: 'not-used' },
    { name: 'Admin', email: 'admin@example.com', passwordHash: 'not-used', role: 'admin' },
  ]);
  const request = await start(t);
  const credentials = { email: 'owner@example.com', password: 'resolvehub test password' };
  const registration = await request('/auth/register', {
    method: 'POST', body: { ...credentials, name: 'Owner' },
  });
  assert.equal(registration.status, 201);
  const { user: owner } = await registration.json();
  const login = await request('/auth/login', { method: 'POST', body: credentials });
  assert.equal(login.status, 200);
  assert.match(login.headers.get('set-cookie'), /HttpOnly/i);

  const create = (user, body) => request('/tickets', { user, method: 'POST', body });
  const created = await create(owner, input);
  assert.equal(created.status, 201);
  const { ticket } = await created.json();
  const path = created.headers.get('location').replace('/api/v1', '');
  assert.equal(ticket.version, 0);
  assert.equal(ticket.status, 'open');
  assert.equal(ticket.activity[0].actorId, owner.id);
  assert.equal((await create(other, { ...input, title: 'Other ticket', priority: 'low' })).status, 201);

  assert.equal((await request(path, { user: other })).status, 404);
  const matches = await request('/tickets?q=%5Bwest%5D&category=network&priority=high&status=open&limit=1', { user: admin });
  const { items, pagination } = await matches.json();
  assert.deepEqual(items.map(({ _id }) => _id), [ticket._id]);
  assert.equal(items[0].activity, undefined);
  assert.deepEqual(pagination, { page: 1, limit: 1, total: 1, totalPages: 1 });
  const pageTwo = await request('/tickets?limit=1&page=2', { user: admin });
  assert.equal((await pageTwo.json()).items[0]._id, ticket._id);
  const personal = await request('/tickets', { user: other });
  assert.equal((await personal.json()).items.length, 1);

  const patch = (user, version, body) => request(path, { user, method: 'PATCH', version, body });
  assert.equal((await patch(owner, 0, { status: 'in_progress' })).status, 403);
  assert.equal((await patch(admin, 0, { status: 'closed' })).status, 409);

  const edits = await Promise.all([
    patch(owner, 0, { title: 'VPN [west] connection fails' }),
    patch(owner, 0, { priority: 'urgent' }),
  ]);
  assert.deepEqual(edits.map((response) => response.status).sort(), [200, 409]);
  assert.equal((await patch(admin, 0, { status: 'in_progress' })).status, 409);

  async function changeStatus(version, status) {
    const response = await patch(admin, version, { status });
    assert.equal(response.status, 200);
    return (await response.json()).ticket;
  }

  const started = await changeStatus(1, 'in_progress');
  assert.equal(started.version, 2);
  assert.equal((await patch(owner, 2, { priority: 'low' })).status, 403);
  assert.equal((await request(path, { user: owner, method: 'DELETE', version: 2 })).status, 403);
  await changeStatus(2, 'resolved');
  await changeStatus(3, 'in_progress');
  await changeStatus(4, 'resolved');
  const closed = await changeStatus(5, 'closed');
  assert.equal(closed.activity.at(-1).actorId, admin.id);
  assert.deepEqual(closed.activity.at(-1).changes, [{ field: 'status', before: 'resolved', after: 'closed' }]);
  assert.equal((await patch(admin, 6, { status: 'in_progress' })).status, 403);

  const stats = async (user) => (await request('/dashboard/stats', { user })).json();
  assert.deepEqual(await stats(owner), { total: 1, byStatus: { open: 0, in_progress: 0, resolved: 0, closed: 1 } });
  assert.equal((await stats(admin)).total, 2);
  assert.equal((await request(path, { user: admin, method: 'DELETE', version: 6 })).status, 204);
  assert.equal((await request(path, { user: admin })).status, 404);
  assert.equal((await stats(owner)).total, 0);
  assert.equal((await stats(admin)).total, 1);
  const archived = await Ticket.findById(ticket._id);
  assert.ok(archived.deletedAt);
  assert.equal(archived.activity.at(-1).action, 'archived');

  const otherTickets = await request('/tickets', { user: other });
  const [openTicket] = (await otherTickets.json()).items;
  assert.equal((await request('/tickets/' + openTicket._id, {
    user: other, method: 'DELETE', version: openTicket.version,
  })).status, 204);
  assert.equal((await stats(admin)).total, 0);
});
