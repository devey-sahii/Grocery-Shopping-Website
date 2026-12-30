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

describe('Phase 6: Database-Backed Shopping Cart', () => {
    let server;
    let baseUrl;
    let cookie;
    let csrfToken;
    const email = `phase6_test_${Date.now()}@example.com`;
    let outOfStockProductId;

    before(async () => {
        await query(`DELETE FROM users WHERE email LIKE 'phase6_test_%'`);
        await new Promise((resolve) => {
            server = http.createServer(app);
            server.listen(0, '127.0.0.1', () => {
                baseUrl = `http://127.0.0.1:${server.address().port}`;
                resolve();
            });
        });

        const regRes = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                fullName: 'Phase6 Tester',
                email,
                phone: '9876543210',
                password: 'EloraUser123',
                confirmPassword: 'EloraUser123',
            }),
        });
        assert.equal(regRes.status, 201);
        const regBody = await regRes.json();
        cookie = extractSessionCookie(regRes);
        csrfToken = regBody.csrfToken;

        // Create a temporary out-of-stock product for testing
        const catRes = await query(`SELECT id FROM categories WHERE slug = 'fruit' LIMIT 1`);
        const prodRes = await query(
            `INSERT INTO products (name, slug, brand, category_id, price, mrp, stock_quantity, is_available)
       VALUES ('Phase6 OutOfStock', 'phase6-out-of-stock', 'Test', $1, 100, 120, 0, FALSE)
       ON CONFLICT (slug) DO UPDATE SET stock_quantity = 0, is_available = FALSE
       RETURNING id`,
            [catRes.rows[0].id]
        );
        outOfStockProductId = prodRes.rows[0].id;
    });

    after(async () => {
        await query(`DELETE FROM users WHERE email LIKE 'phase6_test_%'`);
        await query(`DELETE FROM products WHERE slug = 'phase6-out-of-stock'`);
        await new Promise((resolve) => server.close(resolve));
        await pool.end();
    });

    it('should reject unauthenticated cart access (401)', async () => {
        const res = await fetch(`${baseUrl}/api/cart`);
        assert.equal(res.status, 401);
    });

    it('should add product to cart, prevent duplicate rows, and compute delivery fee & coupon on backend', async () => {
        // Shimla Apple = ₹149
        const addRes1 = await fetch(`${baseUrl}/api/cart/items`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({
                productId: 'fruit-shimla-apple',
                quantity: 2,
                price: 1, // attempted price tampering must be ignored
            }),
        });
        assert.equal(addRes1.status, 200);
        const body1 = await addRes1.json();
        assert.equal(body1.items.length, 1);
        assert.equal(body1.items[0].price, 149);
        assert.equal(body1.summary.subtotal, 298);
        assert.equal(body1.summary.delivery_charge, 25); // < 499
        assert.equal(body1.summary.total_amount, 323);

        // Add same product again -> increments quantity instead of creating duplicate row
        const addRes2 = await fetch(`${baseUrl}/api/cart/items`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({
                productId: 'fruit-shimla-apple',
                quantity: 2,
            }),
        });
        assert.equal(addRes2.status, 200);
        const body2 = await addRes2.json();
        assert.equal(body2.items.length, 1);
        assert.equal(body2.items[0].quantity, 4);
        assert.equal(body2.summary.subtotal, 596);
        assert.equal(body2.summary.delivery_charge, 0); // >= 499 free delivery
        assert.equal(body2.summary.total_amount, 596);

        // Check coupon calculation (ELORA10 = 10% up to ₹100)
        const couponRes = await fetch(`${baseUrl}/api/cart?coupon=ELORA10`, {
            headers: { Cookie: cookie },
        });
        const couponBody = await couponRes.json();
        assert.equal(couponBody.summary.discount, 59.6);
        assert.equal(couponBody.summary.total_amount, 536.4);
    });

    it('should reject negative quantities and insufficient/out-of-stock requests', async () => {
        const negRes = await fetch(`${baseUrl}/api/cart/items/fruit-shimla-apple`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({ quantity: -1 }),
        });
        assert.equal(negRes.status, 400);

        const oosRes = await fetch(`${baseUrl}/api/cart/items`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({ productId: outOfStockProductId, quantity: 1 }),
        });
        assert.equal(oosRes.status, 400);

        // Exceeding stock (seeded products have stock_quantity = 50)
        const overStockRes = await fetch(`${baseUrl}/api/cart/items/fruit-shimla-apple`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({ quantity: 80 }),
        });
        assert.equal(overStockRes.status, 400);
    });

    it('should update item quantity and remove item cleanly', async () => {
        const patchRes = await fetch(`${baseUrl}/api/cart/items/fruit-shimla-apple`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({ quantity: 1 }),
        });
        assert.equal(patchRes.status, 200);
        const patchBody = await patchRes.json();
        assert.equal(patchBody.items[0].quantity, 1);
        assert.equal(patchBody.summary.subtotal, 149);

        const delRes = await fetch(`${baseUrl}/api/cart/items/fruit-shimla-apple`, {
            method: 'DELETE',
            headers: {
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
        });
        assert.equal(delRes.status, 200);
        const delBody = await delRes.json();
        assert.equal(delBody.items.length, 0);
        assert.equal(delBody.summary.total_amount, 0);
    });

    it('should safely merge guest cart from localStorage without duplicates and clear cart', async () => {
        // Add 1 banana first
        await fetch(`${baseUrl}/api/cart/items`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({ productId: 'fruit-robusta-banana', quantity: 1 }),
        });

        // Merge guest cart containing banana (2) + milk (1) + out-of-stock item (ignored)
        const mergeRes = await fetch(`${baseUrl}/api/cart/merge`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
            body: JSON.stringify({
                items: [
                    { productId: 'fruit-robusta-banana', quantity: 2 },
                    { productId: 'dairy-toned-milk', quantity: 1 },
                    { productId: outOfStockProductId, quantity: 1 },
                ],
            }),
        });
        assert.equal(mergeRes.status, 200);
        const mergeBody = await mergeRes.json();
        assert.equal(mergeBody.items.length, 2);

        const banana = mergeBody.items.find((i) => i.slug === 'fruit-robusta-banana');
        assert.equal(banana.quantity, 3); // 1 + 2 merged

        // Clear cart
        const clearRes = await fetch(`${baseUrl}/api/cart`, {
            method: 'DELETE',
            headers: {
                Cookie: cookie,
                'x-csrf-token': csrfToken,
            },
        });
        assert.equal(clearRes.status, 200);
        const clearBody = await clearRes.json();
        assert.equal(clearBody.items.length, 0);
    });
});
