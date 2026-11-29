import pool from "../config/db.js";

/**
 * Get Assignments and Student Submissions
 */
export const getStudentAssignments = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // Get student's course IDs and batch IDs
    const [admissions] = await pool.query(
      `SELECT DISTINCT course_id, batch_id, batch_name 
       FROM admissions 
       WHERE (student_id = ? OR student_id = ? OR student_code = ?)
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [studentDbId, studentCode, studentCode]
    );

    const courseIds = admissions.map((a) => a.course_id).filter(Boolean);
    const batchIds = admissions.map((a) => a.batch_id).filter(Boolean);

    // Query assignments
    const [assignments] = await pool.query(
      `SELECT a.id, a.title, a.course_id, a.batch_id, a.description, a.attachment_url, 
              a.total_marks, a.due_date, a.status, a.created_at 
       FROM lms_assignments a 
       WHERE a.status = 1 
         AND (
           a.course_id IN (?) 
           OR a.batch_id IN (?) 
           OR a.course_id IS NULL 
           OR a.course_id = 0
         )
       ORDER BY a.due_date DESC, a.id DESC`,
      [courseIds.length > 0 ? courseIds : [-1], batchIds.length > 0 ? batchIds : [-1]]
    );

    // Fetch student's submissions
    const assignmentIds = assignments.map((a) => a.id);
    let submissions = [];
    if (assignmentIds.length > 0) {
      const [subs] = await pool.query(
        `SELECT id, assignment_id, submission_text, file_url, marks_awarded, feedback, 
                status, submitted_at, graded_at 
         FROM lms_submissions 
         WHERE assignment_id IN (?) 
           AND (student_id = ? OR student_id = ?)`,
        [assignmentIds, studentDbId, studentCode]
      );
      submissions = subs;
    }

    const merged = assignments.map((assign) => {
      const sub = submissions.find((s) => s.assignment_id === assign.id);
      return {
        ...assign,
        submission: sub || null,
        isSubmitted: !!sub,
      };
    });

    return res.json({
      success: true,
      assignments: merged,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Submit an assignment
 */
export const submitAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { submissionText, fileUrl, fileName } = req.body;
    const studentDbId = req.student.id;
    const studentName = req.student.name;
    const studentEmail = req.student.email;

    if (!submissionText && !fileUrl) {
      return res.status(400).json({
        success: false,
        message: "Please enter submission text or attach a file URL.",
      });
    }

    // Check if already submitted
    const [existing] = await pool.query(
      `SELECT id FROM lms_submissions 
       WHERE assignment_id = ? AND student_id = ? LIMIT 1`,
      [id, studentDbId]
    );

    if (existing.length > 0) {
      await pool.query(
        `UPDATE lms_submissions 
         SET submission_text = ?, file_url = ?, file_name = ?, submitted_at = NOW(), status = 'Submitted' 
         WHERE id = ?`,
        [submissionText || "", fileUrl || "", fileName || "", existing[0].id]
      );
    } else {
      await pool.query(
        `INSERT INTO lms_submissions 
         (assignment_id, student_id, student_name, student_email, submission_text, file_url, file_name, status, submitted_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Submitted', NOW())`,
        [id, studentDbId, studentName, studentEmail, submissionText || "", fileUrl || "", fileName || ""]
      );
    }

    return res.json({
      success: true,
      message: "Assignment submitted successfully!",
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
