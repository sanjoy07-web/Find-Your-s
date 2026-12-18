const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Get order history for customer
router.get('/', authenticate, async (req, res) => {
  try {
    const orders = await dbAsync.all(`
      SELECT 
        o.*,
        a.label as address_label,
        a.full_address,
        u.name as delivery_boy_name,
        u.phone as delivery_boy_phone,
        c.code as coupon_code,
        rr.status as return_status,
        rr.reason as return_reason
      FROM orders o
      LEFT JOIN addresses a ON o.address_id = a.id
      LEFT JOIN users u ON o.delivery_boy_id = u.id
      LEFT JOIN coupons c ON o.coupon_id = c.id
      LEFT JOIN return_requests rr ON o.id = rr.order_id
      WHERE o.user_id = ?
      ORDER BY o.id DESC
    `, [req.user.id]);

    for (const order of orders) {
      const items = await dbAsync.all(`
        SELECT oi.*, p.name, p.image_url, cat.name as category_name
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        JOIN categories cat ON p.category_id = cat.id
        WHERE oi.order_id = ?
      `, [order.id]);
      order.items = items;
    }

    res.json(orders);
  } catch (err) {
    console.error('Order history error:', err);
    res.status(500).json({ error: 'Failed to fetch order history.' });
  }
});

// Get specific order details & live tracking data
router.get('/:id', authenticate, async (req, res) => {
  try {
    const orderId = req.params.id;
    let query = `
      SELECT 
        o.*,
        a.label as address_label,
        a.full_address,
        a.latitude as address_lat,
        a.longitude as address_lng,
        u.name as customer_name,
        u.phone as customer_phone,
        u.email as customer_email,
        d.name as delivery_boy_name,
        d.phone as delivery_boy_phone,
        c.code as coupon_code,
        rr.status as return_status,
        rr.reason as return_reason
      FROM orders o
      LEFT JOIN addresses a ON o.address_id = a.id
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN users d ON o.delivery_boy_id = d.id
      LEFT JOIN coupons c ON o.coupon_id = c.id
      LEFT JOIN return_requests rr ON o.id = rr.order_id
      WHERE o.id = ?
    `;
    const params = [orderId];

    // Customers can only access their own orders; admin or assigned delivery partner can access any
    if (req.user.role === 'customer') {
      query += ` AND o.user_id = ?`;
      params.push(req.user.id);
    } else if (req.user.role === 'delivery') {
      query += ` AND o.delivery_boy_id = ?`;
      params.push(req.user.id);
    }

    const order = await dbAsync.get(query, params);
    if (!order) {
      return res.status(404).json({ error: 'Order not found or unauthorized access.' });
    }

    // Get order items
    const items = await dbAsync.all(`
      SELECT oi.*, p.name, p.image_url, cat.name as category_name
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      JOIN categories cat ON p.category_id = cat.id
      WHERE oi.order_id = ?
    `, [order.id]);
    order.items = items;

    // Get live locations if tracking is active ("Out for Delivery") or has consent
    const locations = await dbAsync.all(`
      SELECT * FROM live_locations
      WHERE order_id = ?
      ORDER BY updated_at DESC
    `, [order.id]);

    order.live_locations = {
      customer: locations.find(l => l.user_type === 'customer') || null,
      delivery: locations.find(l => l.user_type === 'delivery') || null
    };

    // If customer declined live sharing or no live location recorded, default customer marker to delivery address
    if (!order.live_locations.customer && order.address_lat && order.address_lng) {
      order.live_locations.customer = {
        latitude: order.address_lat,
        longitude: order.address_lng,
        user_type: 'customer',
        source: 'static_address'
      };
    }

    res.json(order);
  } catch (err) {
    console.error('Order tracking fetch error:', err);
    res.status(500).json({ error: 'Failed to load order details.' });
  }
});

// Checkout / Place Order
router.post('/checkout', authenticate, async (req, res) => {
  try {
    const {
      addressId,
      newAddress,
      paymentMethod = 'COD',
      couponCode,
      shareLocationConsent = 1
    } = req.body;

    let targetAddressId = addressId;

    // If creating new address on checkout
    if (!targetAddressId && newAddress) {
      const lat = newAddress.latitude ? parseFloat(newAddress.latitude) : 12.9716;
      const lng = newAddress.longitude ? parseFloat(newAddress.longitude) : 77.6412;
      const addrRes = await dbAsync.run(
        'INSERT INTO addresses (user_id, label, full_address, latitude, longitude, is_default) VALUES (?, ?, ?, ?, ?, 1)',
        [req.user.id, newAddress.label || 'Delivery Address', newAddress.full_address, lat, lng]
      );
      targetAddressId = addrRes.lastID;
    }

    if (!targetAddressId) {
      return res.status(400).json({ error: 'Please select or add a delivery address.' });
    }

    const addressRecord = await dbAsync.get('SELECT * FROM addresses WHERE id = ?', [targetAddressId]);
    if (!addressRecord) {
      return res.status(400).json({ error: 'Selected address does not exist.' });
    }

    // Get cart items
    const cartItems = await dbAsync.all(`
      SELECT c.*, p.name, p.price, p.discount_percent, p.stock
      FROM cart_items c
      JOIN products p ON c.product_id = p.id
      WHERE c.user_id = ?
    `, [req.user.id]);

    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    // Validate stock and compute subtotal
    let subtotal = 0;
    for (const item of cartItems) {
      if (item.stock < item.quantity) {
        return res.status(400).json({
          error: `Insufficient stock for "${item.name}". Only ${item.stock} left.`
        });
      }
      const unitPrice = Math.round(item.price * (1 - item.discount_percent / 100.0));
      subtotal += unitPrice * item.quantity;
    }

    // Calculate coupon discount
    let discount = 0;
    let couponId = null;
    if (couponCode) {
      const coupon = await dbAsync.get(
        'SELECT * FROM coupons WHERE UPPER(code) = ? AND is_active = 1',
        [couponCode.trim().toUpperCase()]
      );
      if (coupon && subtotal >= coupon.min_order) {
        couponId = coupon.id;
        if (coupon.discount_type === 'percentage') {
          discount = Math.round((subtotal * coupon.discount_value) / 100.0);
        } else {
          discount = coupon.discount_value;
        }
        discount = Math.min(discount, subtotal);
      }
    }

    const deliveryCharge = subtotal > 499 ? 0 : 40;
    const gst = Math.round(subtotal * 0.18);
    const total = subtotal + deliveryCharge + gst - discount;

    const paymentStatus = paymentMethod === 'COD' ? 'Pending' : 'Paid';

    // Insert order
    const orderRes = await dbAsync.run(`
      INSERT INTO orders (
        user_id, address_id, subtotal, delivery_charge, gst, discount, total,
        coupon_id, payment_method, payment_status, order_status, share_location_consent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Placed', ?)
    `, [
      req.user.id,
      targetAddressId,
      subtotal,
      deliveryCharge,
      gst,
      discount,
      total,
      couponId,
      paymentMethod,
      paymentStatus,
      shareLocationConsent ? 1 : 0
    ]);

    const orderId = orderRes.lastID;

    // Insert order items & reduce stock
    for (const item of cartItems) {
      const unitPrice = Math.round(item.price * (1 - item.discount_percent / 100.0));
      await dbAsync.run(`
        INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase)
        VALUES (?, ?, ?, ?)
      `, [orderId, item.product_id, item.quantity, unitPrice]);

      await dbAsync.run(`
        UPDATE products SET stock = stock - ? WHERE id = ?
      `, [item.quantity, item.product_id]);
    }

    // Clear cart
    await dbAsync.run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);

    // Save initial customer location if consent granted
    if (shareLocationConsent && addressRecord.latitude && addressRecord.longitude) {
      await dbAsync.run(`
        INSERT INTO live_locations (order_id, user_type, latitude, longitude)
        VALUES (?, 'customer', ?, ?)
      `, [orderId, addressRecord.latitude, addressRecord.longitude]);
    }

    // Create notification
    await dbAsync.run(`
      INSERT INTO notifications (user_id, message)
      VALUES (?, ?)
    `, [req.user.id, `Order #${orderId} confirmed! Total: ₹${total}. Thank you for shopping with Find Your's.`]);

    // Real-time broadcast if socket server exists
    const io = req.app.get('io');
    if (io) {
      io.emit('new_order', { orderId, total, customerName: req.user.name });
    }

    res.status(201).json({
      message: 'Order placed successfully!',
      orderId,
      total,
      status: 'Placed'
    });
  } catch (err) {
    console.error('Checkout error:', err);
    res.status(500).json({ error: 'Failed to complete checkout.' });
  }
});

// Cancel order (allowed before shipping)
router.post('/:id/cancel', authenticate, async (req, res) => {
  try {
    const orderId = req.params.id;
    const order = await dbAsync.get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [orderId, req.user.id]);

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    if (order.order_status === 'Out for Delivery' || order.order_status === 'Delivered') {
      return res.status(400).json({ error: `Cannot cancel order in "${order.order_status}" status. You can initiate a return instead.` });
    }

    if (order.order_status === 'Cancelled') {
      return res.status(400).json({ error: 'This order is already cancelled.' });
    }

    await dbAsync.run('UPDATE orders SET order_status = "Cancelled" WHERE id = ?', [orderId]);

    // Restore stock
    const items = await dbAsync.all('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
    for (const item of items) {
      await dbAsync.run('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
    }

    await dbAsync.run(
      'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
      [req.user.id, `Order #${orderId} has been successfully cancelled.`]
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`order_${orderId}`).emit('order_status_update', { orderId, status: 'Cancelled' });
    }

    res.json({ message: `Order #${orderId} has been cancelled.` });
  } catch (err) {
    console.error('Cancel order error:', err);
    res.status(500).json({ error: 'Failed to cancel order.' });
  }
});

// Request return / refund
router.post('/:id/return', authenticate, async (req, res) => {
  try {
    const orderId = req.params.id;
    const { reason } = req.body;

    if (!reason || reason.trim() === '') {
      return res.status(400).json({ error: 'Please provide a reason for the return request.' });
    }

    const order = await dbAsync.get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [orderId, req.user.id]);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    if (order.order_status !== 'Delivered') {
      return res.status(400).json({ error: 'Return requests can only be placed on delivered orders.' });
    }

    const existingReq = await dbAsync.get('SELECT id FROM return_requests WHERE order_id = ?', [orderId]);
    if (existingReq) {
      return res.status(400).json({ error: 'A return request for this order is already being processed.' });
    }

    await dbAsync.run(
      'INSERT INTO return_requests (order_id, reason, status) VALUES (?, ?, "Pending")',
      [orderId, reason.trim()]
    );

    await dbAsync.run(
      'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
      [req.user.id, `Return request submitted for Order #${orderId}. Our team will review it shortly.`]
    );

    res.json({ message: 'Return request submitted successfully.' });
  } catch (err) {
    console.error('Return request error:', err);
    res.status(500).json({ error: 'Failed to submit return request.' });
  }
});

// Get user notifications
router.get('/user/notifications', authenticate, async (req, res) => {
  try {
    const notifs = await dbAsync.all(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20',
      [req.user.id]
    );
    res.json(notifs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notifications.' });
  }
});

// Mark notifications read
router.post('/user/notifications/mark-read', authenticate, async (req, res) => {
  try {
    await dbAsync.run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Notifications marked as read.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark notifications.' });
  }
});

module.exports = router;
