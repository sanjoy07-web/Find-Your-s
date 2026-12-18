const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Get wishlist
router.get('/', authenticate, async (req, res) => {
  try {
    const items = await dbAsync.all(`
      SELECT 
        w.id as wishlist_id,
        p.id as product_id,
        p.name,
        p.description,
        p.price,
        p.discount_percent,
        p.stock,
        p.rating,
        p.image_url,
        cat.name as category_name
      FROM wishlist w
      JOIN products p ON w.product_id = p.id
      JOIN categories cat ON p.category_id = cat.id
      WHERE w.user_id = ?
      ORDER BY w.id DESC
    `, [req.user.id]);

    const formatted = items.map(item => ({
      ...item,
      final_price: Math.round(item.price * (1 - item.discount_percent / 100.0))
    }));

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

// Toggle wishlist
router.post('/toggle', authenticate, async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({ error: 'Product ID required.' });
    }

    const existing = await dbAsync.get(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );

    if (existing) {
      await dbAsync.run('DELETE FROM wishlist WHERE id = ?', [existing.id]);
      res.json({ wishlisted: false, message: 'Removed from wishlist.' });
    } else {
      await dbAsync.run(
        'INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)',
        [req.user.id, productId]
      );
      res.json({ wishlisted: true, message: 'Added to wishlist!' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

// Move from wishlist to cart
router.post('/move-to-cart', authenticate, async (req, res) => {
  try {
    const { productId } = req.body;
    const product = await dbAsync.get('SELECT stock, name FROM products WHERE id = ?', [productId]);
    if (!product || product.stock <= 0) {
      return res.status(400).json({ error: 'Product is currently out of stock.' });
    }

    // Add or increment in cart
    const existingInCart = await dbAsync.get(
      'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );

    if (existingInCart) {
      await dbAsync.run(
        'UPDATE cart_items SET quantity = quantity + 1 WHERE id = ?',
        [existingInCart.id]
      );
    } else {
      await dbAsync.run(
        'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, 1)',
        [req.user.id, productId]
      );
    }

    // Remove from wishlist
    await dbAsync.run(
      'DELETE FROM wishlist WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );

    res.json({ message: `Moved "${product.name}" to cart!` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to move item to cart.' });
  }
});

module.exports = router;
