const crypto = require('node:crypto');

/**
 * Generate a unique, human-readable Elora order number:
 * e.g. ELR-20261230-A1B2C3
 */
function generateOrderId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ELR-${y}${m}${d}-${rand}`;
}

module.exports = {
  generateOrderId,
};
