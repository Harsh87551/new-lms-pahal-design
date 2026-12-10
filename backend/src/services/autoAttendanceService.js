import pool from "../config/db.js";

export const ATTENDANCE_THRESHOLD_PERCENT = 60;

let autoAttendanceSchemaReady = false;

export const ensureAutoAttendanceTables = async () => {
  if (autoAttendanceSchemaReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS \`lms_class_attendance_sessions\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`class_key\` VARCHAR(120) NOT NULL,
      \`class_source\` VARCHAR(40) NOT NULL,
      \`class_db_id\` INT NOT NULL,
      \`student_id\` INT NOT NULL,
      \`student_name\` VARCHAR(255) NULL,
      \`joined_at\` DATETIME NOT NULL,
      \`last_heartbeat_at\` DATETIME NOT NULL,
      \`left_at\` DATETIME NULL,
      \`duration_seconds\` INT NOT NULL DEFAULT 0,
      \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_class_student (\`class_key\`, \`student_id\`),
      INDEX idx_class_active (\`class_key\`, \`is_active\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS \`lms_attendance\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`batch_id\` INT NULL DEFAULT 0,
      \`class_id\` INT NULL,
      \`class_key\` VARCHAR(120) NULL,
      \`class_date\` DATE NULL,
      \`student_id\` INT NOT NULL,
      \`student_name\` VARCHAR(255) NULL,
      \`status\` ENUM('Present','Absent','Late','Excused','Pending') DEFAULT 'Present',
      \`total_class_duration_seconds\` INT NOT NULL DEFAULT 0,
      \`attended_duration_seconds\` INT NOT NULL DEFAULT 0,
      \`attendance_percentage\` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      \`auto_marked\` TINYINT(1) NOT NULL DEFAULT 0,
      \`remarks\` VARCHAR(255) NULL,
      \`marked_by\` VARCHAR(100) DEFAULT 'Auto-Attendance',
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_student_class (\`student_id\`, \`class_id\`),
      INDEX idx_class_date (\`class_date\`),
      UNIQUE KEY unique_class_student (\`class_key\`, \`student_id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  const safeAlter = async (sql) => {
    try {
      await pool.query(sql);
    } catch (_) {}
  };

  await safeAlter("ALTER TABLE `lms_attendance` MODIFY COLUMN `batch_id` INT NULL DEFAULT 0");
  await safeAlter("ALTER TABLE `lms_attendance` ADD COLUMN `class_id` INT NULL");
  await safeAlter("ALTER TABLE `lms_attendance` ADD COLUMN `class_key` VARCHAR(120) NULL");
  await safeAlter("ALTER TABLE `lms_attendance` ADD COLUMN `total_class_duration_seconds` INT NOT NULL DEFAULT 0");
  await safeAlter("ALTER TABLE `lms_attendance` ADD COLUMN `attended_duration_seconds` INT NOT NULL DEFAULT 0");
  await safeAlter("ALTER TABLE `lms_attendance` ADD COLUMN `attendance_percentage` DECIMAL(5,2) NOT NULL DEFAULT 0.00");
  await safeAlter("ALTER TABLE `lms_attendance` ADD COLUMN `auto_marked` TINYINT(1) NOT NULL DEFAULT 0");
  await safeAlter("ALTER TABLE `lms_attendance` ADD COLUMN `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");
  await safeAlter("ALTER TABLE `lms_attendance` MODIFY COLUMN `status` ENUM('Present','Absent','Late','Excused','Pending') DEFAULT 'Present'");
  await safeAlter("ALTER TABLE `lms_attendance` ADD UNIQUE KEY `unique_class_student` (`class_key`, `student_id`)");

  autoAttendanceSchemaReady = true;
};

const parseTimeToDate = (dateStr, timeStr) => {
  if (!dateStr || !timeStr) return null;
  const cleanDate = String(dateStr).trim().slice(0, 10);
  const t = String(timeStr).trim().toUpperCase();
  const m = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/);
  if (!m) return null;
  let hours = Number(m[1]);
  const mins = Number(m[2]);
  const secs = Number(m[3] || 0);
  const ampm = m[4];
  if (ampm === "PM" && hours < 12) hours += 12;
  if (ampm === "AM" && hours === 12) hours = 0;
  const d = new Date(`${cleanDate}T${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const resolveCanonicalClassInfo = async (rawClassId) => {
  await ensureAutoAttendanceTables();
  const rawStr = String(rawClassId || "").trim();
  if (!rawStr) return null;

  let sourceHint = null;
  let cleanId = rawStr;
  if (rawStr.startsWith("online-")) {
    sourceHint = "online_classes";
    cleanId = rawStr.slice(7);
  } else if (rawStr.startsWith("tutorarc-")) {
    sourceHint = "tutorarc_live_class";
    cleanId = rawStr.slice(9);
  } else if (rawStr.startsWith("sched-")) {
    sourceHint = "classesschedule";
    cleanId = rawStr.slice(6);
  }

  // 1. Check tutorarc_live_class
  if (!sourceHint || sourceHint === "tutorarc_live_class") {
    const [tlcRows] = await pool.query(
      "SELECT * FROM `tutorarc_live_class` WHERE id = ? OR session_id = ? OR tutorarc_class_id = ? LIMIT 1",
      [cleanId, cleanId, cleanId]
    );
    if (tlcRows.length > 0) {
      const row = tlcRows[0];
      const startAt = row.start_time ? new Date(row.start_time) : null;
      const durSecs = Math.max(60, (Number(row.duration_minutes) || 60) * 60);
      const endAt = startAt && !Number.isNaN(startAt.getTime()) ? new Date(startAt.getTime() + durSecs * 1000) : null;
      const isCompleted = String(row.status || "").toLowerCase() === "completed";
      const isEnded = isCompleted || Boolean(endAt && Date.now() >= endAt.getTime());
      return {
        classKey: `tutorarc_${row.id}`,
        classSource: "tutorarc_live_class",
        classDbId: Number(row.id),
        title: row.title || "Live Class",
        batchList: row.batch_name || "",
        courseName: row.crm_class_id || "",
        classDate: startAt && !Number.isNaN(startAt.getTime()) ? startAt.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
        classStartAt: startAt,
        classEndAt: endAt,
        totalDurationSeconds: durSecs,
        isEnded,
      };
    }
  }

  // 2. Check online_classes
  if (!sourceHint || sourceHint === "online_classes") {
    const [ocRows] = await pool.query(
      "SELECT * FROM `online_classes` WHERE ID = ? OR sessionid = ? LIMIT 1",
      [cleanId, cleanId]
    );
    if (ocRows.length > 0) {
      const row = ocRows[0];
      const dateStr = row.startdate ? String(row.startdate).slice(0, 10) : new Date().toISOString().slice(0, 10);
      const startAt = parseTimeToDate(dateStr, row.starttime);
      let endAt = parseTimeToDate(dateStr, row.endtime);
      if (startAt && endAt && endAt.getTime() <= startAt.getTime()) {
        endAt = new Date(endAt.getTime() + 24 * 60 * 60 * 1000);
      }
      let durSecs = 3600;
      if (startAt && endAt) {
        durSecs = Math.max(60, Math.round((endAt.getTime() - startAt.getTime()) / 1000));
      }
      const isCompleted = String(row.classstatus || "").toLowerCase() === "completed";
      const isEnded = isCompleted || Boolean(endAt && Date.now() >= endAt.getTime());
      return {
        classKey: `online_${row.ID}`,
        classSource: "online_classes",
        classDbId: Number(row.ID),
        title: row.classname || "Online Class",
        batchList: row.batchlist || "",
        courseName: "",
        classDate: dateStr,
        classStartAt: startAt,
        classEndAt: endAt,
        totalDurationSeconds: durSecs,
        isEnded,
      };
    }
  }

  // 3. Check classesschedule
  if (!sourceHint || sourceHint === "classesschedule") {
    const [schedRows] = await pool.query(
      "SELECT * FROM `classesschedule` WHERE id = ? LIMIT 1",
      [cleanId]
    );
    if (schedRows.length > 0) {
      const row = schedRows[0];
      const dateStr = row.date ? String(row.date).slice(0, 10) : new Date().toISOString().slice(0, 10);
      const startAt = parseTimeToDate(dateStr, row.time);
      const durSecs = 3600;
      const endAt = startAt ? new Date(startAt.getTime() + durSecs * 1000) : null;
      const isEnded = Boolean(endAt && Date.now() >= endAt.getTime());
      return {
        classKey: `sched_${row.id}`,
        classSource: "classesschedule",
        classDbId: Number(row.id),
        title: row.topic || row.subject || "Scheduled Class",
        batchList: row.batch || "",
        courseName: row.course || "",
        classDate: dateStr,
        classStartAt: startAt,
        classEndAt: endAt,
        totalDurationSeconds: durSecs,
        isEnded,
      };
    }
  }

  return null;
};

const formatDateTimeSql = (d) => {
  const dt = d instanceof Date ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
};

export const recordStudentClassJoin = async (rawClassId, student) => {
  const info = await resolveCanonicalClassInfo(rawClassId);
  if (!info) return { found: false };

  // Close any prior active session for this student on this class using its last_heartbeat_at
  const [openRows] = await pool.query(
    `SELECT id, joined_at, last_heartbeat_at FROM \`lms_class_attendance_sessions\`
     WHERE class_key = ? AND student_id = ? AND is_active = 1`,
    [info.classKey, student.ID]
  );
  for (const s of openRows) {
    const endTime = s.last_heartbeat_at || s.joined_at;
    await pool.query(
      `UPDATE \`lms_class_attendance_sessions\`
       SET left_at = ?, is_active = 0,
           duration_seconds = GREATEST(0, TIMESTAMPDIFF(SECOND, joined_at, ?))
       WHERE id = ?`,
      [endTime, endTime, s.id]
    );
  }

  const [ins] = await pool.query(
    `INSERT INTO \`lms_class_attendance_sessions\`
     (class_key, class_source, class_db_id, student_id, student_name, joined_at, last_heartbeat_at, duration_seconds, is_active)
     VALUES (?, ?, ?, ?, ?, NOW(), NOW(), 0, 1)`,
    [info.classKey, info.classSource, info.classDbId, student.ID, student.name || ""]
  );

  return {
    found: true,
    sessionId: ins.insertId,
    classKey: info.classKey,
    totalDurationSeconds: info.totalDurationSeconds,
  };
};

export const recordStudentClassHeartbeat = async (rawClassId, student) => {
  const info = await resolveCanonicalClassInfo(rawClassId);
  if (!info) return { found: false };

  const capEnd =
    info.classEndAt && Date.now() > info.classEndAt.getTime()
      ? formatDateTimeSql(info.classEndAt)
      : null;

  const [openRows] = await pool.query(
    `SELECT id, joined_at FROM \`lms_class_attendance_sessions\`
     WHERE class_key = ? AND student_id = ? AND is_active = 1
     ORDER BY id DESC LIMIT 1`,
    [info.classKey, student.ID]
  );

  if (openRows.length === 0) {
    if (info.isEnded) {
      return { found: true, ended: true, attendedSeconds: 0, totalDurationSeconds: info.totalDurationSeconds };
    }
    return await recordStudentClassJoin(rawClassId, student);
  }

  const sessId = openRows[0].id;
  if (capEnd) {
    // Class has ended; cap session at classEndAt and close it
    await pool.query(
      `UPDATE \`lms_class_attendance_sessions\`
       SET last_heartbeat_at = LEAST(NOW(), ?),
           left_at = LEAST(NOW(), ?),
           is_active = 0,
           duration_seconds = LEAST(?, GREATEST(0, TIMESTAMPDIFF(SECOND, joined_at, LEAST(NOW(), ?))))
       WHERE id = ?`,
      [capEnd, capEnd, info.totalDurationSeconds, capEnd, sessId]
    );
  } else {
    await pool.query(
      `UPDATE \`lms_class_attendance_sessions\`
       SET last_heartbeat_at = NOW(),
           duration_seconds = LEAST(?, GREATEST(0, TIMESTAMPDIFF(SECOND, joined_at, NOW())))
       WHERE id = ?`,
      [info.totalDurationSeconds, sessId]
    );
  }

  const [[sumRow]] = await pool.query(
    `SELECT COALESCE(SUM(duration_seconds), 0) AS total_secs
     FROM \`lms_class_attendance_sessions\`
     WHERE class_key = ? AND student_id = ?`,
    [info.classKey, student.ID]
  );

  const attendedSeconds = Math.min(info.totalDurationSeconds, Number(sumRow?.total_secs || 0));
  const percentage =
    info.totalDurationSeconds > 0
      ? Math.min(100, Number(((attendedSeconds / info.totalDurationSeconds) * 100).toFixed(2)))
      : 0;

  return {
    found: true,
    ended: info.isEnded,
    attendedSeconds,
    totalDurationSeconds: info.totalDurationSeconds,
    percentage,
  };
};

export const recordStudentClassLeave = async (rawClassId, student) => {
  const info = await resolveCanonicalClassInfo(rawClassId);
  if (!info) return { found: false };

  const capEnd =
    info.classEndAt && Date.now() > info.classEndAt.getTime()
      ? formatDateTimeSql(info.classEndAt)
      : null;

  if (capEnd) {
    await pool.query(
      `UPDATE \`lms_class_attendance_sessions\`
       SET last_heartbeat_at = LEAST(NOW(), ?),
           left_at = LEAST(NOW(), ?),
           is_active = 0,
           duration_seconds = LEAST(?, GREATEST(0, TIMESTAMPDIFF(SECOND, joined_at, LEAST(NOW(), ?))))
       WHERE class_key = ? AND student_id = ? AND is_active = 1`,
      [capEnd, capEnd, info.totalDurationSeconds, capEnd, info.classKey, student.ID]
    );
  } else {
    await pool.query(
      `UPDATE \`lms_class_attendance_sessions\`
       SET last_heartbeat_at = NOW(),
           left_at = NOW(),
           is_active = 0,
           duration_seconds = LEAST(?, GREATEST(0, TIMESTAMPDIFF(SECOND, joined_at, NOW())))
       WHERE class_key = ? AND student_id = ? AND is_active = 1`,
      [info.totalDurationSeconds, info.classKey, student.ID]
    );
  }

  const [[sumRow]] = await pool.query(
    `SELECT COALESCE(SUM(duration_seconds), 0) AS total_secs
     FROM \`lms_class_attendance_sessions\`
     WHERE class_key = ? AND student_id = ?`,
    [info.classKey, student.ID]
  );

  return {
    found: true,
    attendedSeconds: Math.min(info.totalDurationSeconds, Number(sumRow?.total_secs || 0)),
    totalDurationSeconds: info.totalDurationSeconds,
  };
};

/**
 * Automatically closes active sessions and marks Present (>= 60%) or Absent (< 60%)
 * in `lms_attendance` when a class ends, preventing duplicates.
 */
export const finalizeClassAttendance = async (rawClassId, markedBy = "Auto-Attendance (60% Rule)") => {
  const info = await resolveCanonicalClassInfo(rawClassId);
  if (!info) return { success: false, message: "Class not found" };

  const capEnd =
    info.classEndAt && Date.now() > info.classEndAt.getTime()
      ? formatDateTimeSql(info.classEndAt)
      : formatDateTimeSql(new Date());

  // 1. Close any still-active sessions for this class using last_heartbeat_at (capped at class end)
  // If heartbeat was recent (< 45s ago), credit up to capEnd; otherwise credit up to last_heartbeat_at.
  await pool.query(
    `UPDATE \`lms_class_attendance_sessions\`
     SET left_at = CASE
           WHEN TIMESTAMPDIFF(SECOND, last_heartbeat_at, ?) <= 45 THEN ?
           ELSE last_heartbeat_at
         END,
         is_active = 0,
         duration_seconds = LEAST(?, GREATEST(0, TIMESTAMPDIFF(SECOND, joined_at,
           CASE
             WHEN TIMESTAMPDIFF(SECOND, last_heartbeat_at, ?) <= 45 THEN ?
             ELSE last_heartbeat_at
           END
         )))
     WHERE class_key = ? AND is_active = 1`,
    [capEnd, capEnd, info.totalDurationSeconds, capEnd, capEnd, info.classKey]
  );

  // 2. Aggregate total attended seconds per student across all sessions (handles late, early leave, rejoin)
  const [sessionSums] = await pool.query(
    `SELECT student_id, MAX(student_name) AS student_name,
            COALESCE(SUM(duration_seconds), 0) AS total_secs
     FROM \`lms_class_attendance_sessions\`
     WHERE class_key = ?
     GROUP BY student_id`,
    [info.classKey]
  );
  const attendedByStudent = new Map();
  sessionSums.forEach((row) => {
    attendedByStudent.set(Number(row.student_id), {
      name: row.student_name || "",
      secs: Math.min(info.totalDurationSeconds, Number(row.total_secs || 0)),
    });
  });

  // 3. Resolve enrolled students from batches/admissions so absent students are also marked Absent
  const batchTokens = String(info.batchList || "")
    .split(",")
    .map((b) => b.trim())
    .filter(Boolean);

  let matchedBatchIds = [];
  if (batchTokens.length > 0) {
    const [bRows] = await pool.query(
      "SELECT ID, batchname FROM `batches` WHERE (is_hidden = 0 OR is_hidden IS NULL)"
    );
    const normTokens = batchTokens.map((t) => t.toLowerCase());
    matchedBatchIds = bRows
      .filter((b) => normTokens.includes(String(b.batchname || "").trim().toLowerCase()) || normTokens.includes(String(b.ID)))
      .map((b) => Number(b.ID));
  }

  const targetBatchId = matchedBatchIds[0] || 0;
  const studentMap = new Map();

  if (matchedBatchIds.length > 0 || batchTokens.length > 0) {
    const [studRows] = await pool.query(
      `SELECT ID, name, batchid, batchname FROM \`students\`
       WHERE (status = 1 OR status IS NULL) AND (is_hidden = 0 OR is_hidden IS NULL)`
    );
    const normTokens = batchTokens.map((t) => t.toLowerCase());
    studRows.forEach((s) => {
      const sBatchId = Number(s.batchid || 0);
      const sBatchName = String(s.batchname || "").trim().toLowerCase();
      if (matchedBatchIds.includes(sBatchId) || (sBatchName && normTokens.includes(sBatchName))) {
        studentMap.set(Number(s.ID), s.name || "");
      }
    });

    if (matchedBatchIds.length > 0) {
      const [admRows] = await pool.query(
        `SELECT a.student_id, s.name FROM \`admissions\` a
         JOIN \`students\` s ON a.student_id = s.ID
         WHERE a.batch_id IN (?) AND (a.is_hidden = 0 OR a.is_hidden IS NULL)`,
        [matchedBatchIds]
      );
      admRows.forEach((r) => {
        if (!studentMap.has(Number(r.student_id))) {
          studentMap.set(Number(r.student_id), r.name || "");
        }
      });
    }
  }

  // Include anyone who joined via session even if batch mapping was loose
  for (const [sid, val] of attendedByStudent.entries()) {
    if (!studentMap.has(sid)) {
      studentMap.set(sid, val.name);
    }
  }

  const totalSecs = info.totalDurationSeconds;
  const totalMins = Math.round(totalSecs / 60);

  let presentCount = 0;
  let absentCount = 0;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const [sid, sName] of studentMap.entries()) {
      const attendedSecs = attendedByStudent.get(sid)?.secs || 0;
      const pct = totalSecs > 0 ? Math.min(100, Number(((attendedSecs / totalSecs) * 100).toFixed(2))) : 0;
      const status = pct >= ATTENDANCE_THRESHOLD_PERCENT ? "Present" : "Absent";
      if (status === "Present") presentCount++;
      else absentCount++;

      const attendedMins = Math.round(attendedSecs / 60);
      const remarks = `Auto-marked (${pct}% attended: ${attendedMins}/${totalMins} mins)`;

      // Upsert preventing duplicate records for the same student and class
      const [existing] = await conn.query(
        `SELECT id FROM \`lms_attendance\`
         WHERE (class_key = ? AND student_id = ?)
            OR (batch_id = ? AND class_date = ? AND student_id = ?)
         LIMIT 1`,
        [info.classKey, sid, targetBatchId, info.classDate, sid]
      );

      if (existing.length > 0) {
        await conn.query(
          `UPDATE \`lms_attendance\`
           SET class_id = ?, class_key = ?, batch_id = ?, class_date = ?,
               student_name = ?, status = ?,
               total_class_duration_seconds = ?, attended_duration_seconds = ?,
               attendance_percentage = ?, auto_marked = 1,
               remarks = ?, marked_by = ?
           WHERE id = ?`,
          [
            info.classDbId,
            info.classKey,
            targetBatchId,
            info.classDate,
            sName,
            status,
            totalSecs,
            attendedSecs,
            pct,
            remarks,
            markedBy,
            existing[0].id,
          ]
        );
      } else {
        await conn.query(
          `INSERT INTO \`lms_attendance\`
           (batch_id, class_id, class_key, class_date, student_id, student_name, status,
            total_class_duration_seconds, attended_duration_seconds, attendance_percentage,
            auto_marked, remarks, marked_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            targetBatchId,
            info.classDbId,
            info.classKey,
            info.classDate,
            sid,
            sName,
            status,
            totalSecs,
            attendedSecs,
            pct,
            remarks,
            markedBy,
          ]
        );
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return {
    success: true,
    classKey: info.classKey,
    totalDurationSeconds: totalSecs,
    thresholdPercent: ATTENDANCE_THRESHOLD_PERCENT,
    presentCount,
    absentCount,
    totalStudents: studentMap.size,
  };
};
