require('dotenv').config();
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../src/app');
const { pool } = require('../src/config/database');

describe('Phase 5: Product & Category APIs', () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('GET /api/categories should return all 12 parent categories with subcategories', async () => {
    const res = await fetch(`${baseUrl}/api/categories`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.categories.length, 12);

    const dairy = body.categories.find((c) => c.slug === 'dairy');
    assert.ok(dairy);
    assert.ok(dairy.subcategories.length >= 3);
  });

  it('GET /api/categories/:slug/subcategories should return subcategories for a parent category', async () => {
    const res = await fetch(`${baseUrl}/api/categories/dairy/subcategories`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.parent.slug, 'dairy');
    assert.ok(body.subcategories.some((s) => s.slug === 'milk-curd'));
  });

  it('GET /api/products should return paginated products from the 80-item seeded catalog', async () => {
    const res = await fetch(`${baseUrl}/api/products?page=1&limit=18`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.products.length, 18);
    assert.equal(body.pagination.total, 80);
    assert.equal(body.pagination.totalPages, 5);
  });

  it('GET /api/products/:idOrSlug should fetch a product by slug and by numeric ID', async () => {
    const bySlugRes = await fetch(`${baseUrl}/api/products/fruit-shimla-apple`);
    assert.equal(bySlugRes.status, 200);
    const slugBody = await bySlugRes.json();
    assert.equal(slugBody.product.name, 'Shimla Apple');
    assert.equal(slugBody.product.price, 149);
    assert.equal(slugBody.product.mrp, 180);

    const byIdRes = await fetch(`${baseUrl}/api/products/${slugBody.product.id}`);
    assert.equal(byIdRes.status, 200);
    const idBody = await byIdRes.json();
    assert.equal(idBody.product.slug, 'fruit-shimla-apple');
  });

  it('GET /api/products/:idOrSlug should return 404 for nonexistent product', async () => {
    const res = await fetch(`${baseUrl}/api/products/nonexistent-item-xyz`);
    assert.equal(res.status, 404);
  });

  it('GET /api/products should filter by parent category and by subcategory', async () => {
    const catRes = await fetch(`${baseUrl}/api/products?category=dairy`);
    assert.equal(catRes.status, 200);
    const catBody = await catRes.json();
    assert.equal(catBody.pagination.total, 6);

    const subRes = await fetch(`${baseUrl}/api/products?subcategory=milk-curd`);
    assert.equal(subRes.status, 200);
    const subBody = await subRes.json();
    assert.equal(subBody.pagination.total, 2);
  });

  it('GET /api/products should search by product name or brand', async () => {
    const res = await fetch(`${baseUrl}/api/products?search=Shimla`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.products.some((p) => p.slug === 'fruit-shimla-apple'));
  });

  it('GET /api/products should sort by price ascending, price descending, and discount descending', async () => {
    const ascRes = await fetch(`${baseUrl}/api/products?sort=price_asc&limit=5`);
    const ascBody = await ascRes.json();
    for (let i = 1; i < ascBody.products.length; i++) {
      assert.ok(ascBody.products[i].price >= ascBody.products[i - 1].price);
    }

    const descRes = await fetch(`${baseUrl}/api/products?sort=price_desc&limit=5`);
    const descBody = await descRes.json();
    for (let i = 1; i < descBody.products.length; i++) {
      assert.ok(descBody.products[i].price <= descBody.products[i - 1].price);
    }

    const offRes = await fetch(`${baseUrl}/api/products?sort=discount_desc&limit=5`);
    const offBody = await offRes.json();
    for (let i = 1; i < offBody.products.length; i++) {
      assert.ok(
        offBody.products[i].discount_percent <= offBody.products[i - 1].discount_percent
      );
    }
  });

  it('GET /api/products should filter by availability', async () => {
    const availRes = await fetch(`${baseUrl}/api/products?available=true&limit=100`);
    const availBody = await availRes.json();
    assert.equal(availBody.pagination.total, 80);

    const unavailRes = await fetch(`${baseUrl}/api/products?available=false`);
    const unavailBody = await unavailRes.json();
    assert.equal(unavailBody.pagination.total, 0);
  });
});
