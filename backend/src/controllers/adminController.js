const adminService = require('../services/adminService');
const trackingService = require('../services/trackingService');
const { AppError } = require('../middleware/errorMiddleware');

function parsePositiveId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid ID', 400);
  }
  return id;
}

async function getCustomers(req, res, next) {
  try {
    const result = await adminService.listCustomers(req.query);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const product = await adminService.createProduct(req.body);
    return res.status(201).json({ success: true, product });
  } catch (err) {
    return next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const product = await adminService.updateProduct(parsePositiveId(req.params.id), req.body);
    return res.status(200).json({ success: true, product });
  } catch (err) {
    return next(err);
  }
}

async function updateInventory(req, res, next) {
  try {
    const product = await adminService.updateInventory(
      parsePositiveId(req.params.id),
      req.body
    );
    return res.status(200).json({ success: true, product });
  } catch (err) {
    return next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    await adminService.deleteProduct(parsePositiveId(req.params.id));
    return res.status(200).json({ success: true, message: 'Product deleted' });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const category = await adminService.createCategory(req.body);
    return res.status(201).json({ success: true, category });
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const category = await adminService.updateCategory(
      parsePositiveId(req.params.id),
      req.body
    );
    return res.status(200).json({ success: true, category });
  } catch (err) {
    return next(err);
  }
}

async function getOrders(req, res, next) {
  try {
    const result = await adminService.listAllOrders(req.query);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const result = await trackingService.updateOrderStatus(req.params.idOrOrderNumber, {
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

async function getPayments(req, res, next) {
  try {
    const result = await adminService.listPayments(req.query);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCustomers,
  createProduct,
  updateProduct,
  updateInventory,
  deleteProduct,
  createCategory,
  updateCategory,
  getOrders,
  updateOrderStatus,
  getPayments,
};
