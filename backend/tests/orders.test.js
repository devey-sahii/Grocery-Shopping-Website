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

describe('Phase 7: Checkout & Order Creation', () => {
  let server;
  let baseUrl;
  let cookie;
  let csrfToken;
  let userId;
  let addressId;
  let otherUserAddressId;
  let testProductId;
  const emailA = `phase7_test_a_${Date.now()}@example.com`;
  const emailB = `phase7_test_b_${Date.now()}@example.com`;

  before(async () => {
    await query(`DELETE FROM orders WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'phase7_test_%')`);
    await query(`DELETE FROM users WHERE email LIKE 'phase7_test_%'`);
    await query(`DELETE FROM products WHERE slug = 'phase7-limited-item'`);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    // Register user A
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Phase7 Buyer',
        email: emailA,
        phone: '9876543210',
        password: 'EloraUser123',
        confirmPassword: 'EloraUser123',
      }),
    });
    const bodyA = await regA.json();
    cookie = extractSessionCookie(regA);
    csrfToken = bodyA.csrfToken;
    userId = bodyA.user.id;

    // Add address for user A
    const addrA = await fetch(`${baseUrl}/api/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({
        recipient_name: 'Phase7 Buyer',
        phone: '9876543210',
        address_line: '45 Ballygunge Circular Rd',
        city: 'Kolkata',
        state: 'West Bengal',
        postal_code: '700019',
        address_type: 'Home',
        is_default: true,
      }),
    });
    addressId = (await addrA.json()).address.id;

    // Register user B + address for cross-user address check
    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Phase7 Other',
        email: emailB,
        phone: '9876543211',
        password: 'EloraUser123',
        confirmPassword: 'EloraUser123',
      }),
    });
    const bodyB = await regB.json();
    const cookieB = extractSessionCookie(regB);
    const addrB = await fetch(`${baseUrl}/api/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieB,
        'x-csrf-token': bodyB.csrfToken,
      },
      body: JSON.stringify({
        recipient_name: 'Other User',
        phone: '9876543211',
        address_line: '99 Salt Lake',
        city: 'Kolkata',
        state: 'West Bengal',
        postal_code: '700091',
        address_type: 'Work',
      }),
    });
    otherUserAddressId = (await addrB.json()).address.id;

    // Create a dedicated test product with stock = 5
    const catRes = await query(`SELECT id FROM categories WHERE slug = 'fruit' LIMIT 1`);
    const prodRes = await query(
      `INSERT INTO products (name, slug, brand, category_id, price, mrp, stock_quantity, is_available)
       VALUES ('Phase7 Limited Item', 'phase7-limited-item', 'Test', $1, 200, 250, 5, TRUE)
       RETURNING id`,
      [catRes.rows[0].id]
    );
    testProductId = prodRes.rows[0].id;
  });

  after(async () => {
    await query(`DELETE FROM orders WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'phase7_test_%')`);
    await query(`DELETE FROM users WHERE email LIKE 'phase7_test_%'`);
    await query(`DELETE FROM products WHERE slug = 'phase7-limited-item'`);
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('should reject invalid or another user’s delivery address', async () => {
    // Add 1 item to cart first
    await fetch(`${baseUrl}/api/cart/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({ productId: testProductId, quantity: 2 }),
    });

    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({
        addressId: otherUserAddressId,
        paymentMethod: 'cod',
      }),
    });
    assert.equal(res.status, 404);
  });

  it('should preview order summary and create COD order with stock deduction, cart clear, and idempotency', async () => {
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
    // 2 * 200 = 400 subtotal, + 25 delivery (<499), - 40 ELORA10 (10%) = 385
    assert.equal(previewBody.summary.subtotal, 400);
    assert.equal(previewBody.summary.delivery_charge, 25);
    assert.equal(previewBody.summary.discount, 40);
    assert.equal(previewBody.summary.total_amount, 385);

    const idemKey = `order-key-${Date.now()}`;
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
        total_amount: 1, // tampered total must be ignored
        idempotencyKey: idemKey,
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderBody = await orderRes.json();
    assert.match(orderBody.order.order_number, /^ELR-\d{8}-[A-F0-9]{6}$/);
    assert.equal(Number(orderBody.order.total_amount), 385);
    assert.equal(orderBody.order.order_status, 'Order Confirmed');
    assert.equal(orderBody.order.payment_status, 'pending');
    assert.equal(orderBody.items.length, 1);
    assert.equal(orderBody.items[0].product_name, 'Phase7 Limited Item');

    // Verify stock deducted from 5 -> 3
    const stockRes = await query('SELECT stock_quantity FROM products WHERE id = $1', [testProductId]);
    assert.equal(stockRes.rows[0].stock_quantity, 3);

    // Verify cart cleared
    const cartRes = await fetch(`${baseUrl}/api/cart`, { headers: { Cookie: cookie } });
    const cartBody = await cartRes.json();
    assert.equal(cartBody.items.length, 0);

    // Duplicate request with same idempotencyKey returns existing order without deducting stock again
    const replayRes = await fetch(`${baseUrl}/api/orders`, {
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
        idempotencyKey: idemKey,
      }),
    });
    assert.equal(replayRes.status, 200);
    const replayBody = await replayRes.json();
    assert.equal(replayBody.order.id, orderBody.order.id);

    const stockAfterReplay = await query('SELECT stock_quantity FROM products WHERE id = $1', [testProductId]);
    assert.equal(stockAfterReplay.rows[0].stock_quantity, 3);
  });

  it('should rollback transaction cleanly when stock becomes insufficient before checkout', async () => {
    // Add 3 units (currently 3 in stock)
    const addRes = await fetch(`${baseUrl}/api/cart/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({ productId: testProductId, quantity: 3 }),
    });
    assert.equal(addRes.status, 200);

    // Simulate concurrent stock drop to 1 in DB
    await query('UPDATE products SET stock_quantity = 1 WHERE id = $1', [testProductId]);

    const orderCountBefore = await query('SELECT COUNT(*)::int AS c FROM orders WHERE user_id = $1', [userId]);

    const failRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({
        addressId,
        paymentMethod: 'upi',
      }),
    });
    assert.equal(failRes.status, 400);

    // No new order created and stock remains 1
    const orderCountAfter = await query('SELECT COUNT(*)::int AS c FROM orders WHERE user_id = $1', [userId]);
    assert.equal(orderCountAfter.rows[0].c, orderCountBefore.rows[0].c);

    const stockRes = await query('SELECT stock_quantity FROM products WHERE id = $1', [testProductId]);
    assert.equal(stockRes.rows[0].stock_quantity, 1);
  });

  it('should keep UPI/online payment_status as pending on order creation', async () => {
    // Set cart quantity to 1 (matches remaining stock = 1)
    await fetch(`${baseUrl}/api/cart/items/${testProductId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({ quantity: 1 }),
    });

    const upiRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'x-csrf-token': csrfToken,
      },
      body: JSON.stringify({
        addressId,
        paymentMethod: 'upi',
      }),
    });
    assert.equal(upiRes.status, 201);
    const upiBody = await upiRes.json();
    assert.equal(upiBody.order.payment_method, 'upi');
    assert.equal(upiBody.order.payment_status, 'pending');
  });
});
