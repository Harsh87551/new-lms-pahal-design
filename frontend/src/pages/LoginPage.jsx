import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import "./Login.css";
const LoginPage = () => {
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [stayLogin, setStayLogin] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!contact || !password) {
      setError("Please enter your mobile number, email, or username, and password.");
      return;
    }
    setLoading(true);
    try {
      const loggedInUser = await login(contact, password, stayLogin);
      const targetRoute = getUserMainLandingRoute(loggedInUser);
      navigate(targetRoute);
    } catch (err) {
      const msg =
        err?.response?.data?.message || "Login failed. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="login-root">
      <div className="login-bg">
        <div className="login-blob blob1" />
        <div className="login-blob blob2" />
        <div className="login-blob blob3" />
      </div>
      <div className="login-card">
        <div className="login-logo">
          <span className="logo-pd">PD</span>
        </div>
        <h1 className="login-brand">PAHAL DESIGN LMS</h1>
        <p className="login-subtitle">LOGIN NOW</p>

        <form onSubmit={handleSubmit} className="login-form">
          {error && <div className="login-error">{error}</div>}

          <div className="login-field">
            <span className="field-icon">👤</span>
            <input
              id="contact"
              type="text"
              placeholder="Mobile, Email or Username"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              autoComplete="username"
            />
          </div>

          <div className="login-field">
            <span className="field-icon">🔒</span>
            <input
              id="password"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <div className="login-options">
            <label className="stay-login">
              <input
                type="checkbox"
                id="stayLogin"
                checked={stayLogin}
                onChange={(e) => setStayLogin(e.target.checked)}
              />
              <span className="checkmark" />
              Stay Login
            </label>
          </div>

          <button
            type="submit"
            id="loginBtn"
            className={`login-btn${loading ? " loading" : ""}`}
            disabled={loading}
          >
            {loading ? <span className="btn-spinner" /> : "Login"}
          </button>

          <a href="#forgot" className="forgot-link">
            Forgot Your password?
          </a>
        </form>
      </div>
    </div>
  );
};
export default LoginPage;
