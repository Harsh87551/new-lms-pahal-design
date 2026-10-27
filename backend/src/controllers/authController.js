import crypto from "crypto";
import pool from "../config/db.js";

function md5(str) {
  return crypto.createHash("md5").update(str).digest("hex");
}

function sha1(str) {
  return crypto.createHash("sha1").update(str).digest("hex");
}

export const login = async (req, res) => {
  try {
    const { contact, password, stayLogin } = req.body;
    if (!contact || !password) {
      return res.status(400).json({ success: false, message: "Contact number / email and password are required." });
    }

    const cleanContact = String(contact).trim();
    const cleanPassword = String(password).trim();
    const rawPassword = String(password);

    // Normalize phone number (digits only and last 10 digits for Indian standard numbers)
    const phoneDigits = cleanContact.replace(/\D/g, "");
    const last10Digits = phoneDigits.length >= 10 ? phoneDigits.slice(-10) : "";

    // 1. Search in 25_admin_sr (supports exact contact, 10-digit mobile, email, name, or admin alias)
    const [rows] = await pool.query(
      `SELECT ID, name, contact, email, password, role, type, admin, status, pic, designation, branchid, city, permissions 
       FROM \`25_admin_sr\` 
       WHERE (
         contact = ? 
         OR (? != '' AND contact = ?)
         OR email = ? 
         OR LOWER(email) = LOWER(?)
         OR LOWER(name) = LOWER(?)
         OR (LOWER(?) = 'admin' AND admin = 1)
       ) 
       LIMIT 1`,
      [cleanContact, last10Digits, last10Digits, cleanContact, cleanContact, cleanContact, cleanContact]
    );

    let user = null;
    let isStudent = false;

    if (rows && rows.length > 0) {
      const adminCandidate = rows[0];

      // Check account active status
      if (Number(adminCandidate.status) !== 1) {
        return res.status(403).json({
          success: false,
          message: "Your account is currently inactive. Please contact the administrator.",
        });
      }

      const storedPass = String(adminCandidate.password || "").trim();
      const inputPassMd5 = md5(cleanPassword).toLowerCase();
      const inputPassSha1 = sha1(cleanPassword).toLowerCase();

      const passwordMatch =
        storedPass === cleanPassword ||
        storedPass === rawPassword ||
        storedPass.toLowerCase() === inputPassMd5 ||
        storedPass.toLowerCase() === inputPassSha1;

      if (!passwordMatch) {
        return res.status(400).json({ success: false, message: "Invalid contact number or password." });
      }

      user = adminCandidate;
    } else {
      // 2. Check students table if not found in 25_admin_sr
      const [studentRows] = await pool.query(
        `SELECT ID, name, email, contact, student_id, batchname, course, status, branchid, city 
         FROM \`students\` 
         WHERE (
           student_id = ? 
           OR contact = ? 
           OR (? != '' AND contact = ?) 
           OR email = ? 
           OR LOWER(email) = LOWER(?)
           OR LOWER(name) = LOWER(?)
         ) 
         LIMIT 1`,
        [cleanContact, cleanContact, last10Digits, last10Digits, cleanContact, cleanContact, cleanContact]
      );

      if (studentRows && studentRows.length > 0) {
        const student = studentRows[0];
        if (Number(student.status) !== 1) {
          return res.status(403).json({
            success: false,
            message: "Student account is inactive. Please contact your center administrator.",
          });
        }

        // Student password check (allows mobile number, student_id, or common default passwords)
        const allowedStudentPasswords = [
          String(student.contact || "").trim(),
          String(student.student_id || "").trim(),
          "pahal123",
          "123456",
          "1234",
        ].filter(Boolean);

        const isStudentPassValid = allowedStudentPasswords.includes(cleanPassword);
        if (!isStudentPassValid) {
          return res.status(400).json({ success: false, message: "Invalid contact number or password." });
        }

        isStudent = true;
        user = {
          ID: `st_${student.ID}`,
          name: student.name,
          contact: student.contact,
          email: student.email,
          role: "Student",
          type: "Student",
          admin: 0,
          pic: "",
          designation: "Student",
          branchid: student.branchid || 0,
          city: student.city || "",
          permissions: "student",
          student_id: student.student_id,
          batchname: student.batchname,
          course: student.course,
        };
      }
    }

    if (!user) {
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
        student_id: user.student_id,
        batchname: user.batchname,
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

    // Check if student session
    if (String(adminId).startsWith("st_")) {
      const realStudentId = String(adminId).replace(/^st_/, "");
      const [stRows] = await pool.query(
        "SELECT ID, name, contact, email, student_id, batchname, course, branchid, city as center FROM `students` WHERE ID = ? AND status = 1 LIMIT 1",
        [realStudentId]
      );
      if (stRows && stRows.length > 0) {
        const st = stRows[0];
        return res.json({
          success: true,
          authenticated: true,
          user: {
            id: `st_${st.ID}`,
            name: st.name,
            contact: st.contact,
            email: st.email,
            role: "Student",
            type: "Student",
            admin: 0,
            pic: "",
            designation: "Student",
            branchid: st.branchid || 0,
            center: st.center || "",
            permissions: "student",
            student_id: st.student_id,
            batchname: st.batchname,
            course: st.course,
          },
        });
      }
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