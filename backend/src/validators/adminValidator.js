const { z } = require('zod');

const createProductSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .min(2)
      .max(180),
    description: z.string().trim().max(1000).optional().nullable(),
    brand: z.string().trim().max(100).optional().nullable(),
    category_id: z.number().int().positive(),
    price: z.number().nonnegative(),
    mrp: z.number().nonnegative(),
    weight: z.string().trim().max(60).optional().nullable(),
    image_url: z.string().trim().max(500).optional().nullable(),
    stock_quantity: z.number().int().nonnegative().default(0),
    is_available: z.boolean().default(true),
  })
  .refine((data) => data.mrp >= data.price, {
    message: 'MRP must be greater than or equal to price',
    path: ['mrp'],
  });

const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
    brand: z.string().trim().max(100).optional().nullable(),
    category_id: z.number().int().positive().optional(),
    price: z.number().nonnegative().optional(),
    mrp: z.number().nonnegative().optional(),
    weight: z.string().trim().max(60).optional().nullable(),
    image_url: z.string().trim().max(500).optional().nullable(),
    stock_quantity: z.number().int().nonnegative().optional(),
    is_available: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

const updateInventorySchema = z
  .object({
    stock_quantity: z.number().int().nonnegative().optional(),
    is_available: z.boolean().optional(),
  })
  .refine(
    (data) => data.stock_quantity !== undefined || data.is_available !== undefined,
    { message: 'Provide stock_quantity or is_available' }
  );

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .min(2)
    .max(120),
  parent_category_id: z.number().int().positive().optional().nullable(),
});

const updateCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    parent_category_id: z.number().int().positive().optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

module.exports = {
  createProductSchema,
  updateProductSchema,
  updateInventorySchema,
  createCategorySchema,
  updateCategorySchema,
};
