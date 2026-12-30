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

describe('Phase 9: Admin Functionality & RBAC', () => {
  let server;
  let baseUrl;
  let customer;
  let admin;
  const prefix = `phase9_test_${Date.now()}`;

  async function registerUser(email) {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Phase9 User',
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
    await query(`DELETE FROM products WHERE slug LIKE 'phase9-%'`);
    await query(`DELETE FROM categories WHERE slug LIKE 'phase9-%'`);
    await query(`DELETE FROM users WHERE email LIKE 'phase9_test_%'`);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    customer = await registerUser(`${prefix}_cust@example.com`);
    admin = await registerUser(`${prefix}_admin@example.com`);
    await query(`UPDATE users SET role = 'admin' WHERE id = $1`, [admin.user.id]);
  });

  after(async () => {
    await query(`DELETE FROM products WHERE slug LIKE 'phase9-%'`);
    await query(`DELETE FROM categories WHERE slug LIKE 'phase9-%'`);
    await query(`DELETE FROM users WHERE email LIKE 'phase9_test_%'`);
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('should reject unauthenticated (401) and ordinary customer (403) access to admin endpoints', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/admin/customers`);
    assert.equal(unauthRes.status, 401);

    const custRes = await fetch(`${baseUrl}/api/admin/customers`, {
      headers: { Cookie: customer.cookie },
    });
    assert.equal(custRes.status, 403);

    const custOrdersRes = await fetch(`${baseUrl}/api/admin/orders`, {
      headers: { Cookie: customer.cookie },
    });
    assert.equal(custOrdersRes.status, 403);
  });

  it('should allow admin to view customers without exposing password_hash', async () => {
    const res = await fetch(`${baseUrl}/api/admin/customers`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.customers));
    assert.ok(body.customers.every((c) => c.password_hash === undefined));
  });

  it('should allow admin to create/update categories and create/update/inventory/delete products', async () => {
    const catRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: admin.cookie,
        'x-csrf-token': admin.csrfToken,
      },
      body: JSON.stringify({
        name: 'Phase9 Specials',
        slug: 'phase9-specials',
      }),
    });
    assert.equal(catRes.status, 201);
    const categoryId = (await catRes.json()).category.id;

    const prodRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: admin.cookie,
        'x-csrf-token': admin.csrfToken,
      },
      body: JSON.stringify({
        name: 'Phase9 Honey',
        slug: 'phase9-honey',
        brand: 'Elora Harvest',
        category_id: categoryId,
        price: 150,
        mrp: 180,
        weight: '250 g',
        stock_quantity: 20,
        is_available: true,
      }),
    });
    assert.equal(prodRes.status, 201);
    const productId = (await prodRes.json()).product.id;

    const invRes = await fetch(`${baseUrl}/api/admin/products/${productId}/inventory`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: admin.cookie,
        'x-csrf-token': admin.csrfToken,
      },
      body: JSON.stringify({ stock_quantity: 5, is_available: false }),
    });
    assert.equal(invRes.status, 200);
    const invBody = await invRes.json();
    assert.equal(invBody.product.stock_quantity, 5);
    assert.equal(invBody.product.is_available, false);

    const delRes = await fetch(`${baseUrl}/api/admin/products/${productId}`, {
      method: 'DELETE',
      headers: {
        Cookie: admin.cookie,
        'x-csrf-token': admin.csrfToken,
      },
    });
    assert.equal(delRes.status, 200);
  });

  it('should allow admin to list all orders and payment records', async () => {
    const ordersRes = await fetch(`${baseUrl}/api/admin/orders`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(ordersRes.status, 200);
    const ordersBody = await ordersRes.json();
    assert.ok(Array.isArray(ordersBody.orders));

    const payRes = await fetch(`${baseUrl}/api/admin/payments`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(payRes.status, 200);
    const payBody = await payRes.json();
    assert.ok(Array.isArray(payBody.payments));
  });
});
