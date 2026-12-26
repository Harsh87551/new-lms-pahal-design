import pool from "../config/db.js";

/**
 * Resolves the authenticated / active user context from request headers, query params, body, or cookies.
 */
export const getUserContext = async (req) => {
  try {
    const rawUserId =
      req.headers["x-active-user-id"] ||
      req.query?.userId ||
      req.body?.userId ||
      req.cookies?.pahal_admin_id;

    if (!rawUserId) {
      return { id: null, isAdmin: false, user: null };
    }

    const [rows] = await pool.query(
      "SELECT ID, name, role, type, admin, branchid, city as center, branches, designation, permissions, collegename, institute FROM `25_admin_sr` WHERE ID = ? AND status = 1 LIMIT 1",
      [rawUserId]
    );

    if (rows && rows.length > 0) {
      const u = rows[0];
      const rLower = (u.role || "").toLowerCase().trim();
      const tLower = (u.type || "").toLowerCase().trim();
      const dLower = (u.designation || "").toLowerCase().trim();

      const isSuperAdmin =
        Number(u.admin) === 1 ||
        rLower.includes("super admin") ||
        rLower.includes("superadmin") ||
        tLower.includes("super admin") ||
        tLower.includes("superadmin") ||
        dLower.includes("super admin") ||
        dLower.includes("superadmin") ||
        (tLower === "institute" && (dLower.includes("admin") || rLower.includes("admin")));

      const isAdmin =
        isSuperAdmin ||
        Number(u.admin) === 1 ||
        rLower === "admin" ||
        tLower === "admin" ||
        dLower === "web admin" ||
        dLower === "admin";

      const isManager =
        !isAdmin &&
        (rLower.includes("manager") ||
          tLower.includes("manager") ||
          dLower.includes("manager"));

      const isCollege =
        !isAdmin &&
        (tLower === "college" ||
          dLower === "college" ||
          rLower === "college" ||
          Boolean(u.collegename && String(u.collegename).trim() !== ""));

      return {
        id: Number(u.ID),
        name: u.name || "",
        role: u.role || (isCollege ? "College" : (isAdmin ? "Admin" : "User")),
        type: u.type || (isCollege ? "College" : (isAdmin ? "Admin" : "")),
        designation: u.designation || (isCollege ? "College" : (isAdmin ? "Super Admin" : (isManager ? "Manager" : "User"))),
        admin: isAdmin ? 1 : 0,
        branchid: u.branchid ? Number(u.branchid) : null,
        center: u.center || "",
        branches: u.branches || "",
        permissions: u.permissions || "",
        collegename: u.collegename || "",
        institute: u.institute || "",
        isCollege,
        isSuperAdmin,
        isManager,
        isAdmin,
        user: u,
      };
    }
  } catch (err) {
    console.error("getUserContext error:", err.message);
  }

  return { id: null, isAdmin: true, user: null };
};

/**
 * Returns a WHERE SQL fragment and parameter list to scope leads (tech_lead1 / tech_lead2) strictly to the active user if not admin.
 */
export const getLeadUserScope = (ctx) => {
  if (!ctx || ctx.isAdmin || !ctx.id) {
    return { clause: null, params: [] };
  }

  // If the active user is a College Partner, strictly match leads allotted to this college
  if (ctx.isCollege) {
    const collegeConditions = [
      "FIND_IN_SET(?, collegelist) > 0",
      "collegelist = ?",
      "collegelist LIKE ?",
      "collegelist LIKE ?",
      "collegelist LIKE ?",
    ];
    const params = [
      String(ctx.id),
      String(ctx.id),
      `${ctx.id},%`,
      `%,${ctx.id}`,
      `%,${ctx.id},%`,
    ];

    if (ctx.collegename && ctx.collegename.trim() !== "") {
      collegeConditions.push("collegelist LIKE ?");
      params.push(`%${ctx.collegename.trim()}%`);
    }

    return {
      clause: `(${collegeConditions.join(" OR ")})`,
      params,
    };
  }

  // Standard user / counselor / operator scoping: match assigned ID, creator ID, owner email/name, branch ID, or centre
  const userConditions = ["assignid = ?", "addedby = ?"];
  const params = [ctx.id, ctx.id];

  if (ctx.branchid && Number(ctx.branchid) > 0) {
    userConditions.push("branchid = ?");
    params.push(Number(ctx.branchid));
  }
  if (ctx.center && String(ctx.center).trim() !== "" && String(ctx.center).toLowerCase() !== "na") {
    userConditions.push("centre LIKE ?");
    params.push(`%${String(ctx.center).trim()}%`);
  }
  if (ctx.name && String(ctx.name).trim() !== "") {
    userConditions.push("centre LIKE ?");
    params.push(`%${String(ctx.name).trim()}%`);
  }
  if (ctx.user?.email && String(ctx.user.email).trim() !== "") {
    userConditions.push("owner = ?");
    params.push(String(ctx.user.email).trim());
  }

  return {
    clause: `(${userConditions.join(" OR ")})`,
    params,
  };
};

/**
 * Returns a WHERE SQL fragment and parameter list to scope enquiries strictly to the active user if not admin.
 */
export const getEnquiryUserScope = (ctx) => {
  if (!ctx || ctx.isAdmin || !ctx.id) {
    return { clause: null, params: [] };
  }

  return {
    clause: "(counselor_id = ? OR counselor_id = ?)",
    params: [String(ctx.id), ctx.name],
  };
};

/**
 * Returns a WHERE SQL fragment and parameter list to scope students / admissions strictly to the active user if not admin.
 */
export const getStudentUserScope = (ctx) => {
  if (!ctx || ctx.isAdmin || ctx.isManager || !ctx.id) {
    return { clause: null, params: [] };
  }

  const permSet = new Set(
    String(ctx.permissions || "")
      .split(",")
      .map((s) => Number(s.trim()))
      .filter(Boolean)
  );
  const roleLower = String(ctx.role || "").toLowerCase().trim();
  const desigLower = String(ctx.designation || "").toLowerCase().trim();
  const hasExplicitStudentAccess =
    permSet.has(63) ||
    permSet.has(411) ||
    permSet.has(56) ||
    permSet.has(57) ||
    permSet.has(413) ||
    roleLower.includes("test admin") ||
    desigLower.includes("test admin") ||
    roleLower.includes("faculty") ||
    desigLower.includes("faculty");

  if (hasExplicitStudentAccess) {
    return { clause: null, params: [] };
  }

  return {
    clause: "(counselor_id = ? OR counselor_id = ? OR adminid = ?)",
    params: [String(ctx.id), ctx.name, ctx.id],
  };
};

/**
 * Returns a WHERE SQL fragment and parameter list to scope performance reports to the active user if not admin.
 */
export const getPerformanceUserScope = (ctx) => {
  if (!ctx || ctx.isAdmin || !ctx.id) {
    return { clause: null, params: [] };
  }

  return {
    clause: "(userid = ? OR username = ? OR username LIKE ?)",
    params: [String(ctx.id), ctx.name, `%${ctx.name}%`],
  };
};
