import React, { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";

const Layout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 768;
    }
    return true;
  });

  const location = useLocation();
  const [isExamMode, setIsExamMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view");
    return window.location.pathname.startsWith("/tests") && (v === "details" || v === "exam");
  });

  // Listen for active exam mode so sidebar & navbar stay hidden until test is submitted
  useEffect(() => {
    const handleExamMode = (e) => {
      setIsExamMode(Boolean(e?.detail?.active));
    };
    window.addEventListener("pahal-exam-mode", handleExamMode);
    return () => window.removeEventListener("pahal-exam-mode", handleExamMode);
  }, []);

  useEffect(() => {
    if (!location.pathname.startsWith("/tests")) {
      setIsExamMode(false);
    }
  }, [location.pathname]);

  // Auto-close sidebar on small mobile navigation (< 768px)
  useEffect(() => {
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, [location.pathname]);

  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  return (
    <div className={`app-container ${!isExamMode && sidebarOpen ? "sidebar-open" : "sidebar-collapsed"}`}>
      {!isExamMode && <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />}
      {!isExamMode && sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div
        className="main-wrapper"
        style={isExamMode ? { marginLeft: 0, width: "100%" } : undefined}
      >
        {!isExamMode && <TopNavbar onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />}
        <Outlet />
      </div>
    </div>
  );
};

export default Layout;
