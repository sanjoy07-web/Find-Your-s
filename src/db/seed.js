const bcrypt = require('bcryptjs');
const { dbAsync, initSchema } = require('./database');

async function seed() {
  console.log('--- Initializing database schema ---');
  await initSchema();

  console.log('--- Seeding Categories ---');
  const categories = [
    { name: 'Books' },
    { name: 'Cosmetics' },
    { name: 'Food' },
    { name: 'Daily Essentials' }
  ];

  for (const cat of categories) {
    await dbAsync.run(
      `INSERT OR IGNORE INTO categories (name) VALUES (?)`,
      [cat.name]
    );
  }

  const categoryRows = await dbAsync.all(`SELECT id, name FROM categories`);
  const catMap = {};
  categoryRows.forEach(c => { catMap[c.name] = c.id; });

  console.log('--- Seeding Demo Users ---');
  const salt = await bcrypt.genSalt(10);
  const adminPass = await bcrypt.hash('Admin@123', salt);
  const custPass = await bcrypt.hash('Customer@123', salt);
  const deliveryPass = await bcrypt.hash('Delivery@123', salt);

  const users = [
    { name: 'Sarah Admin', email: 'admin@findyours.com', phone: '+91 98765 00001', password_hash: adminPass, role: 'admin' },
    { name: 'Alex Customer', email: 'customer@findyours.com', phone: '+91 98765 00002', password_hash: custPass, role: 'customer' },
    { name: 'Raj Delivery', email: 'delivery@findyours.com', phone: '+91 98765 00003', password_hash: deliveryPass, role: 'delivery' },
    { name: 'Priya Sharma', email: 'priya@findyours.com', phone: '+91 98765 00004', password_hash: custPass, role: 'customer' }
  ];

  for (const u of users) {
    const existing = await dbAsync.get(`SELECT id FROM users WHERE email = ?`, [u.email]);
    if (!existing) {
      await dbAsync.run(
        `INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
        [u.name, u.email, u.phone, u.password_hash, u.role]
      );
    }
  }

  const adminUser = await dbAsync.get(`SELECT id FROM users WHERE email = 'admin@findyours.com'`);
  const customerUser = await dbAsync.get(`SELECT id FROM users WHERE email = 'customer@findyours.com'`);
  const deliveryUser = await dbAsync.get(`SELECT id FROM users WHERE email = 'delivery@findyours.com'`);

  console.log('--- Seeding Customer Addresses ---');
  const sampleAddresses = [
    {
      user_id: customerUser.id,
      label: 'Home',
      full_address: '42 Lotus Residency, Indiranagar 100ft Road, Bengaluru, Karnataka 560038',
      latitude: 12.9716,
      longitude: 77.6412,
      is_default: 1
    },
    {
      user_id: customerUser.id,
      label: 'Office',
      full_address: 'Tech Park One, Tower B, 4th Floor, Whitefield, Bengaluru 560066',
      latitude: 12.9850,
      longitude: 77.7320,
      is_default: 0
    }
  ];

  for (const addr of sampleAddresses) {
    const existing = await dbAsync.get(`SELECT id FROM addresses WHERE user_id = ? AND label = ?`, [addr.user_id, addr.label]);
    if (!existing) {
      await dbAsync.run(
        `INSERT INTO addresses (user_id, label, full_address, latitude, longitude, is_default) VALUES (?, ?, ?, ?, ?, ?)`,
        [addr.user_id, addr.label, addr.full_address, addr.latitude, addr.longitude, addr.is_default]
      );
    }
  }

  const defaultAddress = await dbAsync.get(`SELECT id FROM addresses WHERE user_id = ? LIMIT 1`, [customerUser.id]);

  console.log('--- Seeding Coupons ---');
  const coupons = [
    { code: 'WELCOME50', discount_type: 'flat', discount_value: 50, min_order: 299, expiry_date: '2027-12-31' },
    { code: 'SAVE20', discount_type: 'percentage', discount_value: 20, min_order: 499, expiry_date: '2027-12-31' },
    { code: 'FESTIVE100', discount_type: 'flat', discount_value: 100, min_order: 999, expiry_date: '2027-12-31' },
    { code: 'FREESHIP', discount_type: 'flat', discount_value: 40, min_order: 199, expiry_date: '2027-12-31' }
  ];

  for (const c of coupons) {
    await dbAsync.run(
      `INSERT OR IGNORE INTO coupons (code, discount_type, discount_value, min_order, expiry_date, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
      [c.code, c.discount_type, c.discount_value, c.min_order, c.expiry_date]
    );
  }

  console.log('--- Seeding Products (80+ items across 4 categories) ---');
  // Check existing products count
  const countRow = await dbAsync.get(`SELECT COUNT(*) as count FROM products`);
  if (countRow && countRow.count >= 80) {
    console.log(`Products already seeded (${countRow.count} items). Skipping product insert.`);
  } else {
    // 21 Books
    const books = [
      {
        name: 'Atomic Habits',
        description: 'An Easy & Proven Way to Build Good Habits & Break Bad Ones by James Clear. Global bestseller with actionable steps.',
        price: 499, discount_percent: 15, stock: 45, rating: 4.9, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'The Psychology of Money',
        description: 'Timeless lessons on wealth, greed, and happiness by Morgan Housel. Essential personal finance wisdom.',
        price: 399, discount_percent: 20, stock: 38, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1592496431122-2349e0fbc666?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Deep Work: Rules for Focused Success',
        description: 'Rules for focused success in a distracted world by Cal Newport. Master the superpower of deep concentration.',
        price: 450, discount_percent: 10, stock: 25, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Rich Dad Poor Dad',
        description: 'What the rich teach their kids about money that the poor and middle class do not by Robert Kiyosaki.',
        price: 350, discount_percent: 12, stock: 60, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Sapiens: A Brief History of Humankind',
        description: 'Yuval Noah Harari explores how biology and history have defined us and enhanced our understanding of humanity.',
        price: 599, discount_percent: 25, stock: 30, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'The Alchemist',
        description: 'Paulo Coelho\'s inspiring story of Santiago, an Andalusian shepherd boy who yearns to travel in search of treasure.',
        price: 299, discount_percent: 10, stock: 55, rating: 4.6, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Clean Code: Handbook of Agile Software',
        description: 'Robert C. Martin presents a revolutionary paradigm for writing clean, readable, maintainable software.',
        price: 899, discount_percent: 15, stock: 18, rating: 4.9, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Design Patterns: Elements of Reusable Object-Oriented Software',
        description: 'The Gang of Four classic book cataloging 23 fundamental software architectural patterns.',
        price: 1199, discount_percent: 10, stock: 14, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Think and Grow Rich',
        description: 'Napoleon Hill examines the secret to achievement from hundreds of the world\'s most affluent individuals.',
        price: 250, discount_percent: 20, stock: 50, rating: 4.5, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Ikigai: The Japanese Secret to a Long and Happy Life',
        description: 'Héctor García and Francesc Miralles reveal the concept that will change your future and longevity.',
        price: 349, discount_percent: 18, stock: 40, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'The Pragmatic Programmer',
        description: 'David Thomas and Andrew Hunt guide software engineers from journeyman to master artisan with practical advice.',
        price: 950, discount_percent: 12, stock: 22, rating: 4.9, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'The Great Gatsby',
        description: 'F. Scott Fitzgerald\'s timeless American classic portraying the roaring twenties, romance, and tragedy.',
        price: 199, discount_percent: 5, stock: 65, rating: 4.4, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: '1984',
        description: 'George Orwell\'s dystopian masterpiece examining surveillance, totalitarianism, and truth manipulation.',
        price: 249, discount_percent: 15, stock: 35, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1476275466078-4007374efbbe?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'To Kill a Mockingbird',
        description: 'Harper Lee\'s Pulitzer Prize-winning classic novel set in the deep American South exploring justice and empathy.',
        price: 299, discount_percent: 10, stock: 42, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1491841550275-ad7854e35ca6?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Dune: Deluxe Edition',
        description: 'Frank Herbert\'s epic science fiction saga on the desert planet Arrakis. A masterpiece of worldbuilding.',
        price: 699, discount_percent: 20, stock: 28, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1463320726281-696a485928c7?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Steve Jobs Biography',
        description: 'Walter Isaacson\'s authorized definitive biography based on forty interviews with Steve Jobs over two years.',
        price: 799, discount_percent: 25, stock: 20, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1531988042231-d39a9cc12a9a?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Shoe Dog: A Memoir by the Creator of Nike',
        description: 'Phil Knight shares the inside story of Nike\'s early days as an intrepid start-up and its evolution into a giant.',
        price: 499, discount_percent: 15, stock: 32, rating: 4.9, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Zero to One: Notes on Startups',
        description: 'Peter Thiel shows how we can find singular ways to create new things and go from 0 to 1.',
        price: 420, discount_percent: 10, stock: 36, rating: 4.6, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1507842229451-79b1be88688e?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Good to Great',
        description: 'Jim Collins examines why some companies make the leap and others don\'t based on rigorous data.',
        price: 550, discount_percent: 18, stock: 24, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'The Lean Startup',
        description: 'Eric Ries provides a scientific approach to creating and managing startups and getting products into customers\' hands faster.',
        price: 480, discount_percent: 14, stock: 29, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Neuromancer - 40th Anniversary Collector Book',
        description: 'William Gibson\'s seminal cyberpunk novel that introduced cyberspace and the Matrix. Collector edition.',
        price: 650, discount_percent: 0, stock: 0, rating: 4.9, expiry_date: null, // Out of stock demo!
        image_url: 'https://images.unsplash.com/photo-1526243741027-444d633d7365?auto=format&fit=crop&w=600&q=80'
      }
    ];

    // 21 Cosmetics
    const cosmetics = [
      {
        name: 'Hydrating Hyaluronic Acid Serum 30ml',
        description: 'Multi-molecular hyaluronic acid deeply hydrates all skin layers, boosting elasticity and radiant bounce.',
        price: 699, discount_percent: 15, stock: 50, rating: 4.8, expiry_date: '2027-06-30',
        image_url: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Matte Velvet Liquid Lipstick - Crimson Red',
        description: 'Long-lasting, transfer-proof 16hr velvety matte finish enriched with vitamin E and jojoba oil.',
        price: 399, discount_percent: 20, stock: 45, rating: 4.7, expiry_date: '2027-08-15',
        image_url: 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Waterproof Volumizing Dramatic Mascara',
        description: 'Instant lash lift and intense black volume without clumping or smudging all day.',
        price: 450, discount_percent: 10, stock: 35, rating: 4.6, expiry_date: '2027-05-10',
        image_url: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Ultra Glow 15% Vitamin C Face Cream',
        description: 'Fades dark spots, fights oxidative stress, and revives dull tired skin for a luminous glow.',
        price: 850, discount_percent: 25, stock: 28, rating: 4.9, expiry_date: '2027-09-01',
        image_url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Oil-Free Mineral Sunscreen SPF 50 PA++++',
        description: 'Non-greasy, ultra-light matte sunscreen with zero white cast and broad-spectrum blue light protection.',
        price: 550, discount_percent: 12, stock: 65, rating: 4.8, expiry_date: '2027-10-30',
        image_url: 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Rose Petal Soothing Facial Toner 200ml',
        description: 'Distilled Damascus rose water balance skin pH, minimizes open pores, and cools irritation.',
        price: 320, discount_percent: 10, stock: 40, rating: 4.5, expiry_date: '2027-07-20',
        image_url: 'https://images.unsplash.com/photo-1608248597359-00994119d675?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Moroccan Argan Hair Treatment Serum 100ml',
        description: 'Tames stubborn frizz, repairs heat damage, and adds mirror-like gloss without greasiness.',
        price: 799, discount_percent: 18, stock: 30, rating: 4.9, expiry_date: '2027-12-01',
        image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Activated Charcoal Detox Mud Face Mask',
        description: 'Extracts deep-seated impurities, regulates sebum, and unclogs pores in just 10 minutes.',
        price: 499, discount_percent: 20, stock: 34, rating: 4.6, expiry_date: '2027-04-15',
        image_url: 'https://images.unsplash.com/photo-1567928815104-b6305a2f58e5?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Niacinamide 10% + Zinc 1% Blemish Serum',
        description: 'Reduces redness, strengthens skin barrier, and visibly shrinks enlarged facial pores.',
        price: 599, discount_percent: 15, stock: 42, rating: 4.8, expiry_date: '2027-11-20',
        image_url: 'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Organic Rosemary & Bhringraj Anti-Hairfall Shampoo',
        description: 'Sulfate and paraben-free shampoo packed with cold-pressed botanical extracts for thick strong roots.',
        price: 450, discount_percent: 10, stock: 52, rating: 4.7, expiry_date: '2027-08-30',
        image_url: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Whipped Shea Butter Deep Moisture Body Lotion',
        description: 'Rich creamy texture with raw African shea butter and sweet almond oil for 48h hydration.',
        price: 499, discount_percent: 15, stock: 38, rating: 4.8, expiry_date: '2027-09-15',
        image_url: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Arabica Coffee & Walnut Polishing Body Scrub',
        description: 'Exfoliates dead skin, smooths bumpy texture, and leaves skin baby-soft and lightly caffeinated.',
        price: 380, discount_percent: 10, stock: 25, rating: 4.6, expiry_date: '2027-07-05',
        image_url: 'https://images.unsplash.com/photo-1556228722-d0b5de75d776?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Natural Tinted Berry Lip Balm SPF 20',
        description: 'Gives lips a natural sheer berry tint while locking in moisture with beeswax and shea.',
        price: 199, discount_percent: 5, stock: 70, rating: 4.5, expiry_date: '2027-10-10',
        image_url: 'https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Under Eye Caffeine & Collagen Gel Cream',
        description: 'De-puffs bags, diminishes dark under-eye circles, and refreshes tired eyes with cooling metal ball.',
        price: 650, discount_percent: 20, stock: 22, rating: 4.7, expiry_date: '2027-06-18',
        image_url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'French Lavender Calming Essential Oil 15ml',
        description: '100% pure therapeutic grade essential oil for relaxing aromatherapy, diffuser, and peaceful sleep.',
        price: 420, discount_percent: 15, stock: 30, rating: 4.9, expiry_date: '2028-01-01',
        image_url: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Tea Tree & Salicylic Clarifying Face Wash',
        description: 'Deep cleansing acne-control gel wash that keeps breakout bacteria at bay while gentle on skin.',
        price: 299, discount_percent: 10, stock: 48, rating: 4.6, expiry_date: '2027-10-25',
        image_url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Almond Milk & Honey Calming Day Moisturizer',
        description: 'Hypoallergenic soothing cream formulated specifically for sensitive skin prone to redness.',
        price: 520, discount_percent: 12, stock: 33, rating: 4.7, expiry_date: '2027-08-20',
        image_url: 'https://images.unsplash.com/photo-1608248597359-00994119d675?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Longwear Breathable 24H Foundation SPF 15',
        description: 'Build-able medium to full coverage foundation with second-skin natural finish in warm beige.',
        price: 899, discount_percent: 22, stock: 26, rating: 4.8, expiry_date: '2027-12-15',
        image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Peachy Dew Liquid Blush Cheek Tint',
        description: 'Feather-light liquid formula that melts effortlessly into skin for a healthy glowing flush.',
        price: 380, discount_percent: 10, stock: 40, rating: 4.7, expiry_date: '2027-09-30',
        image_url: 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Illuminating Baked Champagne Highlighter',
        description: 'Micro-milled multidimensional pearl pigments that deliver a radiant glass-skin strobe effect.',
        price: 499, discount_percent: 15, stock: 29, rating: 4.8, expiry_date: '2027-11-15',
        image_url: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Pure Retinol 0.5% Night Anti-Aging Oil',
        description: 'Targeted overnight resurfacing elixir boosting cellular renewal and diminishing fine lines.',
        price: 1050, discount_percent: 0, stock: 0, rating: 4.9, expiry_date: '2027-05-31', // Out of stock demo!
        image_url: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80'
      }
    ];

    // 21 Food items
    const food = [
      {
        name: 'Organic Whole Bean Dark Roast Arabica Coffee 500g',
        description: 'Single-origin hand-picked coffee beans from Chikmagalur estates with rich notes of dark cocoa and hazelnut.',
        price: 650, discount_percent: 15, stock: 45, rating: 4.9, expiry_date: '2027-03-31',
        image_url: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Darjeeling First Flush Green Tea Leaves 250g',
        description: 'Hand-plucked tender tea leaves with delicate muscatel aroma and antioxidant-rich catechins.',
        price: 420, discount_percent: 10, stock: 38, rating: 4.8, expiry_date: '2027-09-30',
        image_url: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Pure Himalayan Wild Forest Raw Honey 500g',
        description: 'Unprocessed, unpasteurized natural honey collected from high-altitude wild beehives. Rich in enzymes.',
        price: 499, discount_percent: 12, stock: 35, rating: 4.9, expiry_date: '2028-02-28',
        image_url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Crunchy Roasted Almond Butter 350g',
        description: '100% California almonds, stone-ground with a pinch of pink salt. Zero palm oil, zero added sugars.',
        price: 520, discount_percent: 20, stock: 28, rating: 4.7, expiry_date: '2027-05-15',
        image_url: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Organic Rolled Oats High Fiber 1kg',
        description: 'Gluten-free whole grain jumbo oats perfect for hearty porridge, granola, and healthy baking.',
        price: 299, discount_percent: 10, stock: 60, rating: 4.7, expiry_date: '2027-07-20',
        image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Cold Pressed Extra Virgin Olive Oil 1L',
        description: 'First cold pressed from select Mediterranean olives with low acidity (<0.5%) and rich fruity flavor.',
        price: 1199, discount_percent: 25, stock: 24, rating: 4.9, expiry_date: '2027-11-30',
        image_url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Organic Royal White Quinoa Grain 500g',
        description: 'Complete plant protein loaded with all 9 essential amino acids, fiber, and iron.',
        price: 340, discount_percent: 15, stock: 40, rating: 4.6, expiry_date: '2027-08-15',
        image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Artisan Whole Wheat Penne Rigate Pasta 500g',
        description: 'Bronze-cut durum wheat semolina pasta that holds sauces brilliantly with an authentic al dente bite.',
        price: 199, discount_percent: 5, stock: 55, rating: 4.5, expiry_date: '2027-10-10',
        image_url: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Himalayan Pink Rock Salt Fine Grain 1kg',
        description: 'Unrefined mineral-rich gourmet cooking salt mined from ancient seabeds in the Himalayan foothills.',
        price: 149, discount_percent: 10, stock: 75, rating: 4.8, expiry_date: '2029-01-01',
        image_url: 'https://images.unsplash.com/photo-1607672632458-9eb56696346b?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Single Origin 85% Dark Belgian Chocolate Bar 100g',
        description: 'Intense bittersweet artisanal chocolate made with Trinitario cocoa beans and real bourbon vanilla.',
        price: 280, discount_percent: 15, stock: 50, rating: 4.9, expiry_date: '2027-04-30',
        image_url: 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: '7-in-1 Roasted Seeds & Nuts Trail Mix 400g',
        description: 'Crunchy blend of almonds, walnuts, pumpkin seeds, sunflower seeds, chia seeds, flax seeds, and dried berries.',
        price: 499, discount_percent: 18, stock: 32, rating: 4.8, expiry_date: '2027-06-25',
        image_url: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Traditional Bilona A2 Desi Cow Ghee 500ml',
        description: 'Hand-churned from curd made with grass-fed Gir cow milk. Granular texture, divine aroma, high smoke point.',
        price: 899, discount_percent: 10, stock: 30, rating: 4.9, expiry_date: '2027-12-15',
        image_url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Organic Black Chia Seeds Superfood 300g',
        description: 'Potent source of plant-based Omega-3 fatty acids, dietary fiber, and minerals for smoothies and puddings.',
        price: 240, discount_percent: 12, stock: 48, rating: 4.7, expiry_date: '2027-09-10',
        image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Aged Long Grain Brown Basmati Rice 1kg',
        description: 'Naturally aged whole-grain fragrant basmati rice with low glycemic index and nutty wholesome flavor.',
        price: 210, discount_percent: 8, stock: 65, rating: 4.6, expiry_date: '2027-10-31',
        image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Raw Apple Cider Vinegar with Mother 500ml',
        description: 'Unfiltered, unpasteurized vinegar crafted from fresh cold-pressed organic apples. Supports healthy gut flora.',
        price: 380, discount_percent: 20, stock: 36, rating: 4.8, expiry_date: '2028-03-31',
        image_url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'High Protein Multigrain Muesli with Berries 750g',
        description: 'Power breakfast packed with oats, quinoa flakes, wheat puffs, roasted almonds, and juicy blueberries.',
        price: 450, discount_percent: 15, stock: 40, rating: 4.7, expiry_date: '2027-05-20',
        image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'All-Natural Creamy Peanut Butter Unsweetened 1kg',
        description: 'Pure slow-roasted peanuts without hydrogenated oils, added sugar, or preservatives. 30g protein per 100g.',
        price: 360, discount_percent: 10, stock: 52, rating: 4.7, expiry_date: '2027-07-15',
        image_url: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Ratnagiri Alphonso Mango Preserve 350g',
        description: 'Made from sun-ripened GI-tagged Alphonso mangoes without synthetic flavors. Tastes like pure sunshine.',
        price: 290, discount_percent: 10, stock: 34, rating: 4.8, expiry_date: '2027-06-30',
        image_url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Golden Turmeric Latte Elixir Mix 200g',
        description: 'Authentic Ayurvedic recipe of Lakadong turmeric, Ceylon cinnamon, black pepper, and cardamon.',
        price: 350, discount_percent: 15, stock: 26, rating: 4.6, expiry_date: '2027-08-31',
        image_url: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Dried Whole Tart Cranberries 250g',
        description: 'Sun-dried plump ruby cranberries with a sweet-tart punch. Great for baking, oatmeal, and snacking.',
        price: 275, discount_percent: 10, stock: 38, rating: 4.6, expiry_date: '2027-09-15',
        image_url: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Premium Wild Truffle Infused Olive Oil 250ml',
        description: 'Rare white truffle aroma infused into extra virgin olive oil. Gourmet finishing drizzle for risotto and pasta.',
        price: 1450, discount_percent: 0, stock: 0, rating: 4.9, expiry_date: '2027-04-15', // Out of stock demo!
        image_url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=600&q=80'
      }
    ];

    // 21 Daily Essentials
    const dailyEssentials = [
      {
        name: 'Eco-Friendly Bamboo Toothbrush Set of 4',
        description: 'Biodegradable bamboo handles with charcoal-infused soft bristles. Gentle on gums and friendly to the planet.',
        price: 249, discount_percent: 20, stock: 80, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1607613009820-a29f7bb81c04?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Plant-Based Biodegradable Dishwashing Liquid 1L',
        description: 'Tough on tough grease with lemon peel extract, hypoallergenic and non-toxic for sensitive hands.',
        price: 299, discount_percent: 15, stock: 55, rating: 4.7, expiry_date: '2028-06-30',
        image_url: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Eucalyptus & Pine Natural Floor Cleaner 2L',
        description: 'Pet-safe and baby-safe natural disinfectant floor cleaner that leaves a revitalizing forest fragrance.',
        price: 450, discount_percent: 18, stock: 42, rating: 4.8, expiry_date: '2028-01-31',
        image_url: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Ultra-Absorbent Microfiber Cleaning Towels (Pack of 6)',
        description: 'Lint-free, scratch-free multi-surface microfiber cloths for kitchen counters, glass, and car detailing.',
        price: 349, discount_percent: 25, stock: 65, rating: 4.9, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Organic Bamboo Cotton Swabs (Pack of 300)',
        description: '100% biodegradable bamboo sticks with pure soft organic cotton tips. Zero plastic waste.',
        price: 180, discount_percent: 10, stock: 90, rating: 4.6, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1607613009820-a29f7bb81c04?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Bamboo Pulp 3-Ply Soft Facial Tissues (6 Boxes)',
        description: 'Unbleached natural bamboo fiber tissues, chlorine-free and ultra-gentle for sensitive skin and allergies.',
        price: 399, discount_percent: 15, stock: 48, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Insulated Stainless Steel Water Bottle 1000ml',
        description: 'Double-wall vacuum insulation keeps drinks ice cold for 24 hours or steaming hot for 12 hours. BPA free.',
        price: 699, discount_percent: 20, stock: 35, rating: 4.9, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Activated Charcoal Natural Air Purifier Bag (Pack of 4)',
        description: 'Eliminates household odors, moisture, and mildew in closets, shoes, bathrooms, and refrigerators naturally.',
        price: 499, discount_percent: 15, stock: 38, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Handcrafted Hammered Pure Copper Water Bottle 900ml',
        description: 'Ayurvedic copper vessel naturally alkalinizes water and supports digestive wellness with antimicrobial power.',
        price: 850, discount_percent: 15, stock: 24, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Compostable Heavy-Duty Garbage Bags (Roll of 60)',
        description: 'Made from cornstarch, certified 100% biodegradable and leak-proof for kitchen and general disposal.',
        price: 280, discount_percent: 10, stock: 70, rating: 4.6, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Natural Citronella & Lemongrass Mosquito Spray 150ml',
        description: 'DEET-free herbal insect repellent spray safe for toddlers and outdoor adventures.',
        price: 240, discount_percent: 10, stock: 50, rating: 4.5, expiry_date: '2027-10-15',
        image_url: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Antibacterial Moisturizing Liquid Hand Wash 1L Refill',
        description: 'Enriched with neem, aloe vera, and tea tree oil to kill 99.9% germs while preventing dry hands.',
        price: 260, discount_percent: 12, stock: 65, rating: 4.8, expiry_date: '2028-04-30',
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Organic Cotton Mesh Produce Grocery Bags (Set of 6)',
        description: 'Durable, washable cotton mesh bags with drawstring for zero-waste shopping of fruits and vegetables.',
        price: 320, discount_percent: 15, stock: 44, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Antimicrobial Silicone Kitchen Sponges (Set of 3)',
        description: 'Non-porous food-grade silicone sponges that resist bacteria, odors, and food particles. Dishwasher safe.',
        price: 299, discount_percent: 20, stock: 58, rating: 4.6, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Bio-Enzyme Concentrated Laundry Detergent 1L',
        description: 'Low-foam eco liquid detergent powered by plant enzymes. Effective on stubborn stains in cold water.',
        price: 499, discount_percent: 15, stock: 36, rating: 4.8, expiry_date: '2028-02-28',
        image_url: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Travel Cutlery Set with Wheat Straw Case',
        description: 'Includes stainless steel spoon, fork, chopsticks, and cleaning straw brush in a portable compact case.',
        price: 250, discount_percent: 10, stock: 50, rating: 4.6, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Natural Coconut Coir Kitchen Dish Scrubbers (Pack of 5)',
        description: '100% natural coconut husk coir stitched together for scratch-free scrubbing of cast iron and non-stick pans.',
        price: 199, discount_percent: 10, stock: 60, rating: 4.7, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: '70% Isopropyl Alcohol Hand Sanitizer Gel 500ml',
        description: 'Rinse-free antiseptic sanitizing gel infused with vitamin E beads for quick drying germ protection.',
        price: 180, discount_percent: 8, stock: 85, rating: 4.7, expiry_date: '2028-05-31',
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Stackable Multipurpose Clear Storage Organizers (Set of 3)',
        description: 'BPA-free clear acrylic storage bins with built-in handles for pantry, fridge, and vanity organization.',
        price: 599, discount_percent: 18, stock: 30, rating: 4.8, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Natural Organic Bamboo Kitchen Cutting Board Large',
        description: 'Organic moso bamboo with deep juice groove. Knife-friendly, durable, and naturally antibacterial.',
        price: 649, discount_percent: 15, stock: 28, rating: 4.9, expiry_date: null,
        image_url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Smart HEPA Filter True Replacement Core for Air Purifier',
        description: 'H13 medical-grade HEPA filter capturing 99.97% of airborne particles as small as 0.3 microns.',
        price: 1299, discount_percent: 0, stock: 0, rating: 4.9, expiry_date: null, // Out of stock demo!
        image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'
      }
    ];

    const allProducts = [
      ...books.map(p => ({ ...p, category_id: catMap['Books'] })),
      ...cosmetics.map(p => ({ ...p, category_id: catMap['Cosmetics'] })),
      ...food.map(p => ({ ...p, category_id: catMap['Food'] })),
      ...dailyEssentials.map(p => ({ ...p, category_id: catMap['Daily Essentials'] }))
    ];

    for (const prod of allProducts) {
      await dbAsync.run(
        `INSERT INTO products (category_id, name, description, price, discount_percent, stock, rating, image_url, expiry_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [prod.category_id, prod.name, prod.description, prod.price, prod.discount_percent, prod.stock, prod.rating, prod.image_url, prod.expiry_date]
      );
    }
    console.log(`Inserted ${allProducts.length} sample products across all categories.`);
  }

  console.log('--- Seeding Sample Reviews ---');
  const sampleProduct = await dbAsync.get(`SELECT id FROM products WHERE name = 'Atomic Habits'`);
  if (sampleProduct) {
    const existingRev = await dbAsync.get(`SELECT id FROM reviews WHERE product_id = ?`, [sampleProduct.id]);
    if (!existingRev) {
      await dbAsync.run(
        `INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)`,
        [sampleProduct.id, customerUser.id, 5, 'Completely changed how I build daily habits! Highly recommended for everyone.']
      );
    }
  }

  console.log('--- Seeding User Preferences ---');
  await dbAsync.run(
    `INSERT OR IGNORE INTO user_preferences (user_id, background) VALUES (?, ?)`,
    [customerUser.id, 'theme-white']
  );
  await dbAsync.run(
    `INSERT OR IGNORE INTO user_preferences (user_id, background) VALUES (?, ?)`,
    [adminUser.id, 'theme-white']
  );

  console.log('--- Seeding Initial Notifications ---');
  await dbAsync.run(
    `INSERT INTO notifications (user_id, message) VALUES (?, ?)`,
    [customerUser.id, 'Welcome to Find Your\'s! Use coupon WELCOME50 for flat ₹50 off your first purchase.']
  );

  console.log('--- Seeding Presentation Demo Order (Out for Delivery with Live Coordinates) ---');
  // Check if active demo order exists
  const existingOrder = await dbAsync.get(`SELECT id FROM orders WHERE order_status = 'Out for Delivery' LIMIT 1`);
  if (!existingOrder && defaultAddress) {
    const prod1 = await dbAsync.get(`SELECT id, price FROM products LIMIT 1`);
    const prod2 = await dbAsync.get(`SELECT id, price FROM products LIMIT 1 OFFSET 1`);
    
    const subtotal = (prod1 ? prod1.price : 499) + (prod2 ? prod2.price : 399);
    const gst = Math.round(subtotal * 0.18);
    const delivery_charge = 40;
    const discount = 50;
    const total = subtotal + gst + delivery_charge - discount;

    const orderRes = await dbAsync.run(
      `INSERT INTO orders (user_id, address_id, subtotal, delivery_charge, gst, discount, total, payment_method, payment_status, order_status, delivery_boy_id, share_location_consent)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'UPI', 'Paid', 'Out for Delivery', ?, 1)`,
      [customerUser.id, defaultAddress.id, subtotal, delivery_charge, gst, discount, total, deliveryUser.id]
    );

    const orderId = orderRes.lastID;
    if (prod1) {
      await dbAsync.run(`INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, 1, ?)`, [orderId, prod1.id, prod1.price]);
    }
    if (prod2) {
      await dbAsync.run(`INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, 1, ?)`, [orderId, prod2.id, prod2.price]);
    }

    // Seed initial live locations: Customer at home (12.9716, 77.6412), Delivery partner 1.2km away approaching (12.9650, 77.6320)
    await dbAsync.run(
      `INSERT INTO live_locations (order_id, user_type, latitude, longitude) VALUES (?, 'customer', ?, ?)`,
      [orderId, 12.9716, 77.6412]
    );
    await dbAsync.run(
      `INSERT INTO live_locations (order_id, user_type, latitude, longitude) VALUES (?, 'delivery', ?, ?)`,
      [orderId, 12.9650, 77.6320]
    );
    console.log(`Seeded demo Out for Delivery order #${orderId} with live coordinates ready for presentation!`);
  }

  console.log('=== Database seed complete! ===');
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

module.exports = { seed };
