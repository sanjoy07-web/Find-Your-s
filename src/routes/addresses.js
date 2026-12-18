const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Get all user addresses
router.get('/', authenticate, async (req, res) => {
  try {
    const addresses = await dbAsync.all(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC',
      [req.user.id]
    );
    res.json(addresses);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch addresses.' });
  }
});

// Add new address
router.post('/', authenticate, async (req, res) => {
  try {
    const { label = 'Home', full_address, latitude, longitude, is_default } = req.body;
    if (!full_address || full_address.trim() === '') {
      return res.status(400).json({ error: 'Full address is required.' });
    }

    // Default to central Bengaluru coordinates if none provided
    const lat = latitude !== undefined && latitude !== null ? parseFloat(latitude) : 12.9716;
    const lng = longitude !== undefined && longitude !== null ? parseFloat(longitude) : 77.5946;

    if (is_default) {
      await dbAsync.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
    }

    const result = await dbAsync.run(
      'INSERT INTO addresses (user_id, label, full_address, latitude, longitude, is_default) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, label.trim(), full_address.trim(), lat, lng, is_default ? 1 : 0]
    );

    const newAddress = await dbAsync.get('SELECT * FROM addresses WHERE id = ?', [result.lastID]);
    res.status(201).json({ message: 'Address saved successfully!', address: newAddress });
  } catch (err) {
    console.error('Save address error:', err);
    res.status(500).json({ error: 'Failed to save address.' });
  }
});

// Set default address
router.put('/:id/default', authenticate, async (req, res) => {
  try {
    const addressId = req.params.id;
    await dbAsync.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
    await dbAsync.run('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [addressId, req.user.id]);
    res.json({ message: 'Default address updated.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to set default address.' });
  }
});

// Delete address
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await dbAsync.run('DELETE FROM addresses WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ message: 'Address deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete address.' });
  }
});

module.exports = router;
