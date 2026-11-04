import pool from "../config/db.js";

// ==========================================
// 1. LMS DASHBOARD STATS
// ==========================================
export const getLmsDashboardStats = async (req, res) => {
  try {
    const [[coursesCount]] = await pool.query("SELECT COUNT(*) as total FROM course WHERE status = 1");
    const [[batchesCount]] = await pool.query("SELECT COUNT(*) as total FROM batches WHERE status = 1");
    const [[studentsCount]] = await pool.query("SELECT COUNT(*) as total FROM students WHERE status = 1");
    const [[lessonsCount]] = await pool.query("SELECT COUNT(*) as total FROM lms_lessons WHERE status = 'Published'");
    const [[assignmentsCount]] = await pool.query("SELECT COUNT(*) as total FROM lms_assignments WHERE status = 'Active'");
    const [[quizzesCount]] = await pool.query("SELECT COUNT(*) as total FROM lms_quizzes WHERE status = 'Published'");

    const [recentAnnouncements] = await pool.query(
      "SELECT * FROM lms_announcements ORDER BY created_at DESC LIMIT 5"
    );

    const [upcomingLectures] = await pool.query(
      `SELECT oc.*, b.batchname 
       FROM online_classes oc 
       LEFT JOIN batches b ON oc.batchlist = b.ID 
       ORDER BY oc.ID DESC LIMIT 5`
    );

    const [recentAssignments] = await pool.query(
      `SELECT a.*, s.subject_name, b.batchname 
       FROM lms_assignments a 
       LEFT JOIN lms_subjects s ON a.subject_id = s.id 
       LEFT JOIN batches b ON a.batch_id = b.ID 
       ORDER BY a.id DESC LIMIT 5`
    );

    res.json({
      success: true,
      stats: {
        totalCourses: coursesCount?.total || 0,
        totalBatches: batchesCount?.total || 0,
        totalStudents: studentsCount?.total || 0,
        totalLessons: lessonsCount?.total || 0,
        activeAssignments: assignmentsCount?.total || 0,
        activeQuizzes: quizzesCount?.total || 0,
      },
      announcements: recentAnnouncements,
      upcomingLectures,
      recentAssignments,
    });
  } catch (error) {
    console.error("Error in getLmsDashboardStats:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 2. LMS SUBJECTS & MODULES
// ==========================================
export const getSubjects = async (req, res) => {
  try {
    const { course_id } = req.query;
    let query = "SELECT s.*, c.coursename FROM lms_subjects s LEFT JOIN course c ON s.course_id = c.ID WHERE s.status = 1";
    const params = [];
    if (course_id) {
      query += " AND s.course_id = ?";
      params.push(course_id);
    }
    query += " ORDER BY s.sort_order ASC, s.id DESC";

    const [rows] = await pool.query(query, params);
    res.json({ success: true, subjects: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createSubject = async (req, res) => {
  try {
    const { course_id, subject_name, subject_code, description, icon, color } = req.body;
    if (!subject_name) {
      return res.status(400).json({ success: false, message: "Subject name is required." });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_subjects (course_id, subject_name, subject_code, description, icon, color) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [course_id || null, subject_name, subject_code || null, description || null, icon || 'book-open', color || '#4f46e5']
    );

    res.status(201).json({ success: true, message: "Subject created successfully", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateSubject = async (req, res) => {
  try {
    const { id } = req.params;
    const { course_id, subject_name, subject_code, description, icon, color, status } = req.body;

    await pool.query(
      `UPDATE lms_subjects 
       SET course_id = ?, subject_name = ?, subject_code = ?, description = ?, icon = ?, color = ?, status = ? 
       WHERE id = ?`,
      [course_id || null, subject_name, subject_code || null, description || null, icon || 'book-open', color || '#4f46e5', status !== undefined ? status : 1, id]
    );

    res.json({ success: true, message: "Subject updated successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteSubject = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE lms_subjects SET status = 0 WHERE id = ?", [id]);
    res.json({ success: true, message: "Subject archived successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 3. LMS LESSONS & VIDEO LECTURES
// ==========================================
export const getLessons = async (req, res) => {
  try {
    const { course_id, batch_id, subject_id, status } = req.query;
    let query = `
      SELECT l.*, s.subject_name, c.coursename, b.batchname 
      FROM lms_lessons l
      LEFT JOIN lms_subjects s ON l.subject_id = s.id
      LEFT JOIN course c ON l.course_id = c.ID
      LEFT JOIN batches b ON l.batch_id = b.ID
      WHERE 1=1
    `;
    const params = [];

    if (course_id) {
      query += " AND l.course_id = ?";
      params.push(course_id);
    }
    if (batch_id) {
      query += " AND l.batch_id = ?";
      params.push(batch_id);
    }
    if (subject_id) {
      query += " AND l.subject_id = ?";
      params.push(subject_id);
    }
    if (status) {
      query += " AND l.status = ?";
      params.push(status);
    }

    query += " ORDER BY l.sort_order ASC, l.id DESC";

    const [rows] = await pool.query(query, params);
    res.json({ success: true, lessons: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createLesson = async (req, res) => {
  try {
    const {
      title, course_id, batch_id, subject_id, description,
      video_type, video_url, duration, thumbnail_url, attachment_url, attachment_name, status, created_by
    } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: "Lesson title is required." });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_lessons (
        title, course_id, batch_id, subject_id, description,
        video_type, video_url, duration, thumbnail_url, attachment_url, attachment_name, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title, course_id || null, batch_id || null, subject_id || null, description || null,
        video_type || 'youtube', video_url || null, duration || null, thumbnail_url || null,
        attachment_url || null, attachment_name || null, status || 'Published', created_by || 'Admin'
      ]
    );

    res.status(201).json({ success: true, message: "Lesson added successfully", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateLesson = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title, course_id, batch_id, subject_id, description,
      video_type, video_url, duration, thumbnail_url, attachment_url, attachment_name, status
    } = req.body;

    await pool.query(
      `UPDATE lms_lessons SET 
        title = ?, course_id = ?, batch_id = ?, subject_id = ?, description = ?,
        video_type = ?, video_url = ?, duration = ?, thumbnail_url = ?, attachment_url = ?, attachment_name = ?, status = ?
      WHERE id = ?`,
      [
        title, course_id || null, batch_id || null, subject_id || null, description || null,
        video_type || 'youtube', video_url || null, duration || null, thumbnail_url || null,
        attachment_url || null, attachment_name || null, status || 'Published', id
      ]
    );

    res.json({ success: true, message: "Lesson updated successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteLesson = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM lms_lessons WHERE id = ?", [id]);
    res.json({ success: true, message: "Lesson deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 4. LMS STUDY MATERIALS & NOTES
// ==========================================
export const getMaterials = async (req, res) => {
  try {
    const { course_id, subject_id, category } = req.query;
    let query = `
      SELECT m.*, s.subject_name, c.coursename 
      FROM lms_materials m
      LEFT JOIN lms_subjects s ON m.subject_id = s.id
      LEFT JOIN course c ON m.course_id = c.ID
      WHERE m.status = 'Published'
    `;
    const params = [];
    if (course_id) {
      query += " AND m.course_id = ?";
      params.push(course_id);
    }
    if (subject_id) {
      query += " AND m.subject_id = ?";
      params.push(subject_id);
    }
    if (category) {
      query += " AND m.category = ?";
      params.push(category);
    }
    query += " ORDER BY m.id DESC";

    const [rows] = await pool.query(query, params);
    res.json({ success: true, materials: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createMaterial = async (req, res) => {
  try {
    const { title, course_id, subject_id, batch_id, category, file_url, file_name, file_size, file_type, description, is_downloadable, created_by } = req.body;
    if (!title || !file_url) {
      return res.status(400).json({ success: false, message: "Title and file URL are required." });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_materials (title, course_id, subject_id, batch_id, category, file_url, file_name, file_size, file_type, description, is_downloadable, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, course_id || null, subject_id || null, batch_id || null, category || 'Notes', file_url, file_name || null, file_size || null, file_type || 'pdf', description || null, is_downloadable !== undefined ? is_downloadable : 1, created_by || 'Admin']
    );

    res.status(201).json({ success: true, message: "Study material added", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM lms_materials WHERE id = ?", [id]);
    res.json({ success: true, message: "Material deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 5. LMS ASSIGNMENTS & SUBMISSIONS
// ==========================================
export const getAssignments = async (req, res) => {
  try {
    const { course_id, batch_id, subject_id, status } = req.query;
    let query = `
      SELECT a.*, s.subject_name, c.coursename, b.batchname,
      (SELECT COUNT(*) FROM lms_submissions WHERE assignment_id = a.id) as total_submissions,
      (SELECT COUNT(*) FROM lms_submissions WHERE assignment_id = a.id AND status = 'Graded') as graded_submissions
      FROM lms_assignments a
      LEFT JOIN lms_subjects s ON a.subject_id = s.id
      LEFT JOIN course c ON a.course_id = c.ID
      LEFT JOIN batches b ON a.batch_id = b.ID
      WHERE 1=1
    `;
    const params = [];
    if (course_id) {
      query += " AND a.course_id = ?";
      params.push(course_id);
    }
    if (batch_id) {
      query += " AND a.batch_id = ?";
      params.push(batch_id);
    }
    if (subject_id) {
      query += " AND a.subject_id = ?";
      params.push(subject_id);
    }
    if (status) {
      query += " AND a.status = ?";
      params.push(status);
    }

    query += " ORDER BY a.id DESC";

    const [rows] = await pool.query(query, params);
    res.json({ success: true, assignments: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createAssignment = async (req, res) => {
  try {
    const { title, course_id, batch_id, subject_id, description, attachment_url, total_marks, due_date, created_by } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: "Assignment title is required." });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_assignments (title, course_id, batch_id, subject_id, description, attachment_url, total_marks, due_date, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, course_id || null, batch_id || null, subject_id || null, description || null, attachment_url || null, total_marks || 100, due_date || null, created_by || 'Admin']
    );

    res.status(201).json({ success: true, message: "Assignment created successfully", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getSubmissionsByAssignment = async (req, res) => {
  try {
    const { assignment_id } = req.params;
    const [rows] = await pool.query(
      `SELECT sub.*, st.fathername, st.branch 
       FROM lms_submissions sub
       LEFT JOIN students st ON sub.student_id = st.ID
       WHERE sub.assignment_id = ?
       ORDER BY sub.submitted_at DESC`,
      [assignment_id]
    );

    res.json({ success: true, submissions: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const submitAssignment = async (req, res) => {
  try {
    const { assignment_id, student_id, student_name, student_email, submission_text, file_url, file_name } = req.body;
    if (!assignment_id || !student_id) {
      return res.status(400).json({ success: false, message: "Assignment ID and Student ID are required." });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_submissions (assignment_id, student_id, student_name, student_email, submission_text, file_url, file_name)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE 
       submission_text = VALUES(submission_text), file_url = VALUES(file_url), file_name = VALUES(file_name), submitted_at = CURRENT_TIMESTAMP`,
      [assignment_id, student_id, student_name, student_email, submission_text || null, file_url || null, file_name || null]
    );

    res.json({ success: true, message: "Assignment submitted successfully", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const gradeSubmission = async (req, res) => {
  try {
    const { submission_id } = req.params;
    const { marks_awarded, feedback, graded_by } = req.body;

    await pool.query(
      `UPDATE lms_submissions 
       SET marks_awarded = ?, feedback = ?, status = 'Graded', graded_at = NOW(), graded_by = ?
       WHERE id = ?`,
      [marks_awarded, feedback, graded_by || 'Faculty', submission_id]
    );

    res.json({ success: true, message: "Submission graded successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 6. LMS ONLINE TESTS & QUIZZES
// ==========================================
export const getQuizzes = async (req, res) => {
  try {
    const { course_id, batch_id, status } = req.query;
    let query = `
      SELECT q.*, s.subject_name, c.coursename, b.batchname,
      (SELECT COUNT(*) FROM lms_quiz_questions WHERE quiz_id = q.id) as total_questions,
      (SELECT COUNT(*) FROM lms_quiz_attempts WHERE quiz_id = q.id) as total_attempts
      FROM lms_quizzes q
      LEFT JOIN lms_subjects s ON q.subject_id = s.id
      LEFT JOIN course c ON q.course_id = c.ID
      LEFT JOIN batches b ON q.batch_id = b.ID
      WHERE 1=1
    `;
    const params = [];
    if (course_id) {
      query += " AND q.course_id = ?";
      params.push(course_id);
    }
    if (batch_id) {
      query += " AND q.batch_id = ?";
      params.push(batch_id);
    }
    if (status) {
      query += " AND q.status = ?";
      params.push(status);
    }

    query += " ORDER BY q.id DESC";

    const [rows] = await pool.query(query, params);
    res.json({ success: true, quizzes: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getQuizDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const [[quiz]] = await pool.query(
      `SELECT q.*, s.subject_name, c.coursename, b.batchname 
       FROM lms_quizzes q
       LEFT JOIN lms_subjects s ON q.subject_id = s.id
       LEFT JOIN course c ON q.course_id = c.ID
       LEFT JOIN batches b ON q.batch_id = b.ID
       WHERE q.id = ?`,
      [id]
    );

    if (!quiz) {
      return res.status(404).json({ success: false, message: "Quiz not found" });
    }

    const [questions] = await pool.query(
      "SELECT * FROM lms_quiz_questions WHERE quiz_id = ? ORDER BY sort_order ASC, id ASC",
      [id]
    );

    // Parse options_json
    const formattedQuestions = questions.map(q => {
      let parsedOptions = [];
      try {
        parsedOptions = typeof q.options_json === "string" ? JSON.parse(q.options_json) : q.options_json;
      } catch (e) {
        parsedOptions = [];
      }
      return { ...q, options: parsedOptions };
    });

    res.json({ success: true, quiz, questions: formattedQuestions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createQuiz = async (req, res) => {
  try {
    const { title, course_id, batch_id, subject_id, description, duration_minutes, total_marks, passing_marks, negative_marking, start_time, end_time, created_by, questions } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: "Quiz title is required." });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_quizzes (title, course_id, batch_id, subject_id, description, duration_minutes, total_marks, passing_marks, negative_marking, start_time, end_time, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, course_id || null, batch_id || null, subject_id || null, description || null, duration_minutes || 30, total_marks || 50, passing_marks || 20, negative_marking || 0.00, start_time || null, end_time || null, created_by || 'Admin']
    );

    const quizId = result.insertId;

    if (Array.isArray(questions) && questions.length > 0) {
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        await pool.query(
          `INSERT INTO lms_quiz_questions (quiz_id, question_text, question_type, options_json, correct_answer, explanation, marks, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            quizId,
            q.question_text,
            q.question_type || 'mcq',
            typeof q.options === 'string' ? q.options : JSON.stringify(q.options || []),
            q.correct_answer,
            q.explanation || null,
            q.marks || 1.00,
            i
          ]
        );
      }
    }

    res.status(201).json({ success: true, message: "Quiz created successfully", id: quizId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const submitQuizAttempt = async (req, res) => {
  try {
    const { quiz_id, student_id, student_name, score, total_marks, percentage, passed, answers, time_spent_seconds } = req.body;

    const [result] = await pool.query(
      `INSERT INTO lms_quiz_attempts (quiz_id, student_id, student_name, score, total_marks, percentage, passed, answers_json, time_spent_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        quiz_id, student_id, student_name || 'Student',
        score || 0, total_marks || 0, percentage || 0, passed ? 1 : 0,
        JSON.stringify(answers || {}), time_spent_seconds || 0
      ]
    );

    res.json({ success: true, message: "Quiz attempt saved", attemptId: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 7. LMS ATTENDANCE
// ==========================================
export const getBatchAttendance = async (req, res) => {
  try {
    const { batch_id, course_id, class_date } = req.query;
    let whereClause = "WHERE s.status = 1";

    const dateStr = class_date || new Date().toISOString().split("T")[0];
    const params = [dateStr];
    if (batch_id && batch_id !== "all") {
      whereClause += " AND (s.batchid = ? OR s.ID IN (SELECT student_id FROM course_enrollments WHERE batch_id = ?))";
      params.push(batch_id, batch_id);
    }
    if (course_id && course_id !== "all") {
      whereClause += " AND (s.course = ? OR s.course IN (SELECT coursename FROM course WHERE ID = ?))";
      params.push(course_id, course_id);
    }
    /*
    }
    }



    */
    // Fetch enrolled students for this batch
    const [students] = await pool.query(
      `SELECT s.ID as student_id, s.name as student_name, s.father_name, s.contact as phonenumber, s.branchid as branch, s.batchname, s.course as coursename,
              a.status as attendance_status, a.remarks
       FROM students s
       LEFT JOIN lms_attendance a ON s.ID = a.student_id AND a.class_date = ?
       ${whereClause}

       ORDER BY s.name ASC`,
      params
    );

    const total = students.length;
    const present = students.filter(s => s.attendance_status === "Present").length;
    const absent = students.filter(s => s.attendance_status === "Absent").length;
    const is_recorded = students.some(s => s.attendance_status !== null);
    res.json({ success: true, class_date: dateStr, students, summary: { total, present, absent, is_recorded } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const markAttendance = async (req, res) => {
  try {
    const { batch_id, class_date, records, marked_by } = req.body;
    if (!batch_id || !class_date || !Array.isArray(records)) {
      return res.status(400).json({ success: false, message: "Batch ID, class date, and records array are required." });
    }

    for (const rec of records) {
      await pool.query(
        `INSERT INTO lms_attendance (batch_id, class_date, student_id, student_name, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), marked_by = VALUES(marked_by)`,
        [batch_id, class_date, rec.student_id, rec.student_name || null, rec.status || 'Present', rec.remarks || null, marked_by || 'Faculty']
      );
    }

    res.json({ success: true, message: "Attendance saved successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 8. LMS ANNOUNCEMENTS
// ==========================================
export const getAnnouncements = async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM lms_announcements ORDER BY id DESC LIMIT 50");
    res.json({ success: true, announcements: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createAnnouncement = async (req, res) => {
  try {
    const { title, message, course_id, batch_id, priority, target_role, created_by } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: "Title and message are required." });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_announcements (title, message, course_id, batch_id, priority, target_role, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [title, message, course_id || null, batch_id || null, priority || 'Medium', target_role || 'All', created_by || 'Admin']
    );

    res.status(201).json({ success: true, message: "Announcement published", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
