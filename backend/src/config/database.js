const { Pool } = require('pg');

const isProduction = process.env.NODE_ENV === 'production';

// Create a reusable PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl: isProduction ? { rejectUnauthorized: false } : false,
});

// Log unexpected errors on idle clients so the process does not crash silently
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

/**
 * Execute a parameterised SQL query using the pool.
 * Always use $1, $2, ... placeholders to prevent SQL injection.
 */
async function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Acquire a dedicated client from the pool for multi-step transactions.
 * Always call client.release() in a finally block.
 */
async function getClient() {
  return pool.connect();
}

/**
 * Verify that the database is reachable.
 */
async function testConnection() {
  const result = await pool.query('SELECT NOW() AS now');
  return result.rows[0];
}

module.exports = {
  pool,
  query,
  getClient,
  testConnection,
};
