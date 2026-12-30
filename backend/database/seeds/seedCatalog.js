require('dotenv').config();
const { pool, getClient } = require('../../src/config/database');

// Exact 80-product Elora catalog from Grocery-Shopping-Website/store.js
const AISLES = {
  fruit: [
    'Fruits',
    'Elora Orchards',
    `Shimla Apple|1 kg|149|180
    Robusta Banana|6 pieces|45|55
    Nagpur Orange|1 kg|90|110
    Green Grapes|500 g|75|95
    Watermelon|1 piece|60|80
    Pineapple|1 piece|70|90
    Alphonso Mango|1 kg|320|380
    Strawberry|200 g|99|130
    Kiwi|3 pieces|105|125
    Lemon|250 g|30|36`,
  ],
  veg: [
    'Vegetables',
    'Elora Farms',
    `Tomato|1 kg|40|55
    Potato|1 kg|32|40
    Onion|1 kg|38|50
    Carrot|500 g|35|42
    Broccoli|500 g|69|85
    Palak|1 bunch|25|30
    Brinjal|500 g|28|35
    Capsicum|250 g|30|40
    Cucumber|500 g|25|32
    Green Chilli|100 g|12|15
    Sweet Corn|2 pieces|40|50
    Garlic|250 g|55|70`,
  ],
  dairy: [
    'Dairy & Eggs',
    'PureDairy',
    `Toned Milk|1 litre|58|62
    Farm Eggs|12 pieces|96|110
    Salted Butter|100 g|60|65
    Cheese Slices|200 g|135|150
    Fresh Curd|400 g|40|45
    Paneer|200 g|95|110`,
  ],
  bakery: [
    'Bakery',
    'Hearth & Crumb',
    `Brown Bread|400 g|50|55
    Butter Croissant|2 pieces|90|110
    Chocolate Cake|500 g|299|350
    Muffins|4 pieces|120|140
    Burger Buns|4 pieces|45|50
    Cookies|300 g|85|100`,
  ],
  snack: [
    'Snacks',
    'CrunchCo',
    `Potato Chips|150 g|50|60
    Roasted Peanuts|400 g|90|105
    Butter Popcorn|3 packs|75|90
    Dark Chocolate|100 g|110|130
    Instant Noodles|4 pack|56|60
    Salted Pretzels|200 g|99|120`,
  ],
  drink: [
    'Beverages',
    'SipFresh',
    `Orange Juice|1 litre|110|130
    Assam Tea|500 g|245|280
    Filter Coffee|200 g|190|220
    Cola|750 ml|40|45
    Coconut Water|1 piece|50|60
    Mineral Water|2 litre|30|35`,
  ],
  pantry: [
    'Pantry',
    'Elora Harvest',
    `Basmati Rice|1 kg|140|165
    Gobindobhog Rice|1 kg|135|150
    Toor Dal|1 kg|165|190
    Wheat Atta|5 kg|260|295
    Sugar|1 kg|48|55
    Pure Honey|250 g|130|160
    Pasta|500 g|85|100
    Tomato Ketchup|500 g|99|120`,
  ],
  spice: [
    'Spices & Oils',
    'Bengal Spice',
    `Mustard Oil|1 litre|175|199
    Sunflower Oil|1 litre|150|170
    Turmeric Powder|200 g|62|75
    Red Chilli Powder|200 g|85|99
    Iodised Salt|1 kg|24|28
    Panch Phoron|100 g|35|42`,
  ],
  frozen: [
    'Frozen',
    'FrostyBite',
    `Green Peas|500 g|90|110
    French Fries|420 g|110|135
    Vanilla Ice Cream|700 ml|180|220
    Veg Momos|24 pieces|160|190
    Frozen Pizza|300 g|199|240`,
  ],
  home: [
    'Household',
    'SparkleHome',
    `Liquid Detergent|1 litre|199|240
    Dishwash Bar|3 pack|45|54
    Toilet Cleaner|500 ml|89|99
    Kitchen Rolls|2 pack|99|120
    Garbage Bags|30 pieces|75|90
    Floor Broom|1 piece|130|150`,
  ],
  care: [
    'Personal Care',
    'BotaniCare',
    `Bathing Soap|4 pack|140|165
    Toothpaste|200 g|95|110
    Shampoo|340 ml|220|260
    Face Cream|100 g|160|190
    Razor|2 pieces|90|105`,
  ],
  baby: [
    'Baby Care',
    'LittleBloom',
    `Baby Diapers|40 pieces|499|599
    Baby Wipes|72 pieces|99|130
    Baby Lotion|200 ml|180|210
    Baby Cereal|300 g|240|270`,
  ],
};

// Subcategories mapped to parent aisle slug and product slugs
const SUBCATEGORIES = [
  { slug: 'exotics', name: 'Exotics', parent: 'fruit', products: ['fruit-kiwi', 'fruit-strawberry', 'fruit-alphonso-mango'] },
  { slug: 'veg-exotics', name: 'Exotic Vegetables', parent: 'veg', products: ['veg-broccoli', 'veg-capsicum', 'veg-sweet-corn'] },
  { slug: 'herbs-seasoning', name: 'Coriander & Others', parent: 'veg', products: ['veg-palak', 'veg-green-chilli', 'veg-garlic'] },
  { slug: 'milk-curd', name: 'Milk & Curd', parent: 'dairy', products: ['dairy-toned-milk', 'dairy-fresh-curd'] },
  { slug: 'butter-cheese', name: 'Butter & Cheese', parent: 'dairy', products: ['dairy-salted-butter', 'dairy-cheese-slices'] },
  { slug: 'eggs-paneer', name: 'Eggs & Paneer', parent: 'dairy', products: ['dairy-farm-eggs', 'dairy-paneer'] },
  { slug: 'breads', name: 'Breads & Buns', parent: 'bakery', products: ['bakery-brown-bread', 'bakery-burger-buns'] },
  { slug: 'pastries', name: 'Croissants & Muffins', parent: 'bakery', products: ['bakery-butter-croissant', 'bakery-muffins'] },
  { slug: 'cakes', name: 'Cakes & Cookies', parent: 'bakery', products: ['bakery-chocolate-cake', 'bakery-cookies'] },
  { slug: 'chips', name: 'Chips & Pretzels', parent: 'snack', products: ['snack-potato-chips', 'snack-salted-pretzels', 'snack-butter-popcorn'] },
  { slug: 'nuts-choco', name: 'Nuts & Chocolate', parent: 'snack', products: ['snack-roasted-peanuts', 'snack-dark-chocolate'] },
  { slug: 'noodles', name: 'Instant Noodles', parent: 'snack', products: ['snack-instant-noodles'] },
  { slug: 'juices', name: 'Juices & Water', parent: 'drink', products: ['drink-orange-juice', 'drink-coconut-water', 'drink-mineral-water'] },
  { slug: 'tea-coffee', name: 'Tea & Coffee', parent: 'drink', products: ['drink-assam-tea', 'drink-filter-coffee'] },
  { slug: 'soft-drinks', name: 'Soft Drinks', parent: 'drink', products: ['drink-cola'] },
  { slug: 'rice-dal', name: 'Rice & Dal', parent: 'pantry', products: ['pantry-basmati-rice', 'pantry-gobindobhog-rice', 'pantry-toor-dal'] },
  { slug: 'atta-sweet', name: 'Atta, Sugar & Honey', parent: 'pantry', products: ['pantry-wheat-atta', 'pantry-sugar', 'pantry-pure-honey'] },
  { slug: 'sauces', name: 'Pasta & Condiments', parent: 'pantry', products: ['pantry-pasta', 'pantry-tomato-ketchup'] },
  { slug: 'oils', name: 'Cooking Oils', parent: 'spice', products: ['spice-mustard-oil', 'spice-sunflower-oil'] },
  { slug: 'masalas', name: 'Spices & Salt', parent: 'spice', products: ['spice-turmeric-powder', 'spice-red-chilli-powder', 'spice-iodised-salt', 'spice-panch-phoron'] },
  { slug: 'frozen-snacks', name: 'Fries, Momos & Pizza', parent: 'frozen', products: ['frozen-french-fries', 'frozen-veg-momos', 'frozen-frozen-pizza'] },
  { slug: 'peas-ice', name: 'Veggies & Ice Cream', parent: 'frozen', products: ['frozen-green-peas', 'frozen-vanilla-ice-cream'] },
  { slug: 'laundry-dish', name: 'Laundry & Dishwash', parent: 'home', products: ['home-liquid-detergent', 'home-dishwash-bar'] },
  { slug: 'cleaners', name: 'Cleaners & Utility', parent: 'home', products: ['home-toilet-cleaner', 'home-kitchen-rolls', 'home-garbage-bags', 'home-floor-broom'] },
  { slug: 'bath-skin', name: 'Bath & Skincare', parent: 'care', products: ['care-bathing-soap', 'care-face-cream'] },
  { slug: 'hair-oral', name: 'Hair, Oral & Grooming', parent: 'care', products: ['care-shampoo', 'care-toothpaste', 'care-razor'] },
  { slug: 'diapers', name: 'Diapers & Wipes', parent: 'baby', products: ['baby-baby-diapers', 'baby-baby-wipes'] },
  { slug: 'bath-food', name: 'Lotion & Cereal', parent: 'baby', products: ['baby-baby-lotion', 'baby-baby-cereal'] },
];

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function seedCatalog() {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    const categoryIdsBySlug = new Map();

    // 1. Seed parent categories
    for (const [slug, [name]] of Object.entries(AISLES)) {
      const res = await client.query(
        `INSERT INTO categories (name, slug, parent_category_id)
         VALUES ($1, $2, NULL)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [name, slug]
      );
      categoryIdsBySlug.set(slug, res.rows[0].id);
    }

    // 2. Seed subcategories and map product slugs -> subcategory slug
    const productSubcategoryMap = new Map();
    for (const sub of SUBCATEGORIES) {
      const parentId = categoryIdsBySlug.get(sub.parent);
      const res = await client.query(
        `INSERT INTO categories (name, slug, parent_category_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO UPDATE
           SET name = EXCLUDED.name,
               parent_category_id = EXCLUDED.parent_category_id
         RETURNING id`,
        [sub.name, sub.slug, parentId]
      );
      categoryIdsBySlug.set(sub.slug, res.rows[0].id);
      for (const productSlug of sub.products) {
        productSubcategoryMap.set(productSlug, sub.slug);
      }
    }

    // 3. Seed all 80 products
    let productCount = 0;
    for (const [catSlug, [catLabel, defaultBrand, rawList]] of Object.entries(AISLES)) {
      const lines = rawList.trim().split('\n');
      for (const line of lines) {
        const [name, weight, priceStr, mrpStr] = line.trim().split('|');
        const slug = `${catSlug}-${slugify(name)}`;
        const targetCatSlug = productSubcategoryMap.get(slug) || catSlug;
        const categoryId = categoryIdsBySlug.get(targetCatSlug);
        const price = Number(priceStr);
        const mrp = Number(mrpStr);
        const imageUrl = `images/products/${slug}.jpg`;
        const description = `Fresh ${name} (${weight}) from ${defaultBrand} in ${catLabel}.`;

        await client.query(
          `INSERT INTO products (
             name, slug, description, brand, category_id,
             price, mrp, weight, image_url, stock_quantity, is_available
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 50, TRUE)
           ON CONFLICT (slug) DO UPDATE
             SET name = EXCLUDED.name,
                 description = EXCLUDED.description,
                 brand = EXCLUDED.brand,
                 category_id = EXCLUDED.category_id,
                 price = EXCLUDED.price,
                 mrp = EXCLUDED.mrp,
                 weight = EXCLUDED.weight,
                 image_url = EXCLUDED.image_url,
                 updated_at = NOW()`,
          [name, slug, description, defaultBrand, categoryId, price, mrp, weight, imageUrl]
        );
        productCount += 1;
      }
    }

    await client.query('COMMIT');
    console.log(
      `Seeded ${categoryIdsBySlug.size} categories/subcategories and ${productCount} products.`
    );
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seedCatalog().catch((err) => {
  console.error('Catalog seeding failed:', err);
  process.exit(1);
});
