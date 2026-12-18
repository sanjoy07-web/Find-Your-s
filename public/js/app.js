// ==========================================================================
// Find Your's - Global Application Shell & Component Renderer
// Injects Presentation Bar, Header, Navigation, Modals, and Footer
// ==========================================================================

const App = {
  cartCount: 0,
  wishlistCount: 0,
  unreadNotifications: 0,

  init() {
    if (!Auth.isPublicPage() && !Auth.isLoggedIn()) {
      Auth.redirectToLogin();
      return;
    }
    this.renderPresentationBar();
    this.renderHeader();
    this.renderFooter();
    this.renderAuthModal();
    this.bindEvents();
    this.loadUserState();
  },

  // Presentation Demo Role Bar at very top of screen
  renderPresentationBar() {
    const user = Auth.getUser();
    const currentRole = user ? user.role : 'guest';

    const bar = document.createElement('div');
    bar.className = 'demo-role-bar';
    bar.innerHTML = `
      <div style="display: flex; align-items: center; gap: 0.75rem;">
        <span class="badge">Demo Mode</span>
        <span style="opacity: 0.9;">Role: <strong style="color: #60a5fa;">${currentRole.toUpperCase()}</strong> ${user ? `(${user.name})` : '(Guest)'}</span>
      </div>
      <div class="demo-role-actions">
        <span style="opacity: 0.8; font-size: 0.75rem; margin-right: 0.25rem;">Switch Demo:</span>
        <button class="demo-role-btn ${currentRole === 'customer' ? 'active' : ''}" onclick="switchDemoRole('customer')">Customer</button>
        <button class="demo-role-btn ${currentRole === 'admin' ? 'active' : ''}" onclick="switchDemoRole('admin')">Admin</button>
        <button class="demo-role-btn ${currentRole === 'delivery' ? 'active' : ''}" onclick="switchDemoRole('delivery')">Delivery Partner</button>
      </div>
    `;

    document.body.insertBefore(bar, document.body.firstChild);
  },

  // Header & Navigation
  renderHeader() {
    const user = Auth.getUser();
    const isLoggedIn = Auth.isLoggedIn();

    const header = document.createElement('header');
    header.className = 'header-wrapper';
    header.innerHTML = `
      <div class="container">
        <div class="header-top">
          <!-- Logo -->
          <a href="/" class="brand-logo">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--primary);">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            <span>Find <span class="highlight">Your's</span></span>
          </a>

          <!-- Live Search Bar -->
          <div class="header-search">
            <form id="global-search-form" onsubmit="App.handleSearchSubmit(event)">
              <div class="search-input-group">
                <input 
                  type="text" 
                  id="global-search-input" 
                  placeholder="Search books, cosmetics, foods, essentials..." 
                  autocomplete="off"
                />
                <button type="submit" aria-label="Search">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                </button>
              </div>
            </form>
            <div id="search-suggestions" class="search-suggestions-dropdown"></div>
          </div>

          <!-- Actions -->
          <div class="header-actions">
            <!-- Appearance Quick Toggle -->
            <button class="action-btn" title="Quick change background appearance" onclick="ThemeManager.cycleNextTheme()">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path><circle cx="12" cy="12" r="4"></circle></svg>
            </button>

            <!-- Notifications Bell -->
            <div style="position: relative;">
              <button class="action-btn" id="notif-toggle-btn" title="Notifications" onclick="App.toggleNotifications()">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                <span class="badge-count" id="header-notif-count" style="display: none;">0</span>
              </button>
              <div id="notifications-dropdown" class="notifications-dropdown">
                <div class="notif-header">
                  <span>Notifications</span>
                  <button class="btn btn-sm btn-outline" style="padding: 0.15rem 0.45rem; font-size: 0.7rem;" onclick="App.markAllNotificationsRead()">Mark all read</button>
                </div>
                <div class="notif-list" id="notifications-list">
                  <div style="padding: 1.5rem; text-align: center; color: var(--text-muted); font-size: 0.8125rem;">Loading notifications...</div>
                </div>
              </div>
            </div>

            <!-- Wishlist -->
            <a href="/wishlist.html" class="action-btn" title="Wishlist">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>
              <span class="badge-count" id="header-wishlist-count" style="display: none;">0</span>
            </a>

            <!-- Cart -->
            <a href="/cart.html" class="action-btn" title="Shopping Cart">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="21" r="1"></circle><circle cx="19" cy="21" r="1"></circle><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"></path></svg>
              <span class="badge-count" id="header-cart-count" style="display: none;">0</span>
            </a>

            <!-- User Menu -->
            <div style="position: relative;">
              ${isLoggedIn ? `
                <button class="btn btn-secondary btn-sm" onclick="App.toggleUserDropdown()" style="display: flex; align-items: center; gap: 0.4rem;">
                  <span style="max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${user.name}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"></path></svg>
                </button>
                <div id="user-dropdown" class="notifications-dropdown" style="width: 200px;">
                  <div style="padding: 0.75rem 1rem; border-bottom: 1px solid var(--border-light); font-size: 0.8125rem;">
                    <strong>${user.name}</strong><br>
                    <small style="color: var(--text-muted);">${user.email}</small>
                  </div>
                  <div style="padding: 0.5rem 0;">
                    <a href="/profile.html" class="suggestion-item" style="padding: 0.5rem 1rem; text-decoration: none;">Profile & Addresses</a>
                    <a href="/orders.html" class="suggestion-item" style="padding: 0.5rem 1rem; text-decoration: none;">Order History</a>
                    <a href="/settings.html" class="suggestion-item" style="padding: 0.5rem 1rem; text-decoration: none;">Settings</a>
                    <a href="/preferences.html" class="suggestion-item" style="padding: 0.5rem 1rem; text-decoration: none;">Appearance Themes</a>
                    ${user.role === 'admin' ? '<a href="/admin.html" class="suggestion-item" style="padding: 0.5rem 1rem; color: #2563eb; font-weight: 600; text-decoration: none;">Admin Panel</a>' : ''}
                    ${user.role === 'delivery' ? '<a href="/delivery.html" class="suggestion-item" style="padding: 0.5rem 1rem; color: #059669; font-weight: 600; text-decoration: none;">Delivery Portal</a>' : ''}
                    <div style="border-top: 1px solid var(--border-light); margin: 0.3rem 0;"></div>
                    <button onclick="Auth.logout()" class="suggestion-item" style="width: 100%; border: none; background: none; text-align: left; color: var(--danger); font-weight: 600;">Sign Out</button>
                  </div>
                </div>
              ` : `
                <button class="btn btn-primary btn-sm" onclick="App.openAuthModal('login')">Sign In</button>
              `}
            </div>
          </div>
        </div>
      </div>

      <!-- Category Nav -->
      <nav class="category-navbar">
        <div class="container">
          <ul class="category-nav-list" id="category-nav-list">
            <li><a href="/products.html" class="${window.location.pathname === '/products.html' && !window.location.search ? 'active' : ''}">All Products</a></li>
            <li><a href="/products.html?category=Books">Books</a></li>
            <li><a href="/products.html?category=Cosmetics">Cosmetics</a></li>
            <li><a href="/products.html?category=Food">Food</a></li>
            <li><a href="/products.html?category=Daily+Essentials">Daily Essentials</a></li>
            <li><a href="/preferences.html">🎨 Site Background</a></li>
            <li><a href="/settings.html" class="${window.location.pathname === '/settings.html' ? 'active' : ''}">⚙️ Settings</a></li>
          </ul>
        </div>
      </nav>
    `;

    const demoBar = document.querySelector('.demo-role-bar');
    if (demoBar && demoBar.nextSibling) {
      document.body.insertBefore(header, demoBar.nextSibling);
    } else {
      document.body.insertBefore(header, document.body.firstChild);
    }
  },

  // Footer Component
  renderFooter() {
    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-col">
            <h3 class="brand-logo" style="margin-bottom: 0.75rem;">Find <span class="highlight">Your's</span></h3>
            <p style="color: var(--text-muted); font-size: 0.875rem; line-height: 1.6;">
              Your premier one-stop destination for Books, Cosmetics, Gourmet Foods, and Daily Essentials. Powered by SQLite and real-time live location tracking.
            </p>
          </div>
          <div class="footer-col">
            <h4>Shop Categories</h4>
            <ul>
              <li><a href="/products.html?category=Books">Books & Literature</a></li>
              <li><a href="/products.html?category=Cosmetics">Cosmetics & Beauty</a></li>
              <li><a href="/products.html?category=Food">Food & Gourmet</a></li>
              <li><a href="/products.html?category=Daily+Essentials">Daily Essentials</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>Customer Care</h4>
            <ul>
              <li><a href="/orders.html">Track My Order</a></li>
              <li><a href="/settings.html">Account Settings</a></li>
              <li><a href="/preferences.html">Change Background</a></li>
              <li><a href="/cart.html">View Cart</a></li>
              <li><a href="/contact.html">Contact Support</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>Legal & Policies</h4>
            <ul>
              <li><a href="/privacy.html">Privacy Policy</a></li>
              <li><a href="/terms.html">Terms & Conditions</a></li>
              <li><a href="/refund.html">Refund & Returns Policy</a></li>
              <li><a href="/contact.html">Help & FAQ</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} Find Your's E-Commerce. All rights reserved.</span>
          <div style="display: flex; gap: 1rem;">
            <a href="/privacy.html" style="color: var(--text-muted);">Privacy</a>
            <a href="/terms.html" style="color: var(--text-muted);">Terms</a>
            <a href="/preferences.html" style="color: var(--text-muted);">Themes</a>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(footer);
  },

  // Auth Modal (Login / Register / OTP Login / Forgot Password)
  renderAuthModal() {
    const modal = document.createElement('div');
    modal.id = 'auth-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-content">
        <button class="modal-close-btn" onclick="App.closeAuthModal()">&times;</button>
        
        <!-- Tab Navigation -->
        <div style="display: flex; gap: 1rem; border-bottom: 1px solid var(--border-color); margin-bottom: 1.5rem;">
          <button id="auth-tab-login" class="btn btn-sm btn-outline" style="border: none; border-bottom: 2px solid var(--primary); border-radius: 0;" onclick="App.switchAuthTab('login')">Sign In</button>
          <button id="auth-tab-register" class="btn btn-sm" style="border: none; background: none; color: var(--text-muted);" onclick="App.switchAuthTab('register')">Sign Up</button>
          <button id="auth-tab-otp" class="btn btn-sm" style="border: none; background: none; color: var(--text-muted);" onclick="App.switchAuthTab('otp')">OTP Login</button>
        </div>

        <!-- Form: Standard Login -->
        <form id="form-login" onsubmit="App.handleLogin(event)">
          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" id="login-email" class="form-control" placeholder="name@example.com" required value="customer@findyours.com" />
          </div>
          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <label class="form-label">Password</label>
              <a href="#" style="font-size: 0.75rem;" onclick="App.switchAuthTab('forgot')">Forgot password?</a>
            </div>
            <input type="password" id="login-password" class="form-control" placeholder="••••••••" required value="Customer@123" />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg" style="margin-top: 1rem;">Sign In</button>
          <div style="margin-top: 1rem; font-size: 0.8125rem; text-align: center; color: var(--text-muted);">
            Demo account prefilled! (Password: Customer@123)
          </div>
        </form>

        <!-- Form: Register -->
        <form id="form-register" style="display: none;" onsubmit="App.handleRegister(event)">
          <div class="form-group">
            <label class="form-label">Full Name</label>
            <input type="text" id="reg-name" class="form-control" placeholder="John Doe" required />
          </div>
          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" id="reg-email" class="form-control" placeholder="john@example.com" required />
          </div>
          <div class="form-group">
            <label class="form-label">Phone Number</label>
            <input type="tel" id="reg-phone" class="form-control" placeholder="+91 9876543210" />
          </div>
          <div class="form-group">
            <label class="form-label">Create Password</label>
            <input type="password" id="reg-password" class="form-control" placeholder="Minimum 6 characters" required />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg" style="margin-top: 1rem;">Create Account</button>
        </form>

        <!-- Form: OTP Login (Simulated) -->
        <form id="form-otp" style="display: none;" onsubmit="App.handleOtpVerify(event)">
          <div class="form-group">
            <label class="form-label">Phone or Email</label>
            <div style="display: flex; gap: 0.5rem;">
              <input type="text" id="otp-input-id" class="form-control" placeholder="9876500002 or email" required value="customer@findyours.com" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="App.handleSendOtp()">Send OTP</button>
            </div>
          </div>
          <div class="form-group" id="otp-code-group" style="display: none;">
            <label class="form-label">Enter 6-Digit OTP</label>
            <input type="text" id="otp-code" class="form-control" placeholder="123456" maxlength="6" />
            <small style="color: var(--success); font-weight: 500; display: block; margin-top: 0.25rem;">(Presentation Demo OTP: <strong>123456</strong>)</small>
          </div>
          <button type="submit" id="otp-submit-btn" class="btn btn-primary btn-block btn-lg" style="margin-top: 1rem; display: none;">Verify & Log In</button>
        </form>

        <!-- Form: Forgot Password -->
        <form id="form-forgot" style="display: none;" onsubmit="App.handleForgotPassword(event)">
          <div class="form-group">
            <label class="form-label">Account Email</label>
            <input type="email" id="forgot-email" class="form-control" placeholder="customer@findyours.com" required />
          </div>
          <div class="form-group">
            <label class="form-label">New Password</label>
            <input type="password" id="forgot-new-password" class="form-control" placeholder="Enter new password" required />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">Reset Password</button>
          <button type="button" class="btn btn-secondary btn-block" style="margin-top: 0.5rem;" onclick="App.switchAuthTab('login')">Back to Sign In</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
  },

  bindEvents() {
    // Live Search Suggestion Listener (Debounced 250ms)
    const searchInput = document.getElementById('global-search-input');
    const suggestionsBox = document.getElementById('search-suggestions');

    let debounceTimer;
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        const query = e.target.value.trim();

        if (query.length < 1) {
          suggestionsBox.classList.remove('open');
          suggestionsBox.innerHTML = '';
          return;
        }

        debounceTimer = setTimeout(async () => {
          try {
            const results = await apiFetch(`/products/suggestions?q=${encodeURIComponent(query)}`);
            if (results && results.length > 0) {
              suggestionsBox.innerHTML = results.map(p => `
                <div class="suggestion-item" onclick="window.location.href='/product-detail.html?id=${p.id}'">
                  <img src="${p.image_url}" alt="${p.name}">
                  <div class="info">
                    <div class="title">${p.name}</div>
                    <div class="meta">${p.category_name} • ${formatCurrency(p.price * (1 - p.discount_percent / 100))}</div>
                  </div>
                </div>
              `).join('') + `
                <div class="suggestion-item" style="justify-content: center; font-weight: 600; color: var(--primary);" onclick="window.location.href='/products.html?search=${encodeURIComponent(query)}'">
                  View all results for "${query}" &rarr;
                </div>
              `;
              suggestionsBox.classList.add('open');
            } else {
              suggestionsBox.innerHTML = `
                <div style="padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.875rem;">
                  No products found for "<strong>${query}</strong>"
                </div>
              `;
              suggestionsBox.classList.add('open');
            }
          } catch (err) {
            suggestionsBox.classList.remove('open');
          }
        }, 250);
      });

      // Close suggestions on outside click
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.header-search')) {
          suggestionsBox.classList.remove('open');
        }
      });
    }
  },

  handleSearchSubmit(e) {
    e.preventDefault();
    const query = document.getElementById('global-search-input').value.trim();
    if (query) {
      window.location.href = `/products.html?search=${encodeURIComponent(query)}`;
    }
  },

  async loadUserState() {
    if (!Auth.isLoggedIn()) return;

    try {
      const data = await apiFetch('/auth/me');
      Auth.setUser(data.user);

      // Update counters
      this.updateCartBadge(data.cartCount);
      this.updateWishlistBadge(data.wishlistCount);
      this.updateNotifBadge(data.unreadNotifications);

      // Update appearance preference
      if (data.preference) {
        ThemeManager.applyTheme(data.preference);
      }
    } catch (err) {
      // Token might be invalid
      if (err.message.includes('expired') || err.message.includes('Authentication') || err.message.includes('not found')) {
        Auth.setToken(null);
        Auth.setUser(null);
        if (!Auth.isPublicPage()) {
          Auth.redirectToLogin();
        }
      }
    }
  },

  updateCartBadge(count) {
    const el = document.getElementById('header-cart-count');
    if (!el) return;
    this.cartCount = count;
    if (count > 0) {
      el.textContent = count;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  },

  updateWishlistBadge(count) {
    const el = document.getElementById('header-wishlist-count');
    if (!el) return;
    this.wishlistCount = count;
    if (count > 0) {
      el.textContent = count;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  },

  updateNotifBadge(count) {
    const el = document.getElementById('header-notif-count');
    if (!el) return;
    this.unreadNotifications = count;
    if (count > 0) {
      el.textContent = count;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  },

  toggleUserDropdown() {
    const el = document.getElementById('user-dropdown');
    if (el) el.classList.toggle('open');
  },

  async toggleNotifications() {
    const el = document.getElementById('notifications-dropdown');
    if (!el) return;
    el.classList.toggle('open');

    if (el.classList.contains('open') && Auth.isLoggedIn()) {
      try {
        const notifs = await apiFetch('/orders/user/notifications');
        const list = document.getElementById('notifications-list');
        if (!notifs || notifs.length === 0) {
          list.innerHTML = `<div style="padding: 1.5rem; text-align: center; color: var(--text-muted); font-size: 0.8125rem;">No notifications yet.</div>`;
        } else {
          list.innerHTML = notifs.map(n => `
            <div class="notif-item ${n.is_read ? '' : 'unread'}">
              <div>${n.message}</div>
              <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 0.2rem;">${new Date(n.created_at).toLocaleDateString()} ${new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
            </div>
          `).join('');
        }
      } catch (err) {}
    }
  },

  async markAllNotificationsRead() {
    if (!Auth.isLoggedIn()) return;
    try {
      await apiFetch('/orders/user/notifications/mark-read', { method: 'POST' });
      this.updateNotifBadge(0);
      document.querySelectorAll('.notif-item.unread').forEach(item => item.classList.remove('unread'));
      showToast('All notifications marked as read.', 'success');
    } catch (err) {}
  },

  // Auth Modal Controls
  openAuthModal(tab = 'login') {
    this.switchAuthTab(tab);
    document.getElementById('auth-modal').classList.add('open');
  },

  closeAuthModal() {
    document.getElementById('auth-modal').classList.remove('open');
  },

  switchAuthTab(tab) {
    const forms = ['login', 'register', 'otp', 'forgot'];
    forms.forEach(f => {
      const formEl = document.getElementById(`form-${f}`);
      const tabEl = document.getElementById(`auth-tab-${f}`);
      if (formEl) formEl.style.display = f === tab ? 'block' : 'none';
      if (tabEl) {
        if (f === tab) {
          tabEl.style.borderBottom = '2px solid var(--primary)';
          tabEl.style.color = 'var(--primary)';
          tabEl.style.fontWeight = '700';
        } else {
          tabEl.style.borderBottom = 'none';
          tabEl.style.color = 'var(--text-muted)';
          tabEl.style.fontWeight = '500';
        }
      }
    });
  },

  async handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });

      Auth.setToken(res.token);
      Auth.setUser(res.user);
      showToast(`Welcome back, ${res.user.name}!`, 'success');
      this.closeAuthModal();
      setTimeout(() => window.location.reload(), 400);
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const phone = document.getElementById('reg-phone').value;
    const password = document.getElementById('reg-password').value;

    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password })
      });

      Auth.setToken(res.token);
      Auth.setUser(res.user);
      showToast('Registration successful! Welcome to Find Your\'s.', 'success');
      this.closeAuthModal();
      setTimeout(() => window.location.reload(), 400);
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async handleSendOtp() {
    const phoneOrEmail = document.getElementById('otp-input-id').value;
    if (!phoneOrEmail) {
      showToast('Please enter an email or phone number.', 'error');
      return;
    }

    try {
      const res = await apiFetch('/auth/otp-send', {
        method: 'POST',
        body: JSON.stringify({ phoneOrEmail })
      });

      showToast(res.message, 'success');
      document.getElementById('otp-code-group').style.display = 'block';
      document.getElementById('otp-submit-btn').style.display = 'block';
      document.getElementById('otp-code').value = res.demoOtp || '123456';
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async handleOtpVerify(e) {
    e.preventDefault();
    const phoneOrEmail = document.getElementById('otp-input-id').value;
    const otp = document.getElementById('otp-code').value;

    try {
      const res = await apiFetch('/auth/otp-verify', {
        method: 'POST',
        body: JSON.stringify({ phoneOrEmail, otp })
      });

      Auth.setToken(res.token);
      Auth.setUser(res.user);
      showToast('OTP verified successfully!', 'success');
      this.closeAuthModal();
      setTimeout(() => window.location.reload(), 400);
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async handleForgotPassword(e) {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value;
    const newPassword = document.getElementById('forgot-new-password').value;

    try {
      const res = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email, newPassword })
      });
      showToast(res.message, 'success');
      this.switchAuthTab('login');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  // Global Add to Cart action
  async addToCart(productId, quantity = 1) {
    if (!Auth.isLoggedIn()) {
      showToast('Please sign in to add items to your cart.', 'info');
      this.openAuthModal('login');
      return;
    }

    try {
      const res = await apiFetch('/cart/add', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity })
      });

      showToast(res.message, 'success');
      this.updateCartBadge(this.cartCount + quantity);
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  // Global Toggle Wishlist action
  async toggleWishlist(productId, btnEl) {
    if (!Auth.isLoggedIn()) {
      showToast('Please sign in to save items to your wishlist.', 'info');
      this.openAuthModal('login');
      return;
    }

    try {
      const res = await apiFetch('/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId })
      });

      showToast(res.message, 'success');
      if (btnEl) {
        if (res.wishlisted) {
          btnEl.classList.add('active');
        } else {
          btnEl.classList.remove('active');
        }
      }
      this.updateWishlistBadge(this.wishlistCount + (res.wishlisted ? 1 : -1));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
