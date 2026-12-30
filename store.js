// ============================================================================
// ELORA SHARED STOREFRONT — Data, StorageService, Cart, Wishlist & Modals
// Shared across index.html (homepage) and category.html (reusable category page).
// ============================================================================

const FREE_DELIVERY_MIN = 499;
const DELIVERY_FEE = 25;

const COUPONS = {
  ELORA10: { label: "10% off (up to ₹100)", type: "percent", value: 10, max: 100, minOrder: 0 },
  FRESH50: { label: "₹50 off on ₹299+", type: "flat", value: 50, max: 50, minOrder: 299 }
};

// Existing 80-product catalog preserved with realistic brand metadata & stable IDs
const AISLES = {
  fruit: ["Fruits", "Elora Orchards", `
    Shimla Apple|1 kg|149|180
    Robusta Banana|6 pieces|45|55
    Nagpur Orange|1 kg|90|110
    Green Grapes|500 g|75|95
    Watermelon|1 piece|60|80
    Pineapple|1 piece|70|90
    Alphonso Mango|1 kg|320|380
    Strawberry|200 g|99|130
    Kiwi|3 pieces|105|125
    Lemon|250 g|30|36`],
  veg: ["Vegetables", "Elora Farms", `
    Tomato|1 kg|40|55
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
    Garlic|250 g|55|70`],
  dairy: ["Dairy & Eggs", "PureDairy", `
    Toned Milk|1 litre|58|62
    Farm Eggs|12 pieces|96|110
    Salted Butter|100 g|60|65
    Cheese Slices|200 g|135|150
    Fresh Curd|400 g|40|45
    Paneer|200 g|95|110`],
  bakery: ["Bakery", "Hearth & Crumb", `
    Brown Bread|400 g|50|55
    Butter Croissant|2 pieces|90|110
    Chocolate Cake|500 g|299|350
    Muffins|4 pieces|120|140
    Burger Buns|4 pieces|45|50
    Cookies|300 g|85|100`],
  snack: ["Snacks", "CrunchCo", `
    Potato Chips|150 g|50|60
    Roasted Peanuts|400 g|90|105
    Butter Popcorn|3 packs|75|90
    Dark Chocolate|100 g|110|130
    Instant Noodles|4 pack|56|60
    Salted Pretzels|200 g|99|120`],
  drink: ["Beverages", "SipFresh", `
    Orange Juice|1 litre|110|130
    Assam Tea|500 g|245|280
    Filter Coffee|200 g|190|220
    Cola|750 ml|40|45
    Coconut Water|1 piece|50|60
    Mineral Water|2 litre|30|35`],
  pantry: ["Pantry", "Elora Harvest", `
    Basmati Rice|1 kg|140|165
    Gobindobhog Rice|1 kg|135|150
    Toor Dal|1 kg|165|190
    Wheat Atta|5 kg|260|295
    Sugar|1 kg|48|55
    Pure Honey|250 g|130|160
    Pasta|500 g|85|100
    Tomato Ketchup|500 g|99|120`],
  spice: ["Spices & Oils", "Bengal Spice", `
    Mustard Oil|1 litre|175|199
    Sunflower Oil|1 litre|150|170
    Turmeric Powder|200 g|62|75
    Red Chilli Powder|200 g|85|99
    Iodised Salt|1 kg|24|28
    Panch Phoron|100 g|35|42`],
  frozen: ["Frozen", "FrostyBite", `
    Green Peas|500 g|90|110
    French Fries|420 g|110|135
    Vanilla Ice Cream|700 ml|180|220
    Veg Momos|24 pieces|160|190
    Frozen Pizza|300 g|199|240`],
  home: ["Household", "SparkleHome", `
    Liquid Detergent|1 litre|199|240
    Dishwash Bar|3 pack|45|54
    Toilet Cleaner|500 ml|89|99
    Kitchen Rolls|2 pack|99|120
    Garbage Bags|30 pieces|75|90
    Floor Broom|1 piece|130|150`],
  care: ["Personal Care", "BotaniCare", `
    Bathing Soap|4 pack|140|165
    Toothpaste|200 g|95|110
    Shampoo|340 ml|220|260
    Face Cream|100 g|160|190
    Razor|2 pieces|90|105`],
  baby: ["Baby Care", "LittleBloom", `
    Baby Diapers|40 pieces|499|599
    Baby Wipes|72 pieces|99|130
    Baby Lotion|200 ml|180|210
    Baby Cereal|300 g|240|270`]
};

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const products = [];
const productsById = Object.create(null);

for (const cat in AISLES) {
  const [catLabel, defaultBrand, rawList] = AISLES[cat];
  rawList.trim().split("\n").forEach(line => {
    const [name, size, price, old] = line.trim().split("|");
    const id = `${cat}-${slugify(name)}`;
    const product = {
      id,
      name,
      brand: defaultBrand,
      size,
      price: Number(price),
      old: Number(old),
      cat,
      catLabel,
      eta: "12 MINS",
      img: `images/products/${id}.jpg`
    };
    products.push(product);
    productsById[id] = product;
  });
}

// Category metadata, subcategory definitions, and SEO/category descriptions
const CATEGORY_CONFIG = {
  produce: {
    title: "Vegetables & Fruits",
    cats: ["veg", "fruit"],
    descTitle: "Buy Fresh Fruits and Vegetables Online",
    descText: "Fresh fruits and vegetables are essential daily grocery items used for cooking, salads, snacks, juices, and healthy meals. From onions, tomatoes, potatoes, and leafy greens to orchard-fresh apples, bananas, mangoes, and exotics, Elora handpicks farm-fresh produce daily and delivers it to your doorstep in 12 minutes.",
    subs: [
      { key: "all", label: "All", img: "images/products/veg-tomato.jpg", filter: p => p.cat === "veg" || p.cat === "fruit" },
      { key: "fresh-veg", label: "Fresh Vegetables", img: "images/products/veg-broccoli.jpg", filter: p => p.cat === "veg" },
      { key: "fresh-fruits", label: "Fresh Fruits", img: "images/products/fruit-shimla-apple.jpg", filter: p => p.cat === "fruit" },
      { key: "exotics", label: "Exotics", img: "images/products/fruit-kiwi.jpg", filter: p => ["veg-broccoli", "fruit-kiwi", "fruit-strawberry", "fruit-alphonso-mango", "veg-capsicum", "veg-sweet-corn"].includes(p.id) },
      { key: "coriander", label: "Coriander & Others", img: "images/products/veg-palak.jpg", filter: p => ["veg-palak", "veg-green-chilli", "veg-garlic", "fruit-lemon"].includes(p.id) },
      { key: "cut-sprouts", label: "Freshly Cut & Sprouts", img: "images/products/veg-sweet-corn.jpg", filter: p => ["veg-sweet-corn", "fruit-watermelon", "fruit-pineapple", "veg-carrot", "veg-cucumber"].includes(p.id) },
      { key: "organics", label: "Trusted Organics", img: "images/products/veg-carrot.jpg", filter: p => ["fruit-shimla-apple", "veg-tomato", "veg-palak", "veg-broccoli", "veg-carrot", "fruit-robusta-banana"].includes(p.id) }
    ]
  },
  dairy: {
    title: "Dairy & Eggs",
    cats: ["dairy"],
    descTitle: "Buy Fresh Milk, Curd, Paneer & Farm Eggs Online",
    descText: "Start every morning right with chilled toned milk, creamy fresh curd, soft paneer, salted butter, cheese slices, and farm-fresh eggs. Stored at optimal cold-chain temperatures and delivered in minutes.",
    subs: [
      { key: "all", label: "All", img: "images/products/dairy-toned-milk.jpg", filter: p => p.cat === "dairy" },
      { key: "milk-curd", label: "Milk & Curd", img: "images/products/dairy-fresh-curd.jpg", filter: p => ["dairy-toned-milk", "dairy-fresh-curd"].includes(p.id) },
      { key: "butter-cheese", label: "Butter & Cheese", img: "images/products/dairy-salted-butter.jpg", filter: p => ["dairy-salted-butter", "dairy-cheese-slices"].includes(p.id) },
      { key: "eggs-paneer", label: "Eggs & Paneer", img: "images/products/dairy-farm-eggs.jpg", filter: p => ["dairy-farm-eggs", "dairy-paneer"].includes(p.id) }
    ]
  },
  bakery: {
    title: "Bakery",
    cats: ["bakery"],
    descTitle: "Buy Fresh Breads, Croissants & Baked Treats Online",
    descText: "From soft whole-wheat brown bread and burger buns to flaky butter croissants, muffins, cookies, and celebration cakes, enjoy oven-fresh bakery staples delivered warm and intact.",
    subs: [
      { key: "all", label: "All", img: "images/products/bakery-butter-croissant.jpg", filter: p => p.cat === "bakery" },
      { key: "breads", label: "Breads & Buns", img: "images/products/bakery-brown-bread.jpg", filter: p => ["bakery-brown-bread", "bakery-burger-buns"].includes(p.id) },
      { key: "pastries", label: "Croissants & Muffins", img: "images/products/bakery-muffins.jpg", filter: p => ["bakery-butter-croissant", "bakery-muffins"].includes(p.id) },
      { key: "cakes", label: "Cakes & Cookies", img: "images/products/bakery-chocolate-cake.jpg", filter: p => ["bakery-chocolate-cake", "bakery-cookies"].includes(p.id) }
    ]
  },
  snack: {
    title: "Snacks & Munchies",
    cats: ["snack"],
    descTitle: "Buy Chips, Nuts, Chocolates & Instant Snacks Online",
    descText: "Stock up on crispy potato chips, roasted peanuts, butter popcorn, dark chocolate, salted pretzels, and quick instant noodles for movie nights, tea-time cravings, and busy afternoons.",
    subs: [
      { key: "all", label: "All", img: "images/products/snack-potato-chips.jpg", filter: p => p.cat === "snack" },
      { key: "chips", label: "Chips & Pretzels", img: "images/products/snack-salted-pretzels.jpg", filter: p => ["snack-potato-chips", "snack-salted-pretzels", "snack-butter-popcorn"].includes(p.id) },
      { key: "nuts-choco", label: "Nuts & Chocolate", img: "images/products/snack-dark-chocolate.jpg", filter: p => ["snack-roasted-peanuts", "snack-dark-chocolate"].includes(p.id) },
      { key: "noodles", label: "Instant Noodles", img: "images/products/snack-instant-noodles.jpg", filter: p => p.id === "snack-instant-noodles" }
    ]
  },
  drink: {
    title: "Beverages",
    cats: ["drink"],
    descTitle: "Buy Juices, Tea, Coffee & Refreshing Drinks Online",
    descText: "Stay refreshed with 100% orange juice, natural coconut water, chilled cola, mineral water, and aromatic Assam tea and filter coffee blends for every mood of the day.",
    subs: [
      { key: "all", label: "All", img: "images/products/drink-orange-juice.jpg", filter: p => p.cat === "drink" },
      { key: "juices", label: "Juices & Water", img: "images/products/drink-coconut-water.jpg", filter: p => ["drink-orange-juice", "drink-coconut-water", "drink-mineral-water"].includes(p.id) },
      { key: "tea-coffee", label: "Tea & Coffee", img: "images/products/drink-assam-tea.jpg", filter: p => ["drink-assam-tea", "drink-filter-coffee"].includes(p.id) },
      { key: "soft-drinks", label: "Soft Drinks", img: "images/products/drink-cola.jpg", filter: p => p.id === "drink-cola" }
    ]
  },
  pantry: {
    title: "Pantry & Staples",
    cats: ["pantry"],
    descTitle: "Buy Rice, Dal, Atta & Everyday Pantry Staples Online",
    descText: "Fill your kitchen shelves with aromatic Basmati and Gobindobhog rice, protein-rich Toor dal, whole wheat atta, pure honey, pasta, sugar, and tomato ketchup.",
    subs: [
      { key: "all", label: "All", img: "images/products/pantry-basmati-rice.jpg", filter: p => p.cat === "pantry" },
      { key: "rice-dal", label: "Rice & Dal", img: "images/products/pantry-toor-dal.jpg", filter: p => ["pantry-basmati-rice", "pantry-gobindobhog-rice", "pantry-toor-dal"].includes(p.id) },
      { key: "atta-sweet", label: "Atta, Sugar & Honey", img: "images/products/pantry-wheat-atta.jpg", filter: p => ["pantry-wheat-atta", "pantry-sugar", "pantry-pure-honey"].includes(p.id) },
      { key: "sauces", label: "Pasta & Condiments", img: "images/products/pantry-pasta.jpg", filter: p => ["pantry-pasta", "pantry-tomato-ketchup"].includes(p.id) }
    ]
  },
  spice: {
    title: "Spices & Oils",
    cats: ["spice"],
    descTitle: "Buy Cooking Oils, Whole Spices & Masalas Online",
    descText: "Elevate everyday home cooking with cold-pressed mustard oil, light sunflower oil, vibrant turmeric powder, red chilli powder, iodised salt, and authentic Bengali panch phoron.",
    subs: [
      { key: "all", label: "All", img: "images/products/spice-turmeric-powder.jpg", filter: p => p.cat === "spice" },
      { key: "oils", label: "Cooking Oils", img: "images/products/spice-mustard-oil.jpg", filter: p => ["spice-mustard-oil", "spice-sunflower-oil"].includes(p.id) },
      { key: "masalas", label: "Spices & Salt", img: "images/products/spice-red-chilli-powder.jpg", filter: p => ["spice-turmeric-powder", "spice-red-chilli-powder", "spice-iodised-salt", "spice-panch-phoron"].includes(p.id) }
    ]
  },
  frozen: {
    title: "Frozen Foods",
    cats: ["frozen"],
    descTitle: "Buy Frozen Peas, Fries, Momos & Ice Cream Online",
    descText: "Keep quick meals and desserts ready anytime with sweet green peas, crispy french fries, steamed veg momos, frozen pizza, and creamy vanilla ice cream.",
    subs: [
      { key: "all", label: "All", img: "images/products/frozen-vanilla-ice-cream.jpg", filter: p => p.cat === "frozen" },
      { key: "snacks", label: "Fries, Momos & Pizza", img: "images/products/frozen-veg-momos.jpg", filter: p => ["frozen-french-fries", "frozen-veg-momos", "frozen-frozen-pizza"].includes(p.id) },
      { key: "peas-ice", label: "Veggies & Ice Cream", img: "images/products/frozen-green-peas.jpg", filter: p => ["frozen-green-peas", "frozen-vanilla-ice-cream"].includes(p.id) }
    ]
  },
  home: {
    title: "Household",
    cats: ["home"],
    descTitle: "Buy Laundry, Cleaning & Household Essentials Online",
    descText: "Maintain a spotless, fresh home with liquid detergents, dishwash bars, toilet cleaners, absorbent kitchen rolls, heavy-duty garbage bags, and durable floor brooms.",
    subs: [
      { key: "all", label: "All", img: "images/products/home-liquid-detergent.jpg", filter: p => p.cat === "home" },
      { key: "laundry-dish", label: "Laundry & Dishwash", img: "images/products/home-dishwash-bar.jpg", filter: p => ["home-liquid-detergent", "home-dishwash-bar"].includes(p.id) },
      { key: "cleaners", label: "Cleaners & Utility", img: "images/products/home-kitchen-rolls.jpg", filter: p => ["home-toilet-cleaner", "home-kitchen-rolls", "home-garbage-bags", "home-floor-broom"].includes(p.id) }
    ]
  },
  care: {
    title: "Personal Care",
    cats: ["care"],
    descTitle: "Buy Bath, Hair, Skin & Grooming Essentials Online",
    descText: "Gentle daily care for the whole family—nourishing bathing soaps, herbal shampoo, moisturising face cream, refreshing toothpaste, and precision razors.",
    subs: [
      { key: "all", label: "All", img: "images/products/care-shampoo.jpg", filter: p => p.cat === "care" },
      { key: "bath-skin", label: "Bath & Skincare", img: "images/products/care-face-cream.jpg", filter: p => ["care-bathing-soap", "care-face-cream"].includes(p.id) },
      { key: "hair-oral", label: "Hair, Oral & Grooming", img: "images/products/care-toothpaste.jpg", filter: p => ["care-shampoo", "care-toothpaste", "care-razor"].includes(p.id) }
    ]
  },
  baby: {
    title: "Baby Care",
    cats: ["baby"],
    descTitle: "Buy Baby Diapers, Wipes, Lotion & Nutrition Online",
    descText: "Trusted, gentle essentials for your little one including ultra-soft diapers, alcohol-free baby wipes, soothing baby lotion, and wholesome baby cereal.",
    subs: [
      { key: "all", label: "All", img: "images/products/baby-baby-lotion.jpg", filter: p => p.cat === "baby" },
      { key: "diapers", label: "Diapers & Wipes", img: "images/products/baby-baby-diapers.jpg", filter: p => ["baby-baby-diapers", "baby-baby-wipes"].includes(p.id) },
      { key: "bath-food", label: "Lotion & Cereal", img: "images/products/baby-baby-cereal.jpg", filter: p => ["baby-baby-lotion", "baby-baby-cereal"].includes(p.id) }
    ]
  }
};

// Storage adapter (Phase 2: replace with REST API calls)
const StorageService = {
  readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }
};

const $ = id => document.getElementById(id);
const off = p => Math.max(0, Math.round((1 - p.price / p.old) * 100));

// Shared Application State
let activeProductId = null;

const rawBasket = StorageService.readJSON("elora-basket-v2", {});
let basket = {};
if (rawBasket && typeof rawBasket === "object") {
  for (const [id, qty] of Object.entries(rawBasket)) {
    const n = Number(qty);
    if (productsById[id] && Number.isInteger(n) && n > 0) {
      basket[id] = n;
    }
  }
}

const rawWishlist = StorageService.readJSON("elora-wishlist-v2", []);
const liked = new Set(Array.isArray(rawWishlist) ? rawWishlist.filter(id => Boolean(productsById[id])) : []);

let activeCoupon = StorageService.readJSON("elora-coupon-v2", null);
if (activeCoupon && !COUPONS[activeCoupon]) activeCoupon = null;

let savedLocation = StorageService.readJSON("elora-location-v2", "Kolkata, 700001");

// Toast helper
let toastTimer;
function toast(msg) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

// Bill calculation
function calculateBill() {
  let subtotal = 0;
  let mrpTotal = 0;
  let count = 0;

  for (const [id, qty] of Object.entries(basket)) {
    const p = productsById[id];
    if (!p) continue;
    subtotal += p.price * qty;
    mrpTotal += p.old * qty;
    count += qty;
  }

  let discount = 0;
  if (activeCoupon && COUPONS[activeCoupon] && subtotal > 0) {
    const c = COUPONS[activeCoupon];
    if (subtotal >= c.minOrder) {
      discount = c.type === "percent"
        ? Math.min(c.max, Math.round((subtotal * c.value) / 100))
        : c.value;
    }
  }

  const afterDiscount = Math.max(0, subtotal - discount);
  const delivery = subtotal === 0 ? 0 : (subtotal >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE);
  const grandTotal = afterDiscount + delivery;
  const totalSavings = Math.max(0, (mrpTotal - subtotal) + discount);

  return { subtotal, mrpTotal, count, discount, delivery, grandTotal, totalSavings };
}

function renderCardAction(id) {
  const qty = basket[id] || 0;
  if (qty > 0) {
    return `
      <div class="card-stepper" data-stop-detail>
        <button type="button" data-id="${id}" data-step="-1" aria-label="Decrease quantity">−</button>
        <span>${qty}</span>
        <button type="button" data-id="${id}" data-step="1" aria-label="Increase quantity">+</button>
      </div>`;
  }
  return `<button type="button" class="add-btn" data-id="${id}" data-step="1">ADD</button>`;
}

function cardTemplate(p) {
  const isLiked = liked.has(p.id);
  const discountPct = off(p);
  return `
    <article class="card" data-card-id="${p.id}">
      <div class="card-media" data-detail="${p.id}">
        ${discountPct > 0 ? `<span class="off">${discountPct}% OFF</span>` : ""}
        <button type="button" class="heart ${isLiked ? "liked" : ""}" data-like="${p.id}" aria-label="Save ${p.name}" aria-pressed="${isLiked}">${isLiked ? "♥" : "♡"}</button>
        <img src="${p.img}" alt="${p.name}" loading="lazy" onerror="this.onerror=null;this.src='images/fallback.svg'">
      </div>
      <div class="card-meta-top">
        <span class="eta-pill">${p.eta}</span>
        <span class="brand-txt">${p.brand}</span>
      </div>
      <button type="button" class="card-title" data-detail="${p.id}">${p.name}</button>
      <small class="card-size">${p.size}</small>
      <div class="card-foot">
        <div class="price-col">
          <strong>₹${p.price}</strong>
          <s>₹${p.old}</s>
        </div>
        ${renderCardAction(p.id)}
      </div>
    </article>`;
}

function syncCardStates() {
  document.querySelectorAll("[data-card-id]").forEach(card => {
    const id = card.dataset.cardId;
    const foot = card.querySelector(".card-foot");
    if (foot) {
      const actionEl = foot.querySelector(".add-btn, .card-stepper");
      if (actionEl) actionEl.outerHTML = renderCardAction(id);
    }
    const heart = card.querySelector(".heart");
    if (heart) {
      const isLiked = liked.has(id);
      heart.classList.toggle("liked", isLiked);
      heart.textContent = isLiked ? "♥" : "♡";
      heart.setAttribute("aria-pressed", String(isLiked));
    }
  });
}

function showBasket() {
  const entries = Object.entries(basket);
  const bill = calculateBill();

  const html = entries.map(([id, qty]) => {
    const p = productsById[id];
    if (!p) return "";
    return `
      <li>
        <img class="cart-thumb" src="${p.img}" alt="${p.name}" onerror="this.onerror=null;this.src='images/fallback.svg'">
        <div class="cart-info">
          <strong>${p.name}</strong>
          <small>${p.size} · ₹${p.price} each</small>
        </div>
        <div class="qty">
          <button type="button" data-basket="${id}" data-step="-1" aria-label="Remove one">−</button>
          <span>${qty}</span>
          <button type="button" data-basket="${id}" data-step="1" aria-label="Add one">+</button>
        </div>
        <button type="button" class="remove-item" data-remove="${id}" aria-label="Remove ${p.name}">&times;</button>
      </li>`;
  }).join("");

  if ($("items")) $("items").innerHTML = html || `<li class="empty-cart">Your basket is empty. Add fresh items to get started!</li>`;
  if ($("count")) $("count").textContent = bill.count;
  if ($("headerTotal")) $("headerTotal").textContent = `₹${bill.grandTotal}`;
  if ($("subtotal")) $("subtotal").textContent = `₹${bill.subtotal}`;
  if ($("deliveryFee")) $("deliveryFee").textContent = bill.subtotal === 0 ? "₹0" : (bill.delivery === 0 ? "FREE" : `₹${bill.delivery}`);
  if ($("total")) $("total").textContent = `₹${bill.grandTotal}`;

  if ($("discountRow")) $("discountRow").hidden = bill.discount === 0;
  if ($("discountAmt")) $("discountAmt").textContent = `−₹${bill.discount}`;

  if ($("note")) {
    $("note").textContent = bill.subtotal === 0
      ? ""
      : bill.subtotal >= FREE_DELIVERY_MIN
        ? "You unlocked FREE express delivery!"
        : `Add ₹${FREE_DELIVERY_MIN - bill.subtotal} more for FREE delivery`;
  }

  if ($("savingsNote")) {
    if (bill.totalSavings > 0 && bill.subtotal > 0) {
      $("savingsNote").hidden = false;
      $("savingsNote").textContent = `You are saving ₹${bill.totalSavings} on this order`;
    } else {
      $("savingsNote").hidden = true;
    }
  }

  const msgEl = $("couponMsg");
  if (msgEl) {
    if (activeCoupon && COUPONS[activeCoupon]) {
      const c = COUPONS[activeCoupon];
      if (bill.subtotal === 0) {
        msgEl.textContent = `Code ${activeCoupon} ready (${c.label})`;
        msgEl.classList.remove("err");
      } else if (bill.subtotal < c.minOrder) {
        msgEl.textContent = `Add ₹${c.minOrder - bill.subtotal} more to apply ${activeCoupon}`;
        msgEl.classList.add("err");
      } else {
        msgEl.textContent = `Applied ${activeCoupon}: ${c.label}`;
        msgEl.classList.remove("err");
      }
      if ($("couponInput")) $("couponInput").value = activeCoupon;
    } else {
      msgEl.textContent = "";
    }
  }

  if (!currentUser) {
    StorageService.writeJSON("elora-basket-v2", basket);
  }
  StorageService.writeJSON("elora-coupon-v2", activeCoupon);
  syncCardStates();
  if (activeProductId && $("productModal") && !$("productModal").hidden) {
    renderProductModalActions(activeProductId);
  }
}

function updateWishlistUI() {
  if ($("savedCount")) $("savedCount").textContent = liked.size;
  StorageService.writeJSON("elora-wishlist-v2", [...liked]);
}

let currentUser = null;
let authModalMode = "login";
let backendAddresses = [];
let backendOrders = [];

function escapeHTML(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateAuthTriggers() {
  document.querySelectorAll('[data-modal="authModal"]').forEach(btn => {
    if (currentUser) {
      const firstName = (currentUser.full_name || "Account").split(" ")[0];
      btn.textContent = `Hi, ${firstName}`;
    } else if (btn.classList.contains("header-login")) {
      btn.textContent = "Login";
    } else if (btn.closest(".topbar")) {
      btn.textContent = "Login / Sign Up";
    } else {
      btn.textContent = "Account";
    }
  });
}

function syncBasketFromServer(cartData) {
  const nextBasket = {};
  if (cartData && Array.isArray(cartData.items)) {
    cartData.items.forEach(item => {
      nextBasket[item.slug] = item.quantity;
    });
  }
  basket = nextBasket;
  showBasket();
}

async function loadCatalogFromBackend() {
  if (typeof EloraAPI === "undefined") return;
  try {
    const res = await EloraAPI.getProducts({ limit: 100 });
    if (res && Array.isArray(res.products) && res.products.length > 0) {
      res.products.forEach(dbProd => {
        const existing = productsById[dbProd.slug];
        if (existing) {
          existing.dbId = dbProd.id;
          existing.price = Number(dbProd.price);
          existing.old = Number(dbProd.mrp);
          existing.stock = dbProd.stock_quantity;
          existing.isAvailable = dbProd.is_available;
        }
      });
      syncCardStates();
    }
  } catch {
    // Keep initial catalog data if backend is offline
  }
}

async function hydrateAuthenticatedSession() {
  if (typeof EloraAPI === "undefined") return;
  try {
    const meRes = await EloraAPI.me();
    currentUser = meRes.user;
    updateAuthTriggers();

    // Merge any guest items from localStorage into DB cart
    const guestItems = Object.entries(basket)
      .filter(([, qty]) => qty > 0)
      .map(([slug, quantity]) => ({ productId: slug, quantity }));

    if (guestItems.length > 0) {
      const merged = await EloraAPI.mergeCart(guestItems);
      StorageService.writeJSON("elora-basket-v2", {});
      syncBasketFromServer(merged);
    } else {
      const cartData = await EloraAPI.getCart(activeCoupon);
      syncBasketFromServer(cartData);
    }
  } catch {
    currentUser = null;
    updateAuthTriggers();
  }
}

async function adjustCart(id, step) {
  if (!productsById[id]) return;
  const current = basket[id] || 0;
  const next = current + step;

  if (currentUser && typeof EloraAPI !== "undefined") {
    try {
      let cartData;
      if (next <= 0) {
        cartData = await EloraAPI.removeCartItem(id);
      } else if (step > 0 && current === 0) {
        cartData = await EloraAPI.addCartItem(id, step);
      } else {
        cartData = await EloraAPI.updateCartItem(id, next);
      }
      syncBasketFromServer(cartData);
    } catch (err) {
      toast(err.message || "Could not update cart");
      return;
    }
  } else {
    if (next <= 0) {
      delete basket[id];
    } else {
      basket[id] = next;
    }
    showBasket();
  }

  if (step > 0 && next === 1) {
    toast(`${productsById[id].name} added to basket`);
    if ($("count")) {
      $("count").classList.remove("bump");
      void $("count").offsetWidth;
      $("count").classList.add("bump");
    }
  }
}

// Modals
function openModal(modalId) {
  document.querySelectorAll(".modal-backdrop").forEach(m => { m.hidden = true; });
  const modal = $(modalId);
  if (!modal) return;
  modal.hidden = false;
  if (modalId === "trackModal") renderTrackModal();
  if (modalId === "authModal") renderAuthModal();
}

function closeModals() {
  document.querySelectorAll(".modal-backdrop").forEach(m => { m.hidden = true; });
  activeProductId = null;
}

function renderProductModalActions(id) {
  const p = productsById[id];
  if (!p) return;
  const isLiked = liked.has(id);
  $("pmActions").innerHTML = `
    ${renderCardAction(id)}
    <button type="button" class="btn btn-ghost" data-like="${id}">${isLiked ? "♥ Saved" : "♡ Save for later"}</button>
  `;
}

function openProductModal(id) {
  const p = productsById[id];
  if (!p) return;
  activeProductId = id;
  const discountPct = off(p);
  $("pmImg").src = p.img;
  $("pmImg").alt = p.name;
  $("pmImg").onerror = function () { this.onerror = null; this.src = "images/fallback.svg"; };
  $("pmOff").hidden = discountPct === 0;
  $("pmOff").textContent = `${discountPct}% OFF`;
  $("pmBrand").textContent = `${p.brand} • ${p.catLabel}`;
  $("pmTitle").textContent = p.name;
  $("pmMeta").textContent = `Pack size: ${p.size}`;
  $("pmPrice").textContent = `₹${p.price}`;
  $("pmOld").textContent = `₹${p.old}`;
  renderProductModalActions(id);
  openModal("productModal");
}

async function renderAuthModal() {
  const modal = $("authModal");
  if (!modal) return;
  const card = modal.querySelector(".modal-card");
  if (!card) return;

  if (!currentUser) {
    const isSignup = authModalMode === "register";
    card.innerHTML = `
      <button type="button" class="modal-close" data-close-modal aria-label="Close account modal">&times;</button>
      <h3 id="authTitle">${isSignup ? "Create Elora Account" : "Account Sign In"}</h3>
      <p class="modal-sub">${isSignup ? "Join Elora for 12-minute express delivery & order tracking." : "Sign in to access your saved cart, addresses & orders."}</p>
      <form id="authForm" class="modal-form">
        ${isSignup ? `
          <label>Full Name <input type="text" id="authName" required minlength="2" placeholder="e.g. Ananya Sen"></label>
          <label>Phone Number <input type="tel" id="authPhone" required placeholder="+91 9876543210"></label>
        ` : ""}
        <label>Email Address <input type="email" id="authEmail" required placeholder="you@example.com"></label>
        <label>Password <input type="password" id="authPass" required minlength="8" placeholder="Min 8 chars (letter + number)"></label>
        ${isSignup ? `
          <label>Confirm Password <input type="password" id="authConfirmPass" required minlength="8" placeholder="Re-enter password"></label>
        ` : ""}
        <button type="submit" class="btn">${isSignup ? "Create Account" : "Sign In"}</button>
        <button type="button" class="btn btn-ghost" id="toggleAuthMode">
          ${isSignup ? "Already have an account? Sign In" : "New to Elora? Create Account"}
        </button>
      </form>
    `;

    $("toggleAuthMode").addEventListener("click", () => {
      authModalMode = isSignup ? "login" : "register";
      renderAuthModal();
    });

    $("authForm").addEventListener("submit", async e => {
      e.preventDefault();
      try {
        let res;
        if (isSignup) {
          res = await EloraAPI.register({
            fullName: $("authName").value.trim(),
            phone: $("authPhone").value.trim(),
            email: $("authEmail").value.trim(),
            password: $("authPass").value,
            confirmPassword: $("authConfirmPass").value,
          });
        } else {
          res = await EloraAPI.login({
            email: $("authEmail").value.trim(),
            password: $("authPass").value,
          });
        }
        currentUser = res.user;
        updateAuthTriggers();
        await hydrateAuthenticatedSession();
        closeModals();
        toast(isSignup ? "Welcome to Elora!" : `Welcome back, ${currentUser.full_name.split(" ")[0]}!`);
      } catch (err) {
        toast(err.message || "Authentication failed");
      }
    });
    return;
  }

  // Logged-in account view (Profile, Addresses, Recent Orders, Logout)
  card.innerHTML = `
    <button type="button" class="modal-close" data-close-modal aria-label="Close account modal">&times;</button>
    <h3 id="authTitle">My Account</h3>
    <p class="modal-sub">${escapeHTML(currentUser.email)}</p>
    <div id="accountBody"><p>Loading your account...</p></div>
  `;

  try {
    const [addrRes, orderRes] = await Promise.all([
      EloraAPI.listAddresses(),
      EloraAPI.listOrders(),
    ]);
    backendAddresses = addrRes.addresses || [];
    backendOrders = orderRes.orders || [];

    $("accountBody").innerHTML = `
      <form id="profileForm" class="modal-form">
        <label>Full Name <input type="text" id="profName" value="${escapeHTML(currentUser.full_name)}" required></label>
        <label>Phone <input type="tel" id="profPhone" value="${escapeHTML(currentUser.phone)}" required></label>
        <button type="submit" class="btn">Save Profile</button>
      </form>
      <hr style="margin:14px 0;border:none;border-top:1px solid #eee">
      <div class="track-box">
        <p><strong>Saved Addresses (${backendAddresses.length})</strong></p>
        ${backendAddresses.map(a => `
          <p style="display:flex;justify-content:space-between;gap:8px;align-items:center">
            <span>${escapeHTML(a.address_line)}, ${escapeHTML(a.city)} ${escapeHTML(a.postal_code)} ${a.is_default ? "<b>(Default)</b>" : ""}</span>
            <span>
              ${!a.is_default ? `<button type="button" class="btn-ghost" data-set-def="${a.id}" style="padding:2px 6px;font-size:12px">Default</button>` : ""}
              <button type="button" class="btn-ghost" data-del-addr="${a.id}" style="padding:2px 6px;font-size:12px">Delete</button>
            </span>
          </p>
        `).join("") || "<p>No saved addresses yet.</p>"}
        <button type="button" class="btn btn-ghost" id="showAddAddrBtn" style="margin-top:8px;width:100%">+ Add New Address</button>
      </div>
      <div id="addAddrWrap" hidden style="margin-top:10px">
        <form id="newAddrForm" class="modal-form">
          <label>Recipient Name <input type="text" id="naName" value="${escapeHTML(currentUser.full_name)}" required></label>
          <label>Phone <input type="tel" id="naPhone" value="${escapeHTML(currentUser.phone)}" required></label>
          <label>Address Line <input type="text" id="naLine" required placeholder="Flat, Street, Locality"></label>
          <div class="form-grid">
            <label>City <input type="text" id="naCity" value="Kolkata" required></label>
            <label>State <input type="text" id="naState" value="West Bengal" required></label>
          </div>
          <div class="form-grid">
            <label>Postal Code <input type="text" id="naPin" required pattern="\\d{6}" placeholder="700001"></label>
            <label>Type
              <select id="naType">
                <option value="Home">Home</option>
                <option value="Work">Work</option>
                <option value="Other">Other</option>
              </select>
            </label>
          </div>
          <button type="submit" class="btn">Save Address</button>
        </form>
      </div>
      <hr style="margin:14px 0;border:none;border-top:1px solid #eee">
      <div class="track-box">
        <p><strong>Recent Orders (${backendOrders.length})</strong></p>
        ${backendOrders.slice(0, 5).map(o => `
          <p style="display:flex;justify-content:space-between;gap:8px;align-items:center">
            <span><b>${escapeHTML(o.order_number)}</b> · ₹${Number(o.total_amount)} · ${escapeHTML(o.order_status)}</span>
            <button type="button" class="btn-ghost" data-track-num="${escapeHTML(o.order_number)}" style="padding:2px 8px;font-size:12px">Track</button>
          </p>
        `).join("") || "<p>No orders placed yet.</p>"}
      </div>
      <button type="button" class="btn btn-ghost" id="logoutBtn" style="margin-top:12px;width:100%">Sign Out</button>
    `;

    $("profileForm").addEventListener("submit", async e => {
      e.preventDefault();
      try {
        const res = await EloraAPI.updateProfile({
          fullName: $("profName").value.trim(),
          phone: $("profPhone").value.trim(),
        });
        currentUser = res.user;
        updateAuthTriggers();
        toast("Profile updated");
      } catch (err) {
        toast(err.message || "Could not update profile");
      }
    });

    $("showAddAddrBtn").addEventListener("click", () => {
      $("addAddrWrap").hidden = !$("addAddrWrap").hidden;
    });

    $("newAddrForm").addEventListener("submit", async e => {
      e.preventDefault();
      try {
        await EloraAPI.createAddress({
          recipient_name: $("naName").value.trim(),
          phone: $("naPhone").value.trim(),
          address_line: $("naLine").value.trim(),
          city: $("naCity").value.trim(),
          state: $("naState").value.trim(),
          postal_code: $("naPin").value.trim(),
          address_type: $("naType").value,
          is_default: backendAddresses.length === 0,
        });
        toast("Address saved");
        renderAuthModal();
      } catch (err) {
        toast(err.message || "Could not save address");
      }
    });

    $("accountBody").addEventListener("click", async e => {
      const defBtn = e.target.closest("[data-set-def]");
      if (defBtn) {
        try {
          await EloraAPI.setDefaultAddress(defBtn.dataset.setDef);
          toast("Default address updated");
          renderAuthModal();
        } catch (err) {
          toast(err.message || "Could not update default address");
        }
        return;
      }
      const delBtn = e.target.closest("[data-del-addr]");
      if (delBtn) {
        try {
          await EloraAPI.deleteAddress(delBtn.dataset.delAddr);
          toast("Address deleted");
          renderAuthModal();
        } catch (err) {
          toast(err.message || "Could not delete address");
        }
        return;
      }
      const trackBtn = e.target.closest("[data-track-num]");
      if (trackBtn) {
        openModal("trackModal");
        loadTrackingDetails(trackBtn.dataset.trackNum);
      }
    });

    $("logoutBtn").addEventListener("click", async () => {
      try {
        await EloraAPI.logout();
      } finally {
        currentUser = null;
        basket = {};
        activeCoupon = null;
        updateAuthTriggers();
        showBasket();
        closeModals();
        toast("Signed out");
      }
    });
  } catch (err) {
    $("accountBody").innerHTML = `<p>${escapeHTML(err.message || "Failed to load account")}</p>`;
  }
}

async function loadTrackingDetails(orderNumber) {
  const resultEl = $("trackTimelineBox");
  if (!resultEl) return;
  resultEl.innerHTML = "<p>Fetching live order status...</p>";
  try {
    const data = await EloraAPI.trackOrder(orderNumber);
    const o = data.order;
    const timelineHtml = (data.timeline || []).map(step => `
      <p>• <strong>${escapeHTML(step.status)}</strong> <small>(${new Date(step.created_at).toLocaleString()})</small></p>
    `).join("");
    resultEl.innerHTML = `
      <p><strong>Order ${escapeHTML(o.order_number)}</strong></p>
      <p>Current Status: <strong>${escapeHTML(o.order_status)}</strong></p>
      <p>Payment: ${escapeHTML(o.payment_method.toUpperCase())} (${escapeHTML(o.payment_status)}) · Total: ₹${Number(o.total_amount)}</p>
      <div style="margin-top:8px">${timelineHtml}</div>
    `;
  } catch (err) {
    resultEl.innerHTML = `<p>${escapeHTML(err.message || "Order not found")}</p>`;
  }
}

async function renderTrackModal(initialOrderNumber) {
  const box = $("lastOrderBox");
  if (!box) return;

  if (!currentUser) {
    box.innerHTML = `
      <p>Please sign in to track your Elora orders.</p>
      <button type="button" class="btn" id="trackSignInBtn" style="margin-top:10px">Sign In</button>
    `;
    $("trackSignInBtn").addEventListener("click", () => openModal("authModal"));
    return;
  }

  box.innerHTML = `
    <form id="trackSearchForm" class="modal-form" style="margin-bottom:10px">
      <label>Order Number <input type="text" id="trackOrderInput" placeholder="e.g. ELR-20261231-A1B2C3" value="${escapeHTML(initialOrderNumber || "")}" required></label>
      <button type="submit" class="btn">Track Order</button>
    </form>
    <div id="trackTimelineBox"></div>
    <div id="trackRecentBox" style="margin-top:10px"></div>
  `;

  $("trackSearchForm").addEventListener("submit", e => {
    e.preventDefault();
    loadTrackingDetails($("trackOrderInput").value.trim());
  });

  if (initialOrderNumber) {
    loadTrackingDetails(initialOrderNumber);
  }

  try {
    const res = await EloraAPI.listOrders();
    const orders = res.orders || [];
    if (orders.length > 0) {
      $("trackRecentBox").innerHTML = `
        <p><strong>Your Recent Orders</strong></p>
        ${orders.slice(0, 4).map(o => `
          <p><button type="button" class="btn-ghost" data-pick-order="${escapeHTML(o.order_number)}" style="padding:2px 6px;font-size:12px">${escapeHTML(o.order_number)}</button> — ${escapeHTML(o.order_status)} (₹${Number(o.total_amount)})</p>
        `).join("")}
      `;
      $("trackRecentBox").addEventListener("click", e => {
        const btn = e.target.closest("[data-pick-order]");
        if (btn) {
          $("trackOrderInput").value = btn.dataset.pickOrder;
          loadTrackingDetails(btn.dataset.pickOrder);
        }
      });
    }
  } catch {
    // ignore
  }
}

async function openCheckoutModal() {
  if (!currentUser) {
    toast("Please sign in to proceed to checkout");
    openModal("authModal");
    return;
  }

  const modal = $("checkoutModal");
  if (!modal) return;
  const card = modal.querySelector(".modal-card");

  openCart(false);
  openModal("checkoutModal");
  card.innerHTML = `
    <button type="button" class="modal-close" data-close-modal aria-label="Close checkout">&times;</button>
    <h3 id="coTitle">Checkout</h3>
    <p>Loading your delivery addresses &amp; verified order summary...</p>
  `;

  try {
    const [addrRes, previewRes] = await Promise.all([
      EloraAPI.listAddresses(),
      EloraAPI.previewOrder({ couponCode: activeCoupon }),
    ]);

    backendAddresses = addrRes.addresses || [];
    const summary = previewRes.summary;
    const idempotencyKey = `elora-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    card.innerHTML = `
      <button type="button" class="modal-close" data-close-modal aria-label="Close checkout">&times;</button>
      <h3 id="coTitle">Checkout</h3>
      <form id="checkoutForm" class="modal-form">
        ${backendAddresses.length > 0 ? `
          <label>Delivery Address
            <select id="coAddressSelect" required>
              ${backendAddresses.map(a => `
                <option value="${a.id}" ${a.is_default ? "selected" : ""}>
                  ${escapeHTML(a.recipient_name)} — ${escapeHTML(a.address_line)}, ${escapeHTML(a.city)} (${escapeHTML(a.postal_code)})
                </option>
              `).join("")}
            </select>
          </label>
        ` : `
          <p class="demo-notice">Add a delivery address to place your order:</p>
          <label>Recipient Name <input type="text" id="coNewName" value="${escapeHTML(currentUser.full_name)}" required></label>
          <label>Phone <input type="tel" id="coNewPhone" value="${escapeHTML(currentUser.phone)}" required></label>
          <label>Address Line <input type="text" id="coNewLine" required placeholder="Flat, Street, Locality"></label>
          <div class="form-grid">
            <label>City <input type="text" id="coNewCity" value="Kolkata" required></label>
            <label>Postal Code <input type="text" id="coNewPin" required pattern="\\d{6}" placeholder="700001"></label>
          </div>
        `}
        <label>Payment Method
          <select id="coPay">
            <option value="cod">Cash on Delivery</option>
            <option value="upi">UPI (Pending Gateway Integration)</option>
            <option value="online">Online Card / NetBanking (Pending Integration)</option>
          </select>
        </label>
        <div class="co-summary" id="coSummary">
          ${summary.item_count} items · Subtotal: ₹${summary.subtotal} · Delivery: ${summary.delivery_charge === 0 ? "FREE" : `₹${summary.delivery_charge}`}${summary.discount > 0 ? ` · Discount: -₹${summary.discount}` : ""} · <strong>Total: ₹${summary.total_amount}</strong>
        </div>
        <button type="submit" class="btn" id="coConfirmBtn">Confirm Order (₹${summary.total_amount})</button>
      </form>
    `;

    $("checkoutForm").addEventListener("submit", async e => {
      e.preventDefault();
      const btn = $("coConfirmBtn");
      btn.disabled = true;
      try {
        let addressId;
        if ($("coAddressSelect")) {
          addressId = Number($("coAddressSelect").value);
        } else {
          const created = await EloraAPI.createAddress({
            recipient_name: $("coNewName").value.trim(),
            phone: $("coNewPhone").value.trim(),
            address_line: $("coNewLine").value.trim(),
            city: $("coNewCity").value.trim(),
            state: "West Bengal",
            postal_code: $("coNewPin").value.trim(),
            address_type: "Home",
            is_default: true,
          });
          addressId = created.address.id;
        }

        const orderRes = await EloraAPI.createOrder({
          addressId,
          paymentMethod: $("coPay").value,
          couponCode: activeCoupon,
          idempotencyKey,
        });

        basket = {};
        activeCoupon = null;
        if ($("couponInput")) $("couponInput").value = "";
        showBasket();
        closeModals();
        toast(`Order ${orderRes.order.order_number} confirmed!`);
        openModal("trackModal");
        renderTrackModal(orderRes.order.order_number);
      } catch (err) {
        btn.disabled = false;
        toast(err.message || "Could not place order");
      }
    });
  } catch (err) {
    card.innerHTML = `
      <button type="button" class="modal-close" data-close-modal aria-label="Close checkout">&times;</button>
      <h3 id="coTitle">Checkout</h3>
      <p>${escapeHTML(err.message || "Unable to load checkout")}</p>
    `;
  }
}

function applyCouponCode(raw) {
  const code = (raw || "").trim().toUpperCase();
  if (!code) {
    activeCoupon = null;
    showBasket();
    return;
  }
  if (!COUPONS[code]) {
    if ($("couponMsg")) {
      $("couponMsg").textContent = "Invalid promo code. Try ELORA10 or FRESH50.";
      $("couponMsg").classList.add("err");
    }
    return;
  }
  activeCoupon = code;
  showBasket();
  toast(`Promo code ${code} selected`);
}

const openCart = open => document.body.classList.toggle("open", open);

// Shared UI bindings (Cart Drawer, Coupons, Location, Checkout, Auth, Keyboard)
function initSharedUI(onWishlistChange) {
  loadCatalogFromBackend();
  hydrateAuthenticatedSession();

  document.addEventListener("click", async e => {
    const modalClose = e.target.closest("[data-close-modal]");
    if (modalClose || e.target.classList.contains("modal-backdrop")) {
      closeModals();
      return;
    }

    const chip = e.target.closest(".chip");
    if (chip) {
      if ($("couponInput")) $("couponInput").value = chip.dataset.code;
      applyCouponCode(chip.dataset.code);
      return;
    }

    const modalTrigger = e.target.closest("[data-modal]");
    if (modalTrigger) {
      openModal(modalTrigger.dataset.modal);
      return;
    }

    const el = e.target.closest("[data-id], [data-like], [data-basket], [data-remove], [data-detail]");
    if (!el) return;

    if (el.dataset.id !== undefined) {
      adjustCart(el.dataset.id, Number(el.dataset.step || 1));
    } else if (el.dataset.like !== undefined) {
      const id = el.dataset.like;
      liked.has(id) ? liked.delete(id) : liked.add(id);
      updateWishlistUI();
      if (typeof onWishlistChange === "function") onWishlistChange(id);
      if (activeProductId === id) renderProductModalActions(id);
    } else if (el.dataset.basket !== undefined) {
      adjustCart(el.dataset.basket, Number(el.dataset.step));
    } else if (el.dataset.remove !== undefined) {
      const prodId = el.dataset.remove;
      if (currentUser && typeof EloraAPI !== "undefined") {
        try {
          const cartData = await EloraAPI.removeCartItem(prodId);
          syncBasketFromServer(cartData);
        } catch (err) {
          toast(err.message || "Could not remove item");
        }
      } else {
        delete basket[prodId];
        showBasket();
      }
    } else if (el.dataset.detail) {
      openProductModal(el.dataset.detail);
    }
  });

  if ($("applyCoupon")) {
    $("applyCoupon").addEventListener("click", () => applyCouponCode($("couponInput").value));
  }
  if ($("cartBtn")) $("cartBtn").addEventListener("click", () => openCart(true));
  if ($("closeCart")) $("closeCart").addEventListener("click", () => openCart(false));
  if ($("shade")) $("shade").addEventListener("click", () => openCart(false));

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      openCart(false);
      closeModals();
      if ($("catDrop")) $("catDrop").classList.remove("open");
    }
  });

  if ($("locLabel")) $("locLabel").textContent = `${savedLocation} ▾`;
  if ($("locSelect")) $("locSelect").value = savedLocation;
  if ($("locBtn")) $("locBtn").addEventListener("click", () => openModal("locModal"));
  if ($("locForm")) {
    $("locForm").addEventListener("submit", e => {
      e.preventDefault();
      savedLocation = $("locSelect").value;
      if ($("locLabel")) $("locLabel").textContent = `${savedLocation} ▾`;
      StorageService.writeJSON("elora-location-v2", savedLocation);
      closeModals();
      toast(`Delivery area updated to ${savedLocation}`);
    });
  }

  if ($("checkout")) {
    $("checkout").addEventListener("click", () => {
      const bill = calculateBill();
      if (bill.count === 0) return toast("Add items to your basket first");
      openCheckoutModal();
    });
  }
}
