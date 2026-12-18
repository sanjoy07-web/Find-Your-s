const express = require('express');
const { dbAsync } = require('../db/database');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Get active coupons
router.get('/', async (req, res) => {
  try {
    const coupons = await dbAsync.all('SELECT code, discount_type, discount_value, min_order, expiry_date FROM coupons WHERE is_active = 1');
    res.json(coupons);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch coupons.' });
  }
});

// Validate coupon against subtotal
router.post('/validate', optionalAuth, async (req, res) => {
  try {
    const { code, subtotal = 0 } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'Coupon code is required.' });
    }

    const coupon = await dbAsync.get(
      'SELECT * FROM coupons WHERE UPPER(code) = ? AND is_active = 1',
      [code.trim().toUpperCase()]
    );

    if (!coupon) {
      return res.status(404).json({ error: 'Invalid coupon code.' });
    }

    // Check expiry
    if (coupon.expiry_date && new Date(coupon.expiry_date) < new Date()) {
      return res.status(400).json({ error: 'This coupon has expired.' });
    }

    // Check minimum order
    const numSubtotal = parseFloat(subtotal);
    if (numSubtotal < coupon.min_order) {
      return res.status(400).json({
        error: `Minimum order amount of ₹${coupon.min_order} required for coupon ${coupon.code}.`
      });
    }

    // Calculate discount
    let discountAmount = 0;
    if (coupon.discount_type === 'percentage') {
      discountAmount = Math.round((numSubtotal * coupon.discount_value) / 100.0);
    } else {
      discountAmount = coupon.discount_value;
    }

    discountAmount = Math.min(discountAmount, numSubtotal);

    res.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        discount_type: coupon.discount_type,
        discount_value: coupon.discount_value,
        discount_amount: discountAmount
      },
      message: `Coupon "${coupon.code}" applied! You save ₹${discountAmount}.`
    });
  } catch (err) {
    console.error('Coupon validate error:', err);
    res.status(500).json({ error: 'Failed to validate coupon.' });
  }
});

module.exports = router;
