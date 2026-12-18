const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Get all categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await dbAsync.all(`
      SELECT c.id, c.name, COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      GROUP BY c.id, c.name
      ORDER BY c.name ASC
    `);
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories.' });
  }
});

// Live search suggestions (debounced dropdown)
router.get('/suggestions', async (req, res) => {
  try {
    const query = req.query.q ? req.query.q.trim() : '';
    if (!query || query.length < 1) {
      return res.json([]);
    }

    const likeTerm = `%${query}%`;
    const suggestions = await dbAsync.all(
      `SELECT p.id, p.name, p.price, p.discount_percent, p.image_url, c.name as category_name
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE p.name LIKE ? OR c.name LIKE ? OR p.description LIKE ?
       LIMIT 6`,
      [likeTerm, likeTerm, likeTerm]
    );

    res.json(suggestions);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch suggestions.' });
  }
});

// Search and filter catalog
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      minRating,
      inStock,
      sort,
      featured,
      limit = 40,
      offset = 0
    } = req.query;

    let query = `
      SELECT p.*, c.name as category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    // Search by name, category, or description
    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      query += ` AND (p.name LIKE ? OR c.name LIKE ? OR p.description LIKE ?)`;
      params.push(term, term, term);
    }

    // Filter by Category
    if (category && category.trim() !== '' && category !== 'all') {
      query += ` AND (c.name = ? OR c.id = ?)`;
      params.push(category, category);
    }

    // Filter by Price range
    if (minPrice && !isNaN(minPrice)) {
      query += ` AND (p.price * (1 - p.discount_percent / 100.0)) >= ?`;
      params.push(parseFloat(minPrice));
    }
    if (maxPrice && !isNaN(maxPrice)) {
      query += ` AND (p.price * (1 - p.discount_percent / 100.0)) <= ?`;
      params.push(parseFloat(maxPrice));
    }

    // Filter by Rating
    if (minRating && !isNaN(minRating)) {
      query += ` AND p.rating >= ?`;
      params.push(parseFloat(minRating));
    }

    // Filter by In-Stock
    if (inStock === '1' || inStock === 'true') {
      query += ` AND p.stock > 0`;
    }

    // Featured deals (discount > 10% or high rating)
    if (featured === '1' || featured === 'true') {
      query += ` AND (p.discount_percent >= 15 OR p.rating >= 4.8)`;
    }

    // Sorting
    switch (sort) {
      case 'price_asc':
        query += ` ORDER BY (p.price * (1 - p.discount_percent / 100.0)) ASC`;
        break;
      case 'price_desc':
        query += ` ORDER BY (p.price * (1 - p.discount_percent / 100.0)) DESC`;
        break;
      case 'rating':
      case 'popularity':
        query += ` ORDER BY p.rating DESC, p.stock DESC`;
        break;
      case 'discount':
        query += ` ORDER BY p.discount_percent DESC`;
        break;
      case 'newest':
      default:
        query += ` ORDER BY p.id DESC`;
        break;
    }

    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit, 10), parseInt(offset, 10));

    const products = await dbAsync.all(query, params);

    // If user is logged in, attach wishlist flag
    if (req.user) {
      const wishlistItems = await dbAsync.all(
        'SELECT product_id FROM wishlist WHERE user_id = ?',
        [req.user.id]
      );
      const wishSet = new Set(wishlistItems.map(w => w.product_id));
      products.forEach(p => {
        p.is_wishlisted = wishSet.has(p.id);
      });
    }

    res.json({
      count: products.length,
      products
    });
  } catch (err) {
    console.error('Products fetch error:', err);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

// Get single product details + reviews
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const product = await dbAsync.get(
      `SELECT p.*, c.name as category_name
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [req.params.id]
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    // Calculate discounted price
    product.final_price = Math.round(product.price * (1 - product.discount_percent / 100.0));

    // Get reviews
    const reviews = await dbAsync.all(
      `SELECT r.*, u.name as user_name
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [product.id]
    );
    product.reviews = reviews;

    // Check wishlist and notify alert status for logged in user
    if (req.user) {
      const wish = await dbAsync.get(
        'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
        [req.user.id, product.id]
      );
      product.is_wishlisted = !!wish;

      const alert = await dbAsync.get(
        'SELECT id FROM stock_alerts WHERE user_id = ? AND product_id = ?',
        [req.user.id, product.id]
      );
      product.has_stock_alert = !!alert;
    }

    res.json(product);
  } catch (err) {
    console.error('Product detail error:', err);
    res.status(500).json({ error: 'Failed to load product details.' });
  }
});

// Add review & rating
router.post('/:id/reviews', authenticate, async (req, res) => {
  try {
    const productId = req.params.id;
    const { rating, comment } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Please provide a valid rating between 1 and 5.' });
    }

    await dbAsync.run(
      'INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)',
      [productId, req.user.id, parseInt(rating, 10), comment ? comment.trim() : '']
    );

    // Update product average rating
    const avgRow = await dbAsync.get(
      'SELECT AVG(rating) as avg_rating FROM reviews WHERE product_id = ?',
      [productId]
    );
    if (avgRow && avgRow.avg_rating) {
      await dbAsync.run(
        'UPDATE products SET rating = ? WHERE id = ?',
        [parseFloat(avgRow.avg_rating.toFixed(1)), productId]
      );
    }

    res.status(201).json({ message: 'Review posted successfully!' });
  } catch (err) {
    console.error('Add review error:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

// "Notify Me" stock alert for out-of-stock products
router.post('/:id/notify', authenticate, async (req, res) => {
  try {
    const productId = req.params.id;
    const product = await dbAsync.get('SELECT name, stock FROM products WHERE id = ?', [productId]);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    await dbAsync.run(
      'INSERT OR IGNORE INTO stock_alerts (product_id, user_id) VALUES (?, ?)',
      [productId, req.user.id]
    );

    await dbAsync.run(
      'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
      [req.user.id, `Stock alert created for "${product.name}". We'll notify you when it's back in stock!`]
    );

    res.json({ message: `We will notify you as soon as "${product.name}" is back in stock!` });
  } catch (err) {
    console.error('Notify me error:', err);
    res.status(500).json({ error: 'Failed to register stock notification.' });
  }
});

module.exports = router;
