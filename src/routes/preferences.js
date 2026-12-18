const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Supported themes
const VALID_THEMES = [
  'theme-white',          // Pure clean white default
  'theme-dark',           // Midnight charcoal / dark slate
  'theme-soft-blue',      // Relaxing soft blue
  'theme-warm-beige',     // Cozy warm sand / cream
  'theme-emerald',        // Elegant muted emerald
  'theme-pattern-geo',    // Minimal modern geometric motif
  'theme-gradient-mesh'   // Subtle pastel mesh gradient
];

// Get user preferences (background + notification & privacy toggles)
router.get('/', authenticate, async (req, res) => {
  try {
    const row = await dbAsync.get(
      'SELECT background, notify_orders, notify_stock, notify_promos, default_location_consent FROM user_preferences WHERE user_id = ?',
      [req.user.id]
    );
    res.json({
      background: row ? row.background : 'theme-white',
      notify_orders: row ? Boolean(row.notify_orders) : true,
      notify_stock: row ? Boolean(row.notify_stock) : true,
      notify_promos: row ? Boolean(row.notify_promos) : true,
      default_location_consent: row ? Boolean(row.default_location_consent) : true
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch preferences.' });
  }
});

// Update preferences for logged-in user
router.post('/', authenticate, async (req, res) => {
  try {
    const existing = await dbAsync.get(
      'SELECT background, notify_orders, notify_stock, notify_promos, default_location_consent FROM user_preferences WHERE user_id = ?',
      [req.user.id]
    );

    const { background, notify_orders, notify_stock, notify_promos, default_location_consent } = req.body;
    const selectedTheme = background !== undefined
      ? (VALID_THEMES.includes(background) ? background : 'theme-white')
      : (existing ? existing.background : 'theme-white');

    const nextOrders = notify_orders !== undefined ? (notify_orders ? 1 : 0) : (existing ? existing.notify_orders : 1);
    const nextStock = notify_stock !== undefined ? (notify_stock ? 1 : 0) : (existing ? existing.notify_stock : 1);
    const nextPromos = notify_promos !== undefined ? (notify_promos ? 1 : 0) : (existing ? existing.notify_promos : 1);
    const nextConsent = default_location_consent !== undefined ? (default_location_consent ? 1 : 0) : (existing ? existing.default_location_consent : 1);

    await dbAsync.run(`
      INSERT INTO user_preferences (user_id, background, notify_orders, notify_stock, notify_promos, default_location_consent, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        background = excluded.background,
        notify_orders = excluded.notify_orders,
        notify_stock = excluded.notify_stock,
        notify_promos = excluded.notify_promos,
        default_location_consent = excluded.default_location_consent,
        updated_at = CURRENT_TIMESTAMP
    `, [req.user.id, selectedTheme, nextOrders, nextStock, nextPromos, nextConsent]);

    res.json({
      message: 'Preferences saved across all your devices!',
      background: selectedTheme,
      notify_orders: Boolean(nextOrders),
      notify_stock: Boolean(nextStock),
      notify_promos: Boolean(nextPromos),
      default_location_consent: Boolean(nextConsent)
    });
  } catch (err) {
    console.error('Update preference error:', err);
    res.status(500).json({ error: 'Failed to save preferences.' });
  }
});

// Reset background to default
router.post('/reset', authenticate, async (req, res) => {
  try {
    await dbAsync.run(`
      INSERT INTO user_preferences (user_id, background, updated_at)
      VALUES (?, 'theme-white', CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        background = 'theme-white',
        updated_at = CURRENT_TIMESTAMP
    `, [req.user.id]);

    res.json({ message: 'Background reset to default pure white.', background: 'theme-white' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reset preference.' });
  }
});

module.exports = router;
