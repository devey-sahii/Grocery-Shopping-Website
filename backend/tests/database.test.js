require('dotenv').config();
const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const { pool, query, testConnection } = require('../src/config/database');

describe('Phase 2: PostgreSQL Connection & Schema', () => {
  after(async () => {
    await pool.end();
  });

  it('should connect to elora_db successfully', async () => {
    const result = await testConnection();
    assert.ok(result.now instanceof Date);
  });

  it('should have all required tables created by migrations', async () => {
    const expectedTables = [
      'users',
      'addresses',
      'categories',
      'products',
      'carts',
      'cart_items',
      'orders',
      'order_items',
      'order_status_history',
      'payments',
      'session',
      'schema_migrations',
    ];

    const { rows } = await query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
    );
    const existingTables = rows.map((r) => r.tablename);

    for (const table of expectedTables) {
      assert.ok(
        existingTables.includes(table),
        `Expected table "${table}" to exist in public schema`
      );
    }
  });

  it('should enforce CHECK constraint on negative product price', async () => {
    const catRes = await query(
      `INSERT INTO categories (name, slug)
       VALUES ('Test Cat', 'test-cat-phase2')
       RETURNING id`
    );
    const categoryId = catRes.rows[0].id;

    try {
      await assert.rejects(
        async () => {
          await query(
            `INSERT INTO products (name, slug, category_id, price, mrp)
             VALUES ('Bad Product', 'bad-product-phase2', $1, -10, 20)`,
            [categoryId]
          );
        },
        (err) => err.code === '23514' // PostgreSQL check_violation
      );
    } finally {
      await query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
    }
  });
});
