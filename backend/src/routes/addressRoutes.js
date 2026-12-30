const express = require('express');
const addressController = require('../controllers/addressController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { createAddressSchema, updateAddressSchema } = require('../validators/addressValidator');

const router = express.Router();

router.use(requireAuth);

router.get('/', addressController.listAddresses);
router.get('/:id', addressController.getAddress);
router.post('/', validate(createAddressSchema), addressController.createAddress);
router.patch('/:id', validate(updateAddressSchema), addressController.updateAddress);
router.delete('/:id', addressController.deleteAddress);
router.patch('/:id/default', addressController.setDefaultAddress);

module.exports = router;
