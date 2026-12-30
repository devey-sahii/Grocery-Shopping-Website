const { z } = require('zod');

const updateProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name must be at most 120 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(
        /^\+?[0-9\s-]{10,15}$/,
        'Please provide a valid phone number (10 to 15 digits)'
      )
      .optional(),
  })
  .refine((data) => data.fullName !== undefined || data.phone !== undefined, {
    message: 'At least one field (fullName or phone) must be provided',
  });

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(8, 'New password must be at least 8 characters long')
      .max(100, 'New password must be at most 100 characters')
      .regex(/[A-Za-z]/, 'New password must contain at least one letter')
      .regex(/[0-9]/, 'New password must contain at least one number'),
    confirmNewPassword: z.string({
      required_error: 'Confirm new password is required',
    }),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  });

module.exports = {
  updateProfileSchema,
  changePasswordSchema,
};
