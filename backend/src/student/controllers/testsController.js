import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { fileURLToPath } from "url";
import pool from "../config/db.js";
import { ensureAttemptsRankColumn, recalculateTestRanks } from "../../controllers/testSeriesController.js";
import {
  validateAnswerFileBuffer,
  consolidateAnswerFilesToPdf,
  normalizeStoredQuestionAnswer,
} from "../../utils/pdfConsolidator.js";
import { fetchVerificationMapForTests, verifySingleTest } from "../../utils/testVerification.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDENT_ANSWERS_DIR = path.join(__dirname, "../../../uploads/student_answers");

let attemptsAnswersColChecked = false;
const ensureAttemptsAnswersColumn = async () => {
  if (attemptsAnswersColChecked) return;
  try {
    await pool.query("ALTER TABLE lms_test_attempts MODIFY COLUMN answers LONGTEXT DEFAULT NULL");
  } catch (_) { }
  try {
    await pool.query("ALTER TABLE lms_test_attempts ADD COLUMN creative_marks_json LONGTEXT DEFAULT NULL");
  } catch (_) { }
  try {
    await pool.query("ALTER TABLE lms_test_attempts ADD COLUMN evaluated_by VARCHAR(255) DEFAULT NULL");
  } catch (_) { }
  try {
    await pool.query("ALTER TABLE lms_test_attempts ADD COLUMN evaluated_at DATETIME DEFAULT NULL");
  } catch (_) { }
  attemptsAnswersColChecked = true;
};

const saveBase64DataUrlToFile = (dataUrl, prefix, originalName = "") => {
  if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return dataUrl;
  }
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return dataUrl;
  try {
    if (!fs.existsSync(STUDENT_ANSWERS_DIR)) {
      fs.mkdirSync(STUDENT_ANSWERS_DIR, { recursive: true });
    }
    const mime = match[1].toLowerCase();
    let ext = "bin";
    if (mime.includes("pdf")) ext = "pdf";
    else if (mime.includes("png")) ext = "png";
    else if (mime.includes("jpeg") || mime.includes("jpg")) ext = "jpg";
    else if (mime.includes("webp")) ext = "webp";
    else if (originalName && originalName.includes(".")) {
      ext = originalName.split(".").pop().replace(/[^a-zA-Z0-9]/g, "") || "bin";
    }
    const fileName = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    fs.writeFileSync(path.join(STUDENT_ANSWERS_DIR, fileName), Buffer.from(match[2], "base64"));
    return `/uploads/student_answers/${fileName}`;
  } catch (err) {
    console.warn("Could not persist student upload file to disk:", err.message);
    return dataUrl;
  }
};

const persistAnswerAttachments = async (rawAnswers, testId, studentDbId) => {
  if (!rawAnswers || typeof rawAnswers !== "object") return rawAnswers;
  const cleaned = {};
  for (const [qId, val] of Object.entries(rawAnswers)) {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const nextVal = { ...val };
      if (typeof nextVal.image === "string" && nextVal.image.startsWith("data:")) {
        nextVal.image = saveBase64DataUrlToFile(
          nextVal.image,
          `t${testId}_s${studentDbId}_q${qId}`,
          nextVal.fileName || ""
        );
      }
      if (!nextVal.fileUrl && Array.isArray(nextVal.files) && nextVal.files.length > 0) {
        const validFiles = nextVal.files.filter((f) => f && f.url);
        if (validFiles.length > 0) {
          const consolidated = await consolidateAnswerFilesToPdf(validFiles, {
            uploadsDir: STUDENT_ANSWERS_DIR,
            urlPrefix: "/uploads/student_answers",
            filePrefix: `t${testId}_s${studentDbId}_q${qId}`,
            displayFileName:
              validFiles.length === 1 && /\.pdf$/i.test(validFiles[0].fileName || "")
                ? validFiles[0].fileName
                : `Answer_Q${qId}.pdf`,
          });
          nextVal.fileUrl = consolidated.url;
          nextVal.fileName = consolidated.fileName;
          nextVal.fileType = consolidated.fileType;
          nextVal.pageCount = consolidated.pageCount;
        }
      }
      if (nextVal.subparts && typeof nextVal.subparts === "object") {
        const nextSubs = {};
        for (const [spKey, spVal] of Object.entries(nextVal.subparts)) {
          if (spVal && typeof spVal === "object") {
            const nextSlot = { ...spVal };
            if (typeof nextSlot.fileData === "string" && nextSlot.fileData.startsWith("data:")) {
              nextSlot.fileData = saveBase64DataUrlToFile(
                nextSlot.fileData,
                `t${testId}_s${studentDbId}_q${qId}_sp${spKey}`,
                nextSlot.fileName || ""
              );
            }
            nextSubs[spKey] = nextSlot;
          } else {
            nextSubs[spKey] = spVal;
          }
        }
        nextVal.subparts = nextSubs;
      }
      cleaned[qId] = nextVal;
    } else {
      cleaned[qId] = val;
    }
  }
  return cleaned;
};

/**
 * Helper: Parse test start/end date + time into a valid Date object (or null)
 */
const parseScheduleDateTime = (dateStr, timeStr) => {
  if (!dateStr || String(dateStr).trim() === "") return null;
  const cleanDate = String(dateStr).trim();
  const cleanTime = timeStr && String(timeStr).trim() !== "" ? String(timeStr).trim() : "";
  const combined = cleanTime ? `${cleanDate} ${cleanTime}` : cleanDate;
  const dt = new Date(combined);
  if (Number.isNaN(dt.getTime())) return null;
  // If only end_date was provided without end_time, treat it as end of that day
  if (!cleanTime && /^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return dt;
  }
  return dt;
};

/**
 * Helper: Compute test availability window status dynamically
 */
const getTestAvailability = (t) => {
  const now = new Date();
  const startDt = parseScheduleDateTime(t.start_date, t.start_time);
  let endDt = parseScheduleDateTime(t.end_date, t.end_time);

  // If end_date is YYYY-MM-DD with no end_time, allow until 23:59:59 of that day
  if (endDt && t.end_date && (!t.end_time || String(t.end_time).trim() === "") && /^\d{4}-\d{2}-\d{2}$/.test(String(t.end_date).trim())) {
    endDt.setHours(23, 59, 59, 999);
  }

  if (startDt && now < startDt) {
    return { status: "UPCOMING", startDt, endDt };
  }
  if (endDt && now > endDt) {
    return { status: "EXPIRED", startDt, endDt };
  }
  return { status: "AVAILABLE", startDt, endDt };
};

/**
 * Helper: Build non-empty options object (supports A through E)
 */
const buildOptionsMap = (q) => {
  const opts = {};
  if (q.option_a !== null && q.option_a !== undefined && String(q.option_a).trim() !== "") opts.A = q.option_a;
  if (q.option_b !== null && q.option_b !== undefined && String(q.option_b).trim() !== "") opts.B = q.option_b;
  if (q.option_c !== null && q.option_c !== undefined && String(q.option_c).trim() !== "") opts.C = q.option_c;
  if (q.option_d !== null && q.option_d !== undefined && String(q.option_d).trim() !== "") opts.D = q.option_d;
  if (q.option_e !== null && q.option_e !== undefined && String(q.option_e).trim() !== "") opts.E = q.option_e;
  return Object.keys(opts).length > 0 ? opts : null;
};

/**
 * Helper: Resolve effective marks & negative marks for a question (falls back to section defaults)
 */
const resolveQuestionMarks = (q) => {
  const hasQMarks = q.marks !== null && q.marks !== undefined && q.marks !== "";
  const hasQNeg = q.negative_marks !== null && q.negative_marks !== undefined && q.negative_marks !== "";

  const marks = hasQMarks ? Number(q.marks) : Number(q.section_marks_per_q ?? 1);
  const negativeMarks = hasQNeg ? Number(q.negative_marks) : Number(q.section_negative_marks_per_q ?? 0);

  return {
    marks: Number.isFinite(marks) ? marks : 1,
    negativeMarks: Number.isFinite(negativeMarks) ? negativeMarks : 0,
  };
};

/**
 * Helper: Resolve which comprehension belongs to a question.
 * Supports:
 * 1. Direct question.comprehension_id = comp.id
 * 2. Explicit range written in comp.title (e.g. "Questions 1 - 5", "Q 1 to 5", "1 - 5", "Questions 6 - 10")
 * 3. Range based on before_question (e.g. before_question = 6 means questions before 6, i.e. 1 to 5)
 */
export const resolveComprehensionForQuestion = (q, idx, comprehensions = []) => {
  if (!comprehensions || comprehensions.length === 0) return null;

  let qNum = idx + 1;
  if (q.question_number !== undefined && q.question_number !== null) {
    const parsed = Math.round(parseFloat(q.question_number));
    if (!isNaN(parsed) && parsed > 0) qNum = parsed;
  }

  // 1. Direct ID match
  if (q.comprehension_id) {
    const directMatch = comprehensions.find((c) => String(c.id) === String(q.comprehension_id));
    if (directMatch) return directMatch;
  }

  // 2. Title-based range parsing (e.g. "Questions 1 - 5", "Questions 6 - 10", "1 to 5", "Q. 1-5")
  for (const comp of comprehensions) {
    const title = String(comp.title || "").trim();
    const rangeMatch = title.match(/(?:questions?|q\.?)?\s*(\d+)\s*(?:-|to)\s*(\d+)/i);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        if (qNum >= start && qNum <= end) {
          return comp;
        }
      }
    }
  }

  // 3. Fallback based on before_question:
  // If before_question is 6, it applies to questions before 6 (i.e. 1..5)
  const sortedByBefore = [...comprehensions]
    .filter((c) => c.before_question !== undefined && c.before_question !== null && !isNaN(parseInt(c.before_question, 10)))
    .sort((a, b) => parseInt(a.before_question, 10) - parseInt(b.before_question, 10));

  let prevThreshold = 1;
  for (const comp of sortedByBefore) {
    const bq = parseInt(comp.before_question, 10);
    if (qNum >= prevThreshold && qNum < bq) {
      return comp;
    }
    prevThreshold = bq;
  }

  return null;
};

/**
 * Helper: Check if a student answer is considered attempted
 */
const hasStudentAnswer = (ans) => {
  if (ans === undefined || ans === null) return false;
  if (typeof ans === "number") return !Number.isNaN(ans);
  if (typeof ans === "string") return ans.trim() !== "";
  if (Array.isArray(ans)) return ans.length > 0;
  if (typeof ans === "object") {
    const hasFiles = Array.isArray(ans.files) && ans.files.some((f) => Boolean(f?.url));
    const hasSubparts =
      ans.subparts &&
      Object.values(ans.subparts).some((sp) => Boolean(sp?.fileData || sp?.note?.trim()));
    return Boolean(ans.text?.trim() || ans.note?.trim() || ans.fileUrl || ans.image || hasFiles || hasSubparts);
  }
  return false;
};

/**
 * Helper: Grade a single question across MCQ, MSQ, INTEGER, and ONE_WORD
 */
const evaluateQuestionAnswer = (q, studentAns, qMarks, qNeg) => {
  const rawType = String(q.type || q.question_type || "MCQ").trim().toUpperCase();
  const attempted = hasStudentAnswer(studentAns);

  if (!attempted) {
    return {
      isCorrect: false,
      isDescriptive: false,
      isUnattempted: true,
      marksEarned: 0,
      evalStatus: "Unattempted",
    };
  }

  // 1. Single Choice (MCQ)
  if (rawType === "MCQ" || rawType === "SINGLE" || rawType === "TRUE_FALSE") {
    const cleanStudent = String(studentAns).trim().toUpperCase();
    const cleanCorrect = String(q.correct_answer || "").trim().toUpperCase();
    const isCorrect = cleanStudent === cleanCorrect;
    return {
      isCorrect,
      isDescriptive: false,
      isUnattempted: false,
      marksEarned: isCorrect ? qMarks : -qNeg,
      evalStatus: isCorrect ? "Correct" : "Incorrect",
    };
  }

  // 2. Multiple-Select (MSQ)
  if (rawType === "MSQ" || rawType === "MULTIPLE") {
    const studentArr = Array.isArray(studentAns)
      ? [...new Set(studentAns.map((x) => String(x).trim().toUpperCase()).filter(Boolean))].sort()
      : [...new Set(String(studentAns).split(/[,;]/).map((x) => x.trim().toUpperCase()).filter(Boolean))].sort();

    const correctArr = [
      ...new Set(
        String(q.correct_answer || "")
          .split(/[,;]/)
          .map((x) => x.trim().toUpperCase())
          .filter(Boolean)
      ),
    ].sort();

    const isCorrect = studentArr.length > 0 && JSON.stringify(studentArr) === JSON.stringify(correctArr);
    return {
      isCorrect,
      isDescriptive: false,
      isUnattempted: false,
      marksEarned: isCorrect ? qMarks : -qNeg,
      evalStatus: isCorrect ? "Correct" : "Incorrect",
    };
  }

  // 3. INTEGER / Numerical (supports exact number or [answer_range_min, answer_range_max])
  if (rawType === "INTEGER" || rawType === "NUMERICAL") {
    const cleanStr = String(studentAns).trim();
    const studentNum = Number(cleanStr);

    if (!cleanStr || Number.isNaN(studentNum)) {
      return {
        isCorrect: false,
        isDescriptive: false,
        isUnattempted: false,
        marksEarned: -qNeg,
        evalStatus: "Incorrect",
      };
    }

    const hasMin = q.answer_range_min !== null && q.answer_range_min !== undefined && q.answer_range_min !== "";
    const hasMax = q.answer_range_max !== null && q.answer_range_max !== undefined && q.answer_range_max !== "";

    let isCorrect = false;
    if (hasMin && hasMax) {
      const minVal = Number(q.answer_range_min);
      const maxVal = Number(q.answer_range_max);
      isCorrect = studentNum >= minVal && studentNum <= maxVal;
    } else {
      const correctNum = Number(String(q.correct_answer || "").trim());
      if (!Number.isNaN(correctNum)) {
        isCorrect = Math.abs(studentNum - correctNum) < 1e-6;
      } else {
        isCorrect = cleanStr.toLowerCase() === String(q.correct_answer || "").trim().toLowerCase();
      }
    }

    return {
      isCorrect,
      isDescriptive: false,
      isUnattempted: false,
      marksEarned: isCorrect ? qMarks : -qNeg,
      evalStatus: isCorrect ? "Correct" : "Incorrect",
    };
  }

  // 4. ONE_WORD (case-insensitive trimmed exact match, supports comma/pipe-separated valid variants)
  if (rawType === "ONE_WORD") {
    const cleanStudent = String(studentAns).trim().toLowerCase();
    const acceptedAnswers = String(q.correct_answer || "")
      .split(/[|,]/)
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);

    const isCorrect = acceptedAnswers.includes(cleanStudent);
    return {
      isCorrect,
      isDescriptive: false,
      isUnattempted: false,
      marksEarned: isCorrect ? qMarks : -qNeg,
      evalStatus: isCorrect ? "Correct" : "Incorrect",
    };
  }

  return {
    isCorrect: false,
    isDescriptive: true,
    isUnattempted: false,
    marksEarned: 0,
    evalStatus: "Pending Evaluation",
  };
};

/**
 * Helper: Ensure batch_id & batch_name columns exist in lms_course_tests
 */
let batchSchemaChecked = false;
export const ensureTestSeriesBatchSchema = async () => {
  if (batchSchemaChecked) return;
  try {
    const [cols] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'batch_id'");
    if (!cols || cols.length === 0) {
      await pool.query(
        "ALTER TABLE lms_course_tests ADD COLUMN batch_id INT(11) NULL DEFAULT NULL AFTER course_name, ADD COLUMN batch_name VARCHAR(255) NULL DEFAULT NULL AFTER batch_id"
      );
    }
    const [paidCols] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'is_paid'");
    if (!paidCols || paidCols.length === 0) {
      await pool.query(
        "ALTER TABLE lms_course_tests ADD COLUMN is_paid TINYINT(1) NOT NULL DEFAULT 0 AFTER allow_reattempt"
      );
    }
    const [priceCols] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'price'");
    if (!priceCols || priceCols.length === 0) {
      await pool.query(
        "ALTER TABLE lms_course_tests ADD COLUMN price DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER is_paid"
      );
    }
    const [manVerCols] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'is_manually_verified'");
    if (!manVerCols || manVerCols.length === 0) {
      await pool.query(
        "ALTER TABLE lms_course_tests ADD COLUMN is_manually_verified TINYINT(1) NOT NULL DEFAULT 0 AFTER price, ADD COLUMN verified_at DATETIME DEFAULT NULL AFTER is_manually_verified, ADD COLUMN verified_by VARCHAR(150) DEFAULT NULL AFTER verified_at"
      );
    }
    batchSchemaChecked = true;
  } catch (err) {
    console.error("[testsController] ensureTestSeriesBatchSchema error:", err.message);
  }
};

/**
 * Helper: Resolve student's enrolled batches and courses from admissions & batches tables
 */
export const getStudentBatchEnrollmentContext = async (studentDbId, studentCode) => {
  // 1. Fetch student's admissions
  const [admissions] = await pool.query(
    `SELECT DISTINCT a.id as admission_id, a.batch_id, a.batch_name, a.course_id, a.course
     FROM admissions a
     WHERE (a.student_id = ? OR a.student_id = ? OR a.student_code = ?)
       AND (a.is_hidden = 0 OR a.is_hidden IS NULL)
       AND (a.status = 1 OR a.status IS NULL)`,
    [studentDbId, studentCode, studentCode]
  );

  const enrolledBatchIds = new Set();
  const enrolledBatchNames = new Set();
  const enrolledCourseIds = new Set();
  const enrolledCourseNames = new Set();
  const batchList = [];

  admissions.forEach((adm) => {
    if (adm.batch_id) enrolledBatchIds.add(String(adm.batch_id).trim());
    if (adm.batch_name && adm.batch_name.trim()) {
      enrolledBatchNames.add(adm.batch_name.trim().toLowerCase());
    }
    if (adm.course_id) enrolledCourseIds.add(String(adm.course_id).trim());
    if (adm.course && adm.course.trim()) {
      enrolledCourseNames.add(adm.course.trim().toLowerCase());
    }
    if (adm.batch_name || adm.batch_id) {
      batchList.push({
        batch_id: adm.batch_id,
        batch_name: adm.batch_name || `Batch #${adm.batch_id}`,
        course_id: adm.course_id,
        course: adm.course,
      });
    }
  });

  // 2. Fetch associated batches from batches table to resolve course/package mappings
  if (enrolledBatchIds.size > 0 || enrolledBatchNames.size > 0) {
    const idArr = Array.from(enrolledBatchIds).map(Number).filter((n) => n > 0);
    const nameArr = Array.from(enrolledBatchNames);

    let whereClauses = [];
    let params = [];

    if (idArr.length > 0) {
      whereClauses.push("b.ID IN (?)");
      params.push(idArr);
    }
    if (nameArr.length > 0) {
      whereClauses.push("LOWER(TRIM(b.batchname)) IN (?)");
      params.push(nameArr);
    }

    if (whereClauses.length > 0) {
      try {
        const [dbBatches] = await pool.query(
          `SELECT b.ID, b.batchname, b.course, b.package 
           FROM batches b 
           WHERE (${whereClauses.join(" OR ")})
             AND (b.is_hidden = 0 OR b.is_hidden IS NULL)`,
          params
        );

        dbBatches.forEach((b) => {
          enrolledBatchIds.add(String(b.ID));
          if (b.batchname && b.batchname.trim()) {
            enrolledBatchNames.add(b.batchname.trim().toLowerCase());
          }
          if (b.course) enrolledCourseIds.add(String(b.course));
          if (b.package && b.package.trim()) {
            enrolledCourseNames.add(b.package.trim().toLowerCase());
          }
        });
      } catch (_e) { }
    }
  }

  return {
    enrolledBatchIds,
    enrolledBatchNames,
    enrolledCourseIds,
    enrolledCourseNames,
    batchList,
    hasEnrolledBatches: enrolledBatchIds.size > 0 || enrolledBatchNames.size > 0,
  };
};

/**
 * Helper: Strict check if a test series is assigned to one of student's enrolled batches
 */
export const isTestAllowedForStudent = (test, batchContext) => {
  if (!batchContext || !batchContext.hasEnrolledBatches) {
    return false;
  }

  const tBatchId = test.batch_id ? String(test.batch_id).trim() : null;
  const tBatchName = test.batch_name ? String(test.batch_name).trim().toLowerCase() : null;
  const tCourseId = test.course_id ? String(test.course_id).trim() : null;
  const tCourseName = test.course_name ? String(test.course_name).trim().toLowerCase() : null;

  // 1. If test has an explicit batch_id, it MUST match one of the student's enrolled batches
  if (tBatchId && tBatchId !== "0" && tBatchId !== "null") {
    return batchContext.enrolledBatchIds.has(tBatchId);
  }

  // 2. If test has an explicit batch_name (and is not a wildcard 'all batches'), it must match
  if (tBatchName && tBatchName !== "all batches" && tBatchName !== "all" && tBatchName !== "") {
    return batchContext.enrolledBatchNames.has(tBatchName);
  }

  // 3. If test is assigned at course level (or 'all batches' of course),
  // verify student's enrolled batch belongs to this course
  if (tCourseId && batchContext.enrolledCourseIds.has(tCourseId)) {
    return true;
  }
  if (tCourseName && batchContext.enrolledCourseNames.has(tCourseName)) {
    return true;
  }

  return false;
};

/**
 * Helper: Fetch published tests strictly belonging to the student's enrolled batch(es)
 */
const fetchCourseTestsFromDb = async (batchContext) => {
  try {
    await ensureTestSeriesBatchSchema();
    const [tests] = await pool.query(
      `SELECT t.id, t.course_id, t.course_name, t.batch_id, t.batch_name, t.test_type, t.test_name,
              t.start_date, t.end_date, t.start_time, t.end_time,
              t.duration_minutes, t.total_marks, t.total_questions,
              t.force_time, t.allow_reattempt, t.is_paid, t.price, t.status, t.created_at, t.updated_at,
              (SELECT COUNT(*) FROM lms_test_questions q WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_question_count,
              (SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0)
               FROM lms_test_questions q
               LEFT JOIN lms_test_sections s ON q.section_id = s.id
               WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_total_marks
       FROM lms_course_tests t
       WHERE t.status = 'Published'
         AND (t.is_hidden = 0 OR t.is_hidden IS NULL)
       ORDER BY t.id DESC`
    );

    if (tests.length === 0) return [];

    // Filter strictly by the student's enrolled batch(es)
    const allowedTests = tests.filter((t) => isTestAllowedForStudent(t, batchContext));
    if (allowedTests.length === 0) return [];

    const testIds = allowedTests.map((t) => t.id);
    const { sectionsByTestId: sectionsByTest, verificationByTestId } = await fetchVerificationMapForTests(pool, testIds);

    // Only expose tests that are both Published and Verified
    const verifiedTests = allowedTests.filter((t) => verificationByTestId[t.id]?.is_verified);
    if (verifiedTests.length === 0) return [];

    return verifiedTests.map((t) => {
      const testSections = sectionsByTest[t.id] || [];
      const sectionNames = testSections.map((s) => s.section_name).filter(Boolean).join(", ");
      const maxNeg = testSections.reduce((max, s) => Math.max(max, Number(s.negative_marks_per_q || 0)), 0);
      const computedMarks = testSections.reduce(
        (sum, s) => sum + Number(s.marks_per_q || 0) * Number(s.total_q || 0),
        0
      );
      const totalMarks =
        Number(t.actual_total_marks || 0) > 0
          ? Number(t.actual_total_marks)
          : Number(t.total_marks) > 0
            ? Number(t.total_marks)
            : computedMarks || 0;
      const totalQuestions =
        Number(t.actual_question_count || 0) > 0 ? Number(t.actual_question_count) : Number(t.total_questions || 0);

      const availability = getTestAvailability(t);

      // Resolve friendly assigned batch name
      const matchingBatch = batchContext.batchList.find(
        (b) =>
          (t.batch_id && String(b.batch_id) === String(t.batch_id)) ||
          (t.batch_name && b.batch_name?.toLowerCase().trim() === t.batch_name?.toLowerCase().trim()) ||
          (t.course_id && String(b.course_id) === String(t.course_id)) ||
          (t.course_name && b.course?.toLowerCase().trim() === t.course_name?.toLowerCase().trim())
      );

      const resolvedBatchName = t.batch_name || matchingBatch?.batch_name || "Enrolled Batch";

      return {
        id: t.id,
        title: t.test_name,
        test_name: t.test_name,
        course_id: t.course_id,
        course_name: t.course_name,
        batch_id: t.batch_id || matchingBatch?.batch_id || null,
        batch_name: resolvedBatchName,
        test_type: Number(t.test_type || 0),
        test_type_label:
          Number(t.test_type) === 2
            ? "Creative, Non-Creative Test"
            : Number(t.test_type) === 1
              ? "Creative Test"
              : "Non-Creative Test",
        start_date: t.start_date,
        end_date: t.end_date,
        start_time: t.start_time,
        end_time: t.end_time,
        duration_minutes: Number(t.duration_minutes || 60),
        total_marks: totalMarks,
        total_questions: totalQuestions,
        passing_marks: totalMarks > 0 ? Math.round(totalMarks * 0.4) : 0,
        negative_marking: maxNeg,
        allow_reattempt: Number(t.allow_reattempt || 0) === 1,
        force_time: t.force_time,
        allow_reattempt: Number(t.allow_reattempt || 0) === 1,
        availability_status: availability.status,
        is_enrolled: true,
        sections: testSections,
        status: t.status,
      };
    });
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      console.warn("[testsController] lms_course_tests table not found in current DB.");
      return [];
    }
    throw err;
  }
};

/**
 * 1. Get Published Tests For Student's Enrolled Batch Only, Student Attempts & Filter Meta
 */
export const getStudentTestsAndResults = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // Resolve student's enrolled batch & course context
    const batchContext = await getStudentBatchEnrollmentContext(studentDbId, studentCode);

    // If student is not enrolled in any batch, strictly return empty test series
    if (!batchContext.hasEnrolledBatches) {
      return res.json({
        success: true,
        tests: [],
        attempts: [],
        results: [],
        meta: {
          courses: [],
          sections: [],
          batches: [],
        },
        enrolledBatches: [],
        message: "No batch enrollment found for your student profile.",
      });
    }

    // 1. Fetch published tests strictly belonging to the student's enrolled batch(es)
    const studentTests = await fetchCourseTestsFromDb(batchContext);
    const allowedTestIds = new Set(studentTests.map((t) => String(t.id)));

    // 2. Fetch ONLY the logged-in student's own test attempts (strict student-level authorization)
    await ensureAttemptsRankColumn();
    const hasStudentCode = Boolean(studentCode && String(studentCode).trim() !== "");
    const ownerWhere = hasStudentCode
      ? "(a.student_id = ? OR a.student_id = ?)"
      : "a.student_id = ?";
    const ownerParams = hasStudentCode ? [studentDbId, String(studentCode).trim()] : [studentDbId];

    let attempts = [];
    try {
      const [rows] = await pool.query(
        `SELECT a.id, a.test_id, a.student_id, a.student_name, a.status, a.score, 
                a.total_marks, a.percentage, a.rank_num AS \`rank\`, a.correct_count, a.incorrect_count, 
                a.unattempted_count, a.time_taken_seconds, a.evaluated_by, a.evaluated_at, a.attempted_at,
                t.test_name as test_title, t.duration_minutes, t.course_name, t.batch_name, t.test_type
         FROM lms_test_attempts a
         LEFT JOIN lms_course_tests t ON a.test_id = t.id
         WHERE ${ownerWhere}
           AND (a.is_hidden = 0 OR a.is_hidden IS NULL)
         ORDER BY a.attempted_at DESC, a.id DESC`,
        ownerParams
      );
      attempts = rows.filter((a) => allowedTestIds.has(String(a.test_id)) || studentTests.length === 0);
    } catch (err) {
      if (err.code === "ER_NO_SUCH_TABLE") {
        const [rows] = await pool.query(
          `SELECT id, test_id, student_id, student_name, status, score, 
                  total_marks, percentage, rank_num AS \`rank\`, correct_count, incorrect_count, 
                  unattempted_count, time_taken_seconds, attempted_at
           FROM lms_test_attempts
           WHERE ${hasStudentCode ? "(student_id = ? OR student_id = ?)" : "student_id = ?"}
             AND (is_hidden = 0 OR is_hidden IS NULL)
           ORDER BY attempted_at DESC, id DESC`,
          ownerParams
        );
        attempts = rows.filter((a) => allowedTestIds.has(String(a.test_id)));
      } else {
        throw err;
      }
    }

    // Recalculate 1224 competition ranks across ALL eligible students per test (never across tests)
    const distinctTestIds = Array.from(new Set(attempts.map((a) => a.test_id).filter(Boolean)));
    const testTotalCandidatesMap = new Map();
    const attemptRankMap = new Map();
    for (const tId of distinctTestIds) {
      const rankedList = await recalculateTestRanks(tId);
      testTotalCandidatesMap.set(String(tId), rankedList.length);
      rankedList.forEach((r) => attemptRankMap.set(r.id, r.rank));
    }

    attempts = attempts.map((a) => {
      const isCreativeOrMixed = Number(a.test_type) === 1 || Number(a.test_type) === 2;
      const isEvaluated = Boolean(a.evaluated_by || a.evaluated_at);
      const isPendingEval = a.status === "Pending Evaluation" || (isCreativeOrMixed && !isEvaluated);
      const scoreVal = a.score === null || a.score === undefined ? NaN : Number(a.score);
      const computedRank =
        !isPendingEval && Number.isFinite(scoreVal) && scoreVal > 0
          ? (attemptRankMap.get(a.id) ?? a.rank ?? null)
          : null;
      return {
        ...a,
        status: isPendingEval ? "Pending Evaluation" : a.status,
        is_pending_evaluation: isPendingEval,
        rank: computedRank,
        total_candidates: testTotalCandidatesMap.get(String(a.test_id)) || 0,
      };
    });

    // 3. Fetch published results
    let results = [];
    try {
      const [resRows] = await pool.query(
        `SELECT r.id, r.test_id, r.student_id, r.student_name, r.roll_no, r.course, r.batch, 
                r.marks_obtained, r.max_marks, r.rank, r.percentile, r.status, r.result_date,
                t.test_name as test_title
         FROM lms_results r
         LEFT JOIN lms_course_tests t ON r.test_id = t.id
         WHERE (r.student_id = ? OR r.student_id = ?) 
           AND (r.is_hidden = 0 OR r.is_hidden IS NULL)
         ORDER BY r.result_date DESC, r.id DESC`,
        [studentDbId, studentCode]
      );
      results = resRows.filter((r) => allowedTestIds.has(String(r.test_id)));
    } catch (_err) {
      results = [];
    }

    // 4. Build Filter Meta dynamically from student's enrolled tests & sections
    const coursesMap = new Map();
    const sectionsSet = new Set();

    studentTests.forEach((t) => {
      if (t.course_id && t.course_name && !coursesMap.has(String(t.course_id))) {
        coursesMap.set(String(t.course_id), { id: t.course_id, name: t.course_name });
      }
      (t.sections || []).forEach((s) => {
        if (s.section_name) sectionsSet.add(s.section_name.trim());
      });
    });

    const completedAttempts = attempts.filter((a) => a.status === "Completed");
    const incompleteAttempts = attempts.filter((a) => a.status !== "Completed");
    const validRanks = completedAttempts.map((a) => Number(a.rank)).filter((r) => Number.isFinite(r) && r > 0);
    const bestRank = validRanks.length > 0 ? Math.min(...validRanks) : null;

    return res.json({
      success: true,
      tests: studentTests,
      attempts,
      results,
      myReportsSummary: {
        totalAttempted: attempts.length,
        completedCount: completedAttempts.length,
        incompleteCount: incompleteAttempts.length,
        bestRank,
      },
      meta: {
        courses: Array.from(coursesMap.values()),
        sections: Array.from(sectionsSet).sort(),
        batches: batchContext.batchList,
      },
      enrolledBatches: batchContext.batchList,
    });
  } catch (err) {
    console.error("Test Series fetch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 2. Get Test Details, Sections, Question-Type Breakdown & Student History
 */
export const getTestDetails = async (req, res) => {
  try {
    await ensureTestSeriesBatchSchema();
    const testId = req.params.id;
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    const batchContext = await getStudentBatchEnrollmentContext(studentDbId, studentCode);

    const [rows] = await pool.query(
      `SELECT t.*,
              (SELECT COUNT(*) FROM lms_test_questions q WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_question_count,
              (SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0)
               FROM lms_test_questions q
               LEFT JOIN lms_test_sections s ON q.section_id = s.id
               WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_total_marks
       FROM lms_course_tests t
       WHERE t.id = ? AND t.status = 'Published' AND (t.is_hidden = 0 OR t.is_hidden IS NULL)
       LIMIT 1`,
      [testId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Test not found or unpublished." });
    }

    const t = rows[0];

    // Strict batch enrollment verification: only students enrolled in this batch/course can view test details
    if (!isTestAllowedForStudent(t, batchContext)) {
      return res.status(403).json({
        success: false,
        message: "Access restricted: You are only allowed to access test series for the batch you are enrolled in.",
      });
    }

    // Strict Question Bank verification: block direct API access to incomplete/unverified tests
    const verification = await verifySingleTest(pool, testId);
    if (!verification.is_verified) {
      return res.status(403).json({
        success: false,
        message: "This test is currently incomplete or unverified and cannot be accessed.",
        verification_status: verification.verification_status,
      });
    }

    const [sections] = await pool.query(
      `SELECT id, test_id, section_order, section_name, section_type, marks_per_q, total_q, negative_marks_per_q
       FROM lms_test_sections
       WHERE test_id = ?
       ORDER BY section_order ASC, id ASC`,
      [testId]
    );

    const [typeCounts] = await pool.query(
      `SELECT question_type, COUNT(*) as count
       FROM lms_test_questions
       WHERE test_id = ? AND (status = 1 OR status = 'Active')
       GROUP BY question_type`,
      [testId]
    );

    let questionRows = [];
    try {
      const [qStructRows] = await pool.query(
        `SELECT q.id, q.question_number, q.question_type, q.question_text,
                COALESCE(q.marks, s.marks_per_q, 1) AS marks,
                COALESCE(q.negative_marks, s.negative_marks_per_q, 0) AS negative_marks,
                q.subparts_count, q.subparts_json,
                s.section_name, s.section_type
         FROM lms_test_questions q
         LEFT JOIN lms_test_sections s ON q.section_id = s.id
         WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')
         ORDER BY COALESCE(s.section_order, 1) ASC, q.question_number ASC, q.id ASC`,
        [testId]
      );
      questionRows = qStructRows || [];
    } catch (_) {
      questionRows = [];
    }

    const markingStructure = questionRows.map((q, idx) => {
      let parsedSubparts = [];
      if (q.subparts_json) {
        try {
          const p = JSON.parse(q.subparts_json);
          if (Array.isArray(p)) parsedSubparts = p;
        } catch (_) { }
      }
      const cleanPreview = String(q.question_text || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 85);
      return {
        id: q.id,
        question_number: q.question_number || idx + 1,
        question_type: q.question_type || "MCQ",
        section_name: q.section_name || "General",
        section_type: q.section_type || "Non-Creative",
        preview: cleanPreview,
        marks: Number(q.marks || 1),
        negative_marks: Number(q.negative_marks || 0),
        subparts_count: Number(q.subparts_count || 1),
        subparts: parsedSubparts,
      };
    });

    const maxNeg = sections.reduce((max, s) => Math.max(max, Number(s.negative_marks_per_q || 0)), 0);
    const computedMarks = sections.reduce(
      (sum, s) => sum + Number(s.marks_per_q || 0) * Number(s.total_q || 0),
      0
    );
    const totalMarks =
      Number(t.actual_total_marks || 0) > 0
        ? Number(t.actual_total_marks)
        : Number(t.total_marks) > 0
          ? Number(t.total_marks)
          : computedMarks || 0;
    const totalQuestions =
      Number(t.actual_question_count || 0) > 0 ? Number(t.actual_question_count) : Number(t.total_questions || 0);

    const availability = getTestAvailability(t);

    const test = {
      ...t,
      title: t.test_name,
      test_type_label:
        Number(t.test_type) === 2
          ? "Creative, Non-Creative Test"
          : Number(t.test_type) === 1
            ? "Creative Test"
            : "Non-Creative Test",
      total_marks: totalMarks,
      total_questions: totalQuestions,
      passing_marks: totalMarks > 0 ? Math.round(totalMarks * 0.4) : 0,
      negative_marking: maxNeg,
      allow_reattempt: Number(t.allow_reattempt || 0) === 1,
      availability_status: availability.status,
      sections,
      question_type_breakdown: typeCounts,
      marking_structure: markingStructure,
    };

    const [attemptRows] = await pool.query(
      `SELECT id, score, total_marks, percentage, correct_count, incorrect_count, 
              unattempted_count, time_taken_seconds, status, evaluated_by, evaluated_at, attempted_at 
       FROM lms_test_attempts 
       WHERE test_id = ? AND (student_id = ? OR student_id = ?)
       ORDER BY attempted_at DESC`,
      [testId, studentDbId, studentCode]
    );
    const isCreativeOrMixedTest = Number(t.test_type) === 1 || Number(t.test_type) === 2;
    const attempts = attemptRows.map((a) => {
      const isPendingEval =
        a.status === "Pending Evaluation" || (isCreativeOrMixedTest && !a.evaluated_by && !a.evaluated_at);
      return {
        ...a,
        status: isPendingEval ? "Pending Evaluation" : a.status,
        is_pending_evaluation: isPendingEval,
      };
    });

    return res.json({
      success: true,
      test,
      attempts,
    });
  } catch (err) {
    console.error("Get test details error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 3. Get Test Questions for Examination Interface (Sanitized without answers)
 */
export const getTestQuestionsForExam = async (req, res) => {
  try {
    await ensureTestSeriesBatchSchema();
    const testId = req.params.id;
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    const batchContext = await getStudentBatchEnrollmentContext(studentDbId, studentCode);

    const [tests] = await pool.query(
      `SELECT id, course_id, course_name, batch_id, batch_name, test_type, test_name, start_date, end_date,
              start_time, end_time, duration_minutes, total_marks, total_questions, force_time, allow_reattempt
       FROM lms_course_tests
       WHERE id = ? AND status = 'Published' AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [testId]
    );

    if (tests.length === 0) {
      return res.status(404).json({ success: false, message: "Test not found or unpublished." });
    }

    const t = tests[0];

    // Strict batch enrollment verification
    if (!isTestAllowedForStudent(t, batchContext)) {
      return res.status(403).json({
        success: false,
        message: "Access restricted: You cannot attempt examination questions for a test series not assigned to your enrolled batch.",
      });
    }

    // Strict Question Bank verification: block exam questions for incomplete/unverified tests
    const verification = await verifySingleTest(pool, testId);
    if (!verification.is_verified) {
      return res.status(403).json({
        success: false,
        message: "This test is currently incomplete or unverified and cannot be started.",
        verification_status: verification.verification_status,
      });
    }
    const availability = getTestAvailability(t);

    if (availability.status === "UPCOMING") {
      return res.status(403).json({
        success: false,
        message: `This test has not started yet. Scheduled start: ${t.start_date || ""} ${t.start_time || ""}`.trim(),
      });
    }

    if (availability.status === "EXPIRED") {
      return res.status(403).json({
        success: false,
        message: "This test window has closed and is no longer accepting attempts.",
      });
    }

    if (Number(t.allow_reattempt || 0) !== 1) {
      const hasStudentCode = Boolean(studentCode && String(studentCode).trim() !== "");
      const ownerWhere = hasStudentCode ? "(student_id = ? OR student_id = ?)" : "student_id = ?";
      const ownerParams = hasStudentCode ? [studentDbId, String(studentCode).trim(), testId] : [studentDbId, testId];
      const [[existingAttempt]] = await pool.query(
        `SELECT id FROM lms_test_attempts WHERE ${ownerWhere} AND test_id = ? LIMIT 1`,
        ownerParams
      );
      if (existingAttempt) {
        return res.status(403).json({
          success: false,
          message: "Re-attempt is not enabled for this test. You can view your submitted details and result.",
        });
      }
    }

    const [sections] = await pool.query(
      `SELECT id, test_id, section_order, section_name, section_type, marks_per_q, total_q, negative_marks_per_q
       FROM lms_test_sections
       WHERE test_id = ?
       ORDER BY section_order ASC, id ASC`,
      [testId]
    );

    const [comprehensions] = await pool.query(
      `SELECT id, test_id, title, passage_text, before_question, status
       FROM lms_question_comprehensions
       WHERE test_id = ? AND (status = 'Active' OR status = 1 OR status IS NULL)
       ORDER BY id ASC`,
      [testId]
    );

    const [questions] = await pool.query(
      `SELECT q.id, q.test_id, q.section_id, q.comprehension_id, q.question_number,
              q.question_type, q.question_text,
              q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
              q.subparts_count, q.subparts_json, q.marks, q.negative_marks,
              s.section_name, s.section_type, s.section_order,
              s.marks_per_q AS section_marks_per_q,
              s.negative_marks_per_q AS section_negative_marks_per_q
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')
       ORDER BY COALESCE(s.section_order, 1) ASC, q.question_number ASC, q.id ASC`,
      [testId]
    );

    const formattedQuestions = questions.map((q, idx) => {
      const { marks, negativeMarks } = resolveQuestionMarks(q);
      const comp = resolveComprehensionForQuestion(q, idx, comprehensions);
      let parsedSubparts = [];
      if (q.subparts_json) {
        try {
          const p = JSON.parse(q.subparts_json);
          if (Array.isArray(p)) parsedSubparts = p;
        } catch (_) { }
      }
      return {
        id: q.id,
        number: idx + 1,
        question_number: q.question_number || idx + 1,
        section_id: q.section_id,
        section_name: q.section_name || "General",
        section_type: q.section_type || (Number(t.test_type) === 1 ? "Creative" : "Non-Creative"),
        section_order: q.section_order || 1,
        comprehension_id: comp?.id || q.comprehension_id || null,
        comprehension_title: comp?.title || null,
        comprehension_passage: comp?.passage_text || null,
        text: q.question_text,
        options: buildOptionsMap(q),
        marks,
        negative_marks: negativeMarks,
        subparts_count: Number(q.subparts_count || 1),
        subparts_json: q.subparts_json || null,
        subparts: parsedSubparts,
        type: q.question_type || "MCQ",
      };
    });

    // Compute effective timer seconds (respecting end window if force_time is active)
    let effectiveDurationSeconds = Number(t.duration_minutes || 60) * 60;
    if (availability.endDt && t.force_time && !["0", "no", "false"].includes(String(t.force_time).toLowerCase())) {
      const secsRemainingInWindow = Math.max(60, Math.floor((availability.endDt.getTime() - Date.now()) / 1000));
      effectiveDurationSeconds = Math.min(effectiveDurationSeconds, secsRemainingInWindow);
    }

    return res.json({
      success: true,
      test: {
        ...t,
        title: t.test_name,
        sections,
        effective_duration_seconds: effectiveDurationSeconds,
      },
      sections,
      questions: formattedQuestions,
    });
  } catch (err) {
    console.error("Get test questions error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 4. Submit Test Attempt, Grade Answers & Return Detailed Performance Report (Transactional)
 */
export const uploadStudentAnswerFile = async (req, res) => {
  try {
    const testId = req.params.id;
    const studentDbId = req.student?.ID || req.student?.id || 0;
    if (!fs.existsSync(STUDENT_ANSWERS_DIR)) {
      fs.mkdirSync(STUDENT_ANSWERS_DIR, { recursive: true });
    }

    const contentType = req.headers["content-type"] || "";
    if (!contentType.includes("multipart/form-data")) {
      return res.status(400).json({ success: false, message: "Multipart form-data is required." });
    }

    const webReq = new Request(`http://${req.headers.host || "localhost"}${req.url}`, {
      method: req.method,
      headers: req.headers,
      body: Readable.toWeb(req),
      duplex: "half",
    });
    const formData = await webReq.formData();
    const file = formData.get("file");
    const qId = String(formData.get("questionId") || "q").replace(/[^a-zA-Z0-9_-]/g, "");
    const spIdx = String(formData.get("subpartIdx") ?? "").replace(/[^a-zA-Z0-9_-]/g, "");

    if (!file || typeof file !== "object" || typeof file.arrayBuffer !== "function") {
      return res.status(400).json({ success: false, message: "No file found in upload request." });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const originalName = file.name || "answer_upload.pdf";
    const validation = validateAnswerFileBuffer(buffer, originalName, file.type || "");
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.error });
    }
    const ext = validation.kind || "bin";
    const spPart = spIdx !== "" ? `_sp${spIdx}` : "";
    const fileName = `t${testId}_s${studentDbId}_q${qId}${spPart}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    fs.writeFileSync(path.join(STUDENT_ANSWERS_DIR, fileName), buffer);

    return res.json({
      success: true,
      url: `/uploads/student_answers/${fileName}`,
      fileName: originalName,
      fileType: file.type || (ext === "pdf" ? "application/pdf" : `image/${ext === "jpg" ? "jpeg" : ext}`),
      kind: validation.kind,
    });
  } catch (err) {
    console.error("uploadStudentAnswerFile error:", err);
    return res.status(500).json({ success: false, message: "Failed to upload file: " + err.message });
  }
};

// Idempotent cache to prevent duplicate PDF generation on refresh or repeated requests
const consolidatedPdfCache = new Map();
const pendingConsolidations = new Map();

export const consolidateStudentAnswerFiles = async (req, res) => {
  try {
    const testId = req.params.id;
    const studentDbId = req.student?.ID || req.student?.id || 0;
    const { questionId, questionNumber, files } = req.body || {};
    if (!questionId || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ success: false, message: "Question ID and at least one uploaded file are required." });
    }

    const cleanFiles = files.filter((f) => f && f.url);
    if (cleanFiles.length === 0) {
      return res.status(400).json({ success: false, message: "No valid uploaded file URLs provided." });
    }

    const signature = `${studentDbId}_${testId}_${questionId}_${cleanFiles.map((f) => f.url).join("|")}`;
    if (consolidatedPdfCache.has(signature)) {
      return res.json({ success: true, ...consolidatedPdfCache.get(signature), cached: true });
    }

    if (pendingConsolidations.has(signature)) {
      const result = await pendingConsolidations.get(signature);
      return res.json({ success: true, ...result, cached: true });
    }

    const qLabel = questionNumber ? `Q${questionNumber}` : `Q${questionId}`;
    const displayFileName =
      cleanFiles.length === 1 && /\.pdf$/i.test(cleanFiles[0].fileName || "")
        ? cleanFiles[0].fileName
        : `Answer_${qLabel}.pdf`;

    const taskPromise = consolidateAnswerFilesToPdf(cleanFiles, {
      uploadsDir: STUDENT_ANSWERS_DIR,
      urlPrefix: "/uploads/student_answers",
      filePrefix: `t${testId}_s${studentDbId}_q${questionId}`,
      displayFileName,
    });
    pendingConsolidations.set(signature, taskPromise);

    try {
      const result = await taskPromise;
      consolidatedPdfCache.set(signature, result);
      return res.json({ success: true, ...result });
    } finally {
      pendingConsolidations.delete(signature);
    }
  } catch (err) {
    console.error("consolidateStudentAnswerFiles error:", err);
    return res.status(400).json({ success: false, message: err.message || "Failed to combine files into PDF." });
  }
};

export const submitTestAttempt = async (req, res) => {
  let conn;
  try {
    await ensureTestSeriesBatchSchema();
    const testId = req.params.id;
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;
    const studentName = req.student.name || "Student";
    const studentPhone = req.student.contact || "";
    const studentEmail = req.student.email || "";
    const { answers: rawAnswers = {}, timeTakenSeconds = 0 } = req.body || {};
    const answers = await persistAnswerAttachments(rawAnswers, testId, studentDbId);

    await ensureAttemptsAnswersColumn();
    const batchContext = await getStudentBatchEnrollmentContext(studentDbId, studentCode);

    // 1. Fetch test metadata
    const [tests] = await pool.query(
      `SELECT id, course_id, course_name, batch_id, batch_name, test_name, test_type, start_date, end_date, start_time, end_time,
              total_marks, duration_minutes, allow_reattempt, status
       FROM lms_course_tests
       WHERE id = ? AND status = 'Published' AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [testId]
    );

    if (tests.length === 0) {
      return res.status(404).json({ success: false, message: "Test not found or unpublished." });
    }

    const testPaper = tests[0];

    // Strict batch enrollment verification
    if (!isTestAllowedForStudent(testPaper, batchContext)) {
      return res.status(403).json({
        success: false,
        message: "Submission rejected: You are not enrolled in the batch assigned to this test series.",
      });
    }

    // Strict Question Bank verification: block submission for incomplete/unverified tests
    const verification = await verifySingleTest(pool, testId);
    if (!verification.is_verified) {
      return res.status(403).json({
        success: false,
        message: "Submission rejected: This test is currently incomplete or unverified.",
        verification_status: verification.verification_status,
      });
    }

    if (Number(testPaper.allow_reattempt || 0) !== 1) {
      const hasStudentCode = Boolean(studentCode && String(studentCode).trim() !== "");
      const ownerWhere = hasStudentCode ? "(student_id = ? OR student_id = ?)" : "student_id = ?";
      const ownerParams = hasStudentCode ? [studentDbId, String(studentCode).trim(), testId] : [studentDbId, testId];
      const [[existingAttempt]] = await pool.query(
        `SELECT id FROM lms_test_attempts WHERE ${ownerWhere} AND test_id = ? LIMIT 1`,
        ownerParams
      );
      if (existingAttempt) {
        return res.status(403).json({
          success: false,
          message: "Re-attempt is not enabled for this test.",
        });
      }
    }

    const [comprehensions] = await pool.query(
      `SELECT id, test_id, title, passage_text, before_question, status
       FROM lms_question_comprehensions
       WHERE test_id = ? AND (status = 'Active' OR status = 1 OR status IS NULL)
       ORDER BY id ASC`,
      [testId]
    );

    // 2. Fetch full questions joined with sections
    const [questions] = await pool.query(
      `SELECT q.id, q.section_id, q.comprehension_id, q.question_number, q.question_type,
              q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
              q.correct_answer, q.answer_range_min, q.answer_range_max,
              q.explanation, q.marks, q.negative_marks,
              s.section_name, s.section_type, s.section_order,
              s.marks_per_q AS section_marks_per_q,
              s.negative_marks_per_q AS section_negative_marks_per_q
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')
       ORDER BY COALESCE(s.section_order, 1) ASC, q.question_number ASC, q.id ASC`,
      [testId]
    );

    let earnedScore = 0;
    let totalPossibleMarks = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let negativePenalty = 0;
    const questionReview = [];
    const sectionMap = new Map();

    questions.forEach((q, idx) => {
      const { marks: qMarks, negativeMarks: qNeg } = resolveQuestionMarks(q);
      totalPossibleMarks += qMarks;

      const studentAns = answers[q.id];
      const evalRes = evaluateQuestionAnswer(q, studentAns, qMarks, qNeg);

      if (evalRes.isUnattempted) {
        unattemptedCount += 1;
      } else if (evalRes.isCorrect) {
        correctCount += 1;
      } else {
        incorrectCount += 1;
        negativePenalty += qNeg;
      }

      earnedScore += evalRes.marksEarned;

      const secKey = q.section_id || 0;
      if (!sectionMap.has(secKey)) {
        sectionMap.set(secKey, {
          section_id: q.section_id,
          section_name: q.section_name || "General",
          section_order: q.section_order || 1,
          total_questions: 0,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          score: 0,
          max_marks: 0,
        });
      }
      const secStat = sectionMap.get(secKey);
      secStat.total_questions += 1;
      secStat.max_marks = Number((secStat.max_marks + qMarks).toFixed(2));
      secStat.score = Number((secStat.score + evalRes.marksEarned).toFixed(2));
      if (evalRes.isUnattempted) secStat.unattempted += 1;
      else if (evalRes.isCorrect) secStat.correct += 1;
      else secStat.incorrect += 1;

      const comp = resolveComprehensionForQuestion(q, idx, comprehensions);

      questionReview.push({
        id: q.id,
        number: idx + 1,
        section_id: q.section_id,
        section_name: q.section_name || "General",
        comprehension_title: comp?.title || null,
        comprehension_passage: comp?.passage_text || null,
        question_text: q.question_text,
        options: buildOptionsMap(q),
        student_answer: studentAns ?? null,
        correct_answer: q.correct_answer,
        answer_range_min: q.answer_range_min,
        answer_range_max: q.answer_range_max,
        explanation: q.explanation || null,
        is_correct: evalRes.isCorrect,
        is_descriptive: evalRes.isDescriptive,
        is_unattempted: evalRes.isUnattempted,
        marks_awarded: evalRes.marksEarned,
        max_marks: qMarks,
        negative_deducted: evalRes.marksEarned < 0 ? Math.abs(evalRes.marksEarned) : 0,
        evaluation_status: evalRes.evalStatus,
        type: q.question_type || "MCQ",
      });
    });

    const finalTotalMarks = totalPossibleMarks > 0 ? Number(totalPossibleMarks.toFixed(2)) : Number(testPaper.total_marks || 100);
    const finalScore = Math.max(0, Number(earnedScore.toFixed(2)));
    const percentage = finalTotalMarks > 0 ? Number(((finalScore / finalTotalMarks) * 100).toFixed(2)) : 0;
    const passingMarks = Math.round(finalTotalMarks * 0.4);
    const passed = finalScore >= passingMarks;
    const attemptedCount = correctCount + incorrectCount;
    const accuracy = attemptedCount > 0 ? Number(((correctCount / attemptedCount) * 100).toFixed(1)) : 0;
    const sectionPerformance = Array.from(sectionMap.values()).sort((a, b) => a.section_order - b.section_order);

    const hasCreativeQuestions =
      Number(testPaper.test_type) === 1 ||
      Number(testPaper.test_type) === 2 ||
      questions.some(
        (q) =>
          String(q.question_type || "").toUpperCase() === "CREATIVE" ||
          String(q.section_type || "").toLowerCase() === "creative"
      );
    const attemptStatus = hasCreativeQuestions ? "Pending Evaluation" : "Completed";

    // 3. Transaction: save attempt + compute real rank + insert result
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // Check if student already has a prior attempt (only first attempt counts for rank)
    const [[priorAttempt]] = await conn.query(
      `SELECT id FROM lms_test_attempts
       WHERE test_id = ? AND (student_id = ? OR student_id = ?) AND (is_hidden = 0 OR is_hidden IS NULL)
       ORDER BY attempted_at ASC, id ASC
       LIMIT 1`,
      [testId, studentDbId, req.student.student_id || String(studentDbId)]
    );
    const isReattempt = Boolean(priorAttempt);

    const [attemptInsert] = await conn.query(
      `INSERT INTO lms_test_attempts 
       (test_id, student_id, student_name, student_phone, student_email, status, 
        score, total_marks, percentage, correct_count, incorrect_count, unattempted_count, 
        time_taken_seconds, answers, attempted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        testId,
        studentDbId,
        studentName,
        studentPhone,
        studentEmail,
        attemptStatus,
        finalScore,
        finalTotalMarks,
        percentage,
        correctCount,
        incorrectCount,
        unattemptedCount,
        timeTakenSeconds,
        JSON.stringify(answers),
      ]
    );

    const attemptId = attemptInsert.insertId;

    // Compute dynamic rank & percentile among first attempts only (re-attempts do not get ranked)
    let dynamicRank = null;
    let dynamicPercentile = null;

    if (!isReattempt && !hasCreativeQuestions) {
      const [[rankStats]] = await conn.query(
        `SELECT 
           COUNT(*) AS total_attempts,
           SUM(CASE WHEN first_score > ? THEN 1 ELSE 0 END) AS higher_scores,
           SUM(CASE WHEN first_score <= ? THEN 1 ELSE 0 END) AS le_scores
         FROM (
           SELECT a.score AS first_score
           FROM lms_test_attempts a
           INNER JOIN (
             SELECT student_id, MIN(id) AS first_id
             FROM lms_test_attempts
             WHERE test_id = ? AND (is_hidden = 0 OR is_hidden IS NULL)
             GROUP BY student_id
           ) fa ON fa.first_id = a.id
           WHERE a.status IS NULL OR a.status != 'Pending Evaluation'
         ) first_attempts`,
        [finalScore, finalScore, testId]
      );

      const totalPeers = Number(rankStats?.total_attempts || 1);
      dynamicRank = finalScore > 0 ? Number(rankStats?.higher_scores || 0) + 1 : null;
      dynamicPercentile = totalPeers > 1
        ? Number((((Number(rankStats?.le_scores || 1)) / totalPeers) * 100).toFixed(2))
        : percentage;
    }

    if (!isReattempt) {
      try {
        await conn.query(
          `INSERT INTO lms_results 
           (test_id, student_id, student_name, roll_no, course, batch, marks_obtained, max_marks, rank, percentile, status, result_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE())`,
          [
            testId,
            studentDbId,
            studentName,
            req.student.student_id || String(studentDbId),
            testPaper.course_name || "Course Test",
            req.student.batch_name || "Regular",
            finalScore,
            finalTotalMarks,
            dynamicRank,
            dynamicPercentile,
            hasCreativeQuestions ? "Pending Evaluation" : (passed ? "Passed" : "Needs Improvement"),
          ]
        );
      } catch (_resErr) {
        // Non-blocking if lms_results insert fails
      }
    }

    try {
      await conn.query("DELETE FROM justexam WHERE test_id = ? AND student_id = ?", [testId, studentDbId]);
    } catch (_) { }

    await conn.commit();

    try {
      await recalculateTestRanks(testId);
    } catch (_) { }

    return res.json({
      success: true,
      message: hasCreativeQuestions
        ? "Test submitted! Creative answers are pending faculty evaluation."
        : "Test submitted and evaluated successfully!",
      report: {
        attemptId,
        test_id: testId,
        test_title: testPaper.test_name,
        course_name: testPaper.course_name,
        student_name: studentName,
        status: attemptStatus,
        is_pending_evaluation: hasCreativeQuestions,
        score: finalScore,
        total_marks: finalTotalMarks,
        percentage,
        passing_marks: passingMarks,
        passed,
        rank: dynamicRank,
        percentile: dynamicPercentile,
        accuracy,
        negative_penalty: Number(negativePenalty.toFixed(2)),
        correct_count: correctCount,
        incorrect_count: incorrectCount,
        unattempted_count: unattemptedCount,
        total_questions: questions.length,
        time_taken_seconds: timeTakenSeconds,
        duration_minutes: testPaper.duration_minutes,
        section_performance: sectionPerformance,
        review: questionReview,
      },
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) { }
    }
    console.error("Submit test attempt error:", err);
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    if (conn) conn.release();
  }
};

/**
 * 5. Get Test Attempt Detailed Report & Official Solutions
 */
export const getTestAttemptReport = async (req, res) => {
  try {
    const attemptId = req.params.attemptId;
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    const hasStudentCode = Boolean(studentCode && String(studentCode).trim() !== "");
    const ownerWhere = hasStudentCode
      ? "a.id = ? AND (a.student_id = ? OR a.student_id = ?) AND (a.is_hidden = 0 OR a.is_hidden IS NULL)"
      : "a.id = ? AND a.student_id = ? AND (a.is_hidden = 0 OR a.is_hidden IS NULL)";
    const ownerParams = hasStudentCode ? [attemptId, studentDbId, String(studentCode).trim()] : [attemptId, studentDbId];

    const [attempts] = await pool.query(
      `SELECT a.*, t.test_name as test_title, t.duration_minutes, t.course_name, t.test_type
       FROM lms_test_attempts a
       LEFT JOIN lms_course_tests t ON a.test_id = t.id
       WHERE ${ownerWhere}
       LIMIT 1`,
      ownerParams
    );

    if (attempts.length === 0) {
      return res.status(404).json({ success: false, message: "Attempt record not found or access denied." });
    }

    const attempt = attempts[0];

    const [comprehensions] = await pool.query(
      `SELECT id, test_id, title, passage_text, before_question, status
       FROM lms_question_comprehensions
       WHERE test_id = ? AND (status = 'Active' OR status = 1 OR status IS NULL)
       ORDER BY id ASC`,
      [attempt.test_id]
    );

    const [questions] = await pool.query(
      `SELECT q.id, q.section_id, q.comprehension_id, q.question_number, q.question_type,
              q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
              q.correct_answer, q.answer_range_min, q.answer_range_max,
              q.explanation, q.marks, q.negative_marks,
              s.section_name, s.section_type, s.section_order,
              s.marks_per_q AS section_marks_per_q,
              s.negative_marks_per_q AS section_negative_marks_per_q
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')
       ORDER BY COALESCE(s.section_order, 1) ASC, q.question_number ASC, q.id ASC`,
      [attempt.test_id]
    );

    const totalMarks = Number(attempt.total_marks || 100);
    const passingMarks = Math.round(totalMarks * 0.4);
    const attemptedCount = Number(attempt.correct_count || 0) + Number(attempt.incorrect_count || 0);
    const accuracy =
      attemptedCount > 0 ? Number(((Number(attempt.correct_count || 0) / attemptedCount) * 100).toFixed(1)) : 0;

    let storedAnswersMap = {};
    if (attempt.answers) {
      try {
        storedAnswersMap = typeof attempt.answers === "string" ? JSON.parse(attempt.answers) : attempt.answers;
      } catch (_) { }
    }

    let creativeMarksMap = {};
    if (attempt.creative_marks_json) {
      try {
        creativeMarksMap =
          typeof attempt.creative_marks_json === "string"
            ? JSON.parse(attempt.creative_marks_json)
            : attempt.creative_marks_json;
      } catch (_) { }
    }

    const isCreativeOrMixed = Number(attempt.test_type) === 1 || Number(attempt.test_type) === 2;
    const isEvaluated = Boolean(attempt.evaluated_by || attempt.evaluated_at);
    const isPendingEvaluation =
      attempt.status === "Pending Evaluation" || (isCreativeOrMixed && !isEvaluated);

    return res.json({
      success: true,
      report: {
        attemptId: attempt.id,
        test_id: attempt.test_id,
        test_title: attempt.test_title || `Test #${attempt.test_id}`,
        course_name: attempt.course_name || "Course Test",
        student_name: attempt.student_name,
        status: isPendingEvaluation ? "Pending Evaluation" : (attempt.status || "Completed"),
        is_pending_evaluation: isPendingEvaluation,
        evaluated_by: attempt.evaluated_by || null,
        evaluated_at: attempt.evaluated_at || null,
        score: Number(attempt.score),
        total_marks: totalMarks,
        percentage: Number(attempt.percentage),
        rank: !isPendingEvaluation && attempt.rank_num && Number(attempt.score) > 0 ? Number(attempt.rank_num) : null,
        passing_marks: passingMarks,
        passed: !isPendingEvaluation && Number(attempt.score) >= passingMarks,
        accuracy,
        correct_count: Number(attempt.correct_count),
        incorrect_count: Number(attempt.incorrect_count),
        unattempted_count: Number(attempt.unattempted_count),
        total_questions: questions.length,
        time_taken_seconds: Number(attempt.time_taken_seconds),
        duration_minutes: attempt.duration_minutes,
        attempted_at: attempt.attempted_at,
        review: questions.map((q, idx) => {
          const { marks, negativeMarks } = resolveQuestionMarks(q);
          const studentAns = storedAnswersMap[q.id] || null;
          const comp = resolveComprehensionForQuestion(q, idx, comprehensions);
          const creativeEval = creativeMarksMap[q.id] || null;
          const evalRes = evaluateQuestionAnswer(q, studentAns, marks, negativeMarks);
          const isCreative =
            evalRes.isDescriptive ||
            String(q.question_type || "").toUpperCase() === "CREATIVE" ||
            String(q.section_type || "").toLowerCase() === "creative";
          const marksAwarded = creativeEval ? Number(creativeEval.marks || 0) : evalRes.marksEarned;
          const evaluationStatus = isCreative
            ? creativeEval
              ? "Evaluated by Faculty"
              : isPendingEvaluation
                ? "Pending Faculty Evaluation"
                : evalRes.evalStatus
            : evalRes.evalStatus;

          return {
            id: q.id,
            number: idx + 1,
            section_name: q.section_name || "General",
            comprehension_title: comp?.title || null,
            comprehension_passage: comp?.passage_text || null,
            question_text: q.question_text,
            options: buildOptionsMap(q),
            student_answer:
              studentAns && typeof studentAns === "object" && !Array.isArray(studentAns)
                ? normalizeStoredQuestionAnswer(studentAns) || studentAns
                : studentAns,
            correct_answer: q.correct_answer,
            answer_range_min: q.answer_range_min,
            answer_range_max: q.answer_range_max,
            explanation: q.explanation || null,
            is_correct: evalRes.isCorrect,
            is_descriptive: isCreative,
            is_unattempted: evalRes.isUnattempted,
            evaluation_status: evaluationStatus,
            marks_awarded: marksAwarded,
            faculty_feedback: creativeEval?.feedback || null,
            checked_file_url: creativeEval?.checked_file_url || null,
            checked_file_name: creativeEval?.checked_file_name || null,
            max_marks: marks,
            type: q.question_type || "MCQ",
          };
        }),
      },
    });
  } catch (err) {
    console.error("Get test attempt report error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Public Test Series Catalog for Test Series Website (no auth required, published non-hidden tests only)
 * GET /api/student/tests/public/catalog
 */
export const getPublicTestSeriesCatalog = async (_req, res) => {
  try {
    await ensureTestSeriesBatchSchema();
    const [rows] = await pool.query(
      `SELECT t.id, t.course_id, t.course_name, t.batch_id, t.batch_name,
              t.test_type, t.test_name, t.duration_minutes, t.total_marks,
              t.total_questions, t.start_date, t.end_date,
              COALESCE(c.coursename, t.course_name, 'General Course') AS resolved_course_name,
              COALESCE(NULLIF(t.batch_name, ''), b.batchname, 'All Batches') AS resolved_batch_name,
              (SELECT COUNT(*) FROM lms_test_questions q WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_question_count,
              (SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0)
               FROM lms_test_questions q
               LEFT JOIN lms_test_sections s ON q.section_id = s.id
               WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_total_marks
       FROM lms_course_tests t
       LEFT JOIN course_new c ON c.ID = t.course_id
       LEFT JOIN batches b ON b.ID = t.batch_id
       WHERE t.status = 'Published'
         AND (t.is_hidden = 0 OR t.is_hidden IS NULL)
         AND (t.is_paid = 0 OR t.is_paid IS NULL)
       ORDER BY t.id DESC`
    );

    const { verificationByTestId } = await fetchVerificationMapForTests(
      pool,
      rows.map((r) => r.id)
    );
    const verifiedRows = rows.filter((t) => verificationByTestId[t.id]?.is_verified);

    const examsMap = new Map();
    const batchesMap = new Map();
    const flatTests = [];

    for (const t of verifiedRows) {
      const courseKey = String(t.course_id || t.resolved_course_name || "general");
      const courseName = String(t.resolved_course_name || "General Course").trim();
      const batchName = String(t.resolved_batch_name || "All Batches").trim();
      const batchKey = String(t.batch_id || batchName || "all-batches");
      const testTypeCode = Number(t.test_type || 0);
      const classKey =
        testTypeCode === 1
          ? "creative"
          : testTypeCode === 2
            ? "mixed"
            : "non-creative";
      const className =
        testTypeCode === 1
          ? "Creative / Drawing"
          : testTypeCode === 2
            ? "Creative + Non-Creative"
            : "Non-Creative / Objective";

      const questionCount =
        Number(t.actual_question_count || 0) > 0
          ? Number(t.actual_question_count)
          : Number(t.total_questions || 0);
      const totalMarks =
        Number(t.actual_total_marks || 0) > 0
          ? Number(t.actual_total_marks)
          : Number(t.total_marks || 100);

      const paper = {
        id: t.id,
        title: t.test_name,
        description: `${courseName}${batchName ? ` • Batch: ${batchName}` : ""}`,
        format: testTypeCode === 1 ? "Sketching" : "MCQ",
        scope: "Full",
        year: String(new Date().getFullYear()),
        durationMinutes: Number(t.duration_minutes || 60),
        totalMarks,
        questionCount,
        course_id: t.course_id,
        course_name: courseName,
        batch_id: t.batch_id,
        batch_name: batchName,
        test_type: testTypeCode,
        testUrl: `/tests?view=details&testId=${t.id}`,
      };
      flatTests.push(paper);

      const globalBatchKey = `${courseKey}::${batchKey}`;
      if (!batchesMap.has(globalBatchKey)) {
        batchesMap.set(globalBatchKey, {
          id: globalBatchKey,
          batch_id: t.batch_id || null,
          name: batchName,
          course_id: t.course_id || null,
          course_name: courseName,
          testCount: 0,
        });
      }
      batchesMap.get(globalBatchKey).testCount += 1;

      if (!examsMap.has(courseKey)) {
        examsMap.set(courseKey, {
          id: courseKey,
          name: courseName,
          subjectsMap: new Map(),
        });
      }

      const examNode = examsMap.get(courseKey);
      if (!examNode.subjectsMap.has(batchKey)) {
        examNode.subjectsMap.set(batchKey, {
          id: `${courseKey}-batch-${batchKey}`,
          batch_id: t.batch_id || null,
          name: batchName,
          classificationsMap: new Map(),
        });
      }
      const batchNode = examNode.subjectsMap.get(batchKey);
      const clsMap = batchNode.classificationsMap;
      if (!clsMap.has(classKey)) {
        clsMap.set(classKey, {
          id: `${courseKey}-${batchKey}-${classKey}`,
          name: className,
          count: 0,
          papers: [],
        });
      }
      const clsNode = clsMap.get(classKey);
      clsNode.papers.push(paper);
      clsNode.count = clsNode.papers.length;
    }

    const exams = Array.from(examsMap.values()).map((ex) => ({
      id: ex.id,
      name: ex.name,
      subjects: Array.from(ex.subjectsMap.values()).map((sub) => ({
        id: sub.id,
        batch_id: sub.batch_id,
        name: sub.name,
        classifications: Array.from(sub.classificationsMap.values()),
      })),
    }));

    return res.json({
      success: true,
      exams,
      batches: Array.from(batchesMap.values()),
      tests: flatTests,
    });
  } catch (err) {
    console.error("Get public test series catalog error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Select Test & Automatically Create Idempotent LMS Course/Batch Admission
 * POST /api/student/tests/:id/select
 */
export const selectTestAndAutoAdmit = async (req, res) => {
  let conn;
  try {
    await ensureTestSeriesBatchSchema();
    const testId = Number(req.params.id);
    if (!Number.isFinite(testId) || testId <= 0) {
      return res.status(400).json({ success: false, message: "Valid test ID is required." });
    }

    const studentDbId = req.student.id;
    const studentCode = req.student.student_id || String(studentDbId);

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Fetch test configuration
    const [testRows] = await conn.query(
      `SELECT id, course_id, course_name, batch_id, batch_name, test_name, duration_minutes, total_marks
       FROM lms_course_tests
       WHERE id = ? AND status = 'Published' AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [testId]
    );

    if (testRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: "Selected test was not found or is not published." });
    }

    const test = testRows[0];

    const verification = await verifySingleTest(conn, testId);
    if (!verification.is_verified) {
      await conn.rollback();
      return res.status(403).json({
        success: false,
        message: "Selected test is currently incomplete or unverified.",
        verification_status: verification.verification_status,
      });
    }

    // 2. Resolve canonical Course from course_new (fallback to course)
    let resolvedCourseId = test.course_id ? Number(test.course_id) : null;
    let resolvedCourseName = String(test.course_name || "").trim();

    if (resolvedCourseId || resolvedCourseName) {
      const [cnRows] = await conn.query(
        `SELECT ID, coursename FROM course_new
         WHERE (ID = ? OR (? != '' AND LOWER(TRIM(coursename)) = LOWER(?)))
           AND (is_hidden = 0 OR is_hidden IS NULL)
         LIMIT 1`,
        [resolvedCourseId || -1, resolvedCourseName, resolvedCourseName]
      );
      if (cnRows.length > 0) {
        resolvedCourseId = cnRows[0].ID;
        resolvedCourseName = cnRows[0].coursename;
      } else {
        const [cRows] = await conn.query(
          `SELECT ID, coursename FROM course
           WHERE (ID = ? OR (? != '' AND LOWER(TRIM(coursename)) = LOWER(?)))
           LIMIT 1`,
          [resolvedCourseId || -1, resolvedCourseName, resolvedCourseName]
        ).catch(() => [[]]);
        if (cRows.length > 0) {
          resolvedCourseId = cRows[0].ID;
          resolvedCourseName = cRows[0].coursename;
        }
      }
    }

    if (!resolvedCourseName) {
      resolvedCourseName = "General Test Series";
    }

    // 3. Resolve canonical Batch from batches
    let resolvedBatchId = test.batch_id ? Number(test.batch_id) : null;
    let resolvedBatchName = String(test.batch_name || "").trim();

    if (resolvedBatchId) {
      const [bRows] = await conn.query(
        "SELECT ID, batchname FROM batches WHERE ID = ? AND (is_hidden = 0 OR is_hidden IS NULL) LIMIT 1",
        [resolvedBatchId]
      );
      if (bRows.length > 0) {
        resolvedBatchId = bRows[0].ID;
        resolvedBatchName = bRows[0].batchname;
      }
    } else if (resolvedBatchName) {
      const [bRows] = await conn.query(
        "SELECT ID, batchname FROM batches WHERE LOWER(TRIM(batchname)) = LOWER(?) AND (is_hidden = 0 OR is_hidden IS NULL) LIMIT 1",
        [resolvedBatchName]
      );
      if (bRows.length > 0) {
        resolvedBatchId = bRows[0].ID;
        resolvedBatchName = bRows[0].batchname;
      }
    } else if (resolvedCourseId || resolvedCourseName) {
      const [bRows] = await conn.query(
        `SELECT ID, batchname FROM batches
         WHERE (course = ? OR LOWER(TRIM(package)) = LOWER(?))
           AND (is_hidden = 0 OR is_hidden IS NULL)
         ORDER BY ID ASC LIMIT 1`,
        [resolvedCourseId || -1, resolvedCourseName]
      );
      if (bRows.length > 0) {
        resolvedBatchId = bRows[0].ID;
        resolvedBatchName = bRows[0].batchname;
      }
    }

    if (!resolvedBatchName) {
      resolvedBatchName = `${resolvedCourseName} 2026`;
    }

    // 4. Prevent duplicate admissions for same student + course (+ batch)
    const [existingAdm] = await conn.query(
      `SELECT id, admission_no, course_id, course, batch_id, batch_name
       FROM admissions
       WHERE (student_id = ? OR student_code = ?)
         AND (is_hidden = 0 OR is_hidden IS NULL)
         AND (
           (? IS NOT NULL AND course_id = ?)
           OR LOWER(TRIM(course)) = LOWER(TRIM(?))
         )
         AND (
           ? IS NULL
           OR batch_id IS NULL
           OR batch_id = ?
           OR LOWER(TRIM(batch_name)) = LOWER(TRIM(?))
         )
       LIMIT 1`,
      [
        studentDbId,
        studentCode,
        resolvedCourseId,
        resolvedCourseId || -1,
        resolvedCourseName,
        resolvedBatchId,
        resolvedBatchId || -1,
        resolvedBatchName,
      ]
    );

    let admissionRecord = null;
    let alreadyAdmitted = false;

    if (existingAdm.length > 0) {
      alreadyAdmitted = true;
      admissionRecord = existingAdm[0];
    } else {
      const now = new Date();
      const yy = String(now.getFullYear()).slice(-2);
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const [[lastAdm]] = await conn.query("SELECT MAX(id) AS maxId FROM admissions");
      const nextSeq = String((lastAdm?.maxId || 0) + 1).padStart(4, "0");
      const admissionNo = `ADM-${yy}${mm}-${nextSeq}`;
      const admDate = now.toISOString().slice(0, 10);
      const academicYear = `${now.getFullYear()}-${String(now.getFullYear() + 1).slice(-2)}`;

      const [admInsert] = await conn.query(
        `INSERT INTO admissions (
          admission_no, student_id, student_code, student_name, contact, email,
          course_id, course, batch_id, batch_name, branch_id, branch_name,
          admission_date, admission_type, academic_year,
          total_fee, additional_charges, discount, discount_reason, net_fee,
          paid_amount, balance_fee, payment_status, payment_mode,
          counselor_id, remarks, is_demo_entry, status, is_hidden, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, 'Test Series', ?, 0, 0, 0, '', 0, 0, 0, 'Paid', 'Online', 1, ?, 0, 1, 0, NOW(), NOW())`,
        [
          admissionNo,
          studentDbId,
          studentCode,
          req.student.name,
          req.student.contact || "",
          req.student.email || "",
          resolvedCourseId,
          resolvedCourseName,
          resolvedBatchId,
          resolvedBatchName,
          admDate,
          academicYear,
          `Auto-enrolled via Test Series Website (Test #${test.id}: ${test.test_name})`,
        ]
      );

      admissionRecord = {
        id: admInsert.insertId,
        admission_no: admissionNo,
        course_id: resolvedCourseId,
        course: resolvedCourseName,
        batch_id: resolvedBatchId,
        batch_name: resolvedBatchName,
      };

      if (resolvedCourseId) {
        try {
          await conn.query(
            `INSERT INTO course_enrollments (student_id, course_id, batch_id, enrollment_date, status)
             VALUES (?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE batch_id = VALUES(batch_id), status = 1`,
            [studentDbId, resolvedCourseId, resolvedBatchId, admDate]
          );
        } catch (_) { }
      }
    }

    // 5. Sync primary course/batch on `students` if not yet set ('0' or empty)
    await conn.query(
      `UPDATE students
       SET course = CASE WHEN course IS NULL OR course = '' OR course = '0' THEN ? ELSE course END,
           batchid = CASE WHEN batchid IS NULL OR batchid = '' OR batchid = '0' THEN ? ELSE batchid END,
           batchname = CASE WHEN batchname IS NULL OR batchname = '' OR batchname = '0' THEN ? ELSE batchname END
       WHERE ID = ?`,
      [
        resolvedCourseName,
        resolvedBatchId ? String(resolvedBatchId) : resolvedBatchName,
        resolvedBatchName,
        studentDbId,
      ]
    );

    await conn.commit();

    return res.json({
      success: true,
      alreadyAdmitted,
      message: alreadyAdmitted
        ? `Already enrolled in ${resolvedCourseName} (${resolvedBatchName}).`
        : `Successfully enrolled in ${resolvedCourseName} (${resolvedBatchName})!`,
      admission: admissionRecord,
      test: {
        id: test.id,
        title: test.test_name,
        course_id: resolvedCourseId,
        course_name: resolvedCourseName,
        batch_id: resolvedBatchId,
        batch_name: resolvedBatchName,
      },
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) { }
    }
    console.error("selectTestAndAutoAdmit error:", err);
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    if (conn) conn.release();
  }
};
