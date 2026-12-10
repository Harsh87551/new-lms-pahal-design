import pool from "../config/db.js";
import {
  recordStudentClassJoin,
  recordStudentClassHeartbeat,
  recordStudentClassLeave,
} from "../../services/autoAttendanceService.js";

/**
 * Helper to normalize string for comparison
 */
const norm = (str) => (str || "").toLowerCase().trim();

/**
 * Format a date string or Date object into human-readable Indian local date
 */
function formatDate(rawDate) {
  if (!rawDate) return "Scheduled";
  try {
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) {
      // In case format is YYYY-MM-DD or DD-MM-YYYY
      return String(rawDate);
    }
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(rawDate);
  }
}

/**
 * Detect meeting platform from URL or meeting id
 */
function detectPlatform(url, zoomId) {
  if (zoomId || (url && url.includes("zoom.us"))) return "Zoom Meeting";
  if (url && url.includes("meet.google.com")) return "Google Meet";
  if (url && url.includes("whiteboardzone.com")) return "TutorArc Whiteboard";
  if (url && (url.includes("youtube.com") || url.includes("youtu.be"))) return "YouTube Live";
  return "Live Classroom";
}

/**
 * Get Live, Upcoming and Previous Classes for Authenticated Student's Course & Batch
 */
export const getStudentClasses = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // 1. Fetch Student's Enrolled Course & Batches from admissions
    const [admissions] = await pool.query(
      `SELECT DISTINCT course, batch_name, admission_no, academic_year 
       FROM admissions 
       WHERE (student_id = ? OR student_id = ? OR student_code = ?)
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [studentDbId, studentCode, studentCode]
    );

    const studentCourses = [
      ...new Set(admissions.map((a) => a.course?.trim()).filter(Boolean)),
    ];
    const studentBatches = [
      ...new Set(admissions.map((a) => a.batch_name?.trim()).filter(Boolean)),
    ];

    // If student has no enrolled courses/batches recorded
    if (studentBatches.length === 0 && studentCourses.length === 0) {
      return res.json({
        success: true,
        enrolled: { courses: [], batches: [] },
        stats: { total: 0, live: 0, upcoming: 0, previous: 0 },
        liveClasses: [],
        upcomingClasses: [],
        previousClasses: [],
        allClasses: [],
      });
    }

    // Matching helper: check if class belongs to student's batch or course
    const matchBatch = (bField) => {
      if (!bField) return false;
      const tokens = bField.split(",").map(norm);
      return studentBatches.some((sb) => tokens.includes(norm(sb)));
    };

    const matchCourse = (cField) => {
      if (!cField) return false;
      const cStr = norm(cField);
      return studentCourses.some(
        (sc) => cStr.includes(norm(sc)) || cField.split(",").map(norm).includes(norm(sc))
      );
    };

    // 2. Query Classes from all three data sources
    const [tutorarcRows] = await pool.query(
      `SELECT * FROM tutorarc_live_class ORDER BY start_time DESC`
    );

    const [onlineRows] = await pool.query(
      `SELECT * FROM online_classes 
       WHERE (status = 1 OR status IS NULL) 
       ORDER BY startdate DESC, ID DESC`
    );

    const [schedRows] = await pool.query(
      `SELECT * FROM classesschedule 
       WHERE (status = 1 OR status IS NULL) 
       ORDER BY date DESC, id DESC`
    );

    const unifiedList = [];
    const seenSessions = new Set();

    // Helper to determine deduplication key (cross-source duplicate, e.g. tutorarc + online table)
    const isDuplicate = (item) => {
      const sessionKey = `${norm(item.title)}_${norm(item.date_raw)}`;
      if (seenSessions.has(sessionKey)) return true;
      if (item.student_link && item.student_link !== "https://demo" && !item.student_link.includes("meet.google.com")) {
        const linkKey = norm(item.student_link);
        if (seenSessions.has(linkKey)) return true;
        seenSessions.add(linkKey);
      }
      seenSessions.add(sessionKey);
      return false;
    };

    // Process TutorArc Live Classes
    for (const c of tutorarcRows) {
      const matches = matchBatch(c.batch_name) || matchCourse(c.crm_class_id);
      if (!matches) continue;

      const dateStr = c.start_time ? new Date(c.start_time).toISOString().split("T")[0] : "";
      const timeStr = c.start_time
        ? new Date(c.start_time).toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          })
        : "Scheduled Time";

      const item = {
        id: `tutorarc-${c.id}`,
        db_id: c.id,
        source: "tutorarc",
        title: c.title || "Live Lecture",
        course: c.crm_class_id || studentCourses[0] || "General",
        batch_name: c.batch_name || studentBatches[0] || "Regular Batch",
        date: formatDate(c.start_time),
        time: timeStr,
        date_raw: dateStr,
        duration: c.duration_minutes ? `${c.duration_minutes} mins` : "60 mins",
        student_link: c.student_link || null,
        recording_url: c.recording_url || null,
        document_url: c.document_url || null,
        platform: detectPlatform(c.student_link),
        db_status: c.status,
      };

      if (!isDuplicate(item)) {
        unifiedList.push(item);
      }
    }

    // Process Online Classes
    for (const c of onlineRows) {
      const matches = matchBatch(c.batchlist) || matchCourse(c.classname);
      if (!matches) continue;

      let dateRaw = c.startdate || "";
      if (dateRaw && dateRaw.includes("/")) {
        // e.g. 04/08/2026 -> 2026-08-04
        const parts = dateRaw.split("/");
        if (parts.length === 3) {
          dateRaw = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
      }

      const timeFormatted =
        c.starttime && c.endtime
          ? `${c.starttime} - ${c.endtime}`
          : c.starttime || "Scheduled Time";

      const item = {
        id: `online-${c.ID}`,
        db_id: c.ID,
        source: "online",
        title: c.classname || "Online Class",
        course: studentCourses[0] || "General Program",
        batch_name: c.batchlist || studentBatches[0] || "Regular Batch",
        date: formatDate(dateRaw),
        time: timeFormatted,
        date_raw: dateRaw,
        duration: "60-90 mins",
        student_link: c.classlink || null,
        recording_url: c.youtube_url || null,
        document_url: c.document_url || null,
        zoom_id: c.zoom_meetingid || null,
        zoom_pass: c.zoom_password || null,
        platform: detectPlatform(c.classlink, c.zoom_meetingid),
        db_status: c.classstatus || "Upcoming",
      };

      if (!isDuplicate(item)) {
        unifiedList.push(item);
      }
    }

    // Process Classes Schedule
    for (const c of schedRows) {
      const matches =
        matchBatch(c.batch) || matchCourse(c.headline) || matchCourse(c.subject);
      if (!matches) continue;

      const dateStr = c.date ? new Date(c.date).toISOString().split("T")[0] : "";
      const item = {
        id: `sched-${c.id}`,
        db_id: c.id,
        source: "sched",
        title: c.headline || c.subject || "Scheduled Class",
        course: c.subject || studentCourses[0] || "Design Program",
        batch_name: c.batch || studentBatches[0] || "Regular Batch",
        date: formatDate(c.date),
        time: c.time || "Scheduled Time",
        date_raw: dateStr,
        duration: "90 mins",
        student_link: null,
        recording_url: c.videourl || null,
        document_url: c.pdffileurl || null,
        platform: "Study Schedule",
        db_status: "Completed",
      };

      if (!isDuplicate(item)) {
        unifiedList.push(item);
      }
    }

    // Categorize into: liveClasses, upcomingClasses, and previousClasses
    const liveClasses = [];
    const upcomingClasses = [];
    const previousClasses = [];

    unifiedList.forEach((cls) => {
      const statNorm = norm(cls.db_status);
      const hasRecording = Boolean(cls.recording_url);

      if (statNorm === "in_progress" || statNorm === "live") {
        cls.category = "live";
        liveClasses.push(cls);
      } else if (
        statNorm === "completed" ||
        statNorm === "ended" ||
        hasRecording
      ) {
        cls.category = "completed";
        previousClasses.push(cls);
      } else {
        // Scheduled / Upcoming
        cls.category = "upcoming";
        upcomingClasses.push(cls);
      }
    });

    return res.json({
      success: true,
      enrolled: {
        courses: studentCourses,
        batches: studentBatches,
      },
      stats: {
        total: unifiedList.length,
        live: liveClasses.length,
        upcoming: upcomingClasses.length,
        previous: previousClasses.length,
      },
      liveClasses,
      upcomingClasses,
      previousClasses,
      allClasses: unifiedList,
    });
  } catch (err) {
    console.error("Classes Controller Error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/student/classes/:id/join
 * Records a backend-timestamped join session for the authenticated student.
 */
export const joinStudentClass = async (req, res) => {
  try {
    const result = await recordStudentClassJoin(req.params.id, req.student);
    if (!result.found) {
      return res.status(404).json({ success: false, message: "Online class not found." });
    }
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error("joinStudentClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/student/classes/:id/heartbeat
 * Updates backend session heartbeat using server timestamps (never trusts client duration).
 */
export const heartbeatStudentClass = async (req, res) => {
  try {
    const result = await recordStudentClassHeartbeat(req.params.id, req.student);
    if (!result.found) {
      return res.status(404).json({ success: false, message: "Online class not found." });
    }
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error("heartbeatStudentClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/student/classes/:id/leave
 * Closes the student's active session on leave/disconnect using server timestamps.
 */
export const leaveStudentClass = async (req, res) => {
  try {
    const result = await recordStudentClassLeave(req.params.id, req.student);
    if (!result.found) {
      return res.status(404).json({ success: false, message: "Online class not found." });
    }
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error("leaveStudentClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
