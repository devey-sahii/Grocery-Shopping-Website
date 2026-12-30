const trackingService = require('../services/trackingService');

async function trackOrder(req, res, next) {
  try {
    const result = await trackingService.getOrderTracking(
      req.user.id,
      req.params.orderNumber
    );
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const result = await trackingService.updateOrderStatus(req.params.orderNumber, {
      status: req.body.status,
      note: req.body.note,
      adminUserId: req.user.id,
    });
    return res.status(200).json({
      success: true,
      message: `Order status updated to ${req.body.status}`,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  trackOrder,
  updateStatus,
};
