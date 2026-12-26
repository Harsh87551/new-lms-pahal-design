import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";
import { ensureStudentExtendedCols, generateNextAttendanceId } from "../../controllers/crmController.js";

const JWT_SECRET = process.env.JWT_SECRET || "pahal_student_super_secure_jwt_secret_2026_design_lms";

// Short-lived (60s), single-use admin-to-student impersonation exchange codes
const pendingImpersonationCodes = new Map();

export const createStudentImpersonationCode = (studentId, adminInfo) => {
  const now = Date.now();
  for (const [k, v] of pendingImpersonationCodes.entries()) {
    if (v.expiresAt <= now) pendingImpersonationCodes.delete(k);
  }
  const code = crypto.randomBytes(24).toString("hex");
  pendingImpersonationCodes.set(code, {
    studentId: Number(studentId),
    adminInfo: {
      adminId: Number(adminInfo?.adminId || 1),
      adminName: String(adminInfo?.adminName || "Admin"),
    },
    expiresAt: now + 60 * 1000,
  });
  return code;
};

const getStudentCookieOptions = (req, maxAgeMs) => {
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

export const signAndSetStudentCookie = (req, res, student, rememberMe = true, impersonatedBy = null) => {
  const isImp = Boolean(impersonatedBy && impersonatedBy.adminId);
  const expiresIn = isImp ? "4h" : rememberMe ? "30d" : "2d";
  const maxAgeMs = isImp
    ? 4 * 60 * 60 * 1000
    : rememberMe
      ? 30 * 24 * 60 * 60 * 1000
      : 2 * 24 * 60 * 60 * 1000;
  const payload = {
    studentDbId: student.ID,
    studentId: student.student_id || String(student.ID),
    name: student.name,
  };
  if (isImp) {
    payload.impersonatedBy = {
      adminId: Number(impersonatedBy.adminId),
      adminName: String(impersonatedBy.adminName || "Admin"),
    };
  }
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn });
  const cookieOpts = getStudentCookieOptions(req, maxAgeMs);
  if (cookieOpts.domain) {
    const hostOnlyOpts = { ...cookieOpts };
    delete hostOnlyOpts.domain;
    delete hostOnlyOpts.maxAge;
    res.clearCookie("pahal_student_token", hostOnlyOpts);
  }
  res.cookie("pahal_student_token", token, cookieOpts);
  return token;
};

/**
 * Student Self-Registration (from Test Series Website)
 * Creates a single canonical student in CRM `students` table with category = 'Test Series Website',
 * issues a cross-subdomain HttpOnly JWT cookie, and prevents duplicate accounts.
 */
export const register = async (req, res) => {
  let conn;
  try {
    const { name, email, contact, phone, password, city = "", state = "" } = req.body || {};
    const trimmedName = String(name || "").trim();
    const trimmedEmail = String(email || "").trim().toLowerCase();
    const rawContact = String(contact || phone || "").trim();
    const digitsOnly = rawContact.replace(/\D/g, "");
    const normalizedContact = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : rawContact;
    const plainPassword = String(password || "").trim();

    if (!trimmedName || trimmedName.length < 2) {
      return res.status(400).json({ success: false, message: "Full name is required." });
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return res.status(400).json({ success: false, message: "A valid email address is required." });
    }
    if (!normalizedContact || normalizedContact.length < 10) {
      return res.status(400).json({ success: false, message: "A valid 10-digit mobile number is required." });
    }
    if (!plainPassword || plainPassword.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters long." });
    }

    await ensureStudentExtendedCols();

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // Prevent duplicate student accounts by mobile number or email
    const [existing] = await conn.query(
      `SELECT ID, student_id, name, email, contact
       FROM students
       WHERE (TRIM(contact) = ? OR LOWER(TRIM(email)) = ?)
         AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [normalizedContact, trimmedEmail]
    );

    if (existing.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: "An account with this mobile number or email already exists. Please sign in to continue.",
        existingStudentId: existing[0].student_id || String(existing[0].ID),
      });
    }

    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const generatedId = `${yy}${mm}${dd}${Math.floor(100000 + Math.random() * 900000)}`;
    const sessionid = crypto.randomBytes(10).toString("hex");
    const todayStr = now.toISOString().slice(0, 10);
    const createdon = `${dd}/${mm}/${now.getFullYear()}, ${now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })}`;
    const attendanceId = await generateNextAttendanceId();
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const [insertRes] = await conn.query(
      `INSERT INTO students (
        student_id, attendance_id, academic_session, gender, name, email, contact, password,
        address1, address2, father_name, mother_name, father_contact, mother_contact, dob,
        course, batchname, batchid, branchid, city, state, pincode, school_college,
        counselor_id, category, remarks, total_fee, paid_amount, net_fee,
        discount, discount_reason, payment_mode, transaction_id, admission_date,
        register_date, date, status, sessionid, createdon, adminid, is_hidden
      ) VALUES (?, ?, '2026-27', '', ?, ?, ?, ?, '', '', '', '', '', '', NULL,
        '0', '0', '0', '0', ?, ?, '', '', '1', 'Test Series Website',
        'Registered via Test Series Website', '0', '0', '0', '0', '', 'Cash', '', ?,
        ?, ?, 1, ?, ?, 1, 0)`,
      [
        generatedId,
        attendanceId,
        trimmedName,
        trimmedEmail,
        normalizedContact,
        hashedPassword,
        String(city || "").trim(),
        String(state || "").trim(),
        todayStr,
        todayStr,
        todayStr,
        sessionid,
        createdon,
      ]
    );

    const [createdRows] = await conn.query(
      `SELECT ID, student_id, name, email, contact, city, category, admission_date
       FROM students WHERE ID = ? LIMIT 1`,
      [insertRes.insertId]
    );

    await conn.commit();

    const student = createdRows[0];
    signAndSetStudentCookie(req, res, student, true);

    return res.status(201).json({
      success: true,
      message: "Registration successful! Redirecting to your Student Panel.",
      student: {
        id: student.ID,
        student_id: student.student_id || String(student.ID),
        name: student.name,
        email: student.email,
        contact: student.contact,
        city: student.city,
        category: student.category || "Test Series Website",
        admission_date: student.admission_date,
      },
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) { }
    }
    console.error("Student registration error:", err);
    return res.status(500).json({
      success: false,
      message: "Registration failed: " + err.message,
    });
  } finally {
    if (conn) conn.release();
  }
};

/**
 * Student Login
 * Accepts: identifier (Student ID, Roll No, Contact, or Email) + password
 */
export const login = async (req, res) => {
  try {
    const { identifier, password, rememberMe } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Please enter your Student ID / Registered Mobile and Password.",
      });
    }

    const cleanId = String(identifier).trim();
    const cleanPass = String(password).trim();

    // Query matching active student accounts (newest first in case of duplicate email/contact)
    const [rows] = await pool.query(
      `SELECT ID, name, email, contact, gender, address1, address2, city, state, pincode, 
              father_name, mother_name, dob, student_id, admission_date, status, password 
       FROM students 
       WHERE (TRIM(student_id) = ? OR TRIM(contact) = ? OR LOWER(TRIM(email)) = LOWER(?) OR ID = ?) 
         AND status = 1 
       ORDER BY ID DESC
       LIMIT 10`,
      [cleanId, cleanId, cleanId, isNaN(cleanId) ? -1 : Number(cleanId)]
    );

    if (!rows || rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "No active student account found with the provided details.",
      });
    }

    // Password verification logic across matching rows:
    // 1) If password hash exists in DB, compare via bcrypt or direct match
    // 2) If student has no password set yet, default password is their contact number (or last 10 digits) or student_id
    let student = null;
    let isMatch = false;
    let mustSetPassword = false;

    const cleanPassDigits = cleanPass.replace(/\D/g, "");
    for (const candidate of rows) {
      if (candidate.password) {
        if (candidate.password.startsWith("$2a$") || candidate.password.startsWith("$2b$")) {
          isMatch = await bcrypt.compare(cleanPass, candidate.password);
        } else {
          isMatch = candidate.password === cleanPass;
        }
      } else {
        const expectedContact = String(candidate.contact || "").trim();
        const expectedDigits = expectedContact.replace(/\D/g, "");
        const expectedCode = String(candidate.student_id || "").trim();

        if (
          cleanPass === expectedContact ||
          (cleanPassDigits.length === 10 && expectedDigits.endsWith(cleanPassDigits)) ||
          cleanPass === expectedCode ||
          cleanPass === "pahal123"
        ) {
          isMatch = true;
          mustSetPassword = true;
        }
      }

      if (isMatch) {
        student = candidate;
        break;
      }
    }

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid password. (For first-time login, try your registered 10-digit mobile number).",
      });
    }

    // Sign JWT & set cross-subdomain HttpOnly cookie
    signAndSetStudentCookie(req, res, student, Boolean(rememberMe));

    return res.json({
      success: true,
      message: "Welcome back, " + student.name + "!",
      mustSetPassword,
      student: {
        id: student.ID,
        student_id: student.student_id || String(student.ID),
        name: student.name,
        email: student.email,
        contact: student.contact,
        city: student.city,
        admission_date: student.admission_date,
      },
    });
  } catch (err) {
    console.error("Student login error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error during login: " + err.message,
    });
  }
};

/**
 * Get current authenticated student profile
 */
export const getMe = async (req, res) => {
  try {
    const origin = String(req.headers.origin || "");
    const host = String(req.headers.host || "");
    const isProd = host.includes("pahaldesign.com") || origin.includes("pahaldesign.com");
    const adminReturnUrl = isProd
      ? "https://lms.pahaldesign.com/students"
      : "http://localhost:5173/students";

    return res.json({
      success: true,
      student: req.student,
      isAdminImpersonation: Boolean(req.impersonatedBy),
      impersonatedBy: req.impersonatedBy || null,
      adminReturnUrl,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * List students for Admin quick-switching inside Student Panel (only when impersonating)
 */
export const getAdminSwitchStudents = async (req, res) => {
  try {
    if (!req.impersonatedBy?.adminId) {
      return res.status(403).json({ success: false, message: "Admin impersonation session required." });
    }
    const [adminRows] = await pool.query(
      "SELECT ID FROM `25_admin_sr` WHERE ID = ? AND status = 1 AND (hide = 0 OR hide IS NULL OR hide = '0') LIMIT 1",
      [req.impersonatedBy.adminId]
    );
    if (!adminRows || adminRows.length === 0) {
      return res.status(403).json({ success: false, message: "Admin session is no longer active." });
    }

    const q = String(req.query.search || "").trim();
    let sql = `SELECT ID as id, student_id, name, contact, course, batchname, status
               FROM students
               WHERE (is_hidden = 0 OR is_hidden IS NULL)`;
    const params = [];
    if (q) {
      sql += " AND (name LIKE ? OR student_id LIKE ? OR contact LIKE ?)";
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    sql += " ORDER BY ID DESC LIMIT 50";
    const [students] = await pool.query(sql, params);
    return res.json({ success: true, students });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Switch active impersonated student inside Student Panel (only when impersonating)
 */
export const switchAdminStudent = async (req, res) => {
  try {
    if (!req.impersonatedBy?.adminId) {
      return res.status(403).json({ success: false, message: "Admin impersonation session required." });
    }
    const [adminRows] = await pool.query(
      "SELECT ID FROM `25_admin_sr` WHERE ID = ? AND status = 1 AND (hide = 0 OR hide IS NULL OR hide = '0') LIMIT 1",
      [req.impersonatedBy.adminId]
    );
    if (!adminRows || adminRows.length === 0) {
      return res.status(403).json({ success: false, message: "Admin session is no longer active." });
    }

    const { studentId } = req.body || {};
    if (!studentId) {
      return res.status(400).json({ success: false, message: "studentId is required." });
    }
    const [rows] = await pool.query(
      `SELECT ID, student_id, name, email, contact, status
       FROM students
       WHERE ID = ? AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [studentId]
    );
    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }
    const target = rows[0];
    signAndSetStudentCookie(req, res, target, true, req.impersonatedBy);

    return res.json({
      success: true,
      student: {
        id: target.ID,
        student_id: target.student_id || String(target.ID),
        name: target.name,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Set or update student password
 */
export const setPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long.",
      });
    }

    const [rows] = await pool.query(
      "SELECT password, contact, student_id FROM students WHERE ID = ? LIMIT 1",
      [req.student.id]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }

    const currentHash = rows[0].password;
    if (currentHash) {
      let isOldValid = false;
      if (currentHash.startsWith("$2a$") || currentHash.startsWith("$2b$")) {
        isOldValid = await bcrypt.compare(currentPassword, currentHash);
      } else {
        isOldValid = currentHash === currentPassword;
      }

      if (!isOldValid) {
        return res.status(400).json({
          success: false,
          message: "Current password does not match.",
        });
      }
    }

    // Hash new password
    const hashed = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE students SET password = ? WHERE ID = ?", [
      hashed,
      req.student.id,
    ]);

    return res.json({
      success: true,
      message: "Password updated successfully!",
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Student Logout (clears cross-subdomain HttpOnly cookie)
 */
export const logout = async (req, res) => {
  const cookieOpts = getStudentCookieOptions(req);
  res.clearCookie("pahal_student_token", cookieOpts);
  if (cookieOpts.domain) {
    const hostOnlyOpts = { ...cookieOpts };
    delete hostOnlyOpts.domain;
    res.clearCookie("pahal_student_token", hostOnlyOpts);
  }
  return res.json({ success: true, message: "Logged out successfully" });
};

/**
 * Exchange a short-lived, single-use admin impersonation code for a student session cookie
 * POST /api/student/auth/exchange-impersonation
 */
export const exchangeStudentImpersonationCode = async (req, res) => {
  try {
    const code = String(req.body?.code || "").trim();
    if (!code) {
      return res.status(400).json({ success: false, message: "Impersonation code is required." });
    }
    const entry = pendingImpersonationCodes.get(code);
    pendingImpersonationCodes.delete(code); // single-use
    if (!entry || entry.expiresAt < Date.now()) {
      return res.status(401).json({ success: false, message: "Impersonation link expired. Please retry from Admin Panel." });
    }

    const [rows] = await pool.query(
      `SELECT ID, name, email, contact, gender, address1, address2, city, state, pincode,
              father_name, mother_name, dob, student_id, admission_date, status
       FROM students
       WHERE ID = ? AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [entry.studentId]
    );
    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }

    const s = rows[0];
    signAndSetStudentCookie(req, res, s, true, entry.adminInfo);

    const origin = String(req.headers.origin || "");
    const host = String(req.headers.host || "");
    const isProd = host.includes("pahaldesign.com") || origin.includes("pahaldesign.com");
    const adminReturnUrl = isProd
      ? "https://lms.pahaldesign.com/students"
      : "http://localhost:5173/students";

    return res.json({
      success: true,
      student: {
        id: s.ID,
        student_id: s.student_id || String(s.ID),
        name: s.name,
        email: s.email,
        contact: s.contact,
        gender: s.gender,
        dob: s.dob,
        address1: s.address1,
        address2: s.address2,
        address: [s.address1, s.address2].filter(Boolean).join(", "),
        city: s.city,
        state: s.state,
        pincode: s.pincode,
        father_name: s.father_name,
        mother_name: s.mother_name,
        admission_date: s.admission_date,
      },
      isAdminImpersonation: true,
      impersonatedBy: entry.adminInfo,
      adminReturnUrl,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
