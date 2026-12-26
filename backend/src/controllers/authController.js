import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";

const RESET_SECRET = process.env.JWT_SECRET || "pahal-lms-admin-reset-secret-2026";

function md5(str) {
  return crypto.createHash("md5").update(str).digest("hex");
}

const isPasswordMatch = async (storedPassword, inputPassword) => {
  const stored = String(storedPassword || "");
  const clean = String(inputPassword || "");
  if (!stored || !clean) return false;
  if (stored === clean || stored.trim() === clean) return true;
  if (stored.toLowerCase() === md5(clean)) return true;
  if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
    try {
      return await bcrypt.compare(clean, stored);
    } catch (_) {
      return false;
    }
  }
  return false;
};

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
    const digitsOnly = cleanContact.replace(/\D/g, "");
    const last10 = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : cleanContact;

    const [rows] = await pool.query(
      `SELECT ID, name, contact, email, password, role, type, admin, status, pic, designation, branchid, city, permissions
       FROM \`25_admin_sr\`
       WHERE (
         TRIM(contact) = ?
         OR RIGHT(REPLACE(REPLACE(REPLACE(TRIM(COALESCE(contact, '')), ' ', ''), '-', ''), '+', ''), 10) = ?
         OR LOWER(TRIM(COALESCE(email, ''))) = LOWER(?)
       )
         AND status = 1
         AND (hide = 0 OR hide IS NULL OR hide = '0')
       ORDER BY ID DESC`,
      [cleanContact, last10, cleanContact]
    );

    if (!rows || rows.length === 0) {
      return res.status(400).json({ success: false, message: "Invalid contact number or password." });
    }

    let matchedUser = null;
    for (const candidate of rows) {
      if (await isPasswordMatch(candidate.password, cleanPassword)) {
        matchedUser = candidate;
        break;
      }
    }

    if (!matchedUser) {
      return res.status(400).json({ success: false, message: "Invalid contact number or password." });
    }

    const user = matchedUser;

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

// POST /api/forgot-password/verify
export const forgotPasswordVerify = async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || "").trim();
    const verifyValue = String(req.body?.verifyValue || "").trim();

    if (!identifier || !verifyValue) {
      return res.status(400).json({
        success: false,
        message: "Please enter your registered mobile/email and verification detail.",
      });
    }

    const digitsOnly = identifier.replace(/\D/g, "");
    const last10 = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : identifier;

    const [rows] = await pool.query(
      `SELECT ID, name, contact, email
       FROM \`25_admin_sr\`
       WHERE (
         TRIM(contact) = ?
         OR RIGHT(REPLACE(REPLACE(REPLACE(TRIM(COALESCE(contact, '')), ' ', ''), '-', ''), '+', ''), 10) = ?
         OR LOWER(TRIM(COALESCE(email, ''))) = LOWER(?)
       )
         AND status = 1
         AND (hide = 0 OR hide IS NULL OR hide = '0')
       ORDER BY ID DESC`,
      [identifier, last10, identifier]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No active account found with that mobile number or email.",
      });
    }

    const verifyLower = verifyValue.toLowerCase();
    const verifyDigits = verifyValue.replace(/\D/g, "");
    const verifyLast10 = verifyDigits.length >= 10 ? verifyDigits.slice(-10) : "";

    const matched = rows.find((u) => {
      const uEmail = String(u.email || "").trim().toLowerCase();
      const uName = String(u.name || "").trim().toLowerCase();
      const uContactDigits = String(u.contact || "").replace(/\D/g, "");
      const uLast10 = uContactDigits.length >= 10 ? uContactDigits.slice(-10) : uContactDigits;

      return (
        (uEmail && uEmail === verifyLower) ||
        (uName && uName === verifyLower) ||
        (verifyLast10 && uLast10 === verifyLast10) ||
        (String(u.contact || "").trim() === verifyValue)
      );
    });

    if (!matched) {
      return res.status(400).json({
        success: false,
        message: "Verification detail did not match the registered email, mobile, or full name on this account.",
      });
    }

    const resetToken = jwt.sign(
      { userId: matched.ID, purpose: "admin_password_reset" },
      RESET_SECRET,
      { expiresIn: "15m" }
    );

    return res.json({
      success: true,
      message: "Account verified! Please set your new password.",
      resetToken,
      userName: matched.name,
    });
  } catch (err) {
    console.error("forgotPasswordVerify error:", err);
    return res.status(500).json({ success: false, message: "Server error: " + err.message });
  }
};

// POST /api/forgot-password/reset
export const resetPassword = async (req, res) => {
  try {
    const resetToken = String(req.body?.resetToken || "").trim();
    const newPassword = String(req.body?.newPassword || "").trim();

    if (!resetToken || !newPassword) {
      return res.status(400).json({ success: false, message: "Reset token and new password are required." });
    }
    if (newPassword.length < 4) {
      return res.status(400).json({ success: false, message: "New password must be at least 4 characters." });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, RESET_SECRET);
    } catch (_) {
      return res.status(400).json({
        success: false,
        message: "Reset session expired or invalid. Please verify your account again.",
      });
    }

    if (!decoded?.userId || decoded?.purpose !== "admin_password_reset") {
      return res.status(400).json({ success: false, message: "Invalid reset token." });
    }

    await pool.query(
      "UPDATE `25_admin_sr` SET password = ? WHERE ID = ? AND status = 1",
      [newPassword, decoded.userId]
    );

    return res.json({
      success: true,
      message: "Password reset successfully! You can now log in with your new password.",
    });
  } catch (err) {
    console.error("resetPassword error:", err);
    return res.status(500).json({ success: false, message: "Server error: " + err.message });
  }
};