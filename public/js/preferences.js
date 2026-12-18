// ==========================================================================
// Find Your's - Appearance Preferences Engine
// Handles: Theme loading, live switching, localStorage for guests,
// database persistence for logged-in users, and reset to default pure white.
// ==========================================================================

const ThemeManager = {
  THEMES: [
    { id: 'theme-white', name: 'Pure White (Default)', bg: '#ffffff', textColor: '#0f172a' },
    { id: 'theme-dark', name: 'Midnight Charcoal', bg: '#0b1120', textColor: '#f8fafc' },
    { id: 'theme-soft-blue', name: 'Soft Blue Horizon', bg: '#f0f7ff', textColor: '#0c4a6e' },
    { id: 'theme-warm-beige', name: 'Warm Cozy Sand', bg: '#faf6f0', textColor: '#292524' },
    { id: 'theme-emerald', name: 'Mint Emerald', bg: '#f0fdf4', textColor: '#064e3b' },
    { id: 'theme-pattern-geo', name: 'Geometric Pattern', bg: '#f8fafc', textColor: '#0f172a' },
    { id: 'theme-gradient-mesh', name: 'Pastel Mesh Gradient', bg: '#fdfbf7', textColor: '#0f172a' }
  ],

  getCurrentTheme() {
    return localStorage.getItem('findyours_theme') || 'theme-white';
  },

  applyTheme(themeId) {
    const validTheme = this.THEMES.some(t => t.id === themeId) ? themeId : 'theme-white';

    // Remove old theme classes
    this.THEMES.forEach(t => document.body.classList.remove(t.id));

    // Apply active class
    document.body.classList.add(validTheme);
    localStorage.setItem('findyours_theme', validTheme);

    // Update active highlight on settings page if present
    document.querySelectorAll('.theme-card').forEach(card => {
      if (card.dataset.theme === validTheme) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });
  },

  async init() {
    // 1. Immediately apply cached local theme to prevent flicker
    const localTheme = this.getCurrentTheme();
    this.applyTheme(localTheme);

    // 2. If logged in, fetch saved preference from database
    if (Auth.isLoggedIn()) {
      try {
        const res = await apiFetch('/preferences');
        if (res && res.background) {
          this.applyTheme(res.background);
        }
      } catch (err) {
        // Fallback to local
      }
    }
  },

  async setTheme(themeId) {
    this.applyTheme(themeId);

    // If logged in, persist to database user_preferences table
    if (Auth.isLoggedIn()) {
      try {
        await apiFetch('/preferences', {
          method: 'POST',
          body: JSON.stringify({ background: themeId })
        });
        showToast('Background preference saved to your account!', 'success');
      } catch (err) {
        showToast('Background saved in browser.', 'info');
      }
    } else {
      showToast('Background saved in browser (Sign in to sync across devices)', 'info');
    }
  },

  async resetToDefault() {
    const defaultTheme = 'theme-white';
    this.applyTheme(defaultTheme);

    if (Auth.isLoggedIn()) {
      try {
        await apiFetch('/preferences/reset', { method: 'POST' });
      } catch (err) {}
    }

    showToast('Background reset to default pure white (#ffffff).', 'success');
  },

  cycleNextTheme() {
    const current = this.getCurrentTheme();
    const currentIndex = this.THEMES.findIndex(t => t.id === current);
    const nextIndex = (currentIndex + 1) % this.THEMES.length;
    const nextTheme = this.THEMES[nextIndex].id;
    this.setTheme(nextTheme);
  }
};

// Initialize immediately on script parse
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
});
