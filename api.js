// ============================================================================
// ELORA FRONTEND API CLIENT
// Connects the existing Elora UI to the Node.js + Express + PostgreSQL backend.
// Uses HTTP-only session cookies (credentials: "include") and CSRF tokens.
// ============================================================================

const EloraAPI = (() => {
  const API_BASE =
    window.location.protocol === "file:" || window.location.port === "5500"
      ? "http://localhost:5001/api"
      : "/api";

  let csrfToken = null;

  function setCsrfToken(token) {
    if (token) csrfToken = token;
  }

  async function ensureCsrfToken() {
    if (csrfToken) return csrfToken;
    const res = await fetch(`${API_BASE}/auth/csrf-token`, {
      credentials: "include",
    });
    const data = await res.json();
    if (data && data.csrfToken) {
      csrfToken = data.csrfToken;
    }
    return csrfToken;
  }

  async function request(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    };

    if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
      const token = await ensureCsrfToken();
      if (token) headers["x-csrf-token"] = token;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });

    const data = await res.json().catch(() => ({}));
    if (data && data.csrfToken) {
      csrfToken = data.csrfToken;
    }

    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  return {
    setCsrfToken,
    // Auth
    me: () => request("/auth/me"),
    register: (payload) =>
      request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
    login: (payload) =>
      request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
    logout: () => request("/auth/logout", { method: "POST" }),

    // Profile & Addresses
    getProfile: () => request("/users/profile"),
    updateProfile: (payload) =>
      request("/users/profile", { method: "PATCH", body: JSON.stringify(payload) }),
    listAddresses: () => request("/addresses"),
    createAddress: (payload) =>
      request("/addresses", { method: "POST", body: JSON.stringify(payload) }),
    setDefaultAddress: (id) =>
      request(`/addresses/${id}/default`, { method: "PATCH" }),
    deleteAddress: (id) =>
      request(`/addresses/${id}`, { method: "DELETE" }),

    // Catalog
    getProducts: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/products${qs ? `?${qs}` : ""}`);
    },
    getCategories: () => request("/categories"),

    // Cart
    getCart: (coupon) =>
      request(`/cart${coupon ? `?coupon=${encodeURIComponent(coupon)}` : ""}`),
    addCartItem: (productId, quantity = 1) =>
      request("/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId, quantity }),
      }),
    updateCartItem: (productId, quantity) =>
      request(`/cart/items/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      }),
    removeCartItem: (productId) =>
      request(`/cart/items/${encodeURIComponent(productId)}`, {
        method: "DELETE",
      }),
    clearCart: () => request("/cart", { method: "DELETE" }),
    mergeCart: (items) =>
      request("/cart/merge", {
        method: "POST",
        body: JSON.stringify({ items }),
      }),

    // Orders & Tracking
    previewOrder: (payload) =>
      request("/orders/preview", { method: "POST", body: JSON.stringify(payload) }),
    createOrder: (payload) =>
      request("/orders", { method: "POST", body: JSON.stringify(payload) }),
    listOrders: () => request("/orders"),
    getOrder: (idOrNumber) =>
      request(`/orders/${encodeURIComponent(idOrNumber)}`),
    trackOrder: (orderNumber) =>
      request(`/tracking/${encodeURIComponent(orderNumber)}`),
  };
})();
