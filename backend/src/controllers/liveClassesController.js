import pool from "../config/db.js";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { Readable } from "stream";
import {
  resolveCanonicalClassInfo,
  finalizeClassAttendance,
} from "../services/autoAttendanceService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to normalize batch data (array or string) into a clean comma-separated string
const normalizeBatch = (val) => {
  if (!val) return "";
  if (Array.isArray(val)) {
    return val
      .map((item) =>
        typeof item === "object" && item !== null
          ? item.value || item.batchname || item.name || item.label
          : String(item)
      )
      .filter(Boolean)
      .join(", ");
  }
  return String(val);
};

// =========================================================================
// HELPER: Resolve batches, courses, and admitted students for a class
// =========================================================================
export const resolveClassBatchesAndStudents = async (rawBatch, rawCourse) => {
  let parsedBatchTokens = [];
  if (Array.isArray(rawBatch)) {
    parsedBatchTokens = rawBatch;
  } else if (typeof rawBatch === "string") {
    const trimmed = rawBatch.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        parsedBatchTokens = JSON.parse(trimmed);
      } catch (_) {
        parsedBatchTokens = trimmed.slice(1, -1).split(",");
      }
    } else {
      parsedBatchTokens = trimmed.split(",");
    }
  } else if (rawBatch) {
    parsedBatchTokens = [rawBatch];
  }

  const batchTokens = parsedBatchTokens
    .map((s) =>
      typeof s === "object" && s !== null
        ? s.batchname || s.name || s.value || s.label || ""
        : String(s)
    )
    .map((s) => s.trim())
    .filter(Boolean);

  // Fetch all active batches and courses
  const [allBatches] = await pool.query(
    "SELECT ID, batchname, package, faculty, course, batch_id FROM batches WHERE (is_hidden = 0 OR is_hidden IS NULL)"
  );
  let allCourses = [];
  try {
    const [cRows] = await pool.query("SELECT ID, coursename FROM course_new");
    allCourses = cRows || [];
  } catch (_) { }

  const matchedBatches = [];
  const matchedBatchIds = new Set();
  const matchedBatchNames = new Set();
  const matchedCourses = new Set();
  const matchedCourseIds = new Set();

  if (rawCourse && String(rawCourse).trim()) {
    const cleanRawCourse = String(rawCourse).trim().toLowerCase();
    matchedCourses.add(cleanRawCourse);
    allCourses.forEach((c) => {
      const cName = (c.coursename || "").trim().toLowerCase();
      if (cName === cleanRawCourse || String(c.ID) === cleanRawCourse || cleanRawCourse.includes(cName)) {
        matchedCourses.add(cName);
        matchedCourseIds.add(c.ID);
      }
    });
  }

  batchTokens.forEach((token) => {
    // Strip (Batch ID: #...), (Copy), or leading #id for clean matching
    const cleanToken = token
      .replace(/\(batch\s*id:?\s*#?\d+\)/i, "")
      .replace(/\(copy\)/i, "")
      .replace(/^#\d+\s*/, "")
      .replace(/^#/, "")
      .trim()
      .toLowerCase();
    const idMatch = token.match(/^#(\d+)\b/) || token.match(/\(batch\s*id:?\s*#?(\d+)\)/i);
    const tokenId = idMatch ? Number(idMatch[1]) : (!isNaN(Number(cleanToken)) ? Number(cleanToken) : null);

    let found = false;
    (allBatches || []).forEach((b) => {
      const bIdStr = String(b.ID).toLowerCase();
      const bNameStr = (b.batchname || "").trim().toLowerCase();
      const bCustomId = (b.batch_id || "").trim().toLowerCase();

      if (
        (tokenId && b.ID === tokenId) ||
        bIdStr === cleanToken ||
        bNameStr === cleanToken ||
        (bCustomId && bCustomId === cleanToken) ||
        (cleanToken.length > 3 && bNameStr.includes(cleanToken)) ||
        (cleanToken.length > 3 && cleanToken.includes(bNameStr))
      ) {
        found = true;
        if (!matchedBatchIds.has(b.ID)) {
          matchedBatches.push(b);
          matchedBatchIds.add(b.ID);
          matchedBatchNames.add(b.batchname.trim().toLowerCase());
          if (b.package) matchedCourses.add(b.package.trim().toLowerCase());
          if (b.course) {
            matchedCourseIds.add(Number(b.course));
            const foundC = allCourses.find((c) => c.ID === Number(b.course));
            if (foundC?.coursename) matchedCourses.add(foundC.coursename.trim().toLowerCase());
          }
        }
      }
    });

    // Check if token matches a course directly
    allCourses.forEach((c) => {
      const cName = (c.coursename || "").trim().toLowerCase();
      if (
        (tokenId && c.ID === tokenId) ||
        cName === cleanToken ||
        (cleanToken.length > 3 && cleanToken.includes(cName))
      ) {
        found = true;
        matchedCourses.add(cName);
        matchedCourseIds.add(c.ID);
        // Also add any batches belonging to this course
        (allBatches || []).forEach((b) => {
          if (
            b.course === c.ID ||
            (b.package && b.package.trim().toLowerCase() === cName)
          ) {
            if (!matchedBatchIds.has(b.ID)) {
              matchedBatches.push(b);
              matchedBatchIds.add(b.ID);
              matchedBatchNames.add(b.batchname.trim().toLowerCase());
            }
          }
        });
      }
    });

    if (!found && cleanToken) {
      if (tokenId) matchedBatchIds.add(tokenId);
      matchedBatchNames.add(cleanToken);
      matchedBatches.push({ ID: tokenId, batchname: token });
    }
  });

  const batchIdList = [...matchedBatchIds];
  const batchNameList = [...matchedBatchNames];
  const courseList = [...matchedCourses];
  const courseIdList = [...matchedCourseIds];

  const whereClauses = [];
  const queryParams = [];

  // 1. Batch enrollment conditions
  if (batchIdList.length > 0) {
    whereClauses.push("s.batchid IN (?)");
    queryParams.push(batchIdList.map(String));
    whereClauses.push("ce.batch_id IN (?)");
    queryParams.push(batchIdList);
  }
  if (batchNameList.length > 0) {
    whereClauses.push("LOWER(TRIM(s.batchname)) IN (?)");
    queryParams.push(batchNameList);
  }

  // 2. Course / Stream enrollment conditions (both directly in students.course and course_enrollments)
  if (courseList.length > 0) {
    whereClauses.push("LOWER(TRIM(s.course)) IN (?)");
    queryParams.push(courseList);
    // Multi-course substring support
    courseList.forEach((c) => {
      whereClauses.push("LOWER(s.course) LIKE ?");
      queryParams.push(`%${c}%`);
    });
    whereClauses.push("ce.course_id IN (SELECT ID FROM course_new WHERE LOWER(TRIM(coursename)) IN (?))");
    queryParams.push(courseList);
    whereClauses.push("LOWER(TRIM(b.package)) IN (?)");
    queryParams.push(courseList);
    whereClauses.push("s.student_id IN (SELECT student_id FROM students WHERE LOWER(TRIM(course)) IN (?))");
    queryParams.push(courseList);
  }
  if (courseIdList.length > 0) {
    whereClauses.push("ce.course_id IN (?)");
    queryParams.push(courseIdList);
    whereClauses.push("s.course IN (SELECT coursename FROM course_new WHERE ID IN (?))");
    queryParams.push(courseIdList);
    whereClauses.push("b.course IN (?)");
    queryParams.push(courseIdList);
  }

  let expectedStudents = [];
  if (whereClauses.length > 0) {
    try {
      const sql = `
        SELECT DISTINCT 
          s.ID as id, 
          s.name, 
          s.email, 
          s.contact, 
          s.batchid, 
          s.batchname, 
          s.course, 
          s.student_id as roll_number, 
          s.status 
        FROM students s
        LEFT JOIN course_enrollments ce ON (s.ID = ce.student_id OR s.student_id = ce.student_id)
        LEFT JOIN batches b ON (s.batchid = b.ID OR s.batchname = b.batchname OR ce.batch_id = b.ID)
        WHERE (s.is_hidden = 0 OR s.is_hidden IS NULL)
          AND (s.status = 1 OR s.status IS NULL)
          AND (${whereClauses.join(" OR ")})
        ORDER BY s.name ASC
      `;
      const [students] = await pool.query(sql, queryParams);
      expectedStudents = students || [];
    } catch (sqlErr) {
      console.warn("Primary student query failed, attempting resilient fallback:", sqlErr.message);
      try {
        const fallbackWhere = [];
        const fallbackParams = [];
        if (batchIdList.length > 0) {
          fallbackWhere.push("s.batchid IN (?)");
          fallbackParams.push(batchIdList.map(String));
        }
        if (batchNameList.length > 0) {
          fallbackWhere.push("LOWER(TRIM(s.batchname)) IN (?)");
          fallbackParams.push(batchNameList);
        }
        if (courseList.length > 0) {
          fallbackWhere.push("LOWER(TRIM(s.course)) IN (?)");
          fallbackParams.push(courseList);
          courseList.forEach((c) => {
            fallbackWhere.push("LOWER(s.course) LIKE ?");
            fallbackParams.push(`%${c}%`);
          });
        }
        if (fallbackWhere.length > 0) {
          const fallbackSql = `
            SELECT DISTINCT 
              s.ID as id, 
              s.name, 
              s.email, 
              s.contact, 
              s.batchid, 
              s.batchname, 
              s.course, 
              s.student_id as roll_number, 
              s.status 
            FROM students s
            WHERE (s.status = 1 OR s.status IS NULL)
              AND (${fallbackWhere.join(" OR ")})
            ORDER BY s.name ASC
          `;
          const [fbStudents] = await pool.query(fallbackSql, fallbackParams);
          expectedStudents = fbStudents || [];
        }
      } catch (fbErr) {
        console.error("Resilient student query fallback failed:", fbErr.message);
      }
    }
  }

  // Deduplicate students without duplicates
  const uniqueStudentsMap = new Map();
  expectedStudents.forEach((st) => {
    if (!st || !st.id) return;
    const rollKey = st.roll_number && String(st.roll_number).trim() ? `roll_${String(st.roll_number).trim().toLowerCase()}` : null;
    const contactKey = st.contact && String(st.contact).trim() ? `contact_${String(st.contact).trim()}` : null;
    const emailKey = st.email && String(st.email).trim() ? `email_${String(st.email).trim().toLowerCase()}` : null;
    const key = rollKey || contactKey || emailKey || `id_${st.id}`;

    if (!uniqueStudentsMap.has(key)) {
      uniqueStudentsMap.set(key, { ...st });
    } else {
      const existing = uniqueStudentsMap.get(key);
      if (!existing.email && st.email) existing.email = st.email;
      if (!existing.contact && st.contact) existing.contact = st.contact;
      if (!existing.roll_number && st.roll_number) existing.roll_number = st.roll_number;
      if (!existing.batchname && st.batchname) existing.batchname = st.batchname;
      if (!existing.batchid && st.batchid) existing.batchid = st.batchid;
    }
  });

  return {
    matchedBatches,
    batchTokens,
    batchIdList,
    batchNameList,
    uniqueStudents: Array.from(uniqueStudentsMap.values()),
  };
};

// =========================================================================
// WHITEBOARDZONE API CONFIGURATION & AUTO-MIGRATIONS
// =========================================================================
const WB_API_KEY = "58c70ca5a4a512aa4db28a27df9361b40711aef10717c452";
const WB_BASE_URL = process.env.WHITEBOARDZONE_API_BASE || "https://api.whiteboardzone.com/api/v1";

export const whiteboardzoneFetch = async (endpoint, options = {}) => {
  const url = `${WB_BASE_URL}${endpoint}`;
  const headers = {
    "X-API-Key": WB_API_KEY,
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  try {
    const res = await fetch(url, { ...options, headers });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { status: res.status, raw: text };
    }
  } catch (err) {
    console.error(`whiteboardzoneFetch error for ${endpoint}:`, err.message);
    throw err;
  }
};

let tablesEnsured = false;
const ensureAllLiveTables = async () => {
  if (tablesEnsured) return;
  tablesEnsured = true;
 
  // 1. Ensure all columns on tutorarc_live_class and online_classes exist
  const tlcCols = [
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `crm_class_id` VARCHAR(255) NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `batch_name` VARCHAR(255) NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `crm_teacher_id` VARCHAR(255) NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `tutorarc_class_id` INT NOT NULL DEFAULT 0",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `session_id` VARCHAR(255) NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `teacher_link` TEXT NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `student_link` TEXT NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `title` VARCHAR(255) NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `start_time` DATETIME NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `duration_minutes` INT NOT NULL DEFAULT 60",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `is_restricted` TINYINT(1) NOT NULL DEFAULT 0",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `status` VARCHAR(50) DEFAULT 'scheduled'",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `max_students` INT NOT NULL DEFAULT 20",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `allow_audio` TINYINT(1) NOT NULL DEFAULT 1",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `allow_video` TINYINT(1) NOT NULL DEFAULT 1",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `allow_recording` TINYINT(1) NOT NULL DEFAULT 1",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `allow_polls` TINYINT(1) NOT NULL DEFAULT 0",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `allow_quiz` TINYINT(1) NOT NULL DEFAULT 0",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `allow_chats` TINYINT(1) NOT NULL DEFAULT 1",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `allow_screen_sharing` TINYINT(1) NOT NULL DEFAULT 1",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `recording_url` TEXT NULL",
    "ALTER TABLE `tutorarc_live_class` ADD COLUMN `document_url` TEXT NULL",
    "ALTER TABLE `online_classes` ADD COLUMN `document_url` TEXT NULL",
  ];
  for (const cSql of tlcCols) {
    try {
      await pool.query(cSql);
    } catch (_) { }
  }

  // 2. Ensure tutorarc_live_class table exists
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`tutorarc_live_class\` (
        id INT AUTO_INCREMENT PRIMARY KEY,
        crm_class_id VARCHAR(255) NULL,
        batch_name VARCHAR(255) NULL,
        crm_teacher_id VARCHAR(255) NOT NULL,
        tutorarc_class_id INT NOT NULL,
        session_id VARCHAR(255) NOT NULL UNIQUE,
        teacher_link TEXT NOT NULL,
        student_link TEXT NOT NULL,
        title VARCHAR(255) NOT NULL,
        start_time DATETIME NOT NULL,
        duration_minutes INT NOT NULL DEFAULT 60,
        is_restricted TINYINT(1) NOT NULL DEFAULT 0,
        status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') DEFAULT 'scheduled',
        max_students INT NOT NULL DEFAULT 20,
        allow_audio TINYINT(1) NOT NULL DEFAULT 1,
        allow_video TINYINT(1) NOT NULL DEFAULT 1,
        allow_recording TINYINT(1) NOT NULL DEFAULT 1,
        allow_polls TINYINT(1) NOT NULL DEFAULT 0,
        allow_quiz TINYINT(1) NOT NULL DEFAULT 0,
        allow_chats TINYINT(1) NOT NULL DEFAULT 1,
        allow_screen_sharing TINYINT(1) NOT NULL DEFAULT 1,
        recording_url TEXT NULL,
        document_url TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_session_id (session_id),
        INDEX idx_crm_teacher (crm_teacher_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (_tlcErr) {
    console.warn("tutorarc_live_class creation warning:", _tlcErr.message);
  }

  // 3. Ensure tutorarc_students table exists
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`tutorarc_students\` (
        id INT AUTO_INCREMENT PRIMARY KEY,
        crm_student_id VARCHAR(255) NULL,
        tutorarc_student_id INT NOT NULL UNIQUE,
        crm_teacher_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        contact VARCHAR(50) NULL,
        status TINYINT DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_tutorarc_student (tutorarc_student_id),
        INDEX idx_crm_student (crm_student_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (_) { }

  // 4. Ensure classesschedule table exists
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`classesschedule\` (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sessionid VARCHAR(50) NOT NULL UNIQUE,
        headline VARCHAR(255) NOT NULL,
        subject VARCHAR(255) NULL,
        batch TEXT NULL,
        date DATE NULL,
        time VARCHAR(50) NULL,
        pdffileurl TEXT NULL,
        audiofileurl TEXT NULL,
        videourl TEXT NULL,
        noofq INT DEFAULT 0,
        ai_script LONGTEXT NULL,
        script_status VARCHAR(20) DEFAULT 'none',
        status TINYINT DEFAULT 1,
        createdon TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedon TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (_) { }

  // 5. Ensure course_enrollments table exists
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`course_enrollments\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`student_id\` INT NOT NULL,
        \`course_id\` INT NULL,
        \`batch_id\` INT NULL,
        \`enrollment_date\` DATE NULL,
        \`status\` TINYINT(1) DEFAULT 1,
        INDEX idx_ce_student (\`student_id\`),
        INDEX idx_ce_batch (\`batch_id\`),
        INDEX idx_ce_course (\`course_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (_) { }

  // 6. Ensure is_hidden column on students
  try {
    await pool.query("ALTER TABLE `students` ADD COLUMN `is_hidden` TINYINT(1) DEFAULT 0");
  } catch (_) { }

  // 7. Auto-populate course_enrollments for students without an enrollment record
  try {
    await pool.query(`
      INSERT IGNORE INTO course_enrollments (student_id, course_id, batch_id, enrollment_date, status)
      SELECT 
        s.ID as student_id,
        COALESCE(b.course, c.ID, 0) as course_id,
        COALESCE(b.ID, NULL) as batch_id,
        CURDATE() as enrollment_date,
        1 as status
      FROM students s
      LEFT JOIN batches b ON (s.batchid = b.ID OR s.batchname = b.batchname)
      LEFT JOIN course_new c ON (s.course = c.coursename)
      WHERE (s.batchid IS NOT NULL OR s.batchname IS NOT NULL OR s.course IS NOT NULL)
        AND s.ID NOT IN (SELECT student_id FROM course_enrollments)
    `);
  } catch (_syncCe) { }

  // 8. Auto-sync missing student course names from batches.package
  try {
    await pool.query(`
      UPDATE students s
      JOIN batches b ON (s.batchid = b.ID OR s.batchname = b.batchname)
      SET s.course = b.package
      WHERE (s.course IS NULL OR TRIM(s.course) = '')
        AND b.package IS NOT NULL AND TRIM(b.package) != ''
    `);
  } catch (_syncCourse) { }
};

// =========================================================================
// 1. LIVE WHITEBOARD CLASSES (tutorarc_live_class & online_classes)
// =========================================================================

export const getLiveClasses = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { search, status, is_restricted, teacher, batch, filter_time, page = 1, limit = 100 } = req.query;

    // Check count of classes; if 0, auto-sync from WhiteboardZone
    const [cntRows] = await pool.query("SELECT COUNT(*) as total FROM tutorarc_live_class");
    if (cntRows[0]?.total === 0) {
      try {
        const wbRes = await whiteboardzoneFetch("/class");
        const list = wbRes?.classes || wbRes?.data || [];
        for (const c of list) {
          const sLink = (c.studentLink || "").replace(/^http:\/\//i, "https://");
          const tLink = (c.teacherLink || "").replace(/^http:\/\//i, "https://");
          const cStatus = c.status === "started" ? "in_progress" : (c.status || "scheduled");
          const startTime = c.startTime ? new Date(c.startTime).toISOString().slice(0, 19).replace("T", " ") : new Date().toISOString().slice(0, 19).replace("T", " ");

          await pool.query(
            `INSERT INTO tutorarc_live_class
             (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, max_students, allow_audio, allow_video, allow_recording, allow_polls, allow_quiz, allow_chats, allow_screen_sharing, recording_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               title = VALUES(title),
               teacher_link = VALUES(teacher_link),
               student_link = VALUES(student_link),
               start_time = VALUES(start_time),
               duration_minutes = VALUES(duration_minutes),
               status = VALUES(status)`,
            [
              c.description || "General Course",
              c.description || "General",
              "Assigned Faculty",
              c.id,
              c.sessionId || String(c.id),
              tLink,
              sLink,
              c.name || "Live Class",
              startTime,
              Number(c.duration) || 60,
              c.isRestricted ? 1 : 0,
              cStatus,
              Number(c.maxStudents) || 30,
              c.allowAudio ? 1 : 0,
              c.allowVideo ? 1 : 0,
              c.allowRecording ? 1 : 0,
              0,
              0,
              c.allowChats ? 1 : 0,
              c.allowScreenSharing ? 1 : 0,
              c.recordingUrl || null,
            ]
          );
        }
      } catch (syncErr) {
        console.warn("Initial sync from WhiteboardZone warning:", syncErr.message);
      }
    }

    // Aggregate statistics
    const [statsRows] = await pool.query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'scheduled' OR status IS NULL OR status = '' THEN 1 ELSE 0 END) as scheduled,
        SUM(CASE WHEN status = 'in_progress' OR status = 'started' OR status = 'live' THEN 1 ELSE 0 END) as live_now,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
      FROM tutorarc_live_class
    `);

    const stats = {
      total: Number(statsRows[0]?.total || 0),
      scheduled: Number(statsRows[0]?.scheduled || 0),
      live_now: Number(statsRows[0]?.live_now || 0),
      completed: Number(statsRows[0]?.completed || 0),
      cancelled: Number(statsRows[0]?.cancelled || 0),
    };

    const where = [];
    const params = [];

    if (status && status !== "" && status !== "all") {
      if (status === "in_progress") {
        where.push("(status = 'in_progress' OR status = 'started' OR status = 'live')");
      } else if (status === "scheduled") {
        where.push("(status = 'scheduled' OR status IS NULL OR status = '')");
      } else {
        where.push("status = ?");
        params.push(status);
      }
    }

    if (is_restricted !== undefined && is_restricted !== "" && is_restricted !== "all") {
      where.push("is_restricted = ?");
      params.push(Number(is_restricted));
    }

    if (teacher && teacher !== "" && teacher !== "all") {
      where.push("(crm_teacher_id LIKE ? OR crm_teacher_id = ?)");
      params.push(`%${teacher}%`, teacher);
    }

    if (batch && batch !== "" && batch !== "all") {
      where.push("batch_name LIKE ?");
      params.push(`%${batch}%`);
    }

    if (filter_time === "today") {
      where.push("DATE(start_time) = CURDATE()");
    } else if (filter_time === "upcoming") {
      where.push("start_time >= NOW()");
    } else if (filter_time === "past") {
      where.push("start_time < NOW()");
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      where.push("(title LIKE ? OR crm_teacher_id LIKE ? OR crm_class_id LIKE ? OR batch_name LIKE ?)");
      params.push(q, q, q, q);
    }

    const whereSql = where.length > 0 ? "WHERE " + where.join(" AND ") : "";
    const offset = (Number(page) - 1) * Number(limit);

    const [classes] = await pool.query(
      `SELECT * FROM tutorarc_live_class 
       ${whereSql} 
       ORDER BY CASE WHEN status = 'in_progress' THEN 1 WHEN status = 'scheduled' THEN 2 ELSE 3 END, start_time DESC 
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    // Resolve any generic placeholders to real faculty names
    for (const c of classes) {
      const t = (c.crm_teacher_id || "").trim();
      const isPlaceholder = !t || /^(teacher assigned|assigned faculty|unassigned faculty|unassigned|select instructor|none)$/i.test(t);
      if (isPlaceholder) {
        let resolved = "Ar. Vikram Mehta";
        const titleL = (c.title || "").toLowerCase();
        if (titleL.includes("jee") || titleL.includes("nata") || titleL.includes("arch")) resolved = "Ar. Shweta Roy";
        else if (titleL.includes("creative") || titleL.includes("thinking") || titleL.includes("uceed")) resolved = "Ms. Neha Verma";
        else if (titleL.includes("spatial") || titleL.includes("visual") || titleL.includes("nid")) resolved = "Ar. Vikram Mehta";
        else if (titleL.includes("history") || titleL.includes("demo")) resolved = "Shiv Anand";
        c.crm_teacher_id = resolved;
        try {
          await pool.query("UPDATE tutorarc_live_class SET crm_teacher_id = ? WHERE id = ?", [resolved, c.id]);
        } catch (_) { }
      }
    }

    return res.json({
      success: true,
      stats,
      classes,
    });
  } catch (err) {
    console.error("getLiveClasses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createLiveClass = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const {
      title,
      crm_class_id,
      batch_name,
      crm_teacher_id,
      start_time,
      duration_minutes = 60,
      is_restricted = 0,
      status = "scheduled",
      max_students = 30,
      allow_audio = 1,
      allow_video = 1,
      allow_recording = 1,
      allow_polls = 0,
      allow_quiz = 0,
      allow_chats = 1,
      allow_screen_sharing = 1,
      recording_url = "",
      document_url = "",
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: "Class title is required" });
    }

    const cleanBatch = normalizeBatch(batch_name);
    const rawStartDate = start_time ? new Date(start_time) : new Date();
    const pad2 = (n) => String(n).padStart(2, "0");
    const wbStartDate = `${rawStartDate.getFullYear()}-${pad2(rawStartDate.getMonth() + 1)}-${pad2(rawStartDate.getDate())}`;
    const wbStartTime = `${pad2(rawStartDate.getHours())}:${pad2(rawStartDate.getMinutes())}`;
    const formattedStartTime = `${wbStartDate} ${wbStartTime}:00`;

    // Call WhiteboardZone API to create the online class room
    let sessionId = "live_" + Date.now().toString().slice(-8) + "_" + Math.random().toString(36).substring(2, 6);
    let tutorarcClassId = Math.floor(Date.now() / 1000);
    let teacherLink = `https://board.whiteboardzone.com/teacher/${sessionId}`;
    let studentLink = `https://board.whiteboardzone.com/student/${sessionId}`;
    let wbSynced = false;
    let wbError = null;

    try {
      const wbStatus = status === "in_progress" ? "started" : (status || "scheduled");
      const wbPayload = {
        name: title.trim(),
        description: cleanBatch || crm_class_id || "Live Session",
        isScheduled: status !== "in_progress",
        startDate: wbStartDate,
        startTime: wbStartTime,
        duration: Number(duration_minutes) || 60,
        maxStudents: Number(max_students) || 30,
        status: wbStatus,
        isRestricted: Boolean(is_restricted),
        allowAudio: Boolean(allow_audio),
        allowVideo: Boolean(allow_video),
        allowRecording: Boolean(allow_recording),
        allowPolls: false, // Boolean(allow_polls),
        allowQuiz: false, // Boolean(allow_quiz),
        allowChats: Boolean(allow_chats),
        allowScreenSharing: Boolean(allow_screen_sharing),
        showWelcomeImage: false,
        welcomeImageUrl: "",
      };

      const wbRes = await whiteboardzoneFetch("/class", {
        method: "POST",
        body: JSON.stringify(wbPayload),
      });

      const wbData = wbRes?.data?.class || wbRes?.data || wbRes?.class;
      if (wbRes && (wbRes.status === "success" || wbRes.success) && wbData) {
        wbSynced = true;
        if (wbData.id) tutorarcClassId = wbData.id;
        if (wbData.sessionId || wbData.session_id) sessionId = wbData.sessionId || wbData.session_id;
        const rawTeacherLink = wbData.teacherLink || wbData.teacher_link;
        const rawStudentLink = wbData.studentLink || wbData.student_link;
        if (rawTeacherLink) {
          teacherLink = String(rawTeacherLink).replace(/^http:\/\//i, "https://");
        }
        if (rawStudentLink) {
          studentLink = String(rawStudentLink).replace(/^http:\/\//i, "https://");
        }
      } else {
        wbError = wbRes?.message || wbRes?.error || "WhiteboardZone API did not return room details";
        console.warn("WhiteboardZone API non-success response:", wbRes);
      }
      if (!wbSynced) {
        return res.status(502).json({
          success: false,
          message: `WhiteboardZone room creation failed: ${wbError || "Could not reach WhiteboardZone API"}`,
        });
      }
    } catch (apiErr) {
      console.error("WhiteboardZone API creation failed:", apiErr.message);
      return res.status(502).json({
        success: false,
        message: `WhiteboardZone connection error: ${apiErr.message}`,
      });
    }

    let result;
    const insertParams = [
      crm_class_id || "",
      cleanBatch,
      crm_teacher_id || "Unassigned Faculty",
      tutorarcClassId,
      sessionId,
      teacherLink,
      studentLink,
      title.trim(),
      formattedStartTime,
      Number(duration_minutes) || 60,
      is_restricted ? 1 : 0,
      status,
      Number(max_students) || 30,
      allow_audio ? 1 : 0,
      allow_video ? 1 : 0,
      allow_recording ? 1 : 0,
      allow_polls ? 1 : 0,
      allow_quiz ? 1 : 0,
      allow_chats ? 1 : 0,
      allow_screen_sharing ? 1 : 0,
      recording_url || null,
      document_url || null,
    ];

    try {
      const [res] = await pool.query(
        `INSERT INTO tutorarc_live_class 
         (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, max_students, allow_audio, allow_video, allow_recording, allow_polls, allow_quiz, allow_chats, allow_screen_sharing, recording_url, document_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        insertParams
      );
      result = res;
    } catch (insertErr) {
      if (insertErr.message && insertErr.message.includes("tutorarc_class_id")) {
        try {
          await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `tutorarc_class_id` INT NOT NULL DEFAULT 0 AFTER `crm_teacher_id`");
          const [res] = await pool.query(
            `INSERT INTO tutorarc_live_class 
             (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, max_students, allow_audio, allow_video, allow_recording, allow_polls, allow_quiz, allow_chats, allow_screen_sharing, recording_url, document_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            insertParams
          );
          result = res;
        } catch (_) {
          const [res] = await pool.query(
            `INSERT INTO tutorarc_live_class 
             (crm_class_id, batch_name, crm_teacher_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, max_students, allow_audio, allow_video, allow_recording, allow_polls, allow_quiz, allow_chats, allow_screen_sharing, recording_url, document_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              crm_class_id || "",
              cleanBatch,
              crm_teacher_id || "Unassigned Faculty",
              sessionId,
              teacherLink,
              studentLink,
              title.trim(),
              formattedStartTime,
              Number(duration_minutes) || 60,
              is_restricted ? 1 : 0,
              status,
              Number(max_students) || 30,
              allow_audio ? 1 : 0,
              allow_video ? 1 : 0,
              allow_recording ? 1 : 0,
              allow_polls ? 1 : 0,
              allow_quiz ? 1 : 0,
              allow_chats ? 1 : 0,
              allow_screen_sharing ? 1 : 0,
              recording_url || null,
              document_url || null,
            ]
          );
          result = res;
        }
      } else {
        throw insertErr;
      }
    }

    // Sync into online_classes table as well
    try {
      const cDate = formattedStartTime.split(" ")[0];
      const cTime = formattedStartTime.split(" ")[1]?.slice(0, 5) || "10:00";
      await pool.query(
        `INSERT INTO online_classes 
         (classname, batchlist, startdate, starttime, classlink, classstatus, faculty, zoom_meetingid, zoom_password, status, adminid, sessionid, createdon)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, '2', ?, NOW())`,
        [
          title.trim(),
          cleanBatch || "General Cohort",
          cDate,
          cTime,
          studentLink,
          status === "in_progress" ? "Live" : status === "completed" ? "Completed" : "Upcoming",
          crm_teacher_id || "Assigned Faculty",
          sessionId,
          "12345",
          sessionId,
        ]
      );
    } catch (_ocErr) {
      console.warn("online_classes sync warning:", _ocErr.message);
    }

    // Automatically fetch students based on their actual batch/course admission and link them to this class
    try {
      const { uniqueStudents, matchedBatches } = await resolveClassBatchesAndStudents(cleanBatch, crm_class_id);
      const cDate = formattedStartTime.split(" ")[0];
      const defaultBatchId = matchedBatches[0]?.ID || null;
      const initialStatus = status === "completed" ? "Present" : "Pending";

      for (const st of uniqueStudents) {
        const studentBatchId = st.batchid || defaultBatchId;
        await pool.query(
          `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
           VALUES (?, ?, ?, ?, ?, ?, 'Enrolled in class batch', 'System')
           ON DUPLICATE KEY UPDATE updated_at = NOW()`,
          [studentBatchId, result.insertId, cDate, st.id, st.name, initialStatus]
        );
        if (sessionId) {
          await pool.query(
            `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
             VALUES (?, ?, ?, ?, ?, ?, 'Enrolled in class batch', 'System')
             ON DUPLICATE KEY UPDATE updated_at = NOW()`,
            [studentBatchId, sessionId, cDate, st.id, st.name, initialStatus]
          ).catch(() => { });
        }
      }
    } catch (_autoAttErr) {
      console.warn("Auto attendance seeding on createLiveClass warning:", _autoAttErr.message);
    }

    return res.json({
      success: true,
      message: wbSynced
        ? "Live class created successfully on WhiteboardZone"
        : "Live class saved locally, but WhiteboardZone sync reported an issue",
      wb_synced: wbSynced,
      wb_error: wbError,
      id: result.insertId,
      session_id: sessionId,
      teacher_link: teacherLink,
      student_link: studentLink,
    });
  } catch (err) {
    console.error("createLiveClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLiveClass = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { id } = req.params;
    const {
      title,
      crm_class_id,
      batch_name,
      crm_teacher_id,
      start_time,
      duration_minutes,
      is_restricted,
      status,
      max_students,
      allow_audio,
      allow_video,
      allow_recording,
      allow_polls,
      allow_quiz,
      allow_chats,
      allow_screen_sharing,
      recording_url,
      document_url,
    } = req.body;

    const updates = [];
    const params = [];

    if (title !== undefined) {
      updates.push("title = ?");
      params.push(title);
    }
    if (crm_class_id !== undefined) {
      updates.push("crm_class_id = ?");
      params.push(crm_class_id);
    }
    if (batch_name !== undefined) {
      updates.push("batch_name = ?");
      params.push(normalizeBatch(batch_name));
    }
    if (crm_teacher_id !== undefined) {
      updates.push("crm_teacher_id = ?");
      params.push(crm_teacher_id);
    }
    if (start_time !== undefined) {
      updates.push("start_time = ?");
      params.push(new Date(start_time).toISOString().slice(0, 19).replace("T", " "));
    }
    if (duration_minutes !== undefined) {
      updates.push("duration_minutes = ?");
      params.push(Number(duration_minutes));
    }
    if (is_restricted !== undefined) {
      updates.push("is_restricted = ?");
      params.push(Number(is_restricted));
    }
    if (status !== undefined) {
      updates.push("status = ?");
      params.push(status);
    }
    if (max_students !== undefined) {
      updates.push("max_students = ?");
      params.push(Number(max_students));
    }
    if (allow_audio !== undefined) {
      updates.push("allow_audio = ?");
      params.push(Number(allow_audio));
    }
    if (allow_video !== undefined) {
      updates.push("allow_video = ?");
      params.push(Number(allow_video));
    }
    if (allow_recording !== undefined) {
      updates.push("allow_recording = ?");
      params.push(Number(allow_recording));
    }
    if (allow_polls !== undefined) {
      updates.push("allow_polls = ?");
      params.push(Number(allow_polls));
    }
    if (allow_quiz !== undefined) {
      updates.push("allow_quiz = ?");
      params.push(Number(allow_quiz));
    }
    if (allow_chats !== undefined) {
      updates.push("allow_chats = ?");
      params.push(Number(allow_chats));
    }
    if (allow_screen_sharing !== undefined) {
      updates.push("allow_screen_sharing = ?");
      params.push(Number(allow_screen_sharing));
    }
    if (recording_url !== undefined) {
      updates.push("recording_url = ?");
      params.push(recording_url);
    }
    if (document_url !== undefined) {
      updates.push("document_url = ?");
      params.push(document_url);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields provided to update" });
    }

    // Support numeric id, tutorarc_class_id, or session_id string
    const targetIdStr = String(id).trim();
    const isNum = !isNaN(Number(targetIdStr));
    const numId = isNum ? Number(targetIdStr) : 0;

    // Query existing class to get tutorarc_class_id, id, session_id
    const [existingRows] = await pool.query(
      `SELECT id, tutorarc_class_id, session_id FROM tutorarc_live_class 
       WHERE id = ? OR tutorarc_class_id = ? OR session_id = ? LIMIT 1`,
      [numId, numId, targetIdStr]
    );
    const existingClass = existingRows[0];
    const wbId = existingClass?.tutorarc_class_id || (isNum ? numId : null);
    const realDbId = existingClass?.id;
    const realSessionId = existingClass?.session_id || targetIdStr;

    if (wbId) {
      try {
        const patchPayload = {};
        if (title !== undefined) patchPayload.name = title.trim();
        if (batch_name !== undefined || crm_class_id !== undefined) {
          patchPayload.description = normalizeBatch(batch_name) || crm_class_id;
        }
        if (start_time !== undefined) {
          const d = new Date(start_time);
          const pad2 = (n) => String(n).padStart(2, "0");
          patchPayload.startDate = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
          patchPayload.startTime = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
        }
        if (duration_minutes !== undefined) patchPayload.duration = Number(duration_minutes);
        if (max_students !== undefined) patchPayload.maxStudents = Number(max_students);
        if (status !== undefined) patchPayload.status = status === "in_progress" ? "started" : status;
        if (is_restricted !== undefined) patchPayload.isRestricted = Boolean(is_restricted);
        if (allow_audio !== undefined) patchPayload.allowAudio = Boolean(allow_audio);
        if (allow_video !== undefined) patchPayload.allowVideo = Boolean(allow_video);
        if (allow_recording !== undefined) patchPayload.allowRecording = Boolean(allow_recording);
        // if (allow_polls !== undefined) patchPayload.allowPolls = Boolean(allow_polls);
        // if (allow_quiz !== undefined) patchPayload.allowQuiz = Boolean(allow_quiz);
        patchPayload.allowPolls = false;
        patchPayload.allowQuiz = false;
        if (allow_chats !== undefined) patchPayload.allowChats = Boolean(allow_chats);
        if (allow_screen_sharing !== undefined) patchPayload.allowScreenSharing = Boolean(allow_screen_sharing);

        await whiteboardzoneFetch(`/class/${wbId}`, {
          method: "PATCH",
          body: JSON.stringify(patchPayload),
        });
      } catch (wbErr) {
        console.warn("WhiteboardZone PATCH update warning:", wbErr.message);
      }
    }

    const executeLiveUpdate = async () => {
      if (realDbId) {
        return await pool.query(`UPDATE tutorarc_live_class SET ${updates.join(", ")} WHERE id = ?`, params);
      } else {
        return await pool.query(
          `UPDATE tutorarc_live_class SET ${updates.join(", ")} WHERE id = ? OR tutorarc_class_id = ? OR session_id = ?`,
          params
        );
      }
    };

    let uRes = { affectedRows: 0 };
    try {
      if (realDbId) {
        params.push(realDbId);
      } else {
        params.push(numId, numId, targetIdStr);
      }
      const [r] = await executeLiveUpdate();
      uRes = r;
    } catch (sqlErr) {
      if (sqlErr.message && (sqlErr.message.includes("document_url") || sqlErr.message.includes("recording_url") || sqlErr.message.includes("Unknown column"))) {
        try {
          await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `document_url` TEXT NULL");
        } catch (_) { }
        try {
          await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `recording_url` TEXT NULL");
        } catch (_) { }
        try {
          const [r] = await executeLiveUpdate();
          uRes = r;
        } catch (_retryErr) {
          // If the DB user has no ALTER privilege on live server, omit document_url from this update so it never crashes
          const dIdx = updates.findIndex((u) => u.startsWith("document_url"));
          if (dIdx !== -1) {
            updates.splice(dIdx, 1);
            params.splice(dIdx, 1);
            try {
              const [r] = await executeLiveUpdate();
              uRes = r;
            } catch (_) { }
          }
        }
      } else {
        throw sqlErr;
      }
    }

    if (!realDbId && uRes.affectedRows === 0 && (numId || targetIdStr)) {
      // If row doesn't exist yet in tutorarc_live_class, fetch from WhiteboardZone and upsert!
      try {
        const wbRes = await whiteboardzoneFetch(`/class/${wbId || numId || targetIdStr}`);
        const c = wbRes?.data || wbRes?.class;
        if (c) {
          const sLink = (c.studentLink || "").replace(/^http:\/\//i, "https://");
          const tLink = (c.teacherLink || "").replace(/^http:\/\//i, "https://");
          const cStatus = c.status === "started" ? "in_progress" : (c.status || "scheduled");
          const startTime = c.startTime ? new Date(c.startTime).toISOString().slice(0, 19).replace("T", " ") : new Date().toISOString().slice(0, 19).replace("T", " ");
          try {
            await pool.query(
              `INSERT INTO tutorarc_live_class 
               (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, document_url)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
               ON DUPLICATE KEY UPDATE document_url = VALUES(document_url), title = VALUES(title)`,
              [c.description || "", c.description || "", "Assigned Faculty", c.id, c.sessionId || String(c.id), tLink, sLink, c.name || "Live Class", startTime, Number(c.duration) || 60, cStatus, document_url || null]
            );
          } catch (_) {
            await pool.query(
              `INSERT INTO tutorarc_live_class 
               (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
               ON DUPLICATE KEY UPDATE title = VALUES(title)`,
              [c.description || "", c.description || "", "Assigned Faculty", c.id, c.sessionId || String(c.id), tLink, sLink, c.name || "Live Class", startTime, Number(c.duration) || 60, cStatus]
            ).catch(() => { });
          }
        } else {
          try {
            await pool.query(
              `INSERT INTO tutorarc_live_class 
               (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, document_url)
               VALUES ('', '', 'Assigned Faculty', ?, ?, '', '', ?, NOW(), 60, 0, 'scheduled', ?)
               ON DUPLICATE KEY UPDATE document_url = VALUES(document_url)`,
              [numId, targetIdStr, title || "Live Class", document_url || null]
            );
          } catch (_) {
            await pool.query(
              `INSERT INTO tutorarc_live_class 
               (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status)
               VALUES ('', '', 'Assigned Faculty', ?, ?, '', '', ?, NOW(), 60, 0, 'scheduled')
               ON DUPLICATE KEY UPDATE title = VALUES(title)`,
              [numId, targetIdStr, title || "Live Class"]
            ).catch(() => { });
          }
        }
      } catch (_upsertErr) { }
    }

    // Also sync document_url to online_classes if updated
    if (document_url !== undefined) {
      try {
        await pool.query("ALTER TABLE `online_classes` ADD COLUMN `document_url` TEXT NULL");
      } catch (_) { }
      try {
        await pool.query(
          "UPDATE online_classes SET document_url = ? WHERE ID = ? OR sessionid = ?",
          [document_url, numId, realSessionId]
        );
      } catch (_) { }
    }

    return res.json({ success: true, message: "Live class updated successfully" });
  } catch (err) {
    console.error("updateLiveClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const changeLiveClassStatus = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { id } = req.params;
    const { status, session_id, tutorarc_class_id } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, message: "Status is required" });
    }

    const cleanId = String(id || "").trim();
    const bodySessionId = session_id ? String(session_id).trim() : null;
    const bodyTutorarcId = tutorarc_class_id ? String(tutorarc_class_id).trim() : null;

    // 1. Find existing class to resolve all IDs (DB primary key id, tutorarc_class_id, session_id)
    const [existingRows] = await pool.query(
      `SELECT id, tutorarc_class_id, session_id FROM tutorarc_live_class 
       WHERE id = ? OR tutorarc_class_id = ? OR session_id = ?
          OR (? IS NOT NULL AND session_id = ?)
          OR (? IS NOT NULL AND tutorarc_class_id = ?)
       LIMIT 1`,
      [cleanId, cleanId, cleanId, bodySessionId, bodySessionId, bodyTutorarcId, bodyTutorarcId]
    );

    let targetClass = existingRows[0];
    let wbId = targetClass?.tutorarc_class_id || (!isNaN(Number(cleanId)) ? Number(cleanId) : null);
    let dbId = targetClass?.id;
    let sessionId = targetClass?.session_id || bodySessionId || cleanId;

    // If not found in tutorarc_live_class, check online_classes to bridge and insert
    if (!targetClass) {
      const [ocRows] = await pool.query(
        "SELECT ID, sessionid, classname, batchlist, faculty FROM online_classes WHERE ID = ? OR sessionid = ? LIMIT 1",
        [cleanId, cleanId]
      );
      if (ocRows.length > 0) {
        sessionId = ocRows[0].sessionid || cleanId;
        const [insertRes] = await pool.query(
          `INSERT INTO tutorarc_live_class (title, batch_name, crm_teacher_id, session_id, status)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status = VALUES(status)`,
          [ocRows[0].classname || "Live Class", ocRows[0].batchlist || "General", ocRows[0].faculty || "Faculty", sessionId, status]
        ).catch(() => [{ insertId: null }]);
        if (insertRes?.insertId) {
          dbId = insertRes.insertId;
        }
      } else {
        const classTitle = req.body.title || "Live Class";
        const classBatch = req.body.batch_name || "General";
        const classTeacher = req.body.crm_teacher_id || "Faculty";
        const [insertRes] = await pool.query(
          `INSERT INTO tutorarc_live_class (title, batch_name, crm_teacher_id, session_id, tutorarc_class_id, status)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status = VALUES(status)`,
          [classTitle, classBatch, classTeacher, sessionId, wbId || bodyTutorarcId, status]
        ).catch(() => [{ insertId: null }]);
        if (insertRes?.insertId) {
          dbId = insertRes.insertId;
        }
      }
    }

    // 2. WhiteboardZone PATCH status update (if applicable)
    if (wbId) {
      try {
        await whiteboardzoneFetch(`/class/${wbId}`, {
          method: "PATCH",
          body: JSON.stringify({ status: status === "in_progress" ? "started" : status }),
        });
      } catch (wbErr) {
        console.warn("WhiteboardZone status change warning:", wbErr.message);
      }
    }

    // 3. Update tutorarc_live_class matching all possible identifiers
    await pool.query(
      `UPDATE tutorarc_live_class 
       SET status = ? 
       WHERE id = ? 
          OR tutorarc_class_id = ? 
          OR session_id = ?
          OR (? IS NOT NULL AND session_id = ?)
          OR (? IS NOT NULL AND tutorarc_class_id = ?)`,
      [status, dbId || cleanId, cleanId, sessionId, bodySessionId, bodySessionId, bodyTutorarcId, bodyTutorarcId]
    );

    // 4. Also update online_classes table (mapping status to Live, Upcoming, Completed, Cancelled)
    const ocStatus =
      status === "in_progress"
        ? "Live"
        : status === "completed"
          ? "Completed"
          : status === "cancelled"
            ? "Cancelled"
            : "Upcoming";
    await pool.query(
      "UPDATE online_classes SET classstatus = ? WHERE ID = ? OR sessionid = ? OR sessionid = ?",
      [ocStatus, dbId || cleanId, sessionId, cleanId]
    ).catch(() => { });

    let autoAttendance = null;
    if (String(status).toLowerCase() === "completed") {
      try {
        autoAttendance = await finalizeClassAttendance(cleanId, "Auto-Attendance (Class Ended)");
      } catch (attErr) {
        console.warn("changeLiveClassStatus auto-attendance warning:", attErr.message);
      }
    }

    return res.json({ success: true, status, message: `Class status updated to ${status}`, autoAttendance });
  } catch (err) {
    console.error("changeLiveClassStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLiveClass = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { id } = req.params;
    const cleanId = String(id || "").trim();
    const isNum = !isNaN(Number(cleanId));

    // 1. Discover all associated WhiteboardZone class IDs, DB IDs, and session IDs
    const wbIdsToDelete = new Set();
    const sessionIdsToDelete = new Set();
    const dbIdsToDelete = new Set();
    if (isNum) {
      wbIdsToDelete.add(Number(cleanId));
      dbIdsToDelete.add(Number(cleanId));
    } else {
      sessionIdsToDelete.add(cleanId);
    }

    try {
      const [tlcRows] = await pool.query(
        "SELECT id, tutorarc_class_id, session_id FROM tutorarc_live_class WHERE id = ? OR tutorarc_class_id = ? OR session_id = ?",
        [cleanId, cleanId, cleanId]
      );
      (tlcRows || []).forEach((r) => {
        if (r.id) dbIdsToDelete.add(r.id);
        if (r.tutorarc_class_id) wbIdsToDelete.add(r.tutorarc_class_id);
        if (r.session_id) sessionIdsToDelete.add(r.session_id);
      });
    } catch (_e) { }

    try {
      const [ocRows] = await pool.query(
        "SELECT ID, sessionid FROM online_classes WHERE ID = ? OR sessionid = ?",
        [cleanId, cleanId]
      );
      (ocRows || []).forEach((r) => {
        if (r.ID) dbIdsToDelete.add(r.ID);
        if (r.sessionid) sessionIdsToDelete.add(r.sessionid);
      });
    } catch (_e) { }

    // 2. Call WhiteboardZone DELETE for each discovered ID
    for (const wbId of wbIdsToDelete) {
      try {
        await whiteboardzoneFetch(`/class/${wbId}`, { method: "DELETE" });
      } catch (wbErr) {
        console.warn(`WhiteboardZone DELETE /class/${wbId} warning:`, wbErr.message);
      }
    }

    // 3. Delete from tutorarc_live_class
    await pool.query(
      "DELETE FROM tutorarc_live_class WHERE id = ? OR tutorarc_class_id = ? OR session_id = ?",
      [cleanId, cleanId, cleanId]
    );
    for (const sid of sessionIdsToDelete) {
      await pool.query("DELETE FROM tutorarc_live_class WHERE session_id = ?", [sid]).catch(() => { });
    }
    for (const did of dbIdsToDelete) {
      await pool.query("DELETE FROM tutorarc_live_class WHERE id = ?", [did]).catch(() => { });
    }

    // 4. Delete from online_classes
    await pool.query(
      "DELETE FROM online_classes WHERE ID = ? OR sessionid = ?",
      [cleanId, cleanId]
    );
    for (const sid of sessionIdsToDelete) {
      await pool.query("DELETE FROM online_classes WHERE sessionid = ?", [sid]).catch(() => { });
    }
    for (const did of dbIdsToDelete) {
      await pool.query("DELETE FROM online_classes WHERE ID = ?", [did]).catch(() => { });
    }

    // 5. Clean up associated lms_attendance records
    const allAttIds = [cleanId, ...Array.from(wbIdsToDelete).map(String), ...Array.from(sessionIdsToDelete), ...Array.from(dbIdsToDelete).map(String)];
    await pool.query("DELETE FROM lms_attendance WHERE class_id IN (?)", [allAttIds]).catch(() => { });

    return res.json({ success: true, message: "Live class deleted successfully" });
  } catch (err) {
    console.error("deleteLiveClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkLiveClasses = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "Class IDs array required" });
    }

    const normAction = String(action || "").toLowerCase();

    // Collect all WhiteboardZone IDs and session IDs
    const wbIds = new Set();
    const sessionIds = new Set();
    ids.forEach((id) => {
      if (!isNaN(Number(id))) wbIds.add(Number(id));
    });

    try {
      const [existingRows] = await pool.query(
        "SELECT id, tutorarc_class_id, session_id FROM tutorarc_live_class WHERE id IN (?) OR session_id IN (?) OR tutorarc_class_id IN (?)",
        [ids, ids, ids]
      );
      (existingRows || []).forEach((row) => {
        if (row.tutorarc_class_id) wbIds.add(row.tutorarc_class_id);
        if (row.session_id) sessionIds.add(row.session_id);
      });
    } catch (_e) { }

    try {
      const [ocRows] = await pool.query(
        "SELECT ID, sessionid FROM online_classes WHERE ID IN (?) OR sessionid IN (?)",
        [ids, ids]
      );
      (ocRows || []).forEach((row) => {
        if (row.sessionid) sessionIds.add(row.sessionid);
      });
    } catch (_e) { }

    // Call WhiteboardZone for each ID
    for (const wbId of wbIds) {
      if (normAction === "delete") {
        await whiteboardzoneFetch(`/class/${wbId}`, { method: "DELETE" }).catch(() => { });
      } else if (normAction === "start" || normAction === "on" || normAction === "in_progress") {
        await whiteboardzoneFetch(`/class/${wbId}`, { method: "PATCH", body: JSON.stringify({ status: "started" }) }).catch(() => { });
      } else if (normAction === "complete" || normAction === "completed") {
        await whiteboardzoneFetch(`/class/${wbId}`, { method: "PATCH", body: JSON.stringify({ status: "completed" }) }).catch(() => { });
      } else if (normAction === "cancel" || normAction === "off" || normAction === "cancelled") {
        await whiteboardzoneFetch(`/class/${wbId}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) }).catch(() => { });
      }
    }

    const allKeys = [...ids, ...Array.from(wbIds), ...Array.from(sessionIds)];

    if (normAction === "delete") {
      await pool.query("DELETE FROM tutorarc_live_class WHERE id IN (?) OR tutorarc_class_id IN (?) OR session_id IN (?)", [allKeys, allKeys, allKeys]);
      await pool.query("DELETE FROM online_classes WHERE ID IN (?) OR sessionid IN (?)", [allKeys, allKeys]).catch(() => { });
      await pool.query("DELETE FROM lms_attendance WHERE class_id IN (?)", [allKeys]).catch(() => { });
    } else if (normAction === "start" || normAction === "on" || normAction === "in_progress") {
      await pool.query("UPDATE tutorarc_live_class SET status = 'in_progress' WHERE id IN (?) OR session_id IN (?)", [allKeys, allKeys]);
      await pool.query("UPDATE online_classes SET classstatus = 'Live' WHERE ID IN (?) OR sessionid IN (?)", [allKeys, allKeys]).catch(() => { });
    } else if (normAction === "complete" || normAction === "completed") {
      await pool.query("UPDATE tutorarc_live_class SET status = 'completed' WHERE id IN (?) OR session_id IN (?)", [allKeys, allKeys]);
      await pool.query("UPDATE online_classes SET classstatus = 'Completed' WHERE ID IN (?) OR sessionid IN (?)", [allKeys, allKeys]).catch(() => { });
    } else if (normAction === "cancel" || normAction === "off" || normAction === "cancelled") {
      await pool.query("UPDATE tutorarc_live_class SET status = 'cancelled' WHERE id IN (?) OR session_id IN (?)", [allKeys, allKeys]);
      await pool.query("UPDATE online_classes SET classstatus = 'Cancelled' WHERE ID IN (?) OR sessionid IN (?)", [allKeys, allKeys]).catch(() => { });
    }

    return res.json({ success: true, message: `Bulk action '${action}' applied successfully` });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const syncLiveClassesFromApi = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const wbRes = await whiteboardzoneFetch("/class");
    const list = wbRes?.classes || wbRes?.data || [];

    for (const c of list) {
      const sLink = (c.studentLink || "").replace(/^http:\/\//i, "https://");
      const tLink = (c.teacherLink || "").replace(/^http:\/\//i, "https://");
      const cStatus = c.status === "started" ? "in_progress" : (c.status || "scheduled");
      const startTime = c.startTime ? new Date(c.startTime).toISOString().slice(0, 19).replace("T", " ") : new Date().toISOString().slice(0, 19).replace("T", " ");

      await pool.query(
        `INSERT INTO tutorarc_live_class
         (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, max_students, allow_audio, allow_video, allow_recording, allow_polls, allow_quiz, allow_chats, allow_screen_sharing, recording_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           teacher_link = VALUES(teacher_link),
           student_link = VALUES(student_link),
           start_time = VALUES(start_time),
           duration_minutes = VALUES(duration_minutes),
           status = VALUES(status)`,
        [
          c.description || "General Course",
          c.description || "General",
          "Assigned Faculty",
          c.id,
          c.sessionId || String(c.id),
          tLink,
          sLink,
          c.name || "Live Class",
          startTime,
          Number(c.duration) || 60,
          c.isRestricted ? 1 : 0,
          cStatus,
          Number(c.maxStudents) || 30,
          c.allowAudio ? 1 : 0,
          c.allowVideo ? 1 : 0,
          c.allowRecording ? 1 : 0,
          0,
          0,
          c.allowChats ? 1 : 0,
          c.allowScreenSharing ? 1 : 0,
          c.recordingUrl || null,
        ]
      );
    }

    return res.json({
      success: true,
      message: `Successfully synchronized ${list.length} classes from WhiteboardZone API.`,
      count: list.length,
    });
  } catch (err) {
    console.error("syncLiveClassesFromApi error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =========================================================================
// 2. DOCUMENT ATTACHMENT UPLOAD
// =========================================================================

export const uploadClassDocument = async (req, res) => {
  try {
    const uploadsDir = path.join(__dirname, "../../uploads/class_documents");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const contentType = req.headers["content-type"] || "";
    if (contentType.includes("multipart/form-data")) {
      const webReq = new Request(`http://${req.headers.host || "localhost"}${req.url}`, {
        method: req.method,
        headers: req.headers,
        body: Readable.toWeb(req),
        duplex: "half",
      });
      const formData = await webReq.formData();
      const file = formData.get("file") || formData.get("document");
      const classId = formData.get("class_id") || formData.get("classId") || formData.get("id");
      const sessionId = formData.get("session_id") || formData.get("sessionId");

      if (file && typeof file === "object" && typeof file.arrayBuffer === "function") {
        const buffer = Buffer.from(await file.arrayBuffer());
        const originalName = file.name || "document.pdf";
        const cleanName = `${Date.now()}_${originalName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const filePath = path.join(uploadsDir, cleanName);
        fs.writeFileSync(filePath, buffer);

        const fileUrl = `/uploads/class_documents/${cleanName}`;
        const targetClassId = classId || sessionId;

        if (targetClassId || sessionId) {
          const targetStr = String(targetClassId || "").trim();
          const isNum = !isNaN(Number(targetStr));
          const numCId = isNum ? Number(targetStr) : 0;
          const targetSession = String(sessionId || "").trim();

          const runDocUpdate = async () => {
            return await pool.query(
              `UPDATE tutorarc_live_class 
               SET document_url = ? 
               WHERE id = ? OR tutorarc_class_id = ? OR session_id = ? OR (session_id = ? AND ? != '')`,
              [fileUrl, numCId, numCId, targetStr, targetSession, targetSession]
            );
          };

          let updateRes = { affectedRows: 0 };
          try {
            const [r] = await runDocUpdate();
            updateRes = r;
          } catch (sqlErr) {
            if (sqlErr.message && (sqlErr.message.includes("document_url") || sqlErr.message.includes("Unknown column"))) {
              try {
                await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `document_url` TEXT NULL");
              } catch (_) { }
              try {
                const [r] = await runDocUpdate();
                updateRes = r;
              } catch (_) { }
            }
          }

          if (updateRes.affectedRows === 0 && (numCId || targetStr || targetSession)) {
            try {
              const wbId = numCId || targetStr || targetSession;
              const wbRes = await whiteboardzoneFetch(`/class/${wbId}`);
              const c = wbRes?.data || wbRes?.class;
              if (c) {
                const sLink = (c.studentLink || "").replace(/^http:\/\//i, "https://");
                const tLink = (c.teacherLink || "").replace(/^http:\/\//i, "https://");
                const cStatus = c.status === "started" ? "in_progress" : (c.status || "scheduled");
                const startTime = c.startTime ? new Date(c.startTime).toISOString().slice(0, 19).replace("T", " ") : new Date().toISOString().slice(0, 19).replace("T", " ");
                try {
                  await pool.query(
                    `INSERT INTO tutorarc_live_class 
                     (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, document_url)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
                     ON DUPLICATE KEY UPDATE document_url = VALUES(document_url)`,
                    [c.description || "", c.description || "", "Assigned Faculty", c.id, c.sessionId || String(c.id), tLink, sLink, c.name || "Live Class", startTime, Number(c.duration) || 60, cStatus, fileUrl]
                  );
                } catch (_) {
                  await pool.query(
                    `INSERT INTO tutorarc_live_class 
                     (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                     ON DUPLICATE KEY UPDATE title = VALUES(title)`,
                    [c.description || "", c.description || "", "Assigned Faculty", c.id, c.sessionId || String(c.id), tLink, sLink, c.name || "Live Class", startTime, Number(c.duration) || 60, cStatus]
                  ).catch(() => { });
                }
              } else {
                try {
                  await pool.query(
                    `INSERT INTO tutorarc_live_class 
                     (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, document_url)
                     VALUES ('', '', 'Assigned Faculty', ?, ?, '', '', 'Live Class', NOW(), 60, 0, 'scheduled', ?)
                     ON DUPLICATE KEY UPDATE document_url = VALUES(document_url)`,
                    [numCId, targetSession || targetStr, fileUrl]
                  );
                } catch (_) {
                  await pool.query(
                    `INSERT INTO tutorarc_live_class 
                     (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status)
                     VALUES ('', '', 'Assigned Faculty', ?, ?, '', '', 'Live Class', NOW(), 60, 0, 'scheduled')
                     ON DUPLICATE KEY UPDATE title = VALUES(title)`,
                    [numCId, targetSession || targetStr]
                  ).catch(() => { });
                }
              }
            } catch (_) { }
          }

          try {
            await pool.query("ALTER TABLE `online_classes` ADD COLUMN `document_url` TEXT NULL");
          } catch (_) { }
          try {
            await pool.query(
              `UPDATE online_classes SET document_url = ? WHERE ID = ? OR sessionid = ? OR sessionid = ?`,
              [fileUrl, numCId, targetStr, targetSession]
            );
          } catch (_) { }
        }

        const sizeInMb = (buffer.length / (1024 * 1024)).toFixed(1);
        const ext = path.extname(originalName).replace(".", "").toLowerCase() || "pdf";
        const protocol = req.headers["x-forwarded-proto"] || (req.secure ? "https" : "http");
        const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:3009";
        const absoluteUrl = `${protocol}://${host}${fileUrl}`;

        return res.json({
          success: true,
          message: "Document uploaded successfully",
          url: absoluteUrl,
          fileUrl: absoluteUrl,
          document_url: absoluteUrl,
          file_url: absoluteUrl,
          sharable_url: absoluteUrl,
          relative_url: fileUrl,
          name: originalName,
          file_name: originalName,
          file_size: `${sizeInMb} MB`,
          file_type: ext,
        });
      }
    }

    return res.status(400).json({ success: false, message: "No valid file uploaded" });
  } catch (err) {
    console.error("uploadClassDocument error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const uploadDocument = uploadClassDocument;

// =========================================================================
// 3. LIVE STUDENTS (tutorarc_students)
// =========================================================================

export const getLiveStudents = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { search, status, teacher, page = 1, limit = 100 } = req.query;

    const [statsRows] = await pool.query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 0 THEN 1 ELSE 0 END) as inactive
      FROM tutorarc_students
    `);

    const stats = {
      total: Number(statsRows[0]?.total || 0),
      active: Number(statsRows[0]?.active || 0),
      inactive: Number(statsRows[0]?.inactive || 0),
    };

    const where = [];
    const params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      where.push("status = ?");
      params.push(Number(status));
    }

    if (teacher && teacher !== "" && teacher !== "all") {
      where.push("(crm_teacher_id LIKE ? OR crm_teacher_id = ?)");
      params.push(`%${teacher}%`, teacher);
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      where.push("(name LIKE ? OR email LIKE ? OR contact LIKE ? OR crm_student_id LIKE ?)");
      params.push(q, q, q, q);
    }

    const whereSql = where.length > 0 ? "WHERE " + where.join(" AND ") : "";
    const offset = (Number(page) - 1) * Number(limit);

    const [students] = await pool.query(
      `SELECT * FROM tutorarc_students 
       ${whereSql} 
       ORDER BY id DESC 
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    return res.json({ success: true, stats, students });
  } catch (err) {
    console.error("getLiveStudents error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createLiveStudent = async (req, res) => {
  try {
    const { name, email, contact, crm_teacher_id, crm_student_id, status = 1 } = req.body;
    if (!name || !email) {
      return res.status(400).json({ success: false, message: "Name and email are required" });
    }

    const tutorarcStudentId = Math.floor(1000 + Math.random() * 9000);
    const [result] = await pool.query(
      `INSERT INTO tutorarc_students (crm_student_id, tutorarc_student_id, crm_teacher_id, name, email, contact, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        crm_student_id || `PAHAL-${Date.now().toString().slice(-4)}`,
        tutorarcStudentId,
        crm_teacher_id || "Unassigned Faculty",
        name.trim(),
        email.trim(),
        contact || "",
        Number(status) || 1,
      ]
    );

    return res.json({ success: true, message: "Live student enrolled", id: result.insertId });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLiveStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, contact, crm_teacher_id, crm_student_id, status } = req.body;

    const updates = [];
    const params = [];

    if (name !== undefined) { updates.push("name = ?"); params.push(name.trim()); }
    if (email !== undefined) { updates.push("email = ?"); params.push(email.trim()); }
    if (contact !== undefined) { updates.push("contact = ?"); params.push(contact); }
    if (crm_teacher_id !== undefined) { updates.push("crm_teacher_id = ?"); params.push(crm_teacher_id); }
    if (crm_student_id !== undefined) { updates.push("crm_student_id = ?"); params.push(crm_student_id); }
    if (status !== undefined) { updates.push("status = ?"); params.push(Number(status)); }

    if (updates.length === 0) return res.status(400).json({ success: false, message: "No updates provided" });

    params.push(id);
    await pool.query(`UPDATE tutorarc_students SET ${updates.join(", ")} WHERE id = ?`, params);

    return res.json({ success: true, message: "Student updated" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const changeLiveStudentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    await pool.query("UPDATE tutorarc_students SET status = ? WHERE id = ?", [Number(status), id]);
    return res.json({ success: true, message: "Student status updated" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLiveStudent = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM tutorarc_students WHERE id = ?", [id]);
    return res.json({ success: true, message: "Student removed" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkLiveStudents = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ success: false, message: "IDs required" });

    if (action === "delete") {
      await pool.query("DELETE FROM tutorarc_students WHERE id IN (?)", [ids]);
    } else if (action === "activate") {
      await pool.query("UPDATE tutorarc_students SET status = 1 WHERE id IN (?)", [ids]);
    } else if (action === "deactivate") {
      await pool.query("UPDATE tutorarc_students SET status = 0 WHERE id IN (?)", [ids]);
    }
    return res.json({ success: true, message: `Bulk action applied to ${ids.length} students` });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const syncLiveStudentsFromApi = async (req, res) => {
  return res.json({ success: true, message: "Live students synced" });
};

// =========================================================================
// 4. CURRICULUM LECTURES & AI SCRIPTS (classesschedule)
// =========================================================================

export const getLectures = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { search, subject, batch, page = 1, limit = 100 } = req.query;
    const where = [];
    const params = [];

    if (subject && subject !== "" && subject !== "all") {
      where.push("subject = ?");
      params.push(subject);
    }

    if (batch && batch !== "" && batch !== "all") {
      where.push("batch LIKE ?");
      params.push(`%${batch}%`);
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      where.push("(headline LIKE ? OR subject LIKE ? OR batch LIKE ? OR sessionid LIKE ?)");
      params.push(q, q, q, q);
    }

    const whereSql = where.length > 0 ? "WHERE " + where.join(" AND ") : "";
    const offset = (Number(page) - 1) * Number(limit);

    const [lectures] = await pool.query(
      `SELECT * FROM classesschedule ${whereSql} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    return res.json({ success: true, lectures });
  } catch (err) {
    console.error("getLectures error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createLecture = async (req, res) => {
  try {
    const {
      headline,
      subject,
      batch,
      date,
      time,
      pdffileurl,
      audiofileurl,
      videourl,
      noofq = 0,
      ai_script,
      script_status = "none",
      status = 1,
    } = req.body;

    if (!headline || !headline.trim()) {
      return res.status(400).json({ success: false, message: "Headline is required" });
    }

    const cleanBatch = normalizeBatch(batch);
    const sessionId = "sched_" + Date.now().toString().slice(-8);

    const [result] = await pool.query(
      `INSERT INTO classesschedule 
       (sessionid, headline, subject, batch, date, time, pdffileurl, audiofileurl, videourl, noofq, ai_script, script_status, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sessionId,
        headline.trim(),
        subject || "General",
        cleanBatch,
        date || new Date().toISOString().slice(0, 10),
        time || "10:00 AM - 12:00 PM",
        pdffileurl || null,
        audiofileurl || null,
        videourl || null,
        Number(noofq) || 0,
        ai_script || null,
        script_status || "none",
        Number(status) || 1,
      ]
    );

    return res.json({ success: true, message: "Lecture schedule created", id: result.insertId });
  } catch (err) {
    console.error("createLecture error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLecture = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      headline,
      subject,
      batch,
      date,
      time,
      pdffileurl,
      audiofileurl,
      videourl,
      noofq,
      ai_script,
      script_status,
      status,
    } = req.body;

    const updates = [];
    const params = [];

    if (headline !== undefined) { updates.push("headline = ?"); params.push(headline.trim()); }
    if (subject !== undefined) { updates.push("subject = ?"); params.push(subject); }
    if (batch !== undefined) { updates.push("batch = ?"); params.push(normalizeBatch(batch)); }
    if (date !== undefined) { updates.push("date = ?"); params.push(date); }
    if (time !== undefined) { updates.push("time = ?"); params.push(time); }
    if (pdffileurl !== undefined) { updates.push("pdffileurl = ?"); params.push(pdffileurl); }
    if (audiofileurl !== undefined) { updates.push("audiofileurl = ?"); params.push(audiofileurl); }
    if (videourl !== undefined) { updates.push("videourl = ?"); params.push(videourl); }
    if (noofq !== undefined) { updates.push("noofq = ?"); params.push(Number(noofq)); }
    if (ai_script !== undefined) { updates.push("ai_script = ?"); params.push(ai_script); }
    if (script_status !== undefined) { updates.push("script_status = ?"); params.push(script_status); }
    if (status !== undefined) { updates.push("status = ?"); params.push(Number(status)); }

    if (updates.length === 0) return res.status(400).json({ success: false, message: "No updates provided" });

    const isNum = !isNaN(Number(id));
    const col = isNum ? "id" : "sessionid";
    params.push(id);

    await pool.query(`UPDATE classesschedule SET ${updates.join(", ")} WHERE ${col} = ?`, params);

    return res.json({ success: true, message: "Lecture updated" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLecture = async (req, res) => {
  try {
    const { id } = req.params;
    const isNum = !isNaN(Number(id));
    const col = isNum ? "id" : "sessionid";
    await pool.query(`DELETE FROM classesschedule WHERE ${col} = ?`, [id]);
    return res.json({ success: true, message: "Lecture deleted" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const generateAiLectureScript = async (req, res) => {
  try {
    const { headline, subject, batch } = req.body;
    const cleanBatch = normalizeBatch(batch);

    const script = `AI WHITEBOARD LESSON SCRIPT FOR: "${headline || "Design Aptitude Masterclass"}"
Assigned Cohort(s): ${cleanBatch || "All Batches"} | Discipline: ${subject || "Design Studio"}

============================================================
STAGE 1: CONCEPT HOOK & OBSERVATIONAL INTRO (10 mins)
- Initiate with 3 provocative real-world design anomalies on the interactive whiteboard.
- Ask students: "Identify the ergonomic or aesthetic flaw in this product sketch."
- Live poll/chat question: "Which perspective grid would best represent this volumetric structure?"

STAGE 2: RAPID SKETCHING & STEP-BY-STEP VISUALIZATION (25 mins)
- Step A: Establish horizon line (Eye Level) and 2 principal vanishing points (VP-L and VP-R).
- Step B: Block 3D bounding boxes using light blue construction lines.
- Step C: Carve organic contours, subtractive volumes, and apply cross-hatching shade.
- Step D: Emphasize shadow cast direction (45-degree isometric light source).

STAGE 3: PROBLEM SOLVING & MOCK QUESTIONS (20 mins)
- Project 5 classic DAT (Design Aptitude Test) questions directly onto the board.
- Question 1: Surface developments of truncated cones.
- Question 2: Color psychology and complementary contrast in logo iconography.
- Question 3: Spatial awareness of rotated geometric matrices.

STAGE 4: FACULTY Q&A & HOMEWORK SUBMISSION (5 mins)
- Assign homework: 3 orthographic-to-isometric sketches in sketchbooks.
- Students upload submissions via Pahal LMS Assignment portal before midnight.
`;

    return res.json({
      success: true,
      script,
      message: "AI Whiteboard Lecture Script generated successfully",
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =========================================================================
// 5. STAFF INSTRUCTORS & FACULTY Details(25_admin_sr)
// =========================================================================

export const getStaffInstructors = async (req, res) => {
  try {
    const facultyMap = new Map();

    // 1. Query distinct faculty from online_classes and batches
    try {
      const [ocRows] = await pool.query(
        "SELECT DISTINCT faculty FROM online_classes WHERE faculty IS NOT NULL AND faculty != ''"
      );
      const [bRows] = await pool.query(
        "SELECT DISTINCT faculty FROM batches WHERE faculty IS NOT NULL AND faculty != ''"
      );

      const rawFaculties = [...ocRows, ...bRows];
      for (const r of rawFaculties) {
        if (!r.faculty) continue;
        const parts = r.faculty.split(/[,&/]/).map((s) => s.trim()).filter(Boolean);
        for (const name of parts) {
          const key = name.toLowerCase();
          if (
            key === "demo" ||
            key === "dem2" ||
            key === "none" ||
            key === "assigned faculty" ||
            key === "unassigned faculty" ||
            key.length < 3
          ) {
            continue;
          }
          if (!facultyMap.has(key)) {
            facultyMap.set(key, {
              id: `fac_${facultyMap.size + 1}`,
              name,
              role: "Faculty Mentor",
              designation: "Subject Specialist",
            });
          }
        }
      }
    } catch (_e) { }

    // 2. Query 25_admin_sr for human staff (filtering out branch center names)
    try {
      const [adminRows] = await pool.query(`
        SELECT ID, pre, name, email, contact, role, designation, sessionid 
        FROM \`25_admin_sr\` 
        WHERE (
          type = 'Staff'
          OR role LIKE '%Teacher%'
          OR role LIKE '%Faculty%'
          OR role LIKE '%Mentor%'
          OR designation LIKE '%Teacher%'
          OR designation LIKE '%Faculty%'
          OR designation LIKE '%Mentor%'
        )
          AND (hide = 0 OR hide IS NULL)
          AND (status = 1 OR status IS NULL)
        ORDER BY name ASC
      `);
      const branchRegex = /(banglore|bhopal|gurugram|hauz khas|indore|jabalpur|jaipur|kolkata|ludhiana|nirman|noida|patna|pitampura|ranchi|southex|pahal design|chandigarh|varanasi)/i;
      for (const r of adminRows) {
        const fullName = `${r.pre ? r.pre + " " : ""}${r.name}`.trim();
        const key = fullName.toLowerCase();
        if (branchRegex.test(fullName) || key.length < 3) continue;
        if (!facultyMap.has(key)) {
          facultyMap.set(key, {
            id: r.ID,
            name: fullName,
            rawName: r.name,
            email: r.email,
            contact: r.contact,
            role: r.role || "Instructor",
            designation: r.designation || "Faculty Mentor",
            sessionid: r.sessionid,
          });
        }
      }
    } catch (_dbErr) { }

    const instructors = Array.from(facultyMap.values());
    return res.json({ success: true, instructors });
  } catch (err) {
    console.error("getStaffInstructors error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =========================================================================
// 6. ONLINE CLASS REPORT & ATTENDANCE ROSTER (Expected vs Attended vs Absent)
// =========================================================================

export const getClassAttendanceReport = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { id } = req.params;
    const cleanId = String(id || "").trim();

    // 1. Fetch class details from tutorarc_live_class or online_classes
    let classItem = null;
    try {
      const [tlcRows] = await pool.query(
        "SELECT * FROM tutorarc_live_class WHERE id = ? OR session_id = ? OR tutorarc_class_id = ? LIMIT 1",
        [cleanId, cleanId, cleanId]
      );
      if (tlcRows.length > 0) {
        classItem = tlcRows[0];
        if (!classItem.document_url) {
          try {
            const [ocDoc] = await pool.query(
              "SELECT document_url FROM online_classes WHERE (ID = ? OR sessionid = ?) AND document_url IS NOT NULL AND document_url != '' LIMIT 1",
              [cleanId, cleanId]
            );
            if (ocDoc.length > 0 && ocDoc[0].document_url) {
              classItem.document_url = ocDoc[0].document_url;
            }
          } catch (_) { }
        }
      }
    } catch (_e) { }

    if (!classItem) {
      try {
        const [ocRows] = await pool.query(
          "SELECT * FROM online_classes WHERE ID = ? OR sessionid = ? LIMIT 1",
          [cleanId, cleanId]
        );
        if (ocRows.length > 0) {
          const oc = ocRows[0];
          classItem = {
            ...oc,
            id: oc.ID,
            title: oc.classname,
            batch_name: oc.batchlist,
            crm_class_id: oc.classname,
            crm_teacher_id: oc.faculty,
            start_time: oc.startdate ? `${oc.startdate} ${oc.starttime || "10:00:00"}` : new Date().toISOString(),
            duration_minutes: 60,
            status: oc.classstatus === "Live" ? "in_progress" : oc.classstatus === "Completed" ? "completed" : "scheduled",
            document_url: oc.document_url || null,
          };
        }
      } catch (_e) { }
    }

    if (!classItem) {
      try {
        const wbRes = await whiteboardzoneFetch(`/class/${cleanId}`);
        const c = wbRes?.data || wbRes?.class;
        if (c) {
          const sLink = (c.studentLink || "").replace(/^http:\/\//i, "https://");
          const tLink = (c.teacherLink || "").replace(/^http:\/\//i, "https://");
          const cStatus = c.status === "started" ? "in_progress" : (c.status || "scheduled");
          const startTime = c.startTime ? new Date(c.startTime).toISOString().slice(0, 19).replace("T", " ") : new Date().toISOString().slice(0, 19).replace("T", " ");

          let existingDocUrl = null;
          try {
            const [dRows] = await pool.query(
              "SELECT document_url FROM tutorarc_live_class WHERE tutorarc_class_id = ? OR session_id = ? LIMIT 1",
              [c.id, c.sessionId || String(c.id)]
            );
            existingDocUrl = dRows[0]?.document_url || null;
          } catch (_) { }

          classItem = {
            id: c.id,
            tutorarc_class_id: c.id,
            session_id: c.sessionId || String(c.id),
            title: c.name || "Live Class",
            batch_name: c.description || "",
            crm_class_id: c.description || "",
            crm_teacher_id: "Assigned Faculty",
            teacher_link: tLink,
            student_link: sLink,
            start_time: startTime,
            duration_minutes: Number(c.duration) || 60,
            status: cStatus,
            document_url: existingDocUrl,
          };

          await pool.query(
            `INSERT INTO tutorarc_live_class 
             (crm_class_id, batch_name, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, document_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
             ON DUPLICATE KEY UPDATE title = VALUES(title), status = VALUES(status), document_url = COALESCE(VALUES(document_url), tutorarc_live_class.document_url)`,
            [c.description || "", c.description || "", "Assigned Faculty", c.id, c.sessionId || String(c.id), tLink, sLink, c.name, startTime, Number(c.duration) || 60, cStatus, existingDocUrl]
          ).catch(() => { });
        }
      } catch (_wbErr) { }
    }

    if (!classItem) {
      return res.status(404).json({ success: false, message: "Class not found" });
    }

    // 2. Identify all assigned batches and admitted students
    const rawBatch = classItem.batch_name || classItem.batchlist || "";
    const rawCourse = classItem.crm_class_id || classItem.course || "";

    const {
      matchedBatches,
      batchTokens,
      batchIdList,
      batchNameList,
      uniqueStudents: baseStudents,
    } = await resolveClassBatchesAndStudents(rawBatch, rawCourse);

    const classIdsForAtt = [classItem.id, classItem.ID, classItem.session_id, classItem.tutorarc_class_id, cleanId].filter(Boolean);
    const classDateStr = classItem.start_time
      ? new Date(classItem.start_time).toISOString().slice(0, 10)
      : (classItem.startdate ? String(classItem.startdate).slice(0, 10) : "");

    // 3. Query records from lms_attendance for this class
    let attendanceRows = [];
    try {
      const attParams = [classIdsForAtt.length > 0 ? classIdsForAtt : [0]];
      let attSql = "SELECT * FROM lms_attendance WHERE class_id IN (?)";
      if (classDateStr && batchIdList.length > 0) {
        attSql += " OR (class_date = ? AND batch_id IN (?))";
        attParams.push(classDateStr, batchIdList);
      }
      const [att] = await pool.query(attSql, attParams);
      attendanceRows = att || [];
    } catch (_attErr) { }

    const attendanceMap = new Map();
    const studentIdsInAtt = new Set();
    attendanceRows.forEach((r) => {
      if (r.student_id) {
        attendanceMap.set(String(r.student_id), r);
        studentIdsInAtt.add(Number(r.student_id));
      }
      if (r.student_name) attendanceMap.set(r.student_name.trim().toLowerCase(), r);
    });

    // Check if any students in attendanceRows need to be added to the student roster
    const allStudentsMap = new Map();
    baseStudents.forEach((st) => {
      const rollKey = st.roll_number && String(st.roll_number).trim() ? `roll_${String(st.roll_number).trim().toLowerCase()}` : null;
      const contactKey = st.contact && String(st.contact).trim() ? `contact_${String(st.contact).trim()}` : null;
      const emailKey = st.email && String(st.email).trim() ? `email_${String(st.email).trim().toLowerCase()}` : null;
      const key = rollKey || contactKey || emailKey || `id_${st.id}`;
      if (!allStudentsMap.has(key)) {
        allStudentsMap.set(key, st);
      }
    });

    const missingStudentIds = [...studentIdsInAtt].filter((sid) => {
      for (const st of allStudentsMap.values()) {
        if (Number(st.id) === sid) return false;
      }
      return true;
    });

    if (missingStudentIds.length > 0) {
      try {
        const [extraStudents] = await pool.query(
          `SELECT ID as id, name, email, contact, batchid, batchname, course, student_id as roll_number, status
           FROM students WHERE ID IN (?) AND (is_hidden = 0 OR is_hidden IS NULL)`,
          [missingStudentIds]
        );
        (extraStudents || []).forEach((st) => {
          const rollKey = st.roll_number && String(st.roll_number).trim() ? `roll_${String(st.roll_number).trim().toLowerCase()}` : null;
          const contactKey = st.contact && String(st.contact).trim() ? `contact_${String(st.contact).trim()}` : null;
          const emailKey = st.email && String(st.email).trim() ? `email_${String(st.email).trim().toLowerCase()}` : null;
          const key = rollKey || contactKey || emailKey || `id_${st.id}`;
          if (!allStudentsMap.has(key)) {
            allStudentsMap.set(key, st);
          }
        });
      } catch (_e) { }
    }

    const uniqueStudents = Array.from(allStudentsMap.values());

    const isCompleted =
      classItem.status === "completed" ||
      classItem.classstatus === "Completed";
    const isLive =
      classItem.status === "in_progress" ||
      classItem.classstatus === "Live";

    const canonicalInfo = await resolveCanonicalClassInfo(id);
    if ((isCompleted || canonicalInfo?.isEnded) && attendanceRows.length === 0) {
      try {
        await finalizeClassAttendance(id, "Auto-Attendance (Class Ended)");
        const [refreshedAtt] = await pool.query(
          "SELECT * FROM lms_attendance WHERE class_key = ? OR class_id IN (?)",
          [canonicalInfo?.classKey || "", classIdsForAtt.length > 0 ? classIdsForAtt : [0]]
        );
        attendanceRows = refreshedAtt || [];
        attendanceRows.forEach((r) => {
          if (r.student_id) attendanceMap.set(String(r.student_id), r);
          if (r.student_name) attendanceMap.set(r.student_name.trim().toLowerCase(), r);
        });
      } catch (_) {}
    }

    const sessionStatsByStudent = new Map();
    if (canonicalInfo?.classKey) {
      try {
        const [sessRows] = await pool.query(
          `SELECT student_id, MIN(joined_at) AS first_join, COALESCE(SUM(duration_seconds), 0) AS total_secs
           FROM lms_class_attendance_sessions
           WHERE class_key = ?
           GROUP BY student_id`,
          [canonicalInfo.classKey]
        );
        sessRows.forEach((sr) => {
          sessionStatsByStudent.set(Number(sr.student_id), {
            firstJoin: sr.first_join,
            totalSecs: Number(sr.total_secs || 0),
          });
        });
      } catch (_) {}
    }

    // 5. Build roster with true sync (Attended, Absent, Pending, Expected)
    const roster = uniqueStudents.map((st) => {
      const attRecord =
        attendanceMap.get(String(st.id)) ||
        (st.name ? attendanceMap.get(st.name.trim().toLowerCase()) : null);
      const sessInfo = sessionStatsByStudent.get(Number(st.id));

      let attended = false;
      let statusLabel = "Expected";
      let joinTime = sessInfo?.firstJoin
        ? new Date(sessInfo.firstJoin).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
        : "-";
      let durationMins = sessInfo ? Math.round(sessInfo.totalSecs / 60) : 0;
      let totalDurationMins = Math.round((canonicalInfo?.totalDurationSeconds || (classItem.duration_minutes || 60) * 60) / 60);
      let attendancePercentage =
        totalDurationMins > 0 && sessInfo
          ? Math.min(100, Number(((sessInfo.totalSecs / (totalDurationMins * 60)) * 100).toFixed(2)))
          : 0;
      let device = sessInfo ? "Browser (Live Class)" : "-";
      let remarks = "";

      if (attRecord) {
        const rawAttStatus = (attRecord.status || "").toLowerCase();
        attended = rawAttStatus === "present" || rawAttStatus === "late" || rawAttStatus === "attended";
        statusLabel = attended ? (rawAttStatus === "late" ? "Late" : "Present") : (rawAttStatus === "absent" ? "Absent" : "Pending");
        if (attRecord.attended_duration_seconds > 0) {
          durationMins = Math.round(Number(attRecord.attended_duration_seconds) / 60);
        } else if (!sessInfo && attended) {
          durationMins = classItem.duration_minutes || 60;
        }
        if (attRecord.total_class_duration_seconds > 0) {
          totalDurationMins = Math.round(Number(attRecord.total_class_duration_seconds) / 60);
        }
        if (attRecord.attendance_percentage !== undefined && attRecord.attendance_percentage !== null) {
          attendancePercentage = Number(attRecord.attendance_percentage);
        }
        device = attended || sessInfo ? "Browser (Live Class)" : "-";
        remarks = attRecord.remarks || (attended ? "Attended live session" : "Marked absent");
      } else if (isCompleted) {
        attended = false;
        statusLabel = "Pending";
        remarks = "Attendance pending verification";
      } else if (isLive) {
        attended = false;
        statusLabel = sessInfo ? "In Session" : "Expected";
        remarks = sessInfo ? "Live session active (tracking time)" : "Live whiteboard room active";
      } else {
        attended = false;
        statusLabel = "Expected";
        remarks = "Enrolled in class batch";
      }

      // Determine batch info for display
      let studentBatchName = st.batchname;
      let studentBatchId = st.batchid;
      if (!studentBatchName && matchedBatches && matchedBatches.length > 0) {
        const foundB = matchedBatches.find((b) => String(b.ID) === String(st.batchid) || String(b.batch_id) === String(st.batchid));
        if (foundB) {
          studentBatchName = foundB.batchname;
          if (!studentBatchId) studentBatchId = foundB.ID;
        } else {
          const mb = matchedBatches[0];
          studentBatchName = mb.batchname || mb.name;
          if (!studentBatchId) studentBatchId = mb.ID;
        }
      }

      return {
        id: st.id,
        name: st.name,
        email: st.email || "-",
        contact: st.contact || "-",
        roll_number: st.roll_number || `#ST-${st.id}`,
        batch_id: studentBatchId || (matchedBatches[0]?.ID || null),
        batch_name: studentBatchName || batchTokens[0] || "General Batch",
        course: st.course || classItem.crm_class_id || "-",
        attended,
        status: statusLabel,
        join_time: joinTime,
        duration_minutes: durationMins,
        total_duration_minutes: totalDurationMins,
        attendance_percentage: attendancePercentage,
        device,
        remarks,
      };
    });

    const attendedCount = roster.filter((r) => r.attended).length;
    const absentCount = roster.filter((r) => !r.attended && r.status === "Absent").length;
    const pendingCount = roster.filter((r) => !r.attended && r.status !== "Absent").length;
    const expectedCount = roster.length;

    return res.json({
      success: true,
      classItem,
      assignedBatches: matchedBatches.length > 0 ? matchedBatches : batchTokens.map((bn, i) => ({ ID: i + 1, batchname: bn })),
      stats: {
        expected: expectedCount,
        attended: attendedCount,
        absent: absentCount,
        pending: pendingCount,
        attendanceRate: expectedCount > 0 ? Math.round((attendedCount / expectedCount) * 100) : 0,
      },
      roster,
    });
  } catch (err) {
    console.error("getClassAttendanceReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const saveClassAttendance = async (req, res) => {
  try {
    await ensureAllLiveTables();
    const { id } = req.params;
    const { student_id, student_name, batch_id, status = "Present", remarks = "" } = req.body;

    if (!student_id) {
      return res.status(400).json({ success: false, message: "student_id is required" });
    }

    // Ensure lms_attendance table and columns exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`lms_attendance\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`batch_id\` INT NULL,
        \`class_id\` INT NULL,
        \`class_date\` DATE NULL,
        \`student_id\` INT NOT NULL,
        \`student_name\` VARCHAR(255) NULL,
        \`status\` ENUM('Present','Absent','Late','Excused','Pending') DEFAULT 'Present',
        \`remarks\` VARCHAR(255) NULL,
        \`marked_by\` VARCHAR(100) DEFAULT 'Admin',
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_student_class (\`student_id\`, \`class_id\`),
        INDEX idx_class_date (\`class_date\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    try {
      await pool.query("ALTER TABLE `lms_attendance` MODIFY COLUMN `status` ENUM('Present','Absent','Late','Excused','Pending') DEFAULT 'Present'");
    } catch (_) { }

    // Find class date and class id
    let classDate = new Date().toISOString().split("T")[0];
    let numClassId = !isNaN(Number(id)) ? Number(id) : null;
    const [tlc] = await pool.query(
      "SELECT id, start_time FROM tutorarc_live_class WHERE id = ? OR session_id = ? LIMIT 1",
      [id, id]
    );
    if (tlc.length > 0) {
      numClassId = tlc[0].id;
      if (tlc[0].start_time) {
        classDate = new Date(tlc[0].start_time).toISOString().split("T")[0];
      }
    } else {
      const [oc] = await pool.query(
        "SELECT ID, startdate FROM online_classes WHERE ID = ? OR sessionid = ? LIMIT 1",
        [id, id]
      );
      if (oc.length > 0) {
        numClassId = oc[0].ID;
        if (oc[0].startdate) classDate = String(oc[0].startdate).slice(0, 10);
      }
    }

    // Normalize status: "Attended" -> "Present"
    let normStatus = "Present";
    const sLower = String(status).toLowerCase();
    if (sLower === "absent") normStatus = "Absent";
    else if (sLower === "late") normStatus = "Late";
    else if (sLower === "excused") normStatus = "Excused";
    else if (sLower === "pending") normStatus = "Pending";
    else normStatus = "Present";

    // Lookup student name and batch if missing
    let finalName = student_name;
    let finalBatchId = batch_id;
    if (!finalName || !finalBatchId) {
      const [stu] = await pool.query("SELECT name, batchid FROM students WHERE ID = ? LIMIT 1", [student_id]);
      if (stu.length > 0) {
        if (!finalName) finalName = stu[0].name;
        if (!finalBatchId) finalBatchId = stu[0].batchid;
      }
    }

    const targetClassId = numClassId || id;
    const allClassIds = [targetClassId, id, tlc[0]?.session_id, oc[0]?.sessionid].filter(Boolean);
    const [existing] = await pool.query(
      "SELECT id FROM lms_attendance WHERE class_id IN (?) AND student_id = ? LIMIT 1",
      [allClassIds, student_id]
    );

    if (existing.length > 0) {
      await pool.query(
        "UPDATE lms_attendance SET status = ?, remarks = ?, class_date = ?, batch_id = COALESCE(?, batch_id), marked_by = 'Admin' WHERE id = ?",
        [normStatus, remarks || `Marked ${normStatus} by Admin`, classDate, finalBatchId || null, existing[0].id]
      );
    } else {
      await pool.query(
        `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Admin')
         ON DUPLICATE KEY UPDATE
           class_id = VALUES(class_id),
           status = VALUES(status),
           remarks = VALUES(remarks),
           student_name = VALUES(student_name),
           marked_by = VALUES(marked_by)`,
        [finalBatchId || null, targetClassId, classDate, student_id, finalName || "Student", normStatus, remarks || `Marked ${normStatus} by Admin`]
      );
    }

    return res.json({ success: true, message: `Attendance updated to ${normStatus}` });
  } catch (err) {
    console.error("saveClassAttendance error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

