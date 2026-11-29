import pool from "../config/db.js";

/**
 * Get Student Certificates
 */
export const getStudentCertificates = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    const [certs] = await pool.query(
      `SELECT id, student_id, admission_id, course_name, certificate_no, issue_date, 
              certificate_url, status, created_at 
       FROM student_certificates 
       WHERE student_id = ? OR student_id = ? 
       ORDER BY issue_date DESC, id DESC`,
      [studentDbId, studentCode]
    );

    return res.json({
      success: true,
      certificates: certs,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
