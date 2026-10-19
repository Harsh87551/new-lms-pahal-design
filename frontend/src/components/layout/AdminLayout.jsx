import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import Topbar from "../Topbar";
import Sidebar from "../Sidebar";
import Footer from "./Footer";
import BreadcrumbsHeader from "../common/BreadcrumbsHeader";
export const AdminLayout = ({ title, subtitle, pageName, onEmptyTable, onImportData, onExportData, children, actions, hideBreadcrumbs = false, }) => {
    const [sidebarPinned, setSidebarPinned] = useState(false);
    const [sidebarHovered, setSidebarHovered] = useState(false);
    const location = useLocation();

    // Auto-close sidebar on route change on mobile
    useEffect(() => {
        setSidebarPinned(false);
        setSidebarHovered(false);
    }, [location.pathname, location.search]);

    useEffect(() => {
        window.scrollTo(0, 0);
        if (document.documentElement)
            document.documentElement.scrollTop = 0;
        if (document.body)
            document.body.scrollTop = 0;
        const mainEl = document.querySelector(".main-content");
        if (mainEl)
            mainEl.scrollTop = 0;
    }, [pageName, title]);
    const effectiveOpen = sidebarPinned || sidebarHovered;
    return (<div className={`app-layout ${sidebarPinned ? "sidebar-pinned" : "sidebar-unpinned"} ${effectiveOpen ? "sidebar-expanded" : "sidebar-collapsed"}`}>
      <Topbar onMenuClick={() => setSidebarPinned(!sidebarPinned)} sidebarOpen={effectiveOpen}/>

      {/* Mobile backdrop overlay when sidebar is open */}
      {effectiveOpen && (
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
          onClose={() => {
            setSidebarPinned(false);
            setSidebarHovered(false);
          }}
          onMouseEnter={() => {
            if (!sidebarPinned)
                setSidebarHovered(true);
          }}
          onMouseLeave={() => {
            if (!sidebarPinned)
                setSidebarHovered(false);
          }}
        />

        <main className="main-content">
          <div className="dashboard-wrapper">
            {/* Common Dynamic Top Header & Breadcrumbs matching user requested Tailwind style */}
            {!hideBreadcrumbs && (<BreadcrumbsHeader title={title} subtitle={subtitle} pageName={pageName || title} onEmptyTable={onEmptyTable} onImportData={onImportData} onExportData={onExportData} actions={actions}/>)}

            {/* Main Page Children */}
            <div className="page-content">{children}</div>
          </div>
          <Footer />
        </main>
      </div>
    </div>);
};
export default AdminLayout;
