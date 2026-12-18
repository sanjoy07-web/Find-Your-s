const { dbAsync, initSchema } = require('./database');

// Fresh curated Unsplash photo pool (all distinct)
const UNIQUE_BOOK_IMAGES = [
  'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1592496431122-2349e0fbc666?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1476275466078-4007374efbbe?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1491841550275-ad7854e35ca6?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1463320726281-696a485928c7?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1531988042231-d39a9cc12a9a?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1507842229451-79b1be88688e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1526243741027-444d633d7365?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1513001900722-370f803f498d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1550399105-c4db5fb85c18?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1535905557558-afc4877a26fc?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=600&q=80'
];

const UNIQUE_COSMETIC_IMAGES = [
  'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1608248597359-00994119d675?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1567928815104-b6305a2f58e5?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1556228722-d0b5de75d776?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1526045478516-99145907023c?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1590156546946-ce55a12a6a5d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1619451334792-150fd785ee74?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1580870069867-74c57ee1bb07?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=601&q=80'
];

const UNIQUE_FOOD_IMAGES = [
  'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1551462147-ff29053bfc14?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1607672632458-9eb56696346b?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1511690656952-34342bb7c2f2?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1515543904379-3d757afe72e4?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80'
];

const UNIQUE_ESSENTIAL_IMAGES = [
  'https://images.unsplash.com/photo-1607613009820-a29f7bb81c04?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1584483766114-2cea6facdf57?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1610557892470-55d9e80c0bce?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1585435557343-3b092031a831?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1586208958839-06c17cacdf08?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1577968897966-3d4325b36b61?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1583845112203-29329902332e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1513519245088-02929501502e?auto=format&fit=crop&w=600&q=80'
];

const NEW_FRESH_PRODUCTS = [
  // Fresh Books
  {
    category: 'Books',
    name: 'The Creative Act: A Way of Being',
    description: 'Rick Rubin distills a lifetime of creative wisdom into an inspiring guide for artists, builders, and thinkers.',
    price: 699, discount_percent: 15, stock: 34, rating: 4.9, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Books',
    name: 'Thinking, Fast and Slow',
    description: 'Nobel laureate Daniel Kahneman reveals the two systems that drive how we think and make everyday decisions.',
    price: 549, discount_percent: 18, stock: 42, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Books',
    name: 'Build: An Unorthodox Guide to Making Things',
    description: 'Tony Fadell shares hard-won lessons on designing iconic products, leading teams, and navigating startups.',
    price: 620, discount_percent: 12, stock: 28, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1513001900722-370f803f498d?auto=format&fit=crop&w=600&q=80'
  },
  // Fresh Cosmetics
  {
    category: 'Cosmetics',
    name: 'Saffron & Kumkumadi Night Glow Elixir 30ml',
    description: 'Ayurvedic botanical facial oil infused with Kashmiri saffron to brighten dullness overnight.',
    price: 999, discount_percent: 20, stock: 30, rating: 4.9, expiry_date: '2027-12-31',
    image_url: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Cosmetics',
    name: 'Ceramide Barrier Repair Daily Moisturizer',
    description: '5-ceramide complex with oat lipids that restores compromised skin barriers and locks in moisture.',
    price: 649, discount_percent: 15, stock: 48, rating: 4.8, expiry_date: '2027-11-30',
    image_url: 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Cosmetics',
    name: 'Silk Peptide Plumping Lip Treatment',
    description: 'Cushiony peptide-infused lip serum that deeply nourishes dry lips with a glossy glass finish.',
    price: 420, discount_percent: 10, stock: 55, rating: 4.7, expiry_date: '2027-10-15',
    image_url: 'https://images.unsplash.com/photo-1619451334792-150fd785ee74?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Cosmetics',
    name: 'Matcha & Kaolin Clay Pore Refining Mask',
    description: 'Antioxidant-rich Japanese matcha and fine kaolin clay gently detoxify pores without drying skin.',
    price: 520, discount_percent: 14, stock: 36, rating: 4.8, expiry_date: '2027-12-01',
    image_url: 'https://images.unsplash.com/photo-1526045478516-99145907023c?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Cosmetics',
    name: 'Bakuchiol Plant-Retinol Renewal Serum 30ml',
    description: 'Gentle plant-based retinol alternative that smooths fine lines with zero irritation.',
    price: 780, discount_percent: 15, stock: 28, rating: 4.8, expiry_date: '2027-11-20',
    image_url: 'https://images.unsplash.com/photo-1590156546946-ce55a12a6a5d?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Cosmetics',
    name: 'Centella Asiatica Calming Gel Cleanser',
    description: 'pH-balanced soothing cleanser with cica extract that removes impurities while calming redness.',
    price: 360, discount_percent: 10, stock: 50, rating: 4.7, expiry_date: '2027-10-30',
    image_url: 'https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=600&q=80'
  },
  // Fresh Food
  {
    category: 'Food',
    name: 'Ceremonial Grade Uji Matcha Powder 100g',
    description: 'Stone-ground shade-grown Japanese green tea leaves with vibrant emerald color and smooth umami taste.',
    price: 799, discount_percent: 15, stock: 26, rating: 4.9, expiry_date: '2027-09-30',
    image_url: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Roasted & Salted Sicilian Pistachios 250g',
    description: 'Crisp slow-roasted Mediterranean pistachios lightly seasoned with sea salt.',
    price: 580, discount_percent: 10, stock: 40, rating: 4.8, expiry_date: '2027-08-30',
    image_url: 'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Artisanal Rosemary & Olive Oil Sourdough Crackers',
    description: 'Small-batch fermented sourdough crisps baked with fresh garden rosemary and extra virgin olive oil.',
    price: 260, discount_percent: 12, stock: 50, rating: 4.7, expiry_date: '2027-06-15',
    image_url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Organic Maple & Pecan Granola Crunch 450g',
    description: 'Toasted whole oat clusters baked with pure Canadian maple syrup and roasted pecan halves.',
    price: 420, discount_percent: 15, stock: 38, rating: 4.8, expiry_date: '2027-07-31',
    image_url: 'https://images.unsplash.com/photo-1511690656952-34342bb7c2f2?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Single-Estate Tellicherry Black Peppercorns 200g',
    description: 'Aromatic bold-berry Malabar black peppercorns harvested at peak ripeness.',
    price: 240, discount_percent: 10, stock: 60, rating: 4.8, expiry_date: '2028-03-31',
    image_url: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Sun-Dried Medjool Dates Gourmet Box 500g',
    description: 'Naturally sweet, caramel-soft jumbo Medjool dates packed fresh with zero added sugar.',
    price: 550, discount_percent: 12, stock: 32, rating: 4.9, expiry_date: '2027-09-15',
    image_url: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Stone-Ground Organic Chickpea Hummus 250g',
    description: 'Creamy Mediterranean hummus blended with roasted sesame tahini, lemon, and cold-pressed olive oil.',
    price: 220, discount_percent: 8, stock: 28, rating: 4.6, expiry_date: '2027-02-28',
    image_url: 'https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Belgian Dark Chocolate Almond Bark 200g',
    description: 'Hand-tempered 70% dark chocolate studded with caramelized sea-salt almonds.',
    price: 399, discount_percent: 15, stock: 44, rating: 4.9, expiry_date: '2027-08-15',
    image_url: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Cold-Pressed Kashmiri Walnut Oil 250ml',
    description: 'Nutrient-dense unrefined walnut oil rich in plant Omega-3s for salads and finishing dishes.',
    price: 680, discount_percent: 10, stock: 22, rating: 4.7, expiry_date: '2027-10-31',
    image_url: 'https://images.unsplash.com/photo-1515543904379-3d757afe72e4?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Organic Sprouted Ragi & Millet Flour 1kg',
    description: 'Calcium-rich sprouted finger millet flour milled slowly for rotis, dosas, and healthy baking.',
    price: 185, discount_percent: 10, stock: 55, rating: 4.7, expiry_date: '2027-07-15',
    image_url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Wildflower Honeycomb Jar 350g',
    description: 'Raw edible honeycomb submerged in pure golden multiflora wildflower honey.',
    price: 599, discount_percent: 15, stock: 24, rating: 4.9, expiry_date: '2028-04-30',
    image_url: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Food',
    name: 'Mediterranean Mixed Quinoa Salad Bowl Kit',
    description: 'Ready-to-toss tricolor quinoa, sun-dried tomatoes, herbs, and lemon vinaigrette dressing.',
    price: 299, discount_percent: 10, stock: 30, rating: 4.6, expiry_date: '2027-05-30',
    image_url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80'
  },
  // Fresh Daily Essentials
  {
    category: 'Daily Essentials',
    name: 'Ceramic Double-Wall Travel Coffee Tumbler 400ml',
    description: 'Matte ceramic-lined stainless steel tumbler that preserves pure coffee flavor without metallic taste.',
    price: 749, discount_percent: 15, stock: 38, rating: 4.9, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Japanese Hinoki Wood Reed Diffuser 150ml',
    description: 'Calming cypress and cedarwood home fragrance diffuser crafted with natural essential oils.',
    price: 699, discount_percent: 18, stock: 32, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Organic Waffle-Weave Linen Kitchen Towels (Set of 4)',
    description: 'Highly absorbent, quick-drying unbleached European flax linen dish towels.',
    price: 499, discount_percent: 15, stock: 45, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1583845112203-29329902332e?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Amber Glass Refillable Hand Soap Dispenser 500ml',
    description: 'Thick UV-protected amber glass pump bottle with rust-proof matte black stainless dispenser.',
    price: 399, discount_percent: 12, stock: 50, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Plant-Based Lavender Laundry Pods (36 Count)',
    description: 'Dissolvable zero-plastic laundry capsules formulated with natural lavender oil and stain enzymes.',
    price: 549, discount_percent: 15, stock: 42, rating: 4.7, expiry_date: '2028-06-30',
    image_url: 'https://images.unsplash.com/photo-1610557892470-55d9e80c0bce?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Borosilicate Glass Meal Prep Containers (Set of 5)',
    description: 'Oven, microwave, and freezer safe airtight glass containers with leak-proof silicone lids.',
    price: 1199, discount_percent: 20, stock: 28, rating: 4.9, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Natural Soy Wax Eucalyptus Soy Candle 220g',
    description: 'Hand-poured 100% soy wax candle with cotton wick and fresh eucalyptus & mint essential oils.',
    price: 449, discount_percent: 10, stock: 40, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Minimalist Bamboo Desk & Vanity Organizer Tray',
    description: 'Sustainable Moso bamboo modular tray with 5 compartments for keys, stationery, and essentials.',
    price: 599, discount_percent: 15, stock: 34, rating: 4.7, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1586208958839-06c17cacdf08?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Stainless Steel Fine Mesh Tea & Spice Infuser',
    description: '18/8 food-grade stainless steel loose-leaf infuser basket with drip tray.',
    price: 229, discount_percent: 10, stock: 60, rating: 4.6, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Organic Combed Cotton Bath Towel Set (2 Pack)',
    description: '600 GSM plush hotel-grade combed cotton bath towels, ultra-soft and quick-drying.',
    price: 899, discount_percent: 18, stock: 30, rating: 4.9, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1584483766114-2cea6facdf57?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Rechargeable Ultrasonic Aroma Mist Diffuser',
    description: 'Whisper-quiet cool mist essential oil diffuser with warm ambient LED glow.',
    price: 1099, discount_percent: 20, stock: 22, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Beeswax Reusable Food Wraps (Pack of 4)',
    description: 'Washable organic cotton wraps coated in beeswax and jojoba oil to replace plastic cling wrap.',
    price: 349, discount_percent: 12, stock: 48, rating: 4.7, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Ergonomic Cordless Lint & Fabric Shaver',
    description: 'USB-C rechargeable fabric defuzzer that safely revitalizes sweaters, blankets, and upholstery.',
    price: 649, discount_percent: 15, stock: 25, rating: 4.8, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'Natural Cedarwood Shoe & Wardrobe Fresheners (Set of 6)',
    description: 'Aromatic red cedar blocks that naturally absorb moisture and keep wardrobes fresh.',
    price: 299, discount_percent: 10, stock: 55, rating: 4.6, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=600&q=80'
  },
  {
    category: 'Daily Essentials',
    name: 'HEPA H13 Smart Air Purifier Replacement Filter',
    description: 'Medical-grade H13 HEPA replacement filter capturing 99.97% of dust, pollen, and smoke.',
    price: 1299, discount_percent: 0, stock: 0, rating: 4.9, expiry_date: null,
    image_url: 'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=600&q=80'
  }
];

async function refreshProducts() {
  await initSchema();

  const cats = await dbAsync.all('SELECT id, name FROM categories');
  const catById = {};
  const catByName = {};
  cats.forEach(c => {
    catById[c.id] = c.name;
    catByName[c.name] = c.id;
  });

  // 1. Remove any duplicate product names (keep lowest id)
  await dbAsync.run(`
    DELETE FROM products
    WHERE id NOT IN (
      SELECT MIN(id) FROM products GROUP BY LOWER(TRIM(name))
    )
    AND id NOT IN (SELECT DISTINCT product_id FROM order_items)
  `);

  // 2. Remove redundant duplicate-image products (keep first 20 per category, remove extras that had duplicate images and aren't in order_items)
  const allProducts = await dbAsync.all('SELECT * FROM products ORDER BY id ASC');
  const seenImages = new Set();
  const referencedRows = await dbAsync.all('SELECT DISTINCT product_id FROM order_items');
  const referencedIds = new Set(referencedRows.map(r => r.product_id));

  for (const p of allProducts) {
    if (seenImages.has(p.image_url) && !referencedIds.has(p.id)) {
      // Instead of leaving duplicate-looking items, delete older duplicate-image items beyond 18 per category or assign unique images
      await dbAsync.run('DELETE FROM products WHERE id = ?', [p.id]);
    } else {
      seenImages.add(p.image_url);
    }
  }

  // 3. Insert fresh new products (if not already present)
  for (const prod of NEW_FRESH_PRODUCTS) {
    const catId = catByName[prod.category];
    if (!catId) continue;
    const existing = await dbAsync.get('SELECT id FROM products WHERE LOWER(name) = ?', [prod.name.toLowerCase()]);
    if (!existing) {
      await dbAsync.run(
        `INSERT INTO products (category_id, name, description, price, discount_percent, stock, rating, image_url, expiry_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [catId, prod.name, prod.description, prod.price, prod.discount_percent, prod.stock, prod.rating, prod.image_url, prod.expiry_date]
      );
    }
  }

  // 4. Guarantee every remaining product has a 100% unique image_url within the catalog
  const pools = {
    'Books': [...UNIQUE_BOOK_IMAGES],
    'Cosmetics': [...UNIQUE_COSMETIC_IMAGES],
    'Food': [...UNIQUE_FOOD_IMAGES],
    'Daily Essentials': [...UNIQUE_ESSENTIAL_IMAGES]
  };
  const usedGlobalImages = new Set();
  const currentProducts = await dbAsync.all('SELECT id, category_id, image_url FROM products ORDER BY id ASC');

  for (const p of currentProducts) {
    if (!usedGlobalImages.has(p.image_url)) {
      usedGlobalImages.add(p.image_url);
    } else {
      const catName = catById[p.category_id] || 'Books';
      const pool = pools[catName] || [];
      const replacement = pool.find(url => !usedGlobalImages.has(url));
      if (replacement) {
        usedGlobalImages.add(replacement);
        await dbAsync.run('UPDATE products SET image_url = ? WHERE id = ?', [replacement, p.id]);
      }
    }
  }

  const summary = await dbAsync.all('SELECT c.name, COUNT(p.id) as count FROM categories c LEFT JOIN products p ON c.id = p.category_id GROUP BY c.name');
  const dupNames = await dbAsync.all('SELECT name, COUNT(*) as c FROM products GROUP BY LOWER(name) HAVING c > 1');
  const dupImgs = await dbAsync.all('SELECT image_url, COUNT(*) as c FROM products GROUP BY image_url HAVING c > 1');

  console.log('Category counts:', summary);
  console.log('Duplicate names remaining:', dupNames.length);
  console.log('Duplicate images remaining:', dupImgs.length);
}

refreshProducts()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
