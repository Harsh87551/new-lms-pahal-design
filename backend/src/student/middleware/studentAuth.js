import jwt from "jsonwebtoken";
import pool from "../config/db.js";

const JWT_SECRET = process.env.JWT_SECRET || "pahal_student_super_secure_jwt_secret_2026_design_lms";

/**
 * Middleware to verify student token and strictly authorize only the authenticated student
 */
export const requireStudentAuth = async (req, res, next) => {
  try {
    let token = req.cookies?.pahal_student_token;

    if (!token && req.headers.authorization) {
      const parts = req.headers.authorization.split(" ");
      if (parts.length === 2 && parts[0] === "Bearer") {
        token = parts[1];
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in to your student account.",
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded || !decoded.studentDbId) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session. Please sign in again.",
      });
    }

    const isAdminImpersonated = Boolean(decoded.impersonatedBy?.adminId);

    // Fetch the student record (active required for normal logins; allow any non-hidden for admin view)
    const [rows] = await pool.query(
      `SELECT ID, name, email, contact, gender, address1, address2, city, state, pincode, 
              father_name, mother_name, dob, student_id, admission_date, status 
       FROM students 
       WHERE ID = ? AND ${isAdminImpersonated ? "(is_hidden = 0 OR is_hidden IS NULL)" : "status = 1"} LIMIT 1`,
      [decoded.studentDbId]
    );

    if (!rows || rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Student account not found or deactivated. Please contact administration.",
      });
    }

    const student = rows[0];
    req.impersonatedBy = isAdminImpersonated ? decoded.impersonatedBy : null;
    req.student = {
      id: student.ID,
      student_id: student.student_id || String(student.ID),
      name: student.name,
      email: student.email,
      contact: student.contact,
      gender: student.gender,
      dob: student.dob,
      address1: student.address1,
      address2: student.address2,
      address: [student.address1, student.address2].filter(Boolean).join(", "),
      city: student.city,
      state: student.state,
      pincode: student.pincode,
      father_name: student.father_name,
      mother_name: student.mother_name,
      admission_date: student.admission_date,
    };

    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please sign in again.",
      });
    }
    return res.status(401).json({
      success: false,
      message: "Authentication failed. " + err.message,
    });
  }
};
