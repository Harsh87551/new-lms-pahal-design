import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { crmAPI } from "../services/api";
// Map database tab_icon string or page name to Font Awesome (fa) icons
const getMenuIcon = (iconClass, name) => {
    const lowerIcon = (iconClass || "").toLowerCase().trim();
    const lowerName = (name || "").toLowerCase().trim();
    let faClass = "";
    if (lowerIcon.includes("glyphicon-th-large") || lowerIcon.includes("th-large") || lowerName.includes("dashboard")) {
        faClass = "fa fa-windows";
    }
    else if (lowerIcon.includes("fa-user-plus") || lowerName.includes("add student") || lowerName.includes("student") || lowerName.includes("user access")) {
        faClass = "fa fa-user-plus";
    }
    else if (lowerIcon.includes("fa-hand-o-right") || lowerName.includes("online class")) {
        faClass = "fa fa-graduation-cap";
    }
    else if (lowerIcon.includes("fa-pie-chart") || lowerName.includes("admission")) {
        faClass = "fa fa-pie-chart";
    }
    else if (lowerIcon.includes("fa-inr") || lowerIcon.includes("money") || lowerName.includes("fee")) {
        faClass = "fa fa-inr";
    }
    else if (lowerIcon.includes("fa-bar-chart") || lowerName.includes("enquiry")) {
        faClass = "fa fa-bar-chart";
    }
    else if (lowerIcon.includes("fa-line-chart") || lowerName.includes("lead manager") || lowerName.includes("report")) {
        faClass = "fa fa-line-chart";
    }
    else if (lowerIcon.includes("fa-users") || lowerName.includes("manage user") || lowerName.includes("users")) {
        faClass = "fa fa-users";
    }
    else if (lowerIcon.includes("fa-cog") || lowerName.includes("setting") || lowerName.includes("operational")) {
        faClass = "fa fa-cog";
    }
    else if (lowerIcon.includes("fa-user") || lowerName.includes("profile")) {
        faClass = "fa fa-user";
    }
    else if (lowerIcon.includes("fa-key") || lowerName.includes("password")) {
        faClass = "fa fa-key";
    }
    else if (lowerIcon.includes("fa-sign-out") || lowerName.includes("logout")) {
        faClass = "fa fa-sign-out";
    }
    else if (lowerName.includes("centre") || lowerName.includes("branch") || lowerName.includes("college")) {
        faClass = "fa fa-building";
    }
    else if (lowerName.includes("question") || lowerName.includes("download")) {
        faClass = "fa fa-download";
    }
    else if (lowerName.includes("work with us") || lowerName.includes("partner with us")) {
        faClass = "fa fa-handshake-o";
    }
    else if (lowerName.includes("scholarship")) {
        faClass = "fa fa-book";
    }
    else if (lowerName.includes("contact")) {
        faClass = "fa fa-phone";
    }
    else if (lowerName.includes("file") || lowerName.includes("log") || lowerName.includes("page structure")) {
        faClass = "fa fa-sitemap";
    }
    else if (lowerIcon) {
        faClass = lowerIcon.startsWith("fa") || lowerIcon.startsWith("glyphicon") ? lowerIcon : `fa ${lowerIcon}`;
    }
    else {
        faClass = "fa fa-circle-o";
    }
    return <i className={`${faClass} menu-icon`} aria-hidden="true"/>;
};
// Route resolver: maps page_url to clean React Router paths
export const resolveRoute = (url, name) => {
    if (!url || url === "#")
        return "#";
    const clean = url.trim().toLowerCase();
    const lowerName = name.trim().toLowerCase();
    if (clean === "logout" || lowerName === "logout")
        return "logout";
    if (clean === "admin-dashboard" || clean === "dashboard")
        return "/dashboard";
    if (clean === "user-dashboard")
        return "/user-dashboard";
    if (clean === "addstudents" ||
        clean === "addstudent" ||
        clean === "add-student" ||
        clean === "general-admission" ||
        clean === "coursewise-admission" ||
        clean === "new-admission" ||
        lowerName === "add student" ||
        lowerName === "new admission") {
        return "/addstudents";
    }
    if (clean === "students" || lowerName === "student details" || lowerName === "students")
        return "/students";
    if (clean === "online-classes" || clean === "classes" || lowerName === "online classes")
        return "/classes";
    if (clean === "admissions" || lowerName === "admission details")
        return "/admissions";
    if (clean === "outstanding-fee" || lowerName.includes("outstanding"))
        return "/outstanding-fee";
    if (clean === "received-fee" || clean === "received-fees" || lowerName.includes("received"))
        return "/received-fee";
    if (clean === "overdue-fee" || clean === "cleared-fee" || clean === "fees" || lowerName === "fee details")
        return "/fees";
    if (clean === "enquiry-details" || clean === "enquiries" || lowerName === "enquiry details" || lowerName.includes("enquiry"))
        return "/enquiry-details";
    if (clean === "college-details" || clean === "college_details" || lowerName === "college details" || lowerName === "college partner management")
        return "/college-details";
    if (clean.includes("college") || lowerName.includes("college"))
        return "/college-leads";
    if (clean.includes("question") || clean.includes("download") || lowerName.includes("question"))
        return "/download-question-lead";
    if (clean.includes("work-with-us") || clean.includes("work_with_us") || lowerName.includes("work with us"))
        return "/work-with-us";
    if (clean.includes("partner-with-us") || clean.includes("partner_with_us") || lowerName.includes("partner with us"))
        return "/partner-with-us";
    if (clean.includes("interest") || clean.includes("interest-form") || lowerName.includes("interest"))
        return "/interest-form";
    if (clean.includes("scholarship") || lowerName.includes("scholarship"))
        return "/scholarship-test";
    if (clean.includes("contact") || lowerName.includes("contact"))
        return "/contact-us";
    // Operational Settings specific items (Prioritized to avoid conflicts)
    if (clean === "lead-source" ||
        clean === "lead_source" ||
        clean === "leadsource" ||
        lowerName.includes("lead source") ||
        lowerName === "source") {
        return "/settings?tab=lead-source";
    }
    if (clean === "lead-status" ||
        clean === "lead_status" ||
        clean === "leadstatus" ||
        lowerName.includes("lead status") ||
        lowerName === "status") {
        return "/settings?tab=lead-status";
    }
    if (clean === "lead-sub-stage" ||
        clean === "lead_sub_stage" ||
        clean === "leadsubstage" ||
        clean === "lead-substage" ||
        clean === "lead-substages" ||
        lowerName.includes("lead sub stage") ||
        lowerName.includes("sub stage") ||
        lowerName.includes("substage")) {
        return "/settings?tab=lead-sub-stage";
    }
    if (clean === "courses" ||
        clean === "course" ||
        lowerName === "courses" ||
        lowerName === "course details") {
        return "/settings?tab=courses";
    }
    if (clean === "batches" ||
        clean === "batch" ||
        lowerName === "batches" ||
        lowerName === "batch details") {
        return "/settings?tab=batches";
    }
    if (clean === "branches" ||
        clean === "branch" ||
        lowerName === "branches" ||
        lowerName === "centre details" ||
        lowerName === "center details") {
        return "/settings?tab=branches";
    }
    // Super Admin / Institute
    if (clean === "super-admin" ||
        clean === "superadmin" ||
        clean === "super_admin" ||
        clean === "institute" ||
        clean === "institutes" ||
        lowerName.includes("super admin") ||
        lowerName.includes("institute")) {
        return "/super-admin";
    }
    // Lead Manager (Only if not matched by specific lead settings above)
    if (clean === "lead-manager" ||
        clean === "lead-details" ||
        clean === "leads" ||
        lowerName === "lead manager" ||
        clean.includes("lead")) {
        return "/lead-manager";
    }
    if (clean.includes("performance") || lowerName.includes("performance") || lowerName.includes("staff performance"))
        return "/performance-report";
    if (clean === "hrmembers" || clean === "user-access" || lowerName === "user access control")
        return "/user-access";
    if (clean === "page_structure" || clean === "page-structure" || lowerName === "page structure")
        return "/page_structure";
    if (clean === "profile" || lowerName === "my profile")
        return "/profile";
    if (clean === "changepassword" || clean === "change-password" || lowerName === "change password")
        return "/change-password";
    if (clean === "icon-menu" ||
        clean === "icon_menu" ||
        clean === "menu-icon" ||
        clean === "menu-icons" ||
        lowerName.includes("menu icon") ||
        lowerName.includes("icon menu")) {
        return "/icon-menu";
    }
    if (clean === "integration" ||
        clean === "lead-integration" ||
        lowerName.includes("integration") ||
        lowerName.includes("lead integration")) {
        return "/integration";
    }
    if (clean === "website-settings" ||
        clean === "website-setting" ||
        clean === "website_settings" ||
        clean === "website_setting" ||
        clean === "websitesettings" ||
        clean === "websitesetting" ||
        clean === "settings" ||
        clean === "setting" ||
        clean === "settings.php" ||
        lowerName.includes("website setting") ||
        lowerName.includes("website settings") ||
        lowerName === "website setting" ||
        lowerName === "website settings" ||
        lowerName === "settings") {
        return "/settings?tab=website-settings";
    }
    if (clean === "user-log-file" ||
        clean === "log-files" ||
        clean === "log_files" ||
        lowerName.includes("log")) {
        return "/user-log-file";
    }
    return clean.startsWith("/") ? clean : `/${clean}`;
};
const Sidebar = ({ open, pinned = false, onMouseEnter, onMouseLeave, onClose }) => {
    const { user, logout, isImpersonating } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const userName = user?.name || "User";
    const userPic = user?.pic || "";
    const designation = user?.designation || (Number(user?.admin) === 1 ? "Web Admin" : "Counselor");
    const [menus, setMenus] = useState([]);
    const [openSubmenus, setOpenSubmenus] = useState({});
    // Fetch dynamic menu from backend
    const fetchMenu = useCallback(async () => {
        try {
            const res = await crmAPI.getSidebarMenu(user?.id);
            if (res.data.success && Array.isArray(res.data.menu)) {
                let menuList = res.data.menu;
                const isMasterAdmin = !isImpersonating && Number(user?.id) === 1;
                if (!isMasterAdmin) {
                    menuList = menuList
                        .filter((m) => {
                        const lowerName = (m.name || "").toLowerCase();
                        const lowerUrl = (m.url || "").toLowerCase();
                        return (!lowerName.includes("page structure") &&
                            !lowerName.includes("menu icon") &&
                            !lowerName.includes("icon menu") &&
                            !lowerUrl.includes("page_structure") &&
                            !lowerUrl.includes("icon-menu"));
                    })
                        .map((m) => {
                        if (!m.submenus)
                            return m;
                        return {
                            ...m,
                            submenus: m.submenus.filter((sub) => {
                                const lowerName = (sub.name || "").toLowerCase();
                                const lowerUrl = (sub.url || "").toLowerCase();
                                return (!lowerName.includes("page structure") &&
                                    !lowerName.includes("menu icon") &&
                                    !lowerName.includes("icon menu") &&
                                    !lowerUrl.includes("page_structure") &&
                                    !lowerUrl.includes("icon-menu"));
                            }),
                        };
                    });
                }
                setMenus(menuList);
            }
        }
        catch (e) {
            console.error("Failed to fetch dynamic sidebar menu:", e);
        }
    }, [user?.id, isImpersonating]);
    useEffect(() => {
        fetchMenu();
        // Listen to custom refreshSidebar event (triggered when page structure changes)
        const handleRefresh = () => fetchMenu();
        window.addEventListener("refreshSidebar", handleRefresh);
        return () => window.removeEventListener("refreshSidebar", handleRefresh);
    }, [fetchMenu]);
    // Automatically expand parent menu if current location matches any submenu
    useEffect(() => {
        if (menus.length === 0)
            return;
        const currentPath = location.pathname;
        const updated = {};
        menus.forEach((menu) => {
            const hasActiveSub = menu.submenus?.some((sub) => {
                const subRoute = resolveRoute(sub.url, sub.name);
                return subRoute === currentPath || (subRoute !== "#" && currentPath.startsWith(subRoute));
            });
            // Also check if current path matches Dashboard or Operational settings
            if (hasActiveSub ||
                (menu.name.toLowerCase() === "dashboard" &&
                    (currentPath === "/dashboard" || currentPath === "/user-dashboard" || currentPath === "/")) ||
                (menu.name.toLowerCase() === "operational settings" &&
                    (currentPath === "/page_structure" || currentPath === "/settings" || currentPath.startsWith("/website-setting") || currentPath.startsWith("/website_setting") || currentPath === "/user-log-file" || currentPath === "/logfiles"))) {
                updated[menu.id] = true;
            }
        });
        setOpenSubmenus(updated);
    }, [location.pathname, menus]);
    const toggleSubmenu = (menuId) => {
        setOpenSubmenus((prev) => ({
            [menuId]: !prev[menuId],
        }));
    };
    const handleLogout = async () => {
        await logout();
        navigate("/login");
    };
    // Check if a main menu or any of its children is currently active
    const isMenuPathActive = (menu) => {
        const route = resolveRoute(menu.url, menu.name);
        const currentPath = location.pathname;
        if (route !== "#" && (currentPath === route || (route !== "/" && currentPath.startsWith(route)))) {
            return true;
        }
        if (menu.name.toLowerCase() === "dashboard" && (currentPath === "/dashboard" || currentPath === "/user-dashboard" || currentPath === "/")) {
            return true;
        }
        if (menu.submenus && menu.submenus.length > 0) {
            return menu.submenus.some((sub) => {
                const subRoute = resolveRoute(sub.url, sub.name);
                return subRoute !== "#" && (currentPath === subRoute || currentPath.startsWith(subRoute));
            });
        }
        return false;
    };
    return (<aside className={`sidebar ${open ? "expanded" : "collapsed"} ${pinned ? "pinned" : "floating"}`} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
      {/* Mobile Drawer Header with Close Button (Visible on mobile only) */}
      <div className="sidebar-mobile-header">
        <div className="sidebar-mobile-brand">
          <span className="sidebar-mobile-brand-title">PAHAL DESIGN CRM</span>
          <span className="sidebar-mobile-brand-subtitle">CRM Control Panel</span>
        </div>
        <button
          type="button"
          className="sidebar-mobile-close-btn"
          onClick={onClose}
          aria-label="Close menu drawer"
          title="Close drawer"
        >
          <X size={18} />
        </button>
      </div>

      {/* Profile Header */}
      <div className="sidebar-profile">
        <div className="avatar-circle" style={{
            backgroundColor: "#007bff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff",
            fontWeight: "bold",
            fontSize: "16px",
            overflow: "hidden",
        }}>
          {userPic ? (<img src={userPic} alt={userName} className="avatar-img" onError={(e) => {
                e.target.style.display = "none";
            }}/>) : (userName.charAt(0).toUpperCase())}
        </div>
        {open && (<div className="profile-info">
            <h4 className="profile-name">{userName}</h4>
            <div className="profile-status">
              <span className="status-indicator-dot"/>
              <span className="profile-designation">{designation}</span>
            </div>
          </div>)}
      </div>

      {/* Navigation Menu */}
      <nav className="sidebar-menu">
        {menus.map((menu) => {
            const hasSub = Boolean(menu.submenus && menu.submenus.length > 0);
            const isSubOpen = Boolean(openSubmenus[menu.id]);
            const menuRoute = resolveRoute(menu.url, menu.name);
            const isActive = isMenuPathActive(menu);
            const isLogout = menuRoute === "logout" || menu.name.toLowerCase() === "logout";
            // If it has submenus, clicking toggles the submenu
            if (hasSub) {
                return (<div className="menu-group" key={menu.id}>
                <div className={`menu-item has-submenu ${isActive ? "active" : ""}`} onClick={() => toggleSubmenu(menu.id)} title={menu.name} role="button" tabIndex={0}>
                  <div className="menu-left">
                    {getMenuIcon(menu.icon, menu.name)}
                    {open && <span className="menu-label">{menu.name}</span>}
                  </div>
                  {open && (<span className="submenu-caret">
                      <i className={`fa ${isSubOpen ? "fa-angle-down" : "fa-angle-left"}`} aria-hidden="true"/>
                    </span>)}
                </div>

                {open && isSubOpen && (<div className="submenu-list">
                    {menu.submenus.map((sub) => {
                            const subRoute = resolveRoute(sub.url, sub.name);
                            const isSubActive = location.pathname === subRoute ||
                                (subRoute.includes("?") && location.pathname + location.search === subRoute);
                            return (<Link key={sub.id} to={subRoute} className={`submenu-item ${isSubActive ? "active" : ""}`} onClick={() => onClose && onClose()} title={sub.name}>
                          <i className="fa fa-circle-o sub-bullet" aria-hidden="true"/>
                          <span>{sub.name}</span>
                        </Link>);
                        })}
                  </div>)}
              </div>);
            }
            // Special handle for Logout
            if (isLogout) {
                return (<div key={menu.id} className="menu-item" onClick={handleLogout} title="Logout" style={{ cursor: "pointer" }} role="button" tabIndex={0}>
                <div className="menu-left">
                  {getMenuIcon(menu.icon, menu.name)}
                  {open && <span className="menu-label">{menu.name}</span>}
                </div>
              </div>);
            }
            // Standard Single Menu Item
            return (<Link key={menu.id} to={menuRoute} className={`menu-item ${isActive ? "active" : ""}`} onClick={() => onClose && onClose()} title={menu.name}>
              <div className="menu-left">
                {getMenuIcon(menu.icon, menu.name)}
                {open && <span className="menu-label">{menu.name}</span>}
              </div>
            </Link>);
        })}
      </nav>
    </aside>);
};
export default Sidebar;
