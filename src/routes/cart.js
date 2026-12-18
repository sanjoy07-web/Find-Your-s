const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Get cart items with calculations
router.get('/', authenticate, async (req, res) => {
  try {
    const items = await dbAsync.all(`
      SELECT 
        c.id as cart_id,
        c.quantity,
        p.id as product_id,
        p.name,
        p.description,
        p.price,
        p.discount_percent,
        p.stock,
        p.image_url,
        cat.name as category_name
      FROM cart_items c
      JOIN products p ON c.product_id = p.id
      JOIN categories cat ON p.category_id = cat.id
      WHERE c.user_id = ?
      ORDER BY c.id DESC
    `, [req.user.id]);

    let subtotal = 0;
    let totalItems = 0;

    const formattedItems = items.map(item => {
      const unitPrice = Math.round(item.price * (1 - item.discount_percent / 100.0));
      const lineTotal = unitPrice * item.quantity;
      subtotal += lineTotal;
      totalItems += item.quantity;

      return {
        ...item,
        unit_price: unitPrice,
        line_total: lineTotal
      };
    });

    const deliveryCharge = subtotal > 499 || subtotal === 0 ? 0 : 40;
    const gst = Math.round(subtotal * 0.18);
    const estimatedTotal = subtotal + deliveryCharge + gst;

    res.json({
      items: formattedItems,
      total_items: totalItems,
      subtotal,
      delivery_charge: deliveryCharge,
      gst,
      estimated_total: estimatedTotal
    });
  } catch (err) {
    console.error('Cart fetch error:', err);
    res.status(500).json({ error: 'Failed to load cart.' });
  }
});

// Add to cart
router.post('/add', authenticate, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const parsedQty = Math.max(1, parseInt(quantity, 10));

    const product = await dbAsync.get('SELECT id, name, stock FROM products WHERE id = ?', [productId]);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    if (product.stock <= 0) {
      return res.status(400).json({ error: `"${product.name}" is currently out of stock.` });
    }

    const existing = await dbAsync.get(
      'SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );

    let newQty = parsedQty;
    if (existing) {
      newQty = existing.quantity + parsedQty;
      if (newQty > product.stock) {
        newQty = product.stock;
      }
      await dbAsync.run(
        'UPDATE cart_items SET quantity = ? WHERE id = ?',
        [newQty, existing.id]
      );
    } else {
      if (newQty > product.stock) {
        newQty = product.stock;
      }
      await dbAsync.run(
        'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)',
        [req.user.id, productId, newQty]
      );
    }

    res.json({ message: `Added "${product.name}" to cart!`, quantity: newQty });
  } catch (err) {
    console.error('Add cart error:', err);
    res.status(500).json({ error: 'Failed to add item to cart.' });
  }
});

// Update item quantity
router.put('/update', authenticate, async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const newQty = parseInt(quantity, 10);

    if (newQty <= 0) {
      await dbAsync.run(
        'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
        [req.user.id, productId]
      );
      return res.json({ message: 'Item removed from cart.' });
    }

    const product = await dbAsync.get('SELECT stock FROM products WHERE id = ?', [productId]);
    if (product && newQty > product.stock) {
      return res.status(400).json({ error: `Only ${product.stock} units available in stock.` });
    }

    await dbAsync.run(
      'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?',
      [newQty, req.user.id, productId]
    );

    res.json({ message: 'Cart updated successfully.' });
  } catch (err) {
    console.error('Update cart error:', err);
    res.status(500).json({ error: 'Failed to update cart.' });
  }
});

// Remove item
router.delete('/remove/:productId', authenticate, async (req, res) => {
  try {
    await dbAsync.run(
      'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
      [req.user.id, req.params.productId]
    );
    res.json({ message: 'Item removed from cart.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove item.' });
  }
});

// Clear cart
router.delete('/clear', authenticate, async (req, res) => {
  try {
    await dbAsync.run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Cart cleared.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to clear cart.' });
  }
});

module.exports = router;
