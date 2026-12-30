// ============================================================================
// ELORA HOMEPAGE CONTROLLER (index.html)
// Depends on store.js for catalog, cart, wishlist, and shared modal logic.
// ============================================================================

let activeCategory = "all";
let showSavedOnly = false;
let limit = 18;

function showProducts() {
  const word = $("search").value.trim().toLowerCase();
  $("clearSearch").hidden = word.length === 0;

  const list = products.filter(p => {
    if (showSavedOnly && !liked.has(p.id)) return false;
    if (!showSavedOnly && activeCategory !== "all" && p.cat !== activeCategory) return false;
    if (!word) return true;
    return (
      p.name.toLowerCase().includes(word) ||
      p.brand.toLowerCase().includes(word) ||
      p.catLabel.toLowerCase().includes(word)
    );
  });

  const sort = $("sort").value;
  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);
  if (sort === "off") list.sort((a, b) => off(b) - off(a));

  $("grid").innerHTML = list.slice(0, limit).map(cardTemplate).join("");
  $("empty").hidden = list.length > 0;
  $("more").hidden = list.length <= limit;

  if (showSavedOnly) {
    $("title").textContent = "Saved Items";
  } else if (word) {
    $("title").textContent = `Search: "${$("search").value.trim()}"`;
  } else {
    $("title").textContent = activeCategory === "all" ? "All Products" : AISLES[activeCategory][0];
  }
  $("found").textContent = `${list.length} ${list.length === 1 ? "item" : "items"}`;
}

function showDeals() {
  const best = [...products].sort((a, b) => off(b) - off(a)).slice(0, 8);
  $("deals").innerHTML = best.map(cardTemplate).join("");
}

function setNavCurrent(key) {
  document.querySelectorAll("[data-nav]").forEach(el => {
    el.classList.toggle("current", el.dataset.nav === key);
  });
}

function syncCategoryButtons() {
  document.querySelectorAll("#cats button").forEach(btn => {
    btn.classList.toggle("active", !showSavedOnly && btn.dataset.cat === activeCategory);
  });
}

function openCategory(cat) {
  if (cat === "all") {
    showSavedOnly = false;
    activeCategory = "all";
    limit = 18;
    $("search").value = "";
    setNavCurrent("shop");
    syncCategoryButtons();
    showProducts();
    $("shop").scrollIntoView();
    return;
  }
  window.location.href = `category.html?cat=${encodeURIComponent(cat)}`;
}

// Category navigation on homepage
document.addEventListener("click", e => {
  const catTrigger = e.target.closest("[data-cat]");
  if (!catTrigger) return;
  if (catTrigger.tagName === "A" && catTrigger.getAttribute("href")?.startsWith("category.html")) {
    return; // Allow normal link navigation
  }
  e.preventDefault();
  openCategory(catTrigger.dataset.cat);
  $("nav").classList.remove("show");
  $("catDrop").classList.remove("open");
});

// Search & Sort
$("search").addEventListener("input", () => {
  showSavedOnly = false;
  activeCategory = "all";
  limit = 18;
  syncCategoryButtons();
  showProducts();
});
$("search").addEventListener("keydown", e => {
  if (e.key === "Enter") $("shop").scrollIntoView();
});
$("clearSearch").addEventListener("click", () => {
  $("search").value = "";
  showProducts();
  $("search").focus();
});
$("sort").addEventListener("change", showProducts);
$("more").addEventListener("click", () => { limit += 18; showProducts(); });

// Saved filter
$("savedBtn").addEventListener("click", () => {
  showSavedOnly = !showSavedOnly;
  limit = 18;
  setNavCurrent(showSavedOnly ? "saved" : "shop");
  syncCategoryButtons();
  showProducts();
  $("shop").scrollIntoView();
  $("nav").classList.remove("show");
});

// Mobile menu & dropdown
$("menuBtn").addEventListener("click", () => {
  const open = $("nav").classList.toggle("show");
  $("menuBtn").setAttribute("aria-expanded", String(open));
});
document.querySelector(".drop-toggle").addEventListener("click", e => {
  e.stopPropagation();
  const isOpen = $("catDrop").classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded", String(isOpen));
});
$("nav").addEventListener("click", e => {
  if (e.target.matches("a[href^='#']")) {
    $("nav").classList.remove("show");
    $("catDrop").classList.remove("open");
    if (e.target.dataset.nav) setNavCurrent(e.target.dataset.nav);
  }
});

// Newsletter validation
$("newsletter").addEventListener("submit", e => {
  e.preventDefault();
  const email = $("newsEmail").value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast("Please enter a valid email address");
    $("newsEmail").focus();
    return;
  }
  e.target.reset();
  toast("Subscribed to Elora weekend offers! (Demo)");
});

// Initialize shared UI & homepage sections
initSharedUI(() => {
  if (showSavedOnly) showProducts();
  else syncCardStates();
});
showDeals();
showProducts();
showBasket();
updateWishlistUI();
