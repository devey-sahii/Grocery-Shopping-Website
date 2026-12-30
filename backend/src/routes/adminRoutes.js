const express = require('express');
const adminController = require('../controllers/adminController');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const {
  createProductSchema,
  updateProductSchema,
  updateInventorySchema,
  createCategorySchema,
  updateCategorySchema,
} = require('../validators/adminValidator');
const { updateOrderStatusSchema } = require('../services/trackingService');

const router = express.Router();

// All admin routes require authentication AND admin role
router.use(requireAuth, requireAdmin);

router.get('/customers', adminController.getCustomers);

router.post('/products', validate(createProductSchema), adminController.createProduct);
router.patch('/products/:id', validate(updateProductSchema), adminController.updateProduct);
router.patch(
  '/products/:id/inventory',
  validate(updateInventorySchema),
  adminController.updateInventory
);
router.delete('/products/:id', adminController.deleteProduct);

router.post('/categories', validate(createCategorySchema), adminController.createCategory);
router.patch('/categories/:id', validate(updateCategorySchema), adminController.updateCategory);

router.get('/orders', adminController.getOrders);
router.patch(
  '/orders/:idOrOrderNumber/status',
  validate(updateOrderStatusSchema),
  adminController.updateOrderStatus
);

router.get('/payments', adminController.getPayments);

module.exports = router;
