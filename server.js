const http = require('http');
const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const { initSchema } = require('./src/db/database');
const { JWT_SECRET } = require('./src/middleware/auth');
const { setupLocationSocket } = require('./src/sockets/locationSocket');
const { seed } = require('./src/db/seed');

// Route modules
const authRoutes = require('./src/routes/auth');
const productRoutes = require('./src/routes/products');
const cartRoutes = require('./src/routes/cart');
const wishlistRoutes = require('./src/routes/wishlist');
const addressRoutes = require('./src/routes/addresses');
const couponRoutes = require('./src/routes/coupons');
const orderRoutes = require('./src/routes/orders');
const preferenceRoutes = require('./src/routes/preferences');
const adminRoutes = require('./src/routes/admin');
const deliveryRoutes = require('./src/routes/delivery');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Attach socket.io instance to app for route access
app.set('io', io);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Helper to verify session cookie before allowing entry into protected HTML pages
function hasValidAuthCookie(req) {
  const token = req.cookies && req.cookies.token;
  if (!token) return false;
  try {
    jwt.verify(token, JWT_SECRET);
    return true;
  } catch (err) {
    return false;
  }
}

const PUBLIC_HTML_PATHS = new Set([
  '/login.html',
  '/privacy.html',
  '/terms.html',
  '/refund.html',
  '/contact.html'
]);

// Entry gate: redirect unauthenticated visitors to the login interface before entering the website
app.use((req, res, next) => {
  if (req.method !== 'GET') return next();

  const reqPath = req.path;
  // Allow API, Socket.io, static asset folders, and public HTML pages
  if (
    reqPath.startsWith('/api') ||
    reqPath.startsWith('/socket.io') ||
    reqPath.startsWith('/css/') ||
    reqPath.startsWith('/js/') ||
    PUBLIC_HTML_PATHS.has(reqPath)
  ) {
    return next();
  }

  // Gate root and all storefront/portal HTML pages behind login
  if (reqPath === '/' || reqPath.endsWith('.html')) {
    if (!hasValidAuthCookie(req)) {
      const redirectTarget = reqPath === '/' ? '' : `?redirect=${encodeURIComponent(req.originalUrl)}`;
      return res.redirect(`/login.html${redirectTarget}`);
    }
  }

  next();
});

// Serve static frontend assets
app.use(express.static(path.join(__dirname, 'public')));

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/preferences', preferenceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/delivery', deliveryRoutes);

// Setup Socket.io real-time location streaming
setupLocationSocket(io);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: "Find Your's",
    version: '1.0.0',
    time: new Date().toISOString()
  });
});

// Fallback for unmatched API routes and HTML5 routing
app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  if (!hasValidAuthCookie(req)) {
    return res.redirect('/login.html');
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await initSchema();
    await seed();
    server.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(`  Find Your's Server running at http://localhost:${PORT}`);
      console.log(`  Default background: pure white (#ffffff)`);
      console.log(`  Presentation Ready: Customer, Admin, Delivery Boy`);
      console.log(`====================================================`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
