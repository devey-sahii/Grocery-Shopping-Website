const { z } = require('zod');

const createOrderSchema = z.object({
  addressId: z
    .number({ required_error: 'Delivery address is required' })
    .int('Invalid delivery address')
    .positive('Invalid delivery address'),
  paymentMethod: z.enum(['cod', 'upi', 'online'], {
    errorMap: () => ({
      message: 'Payment method must be cod, upi, or online',
    }),
  }),
  couponCode: z.string().trim().max(40).optional().nullable(),
  idempotencyKey: z.string().trim().min(1).max(100).optional().nullable(),
});

const previewOrderSchema = z.object({
  addressId: z.number().int().positive().optional(),
  couponCode: z.string().trim().max(40).optional().nullable(),
});

module.exports = {
  createOrderSchema,
  previewOrderSchema,
};
