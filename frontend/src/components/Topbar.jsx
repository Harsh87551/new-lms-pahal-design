import { useState, useRef, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Menu,
  Settings as SettingsIcon,
  User,
  KeyRound,
  LogOut,
  Globe,
  Layers,
  ListTree,
  ChevronDown,
  ShieldCheck,
  Building2,
  Sparkles,
  FileText,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { lmsAPI } from "../services/api";
import "../pages/Dashboard.css";
const Topbar = ({ onMenuClick, sidebarOpen = true }) => {
  const { user, isImpersonating, stopImpersonation, logout } = useAuth();
  const userName = user?.name || "Shiv Anand";
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const settingsRef = useRef(null);
  const profileRef = useRef(null);
  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setSettingsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    if (settingsOpen || profileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [settingsOpen, profileOpen]);
  const handleLogout = async () => {
    setProfileOpen(false);
    setSettingsOpen(false);
    await logout();
    navigate("/login");
  };
  // Check if active view is User Panel (regular staff/counselor or an admin/manager accessing user panel)
  const isUserPanel = useMemo(() => {
    if (isImpersonating) return true;
    if (!user) return false;
    const lowerRole = (user.role || "").toLowerCase();
    const lowerType = (user.type || "").toLowerCase();
    const lowerDesig = (user.designation || "").toLowerCase();
    const isAdmin =
      Number(user.admin) === 1 ||
      lowerType.includes("admin") ||
      lowerRole.includes("admin") ||
      lowerDesig.includes("admin") ||
      lowerType.includes("super") ||
      lowerRole.includes("super") ||
      lowerDesig.includes("super");
    const isManager =
      lowerRole.includes("manager") ||
      lowerType.includes("manager") ||
      lowerDesig.includes("manager");
    return !isAdmin && !isManager;
  }, [user, isImpersonating]);
  // Any admin or super admin is allowed to access Page Structure and Menu
  const isMasterAdmin = useMemo(() => {
    if (isImpersonating) return false;
    if (!user) return false;
    const lowerRole = (user.role || "").toLowerCase();
    const lowerType = (user.type || "").toLowerCase();
    const lowerDesig = (user.designation || "").toLowerCase();
    return (
      Number(user.id) === 1 ||
      Number(user.admin) === 1 ||
      lowerRole.includes("admin") ||
      lowerType.includes("admin") ||
      lowerDesig.includes("admin") ||
      lowerRole.includes("super") ||
      lowerType.includes("super") ||
      lowerDesig.includes("super")
    );
  }, [user, isImpersonating]);
  // Website Settings permission check: master admin or user with permission '11' / '7'
  const canAccessWebsiteSettings = useMemo(() => {
    if (isMasterAdmin) return true;
    if (!user || isImpersonating) return false;
    if (user.permissions && typeof user.permissions === "string") {
      const perms = user.permissions.split(",").map((p) => p.trim());
      return perms.includes("11") || perms.includes("7");
    }
    return false;
  }, [user, isMasterAdmin, isImpersonating]);
  const canAccessSuperAdmin = useMemo(() => {
    if (isImpersonating) return false;
    if (!user) return false;
    if (Number(user.id) === 1) return true;
    const lowerRole = (user.role || "").toLowerCase();
    const lowerType = (user.type || "").toLowerCase();
    const lowerDesig = (user.designation || "").toLowerCase();
    return (
      Number(user.admin) === 1 ||
      lowerType.includes("admin") ||
      lowerRole.includes("admin") ||
      lowerDesig.includes("admin") ||
      lowerType.includes("super") ||
      lowerRole.includes("super") ||
      lowerDesig.includes("super")
    );
  }, [user, isImpersonating]);
  // Dynamic Settings Dropdown ordering & active status (Web Admin Control)
  const [consoleSettings, setConsoleSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("console_nav_order");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    // Initial fetch from backend if available
    lmsAPI
      .getConsoleNavigationOrder()
      .then((res) => {
        if (res.data?.success && res.data.order) {
          setConsoleSettings(res.data.order);
        }
      })
      .catch(() => {});

    const handleOrderUpdate = (e) => {
      if (e?.detail) {
        setConsoleSettings(e.detail);
      } else {
        try {
          const saved = localStorage.getItem("console_nav_order");
          if (saved) setConsoleSettings(JSON.parse(saved));
        } catch {}
      }
    };
    window.addEventListener("console-nav-order-updated", handleOrderUpdate);
    window.addEventListener("storage", handleOrderUpdate);
    return () => {
      window.removeEventListener("console-nav-order-updated", handleOrderUpdate);
      window.removeEventListener("storage", handleOrderUpdate);
    };
  }, []);

  const orderedSettingsItems = useMemo(() => {
    const settingsOrder = Array.isArray(consoleSettings?.settingsOrder)
      ? consoleSettings.settingsOrder
      : [
          "/institute",
          "/website-settings",
          "/page-structure-lms",
          "/icon-menu",
          "/user-access",
          "/user-log-file",
          "/change-password",
        ];

    const inactiveSettingsList = Array.isArray(consoleSettings?.inactiveSettingsItems)
      ? consoleSettings.inactiveSettingsItems
      : (consoleSettings?.inactiveItems || [])
          .filter((item) => typeof item === "string" && item.startsWith("settings:"))
          .map((item) => item.replace("settings:", ""));

    const inactiveSet = new Set(inactiveSettingsList);

    const definitions = [
      {
        path: "/institute",
        aliases: ["/institute", "/super-admin"],
        label: "Super Admin Institute Profile",
        icon: Building2,
        isAllowed: () => canAccessSuperAdmin,
      },
      {
        path: "/website-settings",
        aliases: ["/website-settings", "/website_settings"],
        label: "Website Settings",
        icon: Globe,
        isAllowed: () => canAccessWebsiteSettings,
      },
      {
        path: "/page-structure-lms",
        aliases: ["/page-structure-lms", "/page_structure", "/page-structure"],
        label: "LMS Page Structure",
        icon: ListTree,
        isAllowed: () => isMasterAdmin,
      },
      {
        path: "/icon-menu",
        aliases: ["/icon-menu", "/menu"],
        label: "Menu Icons Upload",
        icon: Sparkles,
        isAllowed: () => isMasterAdmin,
      },
      {
        path: "/user-access",
        aliases: ["/user-access", "/users"],
        label: "Staff Access & Permissions",
        icon: ShieldCheck,
        isAllowed: () => isMasterAdmin,
      },
      {
        path: "/user-log-file",
        aliases: ["/user-log-file", "/logfiles"],
        label: "User Activity Logs",
        icon: FileText,
        isAllowed: () => isMasterAdmin,
      },
      {
        path: "/change-password",
        aliases: ["/change-password"],
        label: "Change Password",
        icon: KeyRound,
        isAllowed: () => true,
      },
    ];

    // Filter out inactive items or items whose aliases are inactive (and respect deleted items when settingsOrder is saved)
    const hasCustomSettingsOrder = Array.isArray(consoleSettings?.settingsOrder) && consoleSettings.settingsOrder.length > 0;
    const activeDefs = definitions.filter((item) => {
      if (inactiveSet.has(item.path)) return false;
      if (item.aliases.some((a) => inactiveSet.has(a))) return false;
      if (
        hasCustomSettingsOrder &&
        !settingsOrder.some((p) => p === item.path || item.aliases.includes(p))
      ) {
        return false;
      }
      return item.isAllowed();
    });

    // Include any custom paths added to settingsOrder that aren't in built-in definitions
    const customDefs = settingsOrder
      .filter(
        (p) =>
          !inactiveSet.has(p) &&
          !definitions.some((d) => d.path === p || d.aliases.includes(p))
      )
      .map((p) => ({
        path: p,
        aliases: [p],
        label: p.replace(/^\/+/, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        icon: Settings,
        isAllowed: () => isMasterAdmin,
      }))
      .filter((item) => item.isAllowed());

    // Sort according to settingsOrder
    const sorted = [...activeDefs, ...customDefs].sort((a, b) => {
      const indexA = settingsOrder.findIndex(
        (p) => p === a.path || a.aliases.includes(p)
      );
      const indexB = settingsOrder.findIndex(
        (p) => p === b.path || b.aliases.includes(p)
      );
      const posA = indexA === -1 ? 999 : indexA;
      const posB = indexB === -1 ? 999 : indexB;
      return posA - posB;
    });

    return sorted;
  }, [consoleSettings, canAccessSuperAdmin, isMasterAdmin, canAccessWebsiteSettings]);

  const canShowSettings = orderedSettingsItems.length > 0;
  return (
    <header className={`topbar ${isUserPanel ? "topbar-user-panel" : ""}`}>
      <div className="topbar-left">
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
          className="topbar-menu-btn"
          onClick={onMenuClick}
          aria-label="Toggle menu"
          title="Toggle Sidebar"
        >
          <Menu size={18} />
        </button>
      </div>

      <div className="topbar-right">
        <div className="topbar-right-user-box">
          {/* 1. Settings / Gear Button on the Right with Operational Settings Dropdown (Visible only if user has access to at least 1 setting) */}
          {canShowSettings && (
            <div className="topbar-settings-dropdown-wrap" ref={settingsRef}>
              <button
                type="button"
                className={`topbar-icon-btn ${settingsOpen ? "open" : ""}`}
                onClick={() => {
                  setSettingsOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                title="Operational Settings"
                aria-label="Operational Settings"
              >
                <SettingsIcon size={16} />
              </button>

              {settingsOpen && (
                <div className="topbar-dropdown-menu">
                  <div className="topbar-dropdown-header">
                    Web Admin Control
                  </div>
                  {orderedSettingsItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        className="topbar-dropdown-item"
                        onClick={() => setSettingsOpen(false)}
                      >
                        <Icon size={15} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {/* 2. Profile Section on the Left with Dropdown Menu */}
          <div className="topbar-profile-dropdown-wrap" ref={profileRef}>
            <button
              type="button"
              className={`topbar-profile-btn ${profileOpen ? "open" : ""}`}
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setSettingsOpen(false);
              }}
              title="User Account"
              aria-label="User Account"
            >
              <div className="topbar-profile-avatar">
                {user?.pic ? (
                  <img
                    src={user.pic}
                    alt={userName}
                    className="topbar-profile-img"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                ) : (
                  userName.charAt(0).toUpperCase()
                )}
              </div>
              <ChevronDown
                size={12}
                className={`topbar-chevron ${profileOpen ? "open" : ""}`}
              />
            </button>

            {profileOpen && (
              <div
                className="topbar-dropdown-menu"
                style={{ minWidth: "210px" }}
              >
                <div className="topbar-dropdown-user-header">
                  <div
                    className="topbar-profile-avatar"
                    style={{ width: "32px", height: "32px", fontSize: "13px" }}
                  >
                    {user?.pic ? (
                      <img
                        src={user.pic}
                        alt={userName}
                        className="topbar-profile-img"
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    ) : (
                      userName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="topbar-dropdown-user-info">
                    <span className="topbar-dropdown-user-name">
                      {userName}
                    </span>
                    <span className="topbar-dropdown-user-role">
                      {user?.designation || user?.role || "Web Admin"}
                    </span>
                  </div>
                </div>

                <div className="topbar-dropdown-divider" />

                <Link
                  to="/profile"
                  className="topbar-dropdown-item"
                  onClick={() => setProfileOpen(false)}
                >
                  <User size={15} />
                  <span>My Profile</span>
                </Link>

                <Link
                  to="/change-password"
                  className="topbar-dropdown-item"
                  onClick={() => setProfileOpen(false)}
                >
                  <KeyRound size={15} />
                  <span>Change Password</span>
                </Link>

                <div className="topbar-dropdown-divider" />

                <button
                  type="button"
                  className="topbar-dropdown-item topbar-dropdown-item-danger"
                  onClick={handleLogout}
                >
                  <LogOut size={15} />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. Welcome text in the middle (independent display element, not clickable) */}
          <span className="topbar-welcome">Welcome {userName}</span>

          {/* Exit circular button if impersonating */}
          {isImpersonating && (
            <button
              type="button"
              className="topbar-exit-circle-btn"
              onClick={stopImpersonation}
              title="Exit to Admin / Manager Panel"
              aria-label="Exit User Panel"
            >
              <svg viewBox="0 0 24 24">
                <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
export default Topbar;
