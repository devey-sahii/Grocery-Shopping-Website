const bcrypt = require('bcrypt');
const { query } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');

const SALT_ROUNDS = 12;

/**
 * Retrieve safe user profile by ID.
 */
async function getProfile(userId) {
  const result = await query(
    `SELECT id, full_name, email, phone, role, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('User not found', 404);
  }

  return result.rows[0];
}

/**
 * Update authenticated customer's full_name and/or phone.
 * Role and email cannot be modified here.
 */
async function updateProfile(userId, { fullName, phone }) {
  const result = await query(
    `UPDATE users
     SET full_name = COALESCE($1, full_name),
         phone = COALESCE($2, phone),
         updated_at = NOW()
     WHERE id = $3
     RETURNING id, full_name, email, phone, role, created_at, updated_at`,
    [fullName ?? null, phone ?? null, userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('User not found', 404);
  }

  return result.rows[0];
}

/**
 * Verify current password and update to a newly hashed password.
 */
async function changePassword(userId, { currentPassword, newPassword }) {
  const result = await query(
    `SELECT id, password_hash FROM users WHERE id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('User not found', 404);
  }

  const user = result.rows[0];
  const isCurrentValid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect', 400);
  }

  const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await query(
    `UPDATE users
     SET password_hash = $1,
         updated_at = NOW()
     WHERE id = $2`,
    [newHash, userId]
  );
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
};
