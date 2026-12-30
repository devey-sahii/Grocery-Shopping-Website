const express = require('express');
const productController = require('../controllers/productController');

const productRouter = express.Router();
productRouter.get('/', productController.getProducts);
productRouter.get('/:idOrSlug', productController.getProduct);

const categoryRouter = express.Router();
categoryRouter.get('/', productController.getCategories);
categoryRouter.get('/:idOrSlug/subcategories', productController.getSubcategories);

module.exports = {
  productRouter,
  categoryRouter,
};
