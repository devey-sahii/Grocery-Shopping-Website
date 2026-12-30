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

describe('End-to-End Audit: Static Frontend + Full Customer Journey', () => {
  let server;
  let baseUrl;
  const email = `e2e_audit_${Date.now()}@example.com`;
  let initialStock;

  before(async () => {
    await query(`DELETE FROM orders WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'e2e_audit_%')`);
    await query(`DELETE FROM users WHERE email LIKE 'e2e_audit_%'`);

    const stockRes = await query(
      `SELECT stock_quantity FROM products WHERE slug = 'fruit-shimla-apple'`
    );
    initialStock = stockRes.rows[0].stock_quantity;

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await query(`DELETE FROM orders WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'e2e_audit_%')`);
    await query(`DELETE FROM users WHERE email LIKE 'e2e_audit_%'`);
    await query(
      `UPDATE products SET stock_quantity = $1 WHERE slug = 'fruit-shimla-apple'`,
      [initialStock]
    );
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('should serve the Elora frontend pages and scripts', async () => {
    for (const asset of [
      '/',
      '/category.html',
      '/api.js',
      '/store.js',
      '/style.css',
      '/script.js',
      '/category.js',
    ]) {
      const res = await fetch(`${baseUrl}${asset}`);
      assert.equal(res.status, 200, `Expected 200 for ${asset}`);
    }
  });

  it('should complete full customer journey: register -> merge cart -> address -> preview -> order -> history -> track -> logout', async () => {
    // 1. Register
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Audit Customer',
        email,
        phone: '9876543210',
        password: 'EloraUser123',
        confirmPassword: 'EloraUser123',
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = await regRes.json();
    const cookie = extractSessionCookie(regRes);
    const csrfToken = regBody.csrfToken;
    assert.ok(cookie);
    assert.ok(csrfToken);

    // 2. Merge guest cart
    const mergeRes = await fetch(`${baseUrl}/api/cart/merge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({
        items: [{ productId: 'fruit-shimla-apple', quantity: 2 }],
      }),
    });
    assert.equal(mergeRes.status, 200);
    const mergeBody = await mergeRes.json();
    assert.equal(mergeBody.items.length, 1);

    // 3. Add delivery address
    const addrRes = await fetch(`${baseUrl}/api/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({
        recipient_name: 'Audit Customer',
        phone: '9876543210',
        address_line: '22 Camac Street',
        city: 'Kolkata',
        state: 'West Bengal',
        postal_code: '700016',
        address_type: 'Home',
        is_default: true,
      }),
    });
    assert.equal(addrRes.status, 201);
    const addressId = (await addrRes.json()).address.id;

    // 4. Preview order
    const previewRes = await fetch(`${baseUrl}/api/orders/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({ addressId, couponCode: 'ELORA10' }),
    });
    assert.equal(previewRes.status, 200);
    const previewBody = await previewRes.json();
    assert.equal(previewBody.summary.subtotal, 298);

    // 5. Place order
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({
        addressId,
        paymentMethod: 'cod',
        couponCode: 'ELORA10',
        idempotencyKey: `e2e-${Date.now()}`,
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderBody = await orderRes.json();
    const orderNumber = orderBody.order.order_number;

    // 6. Order history
    const histRes = await fetch(`${baseUrl}/api/orders`, {
      headers: { Cookie: cookie },
    });
    assert.equal(histRes.status, 200);
    const histBody = await histRes.json();
    assert.ok(histBody.orders.some((o) => o.order_number === orderNumber));

    // 7. Track order
    const trackRes = await fetch(`${baseUrl}/api/tracking/${orderNumber}`, {
      headers: { Cookie: cookie },
    });
    assert.equal(trackRes.status, 200);
    const trackBody = await trackRes.json();
    assert.equal(trackBody.order.order_status, 'Order Confirmed');
    assert.equal(trackBody.timeline.length, 1);

    // 8. Logout
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
    });
    assert.equal(logoutRes.status, 200);
  });
});
