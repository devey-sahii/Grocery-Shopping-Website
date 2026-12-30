const cartService = require('../services/cartService');

async function getCart(req, res, next) {
  try {
    const cart = await cartService.getCart(req.user.id, req.query.coupon);
    return res.status(200).json({
      success: true,
      ...cart,
    });
  } catch (err) {
    return next(err);
  }
}

async function addItem(req, res, next) {
  try {
    const cart = await cartService.addItem(
      req.user.id,
      req.body.productId,
      req.body.quantity
    );
    return res.status(200).json({
      success: true,
      message: 'Item added to cart',
      ...cart,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateItem(req, res, next) {
  try {
    const cart = await cartService.updateItemQuantity(
      req.user.id,
      req.params.productId,
      req.body.quantity
    );
    return res.status(200).json({
      success: true,
      message: 'Cart updated',
      ...cart,
    });
  } catch (err) {
    return next(err);
  }
}

async function removeItem(req, res, next) {
  try {
    const cart = await cartService.removeItem(req.user.id, req.params.productId);
    return res.status(200).json({
      success: true,
      message: 'Item removed from cart',
      ...cart,
    });
  } catch (err) {
    return next(err);
  }
}

async function clearCart(req, res, next) {
  try {
    const cart = await cartService.clearCart(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Cart cleared',
      ...cart,
    });
  } catch (err) {
    return next(err);
  }
}

async function mergeCart(req, res, next) {
  try {
    const cart = await cartService.mergeGuestCart(req.user.id, req.body.items);
    return res.status(200).json({
      success: true,
      message: 'Cart merged successfully',
      ...cart,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCart,
  addItem,
  updateItem,
  removeItem,
  clearCart,
  mergeCart,
};
