import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import Topbar from "../Topbar";
import Sidebar from "../Sidebar";
import Footer from "./Footer";
import BreadcrumbsHeader from "../common/BreadcrumbsHeader";
import "../../pages/Dashboard.css";

export const AdminLayout = ({
  title,
  subtitle,
  pageName,
  icon,
  onEmptyTable,
  onImportData,
  onExportData,
  children,
  actions,
  hideBreadcrumbs = false,
  hideBreadcrumbTrail = false,
}) => {
  const location = useLocation();

  // Responsive device breakpoint detection (< 1024px = mobile/tablet drawer mode)
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth < 1024;
    }
    return false;
  });

  // On desktop, preserve pinned preference from localStorage (default: true/expanded)
  const [sidebarPinned, setSidebarPinned] = useState(() => {
    if (typeof window !== "undefined") {
      if (window.innerWidth < 1024) return false;
      const saved = localStorage.getItem("pahal_sidebar_pinned");
      return saved !== null ? saved === "true" : true;
    }
    return true;
  });

  const [sidebarHovered, setSidebarHovered] = useState(false);

  // Handle window resizing
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (mobile) {
        setSidebarPinned(false);
        setSidebarHovered(false);
      } else {
        const saved = localStorage.getItem("pahal_sidebar_pinned");
        setSidebarPinned(saved !== null ? saved === "true" : true);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Auto-close sidebar drawer on route change ONLY on mobile
  useEffect(() => {
    if (isMobile) {
      setSidebarPinned(false);
      setSidebarHovered(false);
    }
  }, [location.pathname, location.search, isMobile]);

  // Scroll to top on navigation
  useEffect(() => {
    window.scrollTo(0, 0);
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const mainEl = document.querySelector(".main-content");
    if (mainEl) mainEl.scrollTop = 0;
  }, [pageName, title]);

  const toggleSidebar = () => {
    setSidebarPinned((prev) => {
      const next = !prev;
      if (!isMobile) {
        try {
          localStorage.setItem("pahal_sidebar_pinned", String(next));
        } catch {}
      }
      return next;
    });
  };

  const effectiveOpen = isMobile
    ? sidebarPinned
    : sidebarPinned || sidebarHovered;

  return (
    <div
      className={`app-layout ${
        sidebarPinned ? "sidebar-pinned" : "sidebar-unpinned"
      } ${effectiveOpen ? "sidebar-expanded" : "sidebar-collapsed"}`}
    >
      <Topbar onMenuClick={toggleSidebar} sidebarOpen={effectiveOpen} />

      {/* Mobile backdrop overlay when sidebar drawer is open */}
      {isMobile && effectiveOpen && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={() => {
            setSidebarPinned(false);
            setSidebarHovered(false);
          }}
          aria-label="Close sidebar overlay"
        />
      )}

      <div className="layout-body">
        <Sidebar
          open={effectiveOpen}
          pinned={sidebarPinned}
          isMobile={isMobile}
          onClose={() => {
            setSidebarPinned(false);
            setSidebarHovered(false);
          }}
          onMouseEnter={() => {
            if (!isMobile && !sidebarPinned) setSidebarHovered(true);
          }}
          onMouseLeave={() => {
            if (!isMobile && !sidebarPinned) setSidebarHovered(false);
          }}
        />

        <main className="main-content">
          <div className="dashboard-wrapper">
            {!hideBreadcrumbs && (
              <BreadcrumbsHeader
                title={title}
                subtitle={subtitle}
                pageName={pageName || title}
                icon={icon}
                onEmptyTable={onEmptyTable}
                onImportData={onImportData}
                onExportData={onExportData}
                actions={actions}
                hideBreadcrumbTrail={hideBreadcrumbTrail}
              />
            )}

            <div className="page-content">{children}</div>
          </div>
          <Footer />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
