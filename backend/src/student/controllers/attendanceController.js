import pool from "../config/db.js";

/**
 * Get Student's Attendance Records and Summary
 */
export const getStudentAttendance = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;
    const studentName = req.student.name || "";

    // 1. Check if student has active admissions
    const [admissions] = await pool.query(
      `SELECT id FROM admissions 
       WHERE (student_id = ? OR student_id = ? OR student_code = ?) 
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [studentDbId, studentCode, studentCode]
    );

    let records = [];
    if (admissions.length > 0) {
      // Fetch attendance records matching this student and name/code
      const [recs] = await pool.query(
        `SELECT id, batch_id, class_id, class_key, class_date, student_id, student_name, 
                status, total_class_duration_seconds, attended_duration_seconds,
                attendance_percentage, auto_marked, remarks, created_at 
         FROM lms_attendance 
         WHERE ((student_id = ? AND LOWER(TRIM(student_name)) = LOWER(TRIM(?))) OR student_id = ?) 
           AND (is_hidden = 0 OR is_hidden IS NULL)
         ORDER BY class_date DESC, id DESC`,
        [studentDbId, studentName, studentCode]
      );
      records = recs;
    }

    // Calculate statistics
    const totalClasses = records.length;
    const presentCount = records.filter(
      (r) => (r.status || "").toLowerCase() === "present"
    ).length;
    const absentCount = records.filter(
      (r) => (r.status || "").toLowerCase() === "absent"
    ).length;
    const lateCount = records.filter(
      (r) => (r.status || "").toLowerCase() === "late"
    ).length;

    const percentage = totalClasses > 0 ? Math.round((presentCount / totalClasses) * 100) : 0;

    return res.json({
      success: true,
      stats: {
        totalClasses,
        presentCount,
        absentCount,
        lateCount,
        percentage,
        hasAdmissions: admissions.length > 0,
      },
      records,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
