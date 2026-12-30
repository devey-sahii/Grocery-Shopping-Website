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

describe('Phase 8: Order History & Order Tracking', () => {
  let server;
  let baseUrl;
  let customerA;
  let customerB;
  let adminUser;
  let orderNumber;
  let orderId;
  const prefix = `phase8_test_${Date.now()}`;

  async function createSessionUser(email) {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Phase8 User',
        email,
        phone: '9876543210',
        password: 'EloraUser123',
        confirmPassword: 'EloraUser123',
      }),
    });
    const body = await res.json();
    return {
      user: body.user,
      cookie: extractSessionCookie(res),
      csrfToken: body.csrfToken,
    };
  }

  before(async () => {
    await query(`DELETE FROM orders WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'phase8_test_%')`);
    await query(`DELETE FROM users WHERE email LIKE 'phase8_test_%'`);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    customerA = await createSessionUser(`${prefix}_a@example.com`);
    customerB = await createSessionUser(`${prefix}_b@example.com`);
    adminUser = await createSessionUser(`${prefix}_admin@example.com`);

    // Promote adminUser directly in DB for testing admin-only status updates
    await query(`UPDATE users SET role = 'admin' WHERE id = $1`, [adminUser.user.id]);

    // Customer A creates an address, adds an item, and places an order
    const addrRes = await fetch(`${baseUrl}/api/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: customerA.cookie,
        'x-csrf-token': customerA.csrfToken,
      },
      body: JSON.stringify({
        recipient_name: 'Phase8 Buyer',
        phone: '9876543210',
        address_line: '10 Elgin Road',
        city: 'Kolkata',
        state: 'West Bengal',
        postal_code: '700020',
        address_type: 'Home',
      }),
    });
    const addressId = (await addrRes.json()).address.id;

    await fetch(`${baseUrl}/api/cart/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: customerA.cookie,
        'x-csrf-token': customerA.csrfToken,
      },
      body: JSON.stringify({ productId: 'dairy-toned-milk', quantity: 2 }),
    });

    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: customerA.cookie,
        'x-csrf-token': customerA.csrfToken,
      },
      body: JSON.stringify({ addressId, paymentMethod: 'cod' }),
    });
    const orderBody = await orderRes.json();
    orderNumber = orderBody.order.order_number;
    orderId = orderBody.order.id;
  });

  after(async () => {
    await query(`DELETE FROM orders WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'phase8_test_%')`);
    await query(`DELETE FROM users WHERE email LIKE 'phase8_test_%'`);
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('should list customer order history and retrieve individual order details', async () => {
    const listRes = await fetch(`${baseUrl}/api/orders`, {
      headers: { Cookie: customerA.cookie },
    });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.orders.length, 1);
    assert.equal(listBody.orders[0].order_number, orderNumber);

    const detailRes = await fetch(`${baseUrl}/api/orders/${orderNumber}`, {
      headers: { Cookie: customerA.cookie },
    });
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(detailBody.order.id, orderId);
    assert.equal(detailBody.items.length, 1);
    assert.equal(detailBody.items[0].product_name, 'Toned Milk');
    assert.equal(detailBody.status_history.length, 1);
    assert.equal(detailBody.status_history[0].status, 'Order Confirmed');
  });

  it('should prevent another customer from viewing order details or tracking (404)', async () => {
    const orderRes = await fetch(`${baseUrl}/api/orders/${orderNumber}`, {
      headers: { Cookie: customerB.cookie },
    });
    assert.equal(orderRes.status, 404);

    const trackRes = await fetch(`${baseUrl}/api/tracking/${orderNumber}`, {
      headers: { Cookie: customerB.cookie },
    });
    assert.equal(trackRes.status, 404);
  });

  it('should prevent ordinary customers from updating order status (403)', async () => {
    const res = await fetch(`${baseUrl}/api/tracking/${orderNumber}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: customerA.cookie,
        'x-csrf-token': customerA.csrfToken,
      },
      body: JSON.stringify({ status: 'Processing' }),
    });
    assert.equal(res.status, 403);
  });

  it('should enforce valid status transitions and reject invalid transitions', async () => {
    // Invalid jump: Order Confirmed -> Delivered (400)
    const badJump = await fetch(`${baseUrl}/api/tracking/${orderNumber}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminUser.cookie,
        'x-csrf-token': adminUser.csrfToken,
      },
      body: JSON.stringify({ status: 'Delivered' }),
    });
    assert.equal(badJump.status, 400);

    // Valid progression: Order Confirmed -> Processing -> Packed -> Out for Delivery -> Delivered
    for (const status of ['Processing', 'Packed', 'Out for Delivery', 'Delivered']) {
      const res = await fetch(`${baseUrl}/api/tracking/${orderNumber}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: adminUser.cookie,
          'x-csrf-token': adminUser.csrfToken,
        },
        body: JSON.stringify({ status }),
      });
      assert.equal(res.status, 200);
    }

    // Cannot transition after Delivered (400)
    const afterDelivered = await fetch(`${baseUrl}/api/tracking/${orderNumber}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminUser.cookie,
        'x-csrf-token': adminUser.csrfToken,
      },
      body: JSON.stringify({ status: 'Cancelled' }),
    });
    assert.equal(afterDelivered.status, 400);

    // Customer A can view full tracking timeline with timestamps
    const trackRes = await fetch(`${baseUrl}/api/tracking/${orderNumber}`, {
      headers: { Cookie: customerA.cookie },
    });
    assert.equal(trackRes.status, 200);
    const trackBody = await trackRes.json();
    assert.equal(trackBody.order.order_status, 'Delivered');
    assert.deepEqual(
      trackBody.timeline.map((t) => t.status),
      ['Order Confirmed', 'Processing', 'Packed', 'Out for Delivery', 'Delivered']
    );
    assert.ok(trackBody.timeline.every((t) => Boolean(t.created_at)));
  });
});
