const orderService = require('../services/orderService');

async function previewOrder(req, res, next) {
  try {
    const preview = await orderService.previewOrder(req.user.id, req.body);
    return res.status(200).json({
      success: true,
      ...preview,
    });
  } catch (err) {
    return next(err);
  }
}

async function createOrder(req, res, next) {
  try {
    const idempotencyKey = req.body.idempotencyKey || req.get('idempotency-key') || null;
    const result = await orderService.createOrder(req.user.id, {
      ...req.body,
      idempotencyKey,
    });

    const statusCode = result.idempotentReplay ? 200 : 201;
    return res.status(statusCode).json({
      success: true,
      message: result.idempotentReplay
        ? 'Order already placed'
        : 'Order confirmed successfully',
      order: result.order,
      items: result.items,
    });
  } catch (err) {
    return next(err);
  }
}

async function getOrders(req, res, next) {
  try {
    const result = await orderService.listCustomerOrders(req.user.id, req.query);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getOrder(req, res, next) {
  try {
    const detail = await orderService.getCustomerOrderDetail(
      req.user.id,
      req.params.idOrOrderNumber
    );
    return res.status(200).json({
      success: true,
      ...detail,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  previewOrder,
  createOrder,
  getOrders,
  getOrder,
};
