const express = require('express');
const trackingController = require('../controllers/trackingController');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { updateOrderStatusSchema } = require('../services/trackingService');

const router = express.Router();

router.use(requireAuth);

router.get('/:orderNumber', trackingController.trackOrder);
router.patch(
  '/:orderNumber/status',
  requireAdmin,
  validate(updateOrderStatusSchema),
  trackingController.updateStatus
);

module.exports = router;
