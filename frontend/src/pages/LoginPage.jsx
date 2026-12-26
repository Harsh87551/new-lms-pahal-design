import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { authAPI } from "../services/api";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import "./Login.css";

const LoginPage = () => {
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [stayLogin, setStayLogin] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Forgot Password flow: 'login' | 'verify' | 'reset'
  const [mode, setMode] = useState("login");
  const [fpIdentifier, setFpIdentifier] = useState("");
  const [fpVerifyValue, setFpVerifyValue] = useState("");
  const [fpResetToken, setFpResetToken] = useState("");
  const [fpUserName, setFpUserName] = useState("");
  const [fpNewPassword, setFpNewPassword] = useState("");
  const [fpConfirmPassword, setFpConfirmPassword] = useState("");

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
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
        err?.response?.data?.message ||
        (err?.code === "ERR_NETWORK" ? "Cannot reach server. Please check your connection or backend service." : null) ||
        "Login failed. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const openForgotMode = (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setFpIdentifier(contact || "");
    setFpVerifyValue("");
    setFpResetToken("");
    setFpUserName("");
    setFpNewPassword("");
    setFpConfirmPassword("");
    setMode("verify");
  };

  const handleVerifyAccount = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    if (!fpIdentifier.trim() || !fpVerifyValue.trim()) {
      setError("Please enter both your registered mobile/email and verification detail.");
      return;
    }
    setLoading(true);
    try {
      const res = await authAPI.forgotPasswordVerify(fpIdentifier.trim(), fpVerifyValue.trim());
      if (res.data?.success && res.data?.resetToken) {
        setFpResetToken(res.data.resetToken);
        setFpUserName(res.data.userName || "");
        setMode("reset");
      } else {
        setError(res.data?.message || "Account verification failed.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Could not verify account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    if (!fpNewPassword || fpNewPassword.length < 4) {
      setError("New password must be at least 4 characters.");
      return;
    }
    if (fpNewPassword !== fpConfirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await authAPI.resetPassword(fpResetToken, fpNewPassword);
      if (res.data?.success) {
        setContact(fpIdentifier.trim());
        setPassword("");
        setMode("login");
        setSuccessMsg(res.data.message || "Password reset successfully! Please login.");
      } else {
        setError(res.data?.message || "Password reset failed.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Could not reset password. Please try again.");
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
        <p className="login-subtitle">
          {mode === "login"
            ? "LOGIN NOW"
            : mode === "verify"
              ? "FORGOT PASSWORD"
              : "SET NEW PASSWORD"}
        </p>

        {mode === "login" && (
          <form onSubmit={handleSubmit} className="login-form">
            {error && <div className="login-error">{error}</div>}
            {successMsg && (
              <div
                style={{
                  background: "#ecfdf5",
                  color: "#047857",
                  border: "1px solid #a7f3d0",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  fontWeight: 600,
                  marginBottom: "12px",
                  textAlign: "center",
                }}
              >
                {successMsg}
              </div>
            )}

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

            <a href="#forgot" className="forgot-link" onClick={openForgotMode}>
              Forgot Your password?
            </a>
          </form>
        )}

        {mode === "verify" && (
          <form onSubmit={handleVerifyAccount} className="login-form">
            {error && <div className="login-error">{error}</div>}
            <div className="login-field">
              <span className="field-icon">👤</span>
              <input
                type="text"
                placeholder="Registered Mobile or Email"
                value={fpIdentifier}
                onChange={(e) => setFpIdentifier(e.target.value)}
              />
            </div>

            <div className="login-field">
              <span className="field-icon">✓</span>
              <input
                type="text"
                placeholder="Verify Email, Mobile or Full Name"
                value={fpVerifyValue}
                onChange={(e) => setFpVerifyValue(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className={`login-btn${loading ? " loading" : ""}`}
              disabled={loading}
            >
              {loading ? <span className="btn-spinner" /> : "Verify Account"}
            </button>

            <a
              href="#login"
              className="forgot-link"
              onClick={(e) => {
                e.preventDefault();
                setError("");
                setMode("login");
              }}
            >
              Back to Login
            </a>
          </form>
        )}

        {mode === "reset" && (
          <form onSubmit={handleResetPassword} className="login-form">
            {error && <div className="login-error">{error}</div>}
            {fpUserName && (
              <div style={{ fontSize: "13px", color: "#475569", marginBottom: "10px", textAlign: "center", fontWeight: 600 }}>
                Account: {fpUserName}
              </div>
            )}
            <div className="login-field">
              <span className="field-icon">🔒</span>
              <input
                type="password"
                placeholder="New Password"
                value={fpNewPassword}
                onChange={(e) => setFpNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>

            <div className="login-field">
              <span className="field-icon">🔒</span>
              <input
                type="password"
                placeholder="Confirm New Password"
                value={fpConfirmPassword}
                onChange={(e) => setFpConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>

            <button
              type="submit"
              className={`login-btn${loading ? " loading" : ""}`}
              disabled={loading}
            >
              {loading ? <span className="btn-spinner" /> : "Reset Password"}
            </button>

            <a
              href="#login"
              className="forgot-link"
              onClick={(e) => {
                e.preventDefault();
                setError("");
                setMode("login");
              }}
            >
              Back to Login
            </a>
          </form>
        )}
      </div>
    </div>
  );
};
export default LoginPage;
