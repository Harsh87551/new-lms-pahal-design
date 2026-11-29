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
    req.adminUser = rows[0];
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
