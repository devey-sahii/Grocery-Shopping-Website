require('dotenv').config();
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const bcrypt = require('bcrypt');

const app = require('../src/app');
const { pool, query } = require('../src/config/database');

function extractSessionCookie(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const cookie of setCookie) {
    if (cookie.startsWith('elora.sid=')) {
      return cookie.split(';')[0];
    }
  }
  return null;
}

describe('Phase 3: Authentication & User Sessions', () => {
  let server;
  let baseUrl;
  const testEmail = `phase3_test_${Date.now()}@example.com`;
  const testPassword = 'EloraUser123';

  before(async () => {
    await query(`DELETE FROM users WHERE email LIKE 'phase3_test_%'`);
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await query(`DELETE FROM users WHERE email LIKE 'phase3_test_%'`);
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  describe('Registration', () => {
    it('should reject missing fields with 400', async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'incomplete@example.com' }),
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.success, false);
    });

    it('should reject invalid email with 400', async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Test User',
          email: 'not-an-email',
          phone: '9876543210',
          password: testPassword,
          confirmPassword: testPassword,
        }),
      });
      assert.equal(res.status, 400);
    });

    it('should reject weak password with 400', async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Test User',
          email: 'weak@example.com',
          phone: '9876543210',
          password: 'short',
          confirmPassword: 'short',
        }),
      });
      assert.equal(res.status, 400);
    });

    it('should reject password confirmation mismatch with 400', async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Test User',
          email: 'mismatch@example.com',
          phone: '9876543210',
          password: testPassword,
          confirmPassword: 'DifferentPassword123',
        }),
      });
      assert.equal(res.status, 400);
    });

    it('should register a new user, hash password with bcrypt, and create a session', async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Elora Tester',
          email: testEmail.toUpperCase(), // tests email normalization
          phone: '+91 9876543210',
          password: testPassword,
          confirmPassword: testPassword,
        }),
      });

      assert.equal(res.status, 201);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.user.email, testEmail.toLowerCase());
      assert.equal(body.user.password_hash, undefined);
      assert.ok(body.csrfToken);

      const cookie = extractSessionCookie(res);
      assert.ok(cookie, 'Expected HTTP-only session cookie elora.sid');

      // Verify password is stored as a bcrypt hash in PostgreSQL
      const dbUser = await query(
        'SELECT password_hash FROM users WHERE email = $1',
        [testEmail.toLowerCase()]
      );
      assert.equal(dbUser.rows.length, 1);
      assert.notEqual(dbUser.rows[0].password_hash, testPassword);
      assert.ok(dbUser.rows[0].password_hash.startsWith('$2'));
      const matches = await bcrypt.compare(testPassword, dbUser.rows[0].password_hash);
      assert.equal(matches, true);
    });

    it('should reject duplicate email registration with 409', async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Duplicate Tester',
          email: testEmail,
          phone: '9876543210',
          password: testPassword,
          confirmPassword: testPassword,
        }),
      });

      assert.equal(res.status, 409);
      const body = await res.json();
      assert.equal(body.success, false);
    });
  });

  describe('Login, Sessions, CSRF & Security', () => {
    let sessionCookie;
    let csrfToken;

    it('should reject login with missing fields (400)', async () => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail }),
      });
      assert.equal(res.status, 400);
    });

    it('should return generic 401 for incorrect password and nonexistent account', async () => {
      const wrongPassRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: 'WrongPassword1' }),
      });
      assert.equal(wrongPassRes.status, 401);
      const wrongPassBody = await wrongPassRes.json();

      const noUserRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nonexistent_user_xyz@example.com',
          password: 'WrongPassword1',
        }),
      });
      assert.equal(noUserRes.status, 401);
      const noUserBody = await noUserRes.json();

      // Must be identical so attackers cannot enumerate registered emails
      assert.equal(wrongPassBody.message, noUserBody.message);
    });

    it('should safely handle SQL injection attempts in login', async () => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: "admin@example.com' OR '1'='1",
          password: 'anything',
        }),
      });
      assert.ok(res.status === 400 || res.status === 401);
    });

    it('should login, regenerate session ID, persist session in PostgreSQL, and never expose password_hash', async () => {
      // First get an unauthenticated session via csrf-token
      const preRes = await fetch(`${baseUrl}/api/auth/csrf-token`);
      const preCookie = extractSessionCookie(preRes);

      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(preCookie ? { Cookie: preCookie } : {}),
        },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword,
        }),
      });

      assert.equal(loginRes.status, 200);
      const body = await loginRes.json();
      assert.equal(body.success, true);
      assert.equal(body.user.email, testEmail.toLowerCase());
      assert.equal(body.user.password_hash, undefined);
      assert.ok(body.csrfToken);

      sessionCookie = extractSessionCookie(loginRes);
      csrfToken = body.csrfToken;
      assert.ok(sessionCookie);
      if (preCookie) {
        assert.notEqual(sessionCookie, preCookie, 'Session ID must regenerate on login');
      }

      // Verify session row exists in PostgreSQL
      const sessionCount = await query(
        `SELECT COUNT(*)::int AS count FROM "session" WHERE sess::text LIKE $1`,
        [`%"userId":${body.user.id}%`]
      );
      assert.ok(sessionCount.rows[0].count >= 1);
    });

    it('should reject unauthenticated requests to GET /api/auth/me', async () => {
      const res = await fetch(`${baseUrl}/api/auth/me`);
      assert.equal(res.status, 401);
    });

    it('should allow authenticated GET /api/auth/me and ignore any client-supplied userId impersonation', async () => {
      const res = await fetch(`${baseUrl}/api/auth/me?userId=999999`, {
        headers: {
          Cookie: sessionCookie,
          'x-user-id': '999999',
        },
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.user.email, testEmail.toLowerCase());
      assert.notEqual(body.user.id, 999999);
      assert.equal(body.user.password_hash, undefined);
    });

    it('should persist session across separate server instances using PostgreSQL', async () => {
      const server2 = http.createServer(app);
      await new Promise((resolve) => server2.listen(0, '127.0.0.1', resolve));
      const url2 = `http://127.0.0.1:${server2.address().port}`;

      try {
        const res = await fetch(`${url2}/api/auth/me`, {
          headers: { Cookie: sessionCookie },
        });
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.user.email, testEmail.toLowerCase());
      } finally {
        await new Promise((resolve) => server2.close(resolve));
      }
    });

    it('should enforce CSRF protection on authenticated POST /api/auth/logout', async () => {
      // Missing CSRF token -> 403
      const noCsrfRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: sessionCookie },
      });
      assert.equal(noCsrfRes.status, 403);

      // Wrong CSRF token -> 403
      const badCsrfRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: sessionCookie,
          'x-csrf-token': 'invalid_token_value',
        },
      });
      assert.equal(badCsrfRes.status, 403);

      // Valid CSRF token -> 200 and destroys session
      const okRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: sessionCookie,
          'x-csrf-token': csrfToken,
        },
      });
      assert.equal(okRes.status, 200);

      // Subsequent /api/auth/me with old cookie must be rejected
      const afterLogoutRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: sessionCookie },
      });
      assert.equal(afterLogoutRes.status, 401);
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limiting on repeated authentication attempts (429)', async () => {
      const limit = Number(process.env.AUTH_RATE_LIMIT_MAX) || 20;
      let hitRateLimit = false;

      for (let i = 0; i < limit + 5; i++) {
        const res = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'ratelimit@example.com', password: 'x' }),
        });
        if (res.status === 429) {
          hitRateLimit = true;
          break;
        }
      }

      assert.equal(hitRateLimit, true, 'Expected 429 Too Many Requests after exceeding limit');
    });
  });
});
