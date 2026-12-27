'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const session = require('../api/admin-session');
const req = { headers: { host: 'portfolio.example', 'x-real-ip': '192.0.2.1' } };
const settings = ['ADMIN_ACCESS_PASSWORD', 'ADMIN_ACCESS_TOKEN', 'ADMIN_SESSION_SECRET'];

test.beforeEach(t => {
  for (const key of settings) {
    const previous = process.env[key];
    delete process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  session.clearFailedAttempts(req);
});

test('admin is unavailable until both independent deployment values are set', () => {
  assert.equal(session.isConfigured(), false);
  assert.throws(() => session.setAdminCookie(req, {}), /not configured/);
  process.env.ADMIN_ACCESS_PASSWORD = 'local fixture password';
  assert.equal(session.verifyPassword(process.env.ADMIN_ACCESS_PASSWORD), false);
  process.env.ADMIN_SESSION_SECRET = process.env.ADMIN_ACCESS_PASSWORD;
  assert.equal(session.isConfigured(), false);
  process.env.ADMIN_SESSION_SECRET = 'independent local fixture for tests';
  assert.equal(session.verifyPassword(process.env.ADMIN_ACCESS_PASSWORD), true);
  assert.equal(session.verifyPassword([process.env.ADMIN_ACCESS_PASSWORD]), false);
});

test('session round trip, expiration, key removal and malformed unrelated cookies', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  process.env.ADMIN_ACCESS_TOKEN = 'token fixture';
  process.env.ADMIN_SESSION_SECRET = 'local session fixture';
  let cookie;
  session.setAdminCookie(req, { setHeader(key, values) { cookie = values[0]; } });
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  const visit = { headers: { cookie: 'other=%; ' + cookie.split(';')[0] } };
  assert.ok(session.isAuthorized(visit));
  assert.equal(session.isAuthorized({ headers: { cookie: 'portfolio_admin=%' } }), false);
  t.mock.timers.tick(session.MAX_AGE_SECONDS * 1000);
  assert.equal(session.isAuthorized(visit), false);
  delete process.env.ADMIN_SESSION_SECRET;
  assert.equal(session.isAuthorized(visit), false);
});

test('checking an attempt preserves pending counts, then cooldown and stale counts expire', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 2000 });
  const miss = () => {
    assert.equal(session.getAttemptState(req).blocked, false);
    session.recordFailedAttempt(req);
  };
  miss();
  t.mock.timers.tick(300001);
  for (let i = 0; i < 5; i++) miss();
  assert.equal(session.getAttemptState(req).blocked, true);
  t.mock.timers.tick(60000);
  miss();
  session.clearFailedAttempts(req);
  assert.equal(session.getAttemptState(req).blocked, false);
});
