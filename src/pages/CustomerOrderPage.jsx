import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api/client";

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
  }, [restaurantId]);

  // Poll placed order status every 5 seconds
  useEffect(() => {
    if (!placedOrder || placedOrder.orderStatus === "SERVED" || placedOrder.orderStatus === "CANCELLED") {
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
    return menu.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) return false;
      if (vegOnly && !item.veg) return false;
      if (search && !item.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [menu, selectedCategory, vegOnly, search]);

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
          <h2>Scan a Table QR Code</h2>
          <p className="muted">
            Please scan the QR code on your restaurant table to open the menu and place an order.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container center-box">
        <div className="spinner" />
        <p>Loading menu... (Waking up server if idle)</p>
      </div>
    );
  }

  if (placedOrder) {
    return (
      <div className="container narrow">
        <div className="card status-card">
          <div className="badge badge-success">Order #{placedOrder.id} Placed</div>
          <h2>Table {placedOrder.tableNumber}</h2>
          <p className="muted">
            {restaurant?.name} • Payment: <strong>{placedOrder.paymentMethod}</strong> (
            {placedOrder.paymentStatus})
          </p>

          <div className="status-steps">
            {["NEW", "PREPARING", "SERVED"].map((step) => {
              const orderFlow = ["NEW", "PREPARING", "SERVED"];
              const currentIdx = orderFlow.indexOf(placedOrder.orderStatus);
              const stepIdx = orderFlow.indexOf(step);
              const active = stepIdx <= currentIdx;
              return (
                <div key={step} className={`step ${active ? "step-active" : ""}`}>
                  {step}
                </div>
              );
            })}
          </div>

          <div className="order-summary">
            {placedOrder.items?.map((oi) => (
              <div key={oi.id} className="summary-row">
                <span>
                  {oi.quantity} × {oi.itemName}
                  {oi.notes ? <small className="muted"> ({oi.notes})</small> : null}
                </span>
                <span>₹{(Number(oi.price) * oi.quantity).toFixed(2)}</span>
              </div>
            ))}
            <div className="summary-row total-row">
              <strong>Total</strong>
              <strong>₹{Number(placedOrder.totalAmount).toFixed(2)}</strong>
            </div>
          </div>

          <button className="btn btn-primary" onClick={() => setPlacedOrder(null)}>
            Order More Items
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container narrow pb-cart">
      <header className="menu-header">
        <div>
          <h1>{restaurant?.name || "Restaurant Menu"}</h1>
          <p className="muted">{restaurant?.address}</p>
        </div>
        <span className="table-pill">Table {tableNumber}</span>
      </header>

      {error && <div className="alert-error">{error}</div>}

      <div className="filters-row">
        <input
          type="text"
          className="input"
          placeholder="Search dishes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="veg-toggle">
          <input
            type="checkbox"
            checked={vegOnly}
            onChange={(e) => setVegOnly(e.target.checked)}
          />
          Veg Only
        </label>
      </div>

      <div className="category-tabs">
        {categories.map((cat) => (
          <button
            key={cat}
            className={`tab-btn ${selectedCategory === cat ? "tab-active" : ""}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="menu-list">
        {filteredMenu.length === 0 ? (
          <p className="muted">No dishes match your filter.</p>
        ) : (
          filteredMenu.map((item) => {
            const qty = cart[item.id]?.quantity || 0;
            return (
              <div key={item.id} className="card menu-card">
                <div className="menu-card-info">
                  <div className="dish-title-row">
                    <span className={`veg-dot ${item.veg ? "veg" : "non-veg"}`} />
                    <h3>{item.name}</h3>
                  </div>
                  {item.description && <p className="muted small">{item.description}</p>}
                  <p className="price">₹{Number(item.price).toFixed(2)}</p>
                </div>

                <div className="menu-card-action">
                  {qty === 0 ? (
                    <button className="btn btn-outline" onClick={() => addToCart(item)}>
                      + Add
                    </button>
                  ) : (
                    <div className="qty-control">
                      <button onClick={() => updateQty(item.id, -1)}>-</button>
                      <span>{qty}</span>
                      <button onClick={() => updateQty(item.id, 1)}>+</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {cartCount > 0 && !showCheckout && (
        <div className="floating-cart-bar" onClick={() => setShowCheckout(true)}>
          <span>
            {cartCount} {cartCount === 1 ? "item" : "items"} • ₹{cartTotal.toFixed(2)}
          </span>
          <strong>View Cart & Order →</strong>
        </div>
      )}

      {showCheckout && (
        <div className="modal-backdrop">
          <div className="modal-sheet">
            <div className="modal-header">
              <h2>Your Order (Table {tableNumber})</h2>
              <button className="btn-close" onClick={() => setShowCheckout(false)}>
                ✕
              </button>
            </div>

            <form onSubmit={handlePlaceOrder}>
              <div className="cart-items-list">
                {cartItems.map(({ item, quantity, notes }) => (
                  <div key={item.id} className="cart-item-block">
                    <div className="summary-row">
                      <strong>{item.name}</strong>
                      <div className="qty-control">
                        <button type="button" onClick={() => updateQty(item.id, -1)}>
                          -
                        </button>
                        <span>{quantity}</span>
                        <button type="button" onClick={() => updateQty(item.id, 1)}>
                          +
                        </button>
                      </div>
                      <span>₹{(Number(item.price) * quantity).toFixed(2)}</span>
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
                <label className="section-label">Payment Method (Optional)</label>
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
                    <QRCodeSVG value={upiLink} size={130} />
                    <p className="small muted">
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
                {submitting ? "Sending to Kitchen..." : `Place Order • ₹${cartTotal.toFixed(2)}`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
