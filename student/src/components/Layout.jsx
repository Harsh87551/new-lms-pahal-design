import React, { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";

const Layout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 768;
    }
    return true;
  });

  const location = useLocation();
  const {
    student,
    isAdminImpersonation,
    impersonatedBy,
    switchImpersonatedStudent,
    exitAdminView,
  } = useAuth();
  const [switchStudentsList, setSwitchStudentsList] = useState([]);
  const [switchingStudent, setSwitchingStudent] = useState(false);

  useEffect(() => {
    if (!isAdminImpersonation) return;
    API.get("/auth/admin-students")
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.students)) {
          setSwitchStudentsList(res.data.students);
        }
      })
      .catch(() => {});
  }, [isAdminImpersonation]);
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
        {isAdminImpersonation && !isExamMode && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
              padding: "8px 18px",
              background: "#1e293b",
              color: "#f8fafc",
              fontSize: "12.5px",
              borderBottom: "1px solid #334155",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  background: "#2563eb",
                  color: "#ffffff",
                  padding: "2px 8px",
                  borderRadius: "999px",
                  fontSize: "11px",
                  fontWeight: 700,
                }}
              >
                Admin View ({impersonatedBy?.adminName || "Admin"})
              </span>
              <span>
                Viewing Student: <strong>{student?.name}</strong> ({student?.student_id || `#${student?.id}`})
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {switchStudentsList.length > 0 && (
                <select
                  aria-label="Switch Student"
                  value={String(student?.id || "")}
                  disabled={switchingStudent}
                  onChange={async (e) => {
                    const nextId = e.target.value;
                    if (!nextId || String(nextId) === String(student?.id)) return;
                    setSwitchingStudent(true);
                    try {
                      await switchImpersonatedStudent(nextId);
                    } finally {
                      setSwitchingStudent(false);
                    }
                  }}
                  style={{
                    height: "30px",
                    padding: "0 10px",
                    borderRadius: "6px",
                    border: "1px solid #475569",
                    background: "#0f172a",
                    color: "#f8fafc",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                    maxWidth: "240px",
                  }}
                >
                  {switchStudentsList.map((st) => (
                    <option key={st.id} value={String(st.id)}>
                      {st.name} ({st.student_id || `#${st.id}`})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={exitAdminView}
                style={{
                  height: "30px",
                  padding: "0 12px",
                  borderRadius: "6px",
                  border: "1px solid #f59e0b",
                  background: "#f59e0b",
                  color: "#0f172a",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Return to Admin Panel
              </button>
            </div>
          </div>
        )}
        {!isExamMode && <TopNavbar onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />}
        <Outlet />
      </div>
    </div>
  );
};

export default Layout;
