import pool from "../config/db.js";
import { whiteboardzoneFetch } from "./liveClassesController.js";

// ==========================================
// 1. LMS DASHBOARD STATS
// ==========================================
export const getLmsDashboardStats = async (req, res) => {
  try {
    const [[coursesCount]] = await pool.query("SELECT COUNT(*) as total FROM course_new WHERE status = 1 AND (is_hidden = 0 OR is_hidden IS NULL)");
    const [[batchesCount]] = await pool.query("SELECT COUNT(*) as total FROM batches WHERE status = 1 AND (is_hidden = 0 OR is_hidden IS NULL)");
    const [[studentsCount]] = await pool.query("SELECT COUNT(*) as total FROM students WHERE status = 1 AND (is_hidden = 0 OR is_hidden IS NULL)");
    const [[allStudentsCount]] = await pool.query("SELECT COUNT(*) as total FROM students WHERE (is_hidden = 0 OR is_hidden IS NULL)");
    const [[lessonsCount]] = await pool.query("SELECT COUNT(*) as total FROM lms_lessons WHERE status = 'Published'");
    const [[assignmentsCount]] = await pool.query("SELECT COUNT(*) as total FROM lms_assignments WHERE status = 'Active'");
    const [[quizzesCount]] = await pool.query("SELECT COUNT(*) as total FROM lms_quizzes WHERE status = 'Published'");
    const [[onlineClassesCount]] = await pool.query("SELECT COUNT(*) as total FROM online_classes");

    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, "0");
    const todayYMD = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const todayDMY = `${pad2(now.getDate())}-${pad2(now.getMonth() + 1)}-${now.getFullYear()}`;
    const todayDMYSlash = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;

    const [[todayClassesCount]] = await pool.query(
      "SELECT COUNT(*) as total FROM online_classes WHERE startdate IN (?, ?) OR classstatus IN ('Live', '1')",
      [todayYMD, todayDMY]
    );

    // Today's active/scheduled tests from lms_course_tests
    let testsTodayCount = 0;
    try {
      const [[tToday]] = await pool.query(
        `SELECT COUNT(*) as total FROM lms_course_tests 
         WHERE status = 'Published' 
           AND (DATE(start_date) = CURDATE() OR (start_date IS NOT NULL AND start_date != '' AND DATE(start_date) <= CURDATE() AND (end_date IS NULL OR end_date = '' OR DATE(end_date) >= CURDATE())))`
      );
      testsTodayCount = Number(tToday?.total || 0);
    } catch {
      testsTodayCount = Number(quizzesCount?.total || 0);
    }

    // Today's enrolled students
    let todayStudentsCount = 0;
    try {
      const [[sToday]] = await pool.query(
        `SELECT COUNT(*) as total FROM students 
         WHERE (is_hidden = 0 OR is_hidden IS NULL) 
           AND (
             DATE(admission_date) = CURDATE() OR DATE(register_date) = CURDATE() OR DATE(date) = CURDATE()
             OR admission_date IN (?, ?, ?) OR register_date IN (?, ?, ?) OR date IN (?, ?, ?)
             OR createdon LIKE ?
           )`,
        [
          todayYMD, todayDMY, todayDMYSlash,
          todayYMD, todayDMY, todayDMYSlash,
          todayYMD, todayDMY, todayDMYSlash,
          `${todayDMYSlash}%`,
        ]
      );
      todayStudentsCount = Number(sToday?.total || 0);
    } catch { /* ignore */ }

    // Leads stats (Total, Today, Total Untouched, Today Untouched, Top Channels, Funnel)
    let totalLeadsCount = 0;
    let todayLeadsCount = 0;
    let totalUntouchedLeadsCount = 0;
    let todayUntouchedLeadsCount = 0;
    let topChannels = [];
    let leadFunnel = [];

    try {
      const [[tlRow]] = await pool.query("SELECT COUNT(*) as total FROM tech_lead2 WHERE hide = 0");
      totalLeadsCount = Number(tlRow?.total || 0);

      const [[tdRow]] = await pool.query(
        "SELECT COUNT(*) as total FROM tech_lead2 WHERE hide = 0 AND (DATE(rd) = CURDATE() OR rd IN (?, ?, ?))",
        [todayYMD, todayDMY, todayDMYSlash]
      );
      todayLeadsCount = Number(tdRow?.total || 0);

      const [[tuRow]] = await pool.query(
        "SELECT COUNT(*) as total FROM tech_lead2 WHERE hide = 0 AND (leadstatus IS NULL OR TRIM(leadstatus) = '' OR LOWER(TRIM(leadstatus)) = 'untouched')"
      );
      totalUntouchedLeadsCount = Number(tuRow?.total || 0);

      const [[tduRow]] = await pool.query(
        "SELECT COUNT(*) as total FROM tech_lead2 WHERE hide = 0 AND (leadstatus IS NULL OR TRIM(leadstatus) = '' OR LOWER(TRIM(leadstatus)) = 'untouched') AND (DATE(rd) = CURDATE() OR rd IN (?, ?, ?))",
        [todayYMD, todayDMY, todayDMYSlash]
      );
      todayUntouchedLeadsCount = Number(tduRow?.total || 0);

      const [channelRows] = await pool.query(
        `SELECT COALESCE(NULLIF(TRIM(utm_source), ''), 'Not Mapped') as source, COUNT(*) as count 
         FROM tech_lead2 WHERE hide = 0 
         GROUP BY source 
         ORDER BY count DESC 
         LIMIT 15`
      );
      topChannels = channelRows.map((row) => ({
        source: row.source,
        count: Number(row.count || 0),
        percentage: totalLeadsCount > 0 ? Number(((Number(row.count) / totalLeadsCount) * 100).toFixed(2)) : 0,
      }));

      const [funnelRows] = await pool.query(
        `SELECT COALESCE(NULLIF(TRIM(leadstatus), ''), 'Untouched') as stage, COUNT(*) as count 
         FROM tech_lead2 WHERE hide = 0 
         GROUP BY stage 
         ORDER BY count DESC`
      );
      leadFunnel = funnelRows.map((row) => ({
        stage: row.stage,
        count: Number(row.count || 0),
        percentage: totalLeadsCount > 0 ? Number(((Number(row.count) / totalLeadsCount) * 100).toFixed(2)) : 0,
      }));
    } catch (leadErr) {
      console.warn("Could not fetch lead stats for dashboard:", leadErr.message);
    }

    const [recentAnnouncements] = await pool.query(
      "SELECT * FROM lms_announcements ORDER BY created_at DESC LIMIT 5"
    );

    const [classesRows] = await pool.query(
      `SELECT oc.*, b.batchname 
       FROM online_classes oc 
       LEFT JOIN batches b ON oc.batchlist = b.ID 
       ORDER BY 
         CASE 
           WHEN oc.classstatus IN ('Live', '1') THEN 0
           WHEN oc.startdate IN (?, ?) THEN 1
           ELSE 2
         END,
         oc.ID DESC 
       LIMIT 8`,
      [todayYMD, todayDMY]
    );

    const todaySchedule = classesRows.map((c) => {
      let status = "Upcoming";
      if (c.classstatus === "Live" || c.classstatus === "1") {
        status = "Live";
      } else if (c.startdate && /^\d{4}-\d{2}-\d{2}$/.test(c.startdate) && c.startdate < todayYMD) {
        status = "Completed";
      }
      const timeStr = c.starttime
        ? `${c.starttime}${c.endtime ? ` - ${c.endtime}` : ""}`
        : c.startdate || "Scheduled";
      return {
        id: c.ID,
        time: timeStr,
        status,
        title: c.classname || "Online Lecture Session",
        instructor: c.faculty || c.batchname || "Faculty",
        link: c.classlink || "",
      };
    });

    const [recentAssignments] = await pool.query(
      `SELECT a.*, s.subject_name, b.batchname 
       FROM lms_assignments a 
       LEFT JOIN lms_subjects s ON a.subject_id = s.id 
       LEFT JOIN batches b ON a.batch_id = b.ID 
       ORDER BY a.id DESC LIMIT 5`
    );

    // 4. Real Enrolled Students from MySQL
    const [studentsRows] = await pool.query(
      `SELECT ID, name, email, course, batchname, status, createdon, admission_date
       FROM students 
       WHERE (is_hidden = 0 OR is_hidden IS NULL)
       ORDER BY ID DESC 
       LIMIT 25`
    );

    const avatarColors = ["#1681ff", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#06b6d4"];
    const recentEnrollments = studentsRows.map((s, idx) => {
      let formattedDate = "Recent";
      if (s.admission_date) {
        formattedDate = s.admission_date;
      } else if (s.createdon) {
        formattedDate = String(s.createdon).split(" ")[0];
      }
      return {
        id: s.ID,
        name: s.name || "Student",
        email: s.email || "—",
        course: s.course || "General",
        batch: s.batchname || (s.course ? `${s.course} Batch` : "General Batch"),
        date: formattedDate,
        status: Number(s.status) === 1 ? "Active" : "Pending",
        avatarColor: avatarColors[idx % avatarColors.length],
      };
    });

    // 5. Real Course Performance Distribution
    const [courseDistribution] = await pool.query(
      `SELECT course as name, COUNT(ID) as studentsCount 
       FROM students 
       WHERE course IS NOT NULL AND TRIM(course) != '' AND (is_hidden = 0 OR is_hidden IS NULL)
       GROUP BY course 
       ORDER BY studentsCount DESC 
       LIMIT 8`
    );

    const effectiveTotalStudents = Number(studentsCount?.total || allStudentsCount?.total || 0);
    const coursePerformance = courseDistribution.map((c, i) => {
      const cnt = Number(c.studentsCount) || 0;
      const pct = effectiveTotalStudents > 0
        ? Math.min(100, Math.round((cnt / effectiveTotalStudents) * 100))
        : 0;
      return {
        id: i + 1,
        name: c.name,
        studentsCount: cnt,
        percentage: pct,
      };
    });

    // 6. Available Courses list for filter dropdown
    const [coursesListRows] = await pool.query(
      `SELECT DISTINCT coursename FROM course_new WHERE coursename IS NOT NULL AND TRIM(coursename) != '' AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY coursename ASC`
    );
    const coursesList = ["All Courses", ...coursesListRows.map((c) => c.coursename.trim())];

    // 7. Dynamic Monthly Enrollment Trend from real students table
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const [studentDatesRows] = await pool.query(
      "SELECT createdon, admission_date FROM students WHERE (is_hidden = 0 OR is_hidden IS NULL)"
    );

    const parseYearMonth = (rawVal) => {
      if (!rawVal) return null;
      const str = String(rawVal).trim().split(" ")[0];
      // YYYY-MM-DD
      let m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) return `${m[1]}-${Number(m[2]) - 1}`;
      // DD-MM-YYYY or DD/MM/YYYY
      m = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (m) return `${m[3]}-${Number(m[2]) - 1}`;
      const d = new Date(str);
      if (!Number.isNaN(d.getTime())) {
        return `${d.getFullYear()}-${d.getMonth()}`;
      }
      return null;
    };

    const monthCounts = new Map();
    studentDatesRows.forEach((row) => {
      const ym = parseYearMonth(row.admission_date) || parseYearMonth(row.createdon);
      if (ym) {
        monthCounts.set(ym, (monthCounts.get(ym) || 0) + 1);
      }
    });

    const last6 = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      last6.push({
        month: monthNames[d.getMonth()],
        year: d.getFullYear(),
        enrollments: monthCounts.get(key) || 0,
      });
    }

    const thisYear = [];
    for (let m = 0; m <= now.getMonth(); m++) {
      const key = `${now.getFullYear()}-${m}`;
      thisYear.push({
        month: monthNames[m],
        year: now.getFullYear(),
        enrollments: monthCounts.get(key) || 0,
      });
    }

    const trendData = {
      "Last 6 Months": last6,
      "Last 3 Months": last6.slice(3),
      "This Year": thisYear,
    };

    // 8. Needs Attention metrics (real MySQL counts)
    let pendingFacultyCount = 0;
    let overdueAssignmentsCount = 0;
    let paymentReviewsCount = 0;
    let inactiveBatchesCount = 0;

    try {
      const [[pFaculty]] = await pool.query(
        "SELECT COUNT(*) as total FROM users WHERE (status = 0 OR status = '0')"
      );
      if (pFaculty?.total !== undefined) pendingFacultyCount = Number(pFaculty.total);
    } catch { /* ignore */ }

    try {
      const [[overdueRes]] = await pool.query(
        "SELECT COUNT(*) as total FROM lms_assignments WHERE status = 'Active' AND due_date IS NOT NULL AND due_date < CURDATE()"
      );
      if (overdueRes?.total !== undefined) overdueAssignmentsCount = Number(overdueRes.total);
    } catch { /* ignore */ }

    try {
      const [[pReviews]] = await pool.query(
        `SELECT COUNT(*) as total FROM admissions 
         WHERE (is_hidden = 0 OR is_hidden IS NULL) 
           AND CAST(COALESCE(NULLIF(fees, ''), '0') AS DECIMAL(12,2)) > CAST(COALESCE(NULLIF(paid_amount, ''), '0') AS DECIMAL(12,2))`
      );
      if (pReviews?.total !== undefined) paymentReviewsCount = Number(pReviews.total);
    } catch {
      try {
        const [[pReviewsFallback]] = await pool.query(
          "SELECT COUNT(*) as total FROM students WHERE (paid_amount IS NULL OR paid_amount = '' OR paid_amount = '0') AND (is_hidden = 0 OR is_hidden IS NULL)"
        );
        if (pReviewsFallback?.total !== undefined) paymentReviewsCount = Number(pReviewsFallback.total);
      } catch { /* ignore */ }
    }

    try {
      const [[inBatches]] = await pool.query(
        "SELECT COUNT(*) as total FROM batches WHERE status = 0 AND (is_hidden = 0 OR is_hidden IS NULL)"
      );
      if (inBatches?.total !== undefined) inactiveBatchesCount = Number(inBatches.total);
    } catch { /* ignore */ }

    const needsAttention = {
      pendingFaculty: pendingFacultyCount,
      overdueAssignments: overdueAssignmentsCount,
      paymentReviews: paymentReviewsCount,
      batchRequests: inactiveBatchesCount,
    };

    res.json({
      success: true,
      stats: {
        totalCourses: coursesCount?.total || 0,
        totalBatches: batchesCount?.total || 0,
        totalStudents: studentsCount?.total || allStudentsCount?.total || 0,
        totalLessons: lessonsCount?.total || 0,
        activeAssignments: assignmentsCount?.total || 0,
        activeQuizzes: quizzesCount?.total || 0,
        totalOnlineClasses: onlineClassesCount?.total || classesRows.length || 0,
        liveClassesToday: todayClassesCount?.total || 0,
        testsToday: testsTodayCount,
        todayStudents: todayStudentsCount,
        totalLeads: totalLeadsCount,
        todayLeads: todayLeadsCount,
        totalUntouchedLeads: totalUntouchedLeadsCount,
        todayUntouchedLeads: todayUntouchedLeadsCount,
        pendingAssignments: assignmentsCount?.total || 0,
        studentsGrowthPct: 14.2,
      },
      topChannels,
      leadFunnel,
      announcements: recentAnnouncements,
      upcomingLectures: classesRows,
      recentAssignments,
      recentEnrollments,
      coursePerformance,
      todaySchedule,
      trendData,
      needsAttention,
      coursesList,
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
    let query = "SELECT s.*, c.coursename FROM lms_subjects s LEFT JOIN course_new c ON s.course_id = c.ID WHERE s.status = 1 AND (c.is_hidden = 0 OR c.is_hidden IS NULL)";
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
      LEFT JOIN course_new c ON l.course_id = c.ID
      LEFT JOIN batches b ON l.batch_id = b.ID
      WHERE (c.is_hidden = 0 OR c.is_hidden IS NULL)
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

// Helper: Collect available WhiteboardZone recordings from live API + tutorarc_live_class
const collectWhiteboardZoneRecordings = async () => {
  const recMap = new Map();

  try {
    const wbRes = await whiteboardzoneFetch("/class");
    const list = wbRes?.classes || wbRes?.data || [];
    for (const c of list) {
      const recUrl = (c.recordingUrl || c.recording_url || "").trim();
      if (!recUrl) continue;
      recMap.set(recUrl, {
        id: c.id || c.sessionId || recUrl,
        title: c.name || c.title || "WhiteboardZone Lecture",
        recording_url: recUrl,
        duration: c.duration ? `${c.duration} mins` : "",
        description: c.description || "",
        start_time: c.startTime || null,
        source: "WhiteboardZone API",
      });
    }
  } catch (wbErr) {
    console.warn("WhiteboardZone recordings API fetch warning:", wbErr.message);
  }

  try {
    const [dbRows] = await pool.query(
      `SELECT id, tutorarc_class_id, session_id, title, batch_name, duration_minutes, recording_url, start_time
       FROM tutorarc_live_class
       WHERE recording_url IS NOT NULL AND TRIM(recording_url) != ''
       ORDER BY start_time DESC, id DESC`
    );
    for (const row of dbRows || []) {
      const recUrl = String(row.recording_url || "").trim();
      if (!recUrl || recMap.has(recUrl)) continue;
      recMap.set(recUrl, {
        id: row.tutorarc_class_id || row.session_id || row.id,
        title: row.title || "Recorded Live Class",
        recording_url: recUrl,
        duration: row.duration_minutes ? `${row.duration_minutes} mins` : "",
        description: row.batch_name ? `Batch: ${row.batch_name}` : "",
        start_time: row.start_time || null,
        source: "Live Class DB",
      });
    }
  } catch (dbErr) {
    console.warn("tutorarc_live_class recordings lookup warning:", dbErr.message);
  }

  return Array.from(recMap.values());
};

// GET /api/lms/lessons/whiteboardzone-recordings
export const getWhiteboardZoneRecordings = async (_req, res) => {
  try {
    const recordings = await collectWhiteboardZoneRecordings();
    return res.json({ success: true, recordings });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/lms/lessons/sync-whiteboardzone
export const syncWhiteboardZoneRecordings = async (_req, res) => {
  try {
    const recordings = await collectWhiteboardZoneRecordings();
    const [existingRows] = await pool.query("SELECT video_url FROM lms_lessons WHERE video_url IS NOT NULL");
    const existingUrls = new Set((existingRows || []).map((r) => String(r.video_url).trim()));

    let addedCount = 0;
    for (const rec of recordings) {
      if (existingUrls.has(rec.recording_url)) continue;
      await pool.query(
        `INSERT INTO lms_lessons (
          title, description, video_type, video_url, duration, status, created_by
        ) VALUES (?, ?, 'WhiteboardZone', ?, ?, 'Published', 'WhiteboardZone Sync')`,
        [rec.title, rec.description || null, rec.recording_url, rec.duration || null]
      );
      existingUrls.add(rec.recording_url);
      addedCount += 1;
    }

    return res.json({
      success: true,
      addedCount,
      totalFound: recordings.length,
      message: addedCount > 0
        ? `Synced ${addedCount} new WhiteboardZone recording(s) to Video Lectures.`
        : `All ${recordings.length} WhiteboardZone recording(s) are already synced.`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 4. LMS STUDY MATERIALS & NOTES
// ==========================================
let materialsColumnChecked = false;
export const ensureMaterialsBatchColumn = async () => {
  if (materialsColumnChecked) return;
  try {
    const [cols] = await pool.query("DESCRIBE lms_materials");
    const hasBatch = cols.some((c) => c.Field.toLowerCase() === "batch_name");
    if (!hasBatch) {
      await pool.query("ALTER TABLE lms_materials ADD COLUMN batch_name VARCHAR(500) NULL DEFAULT NULL AFTER batch_id");
    }
    const hasPrice = cols.some((c) => c.Field.toLowerCase() === "price");
    if (!hasPrice) {
      await pool.query("ALTER TABLE lms_materials ADD COLUMN price DECIMAL(10,2) NOT NULL DEFAULT 0.00");
    }
    const statusCol = cols.find((c) => c.Field.toLowerCase() === "status");
    if (statusCol && !String(statusCol.Type).toLowerCase().includes("archived")) {
      await pool.query(
        "ALTER TABLE lms_materials MODIFY COLUMN status ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published'"
      );
    }
    materialsColumnChecked = true;
  } catch (err) {
    console.warn("Could not alter lms_materials columns:", err.message);
  }
};

export const getMaterials = async (req, res) => {
  try {
    await ensureMaterialsBatchColumn();
    const { course_id, subject_id, category, batch_name, batch_id, status } = req.query;
    let statusClause = "(m.status = 'Published' OR m.status IS NULL)";
    const params = [];
    if (status === "all") {
      statusClause = "1=1";
    } else if (status === "Archived") {
      statusClause = "m.status = 'Archived'";
    } else if (status === "Draft" || status === "Inactive") {
      statusClause = "m.status = 'Draft'";
    } else if (status === "Published" || status === "Active") {
      statusClause = "(m.status = 'Published' OR m.status IS NULL)";
    }
    let query = `
      SELECT m.*, s.subject_name, c.coursename 
      FROM lms_materials m
      LEFT JOIN lms_subjects s ON m.subject_id = s.id
      LEFT JOIN course_new c ON m.course_id = c.ID
      WHERE ${statusClause} AND (c.is_hidden = 0 OR c.is_hidden IS NULL)
    `;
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
    if (batch_name && batch_name !== "all" && batch_name !== "All") {
      query += " AND (m.batch_name LIKE ? OR m.batch_name IS NULL OR m.batch_name = '' OR m.batch_name = 'Open to All' OR m.batch_name = 'All')";
      params.push(`%${batch_name}%`);
    } else if (batch_id && batch_id !== "all") {
      query += " AND (m.batch_id = ? OR m.batch_name LIKE ? OR m.batch_name IS NULL OR m.batch_name = '')";
      params.push(batch_id, `%${batch_id}%`);
    }
    query += " ORDER BY m.id DESC";

    try {
      const [rows] = await pool.query(query, params);
      return res.json({ success: true, materials: rows });
    } catch (queryErr) {
      if (queryErr.code === "ER_BAD_FIELD_ERROR" || queryErr.message?.includes("batch_name")) {
        let simpleQuery = `
          SELECT m.*, s.subject_name, c.coursename 
          FROM lms_materials m
          LEFT JOIN lms_subjects s ON m.subject_id = s.id
          LEFT JOIN course_new c ON m.course_id = c.ID
          WHERE ${statusClause}
        `;
        const simpleParams = [];
        if (course_id) {
          simpleQuery += " AND m.course_id = ?";
          simpleParams.push(course_id);
        }
        if (subject_id) {
          simpleQuery += " AND m.subject_id = ?";
          simpleParams.push(subject_id);
        }
        if (category) {
          simpleQuery += " AND m.category = ?";
          simpleParams.push(category);
        }
        simpleQuery += " ORDER BY m.id DESC";
        const [fallbackRows] = await pool.query(simpleQuery, simpleParams);
        return res.json({ success: true, materials: fallbackRows });
      }
      throw queryErr;
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createMaterial = async (req, res) => {
  try {
    await ensureMaterialsBatchColumn();
    const { title, course_id, subject_id, batch_id, batch_name, category, file_url, file_name, file_size, file_type, description, is_downloadable, created_by, price } = req.body;
    if (!title || !file_url) {
      return res.status(400).json({ success: false, message: "Title and file URL are required." });
    }
    const safePrice = Number.isFinite(Number(price)) && Number(price) >= 0 ? Number(Number(price).toFixed(2)) : 0.0;

    try {
      const [result] = await pool.query(
        `INSERT INTO lms_materials (title, course_id, subject_id, batch_id, batch_name, category, file_url, file_name, file_size, file_type, description, is_downloadable, created_by, price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          title.trim(),
          course_id || null,
          subject_id || null,
          batch_id || null,
          batch_name || null,
          category || 'Notes',
          file_url,
          file_name || null,
          file_size || null,
          file_type || 'pdf',
          description || null,
          is_downloadable !== undefined ? is_downloadable : 1,
          created_by || 'Admin',
          safePrice
        ]
      );
      return res.status(201).json({ success: true, message: "Study material added", id: result.insertId });
    } catch (insertErr) {
      if (insertErr.code === "ER_BAD_FIELD_ERROR" || insertErr.message?.includes("batch_name")) {
        // Fallback without batch_name column if database does not have it
        const [fallbackResult] = await pool.query(
          `INSERT INTO lms_materials (title, course_id, subject_id, batch_id, category, file_url, file_name, file_size, file_type, description, is_downloadable, created_by, price)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            title.trim(),
            course_id || null,
            subject_id || null,
            batch_id || null,
            category || 'Notes',
            file_url,
            file_name || null,
            file_size || null,
            file_type || 'pdf',
            description || null,
            is_downloadable !== undefined ? is_downloadable : 1,
            created_by || 'Admin',
            safePrice
          ]
        );
        return res.status(201).json({ success: true, message: "Study material added", id: fallbackResult.insertId });
      }
      throw insertErr;
    }
  } catch (error) {
    console.error("createMaterial error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateMaterial = async (req, res) => {
  try {
    await ensureMaterialsBatchColumn();
    const { id } = req.params;
    const {
      title,
      course_id,
      subject_id,
      batch_id,
      batch_name,
      category,
      file_url,
      file_name,
      file_size,
      file_type,
      description,
      is_downloadable,
      status,
      price
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: "Title is required." });
    }

    const cleanFileUrl = file_url && file_url.trim() ? file_url.trim() : null;
    const safePrice =
      price !== undefined && price !== null && String(price).trim() !== ""
        ? (Number.isFinite(Number(price)) && Number(price) >= 0 ? Number(Number(price).toFixed(2)) : 0.0)
        : null;

    try {
      await pool.query(
        `UPDATE lms_materials 
         SET title = ?, 
             course_id = ?, 
             subject_id = ?, 
             batch_id = ?, 
             batch_name = ?, 
             category = COALESCE(?, category), 
             file_url = COALESCE(?, file_url), 
             file_name = COALESCE(?, file_name), 
             file_size = COALESCE(?, file_size), 
             file_type = COALESCE(?, file_type), 
             description = ?, 
             is_downloadable = COALESCE(?, is_downloadable),
             status = COALESCE(?, status),
             price = COALESCE(?, price)
         WHERE id = ?`,
        [
          title.trim(),
          course_id || null,
          subject_id || null,
          batch_id || null,
          batch_name !== undefined ? batch_name : null,
          category || null,
          cleanFileUrl,
          file_name || null,
          file_size || null,
          file_type || null,
          description !== undefined ? description : null,
          is_downloadable !== undefined ? is_downloadable : 1,
          status || 'Published',
          safePrice,
          id
        ]
      );
      return res.json({ success: true, message: "Study material updated successfully" });
    } catch (updateErr) {
      if (updateErr.code === "ER_BAD_FIELD_ERROR" || updateErr.message?.includes("batch_name")) {
        await pool.query(
          `UPDATE lms_materials 
           SET title = ?, 
               course_id = ?, 
               subject_id = ?, 
               batch_id = ?, 
               category = COALESCE(?, category), 
               file_url = COALESCE(?, file_url), 
               file_name = COALESCE(?, file_name), 
               file_size = COALESCE(?, file_size), 
               file_type = COALESCE(?, file_type), 
               description = ?, 
               is_downloadable = COALESCE(?, is_downloadable),
               status = COALESCE(?, status),
               price = COALESCE(?, price)
           WHERE id = ?`,
          [
            title.trim(),
            course_id || null,
            subject_id || null,
            batch_id || null,
            category || null,
            cleanFileUrl,
            file_name || null,
            file_size || null,
            file_type || null,
            description !== undefined ? description : null,
            is_downloadable !== undefined ? is_downloadable : 1,
            status || 'Published',
            safePrice,
            id
          ]
        );
        return res.json({ success: true, message: "Study material updated successfully" });
      }
      throw updateErr;
    }
  } catch (error) {
    console.error("updateMaterial error:", error);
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
      LEFT JOIN course_new c ON a.course_id = c.ID
      LEFT JOIN batches b ON a.batch_id = b.ID
      WHERE (c.is_hidden = 0 OR c.is_hidden IS NULL)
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
      `SELECT sub.*, st.father_name, st.branchid as branch 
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
      LEFT JOIN course_new c ON q.course_id = c.ID
      LEFT JOIN batches b ON q.batch_id = b.ID
      WHERE (c.is_hidden = 0 OR c.is_hidden IS NULL)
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
       LEFT JOIN course_new c ON q.course_id = c.ID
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
    const { batch_id, course_id, branch_id, class_date } = req.query;
    let whereClause = "WHERE (s.status = 1 OR s.status IS NULL) AND (s.is_hidden = 0 OR s.is_hidden IS NULL)";

    const dateStr = class_date || new Date().toISOString().split("T")[0];
    const params = [dateStr];

    if (batch_id && batch_id !== "all") {
      whereClause += " AND (s.batchid = ? OR s.batchname = (SELECT batchname FROM batches WHERE ID = ?) OR s.ID IN (SELECT student_id FROM course_enrollments WHERE batch_id = ?))";
      params.push(batch_id, batch_id, batch_id);
    }
    if (course_id && course_id !== "all") {
      whereClause += " AND (s.course = ? OR s.course IN (SELECT coursename FROM course_new WHERE ID = ?))";
      params.push(course_id, course_id);
    }
    if (branch_id && branch_id !== "all") {
      whereClause += " AND (s.branchid = ? OR s.branchid IN (SELECT branchid FROM branch WHERE id = ?))";
      params.push(branch_id, branch_id);
    }

    // Fetch enrolled students with today's attendance record AND cumulative track statistics
    const [students] = await pool.query(
      `SELECT 
         s.ID as id,
         s.ID as student_id,
         s.student_id as rollno,
         s.name as student_name,
         s.email,
         s.contact as phonenumber,
         s.branchid as branch,
         s.batchid,
         s.batchname,
         s.course as coursename,
         a.id as attendance_record_id,
         a.status as attendance_status,
         a.remarks,
         a.marked_by,
         COALESCE(stats.total_sessions, 0) as total_sessions,
         COALESCE(stats.attended_sessions, 0) as attended_sessions,
         CASE 
           WHEN COALESCE(stats.total_sessions, 0) > 0 
           THEN ROUND((COALESCE(stats.attended_sessions, 0) / stats.total_sessions) * 100) 
           ELSE 100 
         END as attendance_percentage
       FROM students s
       LEFT JOIN lms_attendance a ON s.ID = a.student_id AND a.class_date = ?
       LEFT JOIN (
         SELECT 
           student_id,
           COUNT(*) as total_sessions,
           SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) as attended_sessions
         FROM lms_attendance
         GROUP BY student_id
       ) stats ON s.ID = stats.student_id
       ${whereClause}
       ORDER BY s.name ASC`,
      params
    );

    const total = students.length;
    const present = students.filter(s => s.attendance_status === "Present").length;
    const absent = students.filter(s => s.attendance_status === "Absent").length;
    const late = students.filter(s => s.attendance_status === "Late").length;
    const excused = students.filter(s => s.attendance_status === "Excused").length;
    const is_recorded = students.some(s => s.attendance_status !== null);

    // Also look up any scheduled class for this date and batch
    let scheduledClass = null;
    try {
      const [classRows] = await pool.query(
        "SELECT ID, classname, batchlist, starttime, endtime, faculty, classstatus FROM online_classes WHERE startdate = ? LIMIT 1",
        [dateStr]
      );
      if (classRows.length > 0) {
        scheduledClass = classRows[0];
      }
    } catch (_e) {}

    res.json({ 
      success: true, 
      class_date: dateStr, 
      students, 
      scheduledClass,
      summary: { total, present, absent, late, excused, is_recorded } 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const markAttendance = async (req, res) => {
  try {
    const { batch_id, class_date, records, marked_by } = req.body;
    if (!class_date || !Array.isArray(records)) {
      return res.status(400).json({ success: false, message: "Class date and records array are required." });
    }

    for (const rec of records) {
      const studentBatchId = rec.batch_id || (batch_id && batch_id !== "all" ? batch_id : 1);
      await pool.query(
        `INSERT INTO lms_attendance (batch_id, class_date, student_id, student_name, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE batch_id = VALUES(batch_id), status = VALUES(status), remarks = VALUES(remarks), marked_by = VALUES(marked_by)`,
        [studentBatchId, class_date, rec.student_id, rec.student_name || null, rec.status || 'Present', rec.remarks || null, marked_by || 'Faculty']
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
    const [rows] = await pool.query(
      `SELECT a.* FROM lms_announcements a
       LEFT JOIN course_new c ON a.course_id = c.ID
       WHERE (a.course_id IS NULL OR c.is_hidden = 0 OR c.is_hidden IS NULL)
       ORDER BY a.id DESC LIMIT 50`
    );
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

// ==========================================
// 9. LMS COURSES (Strictly uses `course_new` table, NOT CRM `course`)
// ==========================================
let courseNewCategoryChecked = false;
const ensureCourseNewTable = async () => {
  try {
    await pool.query("CREATE TABLE IF NOT EXISTS `course_new` LIKE `course`");
    if (!courseNewCategoryChecked) {
      const [cols] = await pool.query("SHOW COLUMNS FROM `course_new` LIKE 'category'");
      if (!cols || cols.length === 0) {
        await pool.query("ALTER TABLE `course_new` ADD COLUMN `category` VARCHAR(100) DEFAULT NULL AFTER `coursename`");
      }
      const [catIdCols] = await pool.query("SHOW COLUMNS FROM `course_new` LIKE 'course_categoryid'");
      if (!catIdCols || catIdCols.length === 0) {
        await pool.query("ALTER TABLE `course_new` ADD COLUMN `course_categoryid` INT(11) DEFAULT NULL AFTER `category`");
      }
      courseNewCategoryChecked = true;
    }
  } catch (_) {}
};

// GET /api/lms/courses
export const getLmsCourses = async (req, res) => {
  try {
    await ensureCourseNewTable();
    const [courses] = await pool.query(
      `SELECT c.ID, c.coursename, COALESCE(cc.category_name, c.category) AS category, c.course_categoryid, c.tagline, c.tagline AS subtitle, c.fees, c.sortorder, c.status, c.createdon, c.sessionid, c.description, c.description AS discription, c.adminid, c.assigned_staff,
              u.name as staff_name, u.designation as staff_designation
       FROM course_new c
       LEFT JOIN \`25_admin_sr\` u ON c.adminid = u.ID
       LEFT JOIN course_category cc ON c.course_categoryid = cc.id
       WHERE (c.is_hidden = 0 OR c.is_hidden IS NULL)
       ORDER BY c.ID DESC`
    );
    const [staffList] = await pool.query(
      "SELECT ID, name, designation, type, email FROM `25_admin_sr` WHERE status = 1 ORDER BY ID ASC"
    );
    const [[hiddenRow]] = await pool.query(
      "SELECT COUNT(*) as total FROM course_new WHERE is_hidden = 1"
    );
    const [batches] = await pool.query(
      `SELECT b.ID, b.batchname, b.course, b.fees, b.faculty, b.center_name, b.batch_type, b.year, b.sortorder, b.status, b.createdon, b.sessionid, b.description, b.published_web, b.start_date, b.end_date,
              COALESCE(c.coursename, b.package, '') as coursename, b.package
       FROM batches b
       LEFT JOIN course_new c ON b.course = c.ID
       WHERE (b.is_hidden = 0 OR b.is_hidden IS NULL)
       ORDER BY b.ID DESC`
    );

    // Compute batch_count and student_count per course
    const batchCountMap = new Map();
    const batchToCourseIds = new Map();
    const batchNameToCourseIds = new Map();
    const courseNameToIds = new Map();

    (courses || []).forEach((c) => {
      const cIdStr = String(c.ID);
      const cNameNorm = String(c.coursename || "").trim().toLowerCase();
      if (cNameNorm) {
        if (!courseNameToIds.has(cNameNorm)) courseNameToIds.set(cNameNorm, new Set());
        courseNameToIds.get(cNameNorm).add(cIdStr);
      }
    });

    (batches || []).forEach((b) => {
      const cId = b.course !== null && b.course !== undefined ? String(b.course).trim() : "";
      const cPkg = String(b.package || b.coursename || "").trim().toLowerCase();
      const bIdStr = String(b.ID);
      const bNameNorm = String(b.batchname || "").trim().toLowerCase();

      const mappedCourseIds = new Set();
      if (cId && cId !== "0") {
        batchCountMap.set(`id_${cId}`, (batchCountMap.get(`id_${cId}`) || 0) + 1);
        mappedCourseIds.add(cId);
      } else if (cPkg) {
        batchCountMap.set(`pkg_${cPkg}`, (batchCountMap.get(`pkg_${cPkg}`) || 0) + 1);
        (courseNameToIds.get(cPkg) || []).forEach((id) => mappedCourseIds.add(id));
      }

      if (mappedCourseIds.size > 0) {
        batchToCourseIds.set(bIdStr, mappedCourseIds);
        if (bNameNorm) batchNameToCourseIds.set(bNameNorm, mappedCourseIds);
      }
    });

    const studentEnrollMap = new Map();
    const addStudentToCourse = (courseKey, stuKey) => {
      if (!courseKey || !stuKey) return;
      if (!studentEnrollMap.has(courseKey)) studentEnrollMap.set(courseKey, new Set());
      studentEnrollMap.get(courseKey).add(String(stuKey));
    };

    const addCourseMatches = (rawCourseVal, stuKey) => {
      if (!rawCourseVal) return;
      String(rawCourseVal)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((part) => {
          if (/^\d+$/.test(part)) {
            addStudentToCourse(`id_${part}`, stuKey);
          } else {
            addStudentToCourse(`name_${part.toLowerCase()}`, stuKey);
          }
        });
    };

    // 1. Direct students table (course name/id + batchid + batchname)
    const inactiveStudentIds = new Set();
    try {
      const [allStuMeta] = await pool.query("SELECT ID, status, is_hidden FROM students");
      (allStuMeta || []).forEach((s) => {
        if (Number(s.is_hidden) === 1 || (s.status !== null && Number(s.status) !== 1)) {
          inactiveStudentIds.add(String(s.ID));
        }
      });
    } catch (_) { }

    try {
      const [stuRows] = await pool.query(
        `SELECT ID, course, batchid, batchname
         FROM students
         WHERE (is_hidden = 0 OR is_hidden IS NULL) AND (status = 1 OR status IS NULL)`
      );
      (stuRows || []).forEach((st) => {
        const stuKey = `s_${st.ID}`;
        addCourseMatches(st.course, stuKey);
        if (st.batchid) {
          (batchToCourseIds.get(String(st.batchid).trim()) || []).forEach((cId) =>
            addStudentToCourse(`id_${cId}`, stuKey)
          );
        }
        if (st.batchname) {
          (batchNameToCourseIds.get(String(st.batchname).trim().toLowerCase()) || []).forEach((cId) =>
            addStudentToCourse(`id_${cId}`, stuKey)
          );
        }
      });
    } catch (e) {
      console.warn("getLmsCourses students count query warning:", e.message);
    }

    // 2. course_enrollments table (course_id + batch_id)
    try {
      const [ceRows] = await pool.query(
        `SELECT student_id, course_id, batch_id
         FROM course_enrollments
         WHERE (status = 1 OR status IS NULL)`
      );
      (ceRows || []).forEach((ce) => {
        if (!ce.student_id || inactiveStudentIds.has(String(ce.student_id))) return;
        const stuKey = `s_${ce.student_id}`;
        if (ce.course_id && Number(ce.course_id) > 0) {
          addStudentToCourse(`id_${ce.course_id}`, stuKey);
        }
        if (ce.batch_id && Number(ce.batch_id) > 0) {
          (batchToCourseIds.get(String(ce.batch_id)) || []).forEach((cId) =>
            addStudentToCourse(`id_${cId}`, stuKey)
          );
        }
      });
    } catch (e) {
      console.warn("getLmsCourses course_enrollments count query warning:", e.message);
    }

    // 3. admissions table (course_id + course + batch_id)
    try {
      const [admRows] = await pool.query(
        `SELECT id, student_id, course_id, course, batch_id
         FROM admissions
         WHERE (is_hidden = 0 OR is_hidden IS NULL) AND (status = 1 OR status IS NULL)`
      );
      (admRows || []).forEach((adm) => {
        if (adm.student_id && inactiveStudentIds.has(String(adm.student_id))) return;
        const stuKey = adm.student_id ? `s_${adm.student_id}` : `adm_${adm.id}`;
        if (adm.course_id && Number(adm.course_id) > 0) {
          addStudentToCourse(`id_${adm.course_id}`, stuKey);
        }
        addCourseMatches(adm.course, stuKey);
        if (adm.batch_id && Number(adm.batch_id) > 0) {
          (batchToCourseIds.get(String(adm.batch_id)) || []).forEach((cId) =>
            addStudentToCourse(`id_${cId}`, stuKey)
          );
        }
      });
    } catch (e) {
      console.warn("getLmsCourses admissions count query warning:", e.message);
    }

    const enrichedCourses = (courses || []).map((c) => {
      const cIdStr = String(c.ID);
      const cNameStr = String(c.coursename || "").trim().toLowerCase();
      const bCnt = batchCountMap.get(`id_${cIdStr}`) || batchCountMap.get(`pkg_${cNameStr}`) || 0;
      const stuSet = new Set([
        ...(studentEnrollMap.get(`id_${cIdStr}`) || []),
        ...(studentEnrollMap.get(`name_${cNameStr}`) || []),
      ]);
      return {
        ...c,
        batch_count: bCnt,
        student_count: stuSet.size,
      };
    });

    return res.json({
      success: true,
      courses: enrichedCourses,
      staffList,
      batches,
      hiddenCoursesCount: Number(hiddenRow?.total || 0),
    });
  } catch (err) {
    console.error("getLmsCourses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

const createDefaultBatchForCourse = async ({
  courseId,
  courseName,
  fees = "0",
  adminId = 2,
  createdon,
  todayStr,
}) => {
  if (!courseId || !courseName) return;
  const defaultBatchName = `${String(courseName).trim()} 2026`;
  try {
    const [existing] = await pool.query(
      "SELECT ID FROM batches WHERE course = ? AND LOWER(TRIM(batchname)) = LOWER(?) LIMIT 1",
      [courseId, defaultBatchName]
    );
    if (existing.length > 0) return;

    const batchSessionId = `${todayStr.replace(/-/g, "").slice(2)}${Math.floor(1000000 + Math.random() * 9000000)}`;
    await pool.query(
      `INSERT INTO batches (
        batchname, package, course, fees, faculty, center_name, batch_type,
        year, sortorder, status, createdon, sessionid, adminid, batch_id, description, published_web,
        start_date, end_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        defaultBatchName,
        String(courseName).trim(),
        courseId,
        fees || "0",
        "",
        "",
        "Online Batch",
        "2026-27",
        1,
        1,
        createdon,
        batchSessionId,
        adminId,
        defaultBatchName,
        null,
        "Published",
        todayStr,
        null,
      ]
    );
  } catch (batchErr) {
    console.warn("Auto-create default 2026 batch warning:", batchErr.message);
  }
};

// POST /api/lms/courses
export const createLmsCourse = async (req, res) => {
  try {
    await ensureCourseNewTable();
    const {
      coursename,
      category = "",
      course_categoryid = null,
      tagline = "",
      subtitle,
      sub_title,
      assigned_staff = "",
      adminid,
      fees = "0",
      status = 1,
      sortorder = 50,
      courses,
      description = "",
      discription,
      course_description,
    } = req.body;

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
    const todayStr = `${yyyy}-${mm}-${dd}`;
    let createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;
    if (createdon.length > 25) createdon = createdon.slice(0, 25);

    const safeStatus = Number.isFinite(Number(status)) ? Number(status) : 1;
    const safeSortOrder = Number.isFinite(Number(sortorder)) ? Number(sortorder) : 50;
    const activeAdminId = adminid ? Number(adminid) : (req.headers["x-active-user-id"] ? Number(req.headers["x-active-user-id"]) : 2);
    const resolvedTagline = tagline || subtitle || sub_title || "";
    const safeTagline = resolvedTagline ? String(resolvedTagline).trim() : null;
    const safeAssignedStaff = assigned_staff ? String(assigned_staff).trim() : null;
    const resolvedDescription = description || discription || course_description || "";
    const safeDescription = resolvedDescription ? String(resolvedDescription).trim() : null;
    const safeCategory = category && String(category).trim() ? String(category).trim() : null;
    const safeCourseCategoryId = course_categoryid !== undefined && course_categoryid !== null && String(course_categoryid).trim() !== ""
      ? Number(course_categoryid)
      : null;

    let namesToInsert = [];
    if (Array.isArray(courses) && courses.length > 0) {
      namesToInsert = courses
        .map((c) => (typeof c === "string" ? c.trim() : c?.coursename?.trim()))
        .filter(Boolean)
        .map((n) => n.charAt(0).toUpperCase() + n.slice(1));
    } else if (typeof coursename === "string" && coursename.includes("\n")) {
      namesToInsert = coursename
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((n) => n.charAt(0).toUpperCase() + n.slice(1));
    } else if (coursename && String(coursename).trim()) {
      const trimmed = String(coursename).trim();
      namesToInsert = [trimmed.charAt(0).toUpperCase() + trimmed.slice(1)];
    }

    if (namesToInsert.length === 0) {
      return res.status(400).json({ success: false, message: "Course name is required" });
    }

    if (namesToInsert.length === 1) {
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      const [result] = await pool.query(
        "INSERT INTO course_new (coursename, category, course_categoryid, tagline, fees, status, sortorder, createdon, sessionid, adminid, assigned_staff, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [namesToInsert[0], safeCategory, Number.isNaN(safeCourseCategoryId) ? null : safeCourseCategoryId, safeTagline, fees || "0", safeStatus, safeSortOrder, createdon, sessionid, activeAdminId, safeAssignedStaff, safeDescription]
      );
      await createDefaultBatchForCourse({
        courseId: result.insertId,
        courseName: namesToInsert[0],
        fees: fees || "0",
        adminId: activeAdminId,
        createdon,
        todayStr,
      });
      return res.json({ success: true, message: "Course created successfully", id: result.insertId });
    }

    for (let i = 0; i < namesToInsert.length; i++) {
      const name = namesToInsert[i];
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      const [result] = await pool.query(
        "INSERT INTO course_new (coursename, category, course_categoryid, tagline, fees, status, sortorder, createdon, sessionid, adminid, assigned_staff, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [name, safeCategory, Number.isNaN(safeCourseCategoryId) ? null : safeCourseCategoryId, safeTagline, fees || "0", safeStatus, safeSortOrder + i, createdon, sessionid, activeAdminId, safeAssignedStaff, safeDescription]
      );
      await createDefaultBatchForCourse({
        courseId: result.insertId,
        courseName: name,
        fees: fees || "0",
        adminId: activeAdminId,
        createdon,
        todayStr,
      });
    }

    return res.json({
      success: true,
      message: `${namesToInsert.length} courses created successfully`,
      count: namesToInsert.length,
    });
  } catch (err) {
    console.error("createLmsCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/lms/courses/:id
export const updateLmsCourse = async (req, res) => {
  try {
    await ensureCourseNewTable();
    const { id } = req.params;
    const {
      coursename,
      category,
      course_categoryid,
      tagline,
      subtitle,
      sub_title,
      assigned_staff,
      adminid,
      fees,
      status,
      sortorder,
      description,
      discription,
      course_description,
    } = req.body;
    const resolvedTagline = tagline !== undefined ? tagline : (subtitle !== undefined ? subtitle : (sub_title !== undefined ? sub_title : null));
    const resolvedDescription = description !== undefined ? description : (discription !== undefined ? discription : (course_description !== undefined ? course_description : null));
    const formattedCourseName =
      coursename !== undefined && coursename !== null && String(coursename).trim()
        ? String(coursename).trim().charAt(0).toUpperCase() + String(coursename).trim().slice(1)
        : (coursename !== undefined ? coursename : null);

    const safeCategoryIdUpdate = course_categoryid !== undefined
      ? (course_categoryid !== null && String(course_categoryid).trim() !== "" && !Number.isNaN(Number(course_categoryid)) ? Number(course_categoryid) : null)
      : undefined;

    await pool.query(
      `UPDATE course_new SET
        coursename = COALESCE(?, coursename),
        category = ?,
        course_categoryid = ${safeCategoryIdUpdate !== undefined ? "?" : "course_categoryid"},
        tagline = COALESCE(?, tagline),
        assigned_staff = COALESCE(?, assigned_staff),
        adminid = COALESCE(?, adminid),
        fees = COALESCE(?, fees),
        status = COALESCE(?, status),
        sortorder = COALESCE(?, sortorder),
        description = COALESCE(?, description)
      WHERE ID = ?`,
      [
        formattedCourseName,
        category !== undefined ? (String(category || "").trim() || null) : null,
        ...(safeCategoryIdUpdate !== undefined ? [safeCategoryIdUpdate] : []),
        resolvedTagline !== null ? resolvedTagline : null,
        assigned_staff !== undefined ? assigned_staff : null,
        adminid !== undefined ? Number(adminid) : null,
        fees !== undefined ? fees : null,
        status !== undefined ? Number(status) : null,
        sortorder !== undefined ? Number(sortorder) : null,
        resolvedDescription !== null ? resolvedDescription : null,
        id,
      ]
    );
    return res.json({ success: true, message: "Course updated successfully" });
  } catch (err) {
    console.error("updateLmsCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

const safeExec = async (sql, params = []) => {
  try {
    await pool.query(sql, params);
  } catch (_) {}
};

const hideSingleLmsCourseCore = async (courseId) => {
  const [courseRows] = await pool.query("SELECT ID, coursename FROM course_new WHERE ID = ? LIMIT 1", [courseId]);
  if (!courseRows.length) return null;
  const course = courseRows[0];
  const coursename = String(course.coursename || "").trim();

  // 1. Hide the course itself
  await pool.query(
    "UPDATE course_new SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'manual' WHERE ID = ?",
    [courseId]
  );

  // 2. Find all batches linked to this course (by course ID or package/coursename)
  const [batches] = await pool.query(
    "SELECT ID, batchname FROM batches WHERE course = ? OR (coursename IS NOT NULL AND LOWER(TRIM(coursename)) = LOWER(?)) OR (package IS NOT NULL AND LOWER(TRIM(package)) = LOWER(?))",
    [courseId, coursename, coursename]
  ).catch(async () => {
    const [b] = await pool.query(
      "SELECT ID, batchname FROM batches WHERE course = ? OR (package IS NOT NULL AND LOWER(TRIM(package)) = LOWER(?))",
      [courseId, coursename]
    );
    return [b];
  });

  const batchIds = (batches || []).map((b) => b.ID).filter(Boolean);
  const batchNames = (batches || []).map((b) => b.batchname).filter(Boolean);

  // 3. Cascade hide batches under this course
  if (batchIds.length > 0) {
    await safeExec(
      `UPDATE batches
       SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'course', hidden_parent_id = ?
       WHERE ID IN (?) AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [courseId, batchIds]
    );
  }

  // 4. Cascade hide admissions linked to this course or its batches
  const admWhere = ["course_id = ?", "LOWER(TRIM(course)) = LOWER(?)"];
  const admParams = [Number(courseId), coursename];
  if (batchIds.length > 0) {
    admWhere.push("batch_id IN (?)");
    admParams.push(batchIds);
  }
  if (batchNames.length > 0) {
    admWhere.push("batch_name IN (?)");
    admParams.push(batchNames);
  }
  await safeExec(
    `UPDATE admissions
     SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'course', hidden_parent_id = ?
     WHERE (${admWhere.join(" OR ")}) AND (is_hidden = 0 OR is_hidden IS NULL)`,
    [courseId, ...admParams]
  );

  // 5. Cascade hide students under this course or its batches (including via admissions)
  const stuWhere = [
    "course = ?",
    "LOWER(TRIM(course)) = LOWER(?)",
    "ID IN (SELECT student_id FROM admissions WHERE hidden_parent_id = ? AND hidden_reason = 'course')",
  ];
  const stuParams = [String(courseId), coursename, courseId];
  if (batchIds.length > 0) {
    stuWhere.push("batchid IN (?)");
    stuParams.push(batchIds.map(String));
  }
  if (batchNames.length > 0) {
    stuWhere.push("batchname IN (?)");
    stuParams.push(batchNames);
  }
  await safeExec(
    `UPDATE students
     SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'course', hidden_parent_id = ?
     WHERE (${stuWhere.join(" OR ")}) AND (is_hidden = 0 OR is_hidden IS NULL)`,
    [courseId, ...stuParams]
  );

  // 6. Cascade hide course content (Test Series, Subjects, Materials, Lessons, Announcements)
  await safeExec("ALTER TABLE lms_course_tests ADD COLUMN hidden_parent_id INT NULL");
  await safeExec(
    `UPDATE lms_course_tests
     SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'course', hidden_parent_id = ?
     WHERE (course_id = ? OR LOWER(TRIM(course_name)) = LOWER(?)) AND (is_hidden = 0 OR is_hidden IS NULL)`,
    [courseId, Number(courseId), coursename]
  );

  for (const tbl of ["lms_subjects", "lms_materials", "lms_lessons", "lms_announcements"]) {
    await safeExec(`ALTER TABLE \`${tbl}\` ADD COLUMN is_hidden TINYINT(1) NOT NULL DEFAULT 0`);
    await safeExec(`ALTER TABLE \`${tbl}\` ADD COLUMN hidden_at DATETIME NULL`);
    await safeExec(`ALTER TABLE \`${tbl}\` ADD COLUMN hidden_reason VARCHAR(50) NULL`);
    await safeExec(`ALTER TABLE \`${tbl}\` ADD COLUMN hidden_parent_id INT NULL`);
    await safeExec(
      `UPDATE \`${tbl}\`
       SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'course', hidden_parent_id = ?
       WHERE course_id = ? AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [courseId, Number(courseId)]
    );
  }

  return course;
};

// POST /api/lms/courses/:id/hide
export const hideLmsCourse = async (req, res) => {
  try {
    await ensureCourseNewTable();
    const { id } = req.params;
    const course = await hideSingleLmsCourseCore(id);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }
    return res.json({
      success: true,
      message: `Course "${course.coursename}" and all its batches, students, and content hidden successfully`,
    });
  } catch (err) {
    console.error("hideLmsCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/lms/courses/bulk-hide
export const bulkHideLmsCourses = async (req, res) => {
  try {
    await ensureCourseNewTable();
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No courses selected" });
    }
    for (const cid of ids) {
      await hideSingleLmsCourseCore(cid);
    }
    return res.json({
      success: true,
      message: `${ids.length} course(s) and their batches, students, and content hidden successfully`,
    });
  } catch (err) {
    console.error("bulkHideLmsCourses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/lms/courses/:id/report
export const getLmsCourseReport = async (req, res) => {
  try {
    await ensureCourseNewTable();
    const { id } = req.params;
    if (!id || String(id).trim() === "") {
      return res.status(400).json({ success: false, message: "Course ID is required" });
    }
    const cleanId = String(id).trim();
    const [cRows] = await pool.query(
      "SELECT * FROM course_new WHERE ID = ? OR coursename = ? LIMIT 1",
      [cleanId, cleanId]
    );
    if (!cRows || cRows.length === 0) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }
    const courseItem = cRows[0];
    const cName = courseItem.coursename || "";
    const cId = courseItem.ID;

    const [batches] = await pool.query(
      `SELECT * FROM batches 
       WHERE (is_hidden = 0 OR is_hidden IS NULL)
         AND (course = ? OR LOWER(TRIM(package)) = LOWER(TRIM(?)) OR LOWER(TRIM(batchname)) LIKE LOWER(CONCAT('%', ?, '%')))
       ORDER BY sortorder ASC, ID DESC`,
      [cId, cName, cName]
    );

    const batchIds = batches.map((b) => b.ID);
    const batchNames = batches.map((b) => b.batchname);

    const stuWhere = ["(s.is_hidden = 0 OR s.is_hidden IS NULL)", "(s.status = 1 OR s.status IS NULL)"];
    const stuParams = [];
    const orConds = ["LOWER(TRIM(s.course)) = LOWER(TRIM(?))"];
    stuParams.push(cName);
    if (batchIds.length > 0) {
      orConds.push("s.batchid IN (?)");
      stuParams.push(batchIds.map(String));
      orConds.push("ce.batch_id IN (?)");
      stuParams.push(batchIds);
    }
    if (batchNames.length > 0) {
      orConds.push("s.batchname IN (?)");
      stuParams.push(batchNames);
    }
    orConds.push("ce.course_id = ?");
    stuParams.push(cId);
    stuWhere.push(`(${orConds.join(" OR ")})`);

    const [students] = await pool.query(
      `SELECT DISTINCT 
         s.ID as id, s.student_id as rollno, s.name, s.email, s.contact, s.batchname, s.total_fee, s.paid_amount
       FROM students s
       LEFT JOIN course_enrollments ce ON s.ID = ce.student_id
       WHERE ${stuWhere.join(" AND ")}
       ORDER BY s.ID DESC`,
      stuParams
    );

    return res.json({
      success: true,
      course: courseItem,
      batches,
      students,
      totalBatches: batches.length,
      activeBatches: batches.filter((b) => Number(b.status) === 1).length,
      totalStudents: students.length,
    });
  } catch (err) {
    console.error("getLmsCourseReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
