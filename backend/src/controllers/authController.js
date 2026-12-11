import crypto from "crypto";
import pool from "../config/db.js";

function md5(str) {
  return crypto.createHash("md5").update(str).digest("hex");
}

const getAdminCookieOptions = (req, maxAgeMs) => {
  const origin = String(req.headers.origin || "");
  const host = String(req.headers.host || "");
  const isHttps =
    Boolean(req.secure) ||
    req.headers["x-forwarded-proto"] === "https" ||
    origin.startsWith("https://");
  const isPahalDomain =
    host.includes("pahaldesign.com") || origin.includes("pahaldesign.com");

  const opts = {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
  };
  if (typeof maxAgeMs === "number") {
    opts.maxAge = maxAgeMs;
  }
  if (isPahalDomain) {
    opts.domain = ".pahaldesign.com";
  }
  return opts;
};

export const login = async (req, res) => {
  try {
    const { contact, password, stayLogin } = req.body;
    if (!contact || !password) {
      return res.status(400).json({ success: false, message: "Contact number and password are required." });
    }

    const cleanContact = String(contact).trim();
    const cleanPassword = String(password).trim();

    const [rows] = await pool.query(
      `SELECT ID, name, contact, email, password, role, type, admin, status, pic, designation, branchid, city, permissions
       FROM \`25_admin_sr\`
       WHERE (TRIM(contact) = ? OR LOWER(TRIM(email)) = LOWER(?))
         AND status = 1
         AND (hide = 0 OR hide IS NULL OR hide = '0')
       ORDER BY ID DESC
       LIMIT 1`,
      [cleanContact, cleanContact]
    );

    if (!rows || rows.length === 0) {
      return res.status(400).json({ success: false, message: "Invalid contact number or password." });
    }

    const user = rows[0];
    const passwordMatch = user.password === cleanPassword || user.password === md5(cleanPassword);

    if (!passwordMatch) {
      return res.status(400).json({ success: false, message: "Invalid contact number or password." });
    }

    const maxAge = stayLogin ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    res.cookie("pahal_admin_id", String(user.ID), getAdminCookieOptions(req, maxAge));

    return res.json({
      success: true,
      message: "Login successful",
      user: {
        id: user.ID,
        name: user.name,
        contact: user.contact,
        email: user.email,
        role: user.role,
        type: user.type,
        admin: user.admin,
        pic: user.pic,
        designation: user.designation,
        branchid: user.branchid,
        center: user.city,
        permissions: user.permissions || "",
      },
    });
  } catch (err) {
    console.error("Auth login error:", err);
    return res.status(500).json({ success: false, message: "Server error: " + err.message });
  }
};

export const logout = (req, res) => {
  res.clearCookie("pahal_admin_id", getAdminCookieOptions(req));
  return res.json({ success: true, message: "Logged out successfully" });
};

export const checkAuth = async (req, res) => {
  try {
    const adminId =
      req.headers["x-active-user-id"] ||
      req.query?.userId ||
      req.cookies?.pahal_admin_id;
    if (!adminId) {
      return res.json({ success: true, authenticated: false });
    }

    const [rows] = await pool.query(
      `SELECT ID, name, contact, email, role, type, admin, pic, designation, branchid, city as center, permissions
       FROM \`25_admin_sr\`
       WHERE ID = ? AND status = 1 AND (hide = 0 OR hide IS NULL OR hide = '0')
       LIMIT 1`,
      [adminId]
    );

    if (rows && rows.length > 0) {
      const u = rows[0];
      return res.json({
        success: true,
        authenticated: true,
        user: {
          id: u.ID,
          name: u.name,
          contact: u.contact,
          email: u.email,
          role: u.role,
          type: u.type,
          admin: u.admin,
          pic: u.pic,
          designation: u.designation,
          branchid: u.branchid,
          center: u.center,
          permissions: u.permissions || "",
        },
      });
    }

    return res.json({ success: true, authenticated: false });
  } catch (err) {
    return res.json({ success: true, authenticated: false });
  }
};