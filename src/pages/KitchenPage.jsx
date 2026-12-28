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

export default function KitchenPage() {
  const auth = getAuth();
  const restaurantId = auth?.restaurantId;
  const [orders, setOrders] = useState([]);
  const [activeOnly, setActiveOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const prevCountRef = useRef(0);

  async function fetchOrders(isInitial = false) {
    try {
      if (isInitial) setLoading(true);
      const data = await api.getOrders(restaurantId, activeOnly);
      if (!isInitial && data.length > prevCountRef.current) {
        playChime();
      }
      prevCountRef.current = data.length;
      setOrders(data);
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
    return () => clearInterval(interval);
  }, [activeOnly]);

  async function updateStatus(orderId, patch) {
    try {
      await api.updateOrderStatus(orderId, patch);
      fetchOrders(false);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <div className="page-top">
        <div>
          <h1>Kitchen Live Orders</h1>
          <p className="muted">Auto-refreshes every 5 seconds</p>
        </div>
        <div className="row-gap">
          <label className="veg-toggle">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
            />
            Active Only (NEW / PREPARING)
          </label>
          <button className="btn btn-outline" onClick={() => fetchOrders(false)}>
            Refresh Now
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <p>Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="card center-box">
          <p className="muted">No orders right now.</p>
        </div>
      ) : (
        <div className="kitchen-grid">
          {orders.map((order) => (
            <div key={order.id} className="card kitchen-card">
              <div className="kitchen-card-header">
                <div>
                  <span className="table-pill">Table {order.tableNumber}</span>
                  <span className="muted small"> • Order #{order.id}</span>
                </div>
                <span className={`badge badge-${order.orderStatus.toLowerCase()}`}>
                  {order.orderStatus}
                </span>
              </div>

              {(order.customerName || order.customerPhone) && (
                <p className="small muted">
                  Customer: {order.customerName || "Guest"}{" "}
                  {order.customerPhone ? `(${order.customerPhone})` : ""}
                </p>
              )}

              <div className="order-summary">
                {order.items?.map((oi) => (
                  <div key={oi.id} className="summary-row">
                    <span>
                      <strong>{oi.quantity}×</strong> {oi.itemName}
                      {oi.notes ? <div className="note-text">Note: {oi.notes}</div> : null}
                    </span>
                    <span>₹{(Number(oi.price) * oi.quantity).toFixed(2)}</span>
                  </div>
                ))}
                <div className="summary-row total-row">
                  <span>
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
                    onClick={() => updateStatus(order.id, { orderStatus: "PREPARING" })}
                  >
                    Start Preparing
                  </button>
                )}
                {order.orderStatus !== "SERVED" && order.orderStatus !== "CANCELLED" && (
                  <button
                    className="btn btn-success btn-sm"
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
          ))}
        </div>
      )}
    </div>
  );
}
