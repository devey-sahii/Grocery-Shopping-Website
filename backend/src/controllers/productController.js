const productService = require('../services/productService');

async function getProducts(req, res, next) {
  try {
    const result = await productService.listProducts(req.query);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getProduct(req, res, next) {
  try {
    const product = await productService.getProductByIdOrSlug(req.params.idOrSlug);
    return res.status(200).json({
      success: true,
      product,
    });
  } catch (err) {
    return next(err);
  }
}

async function getCategories(req, res, next) {
  try {
    const categories = await productService.listCategories();
    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (err) {
    return next(err);
  }
}

async function getSubcategories(req, res, next) {
  try {
    const result = await productService.listSubcategories(req.params.idOrSlug);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProducts,
  getProduct,
  getCategories,
  getSubcategories,
};
