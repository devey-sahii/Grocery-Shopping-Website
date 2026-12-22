// Each aisle: [label, list of "name | size | price | old price | picture"]
const aisles = {
  fruit: ["Fruits", `
    Shimla Apple|1 kg|149|180|🍎
    Robusta Banana|6 pieces|45|55|🍌
    Nagpur Orange|1 kg|90|110|🍊
    Green Grapes|500 g|75|95|🍇
    Watermelon|1 piece|60|80|🍉
    Pineapple|1 piece|70|90|🍍
    Alphonso Mango|1 kg|320|380|🥭
    Strawberry|200 g|99|130|🍓
    Kiwi|3 pieces|105|125|🥝
    Lemon|250 g|30|36|🍋`],
  veg: ["Vegetables", `
    Tomato|1 kg|40|55|🍅
    Potato|1 kg|32|40|🥔
    Onion|1 kg|38|50|🧅
    Carrot|500 g|35|42|🥕
    Broccoli|500 g|69|85|🥦
    Palak|1 bunch|25|30|🥬
    Brinjal|500 g|28|35|🍆
    Capsicum|250 g|30|40|🫑
    Cucumber|500 g|25|32|🥒
    Green Chilli|100 g|12|15|🌶️
    Sweet Corn|2 pieces|40|50|🌽
    Garlic|250 g|55|70|🧄`],
  dairy: ["Dairy & Eggs", `
    Toned Milk|1 litre|58|62|🥛
    Farm Eggs|12 pieces|96|110|🥚
    Salted Butter|100 g|60|65|🧈
    Cheese Slices|200 g|135|150|🧀
    Fresh Curd|400 g|40|45|🥣
    Paneer|200 g|95|110|🧊`],
  bakery: ["Bakery", `
    Brown Bread|400 g|50|55|🍞
    Butter Croissant|2 pieces|90|110|🥐
    Chocolate Cake|500 g|299|350|🍰
    Muffins|4 pieces|120|140|🧁
    Burger Buns|4 pieces|45|50|🍔
    Cookies|300 g|85|100|🍪`],
  snack: ["Snacks", `
    Potato Chips|150 g|50|60|🥔
    Roasted Peanuts|400 g|90|105|🥜
    Butter Popcorn|3 packs|75|90|🍿
    Dark Chocolate|100 g|110|130|🍫
    Instant Noodles|4 pack|56|60|🍜
    Salted Pretzels|200 g|99|120|🥨`],
  drink: ["Beverages", `
    Orange Juice|1 litre|110|130|🧃
    Assam Tea|500 g|245|280|🍵
    Filter Coffee|200 g|190|220|☕
    Cola|750 ml|40|45|🥤
    Coconut Water|1 piece|50|60|🥥
    Mineral Water|2 litre|30|35|💧`],
  pantry: ["Pantry", `
    Basmati Rice|1 kg|140|165|🍚
    Gobindobhog Rice|1 kg|135|150|🌾
    Toor Dal|1 kg|165|190|🫘
    Wheat Atta|5 kg|260|295|🌾
    Sugar|1 kg|48|55|🍬
    Pure Honey|250 g|130|160|🍯
    Pasta|500 g|85|100|🍝
    Tomato Ketchup|500 g|99|120|🥫`],
  spice: ["Spices & Oils", `
    Mustard Oil|1 litre|175|199|🌻
    Sunflower Oil|1 litre|150|170|🌻
    Turmeric Powder|200 g|62|75|🟡
    Red Chilli Powder|200 g|85|99|🌶️
    Iodised Salt|1 kg|24|28|🧂
    Panch Phoron|100 g|35|42|🌿`],
  frozen: ["Frozen", `
    Green Peas|500 g|90|110|🫛
    French Fries|420 g|110|135|🍟
    Vanilla Ice Cream|700 ml|180|220|🍨
    Veg Momos|24 pieces|160|190|🥟
    Frozen Pizza|300 g|199|240|🍕`],
  home: ["Household", `
    Liquid Detergent|1 litre|199|240|🧴
    Dishwash Bar|3 pack|45|54|🧽
    Toilet Cleaner|500 ml|89|99|🚽
    Kitchen Rolls|2 pack|99|120|🧻
    Garbage Bags|30 pieces|75|90|🗑️
    Floor Broom|1 piece|130|150|🧹`],
  care: ["Personal Care", `
    Bathing Soap|4 pack|140|165|🧼
    Toothpaste|200 g|95|110|🪥
    Shampoo|340 ml|220|260|🧴
    Face Cream|100 g|160|190|🌸
    Razor|2 pieces|90|105|🪒`],
  baby: ["Baby Care", `
    Baby Diapers|40 pieces|499|599|👶
    Baby Wipes|72 pieces|99|130|🧻
    Baby Lotion|200 ml|180|210|🍼
    Baby Cereal|300 g|240|270|🥣`]
};

// turn the text above into one list of products
const products = [];
for (const cat in aisles) {
  aisles[cat][1].trim().split("\n").forEach(line => {
    const [name, size, price, old, pic] = line.trim().split("|");
    products.push({ name, size, price: Number(price), old: Number(old), pic, cat });
  });
}

const $ = id => document.getElementById(id);
const off = p => Math.round((1 - p.price / p.old) * 100);
const liked = new Set();
let category = "all";
let limit = 18;     // how many cards to show before "Load more"
let basket = {};    // product number -> quantity

try {
  basket = JSON.parse(localStorage.getItem("elora-basket")) || {};
} catch (e) {}

function card(p) {
  const i = products.indexOf(p);
  return `
    <article class="card ${p.cat}">
      <span class="off">${off(p)}% off</span>
      <button class="heart ${liked.has(i) ? "liked" : ""}" data-like="${i}" aria-label="Save ${p.name}">${liked.has(i) ? "♥" : "♡"}</button>
      <div class="pic" aria-hidden="true">${p.pic}</div>
      <h3>${p.name}</h3>
      <small>${p.size}</small>
      <p>₹${p.price}<s>₹${p.old}</s></p>
      <button class="add" data-id="${i}">Add to Cart</button>
    </article>`;
}

function showProducts() {
  const word = $("search").value.trim().toLowerCase();
  const list = products.filter(p =>
    (category === "all" || p.cat === category) && p.name.toLowerCase().includes(word));

  const sort = $("sort").value;
  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);
  if (sort === "off") list.sort((a, b) => off(b) - off(a));

  $("grid").innerHTML = list.slice(0, limit).map(card).join("");
  $("empty").hidden = list.length > 0;
  $("more").hidden = list.length <= limit;
  $("title").textContent = category === "all" ? "All Products" : aisles[category][0];
  $("found").textContent = list.length + " items";
}

// the eight biggest discounts
function showDeals() {
  const best = [...products].sort((a, b) => off(b) - off(a)).slice(0, 8);
  $("deals").innerHTML = best.map(card).join("");
}

function showBasket() {
  let html = "", total = 0, count = 0;

  for (const id in basket) {
    const p = products[id];
    total += p.price * basket[id];
    count += basket[id];
    html += `
      <li>
        <div><strong>${p.pic} ${p.name}</strong><br><small>${p.size} · ₹${p.price}</small></div>
        <div class="qty">
          <button data-basket="${id}" data-step="-1" aria-label="Remove one">−</button>
          <span>${basket[id]}</span>
          <button data-basket="${id}" data-step="1" aria-label="Add one">+</button>
        </div>
      </li>`;
  }

  $("items").innerHTML = html || "<li>Your basket is empty.</li>";
  $("total").textContent = "₹" + total;
  $("count").textContent = count;
  $("note").textContent = total === 0 ? "" :
    total >= 499 ? "Yay, delivery is free!" : `Add ₹${499 - total} more for free delivery`;

  try { localStorage.setItem("elora-basket", JSON.stringify(basket)); } catch (e) {}
}

let timer;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => $("toast").classList.remove("show"), 2000);
}

function openCategory(cat) {
  category = cat;
  limit = 18;
  $("search").value = "";
  document.querySelectorAll("#cats button").forEach(btn =>
    btn.classList.toggle("active", btn.dataset.cat === cat));
  showProducts();
  $("shop").scrollIntoView();
}

// one listener handles all the buttons that get created on the fly
document.addEventListener("click", e => {
  const el = e.target.closest("[data-id], [data-like], [data-basket], [data-cat], .soon");
  if (!el) return;
  const { id, like, basket: item, step, cat } = el.dataset;

  if (id !== undefined) {
    basket[id] = (basket[id] || 0) + 1;
    showBasket();
    toast(products[id].name + " added");
    $("count").classList.remove("bump");
    void $("count").offsetWidth;   // restarts the bounce
    $("count").classList.add("bump");
  } else if (like !== undefined) {
    const n = Number(like);
    liked.has(n) ? liked.delete(n) : liked.add(n);
    showProducts();
    showDeals();
  } else if (item !== undefined) {
    basket[item] += Number(step);
    if (basket[item] <= 0) delete basket[item];
    showBasket();
  } else if (cat) {
    openCategory(cat);
  } else {
    toast("Coming soon!");
  }
});

$("search").addEventListener("input", () => {
  category = "all";
  limit = 18;
  showProducts();
});
$("search").addEventListener("keydown", e => {
  if (e.key === "Enter") $("shop").scrollIntoView();
});
$("sort").onchange = showProducts;
$("more").onclick = () => { limit += 18; showProducts(); };

$("newsletter").onsubmit = e => {
  e.preventDefault();
  e.target.reset();
  toast("Thanks for signing up! (demo only)");
};

const openCart = open => document.body.classList.toggle("open", open);
$("cartBtn").onclick = () => openCart(true);
$("closeCart").onclick = () => openCart(false);
$("shade").onclick = () => openCart(false);
document.addEventListener("keydown", e => { if (e.key === "Escape") openCart(false); });

$("menuBtn").onclick = () => $("nav").classList.toggle("show");
$("nav").onclick = () => $("nav").classList.remove("show");

$("checkout").onclick = () => {
  if (Object.keys(basket).length === 0) return toast("Add something first");
  basket = {};
  showBasket();
  openCart(false);
  toast("Order placed! (demo only)");
};

showDeals();
showProducts();
showBasket();
