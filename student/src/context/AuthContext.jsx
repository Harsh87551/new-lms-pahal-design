import React, { createContext, useContext, useState, useEffect } from "react";
import API from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [student, setStudent] = useState(null);
  const [isAdminImpersonation, setIsAdminImpersonation] = useState(false);
  const [impersonatedBy, setImpersonatedBy] = useState(null);
  const [adminReturnUrl, setAdminReturnUrl] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getStudentKey = (s) => (s ? String(s.id ?? s.ID ?? s.student_id ?? "") : "");

    const syncStudentSession = (studentObj) => {
      const sKey = getStudentKey(studentObj);
      if (sKey) {
        localStorage.setItem("pahal_student_user", JSON.stringify(studentObj));
        sessionStorage.setItem("pahal_tab_student_id", sKey);
      } else {
        localStorage.removeItem("pahal_student_user");
        sessionStorage.removeItem("pahal_tab_student_id");
      }
    };

    const checkUser = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const impCode = params.get("impersonate");
        if (impCode) {
          params.delete("impersonate");
          const cleanQs = params.toString();
          const cleanUrl = `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ""}${window.location.hash || ""}`;
          window.history.replaceState({}, "", cleanUrl);

          const exRes = await API.post("/auth/exchange-impersonation", { code: impCode });
          if (exRes.data?.success && exRes.data.student) {
            setStudent(exRes.data.student);
            setIsAdminImpersonation(Boolean(exRes.data.isAdminImpersonation));
            setImpersonatedBy(exRes.data.impersonatedBy || null);
            setAdminReturnUrl(exRes.data.adminReturnUrl || "");
            syncStudentSession(exRes.data.student);
            return;
          }
        }

        const res = await API.get("/auth/me");
        if (res.data.success) {
          setStudent(res.data.student);
          setIsAdminImpersonation(Boolean(res.data.isAdminImpersonation));
          setImpersonatedBy(res.data.impersonatedBy || null);
          setAdminReturnUrl(res.data.adminReturnUrl || "");
          syncStudentSession(res.data.student);
        } else {
          syncStudentSession(null);
        }
      } catch (err) {
        syncStudentSession(null);
      } finally {
        setLoading(false);
      }
    };

    checkUser();

    const handleStorageOrFocus = () => {
      const tabId = sessionStorage.getItem("pahal_tab_student_id");
      const rawUser = localStorage.getItem("pahal_student_user");
      if (!tabId) return;
      try {
        const parsed = rawUser ? JSON.parse(rawUser) : null;
        const parsedKey = getStudentKey(parsed);
        if (!parsedKey || parsedKey !== String(tabId)) {
          window.location.reload();
        }
      } catch (_) {
        window.location.reload();
      }
    };

    const handleStorage = (e) => {
      if (e.key === "pahal_student_user") {
        handleStorageOrFocus();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", handleStorageOrFocus);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", handleStorageOrFocus);
    };
  }, []);

  const login = async (identifier, password, rememberMe) => {
    const res = await API.post("/auth/login", { identifier, password, rememberMe });
    if (res.data.success) {
      localStorage.setItem("pahal_student_user", JSON.stringify(res.data.student));
      const sKey = res.data.student?.id ?? res.data.student?.ID ?? res.data.student?.student_id;
      if (sKey) {
        sessionStorage.setItem("pahal_tab_student_id", String(sKey));
      }
      setStudent(res.data.student);
      setIsAdminImpersonation(false);
      setImpersonatedBy(null);
    }
    return res.data;
  };

  const logout = async () => {
    try {
      await API.post("/auth/logout");
    } catch (_) {}
    localStorage.removeItem("pahal_student_user");
    sessionStorage.removeItem("pahal_tab_student_id");
    setStudent(null);
    setIsAdminImpersonation(false);
    setImpersonatedBy(null);
  };

  const switchImpersonatedStudent = async (targetStudentId) => {
    if (!targetStudentId) return;
    const res = await API.post("/auth/admin-switch-student", { studentId: targetStudentId });
    if (res.data?.success) {
      window.location.href = "/dashboard";
    }
  };

  const exitAdminView = async () => {
    const fallbackUrl =
      adminReturnUrl ||
      (window.location.hostname.endsWith("pahaldesign.com")
        ? "https://lms.pahaldesign.com/students"
        : "http://localhost:5173/students");
    await logout();
    window.location.href = fallbackUrl;
  };

  return (
    <AuthContext.Provider
      value={{
        student,
        setStudent,
        loading,
        isAdminImpersonation,
        impersonatedBy,
        adminReturnUrl,
        login,
        logout,
        switchImpersonatedStudent,
        exitAdminView,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
