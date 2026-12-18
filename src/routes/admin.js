const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// Require admin role for all routes in this router
router.use(authenticate, requireRole('admin'));

// Admin Dashboard KPIs and Analytics
router.get('/stats', async (req, res) => {
  try {
    const totalOrdersRow = await dbAsync.get('SELECT COUNT(*) as count FROM orders');
    const totalRevenueRow = await dbAsync.get('SELECT SUM(total) as revenue FROM orders WHERE order_status != "Cancelled"');
    const totalUsersRow = await dbAsync.get('SELECT COUNT(*) as count FROM users WHERE role = "customer"');
    const lowStockRow = await dbAsync.get('SELECT COUNT(*) as count FROM products WHERE stock <= 5');

    // Sales by Category
    const salesByCategory = await dbAsync.all(`
      SELECT 
        c.name as category_name,
        COUNT(oi.id) as units_sold,
        COALESCE(SUM(oi.quantity * oi.price_at_purchase), 0) as total_sales
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      LEFT JOIN order_items oi ON p.id = oi.product_id
      GROUP BY c.id, c.name
      ORDER BY total_sales DESC
    `);

    // Top 5 Best-Selling Products
    const topProducts = await dbAsync.all(`
      SELECT 
        p.id,
        p.name,
        p.price,
        p.stock,
        p.image_url,
        c.name as category_name,
        COALESCE(SUM(oi.quantity), 0) as total_sold
      FROM products p
      JOIN categories c ON p.category_id = c.id
      LEFT JOIN order_items oi ON p.id = oi.product_id
      GROUP BY p.id
      ORDER BY total_sold DESC, p.rating DESC
      LIMIT 5
    `);

    // Low stock items list
    const lowStockItems = await dbAsync.all(`
      SELECT p.id, p.name, p.stock, p.price, c.name as category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.stock <= 5
      ORDER BY p.stock ASC
      LIMIT 10
    `);

    res.json({
      totalOrders: totalOrdersRow ? totalOrdersRow.count : 0,
      totalRevenue: totalRevenueRow && totalRevenueRow.revenue ? Math.round(totalRevenueRow.revenue) : 0,
      totalUsers: totalUsersRow ? totalUsersRow.count : 0,
      lowStockCount: lowStockRow ? lowStockRow.count : 0,
      salesByCategory,
      topProducts,
      lowStockItems
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics.' });
  }
});

// Get all orders for admin
router.get('/orders', async (req, res) => {
  try {
    const orders = await dbAsync.all(`
      SELECT 
        o.*,
        u.name as customer_name,
        u.email as customer_email,
        u.phone as customer_phone,
        a.full_address,
        a.label as address_label,
        d.name as delivery_boy_name,
        d.phone as delivery_boy_phone,
        c.code as coupon_code,
        rr.status as return_status,
        rr.reason as return_reason
      FROM orders o
      JOIN users u ON o.user_id = u.id
      LEFT JOIN addresses a ON o.address_id = a.id
      LEFT JOIN users d ON o.delivery_boy_id = d.id
      LEFT JOIN coupons c ON o.coupon_id = c.id
      LEFT JOIN return_requests rr ON o.id = rr.order_id
      ORDER BY o.id DESC
    `);

    for (const order of orders) {
      const items = await dbAsync.all(`
        SELECT oi.*, p.name, p.image_url
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
      `, [order.id]);
      order.items = items;
    }

    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

// Update order status
router.put('/orders/:id/status', async (req, res) => {
  try {
    const orderId = req.params.id;
    const { status, deliveryBoyId } = req.body;

    const validStatuses = ['Placed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status value.' });
    }

    const order = await dbAsync.get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    let updateSql = 'UPDATE orders SET order_status = ?';
    const params = [status];

    if (deliveryBoyId) {
      updateSql += ', delivery_boy_id = ?';
      params.push(deliveryBoyId);
    }
    updateSql += ' WHERE id = ?';
    params.push(orderId);

    await dbAsync.run(updateSql, params);

    // If marked "Out for Delivery" and has delivery boy, seed initial delivery location if none exists
    if (status === 'Out for Delivery') {
      const existingLoc = await dbAsync.get(
        'SELECT id FROM live_locations WHERE order_id = ? AND user_type = "delivery"',
        [orderId]
      );
      if (!existingLoc) {
        // Start delivery boy 1.5km away from customer address
        const addr = await dbAsync.get('SELECT latitude, longitude FROM addresses WHERE id = ?', [order.address_id]);
        const startLat = addr && addr.latitude ? addr.latitude - 0.008 : 12.9650;
        const startLng = addr && addr.longitude ? addr.longitude - 0.009 : 77.6320;
        await dbAsync.run(
          'INSERT INTO live_locations (order_id, user_type, latitude, longitude) VALUES (?, "delivery", ?, ?)',
          [orderId, startLat, startLng]
        );
      }
    }

    // Notify customer
    await dbAsync.run(
      'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
      [order.user_id, `Order #${orderId} status changed to "${status}".`]
    );

    // Socket.io broadcast
    const io = req.app.get('io');
    if (io) {
      io.to(`order_${orderId}`).emit('order_status_update', { orderId, status });
    }

    res.json({ message: `Order #${orderId} status updated to ${status}.` });
  } catch (err) {
    console.error('Update status error:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

// Assign delivery partner
router.put('/orders/:id/assign', async (req, res) => {
  try {
    const orderId = req.params.id;
    const { deliveryBoyId } = req.body;

    const deliveryBoy = await dbAsync.get('SELECT id, name FROM users WHERE id = ? AND role = "delivery"', [deliveryBoyId]);
    if (!deliveryBoy) {
      return res.status(400).json({ error: 'Valid delivery partner account not found.' });
    }

    await dbAsync.run('UPDATE orders SET delivery_boy_id = ? WHERE id = ?', [deliveryBoyId, orderId]);

    const order = await dbAsync.get('SELECT user_id FROM orders WHERE id = ?', [orderId]);
    if (order) {
      await dbAsync.run(
        'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
        [order.user_id, `Delivery partner ${deliveryBoy.name} assigned to Order #${orderId}.`]
      );
    }

    res.json({ message: `Assigned ${deliveryBoy.name} to Order #${orderId}.` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to assign delivery partner.' });
  }
});

// List delivery partners
router.get('/delivery-boys', async (req, res) => {
  try {
    const boys = await dbAsync.all('SELECT id, name, email, phone FROM users WHERE role = "delivery"');
    res.json(boys);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch delivery partners.' });
  }
});

// Return requests management
router.get('/return-requests', async (req, res) => {
  try {
    const list = await dbAsync.all(`
      SELECT 
        rr.*,
        o.total as order_total,
        o.order_status,
        u.name as customer_name,
        u.email as customer_email
      FROM return_requests rr
      JOIN orders o ON rr.order_id = o.id
      JOIN users u ON o.user_id = u.id
      ORDER BY rr.id DESC
    `);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch return requests.' });
  }
});

// Update return request status (Approve / Reject)
router.put('/return-requests/:id', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be Approved or Rejected.' });
    }

    const reqRow = await dbAsync.get('SELECT * FROM return_requests WHERE id = ?', [req.params.id]);
    if (!reqRow) {
      return res.status(404).json({ error: 'Return request not found.' });
    }

    await dbAsync.run('UPDATE return_requests SET status = ? WHERE id = ?', [status, req.params.id]);

    if (status === 'Approved') {
      await dbAsync.run('UPDATE orders SET order_status = "Returned" WHERE id = ?', [reqRow.order_id]);
    }

    const order = await dbAsync.get('SELECT user_id FROM orders WHERE id = ?', [reqRow.order_id]);
    if (order) {
      await dbAsync.run(
        'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
        [order.user_id, `Your return request for Order #${reqRow.order_id} has been ${status.toLowerCase()}.`]
      );
    }

    res.json({ message: `Return request ${status.toLowerCase()} successfully.` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update return request.' });
  }
});

// Product CRUD
router.post('/products', async (req, res) => {
  try {
    const { category_id, name, description, price, discount_percent = 0, stock = 0, image_url, expiry_date } = req.body;
    if (!category_id || !name || price === undefined) {
      return res.status(400).json({ error: 'Category, name, and price are required.' });
    }

    const result = await dbAsync.run(`
      INSERT INTO products (category_id, name, description, price, discount_percent, stock, rating, image_url, expiry_date)
      VALUES (?, ?, ?, ?, ?, ?, 4.5, ?, ?)
    `, [category_id, name.trim(), description || '', parseFloat(price), parseFloat(discount_percent), parseInt(stock, 10), image_url || '', expiry_date || null]);

    const newProd = await dbAsync.get('SELECT * FROM products WHERE id = ?', [result.lastID]);
    res.status(201).json({ message: 'Product added successfully!', product: newProd });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add product.' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const { category_id, name, description, price, discount_percent, stock, image_url, expiry_date } = req.body;

    await dbAsync.run(`
      UPDATE products SET
        category_id = COALESCE(?, category_id),
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        price = COALESCE(?, price),
        discount_percent = COALESCE(?, discount_percent),
        stock = COALESCE(?, stock),
        image_url = COALESCE(?, image_url),
        expiry_date = COALESCE(?, expiry_date)
      WHERE id = ?
    `, [category_id, name, description, price, discount_percent, stock, image_url, expiry_date, req.params.id]);

    const updated = await dbAsync.get('SELECT * FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product updated successfully!', product: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    await dbAsync.run('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

// Category CRUD
router.post('/categories', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'Category name required.' });
    }
    const result = await dbAsync.run('INSERT INTO categories (name) VALUES (?)', [name.trim()]);
    res.status(201).json({ message: 'Category created!', category: { id: result.lastID, name: name.trim() } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create category or category name already exists.' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    await dbAsync.run('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ message: 'Category deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

// Manage coupons
router.get('/coupons', async (req, res) => {
  try {
    const coupons = await dbAsync.all('SELECT * FROM coupons ORDER BY id DESC');
    res.json(coupons);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch coupons.' });
  }
});

router.post('/coupons', async (req, res) => {
  try {
    const { code, discount_type, discount_value, min_order = 0, expiry_date } = req.body;
    if (!code || !discount_type || discount_value === undefined) {
      return res.status(400).json({ error: 'Code, discount type, and value are required.' });
    }

    const result = await dbAsync.run(
      'INSERT INTO coupons (code, discount_type, discount_value, min_order, expiry_date, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [code.trim().toUpperCase(), discount_type, parseFloat(discount_value), parseFloat(min_order), expiry_date || '2027-12-31']
    );

    res.status(201).json({ message: 'Coupon created successfully!', id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create coupon or coupon code already exists.' });
  }
});

router.delete('/coupons/:id', async (req, res) => {
  try {
    await dbAsync.run('DELETE FROM coupons WHERE id = ?', [req.params.id]);
    res.json({ message: 'Coupon deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete coupon.' });
  }
});

module.exports = router;
