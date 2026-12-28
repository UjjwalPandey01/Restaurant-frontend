import { useEffect, useMemo, useState } from "react";
import { api, getAuth } from "../api/client";

function BillSkeleton() {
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
          <div className="skeleton" style={{ height: 42, marginTop: 8 }} />
        </div>
      ))}
    </div>
  );
}

export default function CashierPage() {
  const auth = getAuth();
  const restaurantId = auth?.restaurantId;
  const [orders, setOrders] = useState([]);
  const [unpaidOnly, setUnpaidOnly] = useState(true);
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState(null);
  const [error, setError] = useState("");

  async function fetchOrders(isInitial = false) {
    try {
      if (isInitial) setLoading(true);
      const data = await api.getOrders(restaurantId, false);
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

  const unpaidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === "PENDING"),
    [orders]
  );

  const displayed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (unpaidOnly && o.paymentStatus !== "PENDING") return false;
      if (methodFilter !== "ALL" && o.paymentMethod !== methodFilter) return false;
      if (q) {
        const hay = `table ${o.tableNumber} #${o.id} ${o.customerName || ""} ${
          o.customerPhone || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, unpaidOnly, methodFilter, search]);

  const paidTotal = orders
    .filter((o) => o.paymentStatus === "PAID")
    .reduce((sum, o) => sum + Number(o.totalAmount), 0);

  const pendingTotal = unpaidOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0);

  return (
    <div className="container">
      <div className="page-top no-print">
        <div>
          <h1>Cashier Billing Desk</h1>
          <div className="live-indicator">
            <span className="live-dot" aria-hidden="true" />
            <span>
              Live • Synced every 5s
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
              className={`seg-btn ${unpaidOnly ? "seg-active" : ""}`}
              onClick={() => setUnpaidOnly(true)}
            >
              Unpaid ({unpaidOrders.length})
            </button>
            <button
              type="button"
              className={`seg-btn ${!unpaidOnly ? "seg-active" : ""}`}
              onClick={() => setUnpaidOnly(false)}
            >
              All ({orders.length})
            </button>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => fetchOrders(false)}>
            Refresh
          </button>
        </div>
      </div>

      <div className="kpi-grid no-print">
        <div className="kpi-card kpi-green">
          <span className="kpi-label">Collected</span>
          <span className="kpi-value text-green">₹{paidTotal.toFixed(2)}</span>
        </div>
        <div className="kpi-card kpi-orange">
          <span className="kpi-label">Pending Amount</span>
          <span className="kpi-value text-orange">₹{pendingTotal.toFixed(2)}</span>
        </div>
        <div className="kpi-card kpi-amber">
          <span className="kpi-label">Unpaid Bills</span>
          <span className="kpi-value">{unpaidOrders.length}</span>
        </div>
      </div>

      <div className="toolbar-bar no-print">
        <div className="search-wrap" style={{ maxWidth: 340 }}>
          <span className="search-icon" aria-hidden="true">
            🔍
          </span>
          <input
            type="text"
            className="input search-input"
            placeholder="Search table, order #, or customer..."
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

        <div className="chip-row">
          {["ALL", "COUNTER", "UPI", "CARD"].map((method) => (
            <button
              key={method}
              type="button"
              className={`filter-chip ${methodFilter === method ? "chip-active" : ""}`}
              onClick={() => setMethodFilter(method)}
            >
              {method === "ALL" ? "All Methods" : method}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert-error no-print" role="alert">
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
        <BillSkeleton />
      ) : displayed.length === 0 ? (
        <div className="card center-box">
          <div className="empty-icon" aria-hidden="true">
            🧾
          </div>
          <p className="empty-title">No matching bills</p>
          <p className="muted small" style={{ marginBottom: 14 }}>
            {search || methodFilter !== "ALL"
              ? "Try clearing your search or payment method filter."
              : unpaidOnly
                ? "Every table bill has been settled."
                : "No bills have been generated yet."}
          </p>
          {(search || methodFilter !== "ALL") && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSearch("");
                setMethodFilter("ALL");
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="kitchen-grid">
          {displayed.map((order) => (
            <div
              key={order.id}
              className={`card kitchen-card status-${order.orderStatus.toLowerCase()}`}
            >
              <div className="kitchen-card-header">
                <div className="row-gap" style={{ gap: 8 }}>
                  <span className="table-pill">Table {order.tableNumber}</span>
                  <span className="muted small">#{order.id}</span>
                </div>
                <span className={`badge badge-${order.orderStatus.toLowerCase()}`}>
                  {order.orderStatus}
                </span>
              </div>

              {(order.customerName || order.customerPhone) && (
                <p className="small muted" style={{ marginTop: 0 }}>
                  {order.customerName || "Guest"}
                  {order.customerPhone ? ` • ${order.customerPhone}` : ""}
                </p>
              )}

              <div className="order-summary">
                {order.items?.map((oi) => (
                  <div key={oi.id} className="summary-row">
                    <span>
                      <span className="item-qty-chip">{oi.quantity}×</span>
                      {oi.itemName}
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

              {order.paymentStatus !== "PAID" && (
                <div className="kitchen-actions no-print">
                  <button
                    className="btn btn-success btn-full"
                    onClick={() => markPaid(order.id)}
                  >
                    Mark Paid • ₹{Number(order.totalAmount).toFixed(2)}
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
