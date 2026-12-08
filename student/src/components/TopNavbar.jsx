import React, { useState, useRef, useEffect } from "react";
import {
  Menu,
  Settings,
  User,
  LogOut,
  Bell,
  ShieldCheck,
  UserCheck,
  Sun,
  Moon,
  Laptop,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNavigate, Link } from "react-router-dom";

const TopNavbar = ({ onToggleSidebar, sidebarOpen = true }) => {
  const { student, logout } = useAuth();
  const { theme, toggleTheme, isDark } = useTheme();
  const navigate = useNavigate();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [settingsDropdownOpen, setSettingsDropdownOpen] = useState(false);

  const userDropdownRef = useRef(null);
  const settingsDropdownRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
      if (settingsDropdownRef.current && !settingsDropdownRef.current.contains(e.target)) {
        setSettingsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setUserDropdownOpen(false);
    setSettingsDropdownOpen(false);
    await logout();
    navigate("/login");
  };

  const displayName = student?.name || "Student";

  return (
    <header className="top-navbar">
      {/* Left: Hamburger & Brand Title */}
      <div className="top-navbar-left">
           <div
          className={`topbar-logo-area ${sidebarOpen ? "expanded" : "collapsed"}`}
          style={{
            padding: 0,
            overflow: "hidden",
            backgroundColor: "#ffffff",
          }}
        >
          <img
            src="/assets/logopahal.jpg.jpeg"
            alt="Pahal Design"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              display: "block",
              transform: sidebarOpen ? "scale(1.45)" : "scale(1.25)",
              transformOrigin: "center center",
            }}
          />
        </div>
        <button
          type="button"
          className="top-navbar-menu-btn"
          onClick={onToggleSidebar}
          aria-label="Toggle menu"
          title="Toggle Navigation"
        >
          <Menu size={18} />
        </button>
        <span className="top-navbar-brand-title">Student Panel</span>
      </div>

      {/* Right: Theme Toggle, Settings & User Profile Pill */}
      <div className="top-navbar-right">
        {/* Quick Theme Toggle Button (Light / Dark) */}
        <button
          type="button"
          className="top-navbar-icon-btn theme-toggle-btn"
          onClick={toggleTheme}
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label="Toggle Theme Mode"
        >
          {isDark ? (
            <Sun size={17} style={{ color: "#facc15" }} />
          ) : (
            <Moon size={17} style={{ color: "#cbd5e1" }} />
          )}
        </button>

        {/* Settings Gear Dropdown */}
        <div className="top-navbar-dropdown-wrap" ref={settingsDropdownRef}>
          <button
            type="button"
            className={`top-navbar-icon-btn ${settingsDropdownOpen ? "active" : ""}`}
            onClick={() => {
              setSettingsDropdownOpen((prev) => !prev);
              setUserDropdownOpen(false);
            }}
            title="Settings & Theme"
            aria-label="Settings"
          >
            <Settings size={18} />
          </button>

          {settingsDropdownOpen && (
            <div className="top-navbar-dropdown-menu">
              <div className="top-navbar-dropdown-header">
                <div className="dropdown-user-name">Account & Preferences</div>
                <div className="dropdown-user-id">Manage portal settings</div>
              </div>

              {/* Theme Switch Item */}
              <button
                type="button"
                className="top-navbar-dropdown-item"
                onClick={() => {
                  toggleTheme();
                  setSettingsDropdownOpen(false);
                }}
              >
                {isDark ? <Sun size={15} style={{ color: "#facc15" }} /> : <Moon size={15} />}
                <span>Theme: {isDark ? "Dark (Click for Light)" : "Light (Click for Dark)"}</span>
              </button>

              <Link
                to="/profile"
                className="top-navbar-dropdown-item"
                onClick={() => setSettingsDropdownOpen(false)}
              >
                <User size={15} />
                <span>My Profile</span>
              </Link>
              <Link
                to="/announcements"
                className="top-navbar-dropdown-item"
                onClick={() => setSettingsDropdownOpen(false)}
              >
                <Bell size={15} />
                <span>Announcements</span>
              </Link>
              <div className="top-navbar-dropdown-divider" />
              <button
                type="button"
                className="top-navbar-dropdown-item danger"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>

        {/* User Avatar + Name (e.g. (👤) Shivam Gupta) */}
        <div className="top-navbar-dropdown-wrap" ref={userDropdownRef}>
          <button
            type="button"
            className={`top-navbar-user-btn ${userDropdownOpen ? "active" : ""}`}
            onClick={() => {
              setUserDropdownOpen((prev) => !prev);
              setSettingsDropdownOpen(false);
            }}
            title="User Account"
          >
            <div className="top-navbar-user-avatar">
              <User size={16} />
            </div>
            <span className="top-navbar-user-name">{displayName}</span>
          </button>

          {userDropdownOpen && (
            <div className="top-navbar-dropdown-menu">
              <div className="top-navbar-dropdown-header">
                <div className="dropdown-user-name">{displayName}</div>
                <div className="dropdown-user-id">
                  ID: {student?.student_id || student?.mobile || "Active"}
                </div>
              </div>

              {/* Quick Theme Switch */}
              <button
                type="button"
                className="top-navbar-dropdown-item"
                onClick={() => {
                  toggleTheme();
                  setUserDropdownOpen(false);
                }}
              >
                {isDark ? <Sun size={15} style={{ color: "#facc15" }} /> : <Moon size={15} />}
                <span>Mode: {isDark ? "Dark Mode" : "Light Mode"}</span>
              </button>

              <Link
                to="/profile"
                className="top-navbar-dropdown-item"
                onClick={() => setUserDropdownOpen(false)}
              >
                <UserCheck size={15} />
                <span>My Profile & Credentials</span>
              </Link>
              <Link
                to="/support"
                className="top-navbar-dropdown-item"
                onClick={() => setUserDropdownOpen(false)}
              >
                <ShieldCheck size={15} />
                <span>Help & Academic Support</span>
              </Link>
              <div className="top-navbar-dropdown-divider" />
              <button
                type="button"
                className="top-navbar-dropdown-item danger"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default TopNavbar;
