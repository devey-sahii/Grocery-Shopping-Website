const FREE_DELIVERY_MIN = 499;
const DELIVERY_FEE = 25;

const COUPONS = {
  ELORA10: {
    code: 'ELORA10',
    label: '10% off (up to ₹100)',
    type: 'percent',
    value: 10,
    max: 100,
    minOrder: 0,
  },
  FRESH50: {
    code: 'FRESH50',
    label: '₹50 off on ₹299+',
    type: 'flat',
    value: 50,
    max: 50,
    minOrder: 299,
  },
};

function roundMoney(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate cart / order totals purely on the backend from DB product prices.
 */
function calculateTotals(items, rawCouponCode) {
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0)
  );

  const mrpTotal = roundMoney(
    items.reduce((sum, item) => sum + Number(item.mrp) * Number(item.quantity), 0)
  );

  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity), 0);

  const deliveryCharge =
    subtotal === 0 || subtotal >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE;

  let discount = 0;
  let appliedCoupon = null;

  if (rawCouponCode && typeof rawCouponCode === 'string') {
    const code = rawCouponCode.trim().toUpperCase();
    const coupon = COUPONS[code];
    if (coupon && subtotal >= coupon.minOrder && subtotal > 0) {
      if (coupon.type === 'percent') {
        discount = Math.min(coupon.max, roundMoney((subtotal * coupon.value) / 100));
      } else if (coupon.type === 'flat') {
        discount = Math.min(coupon.max, subtotal);
      }
      appliedCoupon = {
        code: coupon.code,
        label: coupon.label,
      };
    }
  }

  const totalAmount = roundMoney(Math.max(0, subtotal + deliveryCharge - discount));

  return {
    item_count: itemCount,
    subtotal,
    mrp_total: mrpTotal,
    savings_on_mrp: roundMoney(Math.max(0, mrpTotal - subtotal)),
    delivery_charge: deliveryCharge,
    discount,
    total_amount: totalAmount,
    free_delivery_threshold: FREE_DELIVERY_MIN,
    applied_coupon: appliedCoupon,
  };
}

module.exports = {
  FREE_DELIVERY_MIN,
  DELIVERY_FEE,
  COUPONS,
  roundMoney,
  calculateTotals,
};
