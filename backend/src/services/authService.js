const bcrypt = require('bcrypt');
const { query } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');

const SALT_ROUNDS = 12;

/**
 * Formats a database user row into a safe public user object.
 * Never includes password_hash.
 */
function formatSafeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * Register a new customer account.
 */
async function registerUser({ fullName, email, phone, password }) {
  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const result = await query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id, full_name, email, phone, role, created_at, updated_at`,
      [fullName, email, phone, passwordHash]
    );
    return formatSafeUser(result.rows[0]);
  } catch (err) {
    // Handle unique constraint race condition
    if (err.code === '23505') {
      throw new AppError('An account with this email already exists', 409);
    }
    throw err;
  }
}

/**
 * Authenticate a user by email and password.
 * Always returns a generic error message on failure.
 */
async function loginUser({ email, password }) {
  const result = await query(
    `SELECT id, full_name, email, phone, password_hash, role, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );

  const user = result.rows[0];
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  return formatSafeUser(user);
}

/**
 * Retrieve a safe user profile by ID.
 */
async function getUserById(userId) {
  const result = await query(
    `SELECT id, full_name, email, phone, role, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  return formatSafeUser(result.rows[0]);
}

module.exports = {
  registerUser,
  loginUser,
  getUserById,
};
