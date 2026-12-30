require('dotenv').config();
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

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

async function registerAndGetSession(baseUrl, email, password = 'EloraUser123') {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Phase4 Tester',
      email,
      phone: '9876543210',
      password,
      confirmPassword: password,
    }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  return {
    user: body.user,
    cookie: extractSessionCookie(res),
    csrfToken: body.csrfToken,
  };
}

describe('Phase 4: User Profile & Delivery Address Management', () => {
  let server;
  let baseUrl;
  let userA;
  let userB;
  const emailA = `phase4_test_a_${Date.now()}@example.com`;
  const emailB = `phase4_test_b_${Date.now()}@example.com`;

  before(async () => {
    await query(`DELETE FROM users WHERE email LIKE 'phase4_test_%'`);
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${port(server)}`;
        resolve();
      });
    });

    userA = await registerAndGetSession(baseUrl, emailA);
    userB = await registerAndGetSession(baseUrl, emailB);
  });

  function port(srv) {
    return srv.address().port;
  }

  after(async () => {
    await query(`DELETE FROM users WHERE email LIKE 'phase4_test_%'`);
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  describe('User Profile', () => {
    it('should reject unauthenticated access to GET /api/users/profile', async () => {
      const res = await fetch(`${baseUrl}/api/users/profile`);
      assert.equal(res.status, 401);
    });

    it('should retrieve authenticated user profile without password_hash', async () => {
      const res = await fetch(`${baseUrl}/api/users/profile`, {
        headers: { Cookie: userA.cookie },
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.user.email, emailA);
      assert.equal(body.user.password_hash, undefined);
      assert.equal(body.user.role, 'customer');
    });

    it('should update full name and phone number, and prevent role modification', async () => {
      const res = await fetch(`${baseUrl}/api/users/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          fullName: 'Updated Elora Customer',
          phone: '+91 9123456789',
          role: 'admin', // attempted privilege escalation must be ignored
        }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.user.full_name, 'Updated Elora Customer');
      assert.equal(body.user.phone, '+91 9123456789');
      assert.equal(body.user.role, 'customer');
    });

    it('should reject invalid profile input with 400', async () => {
      const res = await fetch(`${baseUrl}/api/users/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          phone: '123', // too short
        }),
      });
      assert.equal(res.status, 400);
    });

    it('should reject password change when current password is incorrect', async () => {
      const res = await fetch(`${baseUrl}/api/users/change-password`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          currentPassword: 'WrongPassword1',
          newPassword: 'NewPassword123',
          confirmNewPassword: 'NewPassword123',
        }),
      });
      assert.equal(res.status, 400);
    });

    it('should change password and allow login with new password', async () => {
      const res = await fetch(`${baseUrl}/api/users/change-password`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          currentPassword: 'EloraUser123',
          newPassword: 'NewPassword123',
          confirmNewPassword: 'NewPassword123',
        }),
      });
      assert.equal(res.status, 200);

      // Verify login with new password succeeds
      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailA,
          password: 'NewPassword123',
        }),
      });
      assert.equal(loginRes.status, 200);
      const loginBody = await loginRes.json();
      userA.cookie = extractSessionCookie(loginRes);
      userA.csrfToken = loginBody.csrfToken;
    });
  });

  describe('Delivery Addresses', () => {
    let addr1Id;
    let addr2Id;

    it('should reject invalid postal code and invalid phone number with 400', async () => {
      const badPinRes = await fetch(`${baseUrl}/api/addresses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          recipient_name: 'Sahina',
          phone: '9876543210',
          address_line: '12 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          postal_code: '70001', // 5 digits -> invalid
          address_type: 'Home',
        }),
      });
      assert.equal(badPinRes.status, 400);

      const badPhoneRes = await fetch(`${baseUrl}/api/addresses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          recipient_name: 'Sahina',
          phone: 'abc123',
          address_line: '12 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          postal_code: '700001',
          address_type: 'Home',
        }),
      });
      assert.equal(badPhoneRes.status, 400);
    });

    it('should add multiple addresses and ignore any client-supplied user_id', async () => {
      const res1 = await fetch(`${baseUrl}/api/addresses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          user_id: userB.user.id, // must be ignored
          recipient_name: 'Sahina Home',
          phone: '9876543210',
          address_line: '12 Park Street',
          apartment: '',
          landmark: 'Near Metro',
          city: 'Kolkata',
          state: 'West Bengal',
          postal_code: '700016',
          address_type: 'Home',
          is_default: true,
        }),
      });
      assert.equal(res1.status, 201);
      const body1 = await res1.json();
      addr1Id = body1.address.id;
      assert.equal(body1.address.user_id, userA.user.id);
      assert.equal(body1.address.apartment, null);
      assert.equal(body1.address.address_type, 'home');
      assert.equal(body1.address.is_default, true);

      const res2 = await fetch(`${baseUrl}/api/addresses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          recipient_name: 'Sahina Work',
          phone: '9876543211',
          address_line: 'Salt Lake Sector V',
          city: 'Kolkata',
          state: 'West Bengal',
          postal_code: '700091',
          address_type: 'Work',
          is_default: false,
        }),
      });
      assert.equal(res2.status, 201);
      const body2 = await res2.json();
      addr2Id = body2.address.id;
      assert.equal(body2.address.is_default, false);
    });

    it('should retrieve all saved addresses for the customer', async () => {
      const res = await fetch(`${baseUrl}/api/addresses`, {
        headers: { Cookie: userA.cookie },
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.addresses.length, 2);
      assert.equal(body.addresses[0].id, addr1Id); // default first
    });

    it('should update an address owned by the customer', async () => {
      const res = await fetch(`${baseUrl}/api/addresses/${addr2Id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
        body: JSON.stringify({
          landmark: 'Near Webel More',
        }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.address.landmark, 'Near Webel More');
    });

    it('should set default address and ensure only one default exists even under concurrent requests', async () => {
      // Fire concurrent set-default requests for addr2Id and addr1Id
      const [r1, r2] = await Promise.all([
        fetch(`${baseUrl}/api/addresses/${addr2Id}/default`, {
          method: 'PATCH',
          headers: {
            Cookie: userA.cookie,
            'x-csrf-token': userA.csrfToken,
          },
        }),
        fetch(`${baseUrl}/api/addresses/${addr1Id}/default`, {
          method: 'PATCH',
          headers: {
            Cookie: userA.cookie,
            'x-csrf-token': userA.csrfToken,
          },
        }),
      ]);

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);

      const listRes = await fetch(`${baseUrl}/api/addresses`, {
        headers: { Cookie: userA.cookie },
      });
      const listBody = await listRes.json();
      const defaults = listBody.addresses.filter((a) => a.is_default);
      assert.equal(defaults.length, 1, 'Exactly one default address must exist');
    });

    it('should prevent another customer from reading, updating, setting default, or deleting someone else’s address (404)', async () => {
      const getRes = await fetch(`${baseUrl}/api/addresses/${addr1Id}`, {
        headers: { Cookie: userB.cookie },
      });
      assert.equal(getRes.status, 404);

      const patchRes = await fetch(`${baseUrl}/api/addresses/${addr1Id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userB.cookie,
          'x-csrf-token': userB.csrfToken,
        },
        body: JSON.stringify({ city: 'Hacked' }),
      });
      assert.equal(patchRes.status, 404);

      const defRes = await fetch(`${baseUrl}/api/addresses/${addr1Id}/default`, {
        method: 'PATCH',
        headers: {
          Cookie: userB.cookie,
          'x-csrf-token': userB.csrfToken,
        },
      });
      assert.equal(defRes.status, 404);

      const delRes = await fetch(`${baseUrl}/api/addresses/${addr1Id}`, {
        method: 'DELETE',
        headers: {
          Cookie: userB.cookie,
          'x-csrf-token': userB.csrfToken,
        },
      });
      assert.equal(delRes.status, 404);
    });

    it('should delete an address owned by the customer', async () => {
      const delRes = await fetch(`${baseUrl}/api/addresses/${addr2Id}`, {
        method: 'DELETE',
        headers: {
          Cookie: userA.cookie,
          'x-csrf-token': userA.csrfToken,
        },
      });
      assert.equal(delRes.status, 200);

      const getRes = await fetch(`${baseUrl}/api/addresses/${addr2Id}`, {
        headers: { Cookie: userA.cookie },
      });
      assert.equal(getRes.status, 404);
    });
  });
});
