import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// Definition of routes explicitly owned by CRM vs LMS
const CRM_EXCLUSIVE_ROUTES = [
  "/lead-manager",
  "/lead-details",
  "/enquiries",
  "/enquiry-details",
  "/enquiry",
  "/admissions",
  "/admission",
  "/college-leads",
  "/download-question-lead",
  "/interest-form",
  "/contact-us",
  "/partner-with-us",
  "/work-with-us",
  "/lead-integration",
  "/integration",
  "/lead-source",
  "/lead-status",
  "/lead-sub-stage",
];

const LMS_EXCLUSIVE_ROUTES = [
  "/courses",
  "/course-details",
  "/subjects",
  "/batches",
  "/batch-details",
  "/batchdetails",
  "/classes",
  "/online-classes",
  "/live-class",
  "/live-classes",
  "/add-live-class",
  "/add-new-class",
  "/students-live",
  "/add-student-live",
  "/addclasses",
  "/lectures",
  "/lessons",
  "/materials",
  "/assignments",
  "/submissions",
  "/quizzes",
  "/results",
  "/test-series",
  "/online-test-series",
  "/mock-tests",
  "/test-frontend",
  "/question-bank",
  "/test-reports",
  "/scholarship-test",
  "/attendance",
  "/page-structure-lms",
];

export const ModuleContext = createContext({
  module: "crm",
  setModule: () => {},
  switchModule: () => {},
  isCrm: true,
  isLms: false,
});

export const useModule = () => useContext(ModuleContext);

const getInitialModule = () => {
  if (typeof window === "undefined") return "crm";
  const path = window.location.pathname.toLowerCase();

  // Check URL first
  for (const r of CRM_EXCLUSIVE_ROUTES) {
    if (path.startsWith(r)) return "crm";
  }
  for (const r of LMS_EXCLUSIVE_ROUTES) {
    if (path.startsWith(r)) return "lms";
  }

  // Fallback to persisted preference
  try {
    const saved = localStorage.getItem("pahal_active_module");
    if (saved === "crm" || saved === "lms") return saved;
  } catch {}

  // Default to CRM as option #1 in objective
  return "crm";
};

export const ModuleProvider = ({ children }) => {
  const [module, setModuleState] = useState(getInitialModule);
  const location = useLocation();
  const navigate = useNavigate();

  // Persist module changes to localStorage
  const setModule = useCallback((nextModule) => {
    if (nextModule !== "crm" && nextModule !== "lms") return;
    setModuleState(nextModule);
    try {
      localStorage.setItem("pahal_active_module", nextModule);
    } catch {}
  }, []);

  // Smooth module switcher handler with smart routing
  const switchModule = useCallback(
    (targetModule) => {
      if (targetModule === module) return;
      setModule(targetModule);

      const path = location.pathname.toLowerCase();

      // If user is currently on an exclusive route of the OTHER module, navigate to dashboard
      if (targetModule === "crm") {
        const isLmsOnly = LMS_EXCLUSIVE_ROUTES.some((r) => path.startsWith(r));
        if (isLmsOnly) {
          navigate("/dashboard");
        }
      } else if (targetModule === "lms") {
        const isCrmOnly = CRM_EXCLUSIVE_ROUTES.some((r) => path.startsWith(r));
        if (isCrmOnly) {
          navigate("/dashboard");
        }
      }
      // If on /dashboard or shared routes (/students, /received-fee, /profile, etc.), remain on page
    },
    [module, location.pathname, navigate, setModule]
  );

  // Auto-sync module when user navigates directly or via browser history
  useEffect(() => {
    const path = location.pathname.toLowerCase();

    for (const r of CRM_EXCLUSIVE_ROUTES) {
      if (path.startsWith(r)) {
        if (module !== "crm") {
          setModule("crm");
        }
        return;
      }
    }

    for (const r of LMS_EXCLUSIVE_ROUTES) {
      if (path.startsWith(r)) {
        if (module !== "lms") {
          setModule("lms");
        }
        return;
      }
    }
  }, [location.pathname, module, setModule]);

  const value = {
    module,
    setModule,
    switchModule,
    isCrm: module === "crm",
    isLms: module === "lms",
  };

  return <ModuleContext.Provider value={value}>{children}</ModuleContext.Provider>;
};

export default ModuleProvider;
