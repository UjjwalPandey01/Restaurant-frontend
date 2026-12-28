import { useEffect, useState } from "react";
import { api, getAuth } from "../api/client";

export default function CashierPage() {
  const auth = getAuth();
  const restaurantId = auth?.restaurantId;
  const [orders, setOrders] = useState([]);
  const [unpaidOnly, setUnpaidOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchOrders(isInitial = false) {
    try {
      if (isInitial) setLoading(true);
      const data = await api.getOrders(restaurantId, false);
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
    const timer = setInterval(() => fetchOrders(false), 5000);
    return () => clearInterval(timer);
  }, []);

  async function markPaid(orderId) {
    try {
      await api.updateOrderStatus(orderId, { paymentStatus: "PAID" });
      fetchOrders(false);
    } catch (err) {
      setError(err.message);
    }
  }

  const displayed = unpaidOnly
    ? orders.filter((o) => o.paymentStatus === "PENDING")
    : orders;

  const paidTotal = orders
    .filter((o) => o.paymentStatus === "PAID")
    .reduce((sum, o) => sum + Number(o.totalAmount), 0);

  const pendingTotal = orders
    .filter((o) => o.paymentStatus === "PENDING")
    .reduce((sum, o) => sum + Number(o.totalAmount), 0);

  return (
    <div className="container">
      <div className="page-top">
        <div>
          <h1>Cashier Billing Desk</h1>
          <p className="muted">
            Collected: <strong className="text-green">₹{paidTotal.toFixed(2)}</strong> •
            Pending: <strong className="text-orange">₹{pendingTotal.toFixed(2)}</strong>
          </p>
        </div>
        <div className="row-gap">
          <label className="veg-toggle">
            <input
              type="checkbox"
              checked={unpaidOnly}
              onChange={(e) => setUnpaidOnly(e.target.checked)}
            />
            Unpaid Bills Only
          </label>
          <button className="btn btn-outline" onClick={() => fetchOrders(false)}>
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <p>Loading bills...</p>
      ) : displayed.length === 0 ? (
        <div className="card center-box">
          <p className="muted">No matching bills.</p>
        </div>
      ) : (
        <div className="kitchen-grid">
          {displayed.map((order) => (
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

              {order.paymentStatus !== "PAID" && (
                <div className="kitchen-actions">
                  <button
                    className="btn btn-success btn-sm btn-full"
                    onClick={() => markPaid(order.id)}
                  >
                    Mark Paid (₹{Number(order.totalAmount).toFixed(2)})
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
