import axios from "axios";

const resolveApiBase = () => {
  // 1. Explicit environment variable
  if (import.meta.env.VITE_API_BASE) {
    const base = import.meta.env.VITE_API_BASE.replace(/\/+$/, "");
    return base.endsWith("/student") ? base : `${base}/student`;
  }

  // 2. Browser runtime host detection
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname || "";
    const origin = window.location.origin || "";

    // Production domain detection
    if (hostname.endsWith("pahaldesign.com") || hostname.includes("pahaldesign") || origin.includes("pahaldesign.com")) {
      return "https://apibc.pahaldesign.com/api/student";
    }

    // Localhost dev environment (pointing to merged backend on port 5001)
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return "http://localhost:3009/api/student";
    }
  }

  return "http://localhost:3009/api/student";
};

export const API_BASE = resolveApiBase();

export const getBackendOrigin = () => API_BASE.replace(/\/api\/student\/?$/, "").replace(/\/api\/?$/, "");

export const resolveRichMediaUrls = (html) => {
  if (!html) return "";
  const origin = getBackendOrigin();
  return String(html)
    .replace(/src=(["'])(\/uploads\/[^"']+)\1/gi, `src=$1${origin}$2$1`)
    .replace(/src=(["'])https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/[^"']+)\1/gi, `src=$1${origin}$2$1`);
};

const API = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

// Attach token from localStorage if available
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("pahal_student_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Intercept 401s for clean logout
API.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response && error.response.status === 401) {
      if (!window.location.pathname.includes("/login")) {
        localStorage.removeItem("pahal_student_token");
        localStorage.removeItem("pahal_student_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default API;
