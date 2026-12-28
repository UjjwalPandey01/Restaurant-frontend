import { useEffect, useState } from "react";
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
      setMessage("Dish added!");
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
    try {
      await api.deleteMenuItem(id);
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
    try {
      await api.deleteStaffUser(id);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <div className="page-top">
        <h1>Owner Admin — {restaurant.name || "Restaurant"}</h1>
        <div className="category-tabs">
          <button
            className={`tab-btn ${tab === "menu" ? "tab-active" : ""}`}
            onClick={() => setTab("menu")}
          >
            Menu Items
          </button>
          <button
            className={`tab-btn ${tab === "qr" ? "tab-active" : ""}`}
            onClick={() => setTab("qr")}
          >
            Table QR Codes
          </button>
          <button
            className={`tab-btn ${tab === "staff" ? "tab-active" : ""}`}
            onClick={() => setTab("staff")}
          >
            Staff Accounts
          </button>
          <button
            className={`tab-btn ${tab === "settings" ? "tab-active" : ""}`}
            onClick={() => setTab("settings")}
          >
            Restaurant Info
          </button>
        </div>
      </div>

      {message && <div className="alert-success">{message}</div>}
      {error && <div className="alert-error">{error}</div>}

      {tab === "menu" && (
        <div className="admin-split">
          <form className="card" onSubmit={handleAddDish}>
            <h3>Add New Dish</h3>
            <input
              className="input"
              placeholder="Dish Name"
              required
              value={newDish.name}
              onChange={(e) => setNewDish({ ...newDish, name: e.target.value })}
            />
            <input
              className="input"
              placeholder="Description"
              value={newDish.description}
              onChange={(e) => setNewDish({ ...newDish, description: e.target.value })}
            />
            <div className="two-col">
              <input
                className="input"
                type="number"
                step="0.01"
                placeholder="Price (₹)"
                required
                value={newDish.price}
                onChange={(e) => setNewDish({ ...newDish, price: e.target.value })}
              />
              <input
                className="input"
                placeholder="Category (e.g. Mains)"
                required
                value={newDish.category}
                onChange={(e) => setNewDish({ ...newDish, category: e.target.value })}
              />
            </div>
            <label className="veg-toggle">
              <input
                type="checkbox"
                checked={newDish.veg}
                onChange={(e) => setNewDish({ ...newDish, veg: e.target.checked })}
              />
              Vegetarian
            </label>
            <button type="submit" className="btn btn-primary">
              Add Dish
            </button>
          </form>

          <div className="menu-list">
            {menu.map((item) => (
              <div key={item.id} className="card menu-card">
                <div>
                  <div className="dish-title-row">
                    <span className={`veg-dot ${item.veg ? "veg" : "non-veg"}`} />
                    <strong>{item.name}</strong>
                    <span className="muted small">({item.category})</span>
                  </div>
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
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteDish(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "qr" && (
        <div>
          <form className="card row-gap no-print" onSubmit={handleGenerateTables}>
            <label>Number of Tables:</label>
            <input
              type="number"
              min="1"
              max="100"
              className="input input-xs"
              value={tableCount}
              onChange={(e) => setTableCount(Number(e.target.value))}
            />
            <button type="submit" className="btn btn-primary">
              Generate Tables
            </button>
            <button type="button" className="btn btn-outline" onClick={() => window.print()}>
              Print QR Sheet
            </button>
          </form>

          <div className="qr-grid">
            {tables.map((t) => {
              const url = `${window.location.origin}/order?restaurant=${restaurantId}&table=${t.tableNumber}`;
              return (
                <div key={t.id} className="card qr-card">
                  <h3>Table {t.tableNumber}</h3>
                  <QRCodeSVG value={url} size={150} />
                  <p className="small muted">Scan to view menu & order</p>
                  <a href={url} className="small no-print">
                    Open Table {t.tableNumber} Link
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "staff" && (
        <div className="admin-split">
          <form className="card" onSubmit={handleAddStaff}>
            <h3>Create Staff Login</h3>
            <input
              className="input"
              placeholder="Full Name"
              value={newStaff.fullName}
              onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })}
            />
            <input
              className="input"
              placeholder="Username"
              required
              value={newStaff.username}
              onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
            />
            <input
              className="input"
              type="password"
              placeholder="Password"
              required
              value={newStaff.password}
              onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
            />
            <select
              className="input"
              value={newStaff.role}
              onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
            >
              <option value="KITCHEN">KITCHEN</option>
              <option value="CASHIER">CASHIER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <button type="submit" className="btn btn-primary">
              Create Account
            </button>
          </form>

          <div className="menu-list">
            {staff.map((u) => (
              <div key={u.id} className="card menu-card">
                <div>
                  <strong>{u.fullName || u.username}</strong>
                  <div className="small muted">
                    @{u.username} • <span className="badge badge-new">{u.role}</span>
                  </div>
                </div>
                {u.username !== auth?.username && (
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteStaff(u.id)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <form className="card narrow" onSubmit={handleSaveRestaurant}>
          <h3>Restaurant Details</h3>
          <input
            className="input"
            placeholder="Restaurant Name"
            value={restaurant.name || ""}
            onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
          />
          <input
            className="input"
            placeholder="Phone"
            value={restaurant.phone || ""}
            onChange={(e) => setRestaurant({ ...restaurant, phone: e.target.value })}
          />
          <input
            className="input"
            placeholder="Address"
            value={restaurant.address || ""}
            onChange={(e) => setRestaurant({ ...restaurant, address: e.target.value })}
          />
          <input
            className="input"
            placeholder="UPI ID (e.g. mycafe@okaxis)"
            value={restaurant.upiId || ""}
            onChange={(e) => setRestaurant({ ...restaurant, upiId: e.target.value })}
          />
          <button type="submit" className="btn btn-primary">
            Save Details
          </button>
        </form>
      )}
    </div>
  );
}
