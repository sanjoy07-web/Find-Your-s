const express = require('express');
const bcrypt = require('bcryptjs');
const { dbAsync } = require('../db/database');
const { generateToken, authenticate } = require('../middleware/auth');

const router = express.Router();

// Simulated OTP storage (in-memory for demo presentation)
const otpStore = new Map();

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const existing = await dbAsync.get('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);
    const assignedRole = role === 'admin' || role === 'delivery' ? role : 'customer';

    const result = await dbAsync.run(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), email.toLowerCase().trim(), phone || '', password_hash, assignedRole]
    );

    const user = { id: result.lastID, name: name.trim(), email: email.toLowerCase().trim(), role: assignedRole };
    
    // Default appearance preference
    await dbAsync.run('INSERT OR IGNORE INTO user_preferences (user_id, background) VALUES (?, ?)', [user.id, 'theme-white']);

    // Welcome notification
    await dbAsync.run(
      'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
      [user.id, 'Welcome to Find Your\'s! Enjoy shopping across our fresh categories.']
    );

    const token = generateToken(user);
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.status(201).json({ message: 'Registration successful!', user, token });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Failed to register account.' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await dbAsync.get(
      'SELECT id, name, email, phone, password_hash, role FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const safeUser = { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role };
    const token = generateToken(safeUser);

    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ message: 'Login successful!', user: safeUser, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login process failed.' });
  }
});

// Send Simulated OTP
router.post('/otp-send', async (req, res) => {
  try {
    const { phoneOrEmail } = req.body;
    if (!phoneOrEmail) {
      return res.status(400).json({ error: 'Please provide an email or phone number.' });
    }

    const otp = '123456'; // Preset demo OTP for quick testing
    otpStore.set(phoneOrEmail.trim().toLowerCase(), {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000
    });

    res.json({
      success: true,
      message: `Simulated OTP sent to ${phoneOrEmail}! (Demo OTP: ${otp})`,
      demoOtp: otp
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send OTP.' });
  }
});

// Verify Simulated OTP & Login
router.post('/otp-verify', async (req, res) => {
  try {
    const { phoneOrEmail, otp } = req.body;
    const key = phoneOrEmail ? phoneOrEmail.trim().toLowerCase() : '';
    const stored = otpStore.get(key);

    if (!stored || stored.otp !== otp || Date.now() > stored.expiresAt) {
      return res.status(400).json({ error: 'Invalid or expired OTP. (Hint: Demo OTP is 123456)' });
    }

    otpStore.delete(key);

    let user = await dbAsync.get(
      'SELECT id, name, email, phone, role FROM users WHERE email = ? OR phone = ?',
      [key, key]
    );

    if (!user) {
      // Create new customer account on OTP login if not exists
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash('OtpPass@123', salt);
      const isEmail = key.includes('@');
      const email = isEmail ? key : `user_${Date.now()}@findyours.com`;
      const phone = isEmail ? '' : key;
      const name = isEmail ? key.split('@')[0] : 'Valued Customer';

      const result = await dbAsync.run(
        'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
        [name, email, phone, hash, 'customer']
      );
      user = { id: result.lastID, name, email, phone, role: 'customer' };
      await dbAsync.run('INSERT OR IGNORE INTO user_preferences (user_id, background) VALUES (?, ?)', [user.id, 'theme-white']);
    }

    const token = generateToken(user);
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ message: 'OTP verified successfully!', user, token });
  } catch (err) {
    console.error('OTP verify error:', err);
    res.status(500).json({ error: 'Failed to verify OTP.' });
  }
});

// Forgot Password (Simulated)
router.post('/forgot-password', async (req, res) => {
  try {
    const { email, newPassword } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Please provide your account email.' });
    }

    const user = await dbAsync.get('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!user) {
      return res.status(404).json({ error: 'No account found with this email address.' });
    }

    if (newPassword) {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(newPassword, salt);
      await dbAsync.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id]);
      return res.json({ message: 'Password has been reset successfully! You can now log in.' });
    }

    res.json({ message: 'Password reset link and OTP sent to your email.' });
  } catch (err) {
    res.status(500).json({ error: 'Error resetting password.' });
  }
});

// Get Current User Profile
router.get('/me', authenticate, async (req, res) => {
  try {
    const pref = await dbAsync.get('SELECT background FROM user_preferences WHERE user_id = ?', [req.user.id]);
    const addresses = await dbAsync.all('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC', [req.user.id]);
    const cartCount = await dbAsync.get('SELECT SUM(quantity) as count FROM cart_items WHERE user_id = ?', [req.user.id]);
    const wishlistCount = await dbAsync.get('SELECT COUNT(*) as count FROM wishlist WHERE user_id = ?', [req.user.id]);
    const unreadNotifications = await dbAsync.get('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]);

    res.json({
      user: req.user,
      preference: pref ? pref.background : 'theme-white',
      addresses,
      cartCount: cartCount && cartCount.count ? cartCount.count : 0,
      wishlistCount: wishlistCount && wishlistCount.count ? wishlistCount.count : 0,
      unreadNotifications: unreadNotifications && unreadNotifications.count ? unreadNotifications.count : 0
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load user profile.' });
  }
});

// Demo Role Switcher (For Presentation Convenience)
router.post('/switch-demo-role', async (req, res) => {
  try {
    const { role } = req.body;
    const emailMap = {
      admin: 'admin@findyours.com',
      delivery: 'delivery@findyours.com',
      customer: 'customer@findyours.com'
    };

    const targetEmail = emailMap[role] || emailMap['customer'];
    const user = await dbAsync.get(
      'SELECT id, name, email, phone, role FROM users WHERE email = ?',
      [targetEmail]
    );

    if (!user) {
      return res.status(404).json({ error: `Demo account for role '${role}' not found.` });
    }

    const token = generateToken(user);
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({
      message: `Switched demo role to ${user.role} (${user.name})`,
      user,
      token
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to switch demo role.' });
  }
});

// Continue with Google (OAuth Simulation for Presentation)
router.post('/google', async (req, res) => {
  try {
    const { email, name } = req.body;
    const cleanEmail = (email || 'alex.google@gmail.com').toLowerCase().trim();
    const cleanName = (name || cleanEmail.split('@')[0] || 'Google User').trim();

    let user = await dbAsync.get(
      'SELECT id, name, email, phone, role FROM users WHERE email = ?',
      [cleanEmail]
    );

    if (!user) {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(`GoogleOAuth_${Date.now()}`, salt);
      const result = await dbAsync.run(
        'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
        [cleanName, cleanEmail, '', hash, 'customer']
      );
      user = { id: result.lastID, name: cleanName, email: cleanEmail, phone: '', role: 'customer' };
      await dbAsync.run('INSERT OR IGNORE INTO user_preferences (user_id, background) VALUES (?, ?)', [user.id, 'theme-white']);
      await dbAsync.run(
        'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
        [user.id, "Welcome to Find Your's! Signed in with Google."]
      );
    }

    const token = generateToken(user);
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ message: `Signed in with Google as ${user.name}!`, user, token });
  } catch (err) {
    console.error('Google sign-in error:', err);
    res.status(500).json({ error: 'Google sign-in failed.' });
  }
});

// Update user profile (name & phone)
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { name, phone } = req.body;
    if (!name || name.trim().length < 2) {
      return res.status(400).json({ error: 'Please enter a valid full name.' });
    }

    await dbAsync.run(
      'UPDATE users SET name = ?, phone = ? WHERE id = ?',
      [name.trim(), phone ? phone.trim() : '', req.user.id]
    );

    const updatedUser = await dbAsync.get(
      'SELECT id, name, email, phone, role FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ message: 'Profile details updated successfully!', user: updatedUser });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Change password
router.put('/change-password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Current password and a new password (min 6 chars) are required.' });
    }

    const user = await dbAsync.get('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);
    await dbAsync.run('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    res.json({ message: 'Password updated successfully!' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token', { path: '/' });
  res.json({ message: 'Logged out successfully.' });
});

module.exports = router;
