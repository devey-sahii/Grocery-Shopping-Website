const { z } = require('zod');

const optionalText = (maxLen) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((val) => (val === '' || val === undefined ? null : val));

const addressTypeSchema = z
  .string()
  .trim()
  .transform((val) => val.toLowerCase())
  .pipe(
    z.enum(['home', 'work', 'other'], {
      errorMap: () => ({
        message: 'Address type must be Home, Work, or Other',
      }),
    })
  );

const createAddressSchema = z.object({
  recipient_name: z
    .string({ required_error: 'Recipient name is required' })
    .trim()
    .min(2, 'Recipient name must be at least 2 characters')
    .max(120, 'Recipient name must be at most 120 characters'),
  phone: z
    .string({ required_error: 'Phone number is required' })
    .trim()
    .regex(
      /^\+?[0-9\s-]{10,15}$/,
      'Please provide a valid phone number (10 to 15 digits)'
    ),
  address_line: z
    .string({ required_error: 'Address line is required' })
    .trim()
    .min(5, 'Address line must be at least 5 characters')
    .max(500, 'Address line is too long'),
  apartment: optionalText(120),
  landmark: optionalText(160),
  city: z
    .string({ required_error: 'City is required' })
    .trim()
    .min(2, 'City must be at least 2 characters')
    .max(80, 'City must be at most 80 characters'),
  state: z
    .string({ required_error: 'State is required' })
    .trim()
    .min(2, 'State must be at least 2 characters')
    .max(80, 'State must be at most 80 characters'),
  postal_code: z
    .string({ required_error: 'Postal code is required' })
    .trim()
    .regex(/^\d{6}$/, 'Indian postal code must be exactly 6 digits'),
  address_type: addressTypeSchema.optional().default('home'),
  is_default: z.boolean().optional().default(false),
});

const updateAddressSchema = z
  .object({
    recipient_name: z
      .string()
      .trim()
      .min(2, 'Recipient name must be at least 2 characters')
      .max(120, 'Recipient name must be at most 120 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(
        /^\+?[0-9\s-]{10,15}$/,
        'Please provide a valid phone number (10 to 15 digits)'
      )
      .optional(),
    address_line: z
      .string()
      .trim()
      .min(5, 'Address line must be at least 5 characters')
      .max(500, 'Address line is too long')
      .optional(),
    apartment: optionalText(120),
    landmark: optionalText(160),
    city: z
      .string()
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(80, 'City must be at most 80 characters')
      .optional(),
    state: z
      .string()
      .trim()
      .min(2, 'State must be at least 2 characters')
      .max(80, 'State must be at most 80 characters')
      .optional(),
    postal_code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Indian postal code must be exactly 6 digits')
      .optional(),
    address_type: addressTypeSchema.optional(),
    is_default: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

module.exports = {
  createAddressSchema,
  updateAddressSchema,
};
