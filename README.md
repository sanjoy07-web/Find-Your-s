# Find Your's - Full-Stack E-Commerce Platform

A production-grade, modern, full-stack e-commerce web platform engineered for presentations, running on **Node.js, Express, real SQLite database (15 tables)**, real-time **WebSocket (Socket.io)** updates, and free interactive **Leaflet + OpenStreetMap** live delivery location tracking.

---

## 🌟 Key Features

### 1. Pure White Theme & Appearance Preferences
- **Default Background**: Pure Clean White (`#FFFFFF`) loaded for all visitors by default.
- **Theme Options**:
  - `Pure White (#FFFFFF)` (Default)
  - `Midnight Charcoal` (Dark Mode)
  - `Soft Blue Horizon`
  - `Warm Cozy Sand`
  - `Mint Emerald`
  - `Geometric Dots`
  - `Pastel Mesh Gradient`
- **Dynamic CSS Variable Engine**: High contrast and WCAG AAA compliance guaranteed across all typography, cards, and buttons.
- **Persistence**: Guest preferences are stored in browser `localStorage`; registered users' preferences sync across all devices via the `user_preferences` SQLite table.
- **Quick Controls**: Header toggle icon, settings page, and one-click **"Reset to default"** button.

### 2. Real Database Architecture (15 SQLite Tables)
All transactions, inventory, users, and tracking locations persist in a real SQLite database (`find_yours.db`), with foreign key constraints:
1. `users`: Credentials hashed with `bcryptjs`, roles (`customer`, `admin`, `delivery`).
2. `addresses`: User shipping addresses with label, text, and GPS coordinates (`latitude`, `longitude`).
3. `categories`: Books, Cosmetics, Food, Daily Essentials.
4. `products`: **84 seeded items** (21 per category) with title, description, price, discount %, stock, rating, and image URL.
5. `reviews`: User ratings (1-5★) and textual feedback.
6. `cart_items`: User carts persisted in SQLite.
7. `wishlist`: Saved-for-later bookmarks.
8. `coupons`: Active promotion codes (`WELCOME50`, `SAVE20`, `FESTIVE100`).
9. `orders`: Full breakdown (subtotal, shipping, 18% GST, coupon discount, total), status, delivery partner ID, and live location consent flag.
10. `order_items`: Purchased product snapshot at purchase price.
11. `live_locations`: GPS updates recorded for delivery boy and customer.
12. `return_requests`: Return and refund tickets with reason and status (`Pending`, `Approved`, `Rejected`).
13. `notifications`: In-app customer alerts for orders, stock alerts, and status changes.
14. `stock_alerts`: "Notify Me" subscriptions for out-of-stock items.
15. `user_preferences`: User-selected background theme per account.

### 3. Live Location Sharing & Interactive Route Map
- **Consent-Driven Tracking**: At checkout, customers opt-in via: *"Share my live location with the delivery partner?"* (saved in `orders.share_location_consent`).
- **Safety Window**: Live tracking is active **strictly while order status is "Out for Delivery"** and terminates automatically upon **"Delivered"**.
- **Dual View**:
  - **Customer Tracking View** (`/track-order.html?id=1`): Live stepper (Placed → Packed → Out for Delivery → Delivered), Leaflet map showing approaching delivery partner marker, customer marker, live distance, and ETA estimation.
  - **Delivery Partner Portal** (`/delivery.html`): Mobile-friendly assigned deliveries list, customer address, clickable **"Call Customer"** (`tel:`) button, and **"Mark as Delivered"** button.
- **Presentation Simulation**: Click **"🚀 Simulate Movement"** on either the tracking page or delivery panel to stream smooth interpolated GPS steps over Socket.io in real-time!

### 4. Admin Management Panel (`/admin.html`)
- KPI dashboard: Total Revenue, Total Orders, Low Stock Alerts (&le; 5 units), Registered Customers.
- Sales by category progress bars & top 5 best-selling products.
- Product Catalog CRUD: Add, edit, delete products.
- Order Management: Change status (Placed, Packed, Out for Delivery, Delivered, Cancelled) and assign delivery partners.
- Return Requests: Approve or reject refunds.
- Coupons Manager: Create and delete promo codes.

### 5. Role-Based Access & 1-Click Presentation Demo Switcher
- Non-admin/non-delivery users are strictly blocked from accessing admin and delivery routes.
- The persistent top bar allows one-click switching between **Customer**, **Admin**, and **Delivery Partner** for seamless demonstrations.

---

## 👥 Demo Accounts

| Role | Name | Email | Password |
|---|---|---|---|
| **Admin** | Sarah Admin | `admin@findyours.com` | `Admin@123` |
| **Customer** | Alex Customer | `customer@findyours.com` | `Customer@123` |
| **Delivery Boy** | Raj Delivery | `delivery@findyours.com` | `Delivery@123` |
| **Customer (Alt)** | Priya Sharma | `priya@findyours.com` | `Customer@123` |

> *Tip: You can use the top **"Demo Mode"** bar on any page to switch accounts instantly without logging out!*

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js (v18+)
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Seed Database (84 Products + Sample Data)
```bash
npm run seed
```

### 3. Start Server
```bash
npm start
```
The server will start at:
👉 **`http://localhost:3000`**

---

## 📁 Project Structure

```
find-yours/
├── find_yours.db            # SQLite database file (15 tables)
├── package.json             # Node dependencies and npm scripts
├── server.js                # Express & Socket.io server entry point
├── README.md                # Documentation & demo instructions
├── src/
│   ├── db/
│   │   ├── database.js      # SQLite schema creation & query helpers
│   │   └── seed.js          # Seed script for 84+ products, users, coupons
│   ├── middleware/
│   │   └── auth.js          # JWT authentication & role-based authorization
│   ├── routes/
│   │   ├── auth.js          # Auth, simulated OTP, demo role switcher
│   │   ├── products.js      # Search, suggestions, filters, reviews, stock alerts
│   │   ├── cart.js          # Persistent cart CRUD
│   │   ├── wishlist.js      # Wishlist toggle & move-to-cart
│   │   ├── addresses.js     # User shipping addresses
│   │   ├── coupons.js       # Coupon validation
│   │   ├── orders.js        # Checkout, order tracking, returns, cancel
│   │   ├── preferences.js   # Background theme persistence (user_preferences)
│   │   ├── admin.js         # KPIs, order dispatch, product CRUD, returns
│   │   └── delivery.js      # Assigned orders, customer details, mark delivered
│   └── sockets/
│       └── locationSocket.js# Socket.io room hub & movement simulator
└── public/                  # Frontend single-page & multi-page assets
    ├── index.html           # Storefront home page with category banners
    ├── products.html        # Catalog with search, price slider, filters
    ├── product-detail.html  # Image gallery, reviews, "Notify Me" button
    ├── cart.html            # Cart summary, 18% GST breakdown, coupon box
    ├── wishlist.html        # Saved items
    ├── checkout.html        # Address picker, location consent, simulated payment
    ├── track-order.html     # Live Leaflet tracking & "Simulate Movement"
    ├── orders.html          # Order history & cancel/refund actions
    ├── preferences.html     # Appearance settings & "Reset to default"
    ├── admin.html           # Admin dashboard, orders, inventory CRUD
    ├── delivery.html        # Delivery partner mobile portal
    ├── profile.html         # Saved shipping addresses & profile info
    ├── privacy.html         # Privacy Policy
    ├── terms.html           # Terms & Conditions
    ├── refund.html          # Refund Policy
    ├── contact.html         # Customer support page
    ├── css/
    │   └── style.css        # CSS variables, white default theme, responsive
    └── js/
        ├── api.js           # API fetch client & demo switcher
        ├── preferences.js   # Background theme manager
        └── app.js           # Header, live search dropdown, modals, footer
```

---

## 🎯 Presentation Walkthrough Checklist

1. **Storefront & Background Check**:
   - Open `http://localhost:3000`.
   - Observe default pure white background (`#FFFFFF`), high contrast text, and category cards.
   - Click the palette icon in the header or go to `/preferences.html` to demonstrate instant theme switching and the **"Reset to default"** button.
2. **Search with Live Suggestions & Filters**:
   - Type in the search bar (e.g. `"coffee"`, `"book"`, or `"clean"`). Notice the live instant dropdown.
   - Search for a non-existent item like `"xyzabc"` to showcase the clean **"No results found"** state with filter reset.
   - Filter by category, price slider, or rating on `/products.html`.
3. **Out-of-Stock & "Notify Me"**:
   - Open a product with 0 stock (e.g. *Neuromancer* in Books or *Pure Retinol* in Cosmetics).
   - Click **"🔔 Notify Me When Available"** and observe the instant in-app notification in the header bell.
4. **Cart, Coupon & Checkout**:
   - Add items to cart. Go to `/cart.html`.
   - Apply coupon `WELCOME50` to save ₹50.
   - Proceed to `/checkout.html`. Review the GST (18%) and delivery charge breakdown.
   - Notice the **"Share my live location with the delivery partner?"** checkbox.
   - Test the simulated payment screen (Card failure vs UPI/COD success).
5. **Live Location Tracking & Movement Simulation**:
   - Open `/track-order.html?id=1` (or the newly placed order).
   - In another browser tab/window, open `/delivery.html`.
   - On the tracking page or delivery panel, click **"🚀 Simulate Movement"**.
   - Watch the green delivery marker smoothly progress towards the customer destination marker on the interactive OpenStreetMap over Socket.io in real time, with the ETA and distance updating live!
6. **Admin Dashboard**:
   - Switch role to Admin and open `/admin.html`.
   - Review live KPIs, sales by category, add/edit products, update order status, and process return requests.
