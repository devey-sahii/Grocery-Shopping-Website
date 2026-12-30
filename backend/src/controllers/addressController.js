const addressService = require('../services/addressService');
const { AppError } = require('../middleware/errorMiddleware');

function parseAddressId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid address ID', 400);
  }
  return id;
}

async function listAddresses(req, res, next) {
  try {
    const addresses = await addressService.listAddresses(req.user.id);
    return res.status(200).json({
      success: true,
      addresses,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAddress(req, res, next) {
  try {
    const addressId = parseAddressId(req.params.id);
    const address = await addressService.getAddressById(req.user.id, addressId);
    return res.status(200).json({
      success: true,
      address,
    });
  } catch (err) {
    return next(err);
  }
}

async function createAddress(req, res, next) {
  try {
    const address = await addressService.createAddress(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      message: 'Address added successfully',
      address,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAddress(req, res, next) {
  try {
    const addressId = parseAddressId(req.params.id);
    const address = await addressService.updateAddress(req.user.id, addressId, req.body);
    return res.status(200).json({
      success: true,
      message: 'Address updated successfully',
      address,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteAddress(req, res, next) {
  try {
    const addressId = parseAddressId(req.params.id);
    await addressService.deleteAddress(req.user.id, addressId);
    return res.status(200).json({
      success: true,
      message: 'Address deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}

async function setDefaultAddress(req, res, next) {
  try {
    const addressId = parseAddressId(req.params.id);
    const address = await addressService.setDefaultAddress(req.user.id, addressId);
    return res.status(200).json({
      success: true,
      message: 'Default address updated successfully',
      address,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAddresses,
  getAddress,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
