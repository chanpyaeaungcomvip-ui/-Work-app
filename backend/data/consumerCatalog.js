/** Deterministic ~1000 consumer-goods catalog. Prices $8.00 – $30,000.00 */

const MIN_PRICE = 8;
const MAX_PRICE = 30000;

const BRANDS = [
  'Nova',
  'Apex',
  'Lumen',
  'Harbor',
  'Kite',
  'Orbit',
  'Nimbus',
  'Solace',
  'Vertex',
  'Maple',
];

const CATEGORIES = [
  {
    key: 'electronics',
    label: 'Electronics',
    items: [
      'Wireless Earbuds',
      'Bluetooth Speaker',
      'Smart Watch',
      'Power Bank 20000mAh',
      'USB-C Hub',
      'LED Desk Monitor Light',
      'Noise Cancelling Headphones',
      'Action Camera',
      'Tablet Stand',
      'Wireless Charger Pad',
    ],
    photos: [
      'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'home',
    label: 'Home',
    items: [
      'Ceramic Dinner Set',
      'Nonstick Fry Pan',
      'Electric Kettle',
      'Air Fryer Compact',
      'Cotton Duvet Cover',
      'Memory Foam Pillow',
      'Aroma Diffuser',
      'Robot Vacuum Mini',
      'Stainless Water Bottle',
      'Bamboo Cutting Board',
    ],
    photos: [
      'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1570222094114-d054a817e56b?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1616046229478-9901c5536a45?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'fashion',
    label: 'Fashion',
    items: [
      'Cotton Crew T-Shirt',
      'Slim Fit Jeans',
      'Leather Belt',
      'Canvas Sneakers',
      'Wool Beanie',
      'Crossbody Bag',
      'Aviator Sunglasses',
      'Rain Jacket Packable',
      'Ankle Boots',
      'Silk Scarf',
    ],
    photos: [
      'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1521369909029-2afed882baee?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'beauty',
    label: 'Beauty',
    items: [
      'Vitamin C Serum',
      'Hair Dryer Ionic',
      'Makeup Brush Set',
      'Electric Toothbrush',
      'Face Moisturizer',
      'Perfume Eau de Parfum',
      'Nail Care Kit',
      'Body Lotion Set',
      'Shampoo + Conditioner',
      'LED Makeup Mirror',
    ],
    photos: [
      'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'sports',
    label: 'Sports',
    items: [
      'Yoga Mat Extra Thick',
      'Adjustable Dumbbells',
      'Jump Rope Speed',
      'Cycling Helmet',
      'Running Shoes Air',
      'Resistance Band Set',
      'Sports Water Bottle',
      'Camping Tent 2P',
      'Hiking Backpack 40L',
      'Soccer Ball Pro',
    ],
    photos: [
      'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1576678927484-cc907957088c?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'kitchen',
    label: 'Kitchen',
    items: [
      'Espresso Machine',
      'Stand Mixer',
      'Chef Knife 8 inch',
      'Blender Smoothie',
      'Rice Cooker 5L',
      'Coffee Grinder',
      'Silicone Bakeware Set',
      'Insulated Lunch Box',
      'Wine Glass Set',
      'Cast Iron Dutch Oven',
    ],
    photos: [
      'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1590794056226-79ef3a8147e1?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'kids',
    label: 'Kids',
    items: [
      'Building Blocks 200pcs',
      'Plush Bear',
      'Kids Headphones',
      'Coloring Set Deluxe',
      'Ride-on Scooter',
      'Story Book Bundle',
      'Puzzle 1000pc',
      'Remote Control Car',
      'Baby Monitor',
      'Kids Backpack',
    ],
    photos: [
      'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1602734846297-9299fc2d4703?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1545558014-8692077e9b5c?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1535572290543-960a8046f5af?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1594787318286-3d835c1d207f?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'office',
    label: 'Office',
    items: [
      'Ergonomic Office Chair',
      'Mechanical Keyboard',
      'Wireless Mouse',
      'LED Desk Lamp',
      'Monitor 27 inch',
      'Laptop Stand Aluminum',
      'Document Scanner',
      'Whiteboard Magnetic',
      'Desk Organizer Set',
      'Noise Machine',
    ],
    photos: [
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'auto',
    label: 'Auto',
    items: [
      'Car Phone Mount',
      'Dash Cam 1080p',
      'Tire Inflator Portable',
      'Car Vacuum Cordless',
      'Jump Starter Pack',
      'Seat Cover Set',
      'LED Headlight Kit',
      'Trunk Organizer',
      'Wireless CarPlay Adapter',
      'Car Air Freshener Set',
    ],
    photos: [
      'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1550355291-bbee04a92027?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1489824904134-891ab64532f1?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1502877338535-766e1452684a?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?w=600&h=600&fit=crop',
    ],
  },
  {
    key: 'luxury',
    label: 'Luxury',
    items: [
      'Mechanical Watch Classic',
      'Diamond Stud Earrings',
      'Leather Weekender Bag',
      'Cashmere Coat',
      'Gold Chain Necklace',
      'Designer Handbag',
      'Fountain Pen 18K',
      'Home Espresso Pro',
      'Hi-Fi Turntable',
      'Smart Home Hub Elite',
    ],
    photos: [
      'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&h=600&fit=crop',
      'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&h=600&fit=crop',
    ],
  },
];

function uniquePhotos(cat) {
  const seen = new Set();
  const photos = [];
  for (const url of cat.photos) {
    if (seen.has(url)) continue;
    seen.add(url);
    photos.push(url);
  }
  return photos;
}

function photoForName(categoryLabel, name) {
  const cat = CATEGORIES.find((item) => item.label === categoryLabel || item.key === categoryLabel);
  if (!cat) return null;
  const photos = uniquePhotos(cat);
  if (!photos.length) return null;
  const text = String(name || '');
  const items = [...cat.items].sort((a, b) => b.length - a.length);
  const index = items.findIndex((item) => text.includes(item));
  if (index >= 0) return photos[index % photos.length];
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash + text.charCodeAt(i)) % photos.length;
  return photos[hash];
}

function priceForIndex(i, n) {
  if (n <= 1) return MIN_PRICE;
  if (i <= 0) return MIN_PRICE;
  if (i >= n - 1) return MAX_PRICE;
  const t = i / (n - 1);
  const raw = MIN_PRICE * Math.pow(MAX_PRICE / MIN_PRICE, t);
  const endings = [0, 0.49, 0.9, 0.99];
  const rounded = Math.round(raw);
  const price = rounded + endings[i % endings.length];
  return Math.min(MAX_PRICE, Math.max(MIN_PRICE, Math.round(price * 100) / 100));
}

function generateCatalog(count = 1000) {
  const products = [];
  let i = 0;
  while (products.length < count) {
    const cat = CATEGORIES[i % CATEGORIES.length];
    const itemIdx = Math.floor(i / CATEGORIES.length) % cat.items.length;
    const item = cat.items[itemIdx];
    const brand = BRANDS[Math.floor(i / (CATEGORIES.length * cat.items.length)) % BRANDS.length];
    const photo = photoForName(cat.label, item);
    const sku = `TS${String(i + 1).padStart(4, '0')}`;
    const name = `${brand} ${item}`;
    products.push({
      sku,
      name,
      category: cat.label,
      image_url: photo,
      price: priceForIndex(i, count),
      sort_order: i + 1,
    });
    i += 1;
    if (i > count * 3) break;
  }
  return products.slice(0, count);
}

function generateUniqueFill(count, startAt = 0) {
  const products = [];
  for (let i = 0; i < count; i += 1) {
    const n = startAt + i;
    const cat = CATEGORIES[n % CATEGORIES.length];
    const itemIdx = Math.floor(n / CATEGORIES.length) % cat.items.length;
    const item = cat.items[itemIdx];
    const brand = BRANDS[n % BRANDS.length];
    const sku = `UN${String(n + 1).padStart(4, '0')}`;
    const model = `M${String(10000 + n)}`;
    products.push({
      sku,
      name: `${brand} ${item} ${model}`,
      category: cat.label,
      image_url: photoForName(cat.label, item),
      price: priceForIndex(Math.min(n, 999), 1000),
      sort_order: n + 1,
    });
  }
  return products;
}

module.exports = {
  MIN_PRICE,
  MAX_PRICE,
  CATEGORIES,
  generateCatalog,
  generateUniqueFill,
  photoForName,
  priceForIndex,
};
