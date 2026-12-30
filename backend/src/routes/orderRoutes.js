const express = require('express');
const orderController = require('../controllers/orderController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { createOrderSchema, previewOrderSchema } = require('../validators/orderValidator');

const router = express.Router();

router.use(requireAuth);

router.get('/', orderController.getOrders);
router.get('/:idOrOrderNumber', orderController.getOrder);
router.post('/preview', validate(previewOrderSchema), orderController.previewOrder);
router.post('/', validate(createOrderSchema), orderController.createOrder);

module.exports = router;
