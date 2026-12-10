import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readEnv } from '../src/config/env.js';

test('malformed APP_ORIGIN is reported as a configuration error', (t) => {
  const original = process.env.APP_ORIGIN;
  t.after(() => {
    if (original === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = original;
  });

  process.env.APP_ORIGIN = 'not a URL';
  assert.throws(() => readEnv(), /Invalid environment variables:.*APP_ORIGIN/);
});
