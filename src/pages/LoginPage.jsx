import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../api/client";

export default function LoginPage({ onLogin }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setLoading(true);
      setError("");
      const data = await api.login(username, password);
      setAuth(data);
      if (onLogin) onLogin(data);

      if (data.role === "ADMIN") navigate("/admin");
      else if (data.role === "CASHIER") navigate("/cashier");
      else navigate("/kitchen");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container narrow">
      <div className="card">
        <h2>Staff Login</h2>
        <p className="muted small">
          Sign in as Admin, Cashier, or Kitchen staff. (Customers do not need to log in.)
        </p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <input
            className="input"
            placeholder="Username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <input
            className="input"
            type="password"
            placeholder="Password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <div className="demo-box">
          <strong>Demo Logins:</strong>
          <div className="small muted">Admin: <code>admin</code> / <code>admin123</code></div>
          <div className="small muted">Cashier: <code>cashier</code> / <code>cashier123</code></div>
          <div className="small muted">Kitchen: <code>kitchen</code> / <code>kitchen123</code></div>
        </div>
      </div>
    </div>
  );
}
