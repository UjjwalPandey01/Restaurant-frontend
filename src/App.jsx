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

function homePathForRole(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "CASHIER") return "/cashier";
  return "/kitchen";
}

function ProtectedRoute({ auth, allowedRoles, children }) {
  if (!auth) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(auth.role)) {
    return <Navigate to={homePathForRole(auth.role)} replace />;
  }
  return children;
}

function TopNav({ auth, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Keep customer QR menu completely clean without any staff navbar
  if (location.pathname === "/order") {
    return null;
  }

  function handleLogout() {
    clearAuth();
    onLogout();
    navigate("/login");
  }

  const displayName = auth?.fullName || auth?.username || "";
  const initials = displayName ? displayName.slice(0, 1).toUpperCase() : "U";

  return (
    <nav className="topnav no-print">
      <div className="topnav-inner">
        <Link to={auth ? homePathForRole(auth.role) : "/login"} className="brand-group">
          <span className="brand-mark" aria-hidden="true">
            🍽
          </span>
          <span className="brand">QR Dine</span>
        </Link>

        {auth?.role === "ADMIN" && (
          <div className="nav-center-links">
            <Link
              to="/admin"
              className={`nav-pill ${location.pathname === "/admin" ? "nav-active" : ""}`}
            >
              Admin
            </Link>
            <Link
              to="/kitchen"
              className={`nav-pill ${location.pathname === "/kitchen" ? "nav-active" : ""}`}
            >
              Kitchen
            </Link>
            <Link
              to="/cashier"
              className={`nav-pill ${location.pathname === "/cashier" ? "nav-active" : ""}`}
            >
              Cashier
            </Link>
          </div>
        )}

        {auth && (
          <div className="nav-links">
            <div className="user-chip">
              <span className="user-avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="user-meta">
                <span className="user-meta-name">{displayName}</span>
                <span className="role-chip">{auth.role}</span>
              </span>
            </div>
            <button className="btn-nav-logout" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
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
        <Route
          path="/"
          element={
            <Navigate to={auth ? homePathForRole(auth.role) : "/login"} replace />
          }
        />
        <Route path="/order" element={<CustomerOrderPage />} />
        <Route
          path="/login"
          element={
            auth ? (
              <Navigate to={homePathForRole(auth.role)} replace />
            ) : (
              <LoginPage onLogin={setAuthState} />
            )
          }
        />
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
