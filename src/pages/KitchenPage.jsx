import { useEffect, useRef, useState } from "react";
import { api, getAuth } from "../api/client";

function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // Ignore audio errors if browser blocks autoplay
  }
}

function formatAge(createdAt, nowTs) {
  if (!createdAt) return null;
  const parsed = new Date(createdAt).getTime();
  if (Number.isNaN(parsed)) return null;
  const diffMin = Math.max(0, Math.floor((nowTs - parsed) / 60000));
  if (diffMin < 1) return { label: "Just now", urgent: false };
  if (diffMin < 60) return { label: `${diffMin}m ago`, urgent: diffMin >= 15 };
  const hours = Math.floor(diffMin / 60);
  return { label: `${hours}h ${diffMin % 60}m`, urgent: true };
}

function TicketSkeleton() {
  return (
    <div className="kitchen-grid">
      {[1, 2, 3].map((n) => (
        <div key={n} className="skeleton-card">
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div className="skeleton skeleton-line sm" />
            <div className="skeleton" style={{ width: 72, height: 22, borderRadius: 999 }} />
          </div>
          <div className="skeleton skeleton-line lg" />
          <div className="skeleton skeleton-line md" />
          <div className="skeleton skeleton-line sm" />
          <div className="skeleton" style={{ height: 36, marginTop: 8 }} />
        </div>
      ))}
    </div>
  );
}

export default function KitchenPage() {
  const auth = getAuth();
  const restaurantId = auth?.restaurantId;
  const [orders, setOrders] = useState([]);
  const [activeOnly, setActiveOnly] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState(null);
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [error, setError] = useState("");
  const prevCountRef = useRef(0);
  const soundRef = useRef(soundEnabled);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  async function fetchOrders(isInitial = false) {
    try {
      if (isInitial) setLoading(true);
      const data = await api.getOrders(restaurantId, activeOnly);
      if (!isInitial && soundRef.current && data.length > prevCountRef.current) {
        playChime();
      }
      prevCountRef.current = data.length;
      setOrders(data);
      setLastSynced(new Date());
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      if (isInitial) setLoading(false);
    }
  }

  useEffect(() => {
    fetchOrders(true);
    const interval = setInterval(() => fetchOrders(false), 5000);
    const clock = setInterval(() => setNowTs(Date.now()), 30000);
    return () => {
      clearInterval(interval);
      clearInterval(clock);
    };
  }, [activeOnly]);

  async function updateStatus(orderId, patch) {
    try {
      await api.updateOrderStatus(orderId, patch);
      fetchOrders(false);
    } catch (err) {
      setError(err.message);
    }
  }

  const newCount = orders.filter((o) => o.orderStatus === "NEW").length;
  const preparingCount = orders.filter((o) => o.orderStatus === "PREPARING").length;
  const servedCount = orders.filter((o) => o.orderStatus === "SERVED").length;

  return (
    <div className="container">
      <div className="page-top">
        <div>
          <h1>Kitchen Live Orders</h1>
          <div className="live-indicator">
            <span className="live-dot" aria-hidden="true" />
            <span>
              Live • Auto-refreshes every 5s
              {lastSynced
                ? ` • Updated ${lastSynced.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}`
                : ""}
            </span>
          </div>
        </div>
        <div className="row-gap">
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${activeOnly ? "seg-active" : ""}`}
              onClick={() => setActiveOnly(true)}
            >
              Active Orders
            </button>
            <button
              type="button"
              className={`seg-btn ${!activeOnly ? "seg-active" : ""}`}
              onClick={() => setActiveOnly(false)}
            >
              All Orders
            </button>
          </div>
          <button
            type="button"
            className={`btn btn-sm btn-icon-toggle ${
              soundEnabled ? "btn-outline" : "btn-danger"
            }`}
            onClick={() => setSoundEnabled((prev) => !prev)}
            title="Toggle new order sound alert"
          >
            <span aria-hidden="true">{soundEnabled ? "🔔" : "🔕"}</span>
            {soundEnabled ? "Sound On" : "Muted"}
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => fetchOrders(false)}>
            Refresh
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card kpi-blue">
          <span className="kpi-label">New</span>
          <span className="kpi-value">{newCount}</span>
        </div>
        <div className="kpi-card kpi-amber">
          <span className="kpi-label">Preparing</span>
          <span className="kpi-value">{preparingCount}</span>
        </div>
        <div className="kpi-card kpi-green">
          <span className="kpi-label">Served</span>
          <span className="kpi-value">{servedCount}</span>
        </div>
      </div>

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

      {loading ? (
        <TicketSkeleton />
      ) : orders.length === 0 ? (
        <div className="card center-box">
          <div className="empty-icon" aria-hidden="true">
            🍳
          </div>
          <p className="empty-title">All caught up!</p>
          <p className="muted small">
            {activeOnly
              ? "No active orders waiting in the kitchen right now."
              : "No orders have been placed yet."}
          </p>
        </div>
      ) : (
        <div className="kitchen-grid">
          {orders.map((order) => {
            const age = formatAge(order.createdAt, nowTs);
            const totalItems = (order.items || []).reduce(
              (sum, oi) => sum + Number(oi.quantity || 0),
              0
            );
            return (
              <div
                key={order.id}
                className={`card kitchen-card status-${order.orderStatus.toLowerCase()}`}
              >
                <div className="kitchen-card-header">
                  <div className="row-gap" style={{ gap: 8 }}>
                    <span className="table-pill">Table {order.tableNumber}</span>
                    <span className="muted small">#{order.id}</span>
                    <span className="item-count-tag">
                      • {totalItems} {totalItems === 1 ? "item" : "items"}
                    </span>
                  </div>
                  <span className={`badge badge-${order.orderStatus.toLowerCase()}`}>
                    {order.orderStatus}
                  </span>
                </div>

                <div className="row-gap" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                  <span className="small muted">
                    {order.customerName || "Guest"}
                    {order.customerPhone ? ` • ${order.customerPhone}` : ""}
                  </span>
                  {age && (
                    <span className={`order-age-pill ${age.urgent && order.orderStatus !== "SERVED" ? "urgent" : ""}`}>
                      {age.label}
                    </span>
                  )}
                </div>

                <div className="order-summary">
                  {order.items?.map((oi) => (
                    <div key={oi.id} className="summary-row">
                      <span>
                        <span className="item-qty-chip">{oi.quantity}×</span>
                        {oi.itemName}
                        {oi.notes ? <div className="note-text">Note: {oi.notes}</div> : null}
                      </span>
                      <span>₹{(Number(oi.price) * oi.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                  <div className="summary-row total-row">
                    <span className="small muted">
                      {order.paymentMethod} •{" "}
                      <strong
                        className={
                          order.paymentStatus === "PAID" ? "text-green" : "text-orange"
                        }
                      >
                        {order.paymentStatus}
                      </strong>
                    </span>
                    <strong>₹{Number(order.totalAmount).toFixed(2)}</strong>
                  </div>
                </div>

                <div className="kitchen-actions">
                  {order.orderStatus === "NEW" && (
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => updateStatus(order.id, { orderStatus: "PREPARING" })}
                    >
                      Start Preparing
                    </button>
                  )}
                  {order.orderStatus !== "SERVED" && order.orderStatus !== "CANCELLED" && (
                    <button
                      className="btn btn-success btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => updateStatus(order.id, { orderStatus: "SERVED" })}
                    >
                      Mark Served
                    </button>
                  )}
                  {auth?.role === "ADMIN" && order.paymentStatus !== "PAID" && (
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => updateStatus(order.id, { paymentStatus: "PAID" })}
                    >
                      Mark Paid
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
