import {
  isUserAdmin,
  isUserSuperAdmin,
  isRoutePermitted,
  hasExplicitPermissions,
} from "./permissionUtils";

const LANDING_ROUTE_PRIORITY = [
  "/dashboard",
  "/user-dashboard",
  "/classes",
  "/courses",
  "/course-category",
  "/subjects",
  "/batches",
  "/lessons",
  "/materials",
  "/past-papers",
  "/assignments",
  "/quizzes",
  "/test-series",
  "/test-reports",
  "/students",
  "/attendance",
  "/lead-details",
  "/enquiry-details",
  "/college-leads",
  "/fees",
  "/announcements",
  "/performance-report",
  "/centre-details",
  "/download-question-lead",
  "/work-with-us",
  "/partner-with-us",
  "/interest-form",
  "/scholarship-test",
  "/contact-us",
  "/settings",
  "/user-access",
  "/profile",
];

/**
 * Determine the primary assigned landing page for a user based on role & Panel Module Permissions.
 */
export const getUserMainLandingRoute = (user, isImpersonating = false) => {
  if (!user) return "/login";

  const lowerRole = (user.role || "").toLowerCase();
  const lowerType = (user.type || "").toLowerCase();
  const lowerDesig = (user.designation || "").toLowerCase();
  const isTestAdmin =
    lowerRole === "test admin" ||
    lowerType === "test admin" ||
    lowerDesig === "test admin";

  if (isTestAdmin && (!hasExplicitPermissions(user) || isRoutePermitted("/test-series", user, isImpersonating))) {
    return "/test-series";
  }

  // Unrestricted Admins & Super Admins (without explicit restricted permissions) land on /dashboard
  if (
    (isUserAdmin(user, isImpersonating) || isUserSuperAdmin(user, isImpersonating)) &&
    lowerType !== "college" &&
    lowerDesig !== "college" &&
    lowerRole !== "college"
  ) {
    return "/dashboard";
  }

  // Users with no explicit permissions string fall back to legacy role/designation routing
  if (!hasExplicitPermissions(user)) {
    const lowerName = (user.name || "").toLowerCase();
    const lowerInst = (user.institutename || user.institute || "").toLowerCase();
    if (
      lowerType === "college" ||
      lowerDesig === "college" ||
      !!(user.collegelist && user.collegelist.trim()) ||
      lowerName.includes("college") ||
      lowerName.includes("university") ||
      lowerName.includes("village") ||
      lowerInst.includes("college") ||
      lowerInst.includes("university")
    ) {
      return "/college-leads";
    }
    if (lowerName.includes("enquiry") || lowerDesig.includes("enquiry")) {
      return "/enquiry-details";
    }
    if (lowerRole.includes("faculty") || lowerType.includes("faculty") || lowerDesig.includes("faculty")) {
      return "/user-dashboard";
    }
    return "/lead-details";
  }

  // Users with explicit Panel Module Permissions land on their first permitted route
  for (const route of LANDING_ROUTE_PRIORITY) {
    if (isRoutePermitted(route, user, isImpersonating)) {
      return route;
    }
  }

  return "/profile";
};
