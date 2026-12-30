const { query } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');

function parsePagination(page, limit) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  return {
    page: safePage,
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  };
}

async function listCustomers({ page, limit } = {}) {
  const { page: p, limit: l, offset } = parsePagination(page, limit);
  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM users WHERE role = 'customer'`
  );
  const total = countRes.rows[0].total;

  const res = await query(
    `SELECT id, full_name, email, phone, role, created_at, updated_at
     FROM users
     WHERE role = 'customer'
     ORDER BY created_at DESC, id DESC
     LIMIT $1 OFFSET $2`,
    [l, offset]
  );

  return {
    customers: res.rows,
    pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) || 1 },
  };
}

async function createProduct(data) {
  try {
    const res = await query(
      `INSERT INTO products (
         name, slug, description, brand, category_id,
         price, mrp, weight, image_url, stock_quantity, is_available
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.name,
        data.slug,
        data.description ?? null,
        data.brand ?? null,
        data.category_id,
        data.price,
        data.mrp,
        data.weight ?? null,
        data.image_url ?? null,
        data.stock_quantity,
        data.is_available,
      ]
    );
    return res.rows[0];
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError('A product with this slug already exists', 409);
    }
    if (err.code === '23503') {
      throw new AppError('Invalid category_id', 400);
    }
    throw err;
  }
}

async function updateProduct(productId, data) {
  const existingRes = await query('SELECT * FROM products WHERE id = $1', [productId]);
  if (existingRes.rows.length === 0) {
    throw new AppError('Product not found', 404);
  }

  const current = existingRes.rows[0];
  const nextPrice = data.price !== undefined ? data.price : Number(current.price);
  const nextMrp = data.mrp !== undefined ? data.mrp : Number(current.mrp);
  if (nextMrp < nextPrice) {
    throw new AppError('MRP must be greater than or equal to price', 400);
  }

  const fields = [];
  const values = [];
  let idx = 1;

  for (const key of [
    'name',
    'description',
    'brand',
    'category_id',
    'price',
    'mrp',
    'weight',
    'image_url',
    'stock_quantity',
    'is_available',
  ]) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      fields.push(`${key} = $${idx}`);
      values.push(data[key]);
      idx += 1;
    }
  }

  fields.push('updated_at = NOW()');
  values.push(productId);

  const res = await query(
    `UPDATE products SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  );
  return res.rows[0];
}

async function updateInventory(productId, { stock_quantity, is_available }) {
  const res = await query(
    `UPDATE products
     SET stock_quantity = COALESCE($1, stock_quantity),
         is_available = COALESCE($2, is_available),
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [stock_quantity ?? null, is_available ?? null, productId]
  );

  if (res.rows.length === 0) {
    throw new AppError('Product not found', 404);
  }
  return res.rows[0];
}

async function deleteProduct(productId) {
  try {
    const res = await query('DELETE FROM products WHERE id = $1 RETURNING id', [productId]);
    if (res.rows.length === 0) {
      throw new AppError('Product not found', 404);
    }
  } catch (err) {
    if (err.code === '23503') {
      throw new AppError(
        'Cannot delete product with existing orders; mark it unavailable instead',
        409
      );
    }
    throw err;
  }
}

async function createCategory({ name, slug, parent_category_id }) {
  try {
    const res = await query(
      `INSERT INTO categories (name, slug, parent_category_id)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, slug, parent_category_id ?? null]
    );
    return res.rows[0];
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError('A category with this slug already exists', 409);
    }
    if (err.code === '23503') {
      throw new AppError('Invalid parent_category_id', 400);
    }
    throw err;
  }
}

async function updateCategory(categoryId, data) {
  const fields = [];
  const values = [];
  let idx = 1;

  for (const key of ['name', 'parent_category_id']) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      fields.push(`${key} = $${idx}`);
      values.push(data[key]);
      idx += 1;
    }
  }
  values.push(categoryId);

  const res = await query(
    `UPDATE categories SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  );

  if (res.rows.length === 0) {
    throw new AppError('Category not found', 404);
  }
  return res.rows[0];
}

async function listAllOrders({ page, limit, status } = {}) {
  const { page: p, limit: l, offset } = parsePagination(page, limit);
  const params = [];
  let whereClause = '';
  let idx = 1;

  if (status) {
    whereClause = `WHERE o.order_status = $${idx}`;
    params.push(status);
    idx += 1;
  }

  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM orders o ${whereClause}`,
    params
  );
  const total = countRes.rows[0].total;

  const ordersRes = await query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${whereClause}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, l, offset]
  );

  return {
    orders: ordersRes.rows,
    pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) || 1 },
  };
}

async function listPayments({ page, limit } = {}) {
  const { page: p, limit: l, offset } = parsePagination(page, limit);
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM payments`);
  const total = countRes.rows[0].total;

  const res = await query(
    `SELECT pay.id, pay.order_id, o.order_number, pay.provider,
            pay.provider_reference, pay.amount, pay.payment_status, pay.created_at
     FROM payments pay
     JOIN orders o ON o.id = pay.order_id
     ORDER BY pay.created_at DESC, pay.id DESC
     LIMIT $1 OFFSET $2`,
    [l, offset]
  );

  return {
    payments: res.rows,
    pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) || 1 },
  };
}

module.exports = {
  listCustomers,
  createProduct,
  updateProduct,
  updateInventory,
  deleteProduct,
  createCategory,
  updateCategory,
  listAllOrders,
  listPayments,
};
