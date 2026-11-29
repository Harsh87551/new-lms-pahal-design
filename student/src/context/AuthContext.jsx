import React, { createContext, useContext, useState, useEffect } from "react";
import API from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      const savedToken = localStorage.getItem("pahal_student_token");
      if (!savedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await API.get("/auth/me");
        if (res.data.success) {
          setStudent(res.data.student);
          localStorage.setItem("pahal_student_user", JSON.stringify(res.data.student));
        } else {
          localStorage.removeItem("pahal_student_token");
          localStorage.removeItem("pahal_student_user");
        }
      } catch (err) {
        localStorage.removeItem("pahal_student_token");
        localStorage.removeItem("pahal_student_user");
      } finally {
        setLoading(false);
      }
    };

    checkUser();
  }, []);

  const login = async (identifier, password, rememberMe) => {
    const res = await API.post("/auth/login", { identifier, password, rememberMe });
    if (res.data.success) {
      localStorage.setItem("pahal_student_token", res.data.token);
      localStorage.setItem("pahal_student_user", JSON.stringify(res.data.student));
      setStudent(res.data.student);
    }
    return res.data;
  };

  const logout = async () => {
    try {
      await API.post("/auth/logout");
    } catch (_) {}
    localStorage.removeItem("pahal_student_token");
    localStorage.removeItem("pahal_student_user");
    setStudent(null);
  };

  return (
    <AuthContext.Provider value={{ student, setStudent, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
