const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// Require delivery role
router.use(authenticate, requireRole('delivery'));

// Get all orders assigned to current delivery partner
router.get('/orders', async (req, res) => {
  try {
    const orders = await dbAsync.all(`
      SELECT 
        o.*,
        u.name as customer_name,
        u.phone as customer_phone,
        u.email as customer_email,
        a.full_address,
        a.label as address_label,
        a.latitude as address_lat,
        a.longitude as address_lng
      FROM orders o
      JOIN users u ON o.user_id = u.id
      LEFT JOIN addresses a ON o.address_id = a.id
      WHERE o.delivery_boy_id = ?
      ORDER BY 
        CASE 
          WHEN o.order_status = 'Out for Delivery' THEN 1
          WHEN o.order_status = 'Packed' THEN 2
          WHEN o.order_status = 'Placed' THEN 3
          WHEN o.order_status = 'Delivered' THEN 4
          ELSE 5
        END,
        o.id DESC
    `, [req.user.id]);

    for (const order of orders) {
      const items = await dbAsync.all(`
        SELECT oi.*, p.name, p.image_url
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
      `, [order.id]);
      order.items = items;

      // Customer's live location if consented
      if (order.share_location_consent) {
        const custLoc = await dbAsync.get(
          'SELECT latitude, longitude, updated_at FROM live_locations WHERE order_id = ? AND user_type = "customer" ORDER BY updated_at DESC LIMIT 1',
          [order.id]
        );
        order.customer_live_location = custLoc || { latitude: order.address_lat, longitude: order.address_lng };
      } else {
        order.customer_live_location = { latitude: order.address_lat, longitude: order.address_lng, fallback: true };
      }
    }

    res.json(orders);
  } catch (err) {
    console.error('Delivery orders fetch error:', err);
    res.status(500).json({ error: 'Failed to load assigned deliveries.' });
  }
});

// Mark order as Delivered
router.post('/orders/:id/delivered', async (req, res) => {
  try {
    const orderId = req.params.id;
    const order = await dbAsync.get(
      'SELECT * FROM orders WHERE id = ? AND delivery_boy_id = ?',
      [orderId, req.user.id]
    );

    if (!order) {
      return res.status(404).json({ error: 'Assigned order not found.' });
    }

    await dbAsync.run(
      'UPDATE orders SET order_status = "Delivered", payment_status = "Paid" WHERE id = ?',
      [orderId]
    );

    // Notify customer
    await dbAsync.run(
      'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
      [order.user_id, `Your Order #${orderId} has been successfully delivered by ${req.user.name}. Thank you!`]
    );

    // Socket.io broadcast to close live tracking
    const io = req.app.get('io');
    if (io) {
      io.to(`order_${orderId}`).emit('order_status_update', {
        orderId,
        status: 'Delivered',
        message: 'Order successfully delivered! Live tracking ended.'
      });
    }

    res.json({ message: `Order #${orderId} marked as Delivered!` });
  } catch (err) {
    console.error('Mark delivered error:', err);
    res.status(500).json({ error: 'Failed to mark order as delivered.' });
  }
});

module.exports = router;
