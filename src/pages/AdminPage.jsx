import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api, getAuth } from "../api/client";

export default function AdminPage() {
  const auth = getAuth();
  const restaurantId = auth?.restaurantId;
  const [tab, setTab] = useState("menu");
  const [menu, setMenu] = useState([]);
  const [tables, setTables] = useState([]);
  const [staff, setStaff] = useState([]);
  const [tableCount, setTableCount] = useState(5);
  const [restaurant, setRestaurant] = useState({
    name: "",
    phone: "",
    address: "",
    upiId: "",
  });

  // Menu list filters
  const [menuSearch, setMenuSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("ALL");

  // 2-click delete confirmation IDs
  const [confirmDishId, setConfirmDishId] = useState(null);
  const [confirmStaffId, setConfirmStaffId] = useState(null);

  // Copy feedback for QR links
  const [copiedTableId, setCopiedTableId] = useState(null);

  const [newDish, setNewDish] = useState({
    name: "",
    description: "",
    price: "",
    category: "Mains",
    veg: true,
  });

  const [newStaff, setNewStaff] = useState({
    username: "",
    password: "",
    fullName: "",
    role: "KITCHEN",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    try {
      const [restData, menuData, tableData, staffData] = await Promise.all([
        api.getRestaurant(restaurantId),
        api.getMenu(restaurantId, true),
        api.getTables(restaurantId),
        api.getStaffUsers(restaurantId),
      ]);
      setRestaurant(restData);
      setMenu(menuData);
      setTables(tableData);
      setStaff(staffData);
      if (tableData.length > 0) setTableCount(tableData.length);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  // Auto-dismiss success messages after 4 seconds
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(t);
  }, [message]);

  const outOfStockCount = useMemo(
    () => menu.filter((item) => !item.available).length,
    [menu]
  );

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menu.filter((item) => {
      if (stockFilter === "IN" && !item.available) return false;
      if (stockFilter === "OUT" && item.available) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.category || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [menu, menuSearch, stockFilter]);

  async function handleAddDish(e) {
    e.preventDefault();
    try {
      setError("");
      await api.createMenuItem({
        ...newDish,
        restaurantId,
        price: Number(newDish.price),
        available: true,
      });
      setNewDish({ name: "", description: "", price: "", category: "Mains", veg: true });
      setMessage("Dish added to menu!");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleStock(item) {
    try {
      await api.toggleAvailability(item.id, !item.available);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteDish(id) {
    if (confirmDishId !== id) {
      setConfirmDishId(id);
      return;
    }
    try {
      setConfirmDishId(null);
      await api.deleteMenuItem(id);
      setMessage("Dish removed.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGenerateTables(e) {
    e.preventDefault();
    try {
      const data = await api.generateTables(restaurantId, tableCount);
      setTables(data);
      setMessage(`Generated ${data.length} table QR codes!`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCopyLink(tableId, url) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedTableId(tableId);
      setTimeout(() => setCopiedTableId(null), 1800);
    } catch {
      setError("Could not copy link to clipboard.");
    }
  }

  async function handleSaveRestaurant(e) {
    e.preventDefault();
    try {
      const updated = await api.updateRestaurant(restaurantId, restaurant);
      setRestaurant(updated);
      setMessage("Restaurant details saved!");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    try {
      setError("");
      await api.createStaffUser({ ...newStaff, restaurantId });
      setNewStaff({ username: "", password: "", fullName: "", role: "KITCHEN" });
      setMessage("Staff account created!");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteStaff(id) {
    if (confirmStaffId !== id) {
      setConfirmStaffId(id);
      return;
    }
    try {
      setConfirmStaffId(null);
      await api.deleteStaffUser(id);
      setMessage("Staff account removed.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <div className="page-top no-print">
        <div>
          <h1>{restaurant.name || "Restaurant"} Admin</h1>
          <p className="muted small">
            Manage menu items, table QR codes, staff logins, and restaurant settings.
          </p>
        </div>
        <div className="category-tabs" style={{ marginBottom: 0 }}>
          <button
            className={`tab-btn ${tab === "menu" ? "tab-active" : ""}`}
            onClick={() => setTab("menu")}
          >
            Menu Items <span className="tab-count">{menu.length}</span>
          </button>
          <button
            className={`tab-btn ${tab === "qr" ? "tab-active" : ""}`}
            onClick={() => setTab("qr")}
          >
            Table QR <span className="tab-count">{tables.length}</span>
          </button>
          <button
            className={`tab-btn ${tab === "staff" ? "tab-active" : ""}`}
            onClick={() => setTab("staff")}
          >
            Staff <span className="tab-count">{staff.length}</span>
          </button>
          <button
            className={`tab-btn ${tab === "settings" ? "tab-active" : ""}`}
            onClick={() => setTab("settings")}
          >
            Settings
          </button>
        </div>
      </div>

      <div className="kpi-grid kpi-grid-4 no-print">
        <div className="kpi-card kpi-blue">
          <span className="kpi-label">Menu Dishes</span>
          <span className="kpi-value">{menu.length}</span>
        </div>
        <div className="kpi-card kpi-amber">
          <span className="kpi-label">Out of Stock</span>
          <span className="kpi-value">{outOfStockCount}</span>
        </div>
        <div className="kpi-card kpi-orange">
          <span className="kpi-label">Table QRs</span>
          <span className="kpi-value">{tables.length}</span>
        </div>
        <div className="kpi-card kpi-green">
          <span className="kpi-label">Staff Accounts</span>
          <span className="kpi-value">{staff.length}</span>
        </div>
      </div>

      {message && (
        <div className="alert-success no-print" role="status">
          <span>{message}</span>
          <button
            type="button"
            className="alert-dismiss"
            onClick={() => setMessage("")}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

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

      {tab === "menu" && (
        <div className="admin-split">
          <form className="card sticky-card" onSubmit={handleAddDish}>
            <h3 className="card-title">Add New Dish</h3>
            <p className="card-subtitle">Dishes appear immediately on customer QR menus.</p>

            <div className="field-group">
              <label className="field-label" htmlFor="dish-name">
                Dish Name
              </label>
              <input
                id="dish-name"
                className="input"
                placeholder="e.g. Paneer Butter Masala"
                required
                value={newDish.name}
                onChange={(e) => setNewDish({ ...newDish, name: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="dish-desc">
                Description
              </label>
              <input
                id="dish-desc"
                className="input"
                placeholder="Short appetizing description"
                value={newDish.description}
                onChange={(e) => setNewDish({ ...newDish, description: e.target.value })}
              />
            </div>

            <div className="two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="dish-price">
                  Price (₹)
                </label>
                <input
                  id="dish-price"
                  className="input"
                  type="number"
                  step="0.01"
                  placeholder="249"
                  required
                  value={newDish.price}
                  onChange={(e) => setNewDish({ ...newDish, price: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="dish-category">
                  Category
                </label>
                <input
                  id="dish-category"
                  className="input"
                  placeholder="e.g. Mains"
                  required
                  value={newDish.category}
                  onChange={(e) => setNewDish({ ...newDish, category: e.target.value })}
                />
              </div>
            </div>

            <label className="veg-toggle-plain">
              <input
                type="checkbox"
                checked={newDish.veg}
                onChange={(e) => setNewDish({ ...newDish, veg: e.target.checked })}
              />
              Vegetarian dish
            </label>

            <button type="submit" className="btn btn-primary btn-full">
              + Add Dish
            </button>
          </form>

          <div>
            <div className="toolbar-bar">
              <div className="search-wrap" style={{ maxWidth: 300 }}>
                <span className="search-icon" aria-hidden="true">
                  🔍
                </span>
                <input
                  type="text"
                  className="input search-input"
                  placeholder="Search menu..."
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                />
                {menuSearch && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setMenuSearch("")}
                    aria-label="Clear search"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="chip-row">
                {[
                  { key: "ALL", label: "All" },
                  { key: "IN", label: "In Stock" },
                  { key: "OUT", label: "Out of Stock" },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`filter-chip ${stockFilter === f.key ? "chip-active" : ""}`}
                    onClick={() => setStockFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="menu-list">
              {filteredMenu.length === 0 ? (
                <div className="card center-box">
                  <div className="empty-icon" aria-hidden="true">
                    🍲
                  </div>
                  <p className="empty-title">No matching dishes</p>
                  <p className="muted small">
                    {menu.length === 0
                      ? "Add your first dish using the form."
                      : "Try clearing your search or stock filter."}
                  </p>
                </div>
              ) : (
                filteredMenu.map((item) => (
                  <div
                    key={item.id}
                    className={`card menu-card ${!item.available ? "menu-card-oos" : ""}`}
                  >
                    <div className="menu-card-info">
                      <div className="dish-title-row">
                        <span className={`veg-dot ${item.veg ? "veg" : "non-veg"}`} />
                        <h3>{item.name}</h3>
                        <span className="category-tag">{item.category}</span>
                      </div>
                      {item.description && <p className="dish-desc">{item.description}</p>}
                      <p className="price">₹{Number(item.price).toFixed(2)}</p>
                    </div>
                    <div className="row-gap">
                      <button
                        className={`btn btn-sm ${item.available ? "btn-success" : "btn-outline"}`}
                        onClick={() => handleToggleStock(item)}
                      >
                        {item.available ? "In Stock" : "Out of Stock"}
                      </button>
                      <button
                        className={`btn btn-sm ${
                          confirmDishId === item.id ? "btn-confirm-danger" : "btn-danger"
                        }`}
                        onClick={() => handleDeleteDish(item.id)}
                        onBlur={() => setConfirmDishId(null)}
                      >
                        {confirmDishId === item.id ? "Confirm?" : "Delete"}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "qr" && (
        <div>
          <form className="card qr-toolbar no-print" onSubmit={handleGenerateTables}>
            <div className="row-gap">
              <label className="field-label" htmlFor="table-count" style={{ margin: 0 }}>
                Number of Tables:
              </label>
              <input
                id="table-count"
                type="number"
                min="1"
                max="100"
                className="input input-xs"
                value={tableCount}
                onChange={(e) => setTableCount(Number(e.target.value))}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Generate Tables
              </button>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => window.print()}
            >
              🖨 Print QR Sheet
            </button>
          </form>

          {tables.length === 0 ? (
            <div className="card center-box">
              <div className="empty-icon" aria-hidden="true">
                ▦
              </div>
              <p className="empty-title">No table QR codes generated</p>
              <p className="muted small">
                Choose the number of tables above and click Generate Tables.
              </p>
            </div>
          ) : (
            <div className="qr-grid">
              {tables.map((t) => {
                const url = `${window.location.origin}/order?restaurant=${restaurantId}&table=${t.tableNumber}`;
                const copied = copiedTableId === t.id;
                return (
                  <div key={t.id} className="card qr-card">
                    <span className="table-pill">Table {t.tableNumber}</span>
                    <div className="qr-frame">
                      <QRCodeSVG value={url} size={148} />
                    </div>
                    <p className="small muted" style={{ margin: 0 }}>
                      {restaurant.name || "Scan to view menu & order"}
                    </p>
                    <div className="qr-actions no-print">
                      <button
                        type="button"
                        className={`copy-btn ${copied ? "copied" : ""}`}
                        onClick={() => handleCopyLink(t.id, url)}
                      >
                        {copied ? "✓ Copied!" : "Copy Link"}
                      </button>
                      <a href={url} className="qr-link">
                        Open →
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "staff" && (
        <div className="admin-split">
          <form className="card sticky-card" onSubmit={handleAddStaff}>
            <h3 className="card-title">Create Staff Login</h3>
            <p className="card-subtitle">Assign Kitchen, Cashier, or Admin access.</p>

            <div className="field-group">
              <label className="field-label" htmlFor="staff-name">
                Full Name
              </label>
              <input
                id="staff-name"
                className="input"
                placeholder="e.g. Rahul Sharma"
                value={newStaff.fullName}
                onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="staff-username">
                Username
              </label>
              <input
                id="staff-username"
                className="input"
                placeholder="Unique login username"
                required
                value={newStaff.username}
                onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="staff-password">
                Password
              </label>
              <input
                id="staff-password"
                className="input"
                type="password"
                placeholder="Create a strong password"
                required
                value={newStaff.password}
                onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="staff-role">
                Role
              </label>
              <select
                id="staff-role"
                className="input"
                value={newStaff.role}
                onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
              >
                <option value="KITCHEN">KITCHEN</option>
                <option value="CASHIER">CASHIER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary btn-full">
              + Create Account
            </button>
          </form>

          <div className="menu-list">
            {staff.map((u) => (
              <div key={u.id} className="card menu-card">
                <div>
                  <strong style={{ fontSize: "1rem" }}>
                    {u.fullName || u.username}
                  </strong>
                  <div className="row-gap" style={{ gap: 8, marginTop: 4 }}>
                    <span className="small muted">@{u.username}</span>
                    <span className="badge badge-new">{u.role}</span>
                  </div>
                </div>
                {u.username !== auth?.username && (
                  <button
                    className={`btn btn-sm ${
                      confirmStaffId === u.id ? "btn-confirm-danger" : "btn-danger"
                    }`}
                    onClick={() => handleDeleteStaff(u.id)}
                    onBlur={() => setConfirmStaffId(null)}
                  >
                    {confirmStaffId === u.id ? "Confirm?" : "Remove"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <form className="card narrow" onSubmit={handleSaveRestaurant}>
          <h3 className="card-title">Restaurant Details</h3>
          <p className="card-subtitle">
            Shown on customer menus and used to generate UPI payment QR codes.
          </p>

          <div className="field-group">
            <label className="field-label" htmlFor="rest-name">
              Restaurant Name
            </label>
            <input
              id="rest-name"
              className="input"
              placeholder="Restaurant Name"
              value={restaurant.name || ""}
              onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="rest-phone">
              Phone Number
            </label>
            <input
              id="rest-phone"
              className="input"
              placeholder="Phone"
              value={restaurant.phone || ""}
              onChange={(e) => setRestaurant({ ...restaurant, phone: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="rest-address">
              Address
            </label>
            <input
              id="rest-address"
              className="input"
              placeholder="Address"
              value={restaurant.address || ""}
              onChange={(e) => setRestaurant({ ...restaurant, address: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="rest-upi">
              UPI ID
            </label>
            <input
              id="rest-upi"
              className="input"
              placeholder="e.g. mycafe@okaxis"
              value={restaurant.upiId || ""}
              onChange={(e) => setRestaurant({ ...restaurant, upiId: e.target.value })}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Save Details
          </button>
        </form>
      )}
    </div>
  );
}
