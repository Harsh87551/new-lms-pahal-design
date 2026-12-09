import pool from "../config/db.js";

/**
 * Public endpoints that do not require administrator authentication
 */
const PUBLIC_PATHS = [
  "/api/health",
  "/api/login",
  "/api/logout",
  "/api/check_auth",
  "/api/auth/student-login",
  "/api/lms/student-login",
];

const PUBLIC_POST_PATHS = [
  "/api/enquiries",
  "/api/lms/enquiries",
  "/api/scholarship/applicants",
  "/api/lms/scholarship/applicants",
];

/**
 * Strict Admin Authentication Middleware
 * Enforces that:
 * 1. Students cannot access any admin endpoint.
 * 2. Unauthenticated callers are rejected before touching admin controllers or queries.
 * 3. Only active staff / admins from `25_admin_sr` are permitted to execute admin endpoints.
 */
export const requireAdminAuth = async (req, res, next) => {
  try {
    const fullUrl = req.originalUrl || req.url || "";
    const cleanPath = fullUrl.split("?")[0];

    // 1. Exclude student panel routes (must match /api/student/ or /api/student exactly, NOT /api/students!)
    if (
      cleanPath === "/api/student" ||
      cleanPath.startsWith("/api/student/") ||
      cleanPath === "/student" ||
      cleanPath.startsWith("/student/")
    ) {
      return next();
    }

    // 2. Exclude static uploads and public health/auth check
    if (cleanPath.startsWith("/uploads") || cleanPath.startsWith("/api/uploads") || PUBLIC_PATHS.includes(cleanPath)) {
      return next();
    }

    // 3. Exclude public lead/enquiry submissions
    if (req.method === "POST" && PUBLIC_POST_PATHS.includes(cleanPath)) {
      return next();
    }

    // 4. BLOCK STUDENTS: If student token/cookie is present and no admin id, explicitly reject
    const hasStudentToken =
      Boolean(req.cookies?.pahal_student_token) ||
      (req.headers.authorization && req.headers.authorization.startsWith("Bearer"));

    const rawUserId =
      req.headers["x-active-user-id"] ||
      req.query?.userId ||
      req.body?.userId ||
      req.cookies?.pahal_admin_id;

    if (!rawUserId) {
      if (hasStudentToken) {
        return res.status(403).json({
          success: false,
          message: "Access Denied: Students are not permitted to access administrator endpoints.",
        });
      }
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in to an administrator account.",
      });
    }

    // 5. Verify against active records in 25_admin_sr
    const [rows] = await pool.query(
      "SELECT ID, name, contact, email, role, type, admin, status, branchid, city, permissions FROM `25_admin_sr` WHERE ID = ? AND status = 1 LIMIT 1",
      [rawUserId]
    );

    if (!rows || rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: Administrator account not found or deactivated.",
      });
    }

    // Attach verified admin user details
    const adminUser = rows[0];
    req.adminUser = adminUser;

    // 6. Enforce module-level RBAC on restricted admin API endpoints
    const lowerRole = (adminUser.role || "").toLowerCase();
    const lowerType = (adminUser.type || "").toLowerCase();
    const lowerDesig = (adminUser.designation || "").toLowerCase();
    const permSet = new Set(
      String(adminUser.permissions || "")
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => !isNaN(n) && n > 0)
    );
    const hasExplicitPerms = permSet.size > 0;
    const isMasterAdmin =
      Number(adminUser.ID) === 1 ||
      (!hasExplicitPerms &&
        (Number(adminUser.admin) === 1 ||
          lowerRole === "admin" ||
          lowerType === "admin" ||
          lowerDesig === "web admin" ||
          lowerDesig === "admin"));
    const isSuperAdmin =
      !hasExplicitPerms &&
      (lowerRole.includes("super admin") ||
        lowerRole.includes("superadmin") ||
        lowerType.includes("super admin") ||
        lowerType.includes("superadmin") ||
        lowerDesig.includes("super admin") ||
        lowerDesig.includes("superadmin") ||
        Number(adminUser.ID) === 2);

    if (!isMasterAdmin) {

      // Super Admin has full access except Page Structure / Icon Menu unless explicitly granted
      if (isSuperAdmin) {
        if (
          req.method !== "GET" &&
          (cleanPath.startsWith("/api/console-settings/navigation-order") ||
            cleanPath.startsWith("/api/page-structure") ||
            cleanPath.startsWith("/api/icon-menu"))
        ) {
          const allowed = permSet.has(12) || permSet.has(13) || permSet.has(711) || permSet.has(714);
          if (!allowed) {
            return res.status(403).json({
              success: false,
              message: "Access Denied: You do not have permission to modify Page Structure.",
            });
          }
        }
        return next();
      }

      // Restricted staff / operator permission map (if permissions are configured)
      if (permSet.size > 0) {
        const API_PERM_RULES = [
          { prefix: "/api/enquiries", ids: [55] },
          { prefix: "/api/leads-manager", ids: [22, 6, 10, 15, 16, 18, 19, 21, 24, 50, 51, 64, 65, 66, 67, 68] },
          { prefix: "/api/college-leads", ids: [50] },
          { prefix: "/api/download-question-leads", ids: [51] },
          { prefix: "/api/students", ids: [63, 411, 62, 412, 56, 57, 413, 414, 47, 211, 69, 213] },
          { prefix: "/api/admissions", ids: [56, 57, 413, 63, 411] },
          { prefix: "/api/fees/received", ids: [60, 511] },
          { prefix: "/api/fees/outstanding", ids: [58, 512, 59] },
          { prefix: "/api/test-series", ids: [321, 322, 323, 67, 324] },
          { prefix: "/api/lms/test-series", ids: [321, 322, 323, 67, 324] },
          { prefix: "/api/lms/materials", ids: [223] },
          { prefix: "/api/lms/lessons", ids: [222] },
          { prefix: "/api/live-classes", ids: [70, 221] },
          { prefix: "/api/announcements", ids: [610] },
          { prefix: "/api/performance-report", ids: [4, 630] },
          { prefix: "/api/user-access", ids: [3, 713] },
          { prefix: "/api/hrmembers", ids: [3, 713] },
          { prefix: "/api/hidden-items", ids: [717] },
          { prefix: "/api/website-settings", ids: [11, 712] },
          { prefix: "/api/logfiles", ids: [42, 715] },
        ];

        const matchedRule = API_PERM_RULES.find((r) => cleanPath.startsWith(r.prefix));
        if (matchedRule && !matchedRule.ids.some((id) => permSet.has(id))) {
          return res.status(403).json({
            success: false,
            message: "Access Denied: You do not have permission for this module.",
          });
        }
      }
    }

    next();
  } catch (err) {
    console.error("requireAdminAuth middleware error:", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error during admin authentication: " + err.message,
    });
  }
};

export default requireAdminAuth;
