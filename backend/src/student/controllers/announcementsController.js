import pool from "../config/db.js";

/**
 * Get Student Announcements
 */
export const getStudentAnnouncements = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // Get student's course IDs and batch IDs
    const [admissions] = await pool.query(
      `SELECT DISTINCT course_id, batch_id 
       FROM admissions 
       WHERE (student_id = ? OR student_id = ? OR student_code = ?)
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [studentDbId, studentCode, studentCode]
    );

    const courseIds = admissions.map((a) => a.course_id).filter(Boolean);
    const batchIds = admissions.map((a) => a.batch_id).filter(Boolean);

    const [announcements] = await pool.query(
      `SELECT id, title, message, course_id, batch_id, priority, created_by, created_at 
       FROM lms_announcements 
       WHERE course_id IN (?) 
          OR batch_id IN (?) 
          OR course_id IS NULL 
          OR course_id = 0
       ORDER BY id DESC 
       LIMIT 50`,
      [courseIds.length > 0 ? courseIds : [-1], batchIds.length > 0 ? batchIds : [-1]]
    );

    return res.json({
      success: true,
      announcements,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
