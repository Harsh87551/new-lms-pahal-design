import crypto from "crypto";
import pool from "../config/db.js";

function md5(str) {
  return crypto.createHash("md5").update(str).digest("hex");
}

export const login = async (req, res) => {
  try {
    const { contact, password, stayLogin } = req.body;
    if (!contact || !password) {
      return res.status(400).json({ success: false, message: "Contact number and password are required." });
    }

    const cleanContact = String(contact).trim();
    const cleanPassword = String(password).trim();

    const [rows] = await pool.query(
      "SELECT ID, name, contact, email, password, role, type, admin, status, pic, designation, branchid, city, permissions FROM `25_admin_sr` WHERE (contact = ? OR email = ?) AND status = 1 LIMIT 1",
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

    const origin = req.headers.origin || "";
    const host = req.headers.host || "";
    const isLocal =
      host.includes("localhost") ||
      host.includes("127.0.0.1") ||
      origin.includes("localhost") ||
      origin.includes("127.0.0.1");

    const maxAge = stayLogin ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const cookieOptions = {
      httpOnly: true,
      maxAge,
      sameSite: isLocal ? "lax" : "none",
      secure: isLocal ? false : true,
      domain: isLocal ? undefined : (process.env.COOKIE_DOMAIN || undefined),
      path: "/",
    };
    res.cookie("pahal_admin_id", String(user.ID), cookieOptions);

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
  const origin = req.headers.origin || "";
  const host = req.headers.host || "";
  const isLocal =
    host.includes("localhost") ||
    host.includes("127.0.0.1") ||
    origin.includes("localhost") ||
    origin.includes("127.0.0.1");

  res.clearCookie("pahal_admin_id", {
    httpOnly: true,
    sameSite: isLocal ? "lax" : "none",
    secure: isLocal ? false : true,
    domain: isLocal ? undefined : (process.env.COOKIE_DOMAIN || undefined),
    path: "/",
  });
  return res.json({ success: true, message: "Logged out successfully" });
};

export const checkAuth = async (req, res) => {
  try {
    const adminId = req.cookies?.pahal_admin_id || req.headers["x-active-user-id"];
    if (!adminId) {
      return res.json({ success: true, authenticated: false });
    }

    const [rows] = await pool.query(
      "SELECT ID, name, contact, email, role, type, admin, pic, designation, branchid, city as center, permissions FROM `25_admin_sr` WHERE ID = ? AND status = 1 LIMIT 1",
      [adminId]
    );

    if (rows && rows.length > 0) {
      return res.json({ success: true, authenticated: true, user: rows[0] });
    }

    return res.json({ success: true, authenticated: false });
  } catch (err) {
    return res.json({ success: true, authenticated: false });
  }
};