import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api/client";

const ORDER_FLOW = ["NEW", "PREPARING", "SERVED"];

const STATUS_MESSAGES = {
  NEW: "Your order has been received by the kitchen.",
  PREPARING: "Our chef is freshly preparing your order.",
  SERVED: "Served at your table — enjoy your meal!",
  CANCELLED: "This order was cancelled. Please speak with staff.",
};

function MenuSkeleton() {
  return (
    <div className="container narrow">
      <div className="skeleton" style={{ height: 108, borderRadius: 22, marginBottom: 18 }} />
      <div className="skeleton" style={{ height: 42, borderRadius: 999, marginBottom: 12 }} />
      <div className="menu-list">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="skeleton-card" style={{ flexDirection: "row", alignItems: "center" }}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="skeleton skeleton-line lg" />
              <div className="skeleton skeleton-line md" />
              <div className="skeleton skeleton-line sm" />
            </div>
            <div className="skeleton skeleton-btn" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CustomerOrderPage() {
  const [searchParams] = useSearchParams();
  const restaurantParam = searchParams.get("restaurant");
  const tableParam = searchParams.get("table");
  const restaurantId = restaurantParam ? Number(restaurantParam) : null;
  const tableNumber = tableParam ? Number(tableParam) : null;

  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);
  const [search, setSearch] = useState("");

  // Cart: { [menuItemId]: { item, quantity, notes } }
  const [cart, setCart] = useState({});
  const [showCheckout, setShowCheckout] = useState(false);

  // Optional customer info & payment
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("COUNTER");
  const [submitting, setSubmitting] = useState(false);

  // Placed order tracking
  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    if (!restaurantId || !tableNumber) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const [restData, menuData] = await Promise.all([
          api.getRestaurant(restaurantId),
          api.getMenu(restaurantId, false),
        ]);
        if (!cancelled) {
          setRestaurant(restData);
          setMenu(menuData);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, tableNumber]);

  // Close checkout modal on Escape
  useEffect(() => {
    if (!showCheckout) return;
    function onKeyDown(e) {
      if (e.key === "Escape") setShowCheckout(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCheckout]);

  // Poll placed order status every 5 seconds
  useEffect(() => {
    if (
      !placedOrder ||
      placedOrder.orderStatus === "SERVED" ||
      placedOrder.orderStatus === "CANCELLED"
    ) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await api.getOrderById(placedOrder.id);
        setPlacedOrder(updated);
      } catch {
        // Ignore transient polling errors
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [placedOrder]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(menu.map((m) => m.category)));
    return ["All", ...cats];
  }, [menu]);

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) return false;
      if (vegOnly && !item.veg) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.description || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [menu, selectedCategory, vegOnly, search]);

  const groupedMenu = useMemo(() => {
    if (selectedCategory !== "All" || search.trim()) {
      return [{ category: selectedCategory, items: filteredMenu, showHeader: false }];
    }
    const map = new Map();
    for (const item of filteredMenu) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category).push(item);
    }
    return Array.from(map.entries()).map(([category, items]) => ({
      category,
      items,
      showHeader: map.size > 1,
    }));
  }, [filteredMenu, selectedCategory, search]);

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.quantity, 0);
  const cartTotal = cartItems.reduce(
    (sum, entry) => sum + Number(entry.item.price) * entry.quantity,
    0
  );

  function addToCart(item) {
    setCart((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: {
          item,
          quantity: existing ? existing.quantity + 1 : 1,
          notes: existing ? existing.notes : "",
        },
      };
    });
  }

  function updateQty(itemId, delta) {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return {
        ...prev,
        [itemId]: { ...existing, quantity: nextQty },
      };
    });
  }

  function updateNotes(itemId, notes) {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      return { ...prev, [itemId]: { ...existing, notes } };
    });
  }

  function clearFilters() {
    setSelectedCategory("All");
    setVegOnly(false);
    setSearch("");
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (cartItems.length === 0) return;

    try {
      setSubmitting(true);
      setError("");
      const order = await api.placeOrder({
        restaurantId,
        tableNumber,
        customerName: customerName.trim() || null,
        customerPhone: customerPhone.trim() || null,
        paymentMethod,
        items: cartItems.map((entry) => ({
          menuItemId: entry.item.id,
          quantity: entry.quantity,
          notes: entry.notes.trim() || null,
        })),
      });
      setPlacedOrder(order);
      setCart({});
      setShowCheckout(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const upiLink =
    restaurant?.upiId && cartTotal > 0
      ? `upi://pay?pa=${encodeURIComponent(restaurant.upiId)}&pn=${encodeURIComponent(
          restaurant.name
        )}&am=${cartTotal.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
          `Table ${tableNumber} Order`
        )}`
      : null;

  if (!restaurantId || !tableNumber) {
    return (
      <div className="container narrow">
        <div className="card center-box">
          <div className="empty-icon" aria-hidden="true">
            📱
          </div>
          <h2 className="empty-title">Scan a Table QR Code</h2>
          <p className="muted">
            Please scan the QR code placed on your restaurant table to browse the menu
            and order.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <MenuSkeleton />;
  }

  if (placedOrder) {
    const currentIdx = ORDER_FLOW.indexOf(placedOrder.orderStatus);
    const progressPct =
      currentIdx < 0 ? 0 : Math.round(((currentIdx + 1) / ORDER_FLOW.length) * 100);

    return (
      <div className="container narrow">
        <div className="card status-card">
          <div className="empty-icon" aria-hidden="true">
            {placedOrder.orderStatus === "SERVED"
              ? "🎉"
              : placedOrder.orderStatus === "PREPARING"
                ? "👨‍🍳"
                : "✅"}
          </div>
          <div className="badge badge-success">Order #{placedOrder.id} Placed</div>
          <h2>Table {placedOrder.tableNumber}</h2>
          <p className="status-banner-text">
            {STATUS_MESSAGES[placedOrder.orderStatus] || "Tracking your order..."}
          </p>
          <p className="muted small">
            {restaurant?.name} • Payment:{" "}
            <strong>{placedOrder.paymentMethod}</strong> ({placedOrder.paymentStatus})
          </p>

          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="status-steps" style={{ marginTop: 0 }}>
            {ORDER_FLOW.map((step, idx) => {
              const active = idx <= currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <div
                  key={step}
                  className={`step ${active ? "step-active" : ""} ${
                    isCurrent ? "step-current" : ""
                  }`}
                >
                  <span className="step-index">{idx + 1}</span>
                  <span>{step}</span>
                </div>
              );
            })}
          </div>

          <div className="order-summary">
            {placedOrder.items?.map((oi) => (
              <div key={oi.id} className="summary-row">
                <span>
                  <span className="item-qty-chip">{oi.quantity}×</span>
                  {oi.itemName}
                  {oi.notes ? <div className="note-text">{oi.notes}</div> : null}
                </span>
                <strong>₹{(Number(oi.price) * oi.quantity).toFixed(2)}</strong>
              </div>
            ))}
            <div className="summary-row total-row">
              <strong>Total</strong>
              <strong>₹{Number(placedOrder.totalAmount).toFixed(2)}</strong>
            </div>
          </div>

          <div className="live-indicator" style={{ justifyContent: "center", marginBottom: 16 }}>
            <span className="live-dot" aria-hidden="true" />
            <span>Status updates automatically every 5 seconds</span>
          </div>

          <button
            className="btn btn-primary btn-full"
            onClick={() => setPlacedOrder(null)}
          >
            Order More Items
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container narrow pb-cart">
      <header className="menu-hero">
        <div>
          <div className="menu-hero-eyebrow">
            <span aria-hidden="true">🍽</span> Digital Menu
          </div>
          <h1>{restaurant?.name || "Restaurant Menu"}</h1>
          {restaurant?.address && (
            <p className="menu-hero-address">{restaurant.address}</p>
          )}
        </div>
        <span className="table-pill">Table {tableNumber}</span>
      </header>

      {error && (
        <div className="alert-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="alert-dismiss"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      <div className="sticky-filters">
        <div className="filters-row">
          <div className="search-wrap">
            <span className="search-icon" aria-hidden="true">
              🔍
            </span>
            <input
              type="text"
              className="input search-input"
              placeholder="Search dishes or ingredients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          <label className={`veg-toggle ${vegOnly ? "toggle-active" : ""}`}>
            <input
              type="checkbox"
              checked={vegOnly}
              onChange={(e) => setVegOnly(e.target.checked)}
            />
            Veg Only
          </label>
        </div>

        <div className="category-tabs" style={{ marginBottom: 4 }}>
          {categories.map((cat) => {
            const count =
              cat === "All"
                ? menu.length
                : menu.filter((m) => m.category === cat).length;
            return (
              <button
                key={cat}
                className={`tab-btn ${selectedCategory === cat ? "tab-active" : ""}`}
                onClick={() => setSelectedCategory(cat)}
              >
                <span>{cat}</span>
                <span className="tab-count">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {filteredMenu.length === 0 ? (
        <div className="card center-box">
          <div className="empty-icon" aria-hidden="true">
            🔍
          </div>
          <p className="empty-title">No dishes found</p>
          <p className="muted small" style={{ marginBottom: 14 }}>
            Try clearing your search or switching categories.
          </p>
          <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>
            Clear Filters
          </button>
        </div>
      ) : (
        groupedMenu.map(({ category, items, showHeader }) => (
          <section key={category} className="menu-section">
            {showHeader && (
              <div className="menu-section-header">
                <h2 className="menu-section-title">{category}</h2>
                <div className="menu-section-line" />
                <span className="menu-section-count">{items.length}</span>
              </div>
            )}
            <div className="menu-list">
              {items.map((item) => {
                const qty = cart[item.id]?.quantity || 0;
                return (
                  <div key={item.id} className="card menu-card">
                    <div className="menu-card-info">
                      <div className="dish-title-row">
                        <span
                          className={`veg-dot ${item.veg ? "veg" : "non-veg"}`}
                          title={item.veg ? "Vegetarian" : "Non-Vegetarian"}
                        />
                        <h3>{item.name}</h3>
                      </div>
                      {item.description && <p className="dish-desc">{item.description}</p>}
                      <p className="price">₹{Number(item.price).toFixed(2)}</p>
                    </div>

                    <div className="menu-card-action">
                      {qty === 0 ? (
                        <button
                          type="button"
                          className="btn btn-add"
                          onClick={() => addToCart(item)}
                        >
                          + Add
                        </button>
                      ) : (
                        <div className="qty-control">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                          >
                            −
                          </button>
                          <span>{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}

      {cartCount > 0 && !showCheckout && (
        <div
          className="floating-cart-bar"
          onClick={() => setShowCheckout(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") setShowCheckout(true);
          }}
        >
          <div className="cart-bar-left">
            <span className="cart-count-pill">{cartCount}</span>
            <div>
              <div className="cart-bar-total">₹{cartTotal.toFixed(2)}</div>
              <div className="small" style={{ color: "#cbd5e1" }}>
                {cartCount === 1 ? "1 item" : `${cartCount} items`} added
              </div>
            </div>
          </div>
          <span className="cart-bar-cta">View Cart →</span>
        </div>
      )}

      {showCheckout && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCheckout(false);
          }}
        >
          <div className="modal-sheet">
            <div className="sheet-handle" aria-hidden="true" />
            <div className="modal-header">
              <h2>Your Order • Table {tableNumber}</h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowCheckout(false)}
                aria-label="Close cart"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePlaceOrder}>
              <div className="cart-items-list">
                {cartItems.map(({ item, quantity, notes }) => (
                  <div key={item.id} className="cart-item-block">
                    <div className="cart-item-top">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong>{item.name}</strong>
                      </div>
                      <div className="qty-control">
                        <button type="button" onClick={() => updateQty(item.id, -1)}>
                          −
                        </button>
                        <span>{quantity}</span>
                        <button type="button" onClick={() => updateQty(item.id, 1)}>
                          +
                        </button>
                      </div>
                      <span className="cart-item-price">
                        ₹{(Number(item.price) * quantity).toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="text"
                      className="input input-sm"
                      placeholder="Cooking note (optional, e.g. less spicy)"
                      value={notes}
                      onChange={(e) => updateNotes(item.id, e.target.value)}
                    />
                  </div>
                ))}
              </div>

              <div className="checkout-total-banner">
                <div>
                  <strong>Order Total</strong>
                  <div className="small muted">
                    {cartCount} {cartCount === 1 ? "item" : "items"}
                  </div>
                </div>
                <span className="checkout-total-amount">₹{cartTotal.toFixed(2)}</span>
              </div>

              <div className="form-section">
                <label className="section-label">Your Details (Optional)</label>
                <div className="two-col">
                  <input
                    type="text"
                    className="input"
                    placeholder="Your Name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                  <input
                    type="tel"
                    className="input"
                    placeholder="Phone Number"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-section">
                <label className="section-label">Payment Method</label>
                <div className="payment-options">
                  {[
                    { value: "COUNTER", label: "Pay at Counter" },
                    { value: "UPI", label: "UPI / QR" },
                    { value: "CARD", label: "Card" },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      className={`pay-chip ${paymentMethod === opt.value ? "pay-active" : ""}`}
                      onClick={() => setPaymentMethod(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {paymentMethod === "UPI" && upiLink && (
                  <div className="upi-box">
                    <div className="upi-qr-frame">
                      <QRCodeSVG value={upiLink} size={136} />
                    </div>
                    <p className="small muted" style={{ margin: 0 }}>
                      Scan with GPay / PhonePe / Paytm ({restaurant.upiId})
                    </p>
                    <a href={upiLink} className="btn btn-outline btn-sm">
                      Open UPI App (₹{cartTotal.toFixed(2)})
                    </a>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting}
              >
                {submitting && <span className="btn-spinner" aria-hidden="true" />}
                {submitting
                  ? "Sending to Kitchen..."
                  : `Place Order • ₹${cartTotal.toFixed(2)}`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
