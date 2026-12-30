const { query } = require('../config/database');
const { AppError } = require('../middleware/errorMiddleware');

const SORT_CLAUSES = {
  price_asc: 'p.price ASC, p.id ASC',
  low: 'p.price ASC, p.id ASC',
  price_desc: 'p.price DESC, p.id ASC',
  high: 'p.price DESC, p.id ASC',
  discount_desc:
    'CASE WHEN p.mrp > 0 THEN ((p.mrp - p.price) / p.mrp) ELSE 0 END DESC, p.id ASC',
  off: 'CASE WHEN p.mrp > 0 THEN ((p.mrp - p.price) / p.mrp) ELSE 0 END DESC, p.id ASC',
  default: 'p.id ASC',
};

function formatProduct(row) {
  const price = Number(row.price);
  const mrp = Number(row.mrp);
  const discountPercent = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    brand: row.brand,
    category_id: row.category_id,
    category_name: row.category_name,
    category_slug: row.category_slug,
    parent_category_id: row.parent_category_id,
    parent_category_slug: row.parent_category_slug,
    price,
    mrp,
    discount_percent: discountPercent,
    weight: row.weight,
    image_url: row.image_url,
    stock_quantity: row.stock_quantity,
    is_available: row.is_available,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * List products with filtering, search, sorting, and pagination.
 */
async function listProducts({
  page = 1,
  limit = 18,
  category,
  subcategory,
  search,
  available,
  sort = 'default',
}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 18));
  const offset = (safePage - 1) * safeLimit;

  const conditions = [];
  const params = [];
  let idx = 1;

  if (category) {
    const isNumeric = /^\d+$/.test(String(category));
    if (isNumeric) {
      conditions.push(`(c.id = $${idx} OR c.parent_category_id = $${idx})`);
      params.push(Number(category));
    } else {
      conditions.push(`(c.slug = $${idx} OR pc.slug = $${idx})`);
      params.push(String(category).trim().toLowerCase());
    }
    idx += 1;
  }

  if (subcategory) {
    const isNumeric = /^\d+$/.test(String(subcategory));
    if (isNumeric) {
      conditions.push(`c.id = $${idx}`);
      params.push(Number(subcategory));
    } else {
      conditions.push(`c.slug = $${idx}`);
      params.push(String(subcategory).trim().toLowerCase());
    }
    idx += 1;
  }

  if (search && String(search).trim() !== '') {
    const pattern = `%${String(search).trim()}%`;
    conditions.push(
      `(p.name ILIKE $${idx} OR p.brand ILIKE $${idx} OR p.description ILIKE $${idx} OR c.name ILIKE $${idx})`
    );
    params.push(pattern);
    idx += 1;
  }

  if (available === 'true' || available === true) {
    conditions.push('p.is_available = TRUE AND p.stock_quantity > 0');
  } else if (available === 'false' || available === false) {
    conditions.push('(p.is_available = FALSE OR p.stock_quantity = 0)');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = SORT_CLAUSES[sort] || SORT_CLAUSES.default;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM products p
     JOIN categories c ON c.id = p.category_id
     LEFT JOIN categories pc ON pc.id = c.parent_category_id
     ${whereClause}`,
    params
  );
  const total = countRes.rows[0].total;

  const dataParams = [...params, safeLimit, offset];
  const rowsRes = await query(
    `SELECT p.*,
            c.name AS category_name,
            c.slug AS category_slug,
            c.parent_category_id,
            pc.slug AS parent_category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     LEFT JOIN categories pc ON pc.id = c.parent_category_id
     ${whereClause}
     ORDER BY ${orderBy}
     LIMIT $${idx} OFFSET $${idx + 1}`,
    dataParams
  );

  return {
    products: rowsRes.rows.map(formatProduct),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
    },
  };
}

/**
 * Fetch a single product by numeric ID or slug.
 */
async function getProductByIdOrSlug(idOrSlug) {
  const isNumeric = /^\d+$/.test(String(idOrSlug));
  const condition = isNumeric ? 'p.id = $1' : 'p.slug = $1';
  const param = isNumeric ? Number(idOrSlug) : String(idOrSlug).trim().toLowerCase();

  const res = await query(
    `SELECT p.*,
            c.name AS category_name,
            c.slug AS category_slug,
            c.parent_category_id,
            pc.slug AS parent_category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     LEFT JOIN categories pc ON pc.id = c.parent_category_id
     WHERE ${condition}`,
    [param]
  );

  if (res.rows.length === 0) {
    throw new AppError('Product not found', 404);
  }

  return formatProduct(res.rows[0]);
}

/**
 * Fetch all categories structured as top-level categories with nested subcategories.
 */
async function listCategories() {
  const res = await query(
    `SELECT id, name, slug, parent_category_id, created_at
     FROM categories
     ORDER BY parent_category_id NULLS FIRST, id ASC`
  );

  const parents = [];
  const byId = new Map();

  for (const row of res.rows) {
    if (row.parent_category_id === null) {
      const cat = { ...row, subcategories: [] };
      parents.push(cat);
      byId.set(row.id, cat);
    }
  }

  for (const row of res.rows) {
    if (row.parent_category_id !== null) {
      const parent = byId.get(row.parent_category_id);
      if (parent) {
        parent.subcategories.push(row);
      }
    }
  }

  return parents;
}

/**
 * Fetch subcategories for a given parent category ID or slug.
 */
async function listSubcategories(parentIdOrSlug) {
  const isNumeric = /^\d+$/.test(String(parentIdOrSlug));
  const parentCondition = isNumeric ? 'id = $1' : 'slug = $1';
  const parentParam = isNumeric
    ? Number(parentIdOrSlug)
    : String(parentIdOrSlug).trim().toLowerCase();

  const parentRes = await query(
    `SELECT id, name, slug FROM categories WHERE ${parentCondition}`,
    [parentParam]
  );

  if (parentRes.rows.length === 0) {
    throw new AppError('Category not found', 404);
  }

  const parent = parentRes.rows[0];
  const subRes = await query(
    `SELECT id, name, slug, parent_category_id, created_at
     FROM categories
     WHERE parent_category_id = $1
     ORDER BY id ASC`,
    [parent.id]
  );

  return {
    parent,
    subcategories: subRes.rows,
  };
}

module.exports = {
  listProducts,
  getProductByIdOrSlug,
  listCategories,
  listSubcategories,
};
