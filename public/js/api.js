// ==========================================================================
// Find Your's - Global API Client & State Management
// ==========================================================================

const API_BASE = '/api';

const PUBLIC_PAGES = ['/login.html', '/privacy.html', '/terms.html', '/refund.html', '/contact.html'];

const Auth = {
  getToken() {
    return localStorage.getItem('findyours_token');
  },
  setToken(token) {
    if (token) {
      localStorage.setItem('findyours_token', token);
    } else {
      localStorage.removeItem('findyours_token');
    }
  },
  getUser() {
    try {
      const data = localStorage.getItem('findyours_user');
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },
  setUser(user) {
    if (user) {
      localStorage.setItem('findyours_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('findyours_user');
    }
  },
  isLoggedIn() {
    return !!this.getToken();
  },
  isPublicPage() {
    return PUBLIC_PAGES.includes(window.location.pathname);
  },
  redirectToLogin() {
    const path = window.location.pathname + window.location.search;
    const redirect = path && path !== '/' && path !== '/index.html' && !path.startsWith('/login.html')
      ? `?redirect=${encodeURIComponent(path)}`
      : '';
    window.location.replace(`/login.html${redirect}`);
  },
  async logout() {
    this.setToken(null);
    this.setUser(null);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {}
    showToast('Logged out successfully.', 'info');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 300);
  }
};

// Immediate client-side login gate before entering protected pages
if (!Auth.isPublicPage() && !Auth.isLoggedIn()) {
  document.documentElement.style.visibility = 'hidden';
  Auth.redirectToLogin();
}

// API Fetcher with automatic authorization headers
async function apiFetch(endpoint, options = {}) {
  const headers = options.headers || {};
  const token = Auth.getToken();

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const config = {
    ...options,
    headers
  };

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, config);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || 'Something went wrong. Please try again.');
    }
    return data;
  } catch (err) {
    console.error(`API Error [${endpoint}]:`, err.message);
    throw err;
  }
}

// Toast notification helper
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${message}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Format Indian Currency INR (₹)
function formatCurrency(amount) {
  const num = Math.round(Number(amount) || 0);
  return `₹${num.toLocaleString('en-IN')}`;
}

// Quick Demo Role Switcher for Presentation
async function switchDemoRole(role) {
  try {
    const res = await apiFetch('/auth/switch-demo-role', {
      method: 'POST',
      body: JSON.stringify({ role })
    });

    Auth.setToken(res.token);
    Auth.setUser(res.user);

    showToast(`Switched presentation role to: ${res.user.role.toUpperCase()} (${res.user.name})`, 'success');

    setTimeout(() => {
      if (res.user.role === 'admin') {
        window.location.href = '/admin.html';
      } else if (res.user.role === 'delivery') {
        window.location.href = '/delivery.html';
      } else {
        window.location.href = '/';
      }
    }, 500);
  } catch (err) {
    showToast(err.message, 'error');
  }
}
