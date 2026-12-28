import { useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { clearAuth, getAuth } from "./api/client";
import CustomerOrderPage from "./pages/CustomerOrderPage.jsx";
import KitchenPage from "./pages/KitchenPage.jsx";
import CashierPage from "./pages/CashierPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";

function ProtectedRoute({ auth, allowedRoles, children }) {
  if (!auth) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(auth.role)) {
    return (
      <div className="container narrow">
        <div className="card center-box">
          <h3>Access Denied</h3>
          <p className="muted">
            Your role (<strong>{auth.role}</strong>) does not have access to this page.
          </p>
          <Link to="/login" className="btn btn-outline">
            Switch Account
          </Link>
        </div>
      </div>
    );
  }
  return children;
}

function TopNav({ auth, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();

  function handleLogout() {
    clearAuth();
    onLogout();
    navigate("/login");
  }

  return (
    <nav className="topnav no-print">
      <div className="topnav-inner">
        <span className="brand">QR Dine</span>
        <div className="nav-links">
          {auth?.restaurantId && (
            <Link
              to={`/order?restaurant=${auth.restaurantId}&table=1`}
              className={location.pathname === "/order" ? "nav-active" : ""}
            >
              Customer Menu
            </Link>
          )}

          {(!auth || auth.role === "ADMIN" || auth.role === "KITCHEN") && (
            <Link
              to="/kitchen"
              className={location.pathname === "/kitchen" ? "nav-active" : ""}
            >
              Kitchen
            </Link>
          )}

          {(!auth || auth.role === "ADMIN" || auth.role === "CASHIER") && (
            <Link
              to="/cashier"
              className={location.pathname === "/cashier" ? "nav-active" : ""}
            >
              Cashier
            </Link>
          )}

          {(!auth || auth.role === "ADMIN") && (
            <Link
              to="/admin"
              className={location.pathname === "/admin" ? "nav-active" : ""}
            >
              Owner Admin
            </Link>
          )}

          {auth ? (
            <button className="btn-nav-logout" onClick={handleLogout}>
              Logout ({auth.username} • {auth.role})
            </button>
          ) : (
            <Link
              to="/login"
              className={location.pathname === "/login" ? "nav-active" : ""}
            >
              Staff Login
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}

export default function App() {
  const [auth, setAuthState] = useState(() => getAuth());

  return (
    <BrowserRouter>
      <TopNav auth={auth} onLogout={() => setAuthState(null)} />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/order" element={<CustomerOrderPage />} />
        <Route path="/login" element={<LoginPage onLogin={setAuthState} />} />
        <Route
          path="/kitchen"
          element={
            <ProtectedRoute auth={auth} allowedRoles={["ADMIN", "KITCHEN"]}>
              <KitchenPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cashier"
          element={
            <ProtectedRoute auth={auth} allowedRoles={["ADMIN", "CASHIER"]}>
              <CashierPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute auth={auth} allowedRoles={["ADMIN"]}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
