// ============================================================================
// ELORA CATEGORY PAGE CONTROLLER (category.html)
// Uses URL parameters (?cat=...&sub=...) and shares catalog/cart with store.js.
// ============================================================================

let currentAisle = "produce";
let currentSub = "all";
let showSavedOnly = false;

function resolveInitialParams() {
  const params = new URLSearchParams(window.location.search);
  const rawCat = (params.get("cat") || "produce").toLowerCase();
  const rawSub = (params.get("sub") || "").toLowerCase();

  if (rawCat === "veg") {
    currentAisle = "produce";
    currentSub = rawSub || "fresh-veg";
  } else if (rawCat === "fruit") {
    currentAisle = "produce";
    currentSub = rawSub || "fresh-fruits";
  } else if (CATEGORY_CONFIG[rawCat]) {
    currentAisle = rawCat;
    currentSub = rawSub || "all";
  } else {
    currentAisle = "produce";
    currentSub = "all";
  }

  const validSub = CATEGORY_CONFIG[currentAisle].subs.some(s => s.key === currentSub);
  if (!validSub) currentSub = "all";
}

function syncURL() {
  const url = new URL(window.location.href);
  url.searchParams.set("cat", currentAisle);
  if (currentSub && currentSub !== "all") {
    url.searchParams.set("sub", currentSub);
  } else {
    url.searchParams.delete("sub");
  }
  window.history.replaceState({}, "", url.toString());
}

function renderAisleTabs() {
  const tabs = Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
    const active = !showSavedOnly && key === currentAisle;
    return `<button type="button" class="${active ? "active" : ""}" data-switch-aisle="${key}">${cfg.title}</button>`;
  }).join("");
  $("aisleTabs").innerHTML = tabs;
}

function renderSidebar() {
  const cfg = CATEGORY_CONFIG[currentAisle];
  const html = cfg.subs.map(sub => {
    const active = !showSavedOnly && sub.key === currentSub;
    return `
      <button type="button" class="cat-side-btn ${active ? "active" : ""}" data-sub="${sub.key}" aria-pressed="${active}">
        <span class="cat-side-thumb">
          <img src="${sub.img}" alt="" loading="lazy" onerror="this.onerror=null;this.src='images/fallback.svg'">
        </span>
        <span class="cat-side-label">${sub.label}</span>
      </button>`;
  }).join("");
  $("catSidebar").innerHTML = html;
}

function renderDescription() {
  const cfg = CATEGORY_CONFIG[currentAisle];
  $("catDescTitle").textContent = cfg.descTitle;
  $("catDescText").textContent = cfg.descText;
  document.title = `${cfg.title} — Elora`;
}

function renderCategoryProducts() {
  const cfg = CATEGORY_CONFIG[currentAisle];
  const subObj = cfg.subs.find(s => s.key === currentSub) || cfg.subs[0];
  const word = $("search").value.trim().toLowerCase();
  $("clearSearch").hidden = word.length === 0;

  let list;
  if (showSavedOnly) {
    list = products.filter(p => liked.has(p.id));
  } else if (word) {
    list = products.filter(p =>
      cfg.cats.includes(p.cat) &&
      (p.name.toLowerCase().includes(word) ||
        p.brand.toLowerCase().includes(word) ||
        p.catLabel.toLowerCase().includes(word))
    );
  } else {
    list = products.filter(subObj.filter);
  }

  const sort = $("sort").value;
  if (sort === "low") list = [...list].sort((a, b) => a.price - b.price);
  if (sort === "high") list = [...list].sort((a, b) => b.price - a.price);
  if (sort === "off") list = [...list].sort((a, b) => off(b) - off(a));

  $("grid").innerHTML = list.map(cardTemplate).join("");
  $("empty").hidden = list.length > 0;

  if (showSavedOnly) {
    $("catTitle").textContent = "Saved Items";
  } else if (word) {
    $("catTitle").textContent = `${cfg.title}: "${$("search").value.trim()}"`;
  } else if (subObj.key !== "all") {
    $("catTitle").textContent = `${cfg.title} — ${subObj.label}`;
  } else {
    $("catTitle").textContent = cfg.title;
  }
  $("found").textContent = `${list.length} ${list.length === 1 ? "item" : "items"}`;
}

function switchAisle(aisleKey, subKey = "all") {
  if (!CATEGORY_CONFIG[aisleKey]) return;
  showSavedOnly = false;
  currentAisle = aisleKey;
  currentSub = subKey;
  $("search").value = "";
  $("savedBtn").classList.remove("current");
  syncURL();
  renderAisleTabs();
  renderSidebar();
  renderDescription();
  renderCategoryProducts();
}

// Event Listeners
$("aisleTabs").addEventListener("click", e => {
  const btn = e.target.closest("[data-switch-aisle]");
  if (!btn) return;
  switchAisle(btn.dataset.switchAisle);
});

$("catSidebar").addEventListener("click", e => {
  const btn = e.target.closest("[data-sub]");
  if (!btn) return;
  showSavedOnly = false;
  currentSub = btn.dataset.sub;
  $("savedBtn").classList.remove("current");
  syncURL();
  renderSidebar();
  renderCategoryProducts();
});

$("catDrop").addEventListener("click", e => {
  const link = e.target.closest("[data-aisle]");
  if (!link) return;
  e.preventDefault();
  switchAisle(link.dataset.aisle);
  $("catDrop").classList.remove("open");
  $("nav").classList.remove("show");
});

$("search").addEventListener("input", renderCategoryProducts);
$("clearSearch").addEventListener("click", () => {
  $("search").value = "";
  renderCategoryProducts();
  $("search").focus();
});
$("sort").addEventListener("change", renderCategoryProducts);

$("resetFilters").addEventListener("click", () => {
  showSavedOnly = false;
  currentSub = "all";
  $("search").value = "";
  $("sort").value = "";
  $("savedBtn").classList.remove("current");
  syncURL();
  renderSidebar();
  renderCategoryProducts();
});

$("savedBtn").addEventListener("click", () => {
  showSavedOnly = !showSavedOnly;
  $("savedBtn").classList.toggle("current", showSavedOnly);
  renderAisleTabs();
  renderSidebar();
  renderCategoryProducts();
  $("nav").classList.remove("show");
});

$("menuBtn").addEventListener("click", () => {
  const open = $("nav").classList.toggle("show");
  $("menuBtn").setAttribute("aria-expanded", String(open));
});
document.querySelector(".drop-toggle").addEventListener("click", e => {
  e.stopPropagation();
  const isOpen = $("catDrop").classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded", String(isOpen));
});

// Initialize
resolveInitialParams();
syncURL();
initSharedUI(() => {
  if (showSavedOnly) renderCategoryProducts();
  else syncCardStates();
});
renderAisleTabs();
renderSidebar();
renderDescription();
renderCategoryProducts();
showBasket();
updateWishlistUI();
$("aisleTabs").scrollLeft = 0;
$("catSidebar").scrollLeft = 0;
