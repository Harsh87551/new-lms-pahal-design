import { useState, useRef, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, Settings as SettingsIcon, User, KeyRound, LogOut, Globe, Layers, ListTree, ChevronDown, ShieldCheck, } from "lucide-react";
import { useAuth } from "../context/AuthContext";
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
            if (settingsRef.current &&
                !settingsRef.current.contains(e.target)) {
                setSettingsOpen(false);
            }
            if (profileRef.current &&
                !profileRef.current.contains(e.target)) {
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
        if (isImpersonating)
            return true;
        if (!user)
            return false;
        const lowerRole = (user.role || "").toLowerCase();
        const lowerType = (user.type || "").toLowerCase();
        const lowerDesig = (user.designation || "").toLowerCase();
        const isAdmin = Number(user.admin) === 1 ||
            lowerType.includes("admin") ||
            lowerRole.includes("admin") ||
            lowerDesig.includes("admin") ||
            lowerType.includes("super") ||
            lowerRole.includes("super") ||
            lowerDesig.includes("super");
        const isManager = lowerRole.includes("manager") ||
            lowerType.includes("manager") ||
            lowerDesig.includes("manager");
        return !isAdmin && !isManager;
    }, [user, isImpersonating]);
    // Only user with ID === 1 (and not impersonating another account) is allowed to see Page Structure and Menu
    const isMasterAdmin = useMemo(() => {
        if (isImpersonating)
            return false;
        if (!user)
            return false;
        return Number(user.id) === 1;
    }, [user, isImpersonating]);
    // Website Settings permission check: master admin or user with permission '11' / '7'
    const canAccessWebsiteSettings = useMemo(() => {
        if (isMasterAdmin)
            return true;
        if (!user || isImpersonating)
            return false;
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
        return Number(user.admin) === 1 ||
            lowerType.includes("admin") ||
            lowerRole.includes("admin") ||
            lowerDesig.includes("admin") ||
            lowerType.includes("super") ||
            lowerRole.includes("super") ||
            lowerDesig.includes("super");
    }, [user, isImpersonating]);
    const canShowSettings = isMasterAdmin || canAccessWebsiteSettings || canAccessSuperAdmin;
    return (<header className={`topbar ${isUserPanel ? "topbar-user-panel" : ""}`}>
      <div className="topbar-left">
        <div className={`topbar-logo-area ${sidebarOpen ? "expanded" : "collapsed"}`}>
          {sidebarOpen ? (<>
              <span className="logo-main-text">PAHAL DESIGN CRM</span>
              <span className="logo-sub-text">A Unit of Pahal Design Edu. Pvt. Ltd.</span>
            </>) : (<span className="logo-mini-text">PD</span>)}
        </div>
        <button className="topbar-menu-btn" onClick={onMenuClick} aria-label="Toggle menu" title="Toggle Sidebar">
          <Menu size={18}/>
        </button>
      </div>

      <div className="topbar-right">
        <div className="topbar-right-user-box">
          {/* 1. Settings / Gear Button on the Right with Operational Settings Dropdown (Visible only if user has access to at least 1 setting) */}
          {canShowSettings && (<div className="topbar-settings-dropdown-wrap" ref={settingsRef}>
              <button type="button" className={`topbar-icon-btn ${settingsOpen ? "open" : ""}`} onClick={() => {
                setSettingsOpen((prev) => !prev);
                setProfileOpen(false);
            }} title="Operational Settings" aria-label="Operational Settings">
                <SettingsIcon size={16}/>
              </button>

              {settingsOpen && (<div className="topbar-dropdown-menu">
                  <div className="topbar-dropdown-header">Web Admin Control</div>
                  {canAccessSuperAdmin && (<Link to="/super-admin" className="topbar-dropdown-item" onClick={() => setSettingsOpen(false)}>
                      <ShieldCheck size={15}/>
                      <span>Super Admin</span>
                    </Link>)}
                  {canAccessWebsiteSettings && (<Link to="/website-settings" className="topbar-dropdown-item" onClick={() => setSettingsOpen(false)}>
                      <Globe size={15}/>
                      <span>Website Settings</span>
                    </Link>)}
                  {isMasterAdmin && (<>
                      <Link to="/page-structure" className="topbar-dropdown-item" onClick={() => setSettingsOpen(false)}>
                        <Layers size={15}/>
                        <span>Page Structure</span>
                      </Link>
                      <Link to="/menu" className="topbar-dropdown-item" onClick={() => setSettingsOpen(false)}>
                        <ListTree size={15}/>
                        <span>Menu Icon Upload</span>
                      </Link>
                    </>)}
                </div>)}
            </div>)}
          {/* 2. Profile Section on the Left with Dropdown Menu */}
          <div className="topbar-profile-dropdown-wrap" ref={profileRef}>
            <button type="button" className={`topbar-profile-btn ${profileOpen ? "open" : ""}`} onClick={() => {
            setProfileOpen((prev) => !prev);
            setSettingsOpen(false);
        }} title="User Account" aria-label="User Account">
              <div className="topbar-profile-avatar">
                {user?.pic ? (<img src={user.pic} alt={userName} className="topbar-profile-img" onError={(e) => {
                e.target.style.display = "none";
            }}/>) : (userName.charAt(0).toUpperCase())}
              </div>
              <ChevronDown size={12} className={`topbar-chevron ${profileOpen ? "open" : ""}`}/>
            </button>

            {profileOpen && (<div className="topbar-dropdown-menu" style={{ minWidth: "210px" }}>
                <div className="topbar-dropdown-user-header">
                  <div className="topbar-profile-avatar" style={{ width: "32px", height: "32px", fontSize: "13px" }}>
                    {user?.pic ? (<img src={user.pic} alt={userName} className="topbar-profile-img" onError={(e) => {
                    e.target.style.display = "none";
                }}/>) : (userName.charAt(0).toUpperCase())}
                  </div>
                  <div className="topbar-dropdown-user-info">
                    <span className="topbar-dropdown-user-name">{userName}</span>
                    <span className="topbar-dropdown-user-role">{user?.designation || user?.role || "Web Admin"}</span>
                  </div>
                </div>

                <div className="topbar-dropdown-divider"/>

                <Link to="/profile" className="topbar-dropdown-item" onClick={() => setProfileOpen(false)}>
                  <User size={15}/>
                  <span>My Profile</span>
                </Link>

                <Link to="/change-password" className="topbar-dropdown-item" onClick={() => setProfileOpen(false)}>
                  <KeyRound size={15}/>
                  <span>Change Password</span>
                </Link>

                <div className="topbar-dropdown-divider"/>

                <button type="button" className="topbar-dropdown-item topbar-dropdown-item-danger" onClick={handleLogout}>
                  <LogOut size={15}/>
                  <span>Logout</span>
                </button>
              </div>)}
          </div>

          {/* 3. Welcome text in the middle (independent display element, not clickable) */}
          <span className="topbar-welcome">Welcome {userName}</span>

          {/* Exit circular button if impersonating */}
          {isImpersonating && (<button type="button" className="topbar-exit-circle-btn" onClick={stopImpersonation} title="Exit to Admin / Manager Panel" aria-label="Exit User Panel">
              <svg viewBox="0 0 24 24">
                <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
              </svg>
            </button>)}
        </div>
      </div>
    </header>);
};
export default Topbar;
