const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

export function getAuth() {
  try {
    const raw = localStorage.getItem("staffAuth");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuth(auth) {
  localStorage.setItem("staffAuth", JSON.stringify(auth));
}

export function clearAuth() {
  localStorage.removeItem("staffAuth");
}

async function request(path, options = {}) {
  const auth = getAuth();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (auth?.token) {
    headers.Authorization = `Bearer ${auth.token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 || res.status === 403) {
    if (res.status === 401) clearAuth();
    throw new Error(res.status === 401 ? "Session expired. Please log in again." : "Access denied for your role.");
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth & Staff
  login: (username, password) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  getStaffUsers: (restaurantId) => request(`/api/auth/users/${restaurantId}`),
  createStaffUser: (body) =>
    request("/api/auth/users", { method: "POST", body: JSON.stringify(body) }),
  deleteStaffUser: (id) => request(`/api/auth/users/${id}`, { method: "DELETE" }),

  // Restaurant & Tables
  getRestaurant: (id) => request(`/api/restaurants/${id}`),
  updateRestaurant: (id, body) =>
    request(`/api/restaurants/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  getTables: (id) => request(`/api/restaurants/${id}/tables`),
  generateTables: (id, count) =>
    request(`/api/restaurants/${id}/tables?count=${count}`, { method: "POST" }),

  // Menu
  getMenu: (restaurantId, includeUnavailable = false) =>
    request(`/api/menu/${restaurantId}?includeUnavailable=${includeUnavailable}`),
  createMenuItem: (body) =>
    request("/api/menu", { method: "POST", body: JSON.stringify(body) }),
  updateMenuItem: (id, body) =>
    request(`/api/menu/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  toggleAvailability: (id, available) =>
    request(`/api/menu/${id}/availability?available=${available}`, { method: "PATCH" }),
  deleteMenuItem: (id) => request(`/api/menu/${id}`, { method: "DELETE" }),

  // Orders
  placeOrder: (body) =>
    request("/api/orders", { method: "POST", body: JSON.stringify(body) }),
  getOrders: (restaurantId, activeOnly = false) =>
    request(`/api/orders/${restaurantId}?activeOnly=${activeOnly}`),
  getOrderById: (orderId) => request(`/api/orders/detail/${orderId}`),
  updateOrderStatus: (orderId, body) =>
    request(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
};
