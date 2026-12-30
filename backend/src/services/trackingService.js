const { z } = require('zod');
const { query, getClient } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');

const ORDER_STATUSES = [
  'Order Confirmed',
  'Processing',
  'Packed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const ALLOWED_STATUS_TRANSITIONS = {
  'Order Confirmed': ['Processing', 'Cancelled'],
  Processing: ['Packed', 'Cancelled'],
  Packed: ['Out for Delivery', 'Cancelled'],
  'Out for Delivery': ['Delivered', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
};

const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    errorMap: () => ({
      message: `Status must be one of: ${ORDER_STATUSES.join(', ')}`,
    }),
  }),
  note: z.string().trim().max(300).optional().nullable(),
});

/**
 * Customer order tracking lookup by order_number (scoped to authenticated user).
 */
async function getOrderTracking(userId, orderNumber) {
  const orderRes = await query(
    `SELECT id, order_number, order_status, payment_method, payment_status,
            total_amount, created_at, updated_at
     FROM orders
     WHERE order_number = $1 AND user_id = $2`,
    [String(orderNumber).trim(), userId]
  );

  if (orderRes.rows.length === 0) {
    throw new AppError('Order not found', 404);
  }

  const order = orderRes.rows[0];

  const historyRes = await query(
    `SELECT id, status, note, created_at
     FROM order_status_history
     WHERE order_id = $1
     ORDER BY created_at ASC, id ASC`,
    [order.id]
  );

  return {
    order,
    timeline: historyRes.rows,
  };
}

/**
 * Admin-only order status transition with strict state-machine validation.
 */
async function updateOrderStatus(idOrOrderNumber, { status, note, adminUserId }) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const isNumeric = /^\d+$/.test(String(idOrOrderNumber));
    const condition = isNumeric ? 'id = $1' : 'order_number = $1';
    const param = isNumeric ? Number(idOrOrderNumber) : String(idOrOrderNumber).trim();

    const orderRes = await client.query(
      `SELECT * FROM orders WHERE ${condition} FOR UPDATE`,
      [param]
    );

    if (orderRes.rows.length === 0) {
      throw new AppError('Order not found', 404);
    }

    const order = orderRes.rows[0];
    const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.order_status] || [];

    if (!allowedNext.includes(status)) {
      throw new AppError(
        `Invalid status transition from "${order.order_status}" to "${status}"`,
        400
      );
    }

    // Restore stock if order is cancelled
    if (status === 'Cancelled') {
      const itemsRes = await client.query(
        `SELECT product_id, quantity FROM order_items WHERE order_id = $1`,
        [order.id]
      );
      for (const item of itemsRes.rows) {
        await client.query(
          `UPDATE products
           SET stock_quantity = stock_quantity + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [item.quantity, item.product_id]
        );
      }
    }

    const updatedOrderRes = await client.query(
      `UPDATE orders
       SET order_status = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, order.id]
    );

    await client.query(
      `INSERT INTO order_status_history (order_id, status, note, changed_by)
       VALUES ($1, $2, $3, $4)`,
      [order.id, status, note || `Status updated to ${status}`, adminUserId]
    );

    const historyRes = await client.query(
      `SELECT id, status, note, created_at
       FROM order_status_history
       WHERE order_id = $1
       ORDER BY created_at ASC, id ASC`,
      [order.id]
    );

    await client.query('COMMIT');
    return {
      order: updatedOrderRes.rows[0],
      timeline: historyRes.rows,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  ORDER_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  updateOrderStatusSchema,
  getOrderTracking,
  updateOrderStatus,
};
