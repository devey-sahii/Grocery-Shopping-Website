const { query, getClient } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');

/**
 * List all saved addresses for the authenticated user (default first).
 */
async function listAddresses(userId) {
  const result = await query(
    `SELECT id, user_id, recipient_name, phone, address_line, apartment,
            landmark, city, state, postal_code, address_type, is_default, created_at
     FROM addresses
     WHERE user_id = $1
     ORDER BY is_default DESC, created_at DESC, id DESC`,
    [userId]
  );
  return result.rows;
}

/**
 * Get a single address owned by the authenticated user.
 */
async function getAddressById(userId, addressId) {
  const result = await query(
    `SELECT id, user_id, recipient_name, phone, address_line, apartment,
            landmark, city, state, postal_code, address_type, is_default, created_at
     FROM addresses
     WHERE id = $1 AND user_id = $2`,
    [addressId, userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('Address not found', 404);
  }

  return result.rows[0];
}

/**
 * Create a new address for the authenticated user.
 * Uses a transaction when is_default is true to prevent concurrent duplicate defaults.
 */
async function createAddress(userId, data) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    if (data.is_default) {
      // Lock the user row to serialize concurrent default-address changes for this user
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
      await client.query(
        'UPDATE addresses SET is_default = FALSE WHERE user_id = $1 AND is_default = TRUE',
        [userId]
      );
    }

    const result = await client.query(
      `INSERT INTO addresses (
         user_id, recipient_name, phone, address_line, apartment,
         landmark, city, state, postal_code, address_type, is_default
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, user_id, recipient_name, phone, address_line, apartment,
                 landmark, city, state, postal_code, address_type, is_default, created_at`,
      [
        userId,
        data.recipient_name,
        data.phone,
        data.address_line,
        data.apartment ?? null,
        data.landmark ?? null,
        data.city,
        data.state,
        data.postal_code,
        data.address_type,
        data.is_default,
      ]
    );

    await client.query('COMMIT');
    return result.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Update an existing address owned by the authenticated user.
 */
async function updateAddress(userId, addressId, data) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    if (data.is_default === true) {
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
    }

    const existing = await client.query(
      `SELECT id FROM addresses WHERE id = $1 AND user_id = $2`,
      [addressId, userId]
    );

    if (existing.rows.length === 0) {
      throw new AppError('Address not found', 404);
    }

    if (data.is_default === true) {
      await client.query(
        'UPDATE addresses SET is_default = FALSE WHERE user_id = $1 AND is_default = TRUE AND id <> $2',
        [userId, addressId]
      );
    }

    const fields = [];
    const values = [];
    let idx = 1;

    const allowedFields = [
      'recipient_name',
      'phone',
      'address_line',
      'apartment',
      'landmark',
      'city',
      'state',
      'postal_code',
      'address_type',
      'is_default',
    ];

    for (const key of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        fields.push(`${key} = $${idx}`);
        values.push(data[key]);
        idx += 1;
      }
    }

    values.push(addressId, userId);

    const result = await client.query(
      `UPDATE addresses
       SET ${fields.join(', ')}
       WHERE id = $${idx} AND user_id = $${idx + 1}
       RETURNING id, user_id, recipient_name, phone, address_line, apartment,
                 landmark, city, state, postal_code, address_type, is_default, created_at`,
      values
    );

    await client.query('COMMIT');
    return result.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Delete an address owned by the authenticated user.
 */
async function deleteAddress(userId, addressId) {
  const result = await query(
    `DELETE FROM addresses
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [addressId, userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('Address not found', 404);
  }
}

/**
 * Set a specific address as the user's sole default address inside a transaction.
 */
async function setDefaultAddress(userId, addressId) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    // Lock the user row so concurrent default-address requests serialize safely
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

    const target = await client.query(
      `SELECT id FROM addresses WHERE id = $1 AND user_id = $2`,
      [addressId, userId]
    );

    if (target.rows.length === 0) {
      throw new AppError('Address not found', 404);
    }

    await client.query(
      `UPDATE addresses
       SET is_default = FALSE
       WHERE user_id = $1 AND is_default = TRUE`,
      [userId]
    );

    const updated = await client.query(
      `UPDATE addresses
       SET is_default = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, recipient_name, phone, address_line, apartment,
                 landmark, city, state, postal_code, address_type, is_default, created_at`,
      [addressId, userId]
    );

    await client.query('COMMIT');
    return updated.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  listAddresses,
  getAddressById,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
