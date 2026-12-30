const { z } = require('zod');

const productIdSchema = z
  .union([z.number().int().positive(), z.string().trim().min(1)])
  .transform((val) => val);

const addToCartSchema = z.object({
  productId: productIdSchema,
  quantity: z
    .number({ required_error: 'Quantity is required' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity cannot exceed 99')
    .default(1),
});

const updateCartItemSchema = z.object({
  quantity: z
    .number({ required_error: 'Quantity is required' })
    .int('Quantity must be a whole number')
    .min(0, 'Quantity cannot be negative')
    .max(99, 'Quantity cannot exceed 99'),
});

const mergeCartSchema = z.object({
  items: z
    .array(
      z.object({
        productId: productIdSchema,
        quantity: z.number().int().min(1).max(99),
      })
    )
    .max(100),
});

module.exports = {
  addToCartSchema,
  updateCartItemSchema,
  mergeCartSchema,
};
