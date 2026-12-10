import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { requireRole } from '../src/middleware/auth.js';

const env = {
  NODE_ENV: 'test',
  APP_ORIGIN: 'http://localhost:5173',
  JWT_SECRET: 'test-only-secret-not-for-real-sessions',
};

test('authentication HTTP lifecycle with an in-memory user store', async (t) => {
  const records = new Map();
  const users = {
    async create(data) {
      if (records.has(data.email)) {
        throw Object.assign(new Error('Duplicate email'), { code: 11000, keyPattern: { email: 1 } });
      }
      const user = { ...data, id: '000000000000000000000001' };
      records.set(user.email, user);
      return user;
    },
    findOne({ email }) {
      return { select: async () => records.get(email) };
    },
    async findById(id) {
      return [...records.values()].find((user) => user.id === id);
    },
  };

  const server = createApp(env, { users }).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1';
  const credentials = { email: 'gopi@example.com', password: 'a test password' };

  function post(path, body, origin = env.APP_ORIGIN, cookie) {
    return fetch(base + '/auth/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie && { Cookie: cookie }) },
      body: JSON.stringify(body),
    });
  }

  const invalidOrigin = await post('register', credentials, 'https://example.org');
  assert.equal(invalidOrigin.status, 403);

  const invalidRole = await post('register', { ...credentials, name: 'Gopi', role: 'admin' });
  assert.equal(invalidRole.status, 400);

  const registration = { ...credentials, email: ' GOPI@EXAMPLE.COM ', name: 'Gopi' };
  const created = await post('register', registration);
  assert.equal(created.status, 201);
  const { user } = await created.json();
  assert.deepEqual(user, { id: user.id, name: 'Gopi', email: credentials.email, role: 'user' });
  assert.notEqual(records.get(user.email).passwordHash, credentials.password);

  assert.equal((await post('register', registration)).status, 409);
  assert.equal((await post('login', { ...credentials, password: 'incorrect' })).status, 401);
  assert.equal((await fetch(base + '/auth/me')).status, 401);

  const signedIn = await post('login', credentials);
  assert.equal(signedIn.status, 200);
  const setCookie = signedIn.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const cookie = setCookie.split(';')[0];
  const profile = () => fetch(base + '/auth/me', { headers: { Cookie: cookie } });
  assert.deepEqual(await (await profile()).json(), { user });

  records.get(user.email).role = 'admin';
  assert.equal((await (await profile()).json()).user.role, 'admin');

  const logout = await post('logout', undefined, env.APP_ORIGIN, cookie);
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /^resolvehub_session=;/);

  records.clear();
  assert.equal((await profile()).status, 401);
});

test('admin role middleware denies regular users', () => {
  const check = requireRole('admin');
  check({ user: { role: 'user' } }, {}, (error) => assert.equal(error.status, 403));
  check({ user: { role: 'admin' } }, {}, (error) => assert.equal(error, undefined));
});
