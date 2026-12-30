const { getClient, query } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');
const { calculateTotals, roundMoney } = require('../utils/pricing');
const { generateOrderId } = require('../utils/generateOrderId');

/**
 * Preview order summary from the user's current cart on the backend.
 */
async function previewOrder(userId, { addressId, couponCode }) {
  if (addressId) {
    const addrRes = await query(
      `SELECT id FROM addresses WHERE id = $1 AND user_id = $2`,
      [addressId, userId]
    );
    if (addrRes.rows.length === 0) {
      throw new AppError('Delivery address not found', 404);
    }
  }

  const cartItemsRes = await query(
    `SELECT ci.quantity,
            p.id AS product_id,
            p.name,
            p.price,
            p.mrp,
            p.weight,
            p.image_url,
            p.stock_quantity,
            p.is_available
     FROM carts c
     JOIN cart_items ci ON ci.cart_id = c.id
     JOIN products p ON p.id = ci.product_id
     WHERE c.user_id = $1
     ORDER BY ci.id ASC`,
    [userId]
  );

  if (cartItemsRes.rows.length === 0) {
    throw new AppError('Your cart is empty', 400);
  }

  const items = cartItemsRes.rows.map((row) => ({
    ...row,
    price: Number(row.price),
    mrp: Number(row.mrp),
  }));

  const summary = calculateTotals(items, couponCode);
  return { items, summary };
}

/**
 * Create an order inside a single ACID PostgreSQL transaction:
 * - Checks idempotency key to prevent duplicate orders
 * - Verifies address ownership
 * - Locks cart and product inventory rows (FOR UPDATE)
 * - Verifies stock & availability
 * - Computes totals purely on the backend
 * - Creates order, order_items (price/name snapshots), order_status_history, payments
 * - Deducts inventory and clears cart items
 */
async function createOrder(userId, { addressId, paymentMethod, couponCode, idempotencyKey }) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    // 1. Idempotency check to prevent duplicate orders from repeated requests
    if (idempotencyKey) {
      const existingOrder = await client.query(
        `SELECT * FROM orders WHERE user_id = $1 AND idempotency_key = $2`,
        [userId, idempotencyKey]
      );
      if (existingOrder.rows.length > 0) {
        const order = existingOrder.rows[0];
        const itemsRes = await client.query(
          `SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC`,
          [order.id]
        );
        await client.query('COMMIT');
        return {
          order,
          items: itemsRes.rows,
          idempotentReplay: true,
        };
      }
    }

    // 2. Verify delivery address belongs to the authenticated user
    const addressRes = await client.query(
      `SELECT id FROM addresses WHERE id = $1 AND user_id = $2`,
      [addressId, userId]
    );
    if (addressRes.rows.length === 0) {
      throw new AppError('Delivery address not found', 404);
    }

    // 3. Lock the user's cart row to serialize concurrent checkouts
    const cartRes = await client.query(
      `SELECT id FROM carts WHERE user_id = $1 FOR UPDATE`,
      [userId]
    );
    if (cartRes.rows.length === 0) {
      throw new AppError('Your cart is empty', 400);
    }
    const cartId = cartRes.rows[0].id;

    // 4. Fetch cart item IDs & quantities
    const cartItemsRes = await client.query(
      `SELECT product_id, quantity
       FROM cart_items
       WHERE cart_id = $1
       ORDER BY product_id ASC`,
      [cartId]
    );
    if (cartItemsRes.rows.length === 0) {
      throw new AppError('Your cart is empty', 400);
    }

    const productIds = cartItemsRes.rows.map((r) => r.product_id);

    // 5. Lock relevant product inventory rows in deterministic ID order to prevent overselling & deadlocks
    const productsRes = await client.query(
      `SELECT id, name, price, mrp, stock_quantity, is_available
       FROM products
       WHERE id = ANY($1::int[])
       ORDER BY id ASC
       FOR UPDATE`,
      [productIds]
    );

    const productsById = new Map(productsRes.rows.map((p) => [p.id, p]));
    const orderLineItems = [];

    for (const cartItem of cartItemsRes.rows) {
      const product = productsById.get(cartItem.product_id);
      if (!product || !product.is_available) {
        throw new AppError(
          `${product ? product.name : 'Selected product'} is currently unavailable`,
          400
        );
      }
      if (product.stock_quantity < cartItem.quantity) {
        throw new AppError(
          `Insufficient stock for ${product.name} (available: ${product.stock_quantity})`,
          400
        );
      }

      const unitPrice = Number(product.price);
      const lineSubtotal = roundMoney(unitPrice * cartItem.quantity);

      orderLineItems.push({
        product_id: product.id,
        product_name: product.name,
        quantity: cartItem.quantity,
        unit_price: unitPrice,
        mrp: Number(product.mrp),
        price: unitPrice,
        subtotal: lineSubtotal,
      });
    }

    // 6. Calculate totals purely on the backend
    const totals = calculateTotals(orderLineItems, couponCode);
    const orderNumber = generateOrderId();
    const initialOrderStatus = 'Order Confirmed';
    // COD is confirmed for collection on delivery; UPI/online remain 'pending' until gateway integration
    const initialPaymentStatus = 'pending';

    // 7. Insert order
    const orderRes = await client.query(
      `INSERT INTO orders (
         order_number, user_id, address_id,
         subtotal, delivery_charge, discount, total_amount,
         payment_method, payment_status, order_status, idempotency_key
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        orderNumber,
        userId,
        addressId,
        totals.subtotal,
        totals.delivery_charge,
        totals.discount,
        totals.total_amount,
        paymentMethod,
        initialPaymentStatus,
        initialOrderStatus,
        idempotencyKey || null,
      ]
    );
    const order = orderRes.rows[0];

    // 8. Insert order items (snapshots) & deduct stock
    const savedItems = [];
    for (const item of orderLineItems) {
      const itemRes = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_name, quantity, unit_price, subtotal
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          order.id,
          item.product_id,
          item.product_name,
          item.quantity,
          item.unit_price,
          item.subtotal,
        ]
      );
      savedItems.push(itemRes.rows[0]);

      await client.query(
        `UPDATE products
         SET stock_quantity = stock_quantity - $1,
             updated_at = NOW()
         WHERE id = $2`,
        [item.quantity, item.product_id]
      );
    }

    // 9. Record initial order status history
    await client.query(
      `INSERT INTO order_status_history (order_id, status, note, changed_by)
       VALUES ($1, $2, $3, $4)`,
      [order.id, initialOrderStatus, 'Order placed by customer', userId]
    );

    // 10. Record payment entry (pending)
    await client.query(
      `INSERT INTO payments (order_id, provider, provider_reference, amount, payment_status)
       VALUES ($1, $2, NULL, $3, $4)`,
      [order.id, paymentMethod, totals.total_amount, initialPaymentStatus]
    );

    // 11. Clear purchased cart items
    await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cartId]);
    await client.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [cartId]);

    await client.query('COMMIT');
    return {
      order,
      items: savedItems,
      idempotentReplay: false,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * List all orders belonging to the authenticated customer (newest first).
 */
async function listCustomerOrders(userId, { page = 1, limit = 20 } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));
  const offset = (safePage - 1) * safeLimit;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM orders WHERE user_id = $1`,
    [userId]
  );
  const total = countRes.rows[0].total;

  const ordersRes = await query(
    `SELECT o.id, o.order_number, o.subtotal, o.delivery_charge, o.discount,
            o.total_amount, o.payment_method, o.payment_status, o.order_status,
            o.created_at, o.updated_at,
            COUNT(oi.id)::int AS item_count
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1
     GROUP BY o.id
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $2 OFFSET $3`,
    [userId, safeLimit, offset]
  );

  return {
    orders: ordersRes.rows,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
    },
  };
}

/**
 * Fetch detailed order info (items, delivery address, status history) for a customer.
 */
async function getCustomerOrderDetail(userId, idOrOrderNumber) {
  const isNumeric = /^\d+$/.test(String(idOrOrderNumber));
  const condition = isNumeric ? 'o.id = $1' : 'o.order_number = $1';
  const param = isNumeric ? Number(idOrOrderNumber) : String(idOrOrderNumber).trim();

  const orderRes = await query(
    `SELECT o.*,
            a.recipient_name, a.phone AS address_phone, a.address_line,
            a.apartment, a.landmark, a.city, a.state, a.postal_code, a.address_type
     FROM orders o
     JOIN addresses a ON a.id = o.address_id
     WHERE ${condition} AND o.user_id = $2`,
    [param, userId]
  );

  if (orderRes.rows.length === 0) {
    throw new AppError('Order not found', 404);
  }

  const order = orderRes.rows[0];

  const itemsRes = await query(
    `SELECT id, product_id, product_name, quantity, unit_price, subtotal
     FROM order_items
     WHERE order_id = $1
     ORDER BY id ASC`,
    [order.id]
  );

  const historyRes = await query(
    `SELECT id, status, note, created_at
     FROM order_status_history
     WHERE order_id = $1
     ORDER BY created_at ASC, id ASC`,
    [order.id]
  );

  return {
    order,
    items: itemsRes.rows,
    status_history: historyRes.rows,
  };
}

module.exports = {
  previewOrder,
  createOrder,
  listCustomerOrders,
  getCustomerOrderDetail,
};
