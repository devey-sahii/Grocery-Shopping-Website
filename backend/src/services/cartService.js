const { query, getClient } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');
const { calculateTotals } = require('../utils/pricing');

/**
 * Resolve a numeric product ID or slug to a product row.
 */
async function resolveProduct(db, idOrSlug) {
  const isNumeric = typeof idOrSlug === 'number' || /^\d+$/.test(String(idOrSlug));
  const condition = isNumeric ? 'id = $1' : 'slug = $1';
  const param = isNumeric ? Number(idOrSlug) : String(idOrSlug).trim().toLowerCase();

  const res = await db.query(
    `SELECT id, name, slug, brand, price, mrp, weight, image_url, stock_quantity, is_available
     FROM products
     WHERE ${condition}`,
    [param]
  );

  if (res.rows.length === 0) {
    throw new AppError('Product not found', 404);
  }

  return res.rows[0];
}

/**
 * Ensure a cart row exists for the user and return its ID.
 */
async function getOrCreateCartId(db, userId) {
  await db.query(
    `INSERT INTO carts (user_id)
     VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const res = await db.query('SELECT id FROM carts WHERE user_id = $1', [userId]);
  return res.rows[0].id;
}

/**
 * Fetch the user's cart items and backend-calculated totals.
 */
async function getCart(userId, couponCode) {
  const cartId = await getOrCreateCartId({ query }, userId);

  const itemsRes = await query(
    `SELECT ci.id AS cart_item_id,
            ci.quantity,
            p.id AS product_id,
            p.slug,
            p.name,
            p.brand,
            p.price,
            p.mrp,
            p.weight,
            p.image_url,
            p.stock_quantity,
            p.is_available
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.cart_id = $1
     ORDER BY ci.created_at ASC, ci.id ASC`,
    [cartId]
  );

  const items = itemsRes.rows.map((row) => {
    const price = Number(row.price);
    const mrp = Number(row.mrp);
    return {
      cart_item_id: row.cart_item_id,
      product_id: row.product_id,
      slug: row.slug,
      name: row.name,
      brand: row.brand,
      price,
      mrp,
      weight: row.weight,
      image_url: row.image_url,
      quantity: row.quantity,
      line_total: Math.round((price * row.quantity + Number.EPSILON) * 100) / 100,
      stock_quantity: row.stock_quantity,
      is_available: row.is_available,
    };
  });

  const summary = calculateTotals(items, couponCode);

  return {
    cart_id: cartId,
    items,
    summary,
  };
}

/**
 * Add a product to the cart (or increment quantity if already present).
 */
async function addItem(userId, productIdOrSlug, quantity) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const product = await resolveProduct(client, productIdOrSlug);
    if (!product.is_available || product.stock_quantity <= 0) {
      throw new AppError(`${product.name} is currently out of stock`, 400);
    }

    const cartId = await getOrCreateCartId(client, userId);

    const existingRes = await client.query(
      `SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND product_id = $2 FOR UPDATE`,
      [cartId, product.id]
    );

    const currentQty = existingRes.rows[0]?.quantity || 0;
    const newQty = currentQty + quantity;

    if (newQty > product.stock_quantity) {
      throw new AppError(
        `Only ${product.stock_quantity} unit(s) of ${product.name} available in stock`,
        400
      );
    }

    await client.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, product_id) DO UPDATE
         SET quantity = $3,
             updated_at = NOW()`,
      [cartId, product.id, newQty]
    );

    await client.query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cartId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return getCart(userId);
}

/**
 * Update the quantity of an item in the cart (quantity === 0 removes it).
 */
async function updateItemQuantity(userId, productIdOrSlug, quantity) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const product = await resolveProduct(client, productIdOrSlug);
    const cartId = await getOrCreateCartId(client, userId);

    const existingRes = await client.query(
      `SELECT id FROM cart_items WHERE cart_id = $1 AND product_id = $2`,
      [cartId, product.id]
    );

    if (existingRes.rows.length === 0) {
      throw new AppError('Item not found in cart', 404);
    }

    if (quantity === 0) {
      await client.query(
        `DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2`,
        [cartId, product.id]
      );
    } else {
      if (!product.is_available || product.stock_quantity <= 0) {
        throw new AppError(`${product.name} is currently out of stock`, 400);
      }
      if (quantity > product.stock_quantity) {
        throw new AppError(
          `Only ${product.stock_quantity} unit(s) of ${product.name} available in stock`,
          400
        );
      }

      await client.query(
        `UPDATE cart_items
         SET quantity = $1, updated_at = NOW()
         WHERE cart_id = $2 AND product_id = $3`,
        [quantity, cartId, product.id]
      );
    }

    await client.query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cartId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return getCart(userId);
}

/**
 * Remove a product from the cart.
 */
async function removeItem(userId, productIdOrSlug) {
  const product = await resolveProduct({ query }, productIdOrSlug);
  const cartId = await getOrCreateCartId({ query }, userId);

  const res = await query(
    `DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2 RETURNING id`,
    [cartId, product.id]
  );

  if (res.rows.length === 0) {
    throw new AppError('Item not found in cart', 404);
  }

  await query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cartId]);
  return getCart(userId);
}

/**
 * Clear all items from the user's cart.
 */
async function clearCart(userId) {
  const cartId = await getOrCreateCartId({ query }, userId);
  await query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
  await query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cartId]);
  return getCart(userId);
}

/**
 * Safely merge an anonymous guest cart (from localStorage) into the user's DB cart.
 * Skips unavailable/unknown items and caps merged quantities at available stock.
 */
async function mergeGuestCart(userId, guestItems) {
  const client = await getClient();

  try {
    await client.query('BEGIN');
    const cartId = await getOrCreateCartId(client, userId);

    for (const entry of guestItems) {
      let product;
      try {
        product = await resolveProduct(client, entry.productId);
      } catch {
        continue; // Ignore unknown products from stale localStorage
      }

      if (!product.is_available || product.stock_quantity <= 0) {
        continue;
      }

      const existingRes = await client.query(
        `SELECT quantity FROM cart_items WHERE cart_id = $1 AND product_id = $2 FOR UPDATE`,
        [cartId, product.id]
      );

      const currentQty = existingRes.rows[0]?.quantity || 0;
      const mergedQty = Math.min(product.stock_quantity, currentQty + entry.quantity);

      if (mergedQty > 0) {
        await client.query(
          `INSERT INTO cart_items (cart_id, product_id, quantity)
           VALUES ($1, $2, $3)
           ON CONFLICT (cart_id, product_id) DO UPDATE
             SET quantity = $3,
                 updated_at = NOW()`,
          [cartId, product.id, mergedQty]
        );
      }
    }

    await client.query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cartId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return getCart(userId);
}

module.exports = {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
  mergeGuestCart,
};
