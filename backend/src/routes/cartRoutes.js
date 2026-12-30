const express = require('express');
const cartController = require('../controllers/cartController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const {
  addToCartSchema,
  updateCartItemSchema,
  mergeCartSchema,
} = require('../validators/cartValidator');

const router = express.Router();

router.use(requireAuth);

router.get('/', cartController.getCart);
router.post('/items', validate(addToCartSchema), cartController.addItem);
router.patch('/items/:productId', validate(updateCartItemSchema), cartController.updateItem);
router.delete('/items/:productId', cartController.removeItem);
router.delete('/', cartController.clearCart);
router.post('/merge', validate(mergeCartSchema), cartController.mergeCart);

module.exports = router;
