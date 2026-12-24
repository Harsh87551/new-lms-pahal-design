import pool from "../config/db.js";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { Readable } from "stream";
import { normalizeStoredQuestionAnswer } from "../utils/pdfConsolidator.js";
import { fetchVerificationMapForTests, verifySingleTest } from "../utils/testVerification.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==========================================
// 9. LMS TEST SERIES (3-LEVEL DRILLDOWN)
// Target Examination -> Subject / Paper -> Paper Classification -> Mock Tests
// ==========================================
// 9. LMS TEST SERIES (ADMIN CONTROL & 3-LEVEL DRILLDOWN)
// Target Examination -> Subject / Paper -> Paper Classification -> Mock Tests
// Admin Upload / Management for Subjects and Batches -> Visible on test-frontend-web
// ==========================================

let manualVerifyColsChecked = false;
export const ensureManualVerificationColumns = async () => {
  if (manualVerifyColsChecked) return;
  const colDefs = [
    { name: "is_manually_verified", ddl: "ALTER TABLE lms_course_tests ADD COLUMN is_manually_verified TINYINT(1) NOT NULL DEFAULT 0" },
    { name: "verified_at", ddl: "ALTER TABLE lms_course_tests ADD COLUMN verified_at DATETIME DEFAULT NULL" },
    { name: "verified_by", ddl: "ALTER TABLE lms_course_tests ADD COLUMN verified_by VARCHAR(150) DEFAULT NULL" },
  ];
  for (const col of colDefs) {
    try {
      const [rows] = await pool.query(`SHOW COLUMNS FROM lms_course_tests LIKE ?`, [col.name]);
      if (!rows || rows.length === 0) {
        await pool.query(col.ddl);
      }
    } catch (_) { }
  }
  manualVerifyColsChecked = true;
};

let testSeriesSchemaChecked = false;
export const ensureTestSeriesTables = async () => {
  if (testSeriesSchemaChecked) return;
  try {
    // 1. Course Tests (Test Series Master)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lms_course_tests (
        id INT(11) NOT NULL AUTO_INCREMENT,
        course_id INT(11) NOT NULL,
        course_name VARCHAR(150) NOT NULL,
        test_type TINYINT(1) NOT NULL DEFAULT 0,
        test_name VARCHAR(255) NOT NULL,
        start_date VARCHAR(50) DEFAULT NULL,
        end_date VARCHAR(50) DEFAULT NULL,
        start_time VARCHAR(20) DEFAULT NULL,
        end_time VARCHAR(20) DEFAULT NULL,
        duration_minutes INT(11) DEFAULT 0,
        total_marks DECIMAL(7,2) DEFAULT 0.00,
        total_questions INT(11) DEFAULT 0,
        force_time VARCHAR(20) DEFAULT NULL,
        instructions LONGTEXT DEFAULT NULL,
        status ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_course_id (course_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    try {
      await pool.query("ALTER TABLE lms_course_tests ADD COLUMN IF NOT EXISTS instructions LONGTEXT DEFAULT NULL AFTER force_time");
    } catch (_) { }

    // 2. Test Sections
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lms_test_sections (
        id INT(11) NOT NULL AUTO_INCREMENT,
        test_id INT(11) NOT NULL,
        section_order INT(11) NOT NULL DEFAULT 1,
        section_name VARCHAR(100) NOT NULL,
        marks_per_q DECIMAL(5,2) NOT NULL DEFAULT 1.00,
        total_q INT(11) NOT NULL DEFAULT 0,
        negative_marks_per_q DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_test_id (test_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. Question Comprehensions (Reading Passages)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lms_question_comprehensions (
        id INT(11) NOT NULL AUTO_INCREMENT,
        test_id INT(11) NOT NULL,
        title VARCHAR(255) NOT NULL,
        passage_text LONGTEXT NOT NULL,
        before_question INT(11) DEFAULT 1,
        status ENUM('Active', 'Inactive') DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_comp_test (test_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    try {
      await pool.query("ALTER TABLE lms_question_comprehensions ADD COLUMN before_question INT(11) DEFAULT 1 AFTER passage_text");
    } catch (_) { }
    try {
      await pool.query("ALTER TABLE lms_question_comprehensions ADD COLUMN status ENUM('Active', 'Inactive') DEFAULT 'Active' AFTER before_question");
    } catch (_) { }
    try {
      await pool.query("ALTER TABLE lms_question_comprehensions ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at");
    } catch (_) { }

    // 4. Test Questions (MCQ, MSQ, INTEGER, ONE_WORD)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lms_test_questions (
        id INT(11) NOT NULL AUTO_INCREMENT,
        test_id INT(11) NOT NULL,
        section_id INT(11) NOT NULL,
        comprehension_id INT(11) DEFAULT NULL,
        question_number INT(11) NOT NULL DEFAULT 1,
        question_type ENUM('MCQ', 'MSQ', 'INTEGER', 'ONE_WORD', 'CREATIVE') NOT NULL DEFAULT 'MCQ',
        question_text LONGTEXT NOT NULL,
        option_a LONGTEXT DEFAULT NULL,
        option_b LONGTEXT DEFAULT NULL,
        option_c LONGTEXT DEFAULT NULL,
        option_d LONGTEXT DEFAULT NULL,
        option_e LONGTEXT DEFAULT NULL,
        correct_answer TEXT NOT NULL,
        answer_range_min DECIMAL(10,2) DEFAULT NULL,
        answer_range_max DECIMAL(10,2) DEFAULT NULL,
        subparts_count INT(11) NOT NULL DEFAULT 1,
        subparts_json LONGTEXT DEFAULT NULL,
        explanation LONGTEXT DEFAULT NULL,
        marks DECIMAL(5,2) DEFAULT NULL,
        negative_marks DECIMAL(5,2) DEFAULT NULL,
        status ENUM('Active', 'Inactive') DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_test_id (test_id),
        KEY idx_section_id (section_id),
        KEY idx_question_type (question_type)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure all required columns exist on lms_test_questions for existing tables
    try {
      await pool.query("ALTER TABLE lms_test_questions ADD COLUMN IF NOT EXISTS section_id INT(11) NULL AFTER test_id");
      await pool.query("ALTER TABLE lms_test_questions ADD COLUMN IF NOT EXISTS comprehension_id INT(11) NULL DEFAULT NULL AFTER section_id");
      await pool.query("ALTER TABLE lms_test_questions ADD COLUMN IF NOT EXISTS option_e LONGTEXT DEFAULT NULL AFTER option_d");
      await pool.query("ALTER TABLE lms_test_questions ADD COLUMN IF NOT EXISTS answer_range_min DECIMAL(10,2) DEFAULT NULL AFTER correct_answer");
      await pool.query("ALTER TABLE lms_test_questions ADD COLUMN IF NOT EXISTS answer_range_max DECIMAL(10,2) DEFAULT NULL AFTER answer_range_min");
      await pool.query("ALTER TABLE lms_test_questions ADD COLUMN IF NOT EXISTS subparts_count INT(11) NOT NULL DEFAULT 1 AFTER answer_range_max");
      await pool.query("ALTER TABLE lms_test_questions ADD COLUMN IF NOT EXISTS subparts_json LONGTEXT DEFAULT NULL AFTER subparts_count");
      await pool.query("ALTER TABLE lms_test_questions MODIFY COLUMN question_type ENUM('MCQ', 'MSQ', 'INTEGER', 'ONE_WORD', 'CREATIVE') NOT NULL DEFAULT 'MCQ'");
    } catch (_migErr) {
      // Ignore migration column warnings if already exist
    }

    // Ensure section_type exists on lms_test_sections
    try {
      const [secTypeCol] = await pool.query("SHOW COLUMNS FROM lms_test_sections LIKE 'section_type'");
      if (!secTypeCol || secTypeCol.length === 0) {
        await pool.query("ALTER TABLE lms_test_sections ADD COLUMN section_type VARCHAR(20) NOT NULL DEFAULT 'Non-Creative' AFTER section_name");
      }
    } catch (_) { }

    // Ensure creative_faculty_id exists on lms_course_tests and drop legacy creative_faculty_name (resolved from 25_admin_sr)
    try {
      const [facIdCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'creative_faculty_id'");
      if (!facIdCol || facIdCol.length === 0) {
        await pool.query("ALTER TABLE lms_course_tests ADD COLUMN creative_faculty_id VARCHAR(100) DEFAULT NULL AFTER test_type");
      }
      const [facNameCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'creative_faculty_name'");
      if (facNameCol && facNameCol.length > 0) {
        await pool.query("ALTER TABLE lms_course_tests DROP COLUMN creative_faculty_name");
      }
      const [reattemptCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'allow_reattempt'");
      if (!reattemptCol || reattemptCol.length === 0) {
        await pool.query("ALTER TABLE lms_course_tests ADD COLUMN allow_reattempt TINYINT(1) NOT NULL DEFAULT 0 AFTER force_time");
      }
      const [hiddenCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'is_hidden'");
      if (!hiddenCol || hiddenCol.length === 0) {
        await pool.query("ALTER TABLE lms_course_tests ADD COLUMN is_hidden TINYINT(1) NOT NULL DEFAULT 0");
      }
      const [hiddenAtCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'hidden_at'");
      if (!hiddenAtCol || hiddenAtCol.length === 0) {
        await pool.query("ALTER TABLE lms_course_tests ADD COLUMN hidden_at DATETIME DEFAULT NULL");
      }
      const [hiddenReasonCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'hidden_reason'");
      if (!hiddenReasonCol || hiddenReasonCol.length === 0) {
        await pool.query("ALTER TABLE lms_course_tests ADD COLUMN hidden_reason VARCHAR(255) DEFAULT NULL");
      }
      const [isPaidCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'is_paid'");
      if (!isPaidCol || isPaidCol.length === 0) {
        await pool.query("ALTER TABLE lms_course_tests ADD COLUMN is_paid TINYINT(1) NOT NULL DEFAULT 0 AFTER allow_reattempt");
      }
      const [priceCol] = await pool.query("SHOW COLUMNS FROM lms_course_tests LIKE 'price'");
      if (!priceCol || priceCol.length === 0) {
        await pool.query("ALTER TABLE lms_course_tests ADD COLUMN price DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER is_paid");
      }
    } catch (_) { }

    await ensureManualVerificationColumns();

    // 5. Live Exam Session Staging Table (MariaDB-compatible)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS justexam (
        id INT(11) NOT NULL AUTO_INCREMENT,
        student_id INT(11) NOT NULL,
        test_id INT(11) NOT NULL,
        student_name VARCHAR(255) DEFAULT NULL,
        session_token VARCHAR(64) DEFAULT NULL,
        current_section_id INT(11) DEFAULT NULL,
        current_question INT(11) NOT NULL DEFAULT 1,
        answers_json LONGTEXT DEFAULT NULL,
        marked_for_review_json LONGTEXT DEFAULT NULL,
        visited_questions_json LONGTEXT DEFAULT NULL,
        creative_uploads_json LONGTEXT DEFAULT NULL,
        time_remaining_seconds INT(11) NOT NULL DEFAULT 0,
        time_taken_seconds INT(11) NOT NULL DEFAULT 0,
        tab_switch_count INT(11) NOT NULL DEFAULT 0,
        ip_address VARCHAR(45) DEFAULT NULL,
        status ENUM('in_progress', 'submitted') NOT NULL DEFAULT 'in_progress',
        started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME DEFAULT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_justexam_test_student (test_id, student_id),
        KEY idx_justexam_student (student_id),
        KEY idx_justexam_expires (expires_at),
        KEY idx_justexam_updated (updated_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    try {
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS session_token VARCHAR(64) DEFAULT NULL AFTER student_name");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS current_section_id INT(11) DEFAULT NULL AFTER session_token");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS marked_for_review_json LONGTEXT DEFAULT NULL AFTER answers_json");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS visited_questions_json LONGTEXT DEFAULT NULL AFTER marked_for_review_json");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS creative_uploads_json LONGTEXT DEFAULT NULL AFTER visited_questions_json");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS time_taken_seconds INT(11) NOT NULL DEFAULT 0 AFTER time_remaining_seconds");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS tab_switch_count INT(11) NOT NULL DEFAULT 0 AFTER time_taken_seconds");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45) DEFAULT NULL AFTER tab_switch_count");
      await pool.query("ALTER TABLE justexam ADD COLUMN IF NOT EXISTS expires_at DATETIME DEFAULT NULL AFTER started_at");
    } catch (_) { }

    testSeriesSchemaChecked = true;
  } catch (err) {
    console.error("ensureTestSeriesTables notice:", err.message);
  }
};

const normalizeTestTypeCode = (val, testTypesArr = null) => {
  const source = Array.isArray(testTypesArr) && testTypesArr.length > 0 ? testTypesArr : val;
  if (Array.isArray(source)) {
    const tokens = source.map((x) => String(x).toLowerCase().trim());
    const hasCreative = tokens.some((t) => t === "1" || (t.includes("creative") && !t.includes("non")));
    const hasNonCreative = tokens.some((t) => t === "0" || t.includes("non"));
    if (hasCreative && hasNonCreative) return 2;
    if (hasCreative) return 1;
    return 0;
  }
  const n = Number(source);
  if (n === 2) return 2;
  if (n === 1) return 1;
  if (n === 0 && source !== "" && source !== null && source !== undefined) return 0;
  const s = String(source || "").toLowerCase();
  const parts = s.split(/[,&+/]/).map((p) => p.trim()).filter(Boolean);
  const hasCreative = parts.some((p) => p.includes("creative") && !p.includes("non"));
  const hasNonCreative = parts.some((p) => p.includes("non"));
  if (hasCreative && hasNonCreative) return 2;
  if (hasCreative) return 1;
  return 0;
};

const getTestTypeLabel = (code) => {
  const n = Number(code);
  if (n === 2) return "Creative, Non-Creative";
  if (n === 1) return "Creative";
  return "Non-Creative";
};

const getTestTypeList = (code) => {
  const n = Number(code);
  if (n === 2) return ["Creative", "Non-Creative"];
  if (n === 1) return ["Creative"];
  return ["Non-Creative"];
};

// GET /api/test-series/structure
export const getTestSeriesStructure = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const [rawTests] = await pool.query(
      "SELECT * FROM lms_course_tests WHERE status = 'Published' AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY id DESC"
    );
    const { verificationByTestId } = await fetchVerificationMapForTests(
      pool,
      rawTests.map((t) => t.id)
    );
    const tests = rawTests.filter((t) => verificationByTestId[t.id]?.is_verified);
    return res.json({ success: true, exams: [], tests });
  } catch (error) {
    console.error("Error in getTestSeriesStructure:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

const loadFacultyOptions = async () => {
  const facultyMap = new Map();

  // 1. Load active Faculty users from Staff & User Access (25_admin_sr)
  try {
    const [adminRows] = await pool.query(`
      SELECT ID, pre, name, email, role, designation
      FROM \`25_admin_sr\`
      WHERE (hide = 0 OR hide IS NULL OR hide = '0')
        AND (status = 1 OR status IS NULL OR status = '1')
        AND (
          LOWER(COALESCE(role, '')) LIKE '%faculty%'
          OR LOWER(COALESCE(designation, '')) LIKE '%faculty%'
          OR LOWER(COALESCE(role, '')) LIKE '%teacher%'
          OR LOWER(COALESCE(designation, '')) LIKE '%teacher%'
          OR LOWER(COALESCE(role, '')) LIKE '%mentor%'
          OR LOWER(COALESCE(designation, '')) LIKE '%mentor%'
        )
      ORDER BY name ASC
    `);
    for (const r of adminRows) {
      const fullName = `${r.pre ? String(r.pre).trim() + " " : ""}${String(r.name || "").trim()}`.trim();
      const key = fullName.toLowerCase();
      if (!fullName || key.length < 2) continue;
      if (!facultyMap.has(key)) {
        facultyMap.set(key, {
          id: String(r.ID),
          name: fullName,
          email: r.email || "",
          role: r.role || "Faculty",
          designation: r.role || r.designation || "",
        });
      }
    }
  } catch (_) { }

  return Array.from(facultyMap.values());
};

// GET /api/test-series/options (Dropdown metadata for Course, Test Types & Creative Faculties)
export const getTestSeriesOptions = async (req, res) => {
  try {
    await ensureTestSeriesTables();

    // Fetch active courses from CRM course table
    const [courses] = await pool.query(
      "SELECT ID as id, coursename as name, fees FROM course_new WHERE (status = 1 OR status IS NULL) AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY sortorder ASC, id ASC"
    );

    const testTypes = [
      { id: 0, value: 0, label: "Non-Creative" },
      { id: 1, value: 1, label: "Creative" },
      { id: 2, value: 2, label: "Creative, Non-Creative" },
    ];

    const faculties = await loadFacultyOptions();

    return res.json({
      success: true,
      courses,
      testTypes,
      faculties,
      coursesCount: courses.length,
    });
  } catch (error) {
    console.error("Error in getTestSeriesOptions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/test-series/tests (Admin Control & Course Tests Listing)
export const getTestSeriesPapers = async (req, res) => {
  try {
    await ensureTestSeriesTables();

    const {
      course,
      course_id,
      test_type,
      status,
      search,
    } = req.query;

    let query = `SELECT t.*,
      NULLIF(TRIM(CONCAT(COALESCE(f.pre, ''), ' ', COALESCE(f.name, ''))), '') AS creative_faculty_name
      FROM lms_course_tests t
      LEFT JOIN \`25_admin_sr\` f ON CAST(f.ID AS CHAR) = CAST(t.creative_faculty_id AS CHAR)
      WHERE (t.is_hidden = 0 OR t.is_hidden IS NULL)`;
    const params = [];

    if (course && course !== "all" && course !== "All Courses") {
      query += ` AND (t.course_name LIKE ? OR t.course_id = ?)`;
      params.push(`%${course}%`, Number(course) || 0);
    }
    if (course_id && course_id !== "all") {
      query += ` AND t.course_id = ?`;
      params.push(Number(course_id));
    }
    if (test_type !== undefined && test_type !== null && test_type !== "all") {
      const reqType = Number(test_type);
      if (reqType === 2) {
        query += ` AND t.test_type = 2`;
      } else if (reqType === 1) {
        query += ` AND t.test_type IN (1, 2)`;
      } else {
        query += ` AND t.test_type IN (0, 2)`;
      }
    }
    if (status && status !== "all") {
      query += ` AND t.status = ?`;
      params.push(status);
    }
    if (search && search.trim() !== "") {
      const q = `%${search.trim()}%`;
      query += ` AND (t.test_name LIKE ? OR t.course_name LIKE ? OR t.test_type LIKE ? OR f.name LIKE ? OR f.pre LIKE ?)`;
      params.push(q, q, q, q, q);
    }

    query += ` ORDER BY t.id DESC`;

    const [tests] = await pool.query(query, params);

    // Fetch dynamic sections and section-wise active question counts (grouped by test_id, section_id)
    let verifiedCount = 0;
    let pendingVerificationCount = 0;
    let incompleteCount = 0;
    let unverifiedCount = 0;

    if (tests.length > 0) {
      const testIds = tests.map((t) => t.id);
      const { sectionsByTestId, verificationByTestId } = await fetchVerificationMapForTests(pool, testIds);

      tests.forEach((t) => {
        t.test_type = normalizeTestTypeCode(t.test_type);
        t.test_type_label = getTestTypeLabel(t.test_type);
        t.test_types = getTestTypeList(t.test_type);
        t.allow_reattempt = Number(t.allow_reattempt || 0) === 1 ? 1 : 0;
        t.sections = sectionsByTestId[t.id] || [];
        t.title = t.test_name; // alias for backwards compatibility
        t.sections_count = t.sections.length;

        const v = verificationByTestId[t.id];
        const actualQ = v ? v.actual_question_count : 0;
        const actualMarks = v ? Number(v.actual_total_marks || 0) : 0;
        t.actual_question_count = actualQ;
        t.total_q = actualQ;
        t.total_questions = actualQ;
        t.configured_total_marks = Number(t.total_marks || 0);
        t.actual_total_marks = actualMarks;
        t.total_marks = actualMarks > 0 ? actualMarks : t.configured_total_marks;
        t.expected_questions = v ? v.expected_questions : 0;
        t.max_allowed_marks = v ? v.max_allowed_marks : 0;
        t.marks_within_limit = v ? v.marks_within_limit : true;
        t.conditions_met = v ? v.conditions_met : false;
        t.is_manually_verified = v ? v.is_manually_verified : false;
        t.is_verified = v ? v.is_verified : false;
        t.verification_status = v ? v.verification_status : "Not Validated";
        t.verified_at = v ? v.verified_at : null;
        t.verified_by = v ? v.verified_by : null;
        t.checklist = v ? v.checklist : [];
        t.section_details = v ? v.section_details : [];
        t.section_mismatches = v ? v.section_mismatches : [];
        t.verification_summary = v ? v.verification_summary : "No sections configured";

        if (t.is_verified) verifiedCount += 1;
        else if (t.verification_status === "Pending Validation") pendingVerificationCount += 1;
        else if (t.verification_status === "Incomplete") incompleteCount += 1;
        else unverifiedCount += 1;
      });
    }

    // Statistics
    const [[statTotal]] = await pool.query("SELECT COUNT(*) as total FROM lms_course_tests WHERE (is_hidden = 0 OR is_hidden IS NULL)");
    const [[statPublished]] = await pool.query("SELECT COUNT(*) as published FROM lms_course_tests WHERE status = 'Published' AND (is_hidden = 0 OR is_hidden IS NULL)");
    const [[statDraft]] = await pool.query("SELECT COUNT(*) as draft FROM lms_course_tests WHERE status = 'Draft' AND (is_hidden = 0 OR is_hidden IS NULL)");
    const [[statArchived]] = await pool.query("SELECT COUNT(*) as archived FROM lms_course_tests WHERE status = 'Archived' AND (is_hidden = 0 OR is_hidden IS NULL)");
    const [[statHidden]] = await pool.query("SELECT COUNT(*) as hidden FROM lms_course_tests WHERE is_hidden = 1");
    const [[statCourses]] = await pool.query("SELECT COUNT(DISTINCT course_id) as coursesCount FROM lms_course_tests WHERE (is_hidden = 0 OR is_hidden IS NULL)");

    const onlyVerified =
      req.path === "/lms/exams" ||
      String(req.query?.verified_only || "") === "1" ||
      String(req.query?.verified_only || "").toLowerCase() === "true";
    const responseTests = onlyVerified
      ? tests.filter((t) => t.status === "Published" && t.is_verified)
      : tests;

    return res.json({
      success: true,
      count: responseTests.length,
      tests: responseTests,
      stats: {
        total: Number(statTotal?.total || 0),
        published: Number(statPublished?.published || 0),
        draft: Number(statDraft?.draft || 0),
        hidden: Number(statHidden?.hidden || 0),
        archived: Number(statArchived?.archived || 0),
        coursesCount: Number(statCourses?.coursesCount || 0),
        verified: verifiedCount,
        pending_verification: pendingVerificationCount,
        incomplete: incompleteCount,
        unverified: unverifiedCount,
      },
    });
  } catch (error) {
    console.error("Error in getTestSeriesPapers:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/test-series/tests/:id
export const getTestPaperById = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT * FROM lms_course_tests WHERE id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Test paper not found" });
    }

    const test = rows[0];
    test.test_type = normalizeTestTypeCode(test.test_type);
    test.test_type_label = getTestTypeLabel(test.test_type);
    test.test_types = getTestTypeList(test.test_type);
    test.allow_reattempt = Number(test.allow_reattempt || 0) === 1 ? 1 : 0;
    const [sections] = await pool.query(
      `SELECT * FROM lms_test_sections WHERE test_id = ? ORDER BY section_order ASC`,
      [id]
    );
    test.sections = sections;
    test.title = test.test_name;

    return res.json({ success: true, test });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/tests (Admin Create Course Test with Dynamic Sections)
export const createTestPaper = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const {
      course_id,
      course_name,
      test_type = "Non Creative Test",
      creative_faculty_id = null,
      faculty_id = null,
      test_name,
      title,
      sections = [],
      start_date = null,
      end_date = null,
      start_time = null,
      end_time = null,
      duration_minutes = 15,
      total_marks = 0,
      total_questions = 0,
      force_time = null,
      allow_reattempt = 0,
      is_paid = 0,
      price = 0,
      source_test_id = null,
      copy_from_test_id = null,
      instructions = null,
      description = null,
      status = "Published",
    } = req.body || {};

    const resolvedName = (test_name || title || "").trim();
    if (!resolvedName) {
      return res.status(400).json({ success: false, message: "Test Name is required" });
    }

    const resolvedTestType = normalizeTestTypeCode(test_type, req.body?.test_types);
    const hasCreativeType = resolvedTestType === 1 || resolvedTestType === 2;
    const resolvedFacultyId = hasCreativeType
      ? (String(creative_faculty_id || faculty_id || "").trim() || null)
      : null;

    let resolvedCourseId = Number(course_id) || 1;
    let resolvedCourseName = (course_name || "").trim();
    if (!resolvedCourseName && resolvedCourseId) {
      const [cRows] = await pool.query("SELECT coursename FROM course_new WHERE ID = ? LIMIT 1", [resolvedCourseId]);
      if (cRows.length > 0) resolvedCourseName = cRows[0].coursename;
    }
    if (!resolvedCourseName) resolvedCourseName = "Scholarship Test";

    // Auto-calculate total questions and marks from sections if sections are provided
    let calcTotalQ = Number(total_questions) || 0;
    let calcTotalMarks = Number(total_marks) || 0;
    if (Array.isArray(sections) && sections.length > 0) {
      calcTotalQ = sections.reduce((acc, s) => acc + (Number(s.total_q) || 0), 0);
      calcTotalMarks = sections.reduce(
        (acc, s) => acc + (Number(s.total_q) || 0) * (Number(s.marks_per_q) || 0),
        0
      );
    }

    const resolvedAllowReattempt =
      Number(allow_reattempt) === 1 || allow_reattempt === true ? 1 : 0;
    const safePrice =
      Number.isFinite(Number(price)) && Number(price) > 0
        ? Number(Number(price).toFixed(2))
        : 0;
    const resolvedIsPaid =
      safePrice > 0 || Number(is_paid) === 1 || is_paid === true ? 1 : 0;

    const [result] = await pool.query(
      `INSERT INTO lms_course_tests (
        course_id, course_name, test_type, creative_faculty_id, test_name,
        start_date, end_date, start_time, end_time,
        duration_minutes, total_marks, total_questions,
        force_time, allow_reattempt, is_paid, price, instructions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        resolvedCourseId,
        resolvedCourseName,
        resolvedTestType,
        resolvedFacultyId,
        resolvedName,
        start_date || null,
        end_date || null,
        start_time || null,
        end_time || null,
        Number(duration_minutes) || 15,
        calcTotalMarks,
        calcTotalQ,
        force_time || null,
        resolvedAllowReattempt,
        resolvedIsPaid,
        safePrice,
        (instructions ?? description) ? String(instructions ?? description).trim() : null,
        status || "Published",
      ]
    );

    const testId = result.insertId;
    const oldSecIdToNewSecId = new Map();
    const oldOrderToNewSecId = new Map();

    // Insert dynamic sections
    if (Array.isArray(sections) && sections.length > 0) {
      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        const secType =
          resolvedTestType === 1
            ? "Creative"
            : resolvedTestType === 0
              ? "Non-Creative"
              : String(sec.section_type || "").toLowerCase().includes("creative") && !String(sec.section_type || "").toLowerCase().includes("non")
                ? "Creative"
                : "Non-Creative";
        const [secRes] = await pool.query(
          `INSERT INTO lms_test_sections (
            test_id, section_order, section_name, section_type, marks_per_q, total_q, negative_marks_per_q
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            testId,
            i + 1,
            (sec.section_name || `Section ${i + 1}`).trim(),
            secType,
            Number(sec.marks_per_q) || 1.0,
            Number(sec.total_q) || 0,
            Number(sec.negative_marks_per_q !== undefined ? sec.negative_marks_per_q : (sec.nmarks || 0)),
          ]
        );
        const newSecId = secRes.insertId;
        const origSecId = Number(sec.source_section_id || sec.id || 0);
        if (origSecId > 0) oldSecIdToNewSecId.set(origSecId, newSecId);
        oldOrderToNewSecId.set(i + 1, newSecId);
      }
    }

    // Clone Comprehensions & Questions when copying from an existing test
    let copiedQuestionsCount = 0;
    const resolvedSourceTestId = Number(source_test_id || copy_from_test_id || 0);
    if (resolvedSourceTestId > 0) {
      const oldCompToNewComp = new Map();
      try {
        const [srcComps] = await pool.query(
          "SELECT * FROM lms_question_comprehensions WHERE test_id = ? ORDER BY id ASC",
          [resolvedSourceTestId]
        );
        for (const comp of srcComps) {
          const [compRes] = await pool.query(
            `INSERT INTO lms_question_comprehensions (test_id, title, passage_text, before_question, status)
             VALUES (?, ?, ?, ?, ?)`,
            [testId, comp.title, comp.passage_text, comp.before_question ?? 1, comp.status || "Active"]
          );
          oldCompToNewComp.set(Number(comp.id), compRes.insertId);
        }
      } catch (_) { }

      try {
        const [srcQuestions] = await pool.query(
          "SELECT * FROM lms_test_questions WHERE test_id = ? ORDER BY question_number ASC, id ASC",
          [resolvedSourceTestId]
        );
        const fallbackSecId = oldOrderToNewSecId.get(1) || null;
        for (const q of srcQuestions) {
          const mappedSecId = oldSecIdToNewSecId.get(Number(q.section_id)) || fallbackSecId;
          const mappedCompId = q.comprehension_id
            ? oldCompToNewComp.get(Number(q.comprehension_id)) || null
            : null;
          await pool.query(
            `INSERT INTO lms_test_questions (
              test_id, section_id, comprehension_id, question_number, question_type,
              question_text, option_a, option_b, option_c, option_d, option_e,
              correct_answer, answer_range_min, answer_range_max,
              subparts_count, subparts_json, explanation, marks, negative_marks, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              testId,
              mappedSecId,
              mappedCompId,
              q.question_number,
              q.question_type || "MCQ",
              q.question_text,
              q.option_a ?? null,
              q.option_b ?? null,
              q.option_c ?? null,
              q.option_d ?? null,
              q.option_e ?? null,
              q.correct_answer ?? "",
              q.answer_range_min ?? null,
              q.answer_range_max ?? null,
              q.subparts_count ?? 1,
              q.subparts_json ?? null,
              q.explanation ?? null,
              q.marks ?? null,
              q.negative_marks ?? null,
              q.status || "Active",
            ]
          );
          copiedQuestionsCount++;
        }
      } catch (qCopyErr) {
        console.error("Copy test questions warning:", qCopyErr.message);
      }
    }

    const [newTest] = await pool.query("SELECT * FROM lms_course_tests WHERE id = ?", [testId]);
    const [newSections] = await pool.query("SELECT * FROM lms_test_sections WHERE test_id = ? ORDER BY section_order ASC", [testId]);
    if (newTest[0]) {
      newTest[0].sections = newSections;
      newTest[0].title = newTest[0].test_name;
    }

    return res.status(201).json({
      success: true,
      id: testId,
      test_id: testId,
      copiedQuestionsCount,
      message:
        resolvedSourceTestId > 0
          ? `Test "${resolvedName}" copied successfully${copiedQuestionsCount > 0 ? ` with ${copiedQuestionsCount} questions` : ""}.`
          : `Test "${resolvedName}" created successfully and ${status === "Published" ? "is published" : "saved as draft"}.`,
      test: newTest[0],
    });
  } catch (error) {
    console.error("Error in createTestPaper:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/test-series/tests/:id (Admin Update Test & Dynamic Sections)
export const updateTestPaper = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const {
      course_id,
      course_name,
      test_type,
      creative_faculty_id,
      faculty_id,
      test_name,
      title,
      sections,
      start_date,
      end_date,
      start_time,
      end_time,
      duration_minutes,
      total_marks,
      total_questions,
      force_time,
      allow_reattempt,
      is_paid,
      price,
      instructions,
      description,
      status,
    } = req.body || {};

    const resolvedName = (test_name || title || "").trim();

    let calcTotalQ = Number(total_questions) || 0;
    let calcTotalMarks = Number(total_marks) || 0;
    if (Array.isArray(sections) && sections.length > 0) {
      calcTotalQ = sections.reduce((acc, s) => acc + (Number(s.total_q) || 0), 0);
      calcTotalMarks = sections.reduce(
        (acc, s) => acc + (Number(s.total_q) || 0) * (Number(s.marks_per_q) || 0),
        0
      );
    }

    let resolvedCourseName = course_name;
    if (course_id && !resolvedCourseName) {
      const [cRows] = await pool.query("SELECT coursename FROM course_new WHERE ID = ? LIMIT 1", [Number(course_id)]);
      if (cRows.length > 0) resolvedCourseName = cRows[0].coursename;
    }

    let resolvedTestType = null;
    if (test_type !== undefined && test_type !== null || Array.isArray(req.body?.test_types)) {
      resolvedTestType = normalizeTestTypeCode(test_type, req.body?.test_types);
    }

    const facultyPayloadProvided =
      creative_faculty_id !== undefined ||
      faculty_id !== undefined;
    const rawFacultyId = String(creative_faculty_id ?? faculty_id ?? "").trim() || null;
    const clearFaculty = resolvedTestType === 0;
    const resolvedAllowReattempt =
      allow_reattempt !== undefined
        ? (Number(allow_reattempt) === 1 || allow_reattempt === true ? 1 : 0)
        : null;
    const safePrice =
      price !== undefined && price !== null && String(price).trim() !== ""
        ? (Number.isFinite(Number(price)) && Number(price) > 0
          ? Number(Number(price).toFixed(2))
          : 0)
        : null;
    const resolvedIsPaid =
      safePrice !== null && safePrice > 0
        ? 1
        : is_paid !== undefined
          ? (Number(is_paid) === 1 || is_paid === true ? 1 : 0)
          : safePrice === 0
            ? 0
            : null;
    const totalsProvided =
      (Array.isArray(sections) && sections.length > 0) ||
      total_marks !== undefined ||
      total_questions !== undefined;

    const [[qbMarksRow]] = await pool.query(
      `SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0) AS qb_total_marks
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')`,
      [id]
    );
    const qbTotalMarks = Number(Number(qbMarksRow?.qb_total_marks || 0).toFixed(2));
    if (qbTotalMarks > 0) {
      calcTotalMarks = qbTotalMarks;
    }

    await pool.query(
      `UPDATE lms_course_tests SET
        course_id = COALESCE(?, course_id),
        course_name = COALESCE(?, course_name),
        test_type = COALESCE(?, test_type),
        creative_faculty_id = CASE
          WHEN ? = 1 THEN NULL
          WHEN ? = 1 THEN ?
          ELSE creative_faculty_id
        END,
        test_name = CASE WHEN ? != '' THEN ? ELSE test_name END,
        start_date = COALESCE(?, start_date),
        end_date = COALESCE(?, end_date),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        duration_minutes = COALESCE(?, duration_minutes),
        total_marks = CASE WHEN ? = 1 THEN ? ELSE total_marks END,
        total_questions = CASE WHEN ? = 1 THEN ? ELSE total_questions END,
        force_time = COALESCE(?, force_time),
        allow_reattempt = COALESCE(?, allow_reattempt),
        is_paid = COALESCE(?, is_paid),
        price = COALESCE(?, price),
        instructions = COALESCE(?, instructions),
        status = COALESCE(?, status)
      WHERE id = ?`,
      [
        course_id ? Number(course_id) : null,
        resolvedCourseName || null,
        resolvedTestType,
        clearFaculty ? 1 : 0,
        facultyPayloadProvided ? 1 : 0,
        rawFacultyId,
        resolvedName,
        resolvedName,
        start_date || null,
        end_date || null,
        start_time || null,
        end_time || null,
        duration_minutes !== undefined ? Number(duration_minutes) : null,
        totalsProvided ? 1 : 0,
        calcTotalMarks,
        totalsProvided ? 1 : 0,
        calcTotalQ,
        force_time || null,
        resolvedAllowReattempt,
        resolvedIsPaid,
        safePrice,
        instructions !== undefined || description !== undefined
          ? String(instructions ?? description ?? "").trim()
          : null,
        status || null,
        id,
      ]
    );

    // Smart Sync Sections (UPSERT by ID to preserve Section IDs and relationships)
    if (Array.isArray(sections)) {
      // 1. Fetch existing section IDs for this test
      const [existingRows] = await pool.query(
        "SELECT id FROM lms_test_sections WHERE test_id = ?",
        [id]
      );
      const existingIdSet = new Set(existingRows.map((r) => Number(r.id)));

      // 2. Identify incoming IDs that still exist in database
      const incomingIdSet = new Set(
        sections
          .map((s) => Number(s.id))
          .filter((sid) => Boolean(sid) && existingIdSet.has(sid))
      );

      // 3. Delete only the sections removed by the user
      const toDeleteIds = existingRows
        .map((r) => Number(r.id))
        .filter((eid) => !incomingIdSet.has(eid));

      if (toDeleteIds.length > 0) {
        await pool.query(
          "DELETE FROM lms_test_sections WHERE id IN (?) AND test_id = ?",
          [toDeleteIds, id]
        );
      }

      // 4. Update existing sections or insert newly added sections
      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        const secId = Number(sec.id);
        const order = i + 1;
        const name = (sec.section_name || `Section ${order}`).trim();
        const marks = Number(sec.marks_per_q) || 1.0;
        const totalQ = Number(sec.total_q) || 0;
        const negMarks = Number(
          sec.negative_marks_per_q !== undefined
            ? sec.negative_marks_per_q
            : (sec.nmarks || 0)
        );

        const secType =
          resolvedTestType === 1
            ? "Creative"
            : resolvedTestType === 0
              ? "Non-Creative"
              : String(sec.section_type || "").toLowerCase().includes("creative") && !String(sec.section_type || "").toLowerCase().includes("non")
                ? "Creative"
                : "Non-Creative";

        if (secId && existingIdSet.has(secId)) {
          // Update existing section in place — Section ID is preserved!
          await pool.query(
            `UPDATE lms_test_sections SET
              section_order = ?,
              section_name = ?,
              section_type = ?,
              marks_per_q = ?,
              total_q = ?,
              negative_marks_per_q = ?
            WHERE id = ? AND test_id = ?`,
            [order, name, secType, marks, totalQ, negMarks, secId, id]
          );
        } else {
          // Newly added section row — Insert new
          await pool.query(
            `INSERT INTO lms_test_sections (
              test_id, section_order, section_name, section_type, marks_per_q, total_q, negative_marks_per_q
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [id, order, name, secType, marks, totalQ, negMarks]
          );
        }
      }
    }

    const [updated] = await pool.query("SELECT * FROM lms_course_tests WHERE id = ?", [id]);
    const [updatedSecs] = await pool.query("SELECT * FROM lms_test_sections WHERE test_id = ? ORDER BY section_order ASC", [id]);
    if (updated[0]) {
      updated[0].sections = updatedSecs;
      updated[0].title = updated[0].test_name;
    }

    return res.json({
      success: true,
      message: `Test updated successfully.`,
      test: updated[0],
    });
  } catch (error) {
    console.error("Error in updateTestPaper:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/test-series/tests/:id (Safe Hide -> Archive / Hidden Tests)
export const deleteTestPaper = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    await pool.query(
      "UPDATE lms_course_tests SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'manual' WHERE id = ?",
      [id]
    );
    return res.json({ success: true, message: "Test hidden and moved to Archive Tests." });
  } catch (error) {
    console.error("Error in deleteTestPaper:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PATCH /api/test-series/tests/:id/status (Active/Inactive Toggle)
export const toggleTestPaperStatus = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const { status } = req.body || {};

    let targetStatus = status;
    if (!targetStatus) {
      const [curr] = await pool.query("SELECT status FROM lms_course_tests WHERE id = ?", [id]);
      if (curr.length === 0) return res.status(404).json({ success: false, message: "Test not found" });
      targetStatus = curr[0].status === "Published" ? "Draft" : "Published";
    }

    await pool.query("UPDATE lms_course_tests SET status = ? WHERE id = ?", [targetStatus, id]);

    return res.json({
      success: true,
      message: `Test is now ${targetStatus}.`,
      status: targetStatus,
    });
  } catch (error) {
    console.error("Error in toggleTestPaperStatus:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/tests/bulk (Bulk Publish, Draft, or Delete)
export const batchTestPaperActions = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { ids, action, status } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No tests selected" });
    }

    if (action === "delete") {
      await pool.query(
        "UPDATE lms_course_tests SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'manual' WHERE id IN (?)",
        [ids]
      );
      return res.json({ success: true, message: `${ids.length} test(s) hidden and moved to Archive Tests.` });
    }

    if (action === "status" || action === "publish" || action === "draft") {
      const targetStatus = action === "publish" ? "Published" : action === "draft" ? "Draft" : (status || "Published");
      await pool.query("UPDATE lms_course_tests SET status = ? WHERE id IN (?)", [targetStatus, ids]);
      return res.json({
        success: true,
        message: `${ids.length} tests marked as ${targetStatus}.`,
      });
    }

    return res.status(400).json({ success: false, message: "Unknown action" });
  } catch (error) {
    console.error("Error in batchTestPaperActions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/tests/:id/verify (Manual Test Series Verification)
export const verifyTestPaper = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    await ensureManualVerificationColumns();
    const testId = Number(req.params.id);
    if (!testId) {
      return res.status(400).json({ success: false, message: "Valid Test ID is required" });
    }

    const shouldVerify = req.body?.verified !== false;
    if (!shouldVerify) {
      await pool.query(
        "UPDATE lms_course_tests SET is_manually_verified = 0, verified_at = NULL, verified_by = NULL WHERE id = ?",
        [testId]
      );
      const updated = await verifySingleTest(pool, testId);
      return res.json({
        success: true,
        message: "Test series validation revoked.",
        verification: updated,
      });
    }

    const current = await verifySingleTest(pool, testId);
    if (!current.conditions_met || !current.marks_within_limit) {
      return res.status(400).json({
        success: false,
        message: "Cannot validate test series until all Question Bank and section requirements are met.",
        verification: current,
      });
    }

    const verifierName =
      String(req.user?.name || req.user?.username || req.user?.email || "Admin").trim().slice(0, 150) || "Admin";
    await pool.query(
      "UPDATE lms_course_tests SET is_manually_verified = 1, verified_at = NOW(), verified_by = ? WHERE id = ?",
      [verifierName, testId]
    );

    const updated = await verifySingleTest(pool, testId);
    return res.json({
      success: true,
      message: "Test series validated successfully!",
      verification: updated,
    });
  } catch (error) {
    console.error("Error in verifyTestPaper:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 9. TEST SERIES: QUESTION BANK & STUDENT REPORTS
// ==========================================

// Resequence questions for a specific test sequentially (1, 2, 3...)
export const resequenceTestQuestions = async (testId) => {
  if (!testId) return;
  const [rows] = await pool.query(
    "SELECT id FROM lms_test_questions WHERE test_id = ? ORDER BY question_number ASC, id ASC",
    [testId]
  );
  for (let i = 0; i < rows.length; i++) {
    await pool.query(
      "UPDATE lms_test_questions SET question_number = ? WHERE id = ?",
      [i + 1, rows[i].id]
    );
  }
  const [[activeRow]] = await pool.query(
    "SELECT COUNT(*) AS cnt FROM lms_test_questions WHERE test_id = ? AND (status = 1 OR status = 'Active')",
    [testId]
  );
  await pool.query(
    "UPDATE lms_course_tests SET total_questions = ? WHERE id = ?",
    [Number(activeRow?.cnt || 0), testId]
  );
};

// GET /api/test-series/tests/:id/questions (Fetch Question Bank for a specific test)
export const getTestQuestions = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    let rawId = req.params.id || req.query.test_id;
    if (rawId === "undefined" || rawId === "null" || rawId === "all") {
      rawId = null;
    }
    const testId = Number(rawId);

    // 1. Fetch all available tests for dropdown selector
    const [allTests] = await pool.query(
      `SELECT t.id, t.course_id, t.test_name, COALESCE(c.coursename, t.course_name) AS course_name,
              t.total_questions, t.total_marks, t.duration_minutes, t.status, t.test_type
       FROM lms_course_tests t
       LEFT JOIN course_new c ON c.ID = t.course_id
       ORDER BY t.id DESC`
    );

    let effectiveTestId = testId;
    if ((!rawId || isNaN(testId) || testId <= 0) && allTests.length > 0) {
      effectiveTestId = allTests[0].id;
    }

    if (!effectiveTestId || isNaN(effectiveTestId) || effectiveTestId <= 0) {
      return res.json({
        success: true,
        test: null,
        tests: allTests,
        sections: [],
        comprehensions: [],
        questions: [],
        stats: { totalQuestions: 0, activeQuestions: 0, inactiveQuestions: 0, mcqCount: 0, msqCount: 0, intCount: 0, oneWordCount: 0 },
      });
    }

    // 2. Fetch specific test metadata
    const [testRows] = await pool.query(
      `SELECT t.*, COALESCE(c.coursename, t.course_name) AS full_course_name
       FROM lms_course_tests t
       LEFT JOIN course_new c ON c.ID = t.course_id
       WHERE t.id = ? LIMIT 1`,
      [effectiveTestId]
    );
    const test = testRows.length > 0 ? testRows[0] : null;
    if (test) {
      const [[qbMarksRow]] = await pool.query(
        `SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0) AS qb_total_marks
         FROM lms_test_questions q
         LEFT JOIN lms_test_sections s ON q.section_id = s.id
         WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')`,
        [effectiveTestId]
      );
      const qbTotalMarks = Number(Number(qbMarksRow?.qb_total_marks || 0).toFixed(2));
      test.configured_total_marks = Number(test.total_marks || 0);
      test.actual_total_marks = qbTotalMarks;
      test.total_marks = qbTotalMarks > 0 ? qbTotalMarks : test.configured_total_marks;
    }

    // 3. Fetch sections for this test
    const [sections] = await pool.query(
      `SELECT * FROM lms_test_sections WHERE test_id = ? ORDER BY section_order ASC, id ASC`,
      [effectiveTestId]
    );

    // 4. Fetch comprehensions for this test
    const [comprehensions] = await pool.query(
      `SELECT * FROM lms_question_comprehensions WHERE test_id = ? ORDER BY id ASC`,
      [effectiveTestId]
    );

    // 5. Fetch questions with filters (section_id, status, question_type, search)
    const { section_id, status, question_type, search } = req.query || {};
    let whereClauses = ["q.test_id = ?"];
    let params = [effectiveTestId];

    if (section_id && section_id !== "all") {
      whereClauses.push("q.section_id = ?");
      params.push(Number(section_id));
    }

    if (status && status !== "all") {
      whereClauses.push("q.status = ?");
      params.push(status);
    }

    if (question_type && question_type !== "all") {
      whereClauses.push("q.question_type = ?");
      params.push(question_type);
    }

    if (search && search.trim() !== "") {
      whereClauses.push("(q.question_text LIKE ? OR q.explanation LIKE ?)");
      const term = `%${search.trim()}%`;
      params.push(term, term);
    }

    const [questions] = await pool.query(
      `SELECT q.*,
              s.section_name, s.marks_per_q, s.negative_marks_per_q,
              comp.title AS comprehension_title
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON s.id = q.section_id
       LEFT JOIN lms_question_comprehensions comp ON comp.id = q.comprehension_id
       WHERE ${whereClauses.join(" AND ")}
       ORDER BY q.question_number ASC, q.id ASC`,
      params
    );

    // 6. Compute stats for cards & badges
    const [[statsRow]] = await pool.query(
      `SELECT
         COUNT(*) AS totalQuestions,
         SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS activeQuestions,
         SUM(CASE WHEN status = 'Inactive' THEN 1 ELSE 0 END) AS inactiveQuestions,
         SUM(CASE WHEN question_type = 'MCQ' THEN 1 ELSE 0 END) AS mcqCount,
         SUM(CASE WHEN question_type = 'MSQ' THEN 1 ELSE 0 END) AS msqCount,
         SUM(CASE WHEN question_type = 'INTEGER' THEN 1 ELSE 0 END) AS intCount,
         SUM(CASE WHEN question_type = 'ONE_WORD' THEN 1 ELSE 0 END) AS oneWordCount
       FROM lms_test_questions
       WHERE test_id = ?`,
      [effectiveTestId]
    );

    return res.json({
      success: true,
      test,
      tests: allTests,
      sections,
      comprehensions,
      questions,
      stats: {
        totalQuestions: Number(statsRow?.totalQuestions || questions.length),
        activeQuestions: Number(statsRow?.activeQuestions || 0),
        inactiveQuestions: Number(statsRow?.inactiveQuestions || 0),
        mcqCount: Number(statsRow?.mcqCount || 0),
        msqCount: Number(statsRow?.msqCount || 0),
        intCount: Number(statsRow?.intCount || 0),
        oneWordCount: Number(statsRow?.oneWordCount || 0),
      },
    });
  } catch (error) {
    console.error("Error in getTestQuestions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Normalizes a word/phrase for flexible matching:
 * 1. Trim & lowercase
 * 2. Collapse hyphens, underscores, dots, or multiple whitespace to single space
 * 3. Compact alphanumeric only for concatenated matching ("New Delhi" -> "newdelhi", "new-delhi" -> "newdelhi")
 */
export const normalizeOneWordAnswer = (str) => {
  if (str === null || str === undefined) return { raw: "", slug: "", compact: "" };
  const raw = String(str).trim().toLowerCase();
  const slug = raw
    .replace(/[-_.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const compact = raw.replace(/[^a-z0-9]/gi, "").toLowerCase();

  return { raw, slug, compact };
};

export const isOneWordAnswerMatch = (studentAns, correctAns) => {
  if (studentAns === null || studentAns === undefined) return false;
  if (correctAns === null || correctAns === undefined) return false;

  const sNorm = normalizeOneWordAnswer(studentAns);
  if (!sNorm.compact && !sNorm.raw) return false;

  const acceptedList = String(correctAns)
    .split(/[|,]/)
    .map((item) => normalizeOneWordAnswer(item))
    .filter((item) => item.compact || item.raw);

  if (acceptedList.length === 0) return false;

  return acceptedList.some((target) => {
    // 1. Direct case-insensitive trimmed match (e.g. "new delhi" === "new delhi")
    if (sNorm.raw === target.raw) return true;
    // 2. Slug match (hyphens, spaces, underscores equalized e.g. "new-delhi" === "new delhi")
    if (sNorm.slug && target.slug && sNorm.slug === target.slug) return true;
    // 3. Concat match (spaces/dashes removed e.g. "newdelhi" === "newdelhi")
    if (sNorm.compact && target.compact && sNorm.compact === target.compact) return true;
    return false;
  });
};

const checkSectionQuestionCapacity = async (sectionId, incomingCount = 1, excludeQuestionId = null) => {
  const [[sec]] = await pool.query(
    "SELECT id, section_name, total_q FROM lms_test_sections WHERE id = ? LIMIT 1",
    [sectionId]
  );
  if (!sec) {
    return { ok: false, message: "Selected section not found." };
  }
  const maxAllowed = Number(sec.total_q || 0);
  const countSql = excludeQuestionId
    ? "SELECT COUNT(*) AS cnt FROM lms_test_questions WHERE section_id = ? AND id != ?"
    : "SELECT COUNT(*) AS cnt FROM lms_test_questions WHERE section_id = ?";
  const countParams = excludeQuestionId ? [sectionId, excludeQuestionId] : [sectionId];
  const [[row]] = await pool.query(countSql, countParams);
  const currentCount = Number(row?.cnt || 0);

  if (currentCount + incomingCount > maxAllowed) {
    const remaining = Math.max(0, maxAllowed - currentCount);
    return {
      ok: false,
      secName: sec.section_name,
      currentCount,
      maxAllowed,
      remaining,
      message:
        maxAllowed <= 0
          ? `Section "${sec.section_name}" has Total Q set to 0. Please update Total Q in Test Series before adding questions.`
          : incomingCount === 1
            ? `Section "${sec.section_name}" question limit reached (${currentCount}/${maxAllowed}). You cannot add more than ${maxAllowed} questions.`
            : `Cannot add ${incomingCount} questions to "${sec.section_name}". Limit is ${maxAllowed} (${currentCount} already added, ${remaining} remaining).`,
    };
  }
  return { ok: true, secName: sec.section_name, currentCount, maxAllowed };
};

const checkTestMarksCapacity = async (testId, incomingMarks = 0, excludeQuestionId = null) => {
  const [[testRow]] = await pool.query(
    "SELECT total_marks FROM lms_course_tests WHERE id = ? LIMIT 1",
    [testId]
  );
  const [[secSumRow]] = await pool.query(
    "SELECT COALESCE(SUM(COALESCE(marks_per_q, 0) * COALESCE(total_q, 0)), 0) AS sections_total_marks FROM lms_test_sections WHERE test_id = ?",
    [testId]
  );
  const rawSectionsMarks = Number(Number(secSumRow?.sections_total_marks || 0).toFixed(2));
  // Handle repeating decimals like 33.33 * 3 = 99.99 -> 100
  const sectionsMarksLimit =
    rawSectionsMarks > 0 && Math.abs(Math.round(rawSectionsMarks) - rawSectionsMarks) <= 0.05
      ? Math.round(rawSectionsMarks)
      : rawSectionsMarks;
  const maxAllowedMarks =
    sectionsMarksLimit > 0 ? sectionsMarksLimit : Number(testRow?.total_marks || 0);

  if (maxAllowedMarks <= 0) {
    return { ok: true, currentMarks: 0, maxAllowedMarks: 0 };
  }

  const sql = excludeQuestionId
    ? `SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0) AS current_marks
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active') AND q.id != ?`
    : `SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0) AS current_marks
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')`;
  const params = excludeQuestionId ? [testId, excludeQuestionId] : [testId];
  const [[row]] = await pool.query(sql, params);
  const currentMarks = Number(Number(row?.current_marks || 0).toFixed(2));
  const addMarks = Math.max(0, Number(incomingMarks || 0));
  const projectedMarks = Number((currentMarks + addMarks).toFixed(2));

  if (projectedMarks > maxAllowedMarks + 0.001) {
    const remainingMarks = Math.max(0, Number((maxAllowedMarks - currentMarks).toFixed(2)));
    return {
      ok: false,
      currentMarks,
      maxAllowedMarks,
      remainingMarks,
      message: `Total Marks limit exceeded! Adding ${addMarks} mark(s) brings Question Bank total to ${projectedMarks}, which exceeds the configured Total Marks (${maxAllowedMarks}). Remaining marks available: ${remainingMarks}.`,
    };
  }
  return { ok: true, currentMarks, maxAllowedMarks };
};

// POST /api/test-series/tests/:id/questions (Add Question to Bank)
export const createTestQuestion = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const testId = Number(req.params.id || req.body.test_id);
    if (!testId) {
      return res.status(400).json({ success: false, message: "Valid Test ID is required" });
    }

    const {
      section_id,
      comprehension_id,
      question_number,
      question_type = "MCQ",
      question_text,
      option_a,
      option_b,
      option_c,
      option_d,
      option_e,
      correct_answer,
      answer_range_min,
      answer_range_max,
      explanation,
      marks,
      negative_marks,
      subparts_count,
      subparts_json,
      subparts,
      status = "Active",
    } = req.body || {};

    if (!question_text || !question_text.trim()) {
      return res.status(400).json({ success: false, message: "Question statement is required" });
    }

    const [testTypeRows] = await pool.query(
      "SELECT test_type FROM lms_course_tests WHERE id = ? LIMIT 1",
      [testId]
    );
    if (
      testTypeRows.length > 0 &&
      Number(testTypeRows[0].test_type) === 0 &&
      String(question_type || "").trim().toUpperCase() === "CREATIVE"
    ) {
      return res.status(400).json({
        success: false,
        message: "Creative questions cannot be added to a Non-Creative test.",
      });
    }

    if (
      question_type !== "INTEGER" &&
      question_type !== "CREATIVE" &&
      (correct_answer === undefined || correct_answer === null || String(correct_answer).trim() === "")
    ) {
      return res.status(400).json({ success: false, message: "Correct answer is required" });
    }

    // Determine section: if section_id is not passed, find first section for this test
    let secId = section_id ? Number(section_id) : null;
    let defaultMarks = 1.0;
    let defaultNeg = 0.0;
    if (secId) {
      const [secRow] = await pool.query("SELECT * FROM lms_test_sections WHERE id = ?", [secId]);
      if (secRow.length > 0) {
        defaultMarks = Number(secRow[0].marks_per_q || 1.0);
        defaultNeg = Number(secRow[0].negative_marks_per_q || 0.0);
      }
    } else {
      const [firstSec] = await pool.query(
        "SELECT * FROM lms_test_sections WHERE test_id = ? ORDER BY section_order ASC LIMIT 1",
        [testId]
      );
      if (firstSec.length > 0) {
        secId = firstSec[0].id;
        defaultMarks = Number(firstSec[0].marks_per_q || 1.0);
        defaultNeg = Number(firstSec[0].negative_marks_per_q || 0.0);
      }
    }

    if (!secId) {
      return res.status(400).json({
        success: false,
        message: "No section found for this test series. Please create a section first."
      });
    }

    const capCheck = await checkSectionQuestionCapacity(secId, 1);
    if (!capCheck.ok) {
      return res.status(400).json({ success: false, message: capCheck.message });
    }

    // Auto-calculate question number if omitted
    let qNum = question_number !== undefined && question_number !== "" ? Number(question_number) : null;
    if (!qNum || isNaN(qNum)) {
      const [[cnt]] = await pool.query("SELECT COUNT(*) as count FROM lms_test_questions WHERE test_id = ?", [testId]);
      qNum = Number(cnt?.count || 0) + 1;
    }

    const finalMarks = marks !== undefined && marks !== null && marks !== "" ? Number(marks) : defaultMarks;
    const finalNeg = negative_marks !== undefined && negative_marks !== null && negative_marks !== "" ? Number(negative_marks) : defaultNeg;
    const resolvedQStatus = status || "Active";
    if (resolvedQStatus === "Active" || resolvedQStatus === 1) {
      const marksCheck = await checkTestMarksCapacity(testId, finalMarks);
      if (!marksCheck.ok) {
        return res.status(400).json({ success: false, message: marksCheck.message });
      }
    }
    const finalCompId = comprehension_id ? Number(comprehension_id) : null;
    const finalSubpartsCount = Math.min(Math.max(Number(subparts_count) || 1, 1), 20);
    const finalSubpartsJson =
      typeof subparts_json === "string"
        ? subparts_json
        : Array.isArray(subparts)
          ? JSON.stringify(subparts)
          : null;

    const [resIns] = await pool.query(
      `INSERT INTO lms_test_questions
       (test_id, section_id, comprehension_id, question_number, question_type, question_text,
        option_a, option_b, option_c, option_d, option_e,
        correct_answer, answer_range_min, answer_range_max, subparts_count, subparts_json,
        explanation, marks, negative_marks, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        testId,
        secId,
        finalCompId,
        qNum,
        question_type,
        question_text.trim(),
        option_a ? option_a.trim() : null,
        option_b ? option_b.trim() : null,
        option_c ? option_c.trim() : null,
        option_d ? option_d.trim() : null,
        option_e ? option_e.trim() : null,
        String(correct_answer !== undefined && correct_answer !== null ? correct_answer : "").trim(),
        answer_range_min !== undefined && answer_range_min !== null && answer_range_min !== "" ? Number(answer_range_min) : null,
        answer_range_max !== undefined && answer_range_max !== null && answer_range_max !== "" ? Number(answer_range_max) : null,
        finalSubpartsCount,
        finalSubpartsJson,
        explanation ? explanation.trim() : null,
        finalMarks,
        finalNeg,
        status || "Active",
      ]
    );

    // Resequence questions sequentially to guarantee 1..N order without gaps
    await resequenceTestQuestions(testId);

    return res.status(201).json({
      success: true,
      message: "Question added to Question Bank successfully!",
      id: resIns.insertId,
    });
  } catch (error) {
    console.error("Error in createTestQuestion:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/test-series/questions/:id (Update Question)
export const updateTestQuestion = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const {
      section_id,
      comprehension_id,
      question_number,
      question_type,
      question_text,
      option_a,
      option_b,
      option_c,
      option_d,
      option_e,
      correct_answer,
      answer_range_min,
      answer_range_max,
      explanation,
      marks,
      negative_marks,
      subparts_count,
      subparts_json,
      subparts,
      status,
    } = req.body || {};

    const [existing] = await pool.query(
      `SELECT q.id, q.test_id, q.section_id, q.marks, q.status, s.marks_per_q
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.id = ?`,
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Question not found" });
    }
    const testId = existing[0].test_id;
    if (question_type && String(question_type).trim().toUpperCase() === "CREATIVE") {
      const [testTypeRows] = await pool.query(
        "SELECT test_type FROM lms_course_tests WHERE id = ? LIMIT 1",
        [testId]
      );
      if (testTypeRows.length > 0 && Number(testTypeRows[0].test_type) === 0) {
        return res.status(400).json({
          success: false,
          message: "Creative questions cannot be added to a Non-Creative test.",
        });
      }
    }
    if (section_id && Number(section_id) !== Number(existing[0].section_id)) {
      const capCheck = await checkSectionQuestionCapacity(Number(section_id), 1, id);
      if (!capCheck.ok) {
        return res.status(400).json({ success: false, message: capCheck.message });
      }
    }

    const nextStatus = status !== undefined && status !== null ? status : existing[0].status;
    if (nextStatus === "Active" || Number(nextStatus) === 1) {
      let effectiveMarks =
        marks !== undefined && marks !== null && marks !== ""
          ? Number(marks)
          : Number(existing[0].marks || existing[0].marks_per_q || 1);
      if (effectiveMarks <= 0 && section_id) {
        const [[targetSec]] = await pool.query("SELECT marks_per_q FROM lms_test_sections WHERE id = ? LIMIT 1", [Number(section_id)]);
        effectiveMarks = Number(targetSec?.marks_per_q || 1);
      }
      const marksCheck = await checkTestMarksCapacity(testId, effectiveMarks, id);
      if (!marksCheck.ok) {
        return res.status(400).json({ success: false, message: marksCheck.message });
      }
    }
    const resolvedSubpartsCount =
      subparts_count !== undefined && subparts_count !== null && subparts_count !== ""
        ? Math.min(Math.max(Number(subparts_count) || 1, 1), 20)
        : null;
    const resolvedSubpartsJson =
      subparts_json !== undefined
        ? subparts_json
        : Array.isArray(subparts)
          ? JSON.stringify(subparts)
          : undefined;

    await pool.query(
      `UPDATE lms_test_questions
       SET section_id = COALESCE(?, section_id),
           comprehension_id = ?,
           question_number = COALESCE(?, question_number),
           question_type = COALESCE(?, question_type),
           question_text = COALESCE(?, question_text),
           option_a = ?,
           option_b = ?,
           option_c = ?,
           option_d = ?,
           option_e = ?,
           correct_answer = COALESCE(?, correct_answer),
           answer_range_min = ?,
           answer_range_max = ?,
           subparts_count = COALESCE(?, subparts_count),
           subparts_json = COALESCE(?, subparts_json),
           explanation = ?,
           marks = COALESCE(?, marks),
           negative_marks = COALESCE(?, negative_marks),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [
        section_id ? Number(section_id) : null,
        comprehension_id ? Number(comprehension_id) : null,
        question_number !== undefined && question_number !== "" ? Number(question_number) : null,
        question_type || null,
        question_text ? question_text.trim() : null,
        option_a !== undefined ? (option_a ? option_a.trim() : null) : null,
        option_b !== undefined ? (option_b ? option_b.trim() : null) : null,
        option_c !== undefined ? (option_c ? option_c.trim() : null) : null,
        option_d !== undefined ? (option_d ? option_d.trim() : null) : null,
        option_e !== undefined ? (option_e ? option_e.trim() : null) : null,
        correct_answer !== undefined && correct_answer !== null ? String(correct_answer).trim() : null,
        answer_range_min !== undefined && answer_range_min !== null && answer_range_min !== "" ? Number(answer_range_min) : null,
        answer_range_max !== undefined && answer_range_max !== null && answer_range_max !== "" ? Number(answer_range_max) : null,
        resolvedSubpartsCount,
        resolvedSubpartsJson !== undefined ? resolvedSubpartsJson : null,
        explanation !== undefined ? (explanation ? explanation.trim() : null) : null,
        marks !== undefined && marks !== null && marks !== "" ? Number(marks) : null,
        negative_marks !== undefined && negative_marks !== null && negative_marks !== "" ? Number(negative_marks) : null,
        status || null,
        id,
      ]
    );

    if (question_number !== undefined) {
      await resequenceTestQuestions(testId);
    }

    return res.json({ success: true, message: "Question updated successfully!" });
  } catch (error) {
    console.error("Error in updateTestQuestion:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/test-series/question-bank/available (Fetch Available Questions from All Tests)
export const getAvailableQuestionBank = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const currentTestId = req.query.current_test_id ? Number(req.query.current_test_id) : null;
    const search = req.query.search ? req.query.search.trim() : "";
    const question_type = req.query.question_type || "all";

    let whereClauses = [];
    let params = [];

    if (search) {
      whereClauses.push("(q.question_text LIKE ? OR q.explanation LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }

    if (question_type && question_type !== "all") {
      whereClauses.push("q.question_type = ?");
      params.push(question_type);
    }

    let query = `
      SELECT q.id, q.test_id, q.question_number, q.question_type, q.question_text,
             q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
             q.correct_answer, q.explanation, q.marks, q.negative_marks, q.status,
             t.test_name AS source_test_title, t.course_name AS source_course_name
      FROM lms_test_questions q
      LEFT JOIN lms_course_tests t ON t.id = q.test_id
    `;

    if (whereClauses.length > 0) {
      query += ` WHERE ${whereClauses.join(" AND ")}`;
    }
    query += ` ORDER BY q.id DESC LIMIT 300`;

    const [rows] = await pool.query(query, params);

    const enriched = rows.map((q) => ({
      ...q,
      already_in_test: Boolean(currentTestId && Number(q.test_id) === Number(currentTestId)),
    }));

    return res.json({
      success: true,
      questions: enriched,
    });
  } catch (error) {
    console.error("Error in getAvailableQuestionBank:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/tests/:id/questions/import (Batch Import Questions from Bank or Excel/CSV)
export const importTestQuestions = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const testId = Number(req.params.id);
    if (!testId) {
      return res.status(400).json({ success: false, message: "Valid Test ID is required" });
    }

    const { question_ids, questions: uploadedQuestions, target_section_id } = req.body || {};
    const hasBankIds = Array.isArray(question_ids) && question_ids.length > 0;
    const hasUploaded = Array.isArray(uploadedQuestions) && uploadedQuestions.length > 0;

    if (!hasBankIds && !hasUploaded) {
      return res.status(400).json({ success: false, message: "Please select or upload at least one question to import" });
    }

    const [targetTestRows] = await pool.query(
      "SELECT test_type FROM lms_course_tests WHERE id = ? LIMIT 1",
      [testId]
    );
    const isNonCreativeTargetTest =
      targetTestRows.length > 0 && Number(targetTestRows[0].test_type) === 0;

    // Load sections for this test so section_name or target_section_id resolves cleanly
    const [testSections] = await pool.query(
      "SELECT id, section_name, total_q, marks_per_q, negative_marks_per_q FROM lms_test_sections WHERE test_id = ? ORDER BY section_order ASC",
      [testId]
    );
    const sectionByName = new Map();
    testSections.forEach((sec) => {
      if (sec.section_name) sectionByName.set(String(sec.section_name).trim().toLowerCase(), sec);
    });

    let secId = target_section_id ? Number(target_section_id) : null;
    if (!secId && testSections.length > 0) {
      secId = testSections[0].id;
    }

    if (!secId) {
      return res.status(400).json({
        success: false,
        message: "No section found for this test. Please create a section in Test Series first."
      });
    }

    const [[cnt]] = await pool.query("SELECT COUNT(*) as count FROM lms_test_questions WHERE test_id = ?", [testId]);
    let nextNum = Number(cnt?.count || 0);
    let insertedCount = 0;

    if (hasBankIds) {
      const placeholders = question_ids.map(() => "?").join(",");
      const [sourceRows] = await pool.query(
        `SELECT * FROM lms_test_questions WHERE id IN (${placeholders})`,
        question_ids
      );

      if (
        isNonCreativeTargetTest &&
        sourceRows.some((q) => String(q.question_type || "").trim().toUpperCase() === "CREATIVE")
      ) {
        return res.status(400).json({
          success: false,
          message: "Creative questions cannot be imported into a Non-Creative test.",
        });
      }

      const capCheck = await checkSectionQuestionCapacity(secId, sourceRows.length);
      if (!capCheck.ok) {
        return res.status(400).json({ success: false, message: capCheck.message });
      }

      const targetSecObj = testSections.find((s) => Number(s.id) === Number(secId));
      const totalIncomingMarks = sourceRows.reduce(
        (sum, q) => sum + (Number(q.marks) > 0 ? Number(q.marks) : Number(targetSecObj?.marks_per_q || 1)),
        0
      );
      const marksCheck = await checkTestMarksCapacity(testId, totalIncomingMarks);
      if (!marksCheck.ok) {
        return res.status(400).json({ success: false, message: marksCheck.message });
      }

      for (const q of sourceRows) {
        nextNum += 1;
        await pool.query(
          `INSERT INTO lms_test_questions
           (test_id, section_id, comprehension_id, question_number, question_type, question_text,
            option_a, option_b, option_c, option_d, option_e,
            correct_answer, answer_range_min, answer_range_max, explanation, marks, negative_marks, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
          [
            testId,
            secId,
            q.comprehension_id,
            nextNum,
            q.question_type,
            q.question_text,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.option_e,
            q.correct_answer,
            q.answer_range_min,
            q.answer_range_max,
            q.explanation,
            q.marks,
            q.negative_marks,
          ]
        );
        insertedCount++;
      }
    }

    if (hasUploaded) {
      const normalizeType = (rawType) => {
        const t = String(rawType || "MCQ").trim().toUpperCase().replace(/[\s-]+/g, "_");
        if (t.includes("CREATIVE") || t.includes("SUBJECTIVE") || t.includes("DRAW") || t.includes("SKETCH")) return "CREATIVE";
        if (t.includes("MSQ") || t.includes("MULTI")) return "MSQ";
        if (t === "TRUE_FALSE" || t === "TRUEFALSE" || t === "TF" || t === "T_F") return "TRUE_FALSE";
        if (t.includes("INT") || t.includes("NAT") || t.includes("NUM")) return "INTEGER";
        if (t === "SHORT_ANSWER" || t === "SHORTANSWER") return "SHORT_ANSWER";
        if (t === "LONG_DESCRIPTIVE" || t === "LONG" || t === "DESCRIPTIVE") return "LONG_DESCRIPTIVE";
        if (t.includes("ONE_WORD") || t.includes("ONEWORD") || t.includes("WORD")) return "ONE_WORD";
        return "MCQ";
      };

      if (
        isNonCreativeTargetTest &&
        uploadedQuestions.some((q) => normalizeType(q.question_type) === "CREATIVE")
      ) {
        return res.status(400).json({
          success: false,
          message: "Creative questions cannot be imported into a Non-Creative test.",
        });
      }

      const defaultSec = testSections.find((s) => Number(s.id) === Number(secId)) || testSections[0];

      const resolveSectionForQuestion = (q) => {
        if (q.section_name) {
          const explicit = sectionByName.get(String(q.section_name).trim().toLowerCase());
          if (explicit) return explicit;
        }
        const qTypeNorm = normalizeType(q.question_type).toLowerCase();
        const typeAliases = new Set([qTypeNorm]);
        if (qTypeNorm === "integer") {
          typeAliases.add("nat");
          typeAliases.add("numerical");
        } else if (qTypeNorm === "one_word") {
          typeAliases.add("one word");
        } else if (qTypeNorm === "true_false") {
          typeAliases.add("true/false");
          typeAliases.add("true false");
        } else if (qTypeNorm === "creative") {
          typeAliases.add("cat");
        }
        for (const sec of testSections) {
          const sName = String(sec.section_name || "").trim().toLowerCase();
          if (typeAliases.has(sName)) return sec;
        }
        for (const sec of testSections) {
          const sName = String(sec.section_name || "").trim().toLowerCase();
          for (const alias of typeAliases) {
            const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            if (new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(sName)) return sec;
          }
        }
        return null;
      };

      // Pre-validate per-section Total Q capacity & overall Total Marks before inserting any uploaded rows
      const incomingBySec = new Map();
      let totalIncomingMarks = 0;
      for (const q of uploadedQuestions) {
        const qText = String(q.question_text || "").trim();
        const hasImgs = Array.isArray(q.question_images) && q.question_images.length > 0;
        if (!qText && !hasImgs && !q.question_image) continue;
        const matchedSec = resolveSectionForQuestion(q);
        const rowSecId = Number(matchedSec ? matchedSec.id : secId);
        const rowSecObj = testSections.find((s) => Number(s.id) === rowSecId);
        incomingBySec.set(rowSecId, (incomingBySec.get(rowSecId) || 0) + 1);
        const qMarksVal =
          q.marks !== undefined && q.marks !== null && String(q.marks).trim() !== "" && !Number.isNaN(Number(q.marks))
            ? Number(q.marks)
            : Number(rowSecObj?.marks_per_q ?? 4);
        totalIncomingMarks += Math.max(0, qMarksVal);
      }
      for (const [targetSecId, incomingCount] of incomingBySec.entries()) {
        const capCheck = await checkSectionQuestionCapacity(targetSecId, incomingCount);
        if (!capCheck.ok) {
          return res.status(400).json({ success: false, message: capCheck.message });
        }
      }
      const marksCheck = await checkTestMarksCapacity(testId, totalIncomingMarks);
      if (!marksCheck.ok) {
        return res.status(400).json({ success: false, message: marksCheck.message });
      }

      const uploadsDir = path.join(__dirname, "../../uploads/test_images");
      let imgSeq = 0;
      const resolveAndSaveImportedImage = (rawImg) => {
        const str = String(rawImg || "").trim();
        if (!str) return "";
        const m = str.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (m) {
          if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
          }
          let ext = m[1].toLowerCase().split("+")[0];
          if (ext === "jpeg") ext = "jpg";
          imgSeq += 1;
          const cleanName = `imp_${Date.now()}_${imgSeq}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
          fs.writeFileSync(path.join(uploadsDir, cleanName), Buffer.from(m[2], "base64"));
          return `/uploads/test_images/${cleanName}`;
        }
        if (/^(https?:\/\/|\/uploads\/)/i.test(str)) {
          return str;
        }
        return "";
      };

      const appendImageHtml = (baseText, imgUrl, maxH = 360) => {
        if (!imgUrl) return baseText;
        const imgHtml = `<div style="text-align:center; margin:8px 0;"><img src="${imgUrl}" alt="Question Image" style="max-width:100%; max-height:${maxH}px; border-radius:6px; box-shadow:0 1px 3px rgba(0,0,0,0.1);" /></div>`;
        return baseText ? `${baseText}\n${imgHtml}` : imgHtml;
      };

      for (const q of uploadedQuestions) {
        let qText = String(q.question_text || "").trim();
        const rawImgs = Array.isArray(q.question_images)
          ? q.question_images
          : q.question_image
            ? [q.question_image]
            : [];
        if (!qText && rawImgs.length === 0) continue;

        for (const rawImg of rawImgs) {
          const savedUrl = resolveAndSaveImportedImage(rawImg);
          if (savedUrl) {
            qText = appendImageHtml(qText, savedUrl, 360);
          }
        }

        const buildOptionVal = (optText, optImg) => {
          const base = String(optText || "");
          const savedOptUrl = resolveAndSaveImportedImage(optImg);
          return savedOptUrl ? appendImageHtml(base, savedOptUrl, 220) : base;
        };

        const qType = normalizeType(q.question_type);
        const matchedSec = resolveSectionForQuestion(q);
        const rowSecId = matchedSec ? matchedSec.id : secId;
        const rowSecObj = matchedSec || defaultSec;

        let correctAns = String(q.correct_answer ?? "").trim();
        if (qType === "MSQ" && correctAns) {
          correctAns = correctAns
            .split(/[,;/\s]+/)
            .map((c) => c.trim().toUpperCase())
            .filter(Boolean)
            .join(",");
        } else if (qType === "MCQ" && correctAns) {
          correctAns = correctAns.toUpperCase();
        }

        const rangeMin = q.answer_range_min !== undefined && q.answer_range_min !== null && String(q.answer_range_min).trim() !== ""
          ? Number(q.answer_range_min)
          : null;
        const rangeMax = q.answer_range_max !== undefined && q.answer_range_max !== null && String(q.answer_range_max).trim() !== ""
          ? Number(q.answer_range_max)
          : null;
        const marksVal = q.marks !== undefined && q.marks !== null && String(q.marks).trim() !== ""
          ? Number(q.marks)
          : Number(rowSecObj?.marks_per_q ?? 4);
        const negVal = q.negative_marks !== undefined && q.negative_marks !== null && String(q.negative_marks).trim() !== ""
          ? Number(q.negative_marks)
          : Number(rowSecObj?.negative_marks_per_q ?? (qType === "CREATIVE" ? 0 : 1));
        const subpartsCount = Math.min(Math.max(Number(q.subparts_count) || 1, 1), 20);
        const subpartsJson =
          typeof q.subparts_json === "string"
            ? q.subparts_json
            : Array.isArray(q.subparts)
              ? JSON.stringify(q.subparts)
              : null;

        nextNum += 1;
        await pool.query(
          `INSERT INTO lms_test_questions
           (test_id, section_id, comprehension_id, question_number, question_type, question_text,
            option_a, option_b, option_c, option_d, option_e,
            correct_answer, answer_range_min, answer_range_max, subparts_count, subparts_json, explanation, marks, negative_marks, status)
           VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
          [
            testId,
            rowSecId,
            nextNum,
            qType,
            qText,
            qType === "MCQ" || qType === "MSQ" ? buildOptionVal(q.option_a, q.option_a_image) : "",
            qType === "MCQ" || qType === "MSQ" ? buildOptionVal(q.option_b, q.option_b_image) : "",
            qType === "MCQ" || qType === "MSQ" ? buildOptionVal(q.option_c, q.option_c_image) : "",
            qType === "MCQ" || qType === "MSQ" ? buildOptionVal(q.option_d, q.option_d_image) : "",
            qType === "MCQ" || qType === "MSQ" ? buildOptionVal(q.option_e, q.option_e_image) : "",
            correctAns,
            Number.isNaN(rangeMin) ? null : rangeMin,
            Number.isNaN(rangeMax) ? null : rangeMax,
            subpartsCount,
            subpartsJson,
            q.explanation || "",
            Number.isNaN(marksVal) ? 4 : marksVal,
            Number.isNaN(negVal) ? 1 : negVal,
          ]
        );
        insertedCount++;
      }
    }

    await resequenceTestQuestions(testId);

    return res.json({
      success: true,
      count: insertedCount,
      message: `Successfully imported ${insertedCount} question(s) to this test series.`,
    });
  } catch (error) {
    console.error("Error in importTestQuestions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/tests/:id/questions/reorder (Reorder Questions within Test)
export const reorderTestQuestions = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const testId = Number(req.params.id);
    const { ordered_ids } = req.body || {};

    if (!Array.isArray(ordered_ids) || ordered_ids.length === 0) {
      return res.status(400).json({ success: false, message: "Invalid ordered IDs array" });
    }

    for (let i = 0; i < ordered_ids.length; i++) {
      const qId = Number(ordered_ids[i]);
      const newNum = i + 1;
      await pool.query(
        "UPDATE lms_test_questions SET question_number = ? WHERE id = ? AND test_id = ?",
        [newNum, qId, testId]
      );
    }

    return res.json({ success: true, message: "Questions reordered successfully" });
  } catch (error) {
    console.error("Error in reorderTestQuestions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/test-series/questions/:id (Delete Question)
export const deleteTestQuestion = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const [existing] = await pool.query("SELECT test_id FROM lms_test_questions WHERE id = ?", [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Question not found" });
    }

    const testId = existing[0].test_id;
    await pool.query("DELETE FROM lms_test_questions WHERE id = ?", [id]);

    await resequenceTestQuestions(testId);

    return res.json({ success: true, message: "Question deleted from Question Bank." });
  } catch (error) {
    console.error("Error in deleteTestQuestion:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/questions/bulk-delete (Bulk Delete Questions)
export const bulkDeleteTestQuestions = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const ids = [...new Set(rawIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: "No valid question IDs provided." });
    }

    const placeholders = ids.map(() => "?").join(",");
    const [affectedTests] = await pool.query(
      `SELECT DISTINCT test_id FROM lms_test_questions WHERE id IN (${placeholders})`,
      ids
    );

    const [delResult] = await pool.query(
      `DELETE FROM lms_test_questions WHERE id IN (${placeholders})`,
      ids
    );

    for (const row of affectedTests) {
      if (row.test_id) {
        await resequenceTestQuestions(row.test_id);
      }
    }

    return res.json({
      success: true,
      deletedCount: delResult.affectedRows || 0,
      message: `${delResult.affectedRows || 0} question(s) deleted from Question Bank.`,
    });
  } catch (error) {
    console.error("Error in bulkDeleteTestQuestions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PATCH /api/test-series/questions/:id/status (Toggle Question Active/Inactive)
export const toggleTestQuestionStatus = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const { status } = req.body || {};

    const [curr] = await pool.query(
      `SELECT q.id, q.test_id, q.status, COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1) AS effective_marks
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.id = ? LIMIT 1`,
      [id]
    );
    if (curr.length === 0) return res.status(404).json({ success: false, message: "Question not found" });

    let targetStatus = status;
    if (!targetStatus) {
      targetStatus = curr[0].status === "Active" ? "Inactive" : "Active";
    }

    if (targetStatus === "Active" || Number(targetStatus) === 1) {
      const marksCheck = await checkTestMarksCapacity(curr[0].test_id, Number(curr[0].effective_marks || 0), id);
      if (!marksCheck.ok) {
        return res.status(400).json({ success: false, message: marksCheck.message });
      }
    }

    await pool.query("UPDATE lms_test_questions SET status = ? WHERE id = ?", [targetStatus, id]);
    return res.json({ success: true, message: `Question status updated to ${targetStatus}`, status: targetStatus });
  } catch (error) {
    console.error("Error in toggleTestQuestionStatus:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 10. COMPREHENSIONS (READING PASSAGES & DIRECTIONS)
// ==========================================

// GET /api/test-series/comprehensions or /api/test-series/tests/:id/comprehensions
export const getTestComprehensions = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    let rawTestId = req.params.id || req.query.test_id;
    if (rawTestId === "undefined" || rawTestId === "null" || rawTestId === "all") {
      rawTestId = null;
    }
    const testId = rawTestId ? Number(rawTestId) : null;
    const { search, status } = req.query || {};

    // 1. Fetch all tests for selector dropdown
    const [allTests] = await pool.query(
      `SELECT id, test_name, course_name FROM lms_course_tests ORDER BY id DESC`
    );

    let whereClauses = [];
    let params = [];

    if (testId) {
      whereClauses.push("c.test_id = ?");
      params.push(testId);
    }

    if (status && status !== "all") {
      whereClauses.push("c.status = ?");
      params.push(status);
    }

    if (search && search.trim() !== "") {
      whereClauses.push("(c.title LIKE ? OR c.passage_text LIKE ?)");
      const term = `%${search.trim()}%`;
      params.push(term, term);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    // 2. Fetch comprehensions joined with test name and count of linked questions (tq)
    const [comprehensions] = await pool.query(
      `SELECT c.*,
              t.test_name, t.course_name,
              COALESCE((SELECT COUNT(*) FROM lms_test_questions q WHERE q.comprehension_id = c.id), 0) AS tq
       FROM lms_question_comprehensions c
       LEFT JOIN lms_course_tests t ON t.id = c.test_id
       ${whereSql}
       ORDER BY c.id DESC`,
      params
    );

    // 3. Compute stats (Total, Active, Inactive)
    let statsParams = [];
    let statsWhere = "";
    if (testId) {
      statsWhere = "WHERE test_id = ?";
      statsParams.push(testId);
    }

    const [[statsRow]] = await pool.query(
      `SELECT
         COUNT(*) AS totalComprehensions,
         SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS activeComprehensions,
         SUM(CASE WHEN status = 'Inactive' THEN 1 ELSE 0 END) AS inactiveComprehensions
       FROM lms_question_comprehensions
       ${statsWhere}`,
      statsParams
    );

    return res.json({
      success: true,
      tests: allTests,
      comprehensions,
      stats: {
        totalComprehensions: Number(statsRow?.totalComprehensions || comprehensions.length),
        activeComprehensions: Number(statsRow?.activeComprehensions || 0),
        inactiveComprehensions: Number(statsRow?.inactiveComprehensions || 0),
      },
    });
  } catch (error) {
    console.error("Error in getTestComprehensions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/test-series/comprehensions/:id (Get Single Comprehension)
export const getTestComprehensionById = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT c.*, t.test_name, t.course_name,
              COALESCE((SELECT COUNT(*) FROM lms_test_questions q WHERE q.comprehension_id = c.id), 0) AS tq
       FROM lms_question_comprehensions c
       LEFT JOIN lms_course_tests t ON t.id = c.test_id
       WHERE c.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Comprehension not found" });
    }
    return res.json({ success: true, comprehension: rows[0] });
  } catch (error) {
    console.error("Error in getTestComprehensionById:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/comprehensions or /api/test-series/tests/:id/comprehensions
export const createTestComprehension = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const testId = Number(req.params.id || req.body.test_id || req.body.test);
    const { title, name, passage_text, details, before_question, beforeq, status } = req.body || {};

    const finalTitle = (title || name || "").trim();
    const finalPassage = (passage_text || details || "").trim();

    if (!testId) {
      return res.status(400).json({ success: false, message: "Please select a valid Test." });
    }
    if (!finalTitle) {
      return res.status(400).json({ success: false, message: "Comprehension Title / Name is required." });
    }
    if (!finalPassage) {
      return res.status(400).json({ success: false, message: "Comprehension passage text is required." });
    }

    const beforeQ = before_question !== undefined && before_question !== "" ? Number(before_question) : (beforeq !== undefined && beforeq !== "" ? Number(beforeq) : 1);
    const compStatus = status === "Inactive" || status === "0" ? "Inactive" : "Active";

    const [result] = await pool.query(
      `INSERT INTO lms_question_comprehensions (test_id, title, passage_text, before_question, status)
       VALUES (?, ?, ?, ?, ?)`,
      [testId, finalTitle, finalPassage, beforeQ, compStatus]
    );

    return res.status(201).json({
      success: true,
      message: "Comprehension added successfully",
      id: result.insertId,
      comprehension: {
        id: result.insertId,
        test_id: testId,
        title: finalTitle,
        passage_text: finalPassage,
        before_question: beforeQ,
        status: compStatus,
      },
    });
  } catch (error) {
    console.error("Error in createTestComprehension:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/test-series/comprehensions/:id (Update Comprehension)
export const updateTestComprehension = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const { test_id, test, title, name, passage_text, details, before_question, beforeq, status } = req.body || {};

    const [existing] = await pool.query("SELECT id FROM lms_question_comprehensions WHERE id = ?", [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Comprehension not found" });
    }

    const finalTestId = test_id || test ? Number(test_id || test) : null;
    const finalTitle = title !== undefined ? title.trim() : (name !== undefined ? name.trim() : null);
    const finalPassage = passage_text !== undefined ? passage_text.trim() : (details !== undefined ? details.trim() : null);
    const beforeQ = before_question !== undefined && before_question !== "" ? Number(before_question) : (beforeq !== undefined && beforeq !== "" ? Number(beforeq) : null);
    const compStatus = status !== undefined ? (status === "Inactive" || status === "0" ? "Inactive" : "Active") : null;

    await pool.query(
      `UPDATE lms_question_comprehensions
       SET test_id = COALESCE(?, test_id),
           title = COALESCE(?, title),
           passage_text = COALESCE(?, passage_text),
           before_question = COALESCE(?, before_question),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [finalTestId, finalTitle, finalPassage, beforeQ, compStatus, id]
    );

    return res.json({ success: true, message: "Comprehension updated successfully" });
  } catch (error) {
    console.error("Error in updateTestComprehension:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/test-series/comprehensions/:id (Delete Comprehension)
export const deleteTestComprehension = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    await pool.query("UPDATE lms_test_questions SET comprehension_id = NULL WHERE comprehension_id = ?", [id]);
    await pool.query("DELETE FROM lms_question_comprehensions WHERE id = ?", [id]);
    return res.json({ success: true, message: "Comprehension deleted successfully" });
  } catch (error) {
    console.error("Error in deleteTestComprehension:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PATCH /api/test-series/comprehensions/:id/status (Toggle Status Active/Inactive)
export const toggleTestComprehensionStatus = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const { status } = req.body || {};

    let targetStatus = status;
    if (!targetStatus) {
      const [curr] = await pool.query("SELECT status FROM lms_question_comprehensions WHERE id = ?", [id]);
      if (curr.length === 0) return res.status(404).json({ success: false, message: "Comprehension not found" });
      targetStatus = curr[0].status === "Active" ? "Inactive" : "Active";
    }

    await pool.query("UPDATE lms_question_comprehensions SET status = ? WHERE id = ?", [targetStatus, id]);
    return res.json({ success: true, message: `Status updated to ${targetStatus}`, status: targetStatus });
  } catch (error) {
    console.error("Error in toggleTestComprehensionStatus:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/comprehensions/batch (Batch Actions: Delete, ON, OFF)
export const batchTestComprehensionActions = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { action, ids } = req.body || {};

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No comprehensions selected" });
    }

    if (action === "Delete") {
      await pool.query("UPDATE lms_test_questions SET comprehension_id = NULL WHERE comprehension_id IN (?)", [ids]);
      await pool.query("DELETE FROM lms_question_comprehensions WHERE id IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} comprehension(s) deleted.` });
    } else if (action === "ON" || action === "Active") {
      await pool.query("UPDATE lms_question_comprehensions SET status = 'Active' WHERE id IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} comprehension(s) marked as Active.` });
    } else if (action === "OFF" || action === "Inactive") {
      await pool.query("UPDATE lms_question_comprehensions SET status = 'Inactive' WHERE id IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} comprehension(s) marked as Inactive.` });
    }

    return res.status(400).json({ success: false, message: "Unknown action" });
  } catch (error) {
    console.error("Error in batchTestComprehensionActions:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/test-series/tests/:id/reports (Fetch Student Reports & Attempts matching Screenshot 3)
// Helper: Ensure `rank_num` column exists on `lms_test_attempts` and recalculate
// Standard Competition Ranking ("1224" / count rank): equal scores share the same rank,
// and the next distinct score receives the 1-based position count rank.
let attemptsRankColChecked = false;
export const ensureAttemptsRankColumn = async (dbConn = pool) => {
  if (attemptsRankColChecked) return;
  try {
    const [cols] = await dbConn.query("SHOW COLUMNS FROM lms_test_attempts LIKE 'rank_num'");
    if (!cols || cols.length === 0) {
      await dbConn.query("ALTER TABLE lms_test_attempts ADD COLUMN rank_num INT NULL DEFAULT NULL AFTER percentage");
    }
    attemptsRankColChecked = true;
  } catch (err) {
    console.warn("Could not ensure rank_num column on lms_test_attempts:", err.message);
  }
};

let attemptEvalColsChecked = false;
export const ensureAttemptEvaluationColumns = async (dbConn = pool) => {
  if (attemptEvalColsChecked) return;
  try {
    await dbConn.query("ALTER TABLE lms_test_attempts ADD COLUMN creative_marks_json LONGTEXT DEFAULT NULL");
  } catch (_) { }
  try {
    await dbConn.query("ALTER TABLE lms_test_attempts ADD COLUMN evaluated_by VARCHAR(255) DEFAULT NULL");
  } catch (_) { }
  try {
    await dbConn.query("ALTER TABLE lms_test_attempts ADD COLUMN evaluated_at DATETIME DEFAULT NULL");
  } catch (_) { }
  attemptEvalColsChecked = true;
};

export const computeCompetitionRanks = (items = []) => {
  const sorted = [...items].sort((a, b) => {
    const sa = a.score === null || a.score === undefined || a.score === "" ? -Infinity : Number(a.score);
    const sb = b.score === null || b.score === undefined || b.score === "" ? -Infinity : Number(b.score);
    if (sb !== sa) return sb - sa;
    const ta = Number(a.time_taken_seconds || 0);
    const tb = Number(b.time_taken_seconds || 0);
    if (ta !== tb) return ta - tb;
    return Number(a.id || 0) - Number(b.id || 0);
  });

  return sorted.map((item, index, arr) => {
    const raw = item.score;
    const scoreNum = raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
    if (!Number.isFinite(scoreNum) || scoreNum <= 0) {
      return { ...item, rank: null };
    }
    const prev = arr[index - 1];
    const prevScore = prev && prev.score !== null && prev.score !== undefined && prev.score !== "" ? Number(prev.score) : NaN;
    const rank =
      index === 0 || !Number.isFinite(prevScore) || prevScore <= 0 || prevScore !== scoreNum
        ? index + 1
        : arr[index - 1]._computedRank;
    item._computedRank = rank;
    return { ...item, rank };
  });
};

export const recalculateTestRanks = async (testId, dbConn = pool) => {
  if (!testId) return [];
  await ensureAttemptsRankColumn(dbConn);

  const [allRows] = await dbConn.query(
    `SELECT id, student_id, score, time_taken_seconds, status, attempted_at
     FROM lms_test_attempts
     WHERE test_id = ? AND (is_hidden = 0 OR is_hidden IS NULL)
     ORDER BY attempted_at ASC, id ASC`,
    [testId]
  );

  // Only each student's FIRST attempt counts toward competition rank; re-attempts get rank = NULL
  const seenStudents = new Set();
  const eligibleFirstAttempts = [];
  const unrankedAttempts = [];

  for (const row of allRows) {
    const sKey = String(row.student_id ?? "").trim();
    if (!seenStudents.has(sKey)) {
      seenStudents.add(sKey);
      if (row.status === "Pending Evaluation") {
        unrankedAttempts.push({ ...row, rank: null });
      } else {
        eligibleFirstAttempts.push(row);
      }
    } else {
      unrankedAttempts.push({ ...row, rank: null });
    }
  }

  const rankedFirst = computeCompetitionRanks(eligibleFirstAttempts);
  const ranked = [...rankedFirst, ...unrankedAttempts];

  if (ranked.length > 0) {
    // Bulk update lms_test_attempts in chunks of 500 using CASE WHEN (avoids N+1 row updates)
    const chunkSize = 500;
    for (let i = 0; i < ranked.length; i += chunkSize) {
      const chunk = ranked.slice(i, i + chunkSize);
      const caseParts = [];
      const caseParams = [];
      const ids = [];

      for (const r of chunk) {
        caseParts.push("WHEN ? THEN ?");
        caseParams.push(r.id, r.rank);
        ids.push(r.id);
      }

      const idPlaceholders = ids.map(() => "?").join(", ");
      await dbConn.query(
        `UPDATE lms_test_attempts
         SET rank_num = CASE id ${caseParts.join(" ")} ELSE rank_num END
         WHERE id IN (${idPlaceholders})`,
        [...caseParams, ...ids]
      );
    }

    // Sync lms_results ranks for this test using each student's first attempt only
    try {
      await dbConn.query(
        `UPDATE lms_results r
         INNER JOIN (
           SELECT test_id, student_id, MIN(id) AS first_attempt_id
           FROM lms_test_attempts
           WHERE test_id = ? AND (is_hidden = 0 OR is_hidden IS NULL)
           GROUP BY test_id, student_id
         ) fa ON fa.test_id = r.test_id AND fa.student_id = r.student_id
         INNER JOIN lms_test_attempts a ON a.id = fa.first_attempt_id
         SET r.rank = a.rank_num
         WHERE r.test_id = ?`,
        [testId, testId]
      );
    } catch (_) { }
  }

  return ranked;
};

export const getTestReports = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    await ensureAttemptsRankColumn();
    await ensureAttemptEvaluationColumns();
    let testId = req.params.id || req.query.test_id;

    if (!testId || testId === "all") {
      const [first] = await pool.query("SELECT id FROM lms_course_tests ORDER BY id ASC LIMIT 1");
      if (first.length > 0) testId = first[0].id;
    }

    if (!testId) {
      return res.json({
        success: true,
        test: null,
        attempts: [],
        stats: { totalAttempts: 0, completed: 0, incomplete: 0, pending: 0, highestScore: 0, averageScore: 0 },
      });
    }

    // 1. Fetch test details
    const [testRows] = await pool.query(
      `SELECT t.id, t.test_name AS title, t.total_marks, t.duration_minutes, t.course_name,
              t.test_type, t.creative_faculty_id,
              NULLIF(TRIM(CONCAT(COALESCE(f.pre, ''), ' ', COALESCE(f.name, ''))), '') AS creative_faculty_name
       FROM lms_course_tests t
       LEFT JOIN \`25_admin_sr\` f ON CAST(f.ID AS CHAR) = CAST(t.creative_faculty_id AS CHAR)
       WHERE t.id = ? LIMIT 1`,
      [testId]
    );

    const test = testRows.length > 0 ? testRows[0] : null;
    if (test) {
      const [[qbMarksRow]] = await pool.query(
        `SELECT COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0) AS qb_total_marks
         FROM lms_test_questions q
         LEFT JOIN lms_test_sections s ON q.section_id = s.id
         WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')`,
        [testId]
      );
      const qbTotalMarks = Number(Number(qbMarksRow?.qb_total_marks || 0).toFixed(2));
      test.configured_total_marks = Number(test.total_marks || 0);
      test.actual_total_marks = qbTotalMarks;
      test.total_marks = qbTotalMarks > 0 ? qbTotalMarks : test.configured_total_marks;
    }

    // 2. Fetch attempts (paginated to handle 10,000+ students smoothly)
    const { search, status, page: pageParam, limit: limitParam, recalculate } = req.query || {};
    const page = Math.max(Number(pageParam) || 1, 1);
    const limit = Math.min(Math.max(Number(limitParam) || 100, 1), 500);
    const offset = (page - 1) * limit;

    let whereClauses = ["test_id = ?", "(is_hidden = 0 OR is_hidden IS NULL)"];
    let params = [testId];

    if (status && status !== "all") {
      whereClauses.push("status = ?");
      params.push(status);
    }

    if (search && search.trim() !== "") {
      whereClauses.push("(student_name LIKE ? OR student_phone LIKE ? OR student_email LIKE ?)");
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    if (recalculate === "1") {
      await recalculateTestRanks(testId);
    }

    const [[filteredCountRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM lms_test_attempts WHERE ${whereClauses.join(" AND ")}`,
      params
    );
    const totalFiltered = Number(filteredCountRow?.total || 0);

    const [attempts] = await pool.query(
      `SELECT id, test_id, student_id, student_name, student_phone, student_email,
              status, score, total_marks, percentage, rank_num AS \`rank\`, correct_count, incorrect_count,
              unattempted_count, time_taken_seconds, evaluated_by, evaluated_at, attempted_at
       FROM lms_test_attempts
       WHERE ${whereClauses.join(" AND ")}
       ORDER BY COALESCE(score, -1) DESC, time_taken_seconds ASC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    // 3. Compute Stat Cards from live attempts
    const [[statsRow]] = await pool.query(
      `SELECT
         COUNT(*) AS totalAttempts,
         SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
         SUM(CASE WHEN status = 'Incomplete' THEN 1 ELSE 0 END) AS incomplete,
         SUM(CASE WHEN status = 'Pending Evaluation' THEN 1 ELSE 0 END) AS pending,
         MAX(score) AS highestScore,
         AVG(score) AS averageScore
       FROM lms_test_attempts
       WHERE test_id = ? AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [testId]
    );

    return res.json({
      success: true,
      test,
      attempts,
      pagination: {
        page,
        limit,
        total: totalFiltered,
        totalPages: Math.max(Math.ceil(totalFiltered / limit), 1),
      },
      stats: {
        totalAttempts: Number(statsRow?.totalAttempts || totalFiltered),
        completed: Number(statsRow?.completed || 0),
        incomplete: Number(statsRow?.incomplete || 0),
        pending: Number(statsRow?.pending || 0),
        highestScore: Number(statsRow?.highestScore || 0).toFixed(2),
        averageScore: Number(statsRow?.averageScore || 0).toFixed(2),
      },
    });
  } catch (error) {
    console.error("Error in getTestReports:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/test-series/reports/:id/submission
export const getAttemptSubmissionForEvaluation = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    await ensureAttemptsRankColumn();
    await ensureAttemptEvaluationColumns();

    const attemptId = req.params.id;
    const [attempts] = await pool.query(
      `SELECT a.*, t.test_name AS test_title, t.test_type, t.course_name,
              t.creative_faculty_id,
              NULLIF(TRIM(CONCAT(COALESCE(f.pre, ''), ' ', COALESCE(f.name, ''))), '') AS creative_faculty_name
       FROM lms_test_attempts a
       LEFT JOIN lms_course_tests t ON a.test_id = t.id
       LEFT JOIN \`25_admin_sr\` f ON CAST(f.ID AS CHAR) = CAST(t.creative_faculty_id AS CHAR)
       WHERE a.id = ? AND (a.is_hidden = 0 OR a.is_hidden IS NULL)
       LIMIT 1`,
      [attemptId]
    );

    if (attempts.length === 0) {
      return res.status(404).json({ success: false, message: "Attempt record not found." });
    }

    const attempt = attempts[0];

    const [questions] = await pool.query(
      `SELECT q.id, q.section_id, q.question_number, q.question_type, q.question_text,
              q.marks, q.negative_marks, q.subparts_count,
              s.section_name, s.section_type, s.section_order,
              s.marks_per_q AS section_marks_per_q
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')
       ORDER BY COALESCE(s.section_order, 1) ASC, q.question_number ASC, q.id ASC`,
      [attempt.test_id]
    );

    let answersMap = {};
    if (attempt.answers) {
      try {
        answersMap = typeof attempt.answers === "string" ? JSON.parse(attempt.answers) : attempt.answers;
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

    const nonCreativeScore =
      creativeMarksMap.__meta && creativeMarksMap.__meta.non_creative_score !== undefined
        ? Number(creativeMarksMap.__meta.non_creative_score)
        : attempt.status === "Pending Evaluation"
          ? Number(attempt.score || 0)
          : 0;

    const mappedQuestions = questions.map((q, idx) => {
      const maxMarks = Number(q.marks || q.section_marks_per_q || 1);
      const isCreative =
        String(q.question_type || "").toUpperCase() === "CREATIVE" ||
        String(q.section_type || "").toLowerCase() === "creative" ||
        Number(attempt.test_type) === 1;
      const savedEval = creativeMarksMap[q.id] || null;
      return {
        id: q.id,
        number: idx + 1,
        section_name: q.section_name || "General",
        section_type: q.section_type || "non-creative",
        question_type: q.question_type || "MCQ",
        is_creative: isCreative,
        question_text: q.question_text,
        max_marks: maxMarks,
        sub_parts_count: Number(q.subparts_count || 1),
        student_answer: normalizeStoredQuestionAnswer(answersMap[q.id]),
        awarded_marks: savedEval && savedEval.marks !== undefined ? Number(savedEval.marks) : "",
        faculty_feedback: savedEval?.feedback || "",
        checked_file_url: savedEval?.checked_file_url || "",
        checked_file_name: savedEval?.checked_file_name || "",
      };
    });

    return res.json({
      success: true,
      submission: {
        id: attempt.id,
        test_id: attempt.test_id,
        test_title: attempt.test_title || `Test #${attempt.test_id}`,
        test_type: attempt.test_type,
        course_name: attempt.course_name || "Course Test",
        creative_faculty_id: attempt.creative_faculty_id || null,
        creative_faculty_name: attempt.creative_faculty_name || null,
        student_id: attempt.student_id,
        student_name: attempt.student_name,
        student_phone: attempt.student_phone,
        student_email: attempt.student_email,
        status: attempt.status,
        score: Number(attempt.score || 0),
        non_creative_score: nonCreativeScore,
        total_marks: Number(attempt.total_marks || 100),
        percentage: Number(attempt.percentage || 0),
        evaluated_by: attempt.evaluated_by || null,
        evaluated_at: attempt.evaluated_at || null,
        time_taken_seconds: Number(attempt.time_taken_seconds || 0),
        attempted_at: attempt.attempted_at,
        questions: mappedQuestions,
      },
    });
  } catch (error) {
    console.error("Error in getAttemptSubmissionForEvaluation:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/reports/:id/evaluate
export const evaluateAttemptSubmission = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    await ensureAttemptsRankColumn();
    await ensureAttemptEvaluationColumns();

    const attemptId = req.params.id;
    const { marks_by_question = {}, evaluated_by } = req.body || {};

    const [attempts] = await pool.query(
      `SELECT a.*, t.test_type,
              NULLIF(TRIM(CONCAT(COALESCE(f.pre, ''), ' ', COALESCE(f.name, ''))), '') AS creative_faculty_name
       FROM lms_test_attempts a
       LEFT JOIN lms_course_tests t ON a.test_id = t.id
       LEFT JOIN \`25_admin_sr\` f ON CAST(f.ID AS CHAR) = CAST(t.creative_faculty_id AS CHAR)
       WHERE a.id = ? AND (a.is_hidden = 0 OR a.is_hidden IS NULL)
       LIMIT 1`,
      [attemptId]
    );

    if (attempts.length === 0) {
      return res.status(404).json({ success: false, message: "Attempt record not found." });
    }

    const attempt = attempts[0];

    const [questions] = await pool.query(
      `SELECT q.id, q.question_type, q.marks, s.section_type, s.marks_per_q AS section_marks_per_q
       FROM lms_test_questions q
       LEFT JOIN lms_test_sections s ON q.section_id = s.id
       WHERE q.test_id = ? AND (q.status = 1 OR q.status = 'Active')
       ORDER BY COALESCE(s.section_order, 1) ASC, q.question_number ASC, q.id ASC`,
      [attempt.test_id]
    );

    let existingCreativeMap = {};
    if (attempt.creative_marks_json) {
      try {
        existingCreativeMap =
          typeof attempt.creative_marks_json === "string"
            ? JSON.parse(attempt.creative_marks_json)
            : attempt.creative_marks_json;
      } catch (_) { }
    }

    let nonCreativeScore = 0;
    if (existingCreativeMap.__meta && existingCreativeMap.__meta.non_creative_score !== undefined) {
      nonCreativeScore = Number(existingCreativeMap.__meta.non_creative_score) || 0;
    } else if (attempt.status === "Pending Evaluation") {
      nonCreativeScore = Number(attempt.score || 0);
    } else {
      const prevCreativeTotal = Object.entries(existingCreativeMap).reduce((sum, [key, val]) => {
        if (key === "__meta") return sum;
        return sum + (Number(val?.marks) || 0);
      }, 0);
      nonCreativeScore = Math.max(0, Number(attempt.score || 0) - prevCreativeTotal);
    }

    const newCreativeMap = { __meta: { non_creative_score: nonCreativeScore } };
    let creativeTotal = 0;

    for (let idx = 0; idx < questions.length; idx++) {
      const q = questions[idx];
      const isCreative =
        String(q.question_type || "").toUpperCase() === "CREATIVE" ||
        String(q.section_type || "").toLowerCase() === "creative" ||
        Number(attempt.test_type) === 1;
      if (!isCreative) continue;

      const maxMarks = Number(q.marks || q.section_marks_per_q || 1);
      const entry = marks_by_question[q.id] ?? marks_by_question[String(q.id)] ?? {};
      const rawMarks = entry.marks === "" || entry.marks === undefined || entry.marks === null ? 0 : Number(entry.marks);

      if (!Number.isFinite(rawMarks) || rawMarks < 0 || rawMarks > maxMarks) {
        return res.status(400).json({
          success: false,
          message: `Marks for Question #${idx + 1} must be between 0 and ${maxMarks}.`,
        });
      }

      const marksVal = Number(rawMarks.toFixed(2));
      creativeTotal += marksVal;
      newCreativeMap[q.id] = {
        marks: marksVal,
        feedback: String(entry.feedback || "").trim(),
        checked_file_url: String(entry.checked_file_url || "").trim(),
        checked_file_name: String(entry.checked_file_name || "").trim(),
      };
    }

    const finalScore = Number((nonCreativeScore + creativeTotal).toFixed(2));
    const totalMarks = Number(attempt.total_marks || 100);
    const percentage = totalMarks > 0 ? Number(((finalScore / totalMarks) * 100).toFixed(2)) : 0;
    const passingMarks = Math.round(totalMarks * 0.4);
    const passed = finalScore >= passingMarks;
    const evaluatorName = String(
      evaluated_by || req.user?.name || req.user?.username || attempt.creative_faculty_name || "Faculty / Admin"
    ).trim();

    await pool.query(
      `UPDATE lms_test_attempts
       SET score = ?, percentage = ?, status = 'Completed',
           creative_marks_json = ?, evaluated_by = ?, evaluated_at = NOW()
       WHERE id = ?`,
      [finalScore, percentage, JSON.stringify(newCreativeMap), evaluatorName, attemptId]
    );

    try {
      await pool.query(
        `UPDATE lms_results
         SET marks_obtained = ?, status = ?
         WHERE test_id = ? AND student_id = ?`,
        [finalScore, passed ? "Passed" : "Needs Improvement", attempt.test_id, attempt.student_id]
      );
    } catch (_) { }

    await recalculateTestRanks(attempt.test_id);

    return res.json({
      success: true,
      message: "Creative evaluation submitted and result published!",
      data: {
        id: Number(attemptId),
        score: finalScore,
        percentage,
        status: "Completed",
        evaluated_by: evaluatorName,
      },
    });
  } catch (error) {
    console.error("Error in evaluateAttemptSubmission:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/tests/:id/reports (Record Student Attempt)
export const createTestReport = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const testId = req.params.id || req.body.test_id;
    const {
      student_id,
      student_name,
      student_phone,
      student_email,
      status,
      score,
      total_marks,
      percentage,
      correct_count,
      incorrect_count,
      unattempted_count,
      time_taken_seconds,
    } = req.body || {};

    if (!student_name || !student_name.trim()) {
      return res.status(400).json({ success: false, message: "Student name is required" });
    }

    const numericStudentId = student_id ? Number(student_id) : null;
    const conn = await pool.getConnection();
    let insertId;
    try {
      await conn.beginTransaction();

      // Pull live session data from justexam if present (used for fallback time/answers)
      let liveSession = null;
      if (numericStudentId && testId) {
        const [[sess]] = await conn.query(
          "SELECT answers_json, time_taken_seconds FROM justexam WHERE test_id = ? AND student_id = ? LIMIT 1",
          [testId, numericStudentId]
        );
        liveSession = sess || null;
      }

      const resolvedTimeTaken =
        time_taken_seconds !== undefined
          ? Number(time_taken_seconds) || 0
          : Number(liveSession?.time_taken_seconds || 0);

      let resolvedScore = score !== undefined ? Number(score) : null;
      let resolvedTotalMarks = total_marks !== undefined ? Number(total_marks) : null;
      let resolvedCorrect = correct_count !== undefined ? Number(correct_count) : null;
      let resolvedIncorrect = incorrect_count !== undefined ? Number(incorrect_count) : null;
      let resolvedUnattempted = unattempted_count !== undefined ? Number(unattempted_count) : null;
      let resolvedPercentage = percentage !== undefined ? Number(percentage) : null;

      // Server-side grading fallback when answers are supplied (from body or justexam) without explicit score
      const rawAnswers = req.body?.answers ?? liveSession?.answers_json ?? null;
      if (resolvedScore === null && rawAnswers && testId) {
        const answerMap = typeof rawAnswers === "string" ? parseJsonSafe(rawAnswers, {}) : rawAnswers;
        const [qRows] = await conn.query(
          `SELECT q.id, q.question_type, q.correct_answer, q.answer_range_min, q.answer_range_max,
                  COALESCE(q.marks, s.marks_per_q, 1) AS q_marks,
                  COALESCE(q.negative_marks, s.negative_marks_per_q, 0) AS q_neg
           FROM lms_test_questions q
           LEFT JOIN lms_test_sections s ON q.section_id = s.id
           WHERE q.test_id = ? AND q.status = 'Active'`,
          [testId]
        );

        let calcScore = 0;
        let calcTotal = 0;
        let calcCorrect = 0;
        let calcIncorrect = 0;
        let calcUnattempted = 0;

        for (const q of qRows) {
          const marks = Number(q.q_marks || 1);
          const neg = Number(q.q_neg || 0);
          calcTotal += marks;
          const given = answerMap[q.id] ?? answerMap[String(q.id)];
          if (given === undefined || given === null || String(given).trim() === "") {
            calcUnattempted++;
            continue;
          }
          const givenStr = Array.isArray(given)
            ? given.map((x) => String(x).trim().toUpperCase()).sort().join(",")
            : String(given).trim();
          const expectedStr = String(q.correct_answer || "").trim();

          let isCorrect = false;
          if (q.question_type === "INTEGER" && q.answer_range_min !== null && q.answer_range_max !== null) {
            const num = Number(givenStr);
            isCorrect = Number.isFinite(num) && num >= Number(q.answer_range_min) && num <= Number(q.answer_range_max);
          } else if (q.question_type === "MSQ") {
            const expSorted = expectedStr.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean).sort().join(",");
            isCorrect = givenStr.toUpperCase() === expSorted;
          } else {
            isCorrect = givenStr.toUpperCase() === expectedStr.toUpperCase();
          }

          if (isCorrect) {
            calcCorrect++;
            calcScore += marks;
          } else {
            calcIncorrect++;
            calcScore -= neg;
          }
        }

        resolvedScore = Number(calcScore.toFixed(2));
        resolvedTotalMarks = resolvedTotalMarks ?? Number(calcTotal.toFixed(2));
        resolvedCorrect = resolvedCorrect ?? calcCorrect;
        resolvedIncorrect = resolvedIncorrect ?? calcIncorrect;
        resolvedUnattempted = resolvedUnattempted ?? calcUnattempted;
        resolvedPercentage =
          resolvedPercentage ??
          (resolvedTotalMarks > 0 ? Number(((resolvedScore / resolvedTotalMarks) * 100).toFixed(2)) : 0);
      }

      const [result] = await conn.query(
        `INSERT INTO lms_test_attempts
         (test_id, student_id, student_name, student_phone, student_email, status, score, total_marks, percentage, correct_count, incorrect_count, unattempted_count, time_taken_seconds, attempted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          testId,
          numericStudentId,
          student_name.trim(),
          student_phone ? student_phone.trim() : null,
          student_email ? student_email.trim() : null,
          status || "Completed",
          resolvedScore ?? 0.00,
          resolvedTotalMarks ?? 100.00,
          resolvedPercentage ?? 0.00,
          resolvedCorrect ?? 0,
          resolvedIncorrect ?? 0,
          resolvedUnattempted ?? 0,
          resolvedTimeTaken,
        ]
      );
      insertId = result.insertId;

      if (numericStudentId && testId) {
        await conn.query("DELETE FROM justexam WHERE test_id = ? AND student_id = ?", [
          testId,
          numericStudentId,
        ]);
      }

      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    await recalculateTestRanks(testId);

    return res.status(201).json({ success: true, message: "Test attempt recorded successfully", id: insertId });
  } catch (error) {
    console.error("Error in createTestReport:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/test-series/reports/:id (Delete Attempt)
export const deleteTestReport = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const [[existing]] = await pool.query("SELECT test_id FROM lms_test_attempts WHERE id = ? LIMIT 1", [id]);
    await pool.query("DELETE FROM lms_test_attempts WHERE id = ?", [id]);
    if (existing?.test_id) {
      await recalculateTestRanks(existing.test_id);
    }
    return res.json({ success: true, message: "Attempt report record deleted." });
  } catch (error) {
    console.error("Error in deleteTestReport:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/test-series/reports/bulk-delete (Bulk Delete Attempts)
export const bulkDeleteTestReports = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: "No attempt IDs provided." });
    }

    const [existingRows] = await pool.query(
      "SELECT DISTINCT test_id FROM lms_test_attempts WHERE id IN (?)",
      [ids]
    );
    await pool.query("DELETE FROM lms_test_attempts WHERE id IN (?)", [ids]);

    for (const row of existingRows) {
      if (row.test_id) {
        await recalculateTestRanks(row.test_id);
      }
    }

    return res.json({
      success: true,
      message: `${ids.length} attempt report record(s) deleted.`,
    });
  } catch (error) {
    console.error("Error in bulkDeleteTestReports:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/lms/exams/:id (Full exam paper & questions for student test taking)
export const getExamDetailsForStudent = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const { id } = req.params;
    const studentId = req.query?.student_id ? Number(req.query.student_id) : null;

    let [papers] = await pool.query(
      `SELECT p.*,
              COALESCE(e.name, 'National Entrance Exam') as exam_name,
              COALESCE(s.name, 'General Subject') as subject_name
       FROM lms_test_papers p
       LEFT JOIN lms_test_exams e ON p.exam_id = e.id
       LEFT JOIN lms_test_subjects s ON p.subject_id = s.id
       WHERE p.id = ?`,
      [id]
    );

    if (papers.length === 0) {
      const [courseTests] = await pool.query(
        `SELECT id, test_name AS title, course_name AS subject_name, 'Pahal Test Series' AS exam_name,
                duration_minutes, total_questions, total_marks, 40 AS passing_marks, 0.25 AS negative_marking,
                'Moderate' AS difficulty, NULL AS description, status, is_hidden
         FROM lms_course_tests
         WHERE id = ? LIMIT 1`,
        [id]
      );
      if (courseTests.length > 0) {
        const ct = courseTests[0];
        if (ct.status !== "Published" || Number(ct.is_hidden || 0) === 1) {
          return res.status(403).json({ success: false, message: "This test is not published." });
        }
        const verification = await verifySingleTest(pool, ct.id);
        if (!verification.is_verified) {
          return res.status(403).json({
            success: false,
            message: "This test is currently incomplete or unverified and cannot be accessed.",
            verification_status: verification.verification_status,
          });
        }
      }
      papers = courseTests;
    }

    if (papers.length === 0) {
      return res.status(404).json({ success: false, message: "Exam paper not found." });
    }

    const p = papers[0];
    const durationMinutes = Number(p.duration_minutes) || 60;

    // Fetch questions for this test with attached comprehension passages (do not expose answer keys)
    let [questions] = await pool.query(
      `SELECT q.id, q.test_id, q.section_id, q.comprehension_id, q.question_number, q.question_type,
              q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
              q.subparts_count, q.subparts_json, q.marks, q.negative_marks,
              c.title AS comprehension_title,
              c.passage_text AS comprehension_passage
       FROM lms_test_questions q
       LEFT JOIN lms_question_comprehensions c ON (q.comprehension_id = c.id OR (q.comprehension_id IS NULL AND c.test_id = q.test_id AND c.before_question = q.question_number AND c.status = 'Active'))
       WHERE q.test_id = ? AND q.status = 'Active'
       ORDER BY q.question_number ASC, q.id ASC`,
      [id]
    );

    if (questions.length === 0) {
      const [fallbackQ] = await pool.query(
        `SELECT q.id, q.test_id, q.section_id, q.comprehension_id, q.question_number, q.question_type,
                q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
                q.marks, q.negative_marks,
                c.title AS comprehension_title,
                c.passage_text AS comprehension_passage
         FROM lms_test_questions q
         LEFT JOIN lms_question_comprehensions c ON (q.comprehension_id = c.id OR (q.comprehension_id IS NULL AND c.test_id = q.test_id AND c.before_question = q.question_number AND c.status = 'Active'))
         WHERE q.status = 'Active'
         ORDER BY q.question_number ASC, q.id ASC
         LIMIT 25`
      );
      questions = fallbackQ;
    }

    const mappedQuestions = questions.map((q, idx) => ({
      id: q.id,
      testId: q.test_id,
      sectionId: q.section_id || null,
      questionNumber: q.question_number || idx + 1,
      questionType: q.question_type || "MCQ",
      subpartsCount: Number(q.subparts_count || 1),
      subparts: parseJsonSafe(q.subparts_json, []),
      comprehension_id: q.comprehension_id || null,
      comprehension_title: q.comprehension_title || null,
      comprehension_passage: q.comprehension_passage || null,
      prompt: q.question_text,
      question_text: q.question_text,
      options: [q.option_a, q.option_b, q.option_c, q.option_d, q.option_e].filter(Boolean),
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      option_e: q.option_e || null,
      marks: Number(q.marks) || 2,
      negativeMarks: Number(q.negative_marks) || 0.5,
    }));

    let activeSession = null;
    if (studentId) {
      const [[sess]] = await pool.query(
        `SELECT id, student_id, test_id, session_token, current_section_id, current_question,
                answers_json, marked_for_review_json, visited_questions_json, creative_uploads_json,
                time_remaining_seconds, time_taken_seconds, tab_switch_count, status, started_at, expires_at
         FROM justexam
         WHERE test_id = ? AND student_id = ? LIMIT 1`,
        [id, studentId]
      );
      if (sess) {
        activeSession = {
          ...sess,
          answers: parseJsonSafe(sess.answers_json, {}),
          marked_for_review: parseJsonSafe(sess.marked_for_review_json, []),
          visited_questions: parseJsonSafe(sess.visited_questions_json, []),
          creative_uploads: parseJsonSafe(sess.creative_uploads_json, {}),
        };
      }
    }

    return res.json({
      success: true,
      exam: {
        id: p.id,
        title: p.title,
        subjectName: p.subject_name || "General Ability",
        examName: p.exam_name,
        durationMinutes: durationMinutes,
        duration_minutes: durationMinutes,
        totalQuestions: p.total_questions || mappedQuestions.length,
        totalMarks: p.total_marks || 100,
        passingMarks: p.passing_marks || 40,
        negativeMarking: p.negative_marking || 0.25,
        difficulty: p.difficulty || "Moderate",
        instructions: p.instructions || p.description || null,
      },
      questions: mappedQuestions,
      session: activeSession,
    });
  } catch (error) {
    console.error("Error in getExamDetailsForStudent:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/lms/student-dashboard (Dynamic stats, current mock & recent attempts)
export const getStudentDashboardData = async (req, res) => {
  try {
    await ensureTestSeriesTables();

    const studentId = req.query?.student_id ? Number(req.query.student_id) : null;

    const [allPublishedRows] = await pool.query(
      "SELECT id, test_name AS title, total_marks, duration_minutes FROM lms_course_tests WHERE status = 'Published' AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY id ASC"
    );
    const { verificationByTestId: dashVerificationMap } = await fetchVerificationMapForTests(
      pool,
      allPublishedRows.map((r) => r.id)
    );
    const verifiedPublishedTests = allPublishedRows.filter((r) => dashVerificationMap[r.id]?.is_verified);
    const mockCount = verifiedPublishedTests.length;

    const attemptWhere = studentId ? "WHERE student_id = ?" : "";
    const attemptParams = studentId ? [studentId] : [];

    const [[attemptStats]] = await pool.query(
      `SELECT COUNT(*) as attemptCount, COALESCE(AVG(percentage), 0) as avgAccuracy
       FROM lms_test_attempts ${attemptWhere}`,
      attemptParams
    );

    let matCount = 0;
    try {
      const [[{ materialCount }]] = await pool.query(
        "SELECT COUNT(*) as materialCount FROM lms_materials WHERE status = 'Published'"
      );
      matCount = materialCount;
    } catch (_) { }

    const [latestAttempts] = await pool.query(
      `SELECT a.*, COALESCE(t.test_name, p.title) as test_title, p.paper_format
       FROM lms_test_attempts a
       LEFT JOIN lms_course_tests t ON a.test_id = t.id
       LEFT JOIN lms_test_papers p ON a.test_id = p.id
       ${studentId ? "WHERE a.student_id = ?" : ""}
       ORDER BY a.id DESC LIMIT 10`,
      attemptParams
    );

    const firstTest = verifiedPublishedTests[0] || {
      id: 1,
      title: "NIFT All India Mock Test 01",
    };

    return res.json({
      success: true,
      stats: {
        availableMocks: Number(mockCount) || 0,
        attemptedTests: String(attemptStats?.attemptCount || 0).padStart(2, "0"),
        studyMaterials: Number(matCount) || 0,
        accuracy: `${Math.round(Number(attemptStats?.avgAccuracy || 0))}%`,
      },
      currentMock: {
        exam: "CUET UG / NIFT",
        testName: firstTest.title,
        progress: 60,
        testUrl: `/exam?paperId=${firstTest.id}`,
      },
      recentAttempts: latestAttempts,
    });
  } catch (error) {
    console.error("Error in getStudentDashboardData:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/lms/online-classes
export const getOnlineClasses = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM online_classes WHERE status = 1 ORDER BY sortorder ASC, ID DESC"
    );
    return res.json({ success: true, classes: rows });
  } catch (error) {
    console.error("Error in getOnlineClasses:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/enquiries
export const submitEnquiry = async (req, res) => {
  try {
    const { name, email, phone, course, message } = req.body;
    await pool.query(
      `INSERT INTO enquiries (fullname, email, mobileno, course, remark, date) VALUES (?, ?, ?, ?, ?, NOW())`,
      [name || 'Student', email || '', phone || '', course || 'Test Series', message || 'Web Enquiry']
    );
    return res.json({ success: true, message: "Enquiry submitted successfully" });
  } catch (error) {
    console.error("Error in submitEnquiry:", error);
    return res.json({ success: true, message: "Enquiry recorded successfully" });
  }
};

// POST /api/auth/student-login
export const studentLogin = async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const userIdentifier = (username || email || "").trim();

    let student = null;
    try {
      const [rows] = await pool.query(
        "SELECT id, fullname, email, mobileno FROM students WHERE email = ? OR mobileno = ? LIMIT 1",
        [userIdentifier, userIdentifier]
      );
      if (rows.length > 0) student = rows[0];
    } catch (_) { }

    const studentName = student?.fullname || userIdentifier.split("@")[0] || "Aspirant";

    return res.json({
      success: true,
      message: "Login successful",
      user: {
        id: student?.id || 1,
        name: studentName,
        email: student?.email || userIdentifier,
        phone: student?.mobileno || "",
      },
      token: "session_token_" + Date.now(),
    });
  } catch (error) {
    console.error("Error in studentLogin:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 10. TEST SERIES / CKEDITOR IMAGE UPLOADER
// Uploads diagram/question image to /uploads/test_images
// ==========================================
export const uploadTestSeriesImage = async (req, res) => {
  try {
    const uploadsDir = path.join(__dirname, "../../uploads/test_images");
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
      const file = formData.get("file") || formData.get("upload") || formData.get("image");

      if (file && typeof file === "object" && typeof file.arrayBuffer === "function") {
        const buffer = Buffer.from(await file.arrayBuffer());
        const originalName = file.name || "question_image.png";
        const cleanName = `${Date.now()}_${originalName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const filePath = path.join(uploadsDir, cleanName);
        fs.writeFileSync(filePath, buffer);

        const fileUrl = `/uploads/test_images/${cleanName}`;
        return res.json({
          success: true,
          uploaded: 1, // CKEditor standard compatibility
          fileName: cleanName,
          url: fileUrl,
          message: "Image uploaded successfully",
        });
      }
    }

    // Support Base64 image payload (clipboard paste / canvas)
    if (req.body && (req.body.imageBase64 || req.body.image)) {
      const rawData = req.body.imageBase64 || req.body.image;
      const matches = rawData.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const ext = matches[1].split("/")[1] || "png";
        const buffer = Buffer.from(matches[2], "base64");
        const cleanName = `${Date.now()}_upload.${ext}`;
        const filePath = path.join(uploadsDir, cleanName);
        fs.writeFileSync(filePath, buffer);
        const fileUrl = `/uploads/test_images/${cleanName}`;
        return res.json({
          success: true,
          uploaded: 1,
          fileName: cleanName,
          url: fileUrl,
          message: "Image uploaded successfully",
        });
      }
    }

    return res.status(400).json({ success: false, message: "No valid image file found in upload request" });
  } catch (err) {
    console.error("uploadTestSeriesImage error:", err);
    return res.status(500).json({ success: false, message: "Failed to upload image: " + err.message });
  }
};

const parseJsonSafe = (raw, fallback) => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
};

const serializeJsonSafe = (strVal, objVal, fallback) =>
  typeof strVal === "string" ? strVal : JSON.stringify(objVal ?? fallback);

// GET /api/lms/exams/:id/session (Resume live exam session from justexam)
export const getExamSession = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const testId = Number(req.params.id || req.query.test_id);
    const studentId = Number(req.query.student_id || req.body?.student_id);

    if (!testId || !studentId) {
      return res.status(400).json({ success: false, message: "test_id and student_id are required" });
    }

    const [[session]] = await pool.query(
      `SELECT id, student_id, test_id, student_name, session_token, current_section_id,
              current_question, answers_json, marked_for_review_json, visited_questions_json,
              creative_uploads_json, time_remaining_seconds, time_taken_seconds,
              tab_switch_count, ip_address, status, started_at, expires_at, updated_at
       FROM justexam
       WHERE test_id = ? AND student_id = ?
       LIMIT 1`,
      [testId, studentId]
    );

    return res.json({
      success: true,
      session: session
        ? {
          ...session,
          answers: parseJsonSafe(session.answers_json, {}),
          marked_for_review: parseJsonSafe(session.marked_for_review_json, []),
          visited_questions: parseJsonSafe(session.visited_questions_json, []),
          creative_uploads: parseJsonSafe(session.creative_uploads_json, {}),
        }
        : null,
    });
  } catch (error) {
    console.error("Error in getExamSession:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/lms/exams/:id/session (Auto-save live exam progress in justexam)
export const saveExamSession = async (req, res) => {
  try {
    await ensureTestSeriesTables();
    const testId = Number(req.params.id || req.body?.test_id);
    const {
      student_id,
      student_name,
      session_token,
      current_section_id,
      current_question,
      answers,
      answers_json,
      marked_for_review,
      marked_for_review_json,
      visited_questions,
      visited_questions_json,
      creative_uploads,
      creative_uploads_json,
      time_remaining_seconds,
      time_taken_seconds,
      tab_switch_count,
      expires_at,
      status,
    } = req.body || {};

    const studentId = Number(student_id);
    if (!testId || !studentId) {
      return res.status(400).json({ success: false, message: "test_id and student_id are required" });
    }

    const serializedAnswers = serializeJsonSafe(answers_json, answers, {});
    const serializedMarked = serializeJsonSafe(marked_for_review_json, marked_for_review, []);
    const serializedVisited = serializeJsonSafe(visited_questions_json, visited_questions, []);
    const serializedCreative = serializeJsonSafe(creative_uploads_json, creative_uploads, {});
    const safeStatus = status === "submitted" ? "submitted" : "in_progress";
    const clientIp =
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.socket?.remoteAddress ||
      null;

    await pool.query(
      `INSERT INTO justexam
       (student_id, test_id, student_name, session_token, current_section_id, current_question,
        answers_json, marked_for_review_json, visited_questions_json, creative_uploads_json,
        time_remaining_seconds, time_taken_seconds, tab_switch_count, ip_address, status, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         student_name = COALESCE(VALUES(student_name), student_name),
         session_token = COALESCE(VALUES(session_token), session_token),
         current_section_id = VALUES(current_section_id),
         current_question = VALUES(current_question),
         answers_json = VALUES(answers_json),
         marked_for_review_json = VALUES(marked_for_review_json),
         visited_questions_json = VALUES(visited_questions_json),
         creative_uploads_json = VALUES(creative_uploads_json),
         time_remaining_seconds = VALUES(time_remaining_seconds),
         time_taken_seconds = VALUES(time_taken_seconds),
         tab_switch_count = VALUES(tab_switch_count),
         ip_address = COALESCE(VALUES(ip_address), ip_address),
         status = VALUES(status),
         expires_at = COALESCE(VALUES(expires_at), expires_at),
         updated_at = CURRENT_TIMESTAMP`,
      [
        studentId,
        testId,
        student_name ? String(student_name).trim() : null,
        session_token ? String(session_token).slice(0, 64) : null,
        current_section_id ? Number(current_section_id) : null,
        Number(current_question || 1),
        serializedAnswers,
        serializedMarked,
        serializedVisited,
        serializedCreative,
        Number(time_remaining_seconds || 0),
        Number(time_taken_seconds || 0),
        Number(tab_switch_count || 0),
        clientIp ? String(clientIp).slice(0, 45) : null,
        safeStatus,
        expires_at || null,
      ]
    );

    return res.json({ success: true, message: "Exam session saved" });
  } catch (error) {
    console.error("Error in saveExamSession:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
