import pool from "../config/db.js";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import {
  getUserContext,
  getLeadUserScope,
  getEnquiryUserScope,
  getStudentUserScope,
  getPerformanceUserScope,
} from "../utils/userContext.js";
import { resolveClassBatchesAndStudents } from "./liveClassesController.js";
import {
  signAndSetStudentCookie,
  createStudentImpersonationCode,
} from "../student/controllers/authController.js";

let studentExtendedColsEnsured = false;
export const ensureStudentExtendedCols = async () => {
  if (studentExtendedColsEnsured) return;
  const cols = [
    { name: "password", def: "VARCHAR(255) NULL DEFAULT NULL" },
    { name: "attendance_id", def: "VARCHAR(50) NULL DEFAULT NULL" },
    { name: "academic_session", def: "VARCHAR(50) NULL DEFAULT NULL" },
    { name: "gender", def: "VARCHAR(20) NULL DEFAULT NULL" },
    { name: "father_contact", def: "VARCHAR(30) NULL DEFAULT NULL" },
    { name: "mother_contact", def: "VARCHAR(30) NULL DEFAULT NULL" },
    { name: "address1", def: "TEXT NULL DEFAULT NULL" },
    { name: "address2", def: "TEXT NULL DEFAULT NULL" },
  ];
  for (const col of cols) {
    try {
      const [existing] = await pool.query(`SHOW COLUMNS FROM \`students\` LIKE ?`, [col.name]);
      if (!existing || existing.length === 0) {
        await pool.query(`ALTER TABLE \`students\` ADD COLUMN \`${col.name}\` ${col.def}`);
      }
    } catch (_) { }
  }
  // Remove legacy `address` column after preserving any non-empty values into `address1`
  try {
    const [addrCol] = await pool.query("SHOW COLUMNS FROM `students` LIKE 'address'");
    if (addrCol && addrCol.length > 0) {
      await pool.query(
        "UPDATE `students` SET `address1` = `address` WHERE (`address1` IS NULL OR TRIM(`address1`) = '') AND `address` IS NOT NULL AND TRIM(`address`) != ''"
      );
      await pool.query("ALTER TABLE `students` DROP COLUMN `address`");
    }
  } catch (dropErr) {
    console.warn("Could not drop legacy address column from students:", dropErr.message);
  }
  studentExtendedColsEnsured = true;
};

// GET /api/students
export const getStudents = async (req, res) => {
  try {
    await ensureStudentExtendedCols();
    const { search, course, branchid, status, startdate, enddate, page = 1, limit = 100 } = req.query;
    const userCtx = await getUserContext(req);

    let whereClauses = ["1=1", "(is_hidden = 0 OR is_hidden IS NULL)"];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause);
      params.push(...studentScope.params);
    }

    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("status = ?");
      params.push(Number(status));
    }
    if (branchid && branchid !== "all" && branchid !== "") {
      whereClauses.push("branchid = ?");
      params.push(branchid);
    }
    if (course && course !== "all" && course.trim() !== "") {
      const cTrim = course.trim();
      whereClauses.push(`(
        course = ? OR course LIKE ? OR ID IN (
          SELECT student_id FROM admissions WHERE (course = ? OR course LIKE ?) AND (is_hidden = 0 OR is_hidden IS NULL)
        )
      )`);
      params.push(cTrim, `%${cTrim}%`, cTrim, `%${cTrim}%`);
    }
    let isoStartDate = startdate;
    if (startdate && startdate.includes("-") && startdate.split("-")[0].length === 2) {
      const [d, m, y] = startdate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }
    let isoEndDate = enddate;
    if (enddate && enddate.includes("-") && enddate.split("-")[0].length === 2) {
      const [d, m, y] = enddate.split("-");
      isoEndDate = `${y}-${m}-${d}`;
    }

    const effectiveDateSql = `COALESCE(
      NULLIF(DATE(date), NULL),
      NULLIF(DATE(register_date), NULL),
      NULLIF(DATE(admission_date), NULL),
      NULLIF(STR_TO_DATE(SUBSTRING_INDEX(createdon, ',', 1), '%d/%m/%Y'), NULL),
      NULLIF(STR_TO_DATE(SUBSTRING_INDEX(createdon, ' ', 1), '%d/%m/%Y'), NULL),
      NULLIF(DATE(createdon), NULL)
    )`;

    if (isoStartDate && isoStartDate.trim() !== "") {
      whereClauses.push(`${effectiveDateSql} >= ?`);
      params.push(isoStartDate.trim());
    }
    if (isoEndDate && isoEndDate.trim() !== "") {
      whereClauses.push(`${effectiveDateSql} <= ?`);
      params.push(isoEndDate.trim());
    }
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(`(
        name LIKE ? OR contact LIKE ? OR email LIKE ? OR student_id LIKE ? OR attendance_id LIKE ? OR batchname LIKE ? OR course LIKE ? OR city LIKE ?
        OR ID IN (
          SELECT student_id FROM admissions 
          WHERE (course LIKE ? OR batch_name LIKE ? OR admission_no LIKE ?) AND (is_hidden = 0 OR is_hidden IS NULL)
        )
      )`);
      params.push(s, s, s, s, s, s, s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    const [countRows] = await pool.query(
      `SELECT COUNT(*) as total FROM students ${whereSql}`,
      params
    );
    const total = Number(countRows[0]?.total || 0);

    const fetchAll = String(limit).toLowerCase() === "all" || Number(limit) <= 0;
    const pageNum = Math.max(1, Number(page));
    const pageLimit = fetchAll ? Math.max(1, total) : Math.max(1, Number(limit));
    const offset = fetchAll ? 0 : (pageNum - 1) * pageLimit;

    const studentSelectSql = `SELECT ID, status, adminid, name, email, contact, batchid, branchid, acontact, gender, address1, address2, state, city, sessionid, createdon, father_name, mother_name, father_contact, mother_contact, dob, category, course, total_fee, discount, net_fee, paid_amount, payment_mode, transaction_id, admission_date, remarks, admission_type, pincode, school_college, counselor_id, student_id, attendance_id, academic_session, register_date, batchname, feetype, paymentstatus, date, amount, discount_reason FROM students ${whereSql} ORDER BY ID DESC`;
    const [students] = fetchAll
      ? await pool.query(studentSelectSql, params)
      : await pool.query(`${studentSelectSql} LIMIT ? OFFSET ?`, [...params, pageLimit, offset]);

    // If admissions table exists, enrich student entities with their separate course admissions
    try {
      const [admTable] = await pool.query("SHOW TABLES LIKE 'admissions'");
      if (admTable.length > 0 && students.length > 0) {
        const studentIds = students.map((s) => s.ID);
        const studentCodes = students
          .map((s) => String(s.student_id || "").trim())
          .filter((v) => v && v !== "0");
        const [admissionsList] = await pool.query(
          `SELECT id, admission_no, student_id, student_code, course, batch_name, total_fee, discount, net_fee, paid_amount, balance_fee, payment_status, payment_mode, remarks, admission_date, status
           FROM admissions 
           WHERE (student_id IN (?) OR student_code IN (?)) AND (is_hidden = 0 OR is_hidden IS NULL)
           ORDER BY id ASC`,
          [studentIds, studentCodes.length > 0 ? studentCodes : [-1]]
        );

        const admByStudent = new Map();
        const isValidKey = (val) => {
          const str = String(val ?? "").trim();
          return str !== "" && str !== "0" && str !== "null" && str !== "undefined";
        };
        admissionsList.forEach((a) => {
          const k1 = isValidKey(a.student_id) ? String(a.student_id).trim() : null;
          const k2 = isValidKey(a.student_code) ? String(a.student_code).trim() : null;
          if (k1) {
            if (!admByStudent.has(k1)) admByStudent.set(k1, []);
            admByStudent.get(k1).push(a);
          }
          if (k2 && k2 !== k1) {
            if (!admByStudent.has(k2)) admByStudent.set(k2, []);
            admByStudent.get(k2).push(a);
          }
        });

        students.forEach((s) => {
          const sIdKey = isValidKey(s.ID) ? String(s.ID).trim() : null;
          const sCodeKey = isValidKey(s.student_id) ? String(s.student_id).trim() : null;
          const byId = sIdKey ? admByStudent.get(sIdKey) || [] : [];
          const byCode = sCodeKey && sCodeKey !== sIdKey ? admByStudent.get(sCodeKey) || [] : [];
          const seenAdmIds = new Set();
          const matched = [];
          [...byId, ...byCode].forEach((a) => {
            if (!seenAdmIds.has(a.id)) {
              seenAdmIds.add(a.id);
              matched.push(a);
            }
          });
          if (matched.length > 0) {
            s.admissions = matched;
            const courseNames = [...new Set(matched.map((m) => m.course).filter((c) => c && c !== "0" && c.toLowerCase() !== "general design"))];
            const batchNames = [...new Set(matched.map((m) => m.batch_name).filter((b) => b && b !== "0" && b.toLowerCase() !== "general"))];
            if (courseNames.length > 0) {
              s.course = courseNames.join(", ");
            }
            if (batchNames.length > 0) {
              s.batchname = batchNames.join(", ");
            }
            const aggTotalFee = matched.reduce((sum, m) => sum + (parseFloat(m.total_fee) || 0), 0);
            const aggDiscount = matched.reduce((sum, m) => sum + (parseFloat(m.discount) || 0), 0);
            const aggNetFee = matched.reduce((sum, m) => sum + (parseFloat(m.net_fee) || 0), 0);
            const aggPaid = matched.reduce((sum, m) => sum + (parseFloat(m.paid_amount) || 0), 0);
            s.total_fee = String(aggTotalFee);
            s.discount = String(aggDiscount);
            s.net_fee = String(aggNetFee);
            s.paid_amount = String(aggPaid);
          }
        });
      }
    } catch (_err) {
      console.warn("Could not enrich students with admissions:", _err.message);
    }

    // Enrich students with branchname from branches table
    try {
      const [branchRows] = await pool.query("SELECT ID, branchname FROM branches");
      const branchById = new Map();
      const branchByLowerName = new Map();
      branchRows.forEach((b) => {
        const idStr = String(b.ID);
        const nameStr = String(b.branchname || "").trim();
        if (nameStr) {
          branchById.set(idStr, nameStr);
          branchByLowerName.set(nameStr.toLowerCase(), { id: idStr, name: nameStr });
        }
      });

      students.forEach((s) => {
        const rawBr = String(s.branchid || "").trim();
        if (!rawBr || rawBr === "0") {
          s.branchname = "";
          return;
        }
        if (branchById.has(rawBr)) {
          s.branchname = branchById.get(rawBr);
        } else if (branchByLowerName.has(rawBr.toLowerCase())) {
          const matchedBr = branchByLowerName.get(rawBr.toLowerCase());
          s.branchid = matchedBr.id;
          s.branchname = matchedBr.name;
        } else {
          s.branchname = rawBr;
        }
      });
    } catch (_brErr) {
      console.warn("Could not enrich students with branchname:", _brErr.message);
    }

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(total / pageLimit),
      students,
    });
  } catch (err) {
    console.error("getStudents error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students - Register New Student Profile ONLY
export const generateNextAttendanceId = async () => {
  try {
    const [col] = await pool.query("SHOW COLUMNS FROM `students` LIKE 'attendance_id'");
    if (!col || col.length === 0) {
      await pool.query("ALTER TABLE `students` ADD COLUMN `attendance_id` VARCHAR(50) NULL DEFAULT NULL");
    }
    const [rows] = await pool.query(
      "SELECT attendance_id FROM students WHERE attendance_id LIKE 'PD6000%'"
    );
    let maxNum = 1;
    for (const r of rows) {
      const suffix = String(r.attendance_id || "").replace(/^PD6000/i, "").trim();
      const parsed = parseInt(suffix, 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
    return `PD6000${String(maxNum + 1).padStart(3, "0")}`;
  } catch (err) {
    console.warn("generateNextAttendanceId warning:", err.message);
    return `PD6000${String(Math.floor(100 + Math.random() * 900))}`;
  }
};

export const getNextAttendanceId = async (req, res) => {
  try {
    const nextId = await generateNextAttendanceId();
    return res.json({ success: true, attendance_id: nextId });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createStudent = async (req, res) => {
  try {
    const {
      student_id,
      attendance_id,
      academic_session,
      gender,
      name,
      email,
      contact,
      address,
      address1,
      address2,
      father_name,
      mother_name,
      father_contact,
      mother_contact,
      dob,
      branchid,
      city,
      state,
      pincode,
      school_college,
      counselor_id,
      category,
      remarks,
      password,
      status = 1,
    } = req.body;

    const trimmedName = name ? String(name).trim() : "";
    const trimmedContact = contact ? String(contact).trim() : "";
    const trimmedEmail = email ? String(email).trim() : "";

    if (!trimmedName) {
      return res.status(400).json({ success: false, message: "Student Name is required" });
    }
    if (!trimmedContact) {
      return res.status(400).json({ success: false, message: "Phone / Mobile Number is required" });
    }

    // 1. Prevent duplicate student profile registration (verified by contact + name)
    const [existingStudent] = await pool.query(
      `SELECT ID, student_id, name, contact FROM students 
       WHERE contact = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [trimmedContact, trimmedName]
    );

    if (existingStudent.length > 0) {
      const match = existingStudent[0];
      return res.status(409).json({
        success: false,
        message: `Student profile for "${trimmedName}" (${trimmedContact}) already exists with Student ID #${match.student_id || match.ID}.`,
        studentId: match.ID,
        student_id: match.student_id,
      });
    }

    // 2. Generate canonical Student ID
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const randPart = String(Math.floor(100000 + Math.random() * 900000));
    const generatedId = student_id && String(student_id).trim() !== "" ? String(student_id).trim() : `${yy}${mm}${dd}${randPart}`;

    const sessionid = crypto.randomBytes(10).toString("hex");
    const todayStr = now.toISOString().slice(0, 10);
    const createdon = `${dd}/${mm}/${now.getFullYear()}, ${now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
    const defaultPasswordPlain = password && String(password).trim() !== "" ? String(password).trim() : trimmedContact;
    const hashedPassword = await bcrypt.hash(defaultPasswordPlain, 10);

    // Ensure extended registration columns & drop legacy address column on `students`
    await ensureStudentExtendedCols();

    const rawAttId = attendance_id ? String(attendance_id).trim() : "";
    const resolvedAttendanceId =
      rawAttId && rawAttId.toUpperCase() !== "PD6000"
        ? (rawAttId.toUpperCase().startsWith("PD6000") ? rawAttId : `PD6000${rawAttId}`)
        : await generateNextAttendanceId();
    const resolvedAddress1 =
      address1 !== undefined && address1 !== null && String(address1).trim() !== ""
        ? String(address1).trim()
        : (address ? String(address).trim() : "");

    // Resolve branchid & branchname if provided
    let resolvedBranchId = branchid ? String(branchid).trim() : "";
    let resolvedBranchName = "";
    if (resolvedBranchId && resolvedBranchId !== "0") {
      try {
        const [bRows] = await pool.query(
          "SELECT ID, branchname FROM branches WHERE CAST(ID AS CHAR) = ? OR LOWER(TRIM(branchname)) = LOWER(?) LIMIT 1",
          [resolvedBranchId, resolvedBranchId]
        );
        if (bRows.length > 0) {
          resolvedBranchId = String(bRows[0].ID);
          resolvedBranchName = String(bRows[0].branchname || "").trim();
        } else {
          resolvedBranchName = resolvedBranchId;
        }
      } catch (_) { }
    }

    // 3. Create ONLY student profile (zero course, zero batch, zero fees, no admission)
    const [insertResult] = await pool.query(
      `INSERT INTO students (
        student_id, attendance_id, academic_session, gender, name, email, contact, password,
        address1, address2, father_name, mother_name, father_contact, mother_contact, dob,
        course, batchname, batchid, branchid, city, state, pincode, school_college,
        counselor_id, category, remarks, total_fee, paid_amount, net_fee,
        discount, discount_reason, payment_mode, transaction_id, admission_date,
        register_date, date, status, sessionid, createdon, adminid, is_hidden
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '0', '0', '0', ?, ?, ?, ?, ?, ?, ?, ?, '0', '0', '0', '0', '', 'Cash', '', ?, ?, ?, ?, ?, ?, 1, 0)`,
      [
        generatedId,
        resolvedAttendanceId,
        academic_session ? String(academic_session).trim() : "2026-27",
        gender ? String(gender).trim() : "",
        trimmedName,
        trimmedEmail,
        trimmedContact,
        hashedPassword,
        resolvedAddress1,
        address2 ? String(address2).trim() : "",
        father_name ? String(father_name).trim() : "",
        mother_name ? String(mother_name).trim() : "",
        father_contact ? String(father_contact).trim() : "",
        mother_contact ? String(mother_contact).trim() : "",
        dob || "",
        resolvedBranchId,
        city || "Delhi",
        state || "Delhi",
        pincode || "",
        school_college || "",
        counselor_id || "1",
        category || "Website",
        remarks ? String(remarks).trim() : "",
        todayStr,
        todayStr,
        todayStr,
        status !== undefined ? Number(status) : 1,
        sessionid,
        createdon,
      ]
    );

    return res.json({
      success: true,
      message: `Student "${trimmedName}" registered successfully! Generated Student ID: #${generatedId}`,
      studentId: insertResult.insertId,
      student_id: generatedId,
      attendance_id: resolvedAttendanceId,
      branchid: resolvedBranchId,
      branchname: resolvedBranchName,
    });
  } catch (err) {
    console.error("createStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students/import
export const importStudents = async (req, res) => {
  try {
    const { students: importList } = req.body;
    if (!Array.isArray(importList) || importList.length === 0) {
      return res.status(400).json({ success: false, message: "No student records provided for import" });
    }

    let insertedCount = 0;
    let duplicateCount = 0;
    let skippedCount = 0;

    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const todayStr = now.toISOString().slice(0, 10);
    const createdon = `${dd}/${mm}/${now.getFullYear()}, ${now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

    for (const s of importList) {
      const name = (s.name || s.studentname || "").trim();
      const contact = (s.contact || s.phonenumber || "").trim();
      const email = (s.email || "").trim();

      if (!name && !contact && !email) {
        skippedCount++;
        continue;
      }

      // Generate a fresh unique student_id when not explicitly provided (duplicates are allowed & imported)
      let generatedId = (s.student_id || "").trim();
      if (!generatedId) {
        const randPart = String(Math.floor(100000 + Math.random() * 900000));
        generatedId = `${yy}${mm}${dd}${randPart}`;
      }

      // Profile-only import: never assign course/batch or create admissions
      const resolvedBatchId = "0";
      const resolvedBatchName = "0";
      const resolvedCourse = "0";

      const totalFee = parseFloat(s.total_fee) || 0;
      const discount = parseFloat(s.discount) || 0;
      const netFee = Math.max(0, totalFee - discount);
      const paidAmount = parseFloat(s.paid_amount) || 0;
      const sessionid = crypto.randomBytes(10).toString("hex");

      if (insertedCount === 0 && duplicateCount === 0 && skippedCount === 0) {
        await ensureStudentExtendedCols();
      }

      const impAttId = (s.attendance_id || "").trim() || await generateNextAttendanceId();
      const impAddr1 = (s.address1 || s.address || "").trim();
      const impAddr2 = (s.address2 || "").trim();

      const [insertResult] = await pool.query(
        `INSERT INTO students (
          student_id, attendance_id, academic_session, gender, name, email, contact,
          address1, address2, father_name, mother_name, father_contact, mother_contact,
          dob, course, batchname, batchid, branchid, city, state, pincode, school_college,
          counselor_id, category, remarks, total_fee, paid_amount, net_fee,
          discount, discount_reason, payment_mode, transaction_id, admission_date,
          register_date, date, status, sessionid, createdon, adminid
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          generatedId,
          impAttId,
          (s.academic_session || "").trim(),
          (s.gender || "").trim(),
          name,
          email,
          contact,
          impAddr1,
          impAddr2,
          s.father_name || "",
          s.mother_name || "",
          (s.father_contact || "").trim(),
          (s.mother_contact || "").trim(),
          s.dob || "",
          resolvedCourse,
          resolvedBatchName,
          resolvedBatchId,
          s.branchid || "",
          s.city || "",
          s.state || "",
          s.pincode || "",
          s.school_college || "",
          "1",
          "Bulk Import",
          s.remarks || "Imported via Student Bulk Import",
          String(totalFee),
          String(paidAmount),
          String(netFee),
          String(discount),
          "",
          s.payment_mode || "Cash",
          s.transaction_id || "",
          s.admission_date || todayStr,
          s.register_date || todayStr,
          todayStr,
          s.status !== undefined ? Number(s.status) : 1,
          sessionid,
          createdon,
          1,
        ]
      );

      // Profile-only import: do not create course_enrollments or admissions

      // If initial paid_amount provided, log into student_payments
      if (paidAmount > 0) {
        try {
          const receiptNo = `RCP-IMP-${Date.now().toString().slice(-5)}`;
          await pool.query(
            `INSERT INTO student_payments (student_id, student_name, receipt_no, amount, payment_mode, transaction_id, payment_date, remarks, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              insertResult.insertId,
              name,
              receiptNo,
              paidAmount,
              s.payment_mode || "Cash",
              `TXN-IMP-${insertResult.insertId}`,
              s.admission_date || todayStr,
              `Initial payment imported for ${resolvedCourse}`,
              "Success",
            ]
          );
        } catch (_) { }
      }

      insertedCount++;
    }

    return res.json({
      success: true,
      message: `Successfully imported ${insertedCount} student record${insertedCount === 1 ? "" : "s"}!${skippedCount > 0 ? ` (${skippedCount} invalid skipped)` : ""}`,
      inserted: insertedCount,
      duplicates: duplicateCount,
      skipped: skippedCount,
      total: importList.length,
    });
  } catch (err) {
    console.error("importStudents error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/students/:id/report - 360° Comprehensive Academic, Attendance & Financial Report
export const getStudentReport = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || String(id).trim() === "") {
      return res.status(400).json({ success: false, message: "Student ID parameter is required" });
    }

    const cleanId = String(id).trim();

    // 1. Fetch primary student record
    const [stuRows] = await pool.query(
      `SELECT * FROM students WHERE ID = ? OR student_id = ? LIMIT 1`,
      [cleanId, cleanId]
    );

    if (!stuRows || stuRows.length === 0) {
      return res.status(404).json({ success: false, message: "Student record not found" });
    }

    const student = stuRows[0];

    // 2. Fetch all admissions for this student from admissions table first
    let admissionsRecords = [];
    try {
      const [admTable] = await pool.query("SHOW TABLES LIKE 'admissions'");
      if (admTable.length > 0) {
        const [admRows] = await pool.query(
          `SELECT * FROM admissions 
           WHERE (student_id = ? OR student_code = ? OR (contact = ? AND LOWER(TRIM(student_name)) = LOWER(TRIM(?))))
             AND (is_hidden = 0 OR is_hidden IS NULL)
           ORDER BY id ASC`,
          [student.ID, student.student_id || "", student.contact || "", student.name || ""]
        );
        if (admRows && admRows.length > 0) {
          admissionsRecords = admRows;
        }
      }
    } catch (_) { }

    // Fetch all active (non-hidden) course enrollments for this student entity from legacy students table
    const [enrollments] = await pool.query(
      `SELECT * FROM students 
       WHERE (is_hidden = 0 OR is_hidden IS NULL)
         AND (
           (student_id = ? AND student_id IS NOT NULL AND student_id != '')
           OR (contact = ? AND contact IS NOT NULL AND contact != '' AND LOWER(TRIM(name)) = LOWER(TRIM(?)))
           OR ID = ?
         )
       ORDER BY ID ASC`,
      [student.student_id || "", student.contact || "", student.name || "", student.ID]
    );

    const activeEnrollments = enrollments.length > 0 ? enrollments : [student];

    // 3. Compute course breakdown & financial aggregates
    let totalFee = 0;
    let totalDiscount = 0;
    let totalNetFee = 0;
    let totalPaid = 0;

    const isValidBatchName = (name) => {
      if (!name) return false;
      const s = String(name).trim().toLowerCase();
      return s !== "" && s !== "0" && s !== "none" && s !== "null" && s !== "undefined" && s !== "general";
    };

    const isValidBatchId = (id) => {
      if (!id) return false;
      const s = String(id).trim();
      return s !== "" && s !== "0" && s !== "null" && s !== "undefined";
    };

    const isValidCourseName = (name) => {
      if (!name) return false;
      const s = String(name).trim().toLowerCase();
      return s !== "" && s !== "0" && s !== "none" && s !== "null" && s !== "undefined" && s !== "general design";
    };

    let courseBreakdown = [];

    if (admissionsRecords.length > 0) {
      const admIds = admissionsRecords.map((a) => a.id).filter(Boolean);
      const paymentSumMap = new Map();
      if (admIds.length > 0) {
        try {
          const [sumRows] = await pool.query(
            `SELECT admission_id, SUM(amount) AS total_paid
             FROM student_payments
             WHERE admission_id IN (?)
               AND (status = 'Success' OR status = '1' OR status = 'Verified')
               AND (is_hidden = 0 OR is_hidden IS NULL)
             GROUP BY admission_id`,
            [admIds]
          );
          (sumRows || []).forEach((r) => {
            paymentSumMap.set(Number(r.admission_id), Number(r.total_paid || 0));
          });
        } catch (_) { }
      }

      courseBreakdown = admissionsRecords.map((adm, idx) => {
        const fee = parseFloat(adm.total_fee) || 0;
        const addCharges = parseFloat(adm.additional_charges) || 0;
        const disc = parseFloat(adm.discount) || 0;
        const net = Math.max(0, fee + addCharges - disc);
        const paid = paymentSumMap.has(Number(adm.id))
          ? paymentSumMap.get(Number(adm.id))
          : (parseFloat(adm.paid_amount) || 0);
        const due = Math.max(0, net - paid);

        totalFee += fee;
        totalDiscount += disc;
        totalNetFee += net;
        totalPaid += paid;

        let ps = "Unpaid";
        if (net > 0 && paid >= net) ps = "Paid";
        else if (paid > 0 && due > 0) ps = "Partial";
        else if (net === 0 && paid === 0) ps = "Complimentary";

        return {
          id: adm.id,
          admission_id: adm.id,
          admission_no: adm.admission_no,
          course: isValidCourseName(adm.course) ? adm.course : "Enrolled Program",
          batchname: isValidBatchName(adm.batch_name) ? adm.batch_name : "-",
          batchid: adm.batch_id || null,
          total_fee: fee,
          additional_charges: addCharges,
          discount: disc,
          net_fee: net,
          paid_amount: paid,
          outstanding: due,
          paymentstatus: ps,
          admission_date: adm.admission_date || adm.created_at || "",
          remarks: adm.remarks || "",
        };
      });
    } else {
      // Fallback for students without admissions rows yet
      const validCourseEnrollments = activeEnrollments.filter(
        (e) => isValidCourseName(e.course) || isValidBatchName(e.batchname) || isValidBatchId(e.batchid) || (parseFloat(e.total_fee) || 0) > 0
      );

      courseBreakdown = validCourseEnrollments.map((e, idx) => {
        const fee = parseFloat(e.total_fee) || 0;
        const disc = parseFloat(e.discount) || 0;
        const net = Math.max(0, fee - disc);
        const paid = parseFloat(e.paid_amount) || 0;
        const due = Math.max(0, net - paid);

        totalFee += fee;
        totalDiscount += disc;
        totalNetFee += net;
        totalPaid += paid;

        let ps = "Unpaid";
        if (net > 0 && paid >= net) ps = "Paid";
        else if (paid > 0 && due > 0) ps = "Partial";
        else if (net === 0 && paid === 0) ps = "Complimentary";

        return {
          id: e.ID || idx + 1,
          course: isValidCourseName(e.course) ? e.course : "Enrolled Program",
          batchname: isValidBatchName(e.batchname) ? e.batchname : "-",
          batchid: isValidBatchId(e.batchid) ? e.batchid : null,
          total_fee: fee,
          discount: disc,
          net_fee: net,
          paid_amount: paid,
          outstanding: due,
          paymentstatus: ps,
          admission_date: e.admission_date || e.register_date || e.createdon || "",
        };
      });
    }

    const totalOutstanding = Math.max(0, totalNetFee - totalPaid);
    const collectionRate = totalNetFee > 0 ? Math.min(100, Math.round((totalPaid / totalNetFee) * 100)) : 100;
    let computedPaymentStatus = "Unpaid";
    if (totalNetFee > 0 && totalPaid >= totalNetFee) {
      computedPaymentStatus = "Paid";
    } else if (totalPaid > 0 && totalOutstanding > 0) {
      computedPaymentStatus = "Partial";
    } else if (totalNetFee === 0 && totalPaid === 0) {
      computedPaymentStatus = "Complimentary";
    }

    // 4. Batch details
    const batchNames = [...new Set(activeEnrollments.map((e) => e.batchname).filter(isValidBatchName))];
    const batchIds = [...new Set(activeEnrollments.map((e) => e.batchid).filter(isValidBatchId))];
    const studentDbIds = activeEnrollments.map((e) => e.ID);

    let batchDetails = [];
    if (batchIds.length > 0 || batchNames.length > 0) {
      const batchConditions = [];
      const batchParams = [];
      if (batchIds.length > 0) {
        batchConditions.push(`ID IN (?)`);
        batchParams.push(batchIds);
      }
      if (batchNames.length > 0) {
        batchConditions.push(`batchname IN (?)`);
        batchParams.push(batchNames);
      }
      const [bRows] = await pool.query(
        `SELECT * FROM batches WHERE (is_hidden = 0 OR is_hidden IS NULL) AND (${batchConditions.join(" OR ")})`,
        batchParams
      );
      batchDetails = bRows || [];
    }

    // Map batches for the modal (only enrollments with actual assigned batches)
    const enrollmentsWithBatches = activeEnrollments.filter(
      (e) => isValidBatchName(e.batchname) || isValidBatchId(e.batchid)
    );

    const mappedBatches = enrollmentsWithBatches
      .map((e, idx) => {
        const matchedBatch = batchDetails.find(
          (b) => String(b.ID) === String(e.batchid) || (b.batchname && b.batchname.trim().toLowerCase() === (e.batchname || "").trim().toLowerCase())
        );
        const bFee = parseFloat(e.total_fee) || 0;
        const bDisc = parseFloat(e.discount) || 0;
        const bNet = Math.max(0, bFee - bDisc);
        const bPaid = parseFloat(e.paid_amount) || 0;
        const bDue = Math.max(0, bNet - bPaid);
        const batchName = matchedBatch?.batchname || (isValidBatchName(e.batchname) ? e.batchname : "");
        const batchId = matchedBatch?.ID || (isValidBatchId(e.batchid) ? e.batchid : null);

        return {
          ID: batchId || matchedBatch?.ID || 100 + idx,
          batchname: batchName,
          coursename: matchedBatch?.package || (isValidCourseName(e.course) ? e.course : "Design Program"),
          faculty: matchedBatch?.faculty || "Faculty Mentor",
          center_name: matchedBatch?.center_name || "Main Campus",
          batch_type: matchedBatch?.batch_type || "Regular Program",
          year: matchedBatch?.year || "2026-27",
          timings: matchedBatch?.batch_time || "10:00 AM - 01:00 PM",
          status: matchedBatch ? matchedBatch.status : (e.status ?? 1),
          total_fee: bFee,
          discount: bDisc,
          net_fee: bNet,
          paid_amount: bPaid,
          outstanding: bDue,
        };
      })
      .filter((b) => isValidBatchName(b.batchname) || isValidBatchId(b.ID));

    // 5. Query Real LMS Attendance records
    let attRows = [];
    try {
      const [att] = await pool.query(
        `SELECT a.*, 
                tlc.title as tlc_title, tlc.crm_teacher_id as tlc_teacher, tlc.start_time as tlc_start_time, tlc.status as tlc_status,
                oc.classname as oc_title, oc.faculty as oc_faculty, oc.startdate as oc_startdate, oc.classstatus as oc_status
         FROM lms_attendance a
         LEFT JOIN tutorarc_live_class tlc ON (a.class_id = tlc.id OR a.class_id = tlc.session_id)
         LEFT JOIN online_classes oc ON (a.class_id = oc.ID OR a.class_id = oc.sessionid)
         WHERE a.student_id IN (?)
            OR (LOWER(TRIM(a.student_name)) = LOWER(TRIM(?)) AND (a.batch_id IN (?) OR a.batch_id IS NULL))
         ORDER BY a.class_date DESC, a.id DESC`,
        [
          studentDbIds.length > 0 ? studentDbIds : [0],
          student.name || "",
          batchIds.length > 0 ? batchIds : [0],
        ]
      );
      attRows = att || [];
    } catch (_attErr) {
      console.warn("lms_attendance query failed:", _attErr?.message);
    }

    // 6. Query all classes for enrolled batches, courses and attendance links
    const classMap = new Map();
    const attClassIds = attRows.map((a) => a.class_id).filter(Boolean);

    const parseBatchTokens = (rawBatch) => {
      if (!rawBatch) return [];
      let items = [];
      if (Array.isArray(rawBatch)) items = rawBatch;
      else if (typeof rawBatch === "string") {
        const trimmed = rawBatch.trim();
        if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
          try { items = JSON.parse(trimmed); } catch (_) { items = trimmed.slice(1, -1).split(","); }
        } else { items = trimmed.split(","); }
      } else { items = [String(rawBatch)]; }
      return items
        .map((i) => typeof i === "object" && i !== null ? (i.batchname || i.name || i.value || String(i.ID || "")) : String(i))
        .map((s) => s.replace(/^#/, "").trim().toLowerCase())
        .filter(Boolean);
    };

    // Fetch all courses to map IDs and course names accurately
    const [allCourses] = await pool.query("SELECT ID, coursename FROM course");
    const courseIdToName = new Map();
    const courseNameToId = new Map();
    (allCourses || []).forEach((c) => {
      if (c.ID && c.coursename) {
        const cNameLower = c.coursename.trim().toLowerCase();
        courseIdToName.set(String(c.ID), cNameLower);
        courseNameToId.set(cNameLower, String(c.ID));
      }
    });

    const studentBatchIds = new Set(
      [
        ...activeEnrollments.map((e) => String(e.batchid || "").trim()).filter(isValidBatchId),
        ...batchDetails.map((b) => String(b.ID || "").trim()).filter(isValidBatchId),
        ...batchDetails.map((b) => String(b.batch_id || "").trim()).filter(isValidBatchId),
      ].map((s) => s.toLowerCase())
    );

    const studentBatchNames = new Set(
      [
        ...activeEnrollments.map((e) => (e.batchname || "").trim()).filter(isValidBatchName),
        ...batchDetails.map((b) => (b.batchname || "").trim()).filter(isValidBatchName),
      ].map((s) => s.toLowerCase())
    );

    const studentCourses = new Set();
    activeEnrollments.forEach((e) => {
      if (isValidCourseName(e.course)) {
        const cLower = e.course.trim().toLowerCase();
        studentCourses.add(cLower);
        if (courseIdToName.has(cLower)) studentCourses.add(courseIdToName.get(cLower));
        if (courseNameToId.has(cLower)) studentCourses.add(courseNameToId.get(cLower));
      }
    });

    batchDetails.forEach((b) => {
      if (isValidCourseName(b.package)) {
        const pkgLower = b.package.trim().toLowerCase();
        studentCourses.add(pkgLower);
        if (courseIdToName.has(pkgLower)) studentCourses.add(courseIdToName.get(pkgLower));
        if (courseNameToId.has(pkgLower)) studentCourses.add(courseNameToId.get(pkgLower));
      }
      if (b.course && isValidCourseName(b.course)) {
        const bCourseStr = String(b.course).trim().toLowerCase();
        studentCourses.add(bCourseStr);
        if (courseIdToName.has(bCourseStr)) studentCourses.add(courseIdToName.get(bCourseStr));
      }
    });

    // Also check course_enrollments table
    try {
      const [ceRows] = await pool.query(
        "SELECT ce.*, c.coursename, b.batchname FROM course_enrollments ce LEFT JOIN course c ON ce.course_id = c.ID LEFT JOIN batches b ON ce.batch_id = b.ID WHERE ce.student_id IN (?)",
        [studentDbIds.length > 0 ? studentDbIds : [0]]
      );
      (ceRows || []).forEach((ce) => {
        if (ce.batch_id) studentBatchIds.add(String(ce.batch_id).toLowerCase());
        if (ce.batchname) studentBatchNames.add(ce.batchname.trim().toLowerCase());
        if (ce.course_id) {
          studentCourses.add(String(ce.course_id).toLowerCase());
          if (courseIdToName.has(String(ce.course_id))) studentCourses.add(courseIdToName.get(String(ce.course_id)));
        }
        if (ce.coursename) {
          studentCourses.add(ce.coursename.trim().toLowerCase());
        }
      });
    } catch (_) { }

    // Batch course lookup helper for matching classes
    const [allBatchesForClasses] = await pool.query("SELECT ID, batchname, course, package, batch_id FROM batches");
    const batchCourseMap = new Map();
    (allBatchesForClasses || []).forEach((b) => {
      const bCourseNames = [];
      if (b.package) bCourseNames.push(b.package.trim().toLowerCase());
      if (b.course && courseIdToName.has(String(b.course))) {
        bCourseNames.push(courseIdToName.get(String(b.course)));
      }
      if (b.ID) batchCourseMap.set(String(b.ID).toLowerCase(), bCourseNames);
      if (b.batchname) batchCourseMap.set(b.batchname.trim().toLowerCase(), bCourseNames);
      if (b.batch_id) batchCourseMap.set(b.batch_id.trim().toLowerCase(), bCourseNames);
    });

    const doesClassBelongToStudent = (classBatchRaw, classCourseRaw, classId, classSessionId) => {
      // 1. If student was explicitly recorded in attendance for this class, always include
      if (attClassIds.some((id) => String(id) === String(classId) || (classSessionId && String(id) === String(classSessionId)))) {
        return true;
      }

      const classTokens = parseBatchTokens(classBatchRaw);

      // 2. Batch check FIRST: If class has assigned batches, verify student belongs to any of those batches
      if (classTokens.length > 0) {
        const batchMatches = classTokens.some((token) => {
          if (studentBatchIds.has(token) || studentBatchNames.has(token)) return true;
          for (const sName of studentBatchNames) {
            if (token.includes(sName) || sName.includes(token)) return true;
          }
          return false;
        });
        if (batchMatches) return true;
      }

      // 3. Determine candidate course(s) for the class
      const classCourseCandidates = new Set();
      if (classCourseRaw && classCourseRaw.trim()) {
        const rawC = classCourseRaw.trim().toLowerCase();
        classCourseCandidates.add(rawC);
        if (courseIdToName.has(rawC)) classCourseCandidates.add(courseIdToName.get(rawC));
        if (courseNameToId.has(rawC)) classCourseCandidates.add(courseNameToId.get(rawC));
      }
      classTokens.forEach((token) => {
        const mappedCourses = batchCourseMap.get(token);
        if (mappedCourses && mappedCourses.length > 0) {
          mappedCourses.forEach((c) => classCourseCandidates.add(c));
        }
      });

      // 4. Course match check: when class is for a course or student's enrolled course matches
      if (classCourseCandidates.size > 0 && studentCourses.size > 0) {
        for (const cc of classCourseCandidates) {
          if (studentCourses.has(cc)) return true;
          for (const sc of studentCourses) {
            if (cc.includes(sc) || sc.includes(cc)) return true;
          }
        }
      }

      return false;
    };

    // A. Query tutorarc_live_class (Live Whiteboard Classes)
    try {
      const [tlcRows] = await pool.query("SELECT * FROM tutorarc_live_class ORDER BY start_time DESC LIMIT 200");
      (tlcRows || []).forEach((c) => {
        if (!doesClassBelongToStudent(c.batch_name, c.crm_class_id, c.id, c.session_id)) {
          return;
        }
        const sDate = c.start_time ? new Date(c.start_time).toISOString().slice(0, 10) : "";
        const sTime = c.start_time
          ? new Date(c.start_time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
          : "10:00 AM";
        const dur = c.duration_minutes || 60;
        const key = c.session_id || `tlc-${c.id}`;
        classMap.set(key, {
          ID: c.id,
          session_id: c.session_id,
          classname: c.title,
          topic: c.title,
          faculty: c.crm_teacher_id || "Faculty Mentor",
          class_date: sDate,
          sessiontime: `${sTime} (${dur} mins)`,
          classstatus: c.status === "in_progress" ? "Live" : c.status === "completed" ? "Completed" : "Scheduled",
          rawStatus: c.status,
          source: "live_class",
        });
      });
    } catch (_tlcErr) {
      console.warn("tutorarc_live_class query error:", _tlcErr?.message);
    }

    // B. Query online_classes
    try {
      const [ocRows] = await pool.query(
        "SELECT * FROM online_classes WHERE (status != 0 OR status IS NULL) ORDER BY startdate DESC LIMIT 200"
      );
      (ocRows || []).forEach((c) => {
        if (!doesClassBelongToStudent(c.batchlist, c.classname, c.ID, c.sessionid)) {
          return;
        }
        const key = c.sessionid || `oc-${c.ID}`;
        if (!classMap.has(key)) {
          classMap.set(key, {
            ID: c.ID,
            session_id: c.sessionid,
            classname: c.classname,
            topic: c.classname,
            faculty: c.faculty || "Faculty Mentor",
            class_date: c.startdate ? String(c.startdate).slice(0, 10) : "",
            sessiontime: c.starttime ? `${c.starttime} - ${c.endtime || "TBD"}` : "Regular Slot",
            classstatus: c.classstatus || "Scheduled",
            rawStatus: c.classstatus === "Live" ? "in_progress" : c.classstatus === "Completed" ? "completed" : "scheduled",
            source: "online_class",
          });
        }
      });
    } catch (_cErr) {
      console.warn("online_classes query failed:", _cErr?.message);
    }

    // C. Query classesschedule
    try {
      const [schedRows] = await pool.query(
        "SELECT * FROM classesschedule WHERE (status != 0 OR status IS NULL) ORDER BY date DESC LIMIT 200"
      );
      (schedRows || []).forEach((sc) => {
        if (!doesClassBelongToStudent(sc.batch, sc.subject || sc.headline, sc.id, sc.sessionid)) {
          return;
        }
        const key = sc.sessionid || `sc-${sc.id}`;
        if (!classMap.has(key)) {
          classMap.set(key, {
            ID: `sc-${sc.id}`,
            session_id: sc.sessionid,
            classname: sc.headline || sc.subject,
            topic: sc.subject || sc.headline,
            faculty: "Faculty Mentor",
            class_date: sc.date ? new Date(sc.date).toISOString().slice(0, 10) : "",
            sessiontime: sc.time || "Regular Slot",
            classstatus: "Completed",
            rawStatus: "completed",
            source: "schedule",
          });
        }
      });
    } catch (_scErr) {
      console.warn("classesschedule query failed:", _scErr?.message);
    }

    const consolidatedClasses = Array.from(classMap.values());
    const studentAdmDate = student.admission_date || student.register_date || "2099-12-31";
    const matchedAttendanceIds = new Set();

    const mappedClasses = consolidatedClasses.map((c) => {
      // Find matching record in lms_attendance
      const matchAtt = attRows.find((a) => {
        if (
          a.class_id &&
          (String(a.class_id) === String(c.ID) ||
            (c.session_id && String(a.class_id) === String(c.session_id)) ||
            (c.id && String(a.class_id) === String(c.id)) ||
            (c.tutorarc_class_id && String(a.class_id) === String(c.tutorarc_class_id)))
        ) {
          return true;
        }
        return false;
      });

      let attStatus = "Upcoming";
      let isConducted = false;

      if (matchAtt) {
        matchedAttendanceIds.add(matchAtt.id);
        const rawStatus = (matchAtt.status || "").toLowerCase();
        if (rawStatus === "present" || rawStatus === "attended") attStatus = "Present";
        else if (rawStatus === "absent") attStatus = "Absent";
        else if (rawStatus === "late") attStatus = "Late";
        else if (rawStatus === "excused") attStatus = "Excused";
        else if (rawStatus === "pending") attStatus = "Pending";
        else attStatus = "Present";
        isConducted = true;
      } else {
        const isCompleted = c.rawStatus === "completed" || c.classstatus === "Completed";
        const isLive = c.rawStatus === "in_progress" || c.classstatus === "Live";
        if (isCompleted) {
          isConducted = true;
          if (c.class_date && c.class_date < studentAdmDate) {
            attStatus = "Pre-Admission";
          } else {
            attStatus = "Pending";
          }
        } else if (isLive) {
          attStatus = "Live";
          isConducted = true;
        } else {
          attStatus = "Upcoming";
          isConducted = false;
        }
      }

      return {
        ID: c.ID,
        classname: c.classname,
        topic: c.topic || c.classname,
        faculty: c.faculty || "Faculty Mentor",
        class_date: c.class_date,
        sessiontime: c.sessiontime,
        classstatus: c.classstatus,
        isConducted,
        attendanceStatus: attStatus,
        remarks:
          matchAtt?.remarks ||
          (attStatus === "Present"
            ? "Attended live session"
            : attStatus === "Absent"
              ? "Marked absent"
              : attStatus === "Pending"
                ? "Attendance pending verification"
                : attStatus === "Pre-Admission"
                  ? "Session held prior to student admission"
                  : "Scheduled slot"),
      };
    });

    // Append any unmapped attendance records from lms_attendance
    attRows.forEach((a) => {
      if (!matchedAttendanceIds.has(a.id)) {
        const classDateStr = a.class_date ? new Date(a.class_date).toISOString().slice(0, 10) : "";
        const rawStatus = (a.status || "").toLowerCase();
        let attStatus = "Present";
        if (rawStatus === "absent") attStatus = "Absent";
        else if (rawStatus === "late") attStatus = "Late";
        else if (rawStatus === "pending") attStatus = "Pending";

        mappedClasses.push({
          ID: `att-${a.id}`,
          classname: a.tlc_title || a.online_classname || a.remarks || `Batch Attendance Lecture (${classDateStr || "Completed"})`,
          topic: a.remarks || "Batch Curriculum Lecture",
          faculty: a.tlc_teacher || a.online_faculty || a.marked_by || "Faculty Instructor",
          class_date: classDateStr,
          sessiontime: "Completed Session",
          classstatus: "Completed",
          isConducted: true,
          attendanceStatus: attStatus,
          remarks: a.remarks || (attStatus === "Present" ? "Present in lecture" : attStatus === "Late" ? "Late entry" : "Marked absent"),
        });
      }
    });

    // Sort classes by class_date descending
    mappedClasses.sort((a, b) => (b.class_date || "").localeCompare(a.class_date || ""));

    const conductedClasses = mappedClasses.filter((c) => c.isConducted && c.attendanceStatus !== "Pre-Admission");
    const classesAttended = conductedClasses.filter((c) => c.attendanceStatus === "Present" || c.attendanceStatus === "Late" || c.attendanceStatus === "Attended").length;
    const classesAbsent = conductedClasses.filter((c) => c.attendanceStatus === "Absent").length;
    const classesLate = conductedClasses.filter((c) => c.attendanceStatus === "Late").length;
    const classesPending = conductedClasses.filter((c) => c.attendanceStatus === "Pending" || c.attendanceStatus === "Upcoming").length;
    const attendanceRate = conductedClasses.length > 0 ? Math.round((classesAttended / conductedClasses.length) * 100) : 0;

    // 7. Payment Receipts
    let payments = [];
    try {
      const allAdmIds = (courseBreakdown || []).map((cb) => cb.id || cb.admission_id).filter(Boolean);
      const [payRows] = await pool.query(
        `SELECT sp.*, 
                a.admission_no, 
                COALESCE(a.course, '') as course, 
                COALESCE(a.batch_name, '') as batch_name
         FROM student_payments sp
         LEFT JOIN admissions a ON sp.admission_id = a.id
         WHERE (sp.student_id IN (?) OR sp.admission_id IN (?))
           AND (sp.is_hidden = 0 OR sp.is_hidden IS NULL)
         ORDER BY sp.payment_date DESC, sp.id DESC`,
        [
          studentDbIds.length > 0 ? studentDbIds : [0],
          allAdmIds.length > 0 ? allAdmIds : [0],
        ]
      );
      payments = payRows || [];
    } catch (_pErr) { }

    // If no explicit payment receipts logged yet but student has paid fees, synthesize the admission payment entry
    if (payments.length === 0 && totalPaid > 0) {
      payments.push({
        id: `adm-${student.ID}`,
        student_id: student.ID,
        student_code: student.student_id || `#${student.ID}`,
        student_name: student.name,
        payment_date: student.admission_date || student.register_date || student.date || new Date().toISOString().slice(0, 10),
        payment_amount: totalPaid,
        payment_mode: student.payment_mode || "Counter / Online",
        transaction_id: student.transaction_id || `TXN-ADM-${student.ID}`,
        remarks: student.remarks || "Initial Admission Payment",
        status: "Verified",
      });
    }

    // Unique courses list (excluding placeholder 0/None values)
    const uniqueCourses = [...new Set(courseBreakdown.map((cb) => cb.course).filter(isValidCourseName))];

    return res.json({
      success: true,
      student: {
        ...student,
        net_fee: totalNetFee,
        total_fee: totalFee,
        discount: totalDiscount,
        paid_amount: totalPaid,
        outstanding: totalOutstanding,
        courses: uniqueCourses,
        batches: batchNames,
        enrolledCoursesCount: uniqueCourses.length,
      },
      enrolledCoursesCount: uniqueCourses.length,
      courseBreakdown,
      batches: mappedBatches,
      classes: mappedClasses,
      payments,
      stats: {
        totalBatches: mappedBatches.length,
        totalClasses: mappedClasses.length,
        classesTaken: conductedClasses.length,
        classesAttended,
        classesAbsent,
        classesLate,
        classesPending,
        attendanceRate,
        totalFee,
        discount: totalDiscount,
        netFee: totalNetFee,
        paidAmount: totalPaid,
        outstanding: totalOutstanding,
        collectionRate,
        computedPaymentStatus,
      },
    });
  } catch (err) {
    console.error("getStudentReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/students/:id
export const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      student_id,
      attendance_id,
      academic_session,
      gender,
      name,
      email,
      contact,
      address,
      address1,
      address2,
      father_name,
      mother_name,
      father_contact,
      mother_contact,
      dob,
      course,
      batchname,
      batchid,
      branchid,
      city,
      state,
      pincode,
      school_college,
      counselor_id,
      category,
      remarks,
      total_fee,
      paid_amount,
      net_fee,
      discount,
      discount_reason,
      payment_mode,
      transaction_id,
      admission_date,
      register_date,
      date,
      status,
    } = req.body;

    // Ensure extended profile columns exist before updating
    await ensureStudentExtendedCols();
    const resolvedEditAddress1 = address1 !== undefined ? address1 : address;

    await pool.query(
      `UPDATE students SET
        student_id = COALESCE(?, student_id),
        attendance_id = COALESCE(?, attendance_id),
        academic_session = COALESCE(?, academic_session),
        gender = COALESCE(?, gender),
        name = COALESCE(?, name),
        email = COALESCE(?, email),
        contact = COALESCE(?, contact),
        address1 = COALESCE(?, address1),
        address2 = COALESCE(?, address2),
        father_name = COALESCE(?, father_name),
        mother_name = COALESCE(?, mother_name),
        father_contact = COALESCE(?, father_contact),
        mother_contact = COALESCE(?, mother_contact),
        dob = COALESCE(?, dob),
        course = COALESCE(?, course),
        batchname = COALESCE(?, batchname),
        batchid = COALESCE(?, batchid),
        branchid = COALESCE(?, branchid),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        pincode = COALESCE(?, pincode),
        school_college = COALESCE(?, school_college),
        counselor_id = COALESCE(?, counselor_id),
        category = COALESCE(?, category),
        remarks = COALESCE(?, remarks),
        total_fee = COALESCE(?, total_fee),
        paid_amount = COALESCE(?, paid_amount),
        net_fee = COALESCE(?, net_fee),
        discount = COALESCE(?, discount),
        discount_reason = COALESCE(?, discount_reason),
        payment_mode = COALESCE(?, payment_mode),
        transaction_id = COALESCE(?, transaction_id),
        admission_date = COALESCE(?, admission_date),
        register_date = COALESCE(?, register_date),
        date = COALESCE(?, date),
        status = COALESCE(?, status)
      WHERE ID = ?`,
      [
        student_id,
        attendance_id,
        academic_session,
        gender,
        name,
        email,
        contact,
        resolvedEditAddress1,
        address2,
        father_name,
        mother_name,
        father_contact,
        mother_contact,
        dob,
        course,
        batchname,
        batchid,
        branchid,
        city,
        state,
        pincode,
        school_college,
        counselor_id,
        category,
        remarks,
        total_fee,
        paid_amount,
        net_fee,
        discount,
        discount_reason,
        payment_mode,
        transaction_id,
        admission_date,
        register_date,
        date,
        status !== undefined ? Number(status) : null,
        id,
      ]
    );

    // Auto-sync into course_enrollments and harmonize batch/course details
    try {
      const [cur] = await pool.query(
        "SELECT ID, course, batchid, batchname, admission_date FROM students WHERE ID = ? LIMIT 1",
        [id]
      );
      if (cur.length > 0) {
        const curStu = cur[0];
        let curBatchId = curStu.batchid;
        let curBatchName = curStu.batchname;
        let curCourse = curStu.course;

        if (curBatchId) {
          const [bRows] = await pool.query(
            "SELECT ID, batchname, course, package FROM batches WHERE ID = ? OR batch_id = ? LIMIT 1",
            [curBatchId, curBatchId]
          );
          if (bRows.length > 0) {
            curBatchId = bRows[0].ID;
            if (!curBatchName) {
              curBatchName = bRows[0].batchname;
              await pool.query("UPDATE students SET batchname = ? WHERE ID = ?", [curBatchName, id]);
            }
            if (!curCourse && bRows[0].package) {
              curCourse = bRows[0].package;
              await pool.query("UPDATE students SET course = ? WHERE ID = ?", [curCourse, id]);
            }
          }
        }

        let courseNumId = null;
        if (curCourse) {
          const [cRows] = await pool.query(
            "SELECT ID FROM course WHERE LOWER(TRIM(coursename)) = LOWER(TRIM(?)) OR ID = ? LIMIT 1",
            [curCourse, curCourse]
          );
          if (cRows.length > 0) courseNumId = cRows[0].ID;
        }

        if (curBatchId || courseNumId) {
          await pool.query(
            `INSERT INTO course_enrollments (student_id, course_id, batch_id, enrollment_date, status)
             VALUES (?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE batch_id = VALUES(batch_id), course_id = VALUES(course_id), status = 1`,
            [curStu.ID, courseNumId, curBatchId || null, curStu.admission_date || new Date().toISOString().slice(0, 10)]
          );
        }
      }
    } catch (_syncErr) { }

    return res.json({ success: true, message: "Student updated successfully" });
  } catch (err) {
    console.error("updateStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students/:id/impersonate - Allow Admin to access Student Panel as this student
export const impersonateStudentPortal = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT ID, student_id, name, email, contact, status
       FROM students
       WHERE ID = ? AND (is_hidden = 0 OR is_hidden IS NULL)
       LIMIT 1`,
      [id]
    );
    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }
    const student = rows[0];
    const adminId = req.adminUser?.ID || Number(req.headers["x-active-user-id"]) || 1;
    const adminName = req.adminUser?.name || "Admin";
    const adminInfo = { adminId, adminName };
    signAndSetStudentCookie(req, res, student, true, adminInfo);
    const impCode = createStudentImpersonationCode(student.ID, adminInfo);

    const origin = String(req.headers.origin || "");
    const host = String(req.headers.host || "");
    const isProd = host.includes("pahaldesign.com") || origin.includes("pahaldesign.com");
    const basePortal = isProd
      ? "https://student.pahaldesign.com/dashboard"
      : "http://localhost:5174/dashboard";
    const portalUrl = `${basePortal}?impersonate=${encodeURIComponent(impCode)}`;

    return res.json({
      success: true,
      portalUrl,
      student: {
        id: student.ID,
        student_id: student.student_id,
        name: student.name,
      },
    });
  } catch (err) {
    console.error("impersonateStudentPortal error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Hide / Unhide Student Helpers (Cascading Architecture)
export const hideSingleStudentCore = async (studentId) => {
  const numId = Number(studentId);
  if (!Number.isFinite(numId) || numId <= 0) return false;

  // 1. Fetch student identifiers
  const [stRows] = await pool.query(
    "SELECT ID, student_id, name, email, contact FROM students WHERE ID = ? LIMIT 1",
    [numId]
  );
  if (!stRows || stRows.length === 0) return false;
  const student = stRows[0];
  const sid = student.ID;
  const sCode = student.student_id ? String(student.student_id).trim() : "";
  const sContact = student.contact ? String(student.contact).trim() : "";
  const sEmail = student.email ? String(student.email).trim() : "";

  // 2. Hide the student profile
  await pool.query(
    "UPDATE students SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'manual', hidden_parent_id = NULL WHERE ID = ?",
    [sid]
  );

  // 3. Cascade to active admissions (preserve any independently hidden admissions!)
  try {
    await pool.query(
      `UPDATE admissions 
       SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'student', hidden_parent_id = ? 
       WHERE (student_id = ? OR student_code = ?) 
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [sid, sid, sCode || "__none__"]
    );
  } catch (_e) {
    await pool.query(
      `UPDATE admissions 
       SET is_hidden = 1, status = 0, updated_at = NOW() 
       WHERE (student_id = ? OR student_code = ?) 
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [sid, sCode || "__none__"]
    ).catch(() => { });
  }

  // 4. Cascade to student_payments
  try {
    await pool.query(
      `UPDATE student_payments 
       SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'student', hidden_parent_id = ? 
       WHERE (student_id = ? OR student_id = ?) 
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [sid, sid, sCode || "__none__"]
    );
  } catch (_e) { }

  // 5. Cascade to lms_attendance
  try {
    await pool.query(
      `UPDATE lms_attendance 
       SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'student', hidden_parent_id = ? 
       WHERE (student_id = ? OR student_id = ?) 
         AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [sid, sid, sCode || "__none__"]
    );
  } catch (_e) { }

  // 6. Cascade to lms_test_attempts and lms_results
  try {
    if (sEmail || sContact || sCode) {
      await pool.query(
        `UPDATE lms_test_attempts 
         SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'student', hidden_parent_id = ? 
         WHERE (student_id = ? OR student_phone = ? OR student_email = ?) 
           AND (is_hidden = 0 OR is_hidden IS NULL)`,
        [sid, sid, sContact || "__none__", sEmail || "__none__"]
      );
      await pool.query(
        `UPDATE lms_results 
         SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'student', hidden_parent_id = ? 
         WHERE (student_id = ? OR roll_no = ?) 
           AND (is_hidden = 0 OR is_hidden IS NULL)`,
        [sid, sid, sCode || "__none__"]
      );
    }
  } catch (_e) { }

  return true;
};

export const unhideSingleStudentCore = async (studentId) => {
  const numId = Number(studentId);
  if (!Number.isFinite(numId) || numId <= 0) return false;

  const [stRows] = await pool.query(
    "SELECT ID, student_id, name, email, contact FROM students WHERE ID = ? LIMIT 1",
    [numId]
  );
  if (!stRows || stRows.length === 0) return false;
  const student = stRows[0];
  const sid = student.ID;
  const sCode = student.student_id ? String(student.student_id).trim() : "";
  const sContact = student.contact ? String(student.contact).trim() : "";
  const sEmail = student.email ? String(student.email).trim() : "";

  // 1. Restore student profile
  await pool.query(
    "UPDATE students SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL WHERE ID = ?",
    [sid]
  );

  // 2. Restore ONLY admissions that were cascaded by this student hide!
  // Any independently hidden admission (hidden_reason != 'student') REMAIN HIDDEN!
  try {
    await pool.query(
      `UPDATE admissions 
       SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL 
       WHERE (student_id = ? OR student_code = ?) 
         AND hidden_reason = 'student' 
         AND hidden_parent_id = ?`,
      [sid, sCode || "__none__", sid]
    );
  } catch (_e) {
    await pool.query(
      `UPDATE admissions 
       SET is_hidden = 0, status = 1, updated_at = NOW() 
       WHERE (student_id = ? OR student_code = ?)`,
      [sid, sCode || "__none__"]
    ).catch(() => { });
  }

  // 3. Restore ONLY payments that were cascaded by this student hide
  try {
    await pool.query(
      `UPDATE student_payments 
       SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL 
       WHERE (student_id = ? OR student_id = ?) 
         AND hidden_reason = 'student' 
         AND hidden_parent_id = ?`,
      [sid, sCode || "__none__", sid]
    );
  } catch (_e) { }

  // 4. Restore ONLY attendance records that were cascaded
  try {
    await pool.query(
      `UPDATE lms_attendance 
       SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL 
       WHERE (student_id = ? OR student_id = ?) 
         AND hidden_reason = 'student' 
         AND hidden_parent_id = ?`,
      [sid, sCode || "__none__", sid]
    );
  } catch (_e) { }

  // 5. Restore ONLY test attempts & results that were cascaded
  try {
    if (sEmail || sContact || sCode) {
      await pool.query(
        `UPDATE lms_test_attempts 
         SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL 
         WHERE (student_id = ? OR student_phone = ? OR student_email = ?) 
           AND hidden_reason = 'student' 
           AND hidden_parent_id = ?`,
        [sid, sContact || "__none__", sEmail || "__none__", sid]
      );
      await pool.query(
        `UPDATE lms_results 
         SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL 
         WHERE (student_id = ? OR roll_no = ?) 
           AND hidden_reason = 'student' 
           AND hidden_parent_id = ?`,
        [sid, sCode || "__none__", sid]
      );
    }
  } catch (_e) { }

  return true;
};

// POST /api/students/:id/hide
export const hideStudent = async (req, res) => {
  try {
    const { id } = req.params;
    await hideSingleStudentCore(id);
    return res.json({ success: true, message: "Student hidden successfully" });
  } catch (err) {
    console.error("hideStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students/:id/unhide
export const unhideStudent = async (req, res) => {
  try {
    const { id } = req.params;
    await unhideSingleStudentCore(id);
    return res.json({ success: true, message: "Student restored successfully" });
  } catch (err) {
    console.error("unhideStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students/bulk-hide
export const bulkHideStudents = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No students selected" });
    }
    for (const id of ids) {
      await hideSingleStudentCore(id);
    }
    return res.json({ success: true, message: `${ids.length} student(s) hidden successfully` });
  } catch (err) {
    console.error("bulkHideStudents error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students/bulk-unhide
export const bulkUnhideStudents = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No students selected" });
    }
    for (const id of ids) {
      await unhideSingleStudentCore(id);
    }
    return res.json({ success: true, message: `${ids.length} student(s) restored successfully` });
  } catch (err) {
    console.error("bulkUnhideStudents error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/students/:id (Permanent Delete replaced with Safe Hide)
export const deleteStudent = async (req, res) => {
  return hideStudent(req, res);
};

// POST /api/students/bulk
export const bulkStudentsAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No students selected" });
    }

    if (action === "Delete" || action === "Hide") {
      for (const id of ids) {
        await hideSingleStudentCore(id);
      }
      return res.json({ success: true, message: `${ids.length} student(s) hidden successfully` });
    } else if (action === "Unhide") {
      for (const id of ids) {
        await unhideSingleStudentCore(id);
      }
      return res.json({ success: true, message: `${ids.length} student(s) restored successfully` });
    } else if (action === "ON") {
      await pool.query("UPDATE students SET status = 1 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} student(s) marked as Active` });
    } else if (action === "OFF") {
      await pool.query("UPDATE students SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} student(s) marked as Inactive` });
    }

    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkStudentsAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/admissions
export const getAdmissions = async (req, res) => {
  try {
    const {
      search,
      course,
      batch,
      branch,
      status,
      startDate,
      endDate,
      student_id,
      newstudentid,
      sortBy = "id-desc",
      page = 1,
      limit = 50,
    } = req.query;
    const userCtx = await getUserContext(req);

    let whereClauses = ["(a.is_hidden = 0 OR a.is_hidden IS NULL)"];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause.replace(/\bbranchid\b/g, "a.branch_id"));
      params.push(...studentScope.params);
    }

    const targetStudentId = student_id || newstudentid;
    if (targetStudentId && String(targetStudentId).trim() !== "") {
      whereClauses.push("(a.student_code = ? OR a.contact = ? OR a.student_id = ?)");
      params.push(String(targetStudentId).trim(), String(targetStudentId).trim(), String(targetStudentId).trim());
    }

    if (course && course !== "all" && course.trim() !== "") {
      whereClauses.push("a.course = ?");
      params.push(course.trim());
    }

    if (batch && batch !== "all" && batch.trim() !== "") {
      whereClauses.push("(a.batch_name LIKE ? OR a.batch_id = ?)");
      params.push(`%${batch.trim()}%`, batch.trim());
    }

    if (branch && branch !== "all" && branch.trim() !== "") {
      whereClauses.push("(a.branch_id = ? OR b.branchname LIKE ?)");
      params.push(branch.trim(), `%${branch.trim()}%`);
    }

    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("a.status = ?");
      params.push(Number(status));
    }

    let isoStartDate = startDate;
    if (startDate && startDate.includes("-") && startDate.split("-")[0].length === 2) {
      const [d, m, y] = startDate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }
    let isoEndDate = endDate;
    if (endDate && endDate.includes("-") && endDate.split("-")[0].length === 2) {
      const [d, m, y] = endDate.split("-");
      isoEndDate = `${y}-${m}-${d}`;
    }

    if (isoStartDate && isoStartDate.trim() !== "") {
      whereClauses.push("(a.admission_date >= ? OR DATE(a.created_at) >= ?)");
      params.push(isoStartDate.trim(), isoStartDate.trim());
    }

    if (isoEndDate && isoEndDate.trim() !== "") {
      whereClauses.push("(a.admission_date <= ? OR DATE(a.created_at) <= ?)");
      params.push(isoEndDate.trim(), isoEndDate.trim());
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(
        "(a.student_name LIKE ? OR a.contact LIKE ? OR a.student_code LIKE ? OR a.email LIKE ? OR a.course LIKE ? OR a.batch_name LIKE ?)"
      );
      params.push(s, s, s, s, s, s);
    }

    const whereSql = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";

    // Global Stats for KPI Summary Cards (Excludes test/demo records from financial figures as instructed)
    const [statsRows] = await pool.query(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN a.status = 1 OR a.status = '1' OR a.status IS NULL THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN a.status = 0 OR a.status = '0' THEN 1 ELSE 0 END) as inactive,
        SUM(CASE WHEN a.is_demo_entry = 0 THEN COALESCE(CAST(a.total_fee AS DECIMAL(10,2)), 0) ELSE 0 END) as total_fees,
        SUM(CASE WHEN a.is_demo_entry = 0 THEN COALESCE(CAST(a.paid_amount AS DECIMAL(10,2)), 0) ELSE 0 END) as total_collected
       FROM admissions a
       WHERE (a.is_hidden = 0 OR a.is_hidden IS NULL)`
    );

    const [countRows] = await pool.query(
      `SELECT COUNT(*) as total FROM admissions a LEFT JOIN branches b ON a.branch_id = b.ID ${whereSql}`,
      params
    );
    const total = Number(countRows[0]?.total || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(200, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    // Determine sort order
    let orderSql = "ORDER BY a.id DESC";
    if (sortBy === "id-asc") orderSql = "ORDER BY a.id ASC";
    else if (sortBy === "name-asc") orderSql = "ORDER BY a.student_name ASC";
    else if (sortBy === "name-desc") orderSql = "ORDER BY a.student_name DESC";
    else if (sortBy === "date-desc") orderSql = "ORDER BY COALESCE(a.admission_date, a.created_at) DESC, a.id DESC";
    else if (sortBy === "date-asc") orderSql = "ORDER BY COALESCE(a.admission_date, a.created_at) ASC, a.id ASC";
    else if (sortBy === "fee-desc") orderSql = "ORDER BY CAST(a.total_fee AS DECIMAL(10,2)) DESC";

    const [admissions] = await pool.query(
      `SELECT a.id AS ID, a.student_id AS student_db_id, a.student_code, a.student_code AS student_id, a.admission_no, a.student_name AS name, a.contact, a.email,
              a.branch_id AS branchid, a.course, a.batch_name AS batchname, a.admission_date, a.admission_date AS date,
              a.admission_type, a.total_fee, a.additional_charges, a.discount, a.net_fee, a.paid_amount, a.balance_fee, a.payment_status, a.payment_mode, a.counselor_id,
              a.academic_year AS sessionid, a.status, a.created_at AS createdon, a.is_demo_entry,
              b.branchname
       FROM admissions a
       LEFT JOIN branches b ON a.branch_id = b.ID
       ${whereSql} 
       ${orderSql} 
       LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset]
    );

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(total / pageLimit),
      admissions,
      stats: {
        total: Number(statsRows[0]?.total || 0),
        active: Number(statsRows[0]?.active || 0),
        inactive: Number(statsRows[0]?.inactive || 0),
        total_fees: Number(statsRows[0]?.total_fees || 0),
        total_collected: Number(statsRows[0]?.total_collected || 0),
      },
    });
  } catch (err) {
    console.error("getAdmissions error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/enquiries
export const getEnquiries = async (req, res) => {
  try {
    const { search, status, course, priority, page = 1, limit = 50 } = req.query;
    const userCtx = await getUserContext(req);

    let whereClauses = ["(status = 1 OR status IS NULL OR status = '')"];
    let params = [];

    // Apply user scoping for non-admin users
    const eqScope = getEnquiryUserScope(userCtx);
    if (eqScope.clause) {
      whereClauses.push(eqScope.clause);
      params.push(...eqScope.params);
    }

    if (status && status !== "all" && status.trim() !== "") {
      whereClauses.push("enquiry_status = ?");
      params.push(status.trim());
    }
    if (course && course !== "all" && course.trim() !== "") {
      whereClauses.push("course = ?");
      params.push(course.trim());
    }
    if (priority && priority !== "all" && priority.trim() !== "") {
      whereClauses.push("priority = ?");
      params.push(priority.trim());
    }
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(name LIKE ? OR contact LIKE ? OR email LIKE ? OR enquiry_no LIKE ? OR city LIKE ? OR course LIKE ? OR center_name LIKE ? OR source LIKE ?)");
      params.push(s, s, s, s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Fetch Stats
    const [statsRows] = await pool.query(
      `SELECT 
        COUNT(*) as total_enquiries,
        SUM(CASE WHEN (enquiry_status LIKE '%Fresh%' OR enquiry_status LIKE '%New%' OR enquiry_status IS NULL OR enquiry_status = '') THEN 1 ELSE 0 END) as fresh_enquiries,
        SUM(CASE WHEN (enquiry_status LIKE '%Follow%' OR enquiry_status LIKE '%Demo%' OR enquiry_status LIKE '%Pending%' OR enquiry_status LIKE '%Call%') THEN 1 ELSE 0 END) as in_followup,
        SUM(CASE WHEN (enquiry_status LIKE '%Convert%' OR enquiry_status LIKE '%Admi%') THEN 1 ELSE 0 END) as converted_admissions,
        SUM(CASE WHEN (DATE(followup_date) = CURDATE() OR followup_date = CURDATE()) THEN 1 ELSE 0 END) as followup_today
       FROM enquiries WHERE (status = 1 OR status IS NULL OR status = '')`
    );

    const [filteredCountRows] = await pool.query(
      `SELECT COUNT(*) as total FROM enquiries ${whereSql}`,
      params
    );
    const total = Number(filteredCountRows[0]?.total || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(200, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const [enquiries] = await pool.query(
      `SELECT ID, enquiry_no, name, father_name, contact, email, course, city, center_name, source, enquiry_status, priority, enquiry_date, followup_date, remarks, status, sessionid, createdon FROM enquiries ${whereSql} ORDER BY ID DESC LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset]
    );

    const sRow = statsRows[0] || {};

    return res.json({
      success: true,
      stats: {
        totalEnquiries: Number(sRow.total_enquiries || 0),
        freshEnquiries: Number(sRow.fresh_enquiries || 0),
        inFollowup: Number(sRow.in_followup || 0),
        convertedAdmissions: Number(sRow.converted_admissions || 0),
        followupToday: Number(sRow.followup_today || 0),
      },
      total,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(total / pageLimit) || 1,
      enquiries,
    });
  } catch (err) {
    console.error("getEnquiries error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/fees or /api/fees/received
export const getFees = async (req, res) => {
  try {
    const { search, course, branchid, payment_mode, page = 1, limit = 50 } = req.query;
    const userCtx = await getUserContext(req);

    // Check if admissions table exists and has records
    let hasAdmissions = false;
    try {
      const [t] = await pool.query("SHOW TABLES LIKE 'admissions'");
      if (t.length > 0) {
        const [cnt] = await pool.query("SELECT COUNT(*) as c FROM admissions WHERE (is_hidden = 0 OR is_hidden IS NULL) AND CAST(COALESCE(paid_amount, 0) AS DECIMAL(10,2)) > 0");
        if (Number(cnt[0]?.c || 0) > 0) hasAdmissions = true;
      }
    } catch (_) { }

    if (hasAdmissions) {
      let whereClauses = [
        "(a.is_hidden = 0 OR a.is_hidden IS NULL)",
        "(s.is_hidden = 0 OR s.is_hidden IS NULL OR s.ID IS NULL)",
        "COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))) > 0",
      ];
      let params = [];

      const studentScope = getStudentUserScope(userCtx);
      if (studentScope.clause) {
        whereClauses.push(studentScope.clause.replace(/\bbranchid\b/g, "a.branch_id"));
        params.push(...studentScope.params);
      }

      if (search && search.trim() !== "") {
        const s = `%${search.trim()}%`;
        whereClauses.push(
          "(a.student_code LIKE ? OR a.student_name LIKE ? OR s.contact LIKE ? OR s.email LIKE ? OR a.course LIKE ? OR a.batch_name LIKE ? OR a.admission_no LIKE ?)"
        );
        params.push(s, s, s, s, s, s, s);
      }
      if (payment_mode && payment_mode !== "all" && payment_mode !== "") {
        whereClauses.push("a.payment_mode = ?");
        params.push(payment_mode.trim());
      }
      if (course && course !== "all" && course.trim() !== "") {
        whereClauses.push("a.course = ?");
        params.push(course.trim());
      }
      if (branchid && branchid !== "all" && branchid !== "") {
        whereClauses.push("(a.branch_id = ? OR a.branch_name LIKE ?)");
        params.push(branchid, `%${branchid}%`);
      }

      const whereSql = "WHERE " + whereClauses.join(" AND ");

      const [kpiRows] = await pool.query(
        `SELECT 
          COUNT(*) as collected_count,
          COALESCE(SUM(COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2)))), 0) as total_received,
          COALESCE(SUM(GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0))), 0) as total_net,
          COALESCE(SUM(GREATEST(0, (GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0))) - (COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2)))))), 0) as total_remaining
         FROM admissions a
         LEFT JOIN (
           SELECT admission_id, SUM(amount) AS actual_paid
           FROM student_payments
           WHERE (status = 'Success' OR status = '1' OR status = 'Verified')
             AND (is_hidden = 0 OR is_hidden IS NULL)
           GROUP BY admission_id
         ) p ON a.id = p.admission_id
         LEFT JOIN students s ON (a.student_id = s.ID OR a.student_code = s.student_id COLLATE utf8mb4_unicode_ci)
         ${whereSql}`,
        params
      );

      const kpi = kpiRows[0] || {};
      const totalRecords = Number(kpi.collected_count || 0);

      const pageNum = Math.max(1, Number(page));
      const pageLimit = Math.max(1, Math.min(200, Number(limit)));
      const offset = (pageNum - 1) * pageLimit;

      const [fees] = await pool.query(
        `SELECT 
          a.id AS ID,
          a.id AS admission_id,
          a.admission_no,
          COALESCE(s.ID, a.student_id) AS student_db_id,
          COALESCE(a.student_code, s.student_id, CONCAT('#', a.student_id)) AS student_id,
          COALESCE(a.student_name, s.name, 'Student') AS name,
          COALESCE(s.contact, a.contact, '') AS contact,
          COALESCE(s.email, a.email, '') AS email,
          a.course,
          COALESCE(a.batch_name, '') AS batchname,
          a.branch_id AS branchid,
          COALESCE(a.branch_name, '') AS branchname,
          COALESCE(a.payment_mode, 'Offline') AS payment_mode,
          a.admission_date,
          COALESCE(a.status, 1) AS status,
          CAST(COALESCE(a.total_fee, 0) AS DECIMAL(10,2)) AS total_fee,
          CAST(COALESCE(a.additional_charges, 0) AS DECIMAL(10,2)) AS additional_charges,
          CAST(COALESCE(a.discount, 0) AS DECIMAL(10,2)) AS discount,
          GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0)) AS calc_net_fee,
          COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))) AS calc_paid_amount,
          GREATEST(0, (GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0))) - (COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))))) AS calc_due_amount
         FROM admissions a
         LEFT JOIN (
           SELECT admission_id, SUM(amount) AS actual_paid
           FROM student_payments
           WHERE (status = 'Success' OR status = '1' OR status = 'Verified')
             AND (is_hidden = 0 OR is_hidden IS NULL)
           GROUP BY admission_id
         ) p ON a.id = p.admission_id
         LEFT JOIN students s ON (a.student_id = s.ID OR a.student_code = s.student_id COLLATE utf8mb4_unicode_ci)
         ${whereSql}
         ORDER BY a.id DESC LIMIT ? OFFSET ?`,
        [...params, pageLimit, offset]
      );

      return res.json({
        success: true,
        stats: {
          totalReceivedRevenue: Number(kpi.total_received || 0),
          collectionsCount: Number(kpi.collected_count || 0),
          totalNetFees: Number(kpi.total_net || 0),
          remainingDues: Number(kpi.total_remaining || 0),
        },
        total: totalRecords,
        page: pageNum,
        limit: pageLimit,
        totalPages: Math.ceil(totalRecords / pageLimit) || 1,
        fees,
      });
    }

    const cleanPaidCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(paid_amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanTotalCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(total_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanNetCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(net_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanAmountCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanDiscountCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(discount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";

    const paidExpr = `CAST(COALESCE(NULLIF(${cleanPaidCol}, ''), '0') AS DECIMAL(10,2))`;
    const totalFeeExpr = `CAST(COALESCE(NULLIF(${cleanTotalCol}, ''), '0') AS DECIMAL(10,2))`;
    const netFeeExpr = `CAST(COALESCE(NULLIF(${cleanNetCol}, ''), '0') AS DECIMAL(10,2))`;
    const amountExpr = `CAST(COALESCE(NULLIF(${cleanAmountCol}, ''), '0') AS DECIMAL(10,2))`;
    const discountExpr = `CAST(COALESCE(NULLIF(${cleanDiscountCol}, ''), '0') AS DECIMAL(10,2))`;

    // Fallback paid expression (if paid_amount is 0 but amount was entered)
    const effPaidExpr = `(CASE WHEN ${paidExpr} > 0 THEN ${paidExpr} ELSE ${amountExpr} END)`;

    const calcNetSqlExpr = `(CASE 
      WHEN ${netFeeExpr} > 0 THEN ${netFeeExpr}
      WHEN ${totalFeeExpr} > 0 THEN GREATEST(0, ${totalFeeExpr} - ${discountExpr})
      WHEN ${amountExpr} > 0 THEN GREATEST(0, ${amountExpr} - ${discountExpr})
      ELSE ${effPaidExpr}
    END)`;

    const effNetSqlExpr = `GREATEST(${calcNetSqlExpr}, ${effPaidExpr})`;
    const dueSqlExpr = `GREATEST(0, ${effNetSqlExpr} - ${effPaidExpr})`;

    let whereClauses = ["(status = '1' OR status IS NULL OR status = '')", "(is_hidden = 0 OR is_hidden IS NULL)", `${effPaidExpr} > 0`];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause);
      params.push(...studentScope.params);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(student_id LIKE ? OR name LIKE ? OR contact LIKE ? OR email LIKE ? OR transaction_id LIKE ? OR course LIKE ? OR batchname LIKE ?)");
      params.push(s, s, s, s, s, s, s);
    }
    if (payment_mode && payment_mode !== "all" && payment_mode !== "") {
      whereClauses.push("payment_mode = ?");
      params.push(payment_mode.trim());
    }
    if (course && course !== "all" && course.trim() !== "") {
      whereClauses.push("course = ?");
      params.push(course.trim());
    }
    if (branchid && branchid !== "all" && branchid !== "") {
      whereClauses.push("(branchid = ? OR branchid = (SELECT branchname FROM branches WHERE ID = ? LIMIT 1) OR branchid = (SELECT ID FROM branches WHERE branchname = ? LIMIT 1))");
      params.push(branchid, branchid, branchid);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Fetch Dynamic KPI Summary Metrics
    const [kpiRows] = await pool.query(
      `SELECT 
        COUNT(*) as collected_count,
        COALESCE(SUM(${effPaidExpr}), 0) as total_received,
        COALESCE(SUM(${effNetSqlExpr}), 0) as total_net,
        COALESCE(SUM(${dueSqlExpr}), 0) as total_remaining
       FROM students ${whereSql}`,
      params
    );

    const kpi = kpiRows[0] || {};
    const totalRecords = Number(kpi.collected_count || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(200, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    // Fetch student records with received fees
    const [fees] = await pool.query(
      `SELECT *, 
        ${effNetSqlExpr} as calc_net_fee,
        ${effPaidExpr} as calc_paid_amount,
        ${dueSqlExpr} as calc_due_amount
       FROM students ${whereSql}
       ORDER BY ID DESC LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset]
    );

    return res.json({
      success: true,
      stats: {
        totalReceivedRevenue: Number(kpi.total_received || 0),
        collectionsCount: Number(kpi.collected_count || 0),
        totalNetFees: Number(kpi.total_net || 0),
        remainingDues: Number(kpi.total_remaining || 0),
      },
      total: totalRecords,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(totalRecords / pageLimit) || 1,
      fees,
    });
  } catch (err) {
    console.error("getFees error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/fees/outstanding
export const getOutstandingFees = async (req, res) => {
  try {
    const { search, course, branchid, payment_mode, page = 1, limit = 50 } = req.query;
    const userCtx = await getUserContext(req);

    // Check if admissions table exists and has records
    let hasAdmissions = false;
    try {
      const [t] = await pool.query("SHOW TABLES LIKE 'admissions'");
      if (t.length > 0) {
        const [cnt] = await pool.query("SELECT COUNT(*) as c FROM admissions WHERE (is_hidden = 0 OR is_hidden IS NULL) AND CAST(COALESCE(balance_fee, GREATEST(0, COALESCE(net_fee, total_fee, 0) - COALESCE(paid_amount, 0))) AS DECIMAL(10,2)) > 0");
        if (Number(cnt[0]?.c || 0) > 0) hasAdmissions = true;
      }
    } catch (_) { }

    if (hasAdmissions) {
      let whereClauses = [
        "(a.is_hidden = 0 OR a.is_hidden IS NULL)",
        "(s.is_hidden = 0 OR s.is_hidden IS NULL OR s.ID IS NULL)",
        "GREATEST(0, (GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0))) - (COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))))) > 0",
      ];
      let params = [];

      const studentScope = getStudentUserScope(userCtx);
      if (studentScope.clause) {
        whereClauses.push(studentScope.clause.replace(/\bbranchid\b/g, "a.branch_id"));
        params.push(...studentScope.params);
      }

      if (search && search.trim() !== "") {
        const s = `%${search.trim()}%`;
        whereClauses.push(
          "(a.student_code LIKE ? OR a.student_name LIKE ? OR s.contact LIKE ? OR s.email LIKE ? OR a.course LIKE ? OR a.batch_name LIKE ? OR a.admission_no LIKE ?)"
        );
        params.push(s, s, s, s, s, s, s);
      }
      if (course && course !== "all" && course.trim() !== "") {
        whereClauses.push("a.course = ?");
        params.push(course.trim());
      }
      if (branchid && branchid !== "all" && branchid !== "") {
        whereClauses.push("(a.branch_id = ? OR a.branch_name LIKE ?)");
        params.push(branchid, `%${branchid}%`);
      }
      if (payment_mode && payment_mode !== "all" && payment_mode !== "") {
        whereClauses.push("a.payment_mode = ?");
        params.push(payment_mode);
      }

      const whereSql = "WHERE " + whereClauses.join(" AND ");

      const [kpiRows] = await pool.query(
        `SELECT 
          COUNT(*) as pending_count,
          COALESCE(SUM(GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0))), 0) as total_net,
          COALESCE(SUM(COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2)))), 0) as total_paid,
          COALESCE(SUM(GREATEST(0, (GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0))) - (COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2)))))), 0) as total_due
         FROM admissions a
         LEFT JOIN (
           SELECT admission_id, SUM(amount) AS actual_paid
           FROM student_payments
           WHERE (status = 'Success' OR status = '1' OR status = 'Verified')
             AND (is_hidden = 0 OR is_hidden IS NULL)
           GROUP BY admission_id
         ) p ON a.id = p.admission_id
         LEFT JOIN students s ON (a.student_id = s.ID OR a.student_code = s.student_id COLLATE utf8mb4_unicode_ci)
         ${whereSql}`,
        params
      );

      const kpi = kpiRows[0] || {};
      const totalRecords = Number(kpi.pending_count || 0);

      const pageNum = Math.max(1, Number(page));
      const pageLimit = Math.max(1, Math.min(200, Number(limit)));
      const offset = (pageNum - 1) * pageLimit;

      const [admissionsRows] = await pool.query(
        `SELECT 
          a.id AS ID,
          a.id AS admission_id,
          a.admission_no,
          COALESCE(s.ID, a.student_id) AS student_db_id,
          COALESCE(a.student_code, s.student_id, CONCAT('#', a.student_id)) AS student_id,
          COALESCE(a.student_name, s.name, 'Student') AS name,
          COALESCE(s.contact, a.contact, '') AS contact,
          COALESCE(s.email, a.email, '') AS email,
          a.course,
          COALESCE(a.batch_name, '') AS batchname,
          a.branch_id AS branchid,
          COALESCE(a.branch_name, '') AS branchname,
          COALESCE(a.payment_mode, 'Offline') AS payment_mode,
          a.admission_date,
          COALESCE(a.status, 1) AS status,
          CAST(COALESCE(a.total_fee, 0) AS DECIMAL(10,2)) AS total_fee,
          CAST(COALESCE(a.additional_charges, 0) AS DECIMAL(10,2)) AS additional_charges,
          CAST(COALESCE(a.discount, 0) AS DECIMAL(10,2)) AS discount,
          GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0)) AS calc_net_fee,
          COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))) AS calc_paid_amount,
          GREATEST(0, (GREATEST(0, COALESCE(a.total_fee, 0) + COALESCE(a.additional_charges, 0) - COALESCE(a.discount, 0))) - (COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))))) AS calc_due_amount
         FROM admissions a
         LEFT JOIN (
           SELECT admission_id, SUM(amount) AS actual_paid
           FROM student_payments
           WHERE (status = 'Success' OR status = '1' OR status = 'Verified')
             AND (is_hidden = 0 OR is_hidden IS NULL)
           GROUP BY admission_id
         ) p ON a.id = p.admission_id
         LEFT JOIN students s ON (a.student_id = s.ID OR a.student_code = s.student_id COLLATE utf8mb4_unicode_ci)
         ${whereSql}
         ORDER BY a.id DESC LIMIT ? OFFSET ?`,
        [...params, pageLimit, offset]
      );

      return res.json({
        success: true,
        stats: {
          totalOutstandingDue: Number(kpi.total_due || 0),
          pendingStudents: Number(kpi.pending_count || 0),
          totalNetFees: Number(kpi.total_net || 0),
          amountCollected: Number(kpi.total_paid || 0),
        },
        total: totalRecords,
        page: pageNum,
        limit: pageLimit,
        totalPages: Math.ceil(totalRecords / pageLimit) || 1,
        students: admissionsRows,
      });
    }

    const cleanPaidCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(paid_amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanTotalCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(total_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanNetCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(net_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanAmountCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanDiscountCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(discount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";

    const paidExpr = `CAST(COALESCE(NULLIF(${cleanPaidCol}, ''), '0') AS DECIMAL(10,2))`;
    const totalFeeExpr = `CAST(COALESCE(NULLIF(${cleanTotalCol}, ''), '0') AS DECIMAL(10,2))`;
    const netFeeExpr = `CAST(COALESCE(NULLIF(${cleanNetCol}, ''), '0') AS DECIMAL(10,2))`;
    const amountExpr = `CAST(COALESCE(NULLIF(${cleanAmountCol}, ''), '0') AS DECIMAL(10,2))`;
    const discountExpr = `CAST(COALESCE(NULLIF(${cleanDiscountCol}, ''), '0') AS DECIMAL(10,2))`;

    const calcNetSqlExpr = `(CASE 
      WHEN ${netFeeExpr} > 0 THEN ${netFeeExpr}
      WHEN ${totalFeeExpr} > 0 THEN GREATEST(0, ${totalFeeExpr} - ${discountExpr})
      WHEN ${amountExpr} > 0 THEN GREATEST(0, ${amountExpr} - ${discountExpr})
      ELSE ${paidExpr}
    END)`;

    const effNetSqlExpr = `GREATEST(${calcNetSqlExpr}, ${paidExpr})`;
    const dueSqlExpr = `GREATEST(0, ${effNetSqlExpr} - ${paidExpr})`;

    let whereClauses = ["(status = '1' OR status IS NULL OR status = '')", "(is_hidden = 0 OR is_hidden IS NULL)", `${dueSqlExpr} > 0`];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause);
      params.push(...studentScope.params);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(student_id LIKE ? OR name LIKE ? OR contact LIKE ? OR email LIKE ? OR course LIKE ? OR batchname LIKE ?)");
      params.push(s, s, s, s, s, s);
    }
    if (course && course !== "all" && course.trim() !== "") {
      whereClauses.push("course = ?");
      params.push(course.trim());
    }
    if (branchid && branchid !== "all" && branchid !== "") {
      whereClauses.push("(branchid = ? OR branchid = (SELECT branchname FROM branches WHERE ID = ? LIMIT 1) OR branchid = (SELECT ID FROM branches WHERE branchname = ? LIMIT 1))");
      params.push(branchid, branchid, branchid);
    }
    if (payment_mode && payment_mode !== "all" && payment_mode !== "") {
      whereClauses.push("payment_mode = ?");
      params.push(payment_mode);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Fetch Dynamic KPI Summary Metrics
    const [kpiRows] = await pool.query(
      `SELECT 
        COUNT(*) as pending_count,
        COALESCE(SUM(${effNetSqlExpr}), 0) as total_net,
        COALESCE(SUM(${paidExpr}), 0) as total_paid,
        COALESCE(SUM(${dueSqlExpr}), 0) as total_due
       FROM students ${whereSql}`,
      params
    );

    const kpi = kpiRows[0] || {};
    const totalRecords = Number(kpi.pending_count || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(200, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    // Fetch student records
    const [students] = await pool.query(
      `SELECT *, 
        ${effNetSqlExpr} as calc_net_fee,
        ${paidExpr} as calc_paid_amount,
        ${dueSqlExpr} as calc_due_amount
       FROM students ${whereSql}
       ORDER BY ID DESC LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset]
    );

    return res.json({
      success: true,
      stats: {
        totalOutstandingDue: Number(kpi.total_due || 0),
        pendingStudents: Number(kpi.pending_count || 0),
        totalNetFees: Number(kpi.total_net || 0),
        amountCollected: Number(kpi.total_paid || 0),
      },
      total: totalRecords,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(totalRecords / pageLimit) || 1,
      students,
    });
  } catch (err) {
    console.error("getOutstandingFees error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/classes
export const getOnlineClasses = async (req, res) => {
  try {
    const { search, batch, classstatus, status } = req.query;

    // Get counts
    const [counts] = await pool.query(
      `SELECT 
        SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) as activeCount,
        SUM(CASE WHEN status = 0 THEN 1 ELSE 0 END) as inactiveCount,
        COUNT(*) as totalCount
       FROM online_classes`
    );

    let whereClauses = [];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      const sVal = status === "Active" ? 1 : status === "Inactive" ? 0 : Number(status);
      whereClauses.push("status = ?");
      params.push(sVal);
    }

    if (classstatus && classstatus !== "" && classstatus !== "all") {
      whereClauses.push("classstatus = ?");
      params.push(classstatus);
    }

    if (batch && batch !== "" && batch !== "all") {
      whereClauses.push("batchlist LIKE ?");
      params.push(`%${batch}%`);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(classname LIKE ? OR faculty LIKE ? OR batchlist LIKE ?)");
      params.push(s, s, s);
    }

    const whereSql = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";

    const [classes] = await pool.query(
      `SELECT ID, status, classname, batchlist, startdate, starttime, endtime, classlink, youtube_url, classstatus, faculty, zoom_meetingid, zoom_password, sortorder, createdon, sessionid 
       FROM online_classes ${whereSql} 
       ORDER BY CAST(sortorder AS DECIMAL(10,2)) ASC, ID ASC`,
      params
    );

    return res.json({
      success: true,
      stats: {
        active: Number(counts[0]?.activeCount || 0),
        inactive: Number(counts[0]?.inactiveCount || 0),
        total: Number(counts[0]?.totalCount || 0),
      },
      classes,
    });
  } catch (err) {
    console.error("getOnlineClasses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/classes
export const createOnlineClass = async (req, res) => {
  try {
    const {
      classname,
      batchlist,
      faculty,
      startdate,
      starttime,
      endtime,
      classlink,
      youtube_url,
      classstatus = "Upcoming",
      zoom_meetingid,
      zoom_password,
      sortorder = 1,
      status = 1,
    } = req.body;

    if (!classname) {
      return res.status(400).json({ success: false, message: "Class name is required" });
    }

    const cleanBatchlist = Array.isArray(batchlist)
      ? batchlist.map(b => (typeof b === "object" && b !== null ? b.value || b.batchname || b.name || b.label : String(b))).filter(Boolean).join(", ")
      : String(batchlist || "");

    const now = new Date();
    const createdon = now.toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const sessionid = Date.now().toString().slice(-12);

    const [result] = await pool.query(
      `INSERT INTO online_classes 
       (classname, batchlist, faculty, startdate, starttime, endtime, classlink, youtube_url, classstatus, zoom_meetingid, zoom_password, sortorder, status, createdon, sessionid, adminid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2')`,
      [
        classname,
        cleanBatchlist,
        faculty || "",
        startdate || "",
        starttime || "",
        endtime || "",
        classlink || "",
        youtube_url || "",
        classstatus,
        zoom_meetingid || "",
        zoom_password || "",
        Number(sortorder) || 1,
        Number(status) || 1,
        createdon,
        sessionid,
      ]
    );

    // Automatically fetch students based on their actual batch/course admission and link them to this class
    try {
      const { uniqueStudents, matchedBatches } = await resolveClassBatchesAndStudents(cleanBatchlist, classname);
      const defaultBatchId = matchedBatches[0]?.ID || null;
      const cDate = startdate || new Date().toISOString().slice(0, 10);
      const initialStatus = classstatus === "Completed" ? "Present" : "Pending";

      for (const st of uniqueStudents) {
        const studentBatchId = st.batchid || defaultBatchId;
        await pool.query(
          `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
           VALUES (?, ?, ?, ?, ?, ?, 'Enrolled in class batch', 'System')
           ON DUPLICATE KEY UPDATE updated_at = NOW()`,
          [studentBatchId, result.insertId, cDate, st.id, st.name, initialStatus]
        );
        if (sessionid) {
          await pool.query(
            `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
             VALUES (?, ?, ?, ?, ?, ?, 'Enrolled in class batch', 'System')
             ON DUPLICATE KEY UPDATE updated_at = NOW()`,
            [studentBatchId, sessionid, cDate, st.id, st.name, initialStatus]
          ).catch(() => { });
        }
      }
    } catch (_autoAttErr) {
      console.warn("Auto attendance seeding on createOnlineClass warning:", _autoAttErr.message);
    }

    return res.json({ success: true, message: "Online class created successfully", id: result.insertId });
  } catch (err) {
    console.error("createOnlineClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/classes/:id
export const updateOnlineClass = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      classname,
      batchlist,
      faculty,
      startdate,
      starttime,
      endtime,
      classlink,
      youtube_url,
      classstatus,
      zoom_meetingid,
      zoom_password,
      sortorder,
      status,
    } = req.body;

    const updates = [];
    const params = [];

    if (classname !== undefined) {
      updates.push("classname = ?");
      params.push(classname);
    }
    if (batchlist !== undefined) {
      const cleanBatchlist = Array.isArray(batchlist)
        ? batchlist.map(b => (typeof b === "object" && b !== null ? b.value || b.batchname || b.name || b.label : String(b))).filter(Boolean).join(", ")
        : String(batchlist || "");
      updates.push("batchlist = ?");
      params.push(cleanBatchlist);
    }
    if (faculty !== undefined) {
      updates.push("faculty = ?");
      params.push(faculty);
    }
    if (startdate !== undefined) {
      updates.push("startdate = ?");
      params.push(startdate);
    }
    if (starttime !== undefined) {
      updates.push("starttime = ?");
      params.push(starttime);
    }
    if (endtime !== undefined) {
      updates.push("endtime = ?");
      params.push(endtime);
    }
    if (classlink !== undefined) {
      updates.push("classlink = ?");
      params.push(classlink);
    }
    if (youtube_url !== undefined) {
      updates.push("youtube_url = ?");
      params.push(youtube_url);
    }
    if (classstatus !== undefined) {
      updates.push("classstatus = ?");
      params.push(classstatus);
    }
    if (zoom_meetingid !== undefined) {
      updates.push("zoom_meetingid = ?");
      params.push(zoom_meetingid);
    }
    if (zoom_password !== undefined) {
      updates.push("zoom_password = ?");
      params.push(zoom_password);
    }
    if (sortorder !== undefined) {
      updates.push("sortorder = ?");
      params.push(Number(sortorder));
    }
    if (status !== undefined) {
      updates.push("status = ?");
      params.push(Number(status));
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    await pool.query(
      `UPDATE online_classes SET ${updates.join(", ")} WHERE ID = ?`,
      params
    );

    return res.json({ success: true, message: "Class updated successfully" });
  } catch (err) {
    console.error("updateOnlineClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/classes/:id
export const deleteOnlineClass = async (req, res) => {
  try {
    const { id } = req.params;
    const cleanId = String(id || "").trim();

    // Check if there is a sessionid or tutorarc class id linked
    let sessionIds = [];
    try {
      const [rows] = await pool.query(
        "SELECT sessionid FROM online_classes WHERE ID = ? OR sessionid = ?",
        [cleanId, cleanId]
      );
      sessionIds = rows.map((r) => r.sessionid).filter(Boolean);
    } catch (_) { }

    await pool.query("DELETE FROM online_classes WHERE ID = ? OR sessionid = ?", [cleanId, cleanId]);

    // Also remove from tutorarc_live_class and lms_attendance if linked
    if (sessionIds.length > 0) {
      for (const sid of sessionIds) {
        await pool.query("DELETE FROM tutorarc_live_class WHERE session_id = ? OR id = ?", [sid, sid]).catch(() => { });
        await pool.query("DELETE FROM lms_attendance WHERE class_id = ? OR class_id = ?", [sid, sid]).catch(() => { });
      }
    }
    await pool.query("DELETE FROM lms_attendance WHERE class_id = ?", [cleanId]).catch(() => { });

    return res.json({ success: true, message: "Class deleted successfully" });
  } catch (err) {
    console.error("deleteOnlineClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/leads-manager
let techLead2CollegeColChecked = false;
const ensureTechLead2CollegeColumn = async () => {
  if (techLead2CollegeColChecked) return;
  try {
    await pool.query("ALTER TABLE tech_lead2 ADD COLUMN collegelist TEXT DEFAULT NULL");
  } catch (_) { }
  techLead2CollegeColChecked = true;
};

const fetchAvailableColleges = async () => {
  let colleges = [];
  const collegeMap = new Map();
  try {
    const [collegeRows] = await pool.query(
      "SELECT ID, name, collegename FROM `25_admin_sr` WHERE type = 'College' OR designation = 'College' OR (collegename IS NOT NULL AND collegename != '') ORDER BY ID ASC"
    );
    if (Array.isArray(collegeRows) && collegeRows.length > 0) {
      colleges = collegeRows.map((c) => ({
        id: c.ID,
        name: c.collegename || c.name,
        contactPerson: c.name,
      }));
      collegeRows.forEach((c) => {
        collegeMap.set(String(c.ID), c.collegename || c.name);
      });
    }
  } catch (colErr) {
    console.warn("Colleges lookup warning:", colErr.message);
  }
  if (colleges.length === 0) {
    colleges = [
      { id: 21, name: "Nalanda College" },
      { id: 22, name: "The Design Village Noida" },
      { id: 23, name: "World University of Design" },
      { id: 24, name: "FLAME University" },
      { id: 25, name: "KRMU, Gurugram" },
    ];
    colleges.forEach((c) => collegeMap.set(String(c.id), c.name));
  }
  return { colleges, collegeMap };
};

const LEAD_PERSON_KEY_SQL = `CASE
  WHEN TRIM(COALESCE(contact, '')) != '' THEN
    CASE
      WHEN CHAR_LENGTH(REPLACE(REPLACE(REPLACE(TRIM(contact), ' ', ''), '-', ''), '+', '')) >= 10
        THEN RIGHT(REPLACE(REPLACE(REPLACE(TRIM(contact), ' ', ''), '-', ''), '+', ''), 10)
      ELSE LOWER(TRIM(contact))
    END
  WHEN TRIM(COALESCE(email, '')) != '' THEN LOWER(TRIM(email))
  ELSE CONCAT('id:', ID)
END`;

export const getLeadsManager = async (req, res) => {
  try {
    await ensureTechLead2CollegeColumn();
    const {
      search,
      source,
      status,
      from,
      to,
      startDate,
      endDate,
      leadStage,
      owner,
      campaign,
      queryFor,
      verified,
      page = 1,
      limit = 100,
    } = req.query;
    const userCtx = await getUserContext(req);

    let whereClauses = ["(hide = 0 OR hide IS NULL)"];
    let params = [];

    // Apply user scoping for non-admin users
    const leadScope = getLeadUserScope(userCtx);
    if (leadScope.clause) {
      whereClauses.push(leadScope.clause);
      params.push(...leadScope.params);
    }

    const toISODateString = (val) => {
      if (!val || typeof val !== "string") return null;
      const trimmed = val.trim();
      if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
        const [d, m, y] = trimmed.split("-");
        return `${y}-${m}-${d}`;
      }
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
        const [d, m, y] = trimmed.split("/");
        return `${y}-${m}-${d}`;
      }
      if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
        return trimmed.slice(0, 10);
      }
      return trimmed;
    };

    const effectiveFrom = toISODateString(startDate || from);
    const effectiveTo = toISODateString(endDate || to);

    if (effectiveFrom) {
      whereClauses.push("rd >= ?");
      params.push(effectiveFrom);
    }
    if (effectiveTo) {
      whereClauses.push("rd <= ?");
      params.push(effectiveTo);
    }
    if (source && source !== "all") {
      const sources = Array.isArray(source) ? source : source.split(",").map(s => s.trim()).filter(Boolean);
      if (sources.length > 0) {
        const sourceConds = [];
        sources.forEach((src) => {
          if (src.toLowerCase() === "not mapped") {
            sourceConds.push("(utm_source IS NULL OR TRIM(utm_source) = '' OR LOWER(TRIM(utm_source)) = 'not mapped')");
          } else {
            sourceConds.push("LOWER(TRIM(utm_source)) = LOWER(?)");
            params.push(src);
          }
        });
        whereClauses.push(`(${sourceConds.join(" OR ")})`);
      }
    }
    if (status && status !== "all") {
      whereClauses.push("leadstatus = ?");
      params.push(status);
    }
    if (leadStage && leadStage.trim() !== "" && leadStage !== "all") {
      const stages = Array.isArray(leadStage) ? leadStage : leadStage.split(",").map(s => s.trim()).filter(Boolean);
      const buildStageCondition = (stageName) => {
        if (stageName.toLowerCase() === "untouched") {
          return {
            clause: "(leadstatus IS NULL OR TRIM(leadstatus) = '' OR LOWER(TRIM(leadstatus)) = 'untouched' OR leadsubstage LIKE ?)",
            values: ["%Untouched%"],
          };
        }
        const ls = `%${stageName}%`;
        return {
          clause: "(leadstatus LIKE ? OR leadsubstage LIKE ?)",
          values: [ls, ls],
        };
      };
      if (stages.length === 1) {
        const cond = buildStageCondition(stages[0]);
        whereClauses.push(cond.clause);
        params.push(...cond.values);
      } else if (stages.length > 1) {
        const built = stages.map(buildStageCondition);
        whereClauses.push(`(${built.map((c) => c.clause).join(" OR ")})`);
        built.forEach((c) => params.push(...c.values));
      }
    }
    if (owner && owner.trim() !== "" && owner !== "all") {
      const owners = Array.isArray(owner) ? owner : owner.split(",").map(o => o.trim()).filter(Boolean);
      if (owners.length === 1) {
        const ow = `%${owners[0]}%`;
        whereClauses.push("(owner LIKE ? OR assignid LIKE ?)");
        params.push(ow, ow);
      } else if (owners.length > 1) {
        const ownerOrs = owners.map(() => "(owner LIKE ? OR assignid LIKE ?)").join(" OR ");
        whereClauses.push(`(${ownerOrs})`);
        owners.forEach(o => {
          const ow = `%${o}%`;
          params.push(ow, ow);
        });
      }
    }
    if (campaign && campaign.trim() !== "" && campaign !== "all") {
      const camps = Array.isArray(campaign) ? campaign : campaign.split(",").map(c => c.trim()).filter(Boolean);
      if (camps.length === 1) {
        const camp = `%${camps[0]}%`;
        whereClauses.push("(utm_campaign LIKE ? OR utm_source LIKE ? OR remarks LIKE ?)");
        params.push(camp, camp, camp);
      } else if (camps.length > 1) {
        const campOrs = camps.map(() => "(utm_campaign LIKE ? OR utm_source LIKE ? OR remarks LIKE ?)").join(" OR ");
        whereClauses.push(`(${campOrs})`);
        camps.forEach(c => {
          const camp = `%${c}%`;
          params.push(camp, camp, camp);
        });
      }
    }
    if (queryFor && queryFor.trim() !== "" && queryFor !== "all") {
      const qfs = Array.isArray(queryFor) ? queryFor : queryFor.split(",").map(q => q.trim()).filter(Boolean);
      if (qfs.length === 1) {
        const qf = `%${qfs[0]}%`;
        whereClauses.push("(utm_campaign LIKE ? OR utm_source LIKE ? OR course LIKE ? OR preparing_for LIKE ? OR course_preparation LIKE ? OR remarks LIKE ?)");
        params.push(qf, qf, qf, qf, qf, qf);
      } else if (qfs.length > 1) {
        const qfOrs = qfs.map(() => "(utm_campaign LIKE ? OR utm_source LIKE ? OR course LIKE ? OR preparing_for LIKE ? OR course_preparation LIKE ? OR remarks LIKE ?)").join(" OR ");
        whereClauses.push(`(${qfOrs})`);
        qfs.forEach(q => {
          const qf = `%${q}%`;
          params.push(qf, qf, qf, qf, qf, qf);
        });
      }
    }
    if (verified !== undefined && verified !== "" && verified !== "all") {
      whereClauses.push("verified = ?");
      params.push(Number(verified));
    }
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(name LIKE ? OR contact LIKE ? OR acontact LIKE ? OR email LIKE ? OR city LIKE ? OR state LIKE ? OR course LIKE ? OR utm_source LIKE ? OR owner LIKE ?)");
      params.push(s, s, s, s, s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Exact dynamic SQL KPI calculations (grouped by unique person so repeat leads don't duplicate rows)
    const [kpiRows] = await pool.query(
      `SELECT
        COUNT(*) as total,
        COUNT(CASE WHEN is_verified = 1 THEN 1 END) as verified_count,
        COUNT(CASE WHEN (is_verified = 0 OR is_verified IS NULL) THEN 1 END) as unverified_count
       FROM (
         SELECT MAX(verified) AS is_verified
         FROM tech_lead2
         ${whereSql}
         GROUP BY ${LEAD_PERSON_KEY_SQL}
       ) grouped_leads`,
      params
    );
    const total = Number(kpiRows[0]?.total || 0);
    const verifiedCount = Number(kpiRows[0]?.verified_count || 0);
    const unverifiedCount = Number(kpiRows[0]?.unverified_count || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(10000, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    // Fetch latest lead ID + total lead count per person, ordered by latest lead first
    const [groupedPage] = await pool.query(
      `SELECT MAX(ID) AS latest_id, COUNT(*) AS lead_count, MAX(rd) AS latest_rd
       FROM tech_lead2
       ${whereSql}
       GROUP BY ${LEAD_PERSON_KEY_SQL}
       ORDER BY latest_rd DESC, latest_id DESC
       LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset]
    );

    let leads = [];
    if (groupedPage.length > 0) {
      const latestIds = groupedPage.map((g) => g.latest_id);
      const countById = new Map(groupedPage.map((g) => [Number(g.latest_id), Number(g.lead_count || 1)]));
      const [leadRows] = await pool.query(
        `SELECT ID, status, sessionid, assignid, name, email, contact, acontact, city, state, utm_source, utm_campaign, leadstatus, leadsubstage, verified, course, centre, owner, grade, location_preference, collegelist, course_preparation, preparing_for, fee_budget, location, createdon, rd, remarks
         FROM tech_lead2
         WHERE ID IN (?)
         ORDER BY rd DESC, ID DESC`,
        [latestIds]
      );
      leads = leadRows.map((row) => ({
        ...row,
        lead_count: countById.get(Number(row.ID)) || 1,
      }));
    }

    const { colleges } = await fetchAvailableColleges();

    return res.json({
      success: true,
      total,
      verifiedCount,
      unverifiedCount,
      colleges,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(total / pageLimit),
      leads,
    });
  } catch (err) {
    console.error("getLeadsManager error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/college-leads
export const getCollegeLeads = async (req, res) => {
  try {
    const {
      status,
      startDate = "2025-01-01",
      endDate,
      state,
      city,
      search,
      page = 1,
      limit = 250,
    } = req.query;
    const userCtx = await getUserContext(req);

    const whereClauses = ["1=1"];
    const params = [];

    // Apply user scoping for non-admin users (e.g. college partners see only their assigned leads)
    const leadScope = getLeadUserScope(userCtx);
    if (leadScope.clause) {
      whereClauses.push(leadScope.clause);
      params.push(...leadScope.params);
    }

    let isoStartDate = startDate;
    if (startDate && startDate.includes("-") && startDate.split("-")[0].length === 2) {
      const [d, m, y] = startDate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }
    let isoEndDate = endDate;
    if (endDate && endDate.includes("-") && endDate.split("-")[0].length === 2) {
      const [d, m, y] = endDate.split("-");
      isoEndDate = `${y}-${m}-${d}`;
    }

    if (isoStartDate) {
      whereClauses.push("rd >= ?");
      params.push(isoStartDate);
    }
    if (isoEndDate) {
      whereClauses.push("rd <= ?");
      params.push(isoEndDate);
    }
    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("status = ?");
      params.push(Number(status));
    }
    if (state && state.trim() !== "") {
      whereClauses.push("state = ?");
      params.push(state.trim());
    }
    if (city && city.trim() !== "") {
      whereClauses.push("city = ?");
      params.push(city.trim());
    }
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(name LIKE ? OR email LIKE ? OR contact LIKE ? OR collegelist LIKE ?)");
      params.push(s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Fetch colleges dynamically from 25_admin_sr for lookup mapping and UI
    let colleges = [];
    const collegeMap = new Map();
    try {
      const [collegeRows] = await pool.query(
        "SELECT ID, name, collegename FROM `25_admin_sr` WHERE type = 'College' OR designation = 'College' OR (collegename IS NOT NULL AND collegename != '') ORDER BY ID ASC"
      );
      if (Array.isArray(collegeRows) && collegeRows.length > 0) {
        colleges = collegeRows.map((c) => ({
          id: c.ID,
          name: c.collegename || c.name,
          contactPerson: c.name,
        }));
        collegeRows.forEach((c) => {
          collegeMap.set(String(c.ID), c.collegename || c.name);
        });
      }
    } catch (colErr) {
      console.warn("Colleges lookup warning:", colErr.message);
    }

    if (colleges.length === 0) {
      colleges = [
        { id: 21, name: "Nalanda College" },
        { id: 22, name: "The Design Village Noida" },
        { id: 23, name: "World University of Design" },
        { id: 24, name: "FLAME University" },
        { id: 25, name: "KRMU, Gurugram" },
      ];
      colleges.forEach((c) => collegeMap.set(String(c.id), c.name));
    }

    // College leads are stored in tech_lead1 (total: 7,833 records)
    let total = 0;
    try {
      const [cnt1] = await pool.query(`SELECT COUNT(*) as total FROM \`tech_lead1\` ${whereSql}`, params);
      total = Number(cnt1[0]?.total || 0);
    } catch (cntErr) {
      console.error("Count query error:", cntErr.message);
    }

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(1000, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const selectSql = `
      SELECT ID, name, email, contact, acontact, state, city, course, centre, owner, collegelist, sessionid, rd, status, createdon, remarks
      FROM \`tech_lead1\` ${whereSql}
      ORDER BY (
        CASE 
          WHEN rd LIKE '____-__-__%' THEN STR_TO_DATE(SUBSTRING(rd, 1, 10), '%Y-%m-%d')
          WHEN rd LIKE '__/__/____%' THEN STR_TO_DATE(SUBSTRING(rd, 1, 10), '%d/%m/%Y')
          WHEN rd LIKE '__-__-____%' THEN STR_TO_DATE(SUBSTRING(rd, 1, 10), '%d-%m-%Y')
          WHEN createdon LIKE '__/__/____%' THEN STR_TO_DATE(SUBSTRING(createdon, 1, 10), '%d/%m/%Y')
          ELSE rd
        END
      ) DESC, ID DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(selectSql, [...params, pageLimit, offset]);

    const leads = rows.map((r) => {
      const colListStr = r.collegelist || "";
      const collegeNames = colListStr
        .split(",")
        .map((id) => collegeMap.get(id.trim()) || id.trim())
        .filter(Boolean)
        .join(", ");

      return {
        ...r,
        collegelist: colListStr,
        collegeNames: collegeNames || colListStr,
        location_preference: colListStr,
      };
    });

    return res.json({
      success: true,
      total,
      colleges,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(total / pageLimit) || 1,
      leads,
    });
  } catch (err) {
    console.error("getCollegeLeads error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/college-leads/:id/allot
export const allotCollegeLead = async (req, res) => {
  try {
    const userCtx = await getUserContext(req);
    const userRole = (userCtx.role || "").toLowerCase();
    const userDesig = (userCtx.designation || "").toLowerCase();
    const isPrivileged =
      userCtx.isAdmin ||
      userCtx.isSuperAdmin ||
      userCtx.isManager ||
      userRole.includes("manager") ||
      userDesig.includes("manager") ||
      userRole.includes("admin") ||
      userDesig.includes("admin");

    if (!isPrivileged) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only Super Admins, Admins, and Managers can allocate colleges.",
      });
    }

    const { id } = req.params;
    const { college, collegelist } = req.body;
    const val = college !== undefined ? college : (collegelist !== undefined ? collegelist : "");
    const collegeStr = String(val || "").trim();

    await pool.query(
      "UPDATE `tech_lead1` SET collegelist = ? WHERE ID = ?",
      [collegeStr, id]
    );

    return res.json({ success: true, message: `College allotment updated successfully.` });
  } catch (err) {
    console.error("allotCollegeLead error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/college-leads/bulk-assign
export const bulkAssignColleges = async (req, res) => {
  try {
    const userCtx = await getUserContext(req);
    const userRole = (userCtx.role || "").toLowerCase();
    const userDesig = (userCtx.designation || "").toLowerCase();
    const isPrivileged =
      userCtx.isAdmin ||
      userCtx.isSuperAdmin ||
      userCtx.isManager ||
      userRole.includes("manager") ||
      userDesig.includes("manager") ||
      userRole.includes("admin") ||
      userDesig.includes("admin");

    if (!isPrivileged) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only Super Admins, Admins, and Managers can allocate colleges.",
      });
    }

    const { ids, collegelist, colleges } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "Please select at least one lead." });
    }

    const collegesStr = collegelist !== undefined
      ? String(collegelist).trim()
      : (Array.isArray(colleges) ? colleges.join(",").trim() : String(colleges || "").trim());

    await pool.query(
      "UPDATE `tech_lead1` SET `collegelist` = ? WHERE ID IN (?)",
      [collegesStr, ids]
    );

    return res.json({
      success: true,
      message: `Assigned colleges to ${ids.length} leads successfully`,
    });
  } catch (err) {
    console.error("bulkAssignColleges error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/download-question-leads
export const getDownloadQuestionLeads = async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      course,
      city,
      state,
      search,
      page = 1,
      limit = 25,
    } = req.query;
    const userCtx = await getUserContext(req);

    const whereClauses = ["1=1"];
    const params = [];

    // Apply center / city filter for non-admins if assigned
    if (!userCtx.isAdmin && userCtx.center && userCtx.center.trim() !== "") {
      whereClauses.push("(city LIKE ? OR location LIKE ?)");
      params.push(`%${userCtx.center.trim()}%`, `%${userCtx.center.trim()}%`);
    }

    if (startDate && startDate !== "") {
      whereClauses.push("(rd >= ? OR createdon >= ?)");
      params.push(startDate, startDate);
    }
    if (endDate && endDate !== "") {
      whereClauses.push("(rd <= ? OR createdon <= ?)");
      params.push(endDate, endDate);
    }
    if (course && course.trim() !== "") {
      whereClauses.push("course LIKE ?");
      params.push(`%${course.trim()}%`);
    }
    if (city && city.trim() !== "") {
      whereClauses.push("city LIKE ?");
      params.push(`%${city.trim()}%`);
    }
    if (state && state.trim() !== "") {
      whereClauses.push("state LIKE ?");
      params.push(`%${state.trim()}%`);
    }
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(name LIKE ? OR email LIKE ? OR contact LIKE ? OR city LIKE ? OR course LIKE ? OR sessionid LIKE ?)");
      params.push(s, s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    let targetTable = "download_leads";
    let total = 0;
    let leads = [];

    try {
      const [countRows] = await pool.query(
        `SELECT COUNT(*) as total FROM \`${targetTable}\` ${whereSql}`,
        params
      );
      total = Number(countRows[0]?.total || 0);
    } catch (e1) {
      try {
        targetTable = "tech_lead2";
        const techWhere = "WHERE (utm_source LIKE '%download%' OR utm_source LIKE '%question%' OR utm_campaign LIKE '%question%' OR remarks LIKE '%question%' OR remarks LIKE '%download%' OR 1=1)";
        const [countRows] = await pool.query(
          `SELECT COUNT(*) as total FROM \`${targetTable}\` ${techWhere}`,
          []
        );
        total = Number(countRows[0]?.total || 0);
      } catch (e2) {
        total = 0;
      }
    }

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(10000, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    try {
      if (targetTable === "download_leads") {
        const [rows] = await pool.query(
          `SELECT ID, name, email, contact, city, state, course, status, sessionid, createdon, rd, utm_source, utm_campaign, utm_medium, location 
           FROM \`download_leads\` ${whereSql} ORDER BY ID DESC LIMIT ? OFFSET ?`,
          [...params, pageLimit, offset]
        );
        leads = rows;
      } else {
        const [rows] = await pool.query(
          `SELECT ID, name, email, contact, city, state, course, status, createdon, rd, remarks 
           FROM \`tech_lead2\` WHERE hide = 0 ORDER BY rd DESC, ID DESC LIMIT ? OFFSET ?`,
          [pageLimit, offset]
        );
        leads = rows;
      }
    } catch (errQ) {
      console.error("Error querying leads:", errQ);
      leads = [];
    }

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(total / pageLimit),
      leads,
    });
  } catch (error) {
    console.error("Error in getDownloadQuestionLeads:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch download question leads",
      error: error.message,
    });
  }
};

// GET /api/user-access
export const getUserAccess = async (req, res) => {
  try {
    const userCtx = await getUserContext(req);
    let query = "SELECT ID, pre, name, name as username, contact, email, password, designation, city as center, role, type, admin, status, branchid, rd as date, pic, subject, sessionid, permissions FROM `25_admin_sr` WHERE (hide = 0 OR hide IS NULL OR hide = '0')";
    let params = [];

    if (!userCtx.isAdmin && userCtx.id) {
      query += " AND ID = ?";
      params.push(userCtx.id);
    }

    query += " ORDER BY ID DESC";
    const [users] = await pool.query(query, params);
    return res.json({ success: true, users });
  } catch (err) {
    console.error("getUserAccess error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/settings/all
export const getOperationalSettings = async (req, res) => {
  try {
    const [branches] = await pool.query(
      `SELECT b.ID, b.branchname, b.address, b.status, b.createdon, b.assignid, b.teamname, b.branchint,
              u.name as counselor_name, u.ID as counselor_id
       FROM branches b
       LEFT JOIN \`25_admin_sr\` u ON b.assignid = u.ID
       WHERE (b.hide = 0 OR b.hide IS NULL OR b.hide = '0')
       ORDER BY b.ID DESC`
    );
    const [courses] = await pool.query(
      `SELECT c.ID, c.coursename, c.tagline, c.tagline AS subtitle, c.fees, c.sortorder, c.status, c.createdon, c.sessionid, c.description, c.description AS discription, c.adminid, c.assigned_staff,
              u.name as staff_name, u.designation as staff_designation
       FROM course c
       LEFT JOIN \`25_admin_sr\` u ON c.adminid = u.ID
       WHERE (c.is_hidden = 0 OR c.is_hidden IS NULL)
       ORDER BY c.ID DESC`
    );
    const [staffList] = await pool.query(
      "SELECT ID, name, designation, type, email FROM `25_admin_sr` WHERE status = 1 ORDER BY ID ASC"
    );
    const [sources] = await pool.query("SELECT ID, source, status, sortorder, authstatus, createdon FROM leadsource ORDER BY ID DESC");
    const [statuses] = await pool.query("SELECT ID, leadstatus, remarks, status, sortorder, substage, leadstatusid, createdon, sessionid FROM leadstatus ORDER BY sortorder DESC, ID DESC");
    // Auto-sync ended batches (end_date < today -> status = 0, published_web = 'Unpublished')
    // and inactive batches (status = 0 -> published_web = 'Unpublished')
    try {
      await pool.query(
        `UPDATE batches 
         SET status = 0, published_web = 'Unpublished' 
         WHERE end_date IS NOT NULL 
           AND TRIM(end_date) != '' 
           AND STR_TO_DATE(end_date, '%Y-%m-%d') < CURDATE() 
           AND (status != 0 OR published_web != 'Unpublished')`
      );
      await pool.query(
        `UPDATE batches 
         SET published_web = 'Unpublished' 
         WHERE status = 0 AND (published_web IS NULL OR published_web != 'Unpublished')`
      );
    } catch (syncErr) {
      console.warn("Auto-sync batches status warning:", syncErr.message);
    }

    const [batches] = await pool.query(
      `SELECT b.ID, b.batchname, b.course, b.fees, b.faculty, b.center_name, b.batch_type, b.year, b.sortorder, b.status, b.createdon, b.sessionid, b.description, b.published_web, b.start_date, b.end_date,
              COALESCE(c.coursename, b.package, '') as coursename,
              COALESCE(b.package, c.coursename, '') as package
       FROM batches b
       LEFT JOIN course c ON b.course = c.ID
       WHERE (b.is_hidden = 0 OR b.is_hidden IS NULL)
       ORDER BY b.ID DESC`
    );

    let hiddenCoursesCount = 0;
    let hiddenBatchesCount = 0;
    let hiddenStats = { hiddenCourses: 0, hiddenBatches: 0, hiddenStudents: 0, deletedCourses: 0, deletedBatches: 0, deletedStudents: 0 };
    try {
      const [[counts]] = await pool.query(`
        SELECT
          (SELECT COUNT(*) FROM course WHERE is_hidden = 1) as hiddenCourses,
          (SELECT COUNT(*) FROM batches WHERE is_hidden = 1) as hiddenBatches,
          (SELECT COUNT(*) FROM students WHERE is_hidden = 1) as hiddenStudents
      `);
      if (counts) {
        hiddenCoursesCount = Number(counts.hiddenCourses || 0);
        hiddenBatchesCount = Number(counts.hiddenBatches || 0);
        hiddenStats = {
          hiddenCourses: Number(counts.hiddenCourses || 0),
          hiddenBatches: Number(counts.hiddenBatches || 0),
          hiddenStudents: Number(counts.hiddenStudents || 0),
          deletedCourses: Number(counts.hiddenCourses || 0),
          deletedBatches: Number(counts.hiddenBatches || 0),
          deletedStudents: Number(counts.hiddenStudents || 0),
        };
      }
    } catch (_hErr) { }

    // Aggregate batch_count and student_count per course
    const batchCountMap = new Map();
    (batches || []).forEach((b) => {
      const cId = String(b.course || "");
      const cPkg = String(b.package || b.coursename || "").trim().toLowerCase();
      if (cId) batchCountMap.set(`id_${cId}`, (batchCountMap.get(`id_${cId}`) || 0) + 1);
      if (cPkg) batchCountMap.set(`pkg_${cPkg}`, (batchCountMap.get(`pkg_${cPkg}`) || 0) + 1);
    });

    const studentEnrollMap = new Map();
    const batchStudentEnrollMap = new Map();
    try {
      const [stuRows] = await pool.query(
        `SELECT DISTINCT s.ID, s.course, s.batchid, s.batchname, ce.course_id, ce.batch_id
         FROM students s
         LEFT JOIN course_enrollments ce ON s.ID = ce.student_id
         WHERE (s.is_hidden = 0 OR s.is_hidden IS NULL) AND (s.status = 1 OR s.status IS NULL)`
      );
      (stuRows || []).forEach((st) => {
        // Course mapping
        const cId = st.course_id ? String(st.course_id) : "";
        const cName = st.course ? String(st.course).trim().toLowerCase() : "";
        if (cId) {
          if (!studentEnrollMap.has(`id_${cId}`)) studentEnrollMap.set(`id_${cId}`, new Set());
          studentEnrollMap.get(`id_${cId}`).add(st.ID);
        }
        if (cName) {
          if (!studentEnrollMap.has(`name_${cName}`)) studentEnrollMap.set(`name_${cName}`, new Set());
          studentEnrollMap.get(`name_${cName}`).add(st.ID);
        }

        // Batch mapping
        if (st.batch_id) {
          const ceBId = String(st.batch_id);
          if (!batchStudentEnrollMap.has(`id_${ceBId}`)) batchStudentEnrollMap.set(`id_${ceBId}`, new Set());
          batchStudentEnrollMap.get(`id_${ceBId}`).add(st.ID);
        }
        if (st.batchid) {
          const sBId = String(st.batchid);
          if (!batchStudentEnrollMap.has(`id_${sBId}`)) batchStudentEnrollMap.set(`id_${sBId}`, new Set());
          batchStudentEnrollMap.get(`id_${sBId}`).add(st.ID);
        }
        if (st.batchname) {
          const sBName = String(st.batchname).trim().toLowerCase();
          if (!batchStudentEnrollMap.has(`name_${sBName}`)) batchStudentEnrollMap.set(`name_${sBName}`, new Set());
          batchStudentEnrollMap.get(`name_${sBName}`).add(st.ID);
        }
      });
    } catch (_) { }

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

    const enrichedBatches = (batches || []).map((b) => {
      const bIdStr = String(b.ID);
      const bNameStr = String(b.batchname || "").trim().toLowerCase();
      const bStuSet = new Set([
        ...(batchStudentEnrollMap.get(`id_${bIdStr}`) || []),
        ...(batchStudentEnrollMap.get(`name_${bNameStr}`) || []),
      ]);
      return {
        ...b,
        student_count: bStuSet.size,
      };
    });

    return res.json({
      success: true,
      branches,
      courses: enrichedCourses,
      sources,
      statuses,
      batches: enrichedBatches,
      staffList,
      hiddenCoursesCount,
      hiddenBatchesCount,
      hiddenStats,
    });
  } catch (err) {
    console.error("getOperationalSettings error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/change-password
export const changePassword = async (req, res) => {
  try {
    const { contact, oldPassword, newPassword } = req.body;
    if (!contact || !oldPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const [rows] = await pool.query(
      "SELECT * FROM `25_admin_sr` WHERE (contact = ? OR username = ?) AND status = 1 LIMIT 1",
      [contact, contact]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const user = rows[0];
    const oldMd5 = crypto.createHash("md5").update(oldPassword).digest("hex");
    const currentPass = user.password || "";

    if (currentPass !== oldPassword && currentPass !== oldMd5) {
      return res.status(401).json({ success: false, message: "Incorrect current password" });
    }

    // Update password
    await pool.query(
      "UPDATE `25_admin_sr` SET password = ? WHERE ID = ?",
      [newPassword, user.ID]
    );

    return res.json({ success: true, message: "Password updated successfully!" });
  } catch (err) {
    console.error("changePassword error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/sidebar-menu
export const getSidebarMenu = async (req, res) => {
  try {
    const isAll = req.query.all === "true" || req.query.all === "1" || req.query.all === true;
    const userId = !isAll ? (req.query.userId || req.headers["x-active-user-id"] || req.cookies.pahal_admin_id) : null;
    let permissions = null;
    let isMasterAdminWithoutPerms = false;

    if (userId && !isAll) {
      const [userRows] = await pool.query("SELECT admin, permissions, type, designation, role FROM `25_admin_sr` WHERE ID = ?", [userId]);
      if (userRows.length > 0) {
        const u = userRows[0];
        const tLower = (u.type || "").toLowerCase().trim();
        const dLower = (u.designation || "").toLowerCase().trim();

        // Master Web Admin has unrestricted access ONLY if no specific permissions string is configured
        isMasterAdminWithoutPerms = (Number(u.admin) === 1 || tLower === "admin" || dLower === "web admin") && (!u.permissions || u.permissions.trim() === "");

        // All other users, including Super Admin, obey the Panel Module Permissions set by Web Admin
        if (!isMasterAdminWithoutPerms && u.permissions && u.permissions.trim() !== "") {
          permissions = u.permissions.split(",").map(s => Number(s.trim())).filter(n => !isNaN(n) && n > 0);
        }
      }
    }

    const [mainMenus] = await pool.query(
      "SELECT ID, status, allotstatus, category, pagename, page_url, sort, submenudetails, tab_icon, icon_color FROM `25_page_structure` WHERE category = 1 AND status = 1 AND hide = 0 ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, ID ASC"
    );

    const [subMenus] = await pool.query(
      "SELECT ID, status, allotstatus, category, pagename, page_url, sort, tab_icon, icon_color FROM `25_page_structure` WHERE category = 0 AND status = 1 AND hide = 0 ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, ID ASC"
    );

    const subMenuMap = new Map();
    subMenus.forEach((s) => subMenuMap.set(String(s.ID), s));

    let menuTree = mainMenus.map((main) => {
      // If user has specific permissions set, verify main menu ID is permitted
      if (!isAll && !isMasterAdminWithoutPerms && permissions && !permissions.includes(main.ID)) {
        return null;
      }

      let items = [];
      if (main.submenudetails) {
        const ids = main.submenudetails.split(",").map((s) => s.trim()).filter(Boolean);
        for (const id of ids) {
          const sub = subMenuMap.get(id);
          if (sub) {
            if (isAll || isMasterAdminWithoutPerms || !permissions || permissions.includes(sub.ID)) {
              items.push(sub);
            }
          }
        }
        items.sort((a, b) => parseFloat(a.sort || 0) - parseFloat(b.sort || 0));
      }

      return {
        id: main.ID,
        name: main.pagename,
        url: main.page_url,
        icon: main.tab_icon,
        sort: main.sort,
        submenus: items.map((sub) => ({
          id: sub.ID,
          name: sub.pagename,
          url: sub.page_url,
          icon: sub.tab_icon,
          sort: sub.sort,
        })),
      };
    });

    menuTree = menuTree.filter(Boolean);

    // Also include LMS modules from lms_page_structure so Admin can control permissions across both CRM and LMS
    try {
      const [lmsMain] = await pool.query(
        "SELECT id as ID, category, pagename, page_url, sort, submenudetails, tab_icon FROM `lms_page_structure` WHERE category = 1 AND status = 1 AND hide = 0 ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, id ASC"
      );
      const [lmsSubs] = await pool.query(
        "SELECT id as ID, category, pagename, page_url, sort, tab_icon FROM `lms_page_structure` WHERE category = 0 AND status = 1 AND hide = 0 ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, id ASC"
      );
      const lmsSubMap = new Map();
      lmsSubs.forEach((s) => lmsSubMap.set(String(s.ID), s));

      const lmsTree = lmsMain
        .map((main) => {
          if (main.ID === 1) return null; // Avoid duplicating Dashboard which is already in CRM mainMenus
          if (!isAll && !isMasterAdminWithoutPerms && permissions && !permissions.includes(main.ID)) {
            return null;
          }
          let items = [];
          if (main.submenudetails) {
            const ids = String(main.submenudetails).split(",").map((s) => s.trim()).filter(Boolean);
            for (const id of ids) {
              const sub = lmsSubMap.get(id);
              if (sub) {
                if (isAll || isMasterAdminWithoutPerms || !permissions || permissions.includes(sub.ID)) {
                  items.push(sub);
                }
              }
            }
          }
          return {
            id: main.ID,
            name: main.pagename,
            url: main.page_url,
            icon: main.tab_icon,
            sort: main.sort,
            submenus: items.map((sub) => ({
              id: sub.ID,
              name: sub.pagename,
              url: sub.page_url,
              icon: sub.tab_icon,
              sort: sub.sort,
            })),
          };
        })
        .filter(Boolean);

      menuTree = [...menuTree, ...lmsTree];
    } catch (e) {
      // lms_page_structure table optional fallback
    }

    return res.json({ success: true, menu: menuTree });
  } catch (err) {
    console.error("getSidebarMenu error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/page-structure
export const getPageStructure = async (req, res) => {
  try {
    const { search, status } = req.query;

    const [statsRows] = await pool.query(
      "SELECT status, count(*) as count FROM `25_page_structure` WHERE hide = 0 GROUP BY status"
    );
    let activeCount = 0;
    let inactiveCount = 0;
    let archiveCount = 0;
    for (const row of statsRows) {
      if (row.status === 1) activeCount = Number(row.count);
      else if (row.status === 0) inactiveCount = Number(row.count);
      else if (row.status === 2) archiveCount = Number(row.count);
    }

    let whereClauses = ["hide = 0"];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("status = ?");
      params.push(Number(status));
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(pagename LIKE ? OR page_url LIKE ?)");
      params.push(s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");
    const [rows] = await pool.query(
      `SELECT ID, status, allotstatus, createdon, category, pagename, page_url, sort, submenudetails, tab_icon, icon_color FROM \`25_page_structure\` ${whereSql} ORDER BY ID ASC`,
      params
    );

    return res.json({
      success: true,
      stats: {
        active: activeCount,
        inactive: inactiveCount,
        archive: archiveCount,
        total: rows.length,
      },
      pages: rows,
    });
  } catch (err) {
    console.error("getPageStructure error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/page-structure/:id
export const updatePageStructure = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, allotstatus, sort, pagename, page_url, category, tab_icon, submenudetails } = req.body;

    const updates = [];
    const params = [];

    if (status !== undefined) {
      updates.push("status = ?");
      params.push(Number(status));
    }
    if (allotstatus !== undefined) {
      updates.push("allotstatus = ?");
      params.push(Number(allotstatus));
    }
    if (sort !== undefined) {
      updates.push("sort = ?");
      params.push(sort);
    }
    if (pagename !== undefined) {
      updates.push("pagename = ?");
      params.push(pagename);
    }
    if (page_url !== undefined) {
      updates.push("page_url = ?");
      params.push(page_url);
    }
    if (category !== undefined) {
      updates.push("category = ?");
      params.push(Number(category));
    }
    if (tab_icon !== undefined) {
      updates.push("tab_icon = ?");
      params.push(tab_icon);
    }
    if (submenudetails !== undefined) {
      updates.push("submenudetails = ?");
      params.push(submenudetails);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    await pool.query(
      `UPDATE \`25_page_structure\` SET ${updates.join(", ")} WHERE ID = ?`,
      params
    );

    return res.json({ success: true, message: "Page updated successfully" });
  } catch (err) {
    console.error("updatePageStructure error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/page-structure
export const addPageStructure = async (req, res) => {
  try {
    const { pagename, page_url, category = 0, sort = "1.00", status = 1, allotstatus = 1, tab_icon = "fa fa-circle-o", submenudetails = "" } = req.body;

    if (!pagename) {
      return res.status(400).json({ success: false, message: "Page name is required" });
    }

    const createdon = new Date().toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const sessionid = Date.now().toString();

    const [result] = await pool.query(
      "INSERT INTO `25_page_structure` (pagename, page_url, category, sort, status, allotstatus, tab_icon, submenudetails, createdon, sessionid, hide) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)",
      [pagename, page_url || "#", Number(category), sort, Number(status), Number(allotstatus), tab_icon, submenudetails, createdon, sessionid]
    );

    return res.json({ success: true, message: "Page added successfully", id: result.insertId });
  } catch (err) {
    console.error("addPageStructure error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/page-structure/:id
export const deletePageStructure = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `25_page_structure` SET hide = 1 WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Page deleted successfully" });
  } catch (err) {
    console.error("deletePageStructure error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/menu-icons
export const getMenuIcons = async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM `25_icon_menu` WHERE status = 1 ORDER BY CAST(sort AS DECIMAL(10,1)) ASC");
    return res.json({ success: true, icons: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== ICON MENU ADMIN CRUD ====================
export const getIconMenu = async (req, res) => {
  try {
    const { search = "", status = "" } = req.query;
    let whereClauses = ["(hide = 0 OR hide IS NULL)"];
    const params = [];

    if (search && search.trim()) {
      whereClauses.push("(icon_name LIKE ? OR icon_class LIKE ?)");
      const s = `%${search.trim()}%`;
      params.push(s, s);
    }

    if (status !== "" && status !== "all") {
      whereClauses.push("status = ?");
      params.push(Number(status));
    }

    const whereSql = `WHERE ${whereClauses.join(" AND ")}`;
    const [icons] = await pool.query(
      `SELECT * FROM \`25_icon_menu\` ${whereSql} ORDER BY CAST(sort AS DECIMAL(10,1)) DESC, ID DESC`,
      params
    );

    const [allRows] = await pool.query("SELECT status FROM `25_icon_menu` WHERE (hide = 0 OR hide IS NULL)");
    const activeCount = allRows.filter((i) => Number(i.status) === 1).length;
    const inactiveCount = allRows.filter((i) => Number(i.status) === 0).length;
    const archiveCount = allRows.filter((i) => Number(i.status) === 2).length;

    return res.json({
      success: true,
      icons,
      totalCount: icons.length,
      activeCount,
      inactiveCount,
      archiveCount,
    });
  } catch (err) {
    console.error("getIconMenu error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createIconMenu = async (req, res) => {
  try {
    const { icon_name, icon_class, sort = "0.0", status = 1 } = req.body;
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const year = now.getFullYear();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const hoursStr = String(hours).padStart(2, "0");
    const createdon = `${day}/${month}/${year}, ${hoursStr}:${minutes}:${seconds} ${ampm}`;
    const sessionid = crypto.randomBytes(8).toString("hex");

    const [result] = await pool.query(
      `INSERT INTO \`25_icon_menu\` (icon_name, icon_class, sort, status, sessionid, hide, createdon) VALUES (?, ?, ?, ?, ?, 0, ?)`,
      [icon_name, icon_class, String(sort), Number(status), sessionid, createdon]
    );

    return res.json({ success: true, message: "Icon created successfully", id: result.insertId });
  } catch (err) {
    console.error("createIconMenu error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateIconMenu = async (req, res) => {
  try {
    const { id } = req.params;
    const { icon_name, icon_class, sort, status } = req.body;

    await pool.query(
      `UPDATE \`25_icon_menu\` SET
        icon_name = COALESCE(?, icon_name),
        icon_class = COALESCE(?, icon_class),
        sort = COALESCE(?, sort),
        status = COALESCE(?, status)
      WHERE ID = ?`,
      [
        icon_name !== undefined ? icon_name : null,
        icon_class !== undefined ? icon_class : null,
        sort !== undefined ? String(sort) : null,
        status !== undefined ? Number(status) : null,
        id,
      ]
    );

    return res.json({ success: true, message: "Icon updated successfully" });
  } catch (err) {
    console.error("updateIconMenu error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteIconMenu = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `25_icon_menu` SET hide = 1, status = 2 WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Icon archived successfully" });
  } catch (err) {
    console.error("deleteIconMenu error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkIconMenuAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No icons selected" });
    }
    if (action === "Delete" || action === "Archive") {
      await pool.query("UPDATE `25_icon_menu` SET status = 2, hide = 1 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} icon(s) archived successfully` });
    } else if (action === "ON" || action === "Active") {
      await pool.query("UPDATE `25_icon_menu` SET status = 1, hide = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} icon(s) set to Active` });
    } else if (action === "OFF" || action === "Inactive") {
      await pool.query("UPDATE `25_icon_menu` SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} icon(s) set to Inactive` });
    }
    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkIconMenuAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== ADMISSIONS CRUD ====================
export const createAdmission = async (req, res) => {
  try {
    const {
      name,
      student_id,
      student_pk_id,
      contact,
      email,
      course,
      batchname,
      batchid,
      branchid,
      admission_date,
      admission_type = "Regular",
      academic_year,
      sessionid,
      total_fee = "0",
      additional_charges = "0",
      discount = "0",
      discount_reason = "",
      paid_amount = "0",
      payment_mode = "Cash",
      transaction_id = "",
      remarks = "",
      counselor_id = "1",
      city = "Delhi",
      state = "Delhi",
    } = req.body;

    if (!course || course === "0" || !String(course).trim()) {
      return res.status(400).json({ success: false, message: "A valid Course selection is required for admission." });
    }

    // 1. Locate the existing student profile in students table
    let studentRecord = null;

    if (student_pk_id) {
      const [rows] = await pool.query(
        "SELECT * FROM students WHERE ID = ? AND (is_hidden = 0 OR is_hidden IS NULL) LIMIT 1",
        [student_pk_id]
      );
      if (rows.length > 0) studentRecord = rows[0];
    }

    if (!studentRecord && student_id) {
      const [rows] = await pool.query(
        "SELECT * FROM students WHERE (student_id = ? OR ID = ?) AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY ID ASC LIMIT 1",
        [String(student_id).trim(), String(student_id).trim()]
      );
      if (rows.length > 0) studentRecord = rows[0];
    }

    if (!studentRecord && contact && name) {
      const [rows] = await pool.query(
        "SELECT * FROM students WHERE contact = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY ID ASC LIMIT 1",
        [String(contact).trim(), String(name).trim()]
      );
      if (rows.length > 0) studentRecord = rows[0];
    }

    // 2. If NO student profile exists in database, create the base student profile ONLY
    if (!studentRecord) {
      const now = new Date();
      const yy = String(now.getFullYear()).slice(-2);
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      const randPart = String(Math.floor(100000 + Math.random() * 900000));
      const generatedId = student_id && String(student_id).trim() !== "" ? String(student_id).trim() : `${yy}${mm}${dd}${randPart}`;
      const sid = crypto.randomBytes(10).toString("hex");
      const createdon = `${dd}/${mm}/${now.getFullYear()}, ${now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

      const [newStuRes] = await pool.query(
        `INSERT INTO students (
          student_id, name, contact, email, branchid, city, state,
          course, batchname, batchid, total_fee, paid_amount, net_fee, discount,
          status, sessionid, createdon, adminid, is_hidden
        ) VALUES (?, ?, ?, ?, ?, ?, ?, '0', '0', '0', '0', '0', '0', '0', 1, ?, ?, 1, 0)`,
        [
          generatedId,
          name ? String(name).trim() : "",
          contact ? String(contact).trim() : "",
          email ? String(email).trim() : "",
          branchid || null,
          city || "Delhi",
          state || "Delhi",
          sid,
          createdon,
        ]
      );
      const [createdRows] = await pool.query("SELECT * FROM students WHERE ID = ?", [newStuRes.insertId]);
      studentRecord = createdRows[0];
    }
    // IF studentRecord ALREADY EXISTED, WE NEVER DUPLICATE IT IN students TABLE!

    // 3. Resolve course, batch, branch names and IDs
    let resolvedCourseId = null;
    let resolvedCourseName = String(course).trim();
    let resolvedBatchId = batchid && String(batchid) !== "0" ? Number(batchid) : null;
    let resolvedBatchName = batchname && String(batchname) !== "0" ? String(batchname).trim() : "General";
    let resolvedBranchId = branchid || studentRecord.branchid || null;
    let resolvedBranchName = null;

    const [cRows] = await pool.query(
      "SELECT ID, coursename FROM course WHERE coursename = ? OR ID = ? LIMIT 1",
      [resolvedCourseName, resolvedCourseName]
    );
    if (cRows.length > 0) {
      resolvedCourseId = cRows[0].ID;
      resolvedCourseName = cRows[0].coursename;
    }

    if (!resolvedBatchId && resolvedBatchName !== "General") {
      const [bRows] = await pool.query(
        "SELECT ID, batchname FROM batches WHERE LOWER(TRIM(batchname)) = LOWER(TRIM(?)) LIMIT 1",
        [resolvedBatchName]
      );
      if (bRows.length > 0) {
        resolvedBatchId = bRows[0].ID;
        resolvedBatchName = bRows[0].batchname;
      }
    }

    if (resolvedBranchId) {
      const [brRows] = await pool.query("SELECT branchname FROM branches WHERE ID = ? LIMIT 1", [resolvedBranchId]);
      if (brRows.length > 0) resolvedBranchName = brRows[0].branchname;
    }

    // 4. Generate unique admission_no
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const [lastAdm] = await pool.query("SELECT MAX(id) as maxId FROM admissions");
    const nextSeq = ((lastAdm[0]?.maxId || 0) + 1).toString().padStart(4, "0");
    const admission_no = `ADM-${yy}${mm}-${nextSeq}`;

    // 5. Compute Fee Structure & Payment Status
    const numTotalFee = parseFloat(total_fee) || 0;
    const numAdditionalCharges = parseFloat(additional_charges) || 0;
    const numDiscount = parseFloat(discount) || 0;
    const numNetFee = Math.max(0, numTotalFee + numAdditionalCharges - numDiscount);
    const numPaidAmount = parseFloat(paid_amount) || 0;
    const numBalanceFee = Math.max(0, numNetFee - numPaidAmount);

    let paymentStatus = "Pending";
    if (numNetFee === 0) {
      paymentStatus = "Paid";
    } else if (numPaidAmount >= numNetFee) {
      paymentStatus = "Paid";
    } else if (numPaidAmount > 0) {
      paymentStatus = "Partial";
    }

    const admDate = admission_date ? (admission_date.includes("T") ? admission_date.split("T")[0] : admission_date) : now.toISOString().slice(0, 10);
    const resolvedAcademicYear = academic_year || sessionid || `${now.getFullYear()}-${String(now.getFullYear() + 1).slice(-2)}`;

    // 6. Insert new admission into admissions table
    const [admResult] = await pool.query(
      `INSERT INTO admissions (
        admission_no, student_id, student_code, student_name, contact, email,
        course_id, course, batch_id, batch_name, branch_id, branch_name,
        admission_date, admission_type, academic_year,
        total_fee, additional_charges, discount, discount_reason, net_fee,
        paid_amount, balance_fee, payment_status, payment_mode,
        counselor_id, remarks, is_demo_entry, status, is_hidden, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 0, NOW(), NOW())`,
      [
        admission_no,
        studentRecord.ID,
        studentRecord.student_id,
        studentRecord.name,
        studentRecord.contact,
        studentRecord.email,
        resolvedCourseId,
        resolvedCourseName,
        resolvedBatchId,
        resolvedBatchName,
        resolvedBranchId,
        resolvedBranchName,
        admDate,
        admission_type || "Regular",
        resolvedAcademicYear,
        numTotalFee,
        numAdditionalCharges,
        numDiscount,
        discount_reason || "",
        numNetFee,
        numPaidAmount,
        numBalanceFee,
        paymentStatus,
        payment_mode || "Cash",
        counselor_id || 1,
        remarks || "",
      ]
    );
    const admissionId = admResult.insertId;

    // 7. Record Course Enrollment
    try {
      await pool.query(
        `INSERT INTO course_enrollments (student_id, course_id, batch_id, enrollment_date, status)
         VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE batch_id = VALUES(batch_id), status = 1`,
        [studentRecord.ID, resolvedCourseId, resolvedBatchId, admDate]
      );
    } catch (_) { }

    // 8. If initial payment provided, record in student_payments ledger
    if (numPaidAmount > 0) {
      const rcptNo = `RCP-${Date.now().toString().slice(-6)}`;
      const txnId = transaction_id || `TXN-${Date.now().toString().slice(-8)}`;
      const paymentRemarks = remarks || `Initial admission payment for ${resolvedCourseName}`;

      await pool.query(
        `INSERT INTO student_payments (
          student_id, admission_id, student_name, receipt_no, amount,
          payment_mode, transaction_id, payment_date, remarks, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Success')`,
        [
          studentRecord.ID,
          admissionId,
          studentRecord.name,
          rcptNo,
          numPaidAmount,
          payment_mode || "Cash",
          txnId,
          admDate,
          paymentRemarks,
        ]
      );
    }

    return res.json({
      success: true,
      message: `Student ${studentRecord.name} (#${studentRecord.student_id || studentRecord.ID}) enrolled in ${resolvedCourseName} successfully! Admission No: ${admission_no}`,
      admission_id: admissionId,
      admission_no: admission_no,
      student_id: studentRecord.student_id,
      student_pk_id: studentRecord.ID,
    });
  } catch (err) {
    console.error("createAdmission error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Helper to ensure hide/restore tracking columns exist in admissions table on live/local DB
let admissionsHiddenAtChecked = false;
export const ensureAdmissionHiddenAtColumn = async () => {
  if (admissionsHiddenAtChecked) return;
  try {
    const [cols] = await pool.query(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admissions'"
    );
    const existing = new Set((cols || []).map((c) => c.COLUMN_NAME.toLowerCase()));
    if (!existing.has("is_hidden")) {
      await pool.query("ALTER TABLE admissions ADD COLUMN is_hidden TINYINT(1) DEFAULT 0").catch(() => { });
    }
    if (!existing.has("hidden_at")) {
      await pool.query("ALTER TABLE admissions ADD COLUMN hidden_at DATETIME NULL").catch(() => { });
    }
    if (!existing.has("hidden_reason")) {
      await pool.query("ALTER TABLE admissions ADD COLUMN hidden_reason VARCHAR(50) DEFAULT NULL").catch(() => { });
    }
    if (!existing.has("hidden_parent_id")) {
      await pool.query("ALTER TABLE admissions ADD COLUMN hidden_parent_id INT NULL").catch(() => { });
    }
    admissionsHiddenAtChecked = true;
  } catch (e) {
    // If ALTER fails or permission denied, ignore and use graceful query fallback
  }
};

export const updateAdmission = async (req, res) => {
  try {
    await ensureAdmissionHiddenAtColumn();
    const { id } = req.params;
    const {
      course,
      batchname,
      batch_name,
      branchid,
      branch_id,
      admission_date,
      admission_type,
      total_fee,
      additional_charges,
      discount,
      discount_reason,
      paid_amount,
      payment_mode,
      remarks,
      status,
      is_hidden,
    } = req.body;

    const [admRows] = await pool.query("SELECT * FROM admissions WHERE id = ? LIMIT 1", [id]);
    if (!admRows || admRows.length === 0) {
      return res.status(404).json({ success: false, message: "Admission record not found" });
    }
    const current = admRows[0];

    const numTotal = total_fee !== undefined ? parseFloat(total_fee) || 0 : parseFloat(current.total_fee);
    const numAdd = additional_charges !== undefined ? parseFloat(additional_charges) || 0 : parseFloat(current.additional_charges || 0);
    const numDisc = discount !== undefined ? parseFloat(discount) || 0 : parseFloat(current.discount || 0);
    const numNet = Math.max(0, numTotal + numAdd - numDisc);
    const numPaid = paid_amount !== undefined ? parseFloat(paid_amount) || 0 : parseFloat(current.paid_amount || 0);
    const numBal = Math.max(0, numNet - numPaid);
    let pStatus = "Pending";
    if (numNet === 0) pStatus = "Paid";
    else if (numPaid >= numNet) pStatus = "Paid";
    else if (numPaid > 0) pStatus = "Partial";

    await ensureAdmissionHiddenAtColumn();
    try {
      await pool.query(
        `UPDATE admissions SET
          course = COALESCE(?, course),
          batch_name = COALESCE(?, batch_name),
          branch_id = COALESCE(?, branch_id),
          admission_date = COALESCE(?, admission_date),
          admission_type = COALESCE(?, admission_type),
          total_fee = ?,
          additional_charges = ?,
          discount = ?,
          discount_reason = COALESCE(?, discount_reason),
          net_fee = ?,
          paid_amount = ?,
          balance_fee = ?,
          payment_status = ?,
          payment_mode = COALESCE(?, payment_mode),
          remarks = COALESCE(?, remarks),
          status = COALESCE(?, status),
          is_hidden = COALESCE(?, is_hidden),
          hidden_at = CASE WHEN ? = 1 THEN NOW() WHEN ? = 0 THEN NULL ELSE hidden_at END,
          updated_at = NOW()
        WHERE id = ?`,
        [
          course,
          batch_name || batchname,
          branch_id || branchid,
          admission_date,
          admission_type,
          numTotal,
          numAdd,
          numDisc,
          discount_reason,
          numNet,
          numPaid,
          numBal,
          pStatus,
          payment_mode,
          remarks,
          status !== undefined ? Number(status) : null,
          is_hidden !== undefined ? Number(is_hidden) : null,
          is_hidden !== undefined ? Number(is_hidden) : null,
          is_hidden !== undefined ? Number(is_hidden) : null,
          id,
        ]
      );
    } catch (updateErr) {
      if (updateErr?.code === "ER_BAD_FIELD_ERROR" || String(updateErr?.message || "").includes("hidden_at")) {
        await pool.query(
          `UPDATE admissions SET
            course = COALESCE(?, course),
            batch_name = COALESCE(?, batch_name),
            branch_id = COALESCE(?, branch_id),
            admission_date = COALESCE(?, admission_date),
            admission_type = COALESCE(?, admission_type),
            total_fee = ?,
            additional_charges = ?,
            discount = ?,
            discount_reason = COALESCE(?, discount_reason),
            net_fee = ?,
            paid_amount = ?,
            balance_fee = ?,
            payment_status = ?,
            payment_mode = COALESCE(?, payment_mode),
            remarks = COALESCE(?, remarks),
            status = COALESCE(?, status),
            is_hidden = COALESCE(?, is_hidden),
            updated_at = NOW()
          WHERE id = ?`,
          [
            course,
            batch_name || batchname,
            branch_id || branchid,
            admission_date,
            admission_type,
            numTotal,
            numAdd,
            numDisc,
            discount_reason,
            numNet,
            numPaid,
            numBal,
            pStatus,
            payment_mode,
            remarks,
            status !== undefined ? Number(status) : null,
            is_hidden !== undefined ? Number(is_hidden) : null,
            id,
          ]
        );
      } else {
        throw updateErr;
      }
    }

    return res.json({ success: true, message: "Admission updated successfully" });
  } catch (err) {
    console.error("updateAdmission error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const hideSingleAdmissionCore = async (id) => {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return { hidden: false };
  await ensureAdmissionHiddenAtColumn();
  try {
    await pool.query(
      "UPDATE admissions SET is_hidden = 1, hidden_at = NOW(), status = 0, updated_at = NOW() WHERE id = ?",
      [numId]
    );
  } catch (err) {
    if (err?.code === "ER_BAD_FIELD_ERROR" || String(err?.message || "").includes("hidden_at")) {
      await pool.query(
        "UPDATE admissions SET is_hidden = 1, status = 0, updated_at = NOW() WHERE id = ?",
        [numId]
      );
    } else {
      throw err;
    }
  }
  return { hidden: true, id: numId };
};

export const unhideSingleAdmissionCore = async (id) => {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return { restored: false };
  await ensureAdmissionHiddenAtColumn();
  try {
    await pool.query(
      "UPDATE admissions SET is_hidden = 0, hidden_at = NULL, status = 1, updated_at = NOW() WHERE id = ?",
      [numId]
    );
  } catch (err) {
    if (err?.code === "ER_BAD_FIELD_ERROR" || String(err?.message || "").includes("hidden_at")) {
      await pool.query(
        "UPDATE admissions SET is_hidden = 0, status = 1, updated_at = NOW() WHERE id = ?",
        [numId]
      );
    } else {
      throw err;
    }
  }
  return { restored: true, id: numId };
};

export const hideAdmission = async (req, res) => {
  try {
    const { id } = req.params;
    await hideSingleAdmissionCore(id);
    return res.json({ success: true, message: "Admission hidden successfully" });
  } catch (err) {
    console.error("hideAdmission error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const unhideAdmission = async (req, res) => {
  try {
    const { id } = req.params;
    await unhideSingleAdmissionCore(id);
    return res.json({ success: true, message: "Admission restored successfully" });
  } catch (err) {
    console.error("unhideAdmission error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkHideAdmissions = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No admissions selected" });
    }
    await ensureAdmissionHiddenAtColumn();
    try {
      await pool.query(
        "UPDATE admissions SET is_hidden = 1, hidden_at = NOW(), status = 0, updated_at = NOW() WHERE id IN (?)",
        [ids]
      );
    } catch (err) {
      if (err?.code === "ER_BAD_FIELD_ERROR" || String(err?.message || "").includes("hidden_at")) {
        await pool.query(
          "UPDATE admissions SET is_hidden = 1, status = 0, updated_at = NOW() WHERE id IN (?)",
          [ids]
        );
      } else {
        throw err;
      }
    }
    return res.json({ success: true, message: `${ids.length} admission(s) hidden successfully` });
  } catch (err) {
    console.error("bulkHideAdmissions error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkUnhideAdmissions = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No admissions selected" });
    }
    await ensureAdmissionHiddenAtColumn();
    try {
      await pool.query(
        "UPDATE admissions SET is_hidden = 0, hidden_at = NULL, status = 1, updated_at = NOW() WHERE id IN (?)",
        [ids]
      );
    } catch (err) {
      if (err?.code === "ER_BAD_FIELD_ERROR" || String(err?.message || "").includes("hidden_at")) {
        await pool.query(
          "UPDATE admissions SET is_hidden = 0, status = 1, updated_at = NOW() WHERE id IN (?)",
          [ids]
        );
      } else {
        throw err;
      }
    }
    return res.json({ success: true, message: `${ids.length} admission(s) restored successfully` });
  } catch (err) {
    console.error("bulkUnhideAdmissions error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteAdmission = async (req, res) => {
  return hideAdmission(req, res);
};

export const bulkAdmissionsAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No admissions selected" });
    }
    const act = String(action || "").trim().toLowerCase();
    await ensureAdmissionHiddenAtColumn();
    if (act === "delete" || act === "hide") {
      try {
        await pool.query(
          "UPDATE admissions SET is_hidden = 1, hidden_at = NOW(), status = 0, updated_at = NOW() WHERE id IN (?)",
          [ids]
        );
      } catch (err) {
        if (err?.code === "ER_BAD_FIELD_ERROR" || String(err?.message || "").includes("hidden_at")) {
          await pool.query(
            "UPDATE admissions SET is_hidden = 1, status = 0, updated_at = NOW() WHERE id IN (?)",
            [ids]
          );
        } else {
          throw err;
        }
      }
      return res.json({ success: true, message: `${ids.length} admission(s) hidden successfully` });
    } else if (act === "unhide" || act === "restore") {
      try {
        await pool.query(
          "UPDATE admissions SET is_hidden = 0, hidden_at = NULL, status = 1, updated_at = NOW() WHERE id IN (?)",
          [ids]
        );
      } catch (err) {
        if (err?.code === "ER_BAD_FIELD_ERROR" || String(err?.message || "").includes("hidden_at")) {
          await pool.query(
            "UPDATE admissions SET is_hidden = 0, status = 1, updated_at = NOW() WHERE id IN (?)",
            [ids]
          );
        } else {
          throw err;
        }
      }
      return res.json({ success: true, message: `${ids.length} admission(s) restored successfully` });
    } else if (act === "on" || act === "active") {
      await pool.query("UPDATE admissions SET status = 1, updated_at = NOW() WHERE id IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} admission(s) set to Active` });
    } else if (act === "off" || act === "inactive") {
      await pool.query("UPDATE admissions SET status = 0, updated_at = NOW() WHERE id IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} admission(s) set to Inactive` });
    }
    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkAdmissionsAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== ENQUIRIES CRUD ====================
export const createEnquiry = async (req, res) => {
  try {
    const {
      name,
      father_name,
      contact,
      email,
      course,
      city = "Delhi",
      center_name,
      source = "Website",
      enquiry_status = "New",
      priority = "High",
      enquiry_date,
      followup_date,
      remarks,
    } = req.body;

    const enquiry_no = `ENQ${Date.now().toString().slice(-6)}`;
    const sessionid = crypto.randomBytes(10).toString("hex");
    const createdon = new Date().toISOString().slice(0, 19).replace("T", " ");

    const [result] = await pool.query(
      `INSERT INTO enquiries (
        enquiry_no, name, father_name, contact, email, course, city, center_name,
        source, enquiry_status, priority, enquiry_date, followup_date, remarks,
        status, adminid, sessionid, createdon
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
      [
        enquiry_no,
        name || "",
        father_name || "",
        contact || "",
        email || "",
        course || "",
        city,
        center_name || city,
        source,
        enquiry_status,
        priority,
        enquiry_date || new Date().toISOString().slice(0, 10),
        followup_date || new Date().toISOString().slice(0, 10),
        remarks || "",
        sessionid,
        createdon,
      ]
    );

    return res.json({ success: true, message: "Enquiry created successfully", id: result.insertId, enquiry_no });
  } catch (err) {
    console.error("createEnquiry error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateEnquiry = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      father_name,
      contact,
      email,
      course,
      city,
      center_name,
      source,
      enquiry_status,
      priority,
      enquiry_date,
      followup_date,
      remarks,
      status,
    } = req.body;

    await pool.query(
      `UPDATE enquiries SET
        name = COALESCE(?, name),
        father_name = COALESCE(?, father_name),
        contact = COALESCE(?, contact),
        email = COALESCE(?, email),
        course = COALESCE(?, course),
        city = COALESCE(?, city),
        center_name = COALESCE(?, center_name),
        source = COALESCE(?, source),
        enquiry_status = COALESCE(?, enquiry_status),
        priority = COALESCE(?, priority),
        enquiry_date = COALESCE(?, enquiry_date),
        followup_date = COALESCE(?, followup_date),
        remarks = COALESCE(?, remarks),
        status = COALESCE(?, status)
      WHERE ID = ?`,
      [
        name,
        father_name,
        contact,
        email,
        course,
        city,
        center_name,
        source,
        enquiry_status,
        priority,
        enquiry_date,
        followup_date,
        remarks,
        status !== undefined ? Number(status) : null,
        id,
      ]
    );

    return res.json({ success: true, message: "Enquiry updated successfully" });
  } catch (err) {
    console.error("updateEnquiry error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteEnquiry = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM enquiries WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Enquiry deleted successfully" });
  } catch (err) {
    console.error("deleteEnquiry error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkEnquiriesAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No records selected" });
    }
    if (action === "Delete") {
      await pool.query("DELETE FROM enquiries WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} enquiry(s) deleted successfully` });
    } else if (action === "ON") {
      await pool.query("UPDATE enquiries SET status = 1 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} enquiry(s) set to Active` });
    } else if (action === "OFF") {
      await pool.query("UPDATE enquiries SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} enquiry(s) set to Inactive` });
    }
    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkEnquiriesAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== FEES CRUD ====================
export const recordFeeReceipt = async (req, res) => {
  try {
    const {
      student_id,
      student_pk_id,
      admission_id,
      amount,
      payment_mode = "UPI / Online",
      transaction_id = "",
      remarks = "",
      transaction_date = new Date().toISOString().slice(0, 10),
      course = "",
      batchname = "",
      name = "",
    } = req.body;

    const numAmount = Number(amount);
    if ((!admission_id && !student_id && !student_pk_id) || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Valid admission or student identifier and positive amount required" });
    }

    let targetAdmission = null;
    let targetStudentDbId = null;
    let targetStudentCode = null;
    let targetStudentName = name || "";

    // 1. Prioritize locating Admission record by admission_id
    if (admission_id) {
      const [admRows] = await pool.query("SELECT * FROM admissions WHERE id = ? LIMIT 1", [Number(admission_id)]);
      if (admRows && admRows.length > 0) {
        targetAdmission = admRows[0];
        targetStudentDbId = targetAdmission.student_id;
        targetStudentCode = targetAdmission.student_code;
        if (!targetStudentName) targetStudentName = targetAdmission.student_name;
      }
    }

    // Fallback if admission_id wasn't directly found or provided
    if (!targetAdmission && (student_pk_id || student_id)) {
      const [admRows] = await pool.query(
        "SELECT * FROM admissions WHERE (id = ? OR student_id = ? OR student_code = ?) AND (is_hidden = 0 OR is_hidden IS NULL) ORDER BY id DESC LIMIT 1",
        [student_pk_id || 0, student_pk_id || student_id, student_id || ""]
      );
      if (admRows && admRows.length > 0) {
        targetAdmission = admRows[0];
        targetStudentDbId = targetAdmission.student_id;
        targetStudentCode = targetAdmission.student_code;
        if (!targetStudentName) targetStudentName = targetAdmission.student_name;
      }
    }

    // Also find matching student record in students table
    let studentRow = null;
    if (targetStudentDbId) {
      const [sRows] = await pool.query("SELECT * FROM students WHERE ID = ? LIMIT 1", [targetStudentDbId]);
      if (sRows && sRows.length > 0) studentRow = sRows[0];
    }
    if (!studentRow && (student_pk_id || student_id)) {
      const [sRows] = await pool.query("SELECT * FROM students WHERE ID = ? OR student_id = ? LIMIT 1", [student_pk_id || student_id, student_id]);
      if (sRows && sRows.length > 0) {
        studentRow = sRows[0];
        targetStudentDbId = studentRow.ID;
        targetStudentCode = studentRow.student_id;
        if (!targetStudentName) targetStudentName = studentRow.name;
      }
    }

    const generatedReceipt = `RCP-${Date.now().toString().slice(-6)}`;
    const generatedTxn = transaction_id || `TXN-${Date.now().toString().slice(-8)}`;
    const paymentCourse = targetAdmission?.course || course || "";
    const paymentBatch = targetAdmission?.batch_name || batchname || "";
    const paymentRemarks =
      remarks ||
      (paymentCourse ? `Fee payment for ${paymentCourse}${paymentBatch ? ` (${paymentBatch})` : ""}` : "Course fee payment");

    // 2. Insert into student_payments with explicit admission_id
    await pool.query(
      `INSERT INTO student_payments (student_id, admission_id, student_name, receipt_no, amount, payment_mode, transaction_id, payment_date, remarks, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Success')`,
      [
        targetStudentDbId || targetStudentCode || 0,
        targetAdmission?.id || null,
        targetStudentName || "Student",
        generatedReceipt,
        numAmount,
        payment_mode,
        generatedTxn,
        transaction_date,
        paymentRemarks,
      ]
    );

    // 3. Recalculate and update the specific admission record
    if (targetAdmission) {
      const [paySumRows] = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) AS actual_paid
         FROM student_payments
         WHERE admission_id = ?
           AND (status = 'Success' OR status = '1' OR status = 'Verified')
           AND (is_hidden = 0 OR is_hidden IS NULL)`,
        [targetAdmission.id]
      );
      const actualPaid = Number(paySumRows[0]?.actual_paid || 0);
      const fee = Number(targetAdmission.total_fee || 0);
      const addCharges = Number(targetAdmission.additional_charges || 0);
      const disc = Number(targetAdmission.discount || 0);
      const finalNet = Math.max(0, fee + addCharges - disc);
      const finalBal = Math.max(0, finalNet - actualPaid);
      const finalStatus = finalBal === 0 && finalNet > 0 ? "Paid" : (actualPaid > 0 ? "Partial" : "Unpaid");

      await pool.query(
        `UPDATE admissions SET
          net_fee = ?,
          paid_amount = ?,
          balance_fee = ?,
          payment_status = ?,
          payment_mode = ?,
          remarks = COALESCE(NULLIF(?, ''), remarks),
          updated_at = NOW()
        WHERE id = ?`,
        [finalNet, actualPaid, finalBal, finalStatus, payment_mode, remarks || null, targetAdmission.id]
      );
    }

    // 4. Update aggregate paid_amount on students table
    if (targetStudentDbId) {
      const [stuPaySum] = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_stu_paid
         FROM student_payments
         WHERE (student_id = ? OR student_id = ?)
           AND (status = 'Success' OR status = '1' OR status = 'Verified')
           AND (is_hidden = 0 OR is_hidden IS NULL)`,
        [targetStudentDbId, targetStudentCode || "__none__"]
      );
      const totalStuPaid = Number(stuPaySum[0]?.total_stu_paid || 0);
      const stuNet = Number(studentRow?.net_fee || studentRow?.total_fee || 0);
      const stuStatus = totalStuPaid >= stuNet && stuNet > 0 ? "Paid" : (totalStuPaid > 0 ? "Partial" : "Unpaid");

      await pool.query(
        `UPDATE students SET
          paid_amount = ?,
          payment_mode = ?,
          paymentstatus = ?,
          transaction_id = COALESCE(NULLIF(?, ''), transaction_id),
          remarks = COALESCE(NULLIF(?, ''), remarks)
        WHERE ID = ?`,
        [totalStuPaid, payment_mode, stuStatus, transaction_id, remarks || null, targetStudentDbId]
      );
    }

    return res.json({
      success: true,
      message: "Fee payment recorded successfully",
      admission_id: targetAdmission?.id || null,
      receipt_no: generatedReceipt,
    });
  } catch (err) {
    console.error("recordFeeReceipt error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateFeeRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const { total_fee, additional_charges, discount, paid_amount, paymentstatus, payment_mode } = req.body;

    // Check if id corresponds to admissions table
    const [admRows] = await pool.query("SELECT * FROM admissions WHERE id = ? LIMIT 1", [id]);
    if (admRows && admRows.length > 0) {
      const adm = admRows[0];
      const newTotal = total_fee !== undefined ? Number(total_fee) : Number(adm.total_fee || 0);
      const newAdd = additional_charges !== undefined ? Number(additional_charges) : Number(adm.additional_charges || 0);
      const newDisc = discount !== undefined ? Number(discount) : Number(adm.discount || 0);
      const newNet = Math.max(0, newTotal + newAdd - newDisc);
      const newPaid = paid_amount !== undefined ? Number(paid_amount) : Number(adm.paid_amount || 0);
      const newBal = Math.max(0, newNet - newPaid);
      const newStatus = paymentstatus || (newBal === 0 && newNet > 0 ? "Paid" : newPaid > 0 ? "Partial" : "Unpaid");

      await pool.query(
        `UPDATE admissions SET
          total_fee = ?,
          additional_charges = ?,
          discount = ?,
          net_fee = ?,
          paid_amount = ?,
          balance_fee = ?,
          payment_status = ?,
          payment_mode = COALESCE(?, payment_mode),
          updated_at = NOW()
        WHERE id = ?`,
        [newTotal, newAdd, newDisc, newNet, newPaid, newBal, newStatus, payment_mode || null, id]
      );
      return res.json({ success: true, message: "Admission fee record updated successfully" });
    }

    // Fallback to students table
    await pool.query(
      `UPDATE students SET
        total_fee = COALESCE(?, total_fee),
        paid_amount = COALESCE(?, paid_amount),
        paymentstatus = COALESCE(?, paymentstatus),
        payment_mode = COALESCE(?, payment_mode)
      WHERE ID = ?`,
      [total_fee, paid_amount, paymentstatus, payment_mode, id]
    );
    return res.json({ success: true, message: "Fee record updated successfully" });
  } catch (err) {
    console.error("updateFeeRecord error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteFeeRecord = async (req, res) => {
  try {
    const { id } = req.params;
    // Check if id is an admission
    const [admRows] = await pool.query("SELECT * FROM admissions WHERE id = ? LIMIT 1", [id]);
    if (admRows && admRows.length > 0) {
      const adm = admRows[0];
      const net = Math.max(0, Number(adm.total_fee || 0) + Number(adm.additional_charges || 0) - Number(adm.discount || 0));
      // Mark payments for this admission as hidden/cancelled
      await pool.query("UPDATE student_payments SET is_hidden = 1, status = 'Cancelled' WHERE admission_id = ?", [id]);
      await pool.query(
        "UPDATE admissions SET paid_amount = 0, balance_fee = ?, payment_status = 'Unpaid', updated_at = NOW() WHERE id = ?",
        [net, id]
      );
      return res.json({ success: true, message: "Admission fee payments cleared successfully" });
    }

    await pool.query("UPDATE students SET paid_amount = 0, paymentstatus = 'Unpaid' WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Fee record cleared successfully" });
  } catch (err) {
    console.error("deleteFeeRecord error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== LEADS CRUD ====================
export const createLead = async (req, res) => {
  try {
    const {
      name,
      contact,
      acontact = "",
      email = "",
      city = "",
      state = "",
      utm_source = "Website",
      utm_campaign = "",
      course = "",
      centre = "",
      leadstatus = "Untouched",
      leadsubstage = "",
      owner = "",
      grade = "",
      location_preference = "",
      course_preparation = "",
      preparing_for = "",
      fee_budget = "",
      location = "",
      remarks = "",
      verified = 1,
    } = req.body;

    const sessionid = crypto.randomBytes(10).toString("hex");
    const rd = new Date().toISOString().slice(0, 10);
    const createdon = new Date().toISOString().slice(0, 19).replace("T", " ");

    const [result] = await pool.query(
      `INSERT INTO tech_lead2 (
        name, contact, acontact, email, city, state, utm_source, utm_campaign,
        course, centre, leadstatus, leadsubstage, owner, grade, location_preference,
        course_preparation, preparing_for, fee_budget, location, remarks, verified,
        status, hide, rd, createdon, sessionid, adminid
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, 1)`,
      [
        name || "",
        contact || "",
        acontact || "",
        email || "",
        city || "",
        state || "",
        utm_source || "Website",
        utm_campaign || "",
        course || "",
        centre || "",
        leadstatus || "Untouched",
        leadsubstage || "",
        owner || "",
        grade || "",
        location_preference || "",
        course_preparation || "",
        preparing_for || "",
        fee_budget || "",
        location || "",
        remarks || "",
        Number(verified !== undefined ? verified : 1),
        rd,
        createdon,
        sessionid,
      ]
    );

    return res.json({ success: true, message: "Lead created successfully", id: result.insertId });
  } catch (err) {
    console.error("createLead error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLead = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      contact,
      acontact,
      email,
      city,
      state,
      utm_source,
      utm_campaign,
      course,
      centre,
      leadstatus,
      leadsubstage,
      owner,
      grade,
      location_preference,
      course_preparation,
      preparing_for,
      fee_budget,
      location,
      remarks,
      verified,
      status,
    } = req.body;

    const [prevRows] = await pool.query("SELECT * FROM tech_lead2 WHERE ID = ? LIMIT 1", [id]);
    const prevLead = prevRows[0] || null;

    await pool.query(
      `UPDATE tech_lead2 SET
        name = COALESCE(?, name),
        contact = COALESCE(?, contact),
        acontact = COALESCE(?, acontact),
        email = COALESCE(?, email),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        utm_source = COALESCE(?, utm_source),
        utm_campaign = COALESCE(?, utm_campaign),
        course = COALESCE(?, course),
        centre = COALESCE(?, centre),
        leadstatus = COALESCE(?, leadstatus),
        leadsubstage = COALESCE(?, leadsubstage),
        owner = COALESCE(?, owner),
        grade = COALESCE(?, grade),
        location_preference = COALESCE(?, location_preference),
        course_preparation = COALESCE(?, course_preparation),
        preparing_for = COALESCE(?, preparing_for),
        fee_budget = COALESCE(?, fee_budget),
        location = COALESCE(?, location),
        remarks = COALESCE(?, remarks),
        verified = COALESCE(?, verified),
        status = COALESCE(?, status)
      WHERE ID = ?`,
      [
        name,
        contact,
        acontact,
        email,
        city,
        state,
        utm_source,
        utm_campaign,
        course,
        centre,
        leadstatus,
        leadsubstage,
        owner,
        grade,
        location_preference,
        course_preparation,
        preparing_for,
        fee_budget,
        location,
        remarks,
        verified !== undefined ? Number(verified) : null,
        status !== undefined ? Number(status) : null,
        id,
      ]
    );

    // Record timeline entry for lead updates
    try {
      await ensureLeadTimelineTable();
      const userCtx = await getUserContext(req);
      const actor = userCtx?.name || req.user?.name || "Admin";
      const changes = [];
      if (prevLead) {
        if (leadstatus !== undefined && leadstatus !== null && leadstatus !== prevLead.leadstatus) {
          changes.push(`Stage changed from "${prevLead.leadstatus || "Untouched"}" to "${leadstatus}"`);
        }
        if (leadsubstage !== undefined && leadsubstage !== null && leadsubstage !== prevLead.leadsubstage) {
          changes.push(`Sub Stage updated to "${leadsubstage}"`);
        }
        if (owner !== undefined && owner !== null && owner !== prevLead.owner) {
          changes.push(`Owner assigned to "${owner || "Unassigned"}" (was "${prevLead.owner || "Not Yet"}")`);
        }
        if (remarks !== undefined && remarks !== null && remarks.trim() !== "" && remarks !== prevLead.remarks) {
          changes.push(`Remarks: ${remarks.trim()}`);
        }
      }
      if (changes.length === 0) {
        changes.push("Lead details updated");
      }
      const actionType =
        leadstatus !== undefined && prevLead && leadstatus !== prevLead.leadstatus
          ? "stage_change"
          : owner !== undefined && prevLead && owner !== prevLead.owner
            ? "owner_change"
            : "edit";
      const title =
        actionType === "stage_change"
          ? "Lead Stage Updated"
          : actionType === "owner_change"
            ? "Assigned Owner Updated"
            : "Lead Details Updated";
      await pool.query(
        `INSERT INTO lead_timeline (lead_id, action_type, title, description, followup_date, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [Number(id), actionType, title, changes.join(" • "), req.body?.followup_date || null, actor]
      );
    } catch (tlErr) {
      console.warn("Timeline log skipped:", tlErr.message);
    }

    return res.json({ success: true, message: "Lead updated successfully" });
  } catch (err) {
    console.error("updateLead error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLead = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE tech_lead2 SET hide = 1, status = 0 WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Lead deleted successfully" });
  } catch (err) {
    console.error("deleteLead error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

let leadTimelineTableChecked = false;
export const ensureLeadTimelineTable = async () => {
  if (leadTimelineTableChecked) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lead_timeline (
      id INT(11) NOT NULL AUTO_INCREMENT,
      lead_id INT(11) NOT NULL,
      action_type VARCHAR(50) NOT NULL DEFAULT 'note',
      title VARCHAR(255) NOT NULL,
      description TEXT DEFAULT NULL,
      followup_date VARCHAR(50) DEFAULT NULL,
      created_by VARCHAR(150) DEFAULT 'Admin',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_lead_id (lead_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  leadTimelineTableChecked = true;
};

export const getLeadHistory = async (req, res) => {
  try {
    await ensureLeadTimelineTable();
    const { id } = req.params;
    const userCtx = await getUserContext(req);
    const leadScope = getLeadUserScope(userCtx);

    const whereClauses = ["(ID = ? OR sessionid = ?)", "(hide = 0 OR hide IS NULL)"];
    const params = [id, id];
    if (leadScope.clause) {
      whereClauses.push(leadScope.clause);
      params.push(...leadScope.params);
    }

    let [rows] = await pool.query(
      `SELECT * FROM tech_lead2 WHERE ${whereClauses.join(" AND ")} LIMIT 1`,
      params
    );

    let sourceTable = "tech_lead2";
    if (rows.length === 0) {
      // Fallback to college leads table (tech_lead1 — does not have hide column)
      const collegeWhere = ["(ID = ? OR sessionid = ?)"];
      const collegeParams = [id, id];
      if (leadScope.clause) {
        collegeWhere.push(leadScope.clause);
        collegeParams.push(...leadScope.params);
      }
      try {
        const [collegeRows] = await pool.query(
          `SELECT * FROM \`tech_lead1\` WHERE ${collegeWhere.join(" AND ")} LIMIT 1`,
          collegeParams
        );
        if (collegeRows.length > 0) {
          rows = collegeRows;
          sourceTable = "tech_lead1";
        }
      } catch (colErr) {
        console.warn("getLeadHistory tech_lead1 fallback warning:", colErr.message);
      }
    }

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Lead not found or access denied" });
    }

    const lead = rows[0];

    // Fetch prev & next lead IDs within user's scope (ordered by rd DESC, ID DESC)
    const navWhere = sourceTable === "tech_lead2" ? ["(hide = 0 OR hide IS NULL)"] : ["1=1"];
    const navParams = [];
    if (leadScope.clause) {
      navWhere.push(leadScope.clause);
      navParams.push(...leadScope.params);
    }
    const [orderedIds] = await pool.query(
      `SELECT ID, name FROM \`${sourceTable}\` WHERE ${navWhere.join(" AND ")} ORDER BY rd DESC, ID DESC LIMIT 1000`,
      navParams
    );
    const idx = orderedIds.findIndex((r) => Number(r.ID) === Number(lead.ID));
    const prevLead = idx > 0 ? orderedIds[idx - 1] : null;
    const nextLead = idx >= 0 && idx < orderedIds.length - 1 ? orderedIds[idx + 1] : null;

    // Find all leads belonging to the same person (matching contact or email)
    let personLeads = [lead];
    if (sourceTable === "tech_lead2") {
      const cleanContact = String(lead.contact || "").trim();
      const contactDigits = cleanContact.replace(/\D/g, "");
      const last10 = contactDigits.length >= 10 ? contactDigits.slice(-10) : "";
      const cleanEmail = String(lead.email || "").trim().toLowerCase();

      const personConds = [];
      const personParams = [];
      if (last10) {
        personConds.push(
          "RIGHT(REPLACE(REPLACE(REPLACE(TRIM(COALESCE(contact, '')), ' ', ''), '-', ''), '+', ''), 10) = ?"
        );
        personParams.push(last10);
      } else if (cleanContact) {
        personConds.push("LOWER(TRIM(COALESCE(contact, ''))) = LOWER(?)");
        personParams.push(cleanContact);
      }
      if (cleanEmail) {
        personConds.push("LOWER(TRIM(COALESCE(email, ''))) = ?");
        personParams.push(cleanEmail);
      }

      if (personConds.length > 0) {
        const allLeadWhere = ["(hide = 0 OR hide IS NULL)", `(${personConds.join(" OR ")})`];
        const allLeadParams = [...personParams];
        if (leadScope.clause) {
          allLeadWhere.push(leadScope.clause);
          allLeadParams.push(...leadScope.params);
        }
        const [matchedRows] = await pool.query(
          `SELECT * FROM tech_lead2 WHERE ${allLeadWhere.join(" AND ")} ORDER BY rd DESC, ID DESC`,
          allLeadParams
        );
        if (matchedRows.length > 0) {
          personLeads = matchedRows;
        }
      }
    }

    const personLeadIds = personLeads.map((l) => l.ID);

    // Fetch timeline entries across all leads of this person
    const [timelineRows] = await pool.query(
      `SELECT id, lead_id, action_type, title, description, followup_date, created_by, created_at
       FROM lead_timeline
       WHERE lead_id IN (?)
       ORDER BY created_at DESC, id DESC`,
      [personLeadIds]
    );

    const createdEntries = personLeads.map((pl) => ({
      id: `created-${pl.ID}`,
      lead_id: pl.ID,
      action_type: "created",
      title: personLeads.length > 1 ? `Lead Created (#${pl.ID})` : "Lead Created",
      description: `Lead added via ${pl.utm_source || "Direct"}${pl.utm_campaign ? ` (${pl.utm_campaign})` : ""}${pl.course ? ` • Course: ${pl.course}` : ""}`,
      followup_date: null,
      created_by: pl.owner || "System",
      created_at: pl.createdon || pl.rd || new Date().toISOString(),
    }));

    const timeline = [...timelineRows, ...createdEntries].sort((a, b) => {
      const ta = new Date(a.created_at || 0).getTime() || 0;
      const tb = new Date(b.created_at || 0).getTime() || 0;
      return tb - ta;
    });

    // Latest upcoming follow-up from timeline
    const upcomingFollowup = timelineRows.find((t) => t.followup_date && t.followup_date.trim() !== "")?.followup_date || "";

    return res.json({
      success: true,
      lead,
      allLeads: personLeads,
      lead_count: personLeads.length,
      timeline,
      upcomingFollowup,
      prevLead: prevLead ? { id: prevLead.ID, name: prevLead.name } : null,
      nextLead: nextLead ? { id: nextLead.ID, name: nextLead.name } : null,
    });
  } catch (err) {
    console.error("getLeadHistory error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const addLeadTimeline = async (req, res) => {
  try {
    await ensureLeadTimelineTable();
    const { id } = req.params;
    const { action_type = "note", title = "Follow-up / Note", description = "", followup_date = null } = req.body || {};

    if (!description.trim() && !followup_date) {
      return res.status(400).json({ success: false, message: "Please enter a note or follow-up date" });
    }

    const userCtx = await getUserContext(req);
    const actor = userCtx?.name || req.user?.name || "Admin";

    const [result] = await pool.query(
      `INSERT INTO lead_timeline (lead_id, action_type, title, description, followup_date, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [Number(id), action_type, title, description.trim(), followup_date || null, actor]
    );

    if (description.trim()) {
      await pool.query("UPDATE tech_lead2 SET remarks = ? WHERE ID = ?", [description.trim(), id]);
    }

    return res.json({
      success: true,
      id: result.insertId,
      message: "Timeline activity added",
    });
  } catch (err) {
    console.error("addLeadTimeline error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const allotManagerLead = async (req, res) => {
  try {
    await ensureTechLead2CollegeColumn();
    await ensureLeadTimelineTable();
    const { id } = req.params;
    const { college, collegelist } = req.body;
    const val = college !== undefined ? college : (collegelist !== undefined ? collegelist : "");
    const collegeStr = String(val || "").trim();

    await pool.query("UPDATE tech_lead2 SET collegelist = ? WHERE ID = ?", [collegeStr, id]);

    try {
      const { collegeMap } = await fetchAvailableColleges();
      const names = collegeStr
        ? collegeStr.split(",").map((c) => collegeMap.get(c.trim()) || c.trim()).filter(Boolean).join(", ")
        : "None";
      const userCtx = await getUserContext(req);
      const actor = userCtx?.name || req.user?.name || "Admin";
      await pool.query(
        `INSERT INTO lead_timeline (lead_id, action_type, title, description, created_by)
         VALUES (?, 'college_allot', 'College Allotment Updated', ?, ?)`,
        [Number(id), `Allotted Colleges: ${names}`, actor]
      );
    } catch (_) { }

    return res.json({ success: true, message: "College allotment updated successfully." });
  } catch (err) {
    console.error("allotManagerLead error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkLeadsAction = async (req, res) => {
  try {
    const { ids, action, owner, college, collegelist } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No leads selected" });
    }
    if (action === "Delete") {
      await pool.query("UPDATE tech_lead2 SET hide = 1, status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} lead(s) deleted successfully` });
    } else if (action === "ON") {
      await pool.query("UPDATE tech_lead2 SET status = 1, hide = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} lead(s) marked Active` });
    } else if (action === "OFF") {
      await pool.query("UPDATE tech_lead2 SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} lead(s) marked Inactive` });
    } else if (action === "Assign") {
      if (!owner) {
        return res.status(400).json({ success: false, message: "Please select a counselor / owner to assign" });
      }
      await pool.query("UPDATE tech_lead2 SET owner = ? WHERE ID IN (?)", [owner, ids]);
      return res.json({ success: true, message: `${ids.length} lead(s) successfully assigned to ${owner}` });
    } else if (action === "SetCollege") {
      await ensureTechLead2CollegeColumn();
      const targetCollege = String(collegelist ?? college ?? owner ?? "").trim();
      if (!targetCollege) {
        return res.status(400).json({ success: false, message: "Please select a college to assign" });
      }
      await pool.query("UPDATE tech_lead2 SET collegelist = ? WHERE ID IN (?)", [targetCollege, ids]);
      return res.json({ success: true, message: `College assigned to ${ids.length} lead(s) successfully` });
    }
    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkLeadsAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/leads-manager/import
export const importLeads = async (req, res) => {
  try {
    await ensureTechLead2CollegeColumn();
    const { leads, collegelist: batchCollege = "" } = req.body;
    if (!Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ success: false, message: "No lead records provided for import" });
    }

    const now = new Date();
    const defaultRd = now.toISOString().slice(0, 10);
    const defaultCreatedon = now.toISOString().slice(0, 19).replace("T", " ");
    const defaultCollege = String(batchCollege || "").trim();

    const rows = [];
    for (const lead of leads) {
      const name = String(lead.name || "").trim().slice(0, 50);
      const contact = String(lead.contact || "").trim().slice(0, 20);
      const email = String(lead.email || "").trim().slice(0, 75);
      if (!name && !contact && !email) continue;

      const sessionid = crypto.randomBytes(10).toString("hex");
      const leadCollege = String(lead.collegelist ?? defaultCollege).trim() || null;

      rows.push([
        name || "Imported Lead",
        contact,
        String(lead.acontact || "").trim().slice(0, 25),
        email,
        String(lead.city || "").trim().slice(0, 40),
        String(lead.state || "").trim().slice(0, 40),
        String(lead.utm_source || lead.source || "Imported").trim().slice(0, 155),
        String(lead.utm_campaign || lead.campaign || "").trim().slice(0, 155),
        String(lead.course || "").trim().slice(0, 155),
        String(lead.centre || lead.center || "").trim().slice(0, 75),
        String(lead.leadstatus || lead.status || "Untouched").trim().slice(0, 25),
        String(lead.leadsubstage || "").trim().slice(0, 75),
        String(lead.owner || "").trim().slice(0, 255),
        String(lead.grade || "").trim().slice(0, 155),
        String(lead.location_preference || "").trim().slice(0, 455),
        String(lead.course_preparation || "").trim().slice(0, 855),
        String(lead.preparing_for || "").trim().slice(0, 855),
        String(lead.fee_budget || "").trim().slice(0, 155),
        String(lead.location || "").trim().slice(0, 255),
        String(lead.remarks || "Imported via CRM bulk import").trim().slice(0, 155),
        lead.verified !== undefined ? Number(lead.verified) : 1,
        leadCollege,
        1,
        0,
        String(lead.rd || defaultRd).trim().slice(0, 20),
        String(lead.createdon || defaultCreatedon).trim().slice(0, 25),
        sessionid,
        1,
      ]);
    }

    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: "No valid lead rows found in the uploaded file." });
    }

    const CHUNK_SIZE = 200;
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      await pool.query(
        `INSERT INTO tech_lead2 (
          name, contact, acontact, email, city, state, utm_source, utm_campaign,
          course, centre, leadstatus, leadsubstage, owner, grade, location_preference,
          course_preparation, preparing_for, fee_budget, location, remarks, verified,
          collegelist, status, hide, rd, createdon, sessionid, adminid
        ) VALUES ?`,
        [chunk]
      );
    }

    return res.json({
      success: true,
      message: `Successfully imported ${rows.length} lead(s) into database!`,
      count: rows.length,
    });
  } catch (err) {
    console.error("importLeads error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/college-leads/import
export const importCollegeLeads = async (req, res) => {
  try {
    const { leads, collegelist: batchCollege = "" } = req.body;
    if (!Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ success: false, message: "No lead records provided for import" });
    }

    const now = new Date();
    const defaultRd = now.toISOString().slice(0, 10);
    const defaultCreatedon = now.toISOString().slice(0, 19).replace("T", " ");
    const defaultCollege = String(batchCollege || "").trim();

    const rows = [];
    for (const lead of leads) {
      const name = String(lead.name || "").trim().slice(0, 50);
      const contact = String(lead.contact || "").trim().slice(0, 75);
      const email = String(lead.email || "").trim().slice(0, 75);
      if (!name && !contact && !email) continue;

      const sessionid = crypto.randomBytes(10).toString("hex");
      const leadCollege = String(lead.collegelist ?? defaultCollege).trim().slice(0, 255) || null;

      rows.push([
        name || "Imported Lead",
        email,
        contact || null,
        String(lead.acontact || "").trim().slice(0, 25),
        String(lead.city || "").trim().slice(0, 40),
        String(lead.state || "").trim().slice(0, 40),
        String(lead.utm_source || lead.source || "Imported").trim().slice(0, 155),
        String(lead.utm_campaign || lead.campaign || "").trim().slice(0, 155),
        String(lead.course || "").trim().slice(0, 155),
        String(lead.centre || lead.center || "").trim().slice(0, 75),
        String(lead.leadstatus || lead.status || "Untouched").trim().slice(0, 25),
        String(lead.remarks || "Imported via College Lead bulk import").trim().slice(0, 155),
        leadCollege,
        0,
        0,
        String(lead.rd || defaultRd).trim().slice(0, 20),
        String(lead.createdon || defaultCreatedon).trim().slice(0, 25),
        sessionid,
        1,
      ]);
    }

    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: "No valid lead rows found in the uploaded file." });
    }

    let insertedTotal = 0;
    const CHUNK_SIZE = 200;
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const [result] = await pool.query(
        `INSERT IGNORE INTO tech_lead1 (
          name, email, contact, acontact, city, state, utm_source, utm_campaign,
          course, centre, leadstatus, remarks, collegelist, status, hide, rd, createdon, sessionid, adminid
        ) VALUES ?`,
        [chunk]
      );
      insertedTotal += Number(result?.affectedRows || 0);
    }

    return res.json({
      success: true,
      message: `Successfully imported ${insertedTotal} college lead(s)${insertedTotal < rows.length ? ` (${rows.length - insertedTotal} duplicate contacts skipped)` : ""}!`,
      count: insertedTotal,
    });
  } catch (err) {
    console.error("importCollegeLeads error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== USER ACCESS CRUD ====================
export const createUserAccess = async (req, res) => {
  try {
    const {
      pre = "",
      name,
      contact = "",
      email = "",
      designation = "Staff",
      center = "Delhi",
      role = "Operator",
      type = "SubAdmin",
      admin = 0,
      status = 1,
      password = "password123",
      subject = "",
      pic = "",
      permissions = "",
    } = req.body;
    const sessionid = crypto.randomBytes(10).toString("hex");
    const rd = new Date().toISOString().slice(0, 10);

    const roleLower = String(role || designation || "").trim().toLowerCase();
    const resolvedPermissions =
      String(permissions || "").trim() ||
      (roleLower === "faculty" || roleLower === "test admin" ? "321,323,801,802,803" : "");

    const [result] = await pool.query(
      `INSERT INTO \`25_admin_sr\` (
        pre, name, contact, email, designation, city, role, type, admin, status, password,
        subject, pic, sessionid, createdby, rd, branchid, hide, permissions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 3, 0, ?)`,
      [
        pre || "",
        name || "",
        contact || "",
        email || "",
        designation,
        center,
        role,
        type,
        Number(admin),
        Number(status),
        password,
        subject || "",
        pic || "",
        sessionid,
        rd,
        resolvedPermissions,
      ]
    );

    return res.json({ success: true, message: "User account created successfully", id: result.insertId });
  } catch (err) {
    console.error("createUserAccess error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    const { pre, name, contact, email, designation, center, role, admin, status, password, subject, pic, permissions } = req.body;
    await pool.query(
      `UPDATE \`25_admin_sr\` SET
        pre = COALESCE(?, pre),
        name = COALESCE(?, name),
        contact = COALESCE(?, contact),
        email = COALESCE(?, email),
        designation = COALESCE(?, designation),
        city = COALESCE(?, city),
        role = COALESCE(?, role),
        admin = COALESCE(?, admin),
        status = COALESCE(?, status),
        password = COALESCE(?, password),
        subject = COALESCE(?, subject),
        pic = COALESCE(?, pic),
        permissions = COALESCE(?, permissions)
      WHERE ID = ?`,
      [
        pre !== undefined ? pre : null,
        name !== undefined ? name : null,
        contact !== undefined ? contact : null,
        email !== undefined ? email : null,
        designation !== undefined ? designation : null,
        center !== undefined ? center : null,
        role !== undefined ? role : null,
        admin !== undefined ? Number(admin) : null,
        status !== undefined ? Number(status) : null,
        password !== undefined ? password : null,
        subject !== undefined ? subject : null,
        pic !== undefined ? pic : null,
        permissions !== undefined ? permissions : null,
        id,
      ]
    );
    return res.json({ success: true, message: "User account updated successfully" });
  } catch (err) {
    console.error("updateUserAccess error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `25_admin_sr` SET hide = 1, status = 0 WHERE ID = ?", [id]);
    return res.json({ success: true, message: "User account deleted successfully" });
  } catch (err) {
    console.error("deleteUserAccess error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkUserAccessAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No users selected" });
    }
    if (action === "Delete") {
      await pool.query("UPDATE `25_admin_sr` SET hide = 1, status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} user(s) deleted successfully` });
    } else if (action === "ON") {
      await pool.query("UPDATE `25_admin_sr` SET status = 1, hide = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} user(s) set to Active` });
    } else if (action === "OFF") {
      await pool.query("UPDATE `25_admin_sr` SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} user(s) set to Inactive` });
    }
    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkUserAccessAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== OPERATIONAL SETTINGS CRUD ====================
// Branches
export const createBranch = async (req, res) => {
  try {
    const { branchname, address = "", assignid = 0, status = 1 } = req.body;
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
    const createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;
    const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;

    const [result] = await pool.query(
      "INSERT INTO branches (branchname, address, assignid, status, sessionid, createdon, adminid, hide) VALUES (?, ?, ?, ?, ?, ?, 1, 0)",
      [branchname || "", address, Number(assignid) || 0, Number(status), sessionid, createdon]
    );
    return res.json({ success: true, message: "Centre created successfully", id: result.insertId });
  } catch (err) {
    console.error("createBranch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateBranch = async (req, res) => {
  try {
    const { id } = req.params;
    const { branchname, address, assignid, status } = req.body;
    await pool.query(
      "UPDATE branches SET branchname = COALESCE(?, branchname), address = COALESCE(?, address), assignid = COALESCE(?, assignid), status = COALESCE(?, status) WHERE ID = ?",
      [
        branchname !== undefined ? branchname : null,
        address !== undefined ? address : null,
        assignid !== undefined ? Number(assignid) : null,
        status !== undefined ? Number(status) : null,
        id,
      ]
    );
    return res.json({ success: true, message: "Centre updated successfully" });
  } catch (err) {
    console.error("updateBranch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteBranch = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE branches SET hide = 1, status = 0 WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Branch deleted successfully" });
  } catch (err) {
    console.error("deleteBranch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Courses
export const createCourse = async (req, res) => {
  try {
    const {
      coursename,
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

    // Extract names to insert (supporting array `courses`, newline-separated `coursename`, or single `coursename`)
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
        "INSERT INTO course (coursename, tagline, fees, status, sortorder, createdon, sessionid, adminid, assigned_staff, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [namesToInsert[0], safeTagline, fees || "0", safeStatus, safeSortOrder, createdon, sessionid, activeAdminId, safeAssignedStaff, safeDescription]
      );
      return res.json({ success: true, message: "Course created successfully", id: result.insertId });
    }

    // Bulk insertion: insert each with its unique sessionid and sortorder, applying common tagline, fees, assigned_staff, description
    for (let i = 0; i < namesToInsert.length; i++) {
      const name = namesToInsert[i];
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      await pool.query(
        "INSERT INTO course (coursename, tagline, fees, status, sortorder, createdon, sessionid, adminid, assigned_staff, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [name, safeTagline, fees || "0", safeStatus, safeSortOrder + i, createdon, sessionid, activeAdminId, safeAssignedStaff, safeDescription]
      );
    }

    return res.json({
      success: true,
      message: `${namesToInsert.length} courses created successfully`,
      count: namesToInsert.length,
    });
  } catch (err) {
    console.error("createCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      coursename,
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

    await pool.query(
      `UPDATE course SET
        coursename = COALESCE(?, coursename),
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
    console.error("updateCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Hide / Unhide Course Core Helpers
export const hideSingleCourseCore = async (courseId) => {
  const [courseRows] = await pool.query("SELECT ID, coursename FROM course WHERE ID = ?", [courseId]);
  if (!courseRows.length) return null;
  const course = courseRows[0];
  const coursename = course.coursename || "";

  // 1. Mark course as hidden
  await pool.query(
    "UPDATE course SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'manual' WHERE ID = ?",
    [courseId]
  );

  // 2. Find batches belonging to this course
  const [batches] = await pool.query(
    "SELECT ID, batchname FROM batches WHERE course = ? OR (course = 0 AND package = ?)",
    [courseId, coursename]
  );
  const batchIds = batches.map((b) => b.ID);
  const batchNames = batches.map((b) => b.batchname).filter(Boolean);

  // 3. Cascade hide to non-hidden batches
  if (batches.length > 0) {
    await pool.query(
      `UPDATE batches 
       SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'course', hidden_parent_id = ? 
       WHERE (course = ? OR (course = 0 AND package = ?)) AND (is_hidden = 0 OR is_hidden IS NULL)`,
      [courseId, courseId, coursename]
    );
  }

  // 4. Cascade hide to students enrolled in this course or these batches
  const studentWhereParts = ["course = ?", "course = ?"];
  const studentParams = [String(courseId), coursename];

  if (batchIds.length > 0) {
    const idPlaceholders = batchIds.map(() => "?").join(",");
    studentWhereParts.push(`batchid IN (${idPlaceholders})`);
    studentParams.push(...batchIds.map(String));
  }
  if (batchNames.length > 0) {
    const namePlaceholders = batchNames.map(() => "?").join(",");
    studentWhereParts.push(`batchname IN (${namePlaceholders})`);
    studentParams.push(...batchNames);
  }

  const query = `UPDATE students 
                 SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'course', hidden_parent_id = ? 
                 WHERE (${studentWhereParts.join(" OR ")}) AND (is_hidden = 0 OR is_hidden IS NULL)`;
  await pool.query(query, [courseId, ...studentParams]);

  return course;
};

export const unhideSingleCourseCore = async (courseId) => {
  // 1. Restore course from course_new
  await pool.query(
    "UPDATE course_new SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL WHERE ID = ?",
    [courseId]
  );

  // 2. Restore ONLY batches cascaded from this course
  await pool.query(
    "UPDATE batches SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL WHERE hidden_parent_id = ? AND hidden_reason = 'course'",
    [courseId]
  );

  // 3. Restore ONLY students cascaded from this course
  await pool.query(
    "UPDATE students SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL WHERE hidden_parent_id = ? AND hidden_reason = 'course'",
    [courseId]
  );

  // 4. Restore ONLY admissions and course content cascaded from this course
  for (const tbl of ["admissions", "lms_course_tests", "lms_subjects", "lms_materials", "lms_lessons", "lms_announcements"]) {
    await pool.query(
      `UPDATE \`${tbl}\` SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL WHERE hidden_parent_id = ? AND hidden_reason = 'course'`,
      [courseId]
    ).catch(() => { });
  }

  return true;
};

// POST /api/settings/courses/:id/hide
export const hideCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const course = await hideSingleCourseCore(id);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }
    return res.json({
      success: true,
      message: `Course "${course.coursename}" and all associated batches & students hidden successfully`,
    });
  } catch (err) {
    console.error("hideCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/courses/:id/unhide
export const unhideCourse = async (req, res) => {
  try {
    const { id } = req.params;
    await unhideSingleCourseCore(id);
    return res.json({
      success: true,
      message: "Course and associated items restored successfully",
    });
  } catch (err) {
    console.error("unhideCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/courses/bulk-hide
export const bulkHideCourses = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No courses selected" });
    }
    for (const id of ids) {
      await hideSingleCourseCore(id);
    }
    return res.json({
      success: true,
      message: `${ids.length} course(s) and associated batches & students hidden successfully`,
    });
  } catch (err) {
    console.error("bulkHideCourses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/courses/bulk-unhide
export const bulkUnhideCourses = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No courses selected" });
    }
    for (const id of ids) {
      await unhideSingleCourseCore(id);
    }
    return res.json({
      success: true,
      message: `${ids.length} course(s) restored successfully`,
    });
  } catch (err) {
    console.error("bulkUnhideCourses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/settings/courses/:id (Permanent Delete replaced with Safe Hide)
export const deleteCourse = async (req, res) => {
  return hideCourse(req, res);
};

// Batches
export const createBatch = async (req, res) => {
  try {
    const {
      batchname,
      package: packageName = "",
      course = 0,
      fees = "0",
      faculty = "",
      center_name = "",
      batch_type = "Online Batch",
      year = "2026-27",
      sortorder = 1,
      status = 1,
      description = "",
      published_web = "Published",
      start_date,
      end_date,
      batches,
    } = req.body;

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const todayStr = `${yyyy}-${mm}-${dd}`;
    const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
    let createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;
    if (createdon.length > 25) createdon = createdon.slice(0, 25);

    const safeStartDate = (start_date && String(start_date).trim()) || todayStr;
    const safeEndDate = (end_date && String(end_date).trim()) || null;

    let safeStatus = Number.isFinite(Number(status)) ? Number(status) : 1;
    let safePublishedWeb = String(published_web || "Published").trim().toLowerCase() === "unpublished" ? "Unpublished" : "Published";

    // Rule: If batch has ended, it becomes Inactive (status = 0) and Unpublished
    // Rule: If batch is inactive, it's automatically unpublished
    if (safeEndDate && safeEndDate < todayStr) {
      safeStatus = 0;
      safePublishedWeb = "Unpublished";
    } else if (safeStatus === 0) {
      safePublishedWeb = "Unpublished";
    }

    const safeSortOrder = Number.isFinite(Number(sortorder)) ? Number(sortorder) : 1;
    const safeDescription = description ? String(description).trim() : null;
    const activeAdminId = req.headers["x-active-user-id"] ? Number(req.headers["x-active-user-id"]) : 2;

    // Extract batch names to insert (supporting array `batches`, newline-separated `batchname`, or single `batchname`)
    let namesToInsert = [];
    if (Array.isArray(batches) && batches.length > 0) {
      namesToInsert = batches.map((b) => (typeof b === "string" ? b.trim() : b?.batchname?.trim())).filter(Boolean);
    } else if (typeof batchname === "string" && batchname.includes("\n")) {
      namesToInsert = batchname.split("\n").map((s) => s.trim()).filter(Boolean);
    } else if (batchname && String(batchname).trim()) {
      namesToInsert = [String(batchname).trim()];
    }

    if (namesToInsert.length === 0) {
      return res.status(400).json({ success: false, message: "Batch name is required" });
    }

    let finalCourseId = Number(course) || 0;
    let finalPackageName = String(packageName || "").trim();
    if (!finalCourseId && finalPackageName) {
      const [cnRows] = await pool.query(
        "SELECT ID FROM course_new WHERE LOWER(TRIM(coursename)) = LOWER(?) LIMIT 1",
        [finalPackageName]
      ).catch(() => [[]]);
      if (cnRows && cnRows.length > 0) {
        finalCourseId = cnRows[0].ID;
      } else {
        const [cRows] = await pool.query(
          "SELECT ID FROM course WHERE LOWER(TRIM(coursename)) = LOWER(?) LIMIT 1",
          [finalPackageName]
        );
        if (cRows && cRows.length > 0) {
          finalCourseId = cRows[0].ID;
        }
      }
    } else if (finalCourseId && !finalPackageName) {
      const [cnRows] = await pool.query(
        "SELECT coursename FROM course_new WHERE ID = ? LIMIT 1",
        [finalCourseId]
      ).catch(() => [[]]);
      if (cnRows && cnRows.length > 0) {
        finalPackageName = cnRows[0].coursename || "";
      } else {
        const [cRows] = await pool.query(
          "SELECT coursename FROM course WHERE ID = ? LIMIT 1",
          [finalCourseId]
        );
        if (cRows && cRows.length > 0) {
          finalPackageName = cRows[0].coursename || "";
        }
      }
    }

    if (namesToInsert.length === 1) {
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      const [result] = await pool.query(
        `INSERT INTO batches (
          batchname, package, course, fees, faculty, center_name, batch_type,
          year, sortorder, status, createdon, sessionid, adminid, batch_id, description, published_web,
          start_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          namesToInsert[0],
          finalPackageName,
          finalCourseId,
          fees || "0",
          faculty || "",
          center_name || "",
          batch_type || "Online Batch",
          year || "2026-27",
          safeSortOrder,
          safeStatus,
          createdon,
          sessionid,
          activeAdminId,
          namesToInsert[0],
          safeDescription,
          safePublishedWeb,
          safeStartDate,
          safeEndDate,
        ]
      );
      return res.json({ success: true, message: "Batch created successfully", id: result.insertId });
    }

    // Bulk creation
    for (let i = 0; i < namesToInsert.length; i++) {
      const name = namesToInsert[i];
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      await pool.query(
        `INSERT INTO batches (
          batchname, package, course, fees, faculty, center_name, batch_type,
          year, sortorder, status, createdon, sessionid, adminid, batch_id, description, published_web,
          start_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          name,
          packageName || "",
          Number(course) || 0,
          fees || "0",
          faculty || "",
          center_name || "",
          batch_type || "Online Batch",
          year || "2026-27",
          safeSortOrder + i,
          safeStatus,
          createdon,
          sessionid,
          activeAdminId,
          name,
          safeDescription,
          safePublishedWeb,
          safeStartDate,
          safeEndDate,
        ]
      );
    }

    return res.json({
      success: true,
      message: `${namesToInsert.length} batches created successfully`,
      count: namesToInsert.length,
    });
  } catch (err) {
    console.error("createBatch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateBatch = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      batchname,
      package: packageName,
      course,
      fees,
      faculty,
      center_name,
      batch_type,
      year,
      sortorder,
      status,
      description,
      published_web,
      start_date,
      end_date,
    } = req.body;

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const todayStr = `${yyyy}-${mm}-${dd}`;

    let finalStatus = status !== undefined ? Number(status) : undefined;
    let finalPublishedWeb = published_web !== undefined ? (String(published_web).trim().toLowerCase() === "unpublished" ? "Unpublished" : "Published") : undefined;

    // Rule: if end_date has passed, batch becomes Inactive (status = 0) and Unpublished
    // Rule: if batch is inactive, it's automatically unpublished
    if (end_date !== undefined && end_date && String(end_date).trim() < todayStr) {
      finalStatus = 0;
      finalPublishedWeb = "Unpublished";
    } else if (finalStatus === 0) {
      finalPublishedWeb = "Unpublished";
    }

    await pool.query(
      `UPDATE batches SET
        batchname = COALESCE(?, batchname),
        package = COALESCE(?, package),
        course = COALESCE(?, course),
        fees = COALESCE(?, fees),
        faculty = COALESCE(?, faculty),
        center_name = COALESCE(?, center_name),
        batch_type = COALESCE(?, batch_type),
        year = COALESCE(?, year),
        sortorder = COALESCE(?, sortorder),
        status = COALESCE(?, status),
        description = COALESCE(?, description),
        published_web = COALESCE(?, published_web),
        start_date = COALESCE(?, start_date),
        end_date = COALESCE(?, end_date)
      WHERE ID = ?`,
      [
        batchname !== undefined ? batchname : null,
        packageName !== undefined ? packageName : null,
        course !== undefined ? Number(course) : null,
        fees !== undefined ? fees : null,
        faculty !== undefined ? faculty : null,
        center_name !== undefined ? center_name : null,
        batch_type !== undefined ? batch_type : null,
        year !== undefined ? year : null,
        sortorder !== undefined ? Number(sortorder) : null,
        finalStatus !== undefined ? finalStatus : null,
        description !== undefined ? description : null,
        finalPublishedWeb !== undefined ? finalPublishedWeb : null,
        start_date !== undefined ? (start_date && String(start_date).trim() ? String(start_date).trim() : null) : null,
        end_date !== undefined ? (end_date && String(end_date).trim() ? String(end_date).trim() : null) : null,
        id,
      ]
    );
    return res.json({ success: true, message: "Batch updated successfully" });
  } catch (err) {
    console.error("updateBatch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Hide / Unhide Batch Core Helpers
export const hideSingleBatchCore = async (batchId) => {
  const [batchRows] = await pool.query("SELECT ID, batchname, batch_id FROM batches WHERE ID = ?", [batchId]);
  if (!batchRows.length) return null;
  const batch = batchRows[0];
  const batchname = batch.batchname || "";
  const altBatchId = batch.batch_id || "";

  // 1. Mark batch as hidden
  await pool.query(
    "UPDATE batches SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'manual', hidden_parent_id = NULL WHERE ID = ?",
    [batchId]
  );

  // 2. Cascade hide students enrolled in this batch (who are currently active / not manually hidden)
  const studentWhereParts = ["batchid = ?", "batchname = ?"];
  const studentParams = [String(batchId), batchname];
  if (altBatchId) {
    studentWhereParts.push("batchid = ?");
    studentParams.push(String(altBatchId));
  }

  const query = `UPDATE students 
                 SET is_hidden = 1, hidden_at = NOW(), hidden_reason = 'batch', hidden_parent_id = ? 
                 WHERE (${studentWhereParts.join(" OR ")}) AND (is_hidden = 0 OR is_hidden IS NULL)`;
  await pool.query(query, [batchId, ...studentParams]);

  return batch;
};

export const unhideSingleBatchCore = async (batchId) => {
  // 1. Restore batch
  await pool.query(
    "UPDATE batches SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL WHERE ID = ?",
    [batchId]
  );

  // 2. Restore ONLY students cascaded from this batch
  await pool.query(
    "UPDATE students SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL, hidden_parent_id = NULL WHERE hidden_parent_id = ? AND hidden_reason = 'batch'",
    [batchId]
  );

  return true;
};

// POST /api/settings/batches/:id/hide
export const hideBatch = async (req, res) => {
  try {
    const { id } = req.params;
    const batch = await hideSingleBatchCore(id);
    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }
    return res.json({
      success: true,
      message: `Batch "${batch.batchname}" and enrolled students hidden successfully`,
    });
  } catch (err) {
    console.error("hideBatch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/batches/:id/unhide
export const unhideBatch = async (req, res) => {
  try {
    const { id } = req.params;
    await unhideSingleBatchCore(id);
    return res.json({
      success: true,
      message: "Batch and enrolled students restored successfully",
    });
  } catch (err) {
    console.error("unhideBatch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/batches/bulk
export const bulkBatches = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No batches selected" });
    }
    const newStatus = action === "Active" || action === 1 ? 1 : 0;
    const newPublishedWeb = newStatus === 1 ? "Published" : "Unpublished";
    await pool.query(
      "UPDATE batches SET status = ?, published_web = ? WHERE ID IN (?)",
      [newStatus, newPublishedWeb, ids]
    );
    return res.json({
      success: true,
      message: `Updated status to ${action} for ${ids.length} batch(es)`,
    });
  } catch (err) {
    console.error("bulkBatches error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/batches/bulk-hide
export const bulkHideBatches = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No batches selected" });
    }
    for (const id of ids) {
      await hideSingleBatchCore(id);
    }
    return res.json({
      success: true,
      message: `${ids.length} batch(es) and enrolled students hidden successfully`,
    });
  } catch (err) {
    console.error("bulkHideBatches error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/batches/bulk-unhide
export const bulkUnhideBatches = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No batches selected" });
    }
    for (const id of ids) {
      await unhideSingleBatchCore(id);
    }
    return res.json({
      success: true,
      message: `${ids.length} batch(es) restored successfully`,
    });
  } catch (err) {
    console.error("bulkUnhideBatches error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/settings/batches/:id (Permanent Delete replaced with Safe Hide)
export const deleteBatch = async (req, res) => {
  return hideBatch(req, res);
};

// GET /api/settings/batches/:id/report
export const getBatchReport = async (req, res) => {
  try {
    const { id } = req.params;
    const cleanId = String(id || "").trim();

    // 1. Fetch batch details
    const [bRows] = await pool.query(
      "SELECT * FROM batches WHERE ID = ? OR batch_id = ? LIMIT 1",
      [cleanId, cleanId]
    );

    if (!bRows || bRows.length === 0) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }

    const batch = bRows[0];

    // 2. Fetch enrolled students (active and non-hidden)
    const [stuRows] = await pool.query(
      `SELECT DISTINCT 
         s.ID as id, 
         s.ID as student_id,
         s.name, 
         s.email, 
         s.contact, 
         s.student_id as roll_number, 
         s.batchid, 
         s.batchname, 
         s.course, 
         s.status,
         s.total_fee,
         s.discount,
         s.net_fee,
         s.paid_amount,
         s.paymentstatus
       FROM students s
       LEFT JOIN course_enrollments ce ON s.ID = ce.student_id
       WHERE (s.is_hidden = 0 OR s.is_hidden IS NULL)
         AND (s.status = 1 OR s.status IS NULL)
         AND (
           s.batchid = ? 
           OR s.batchname = ? 
           OR ce.batch_id = ?
         )
       ORDER BY s.name ASC`,
      [batch.ID, batch.batchname, batch.ID]
    );

    // 2b. Also fetch admissions + verified student_payments for this batch
    let admissionsRows = [];
    let payments = [];
    try {
      const [admTable] = await pool.query("SHOW TABLES LIKE 'admissions'");
      if (admTable.length > 0) {
        const [admRows] = await pool.query(
          `SELECT a.id AS admission_id,
                  a.student_id,
                  a.student_code,
                  a.student_name,
                  a.email,
                  a.contact,
                  a.batch_id AS batchid,
                  a.batch_name AS batchname,
                  a.course,
                  a.admission_date,
                  a.total_fee,
                  a.additional_charges,
                  a.discount,
                  a.net_fee,
                  COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))) AS paid_amount,
                  a.status
           FROM admissions a
           LEFT JOIN (
             SELECT admission_id, SUM(amount) AS actual_paid
             FROM student_payments
             WHERE (status = 'Success' OR status = '1' OR status = 'Verified')
               AND (is_hidden = 0 OR is_hidden IS NULL)
             GROUP BY admission_id
           ) p ON a.id = p.admission_id
           WHERE (a.is_hidden = 0 OR a.is_hidden IS NULL)
             AND (a.batch_id = ? OR LOWER(TRIM(a.batch_name)) = LOWER(TRIM(?)))`,
          [batch.ID, batch.batchname || ""]
        );
        admissionsRows = admRows || [];

        const admIds = admissionsRows.map((a) => a.admission_id).filter(Boolean);
        if (admIds.length > 0) {
          const [payRows] = await pool.query(
            `SELECT sp.id,
                    sp.amount AS payment_amount,
                    sp.payment_mode,
                    sp.payment_date,
                    sp.transaction_id,
                    sp.status,
                    COALESCE(a.student_name, 'Student') AS student_name,
                    COALESCE(a.email, '') AS student_email
             FROM student_payments sp
             LEFT JOIN admissions a ON sp.admission_id = a.id
             WHERE sp.admission_id IN (?)
               AND (sp.is_hidden = 0 OR sp.is_hidden IS NULL)
             ORDER BY sp.payment_date DESC, sp.id DESC`,
            [admIds]
          );
          payments = payRows || [];
        }
      }
    } catch (admErr) {
      console.warn("getBatchReport admissions lookup warning:", admErr.message);
    }

    const admByStudentKey = new Map();
    admissionsRows.forEach((a) => {
      const k1 = a.student_id ? `id_${a.student_id}` : null;
      const k2 = a.student_code ? `roll_${String(a.student_code).trim().toLowerCase()}` : null;
      const gross = (parseFloat(a.total_fee) || 0) + (parseFloat(a.additional_charges) || 0);
      const disc = parseFloat(a.discount) || 0;
      const net = Math.max(0, gross - disc);
      const paid = parseFloat(a.paid_amount) || 0;
      const mergeInto = (k) => {
        if (!k) return;
        const prev = admByStudentKey.get(k) || { total_fee: 0, discount: 0, net_fee: 0, paid_amount: 0 };
        admByStudentKey.set(k, {
          total_fee: prev.total_fee + gross,
          discount: prev.discount + disc,
          net_fee: prev.net_fee + net,
          paid_amount: prev.paid_amount + paid,
        });
      };
      mergeInto(k1);
      mergeInto(k2);
    });

    // Deduplicate students & merge admission fee totals
    const studentMap = new Map();
    (stuRows || []).forEach((st) => {
      if (!studentMap.has(st.id)) {
        const rollKey = st.roll_number ? `roll_${String(st.roll_number).trim().toLowerCase()}` : null;
        const admFee = (rollKey && admByStudentKey.get(rollKey)) || admByStudentKey.get(`id_${st.id}`);
        const fee = admFee ? admFee.total_fee : (parseFloat(st.total_fee) || 0);
        const disc = admFee ? admFee.discount : (parseFloat(st.discount) || 0);
        const net = admFee ? admFee.net_fee : Math.max(0, fee - disc);
        const paid = admFee ? admFee.paid_amount : (parseFloat(st.paid_amount) || 0);
        const due = Math.max(0, net - paid);
        studentMap.set(st.id, {
          ...st,
          fee,
          total_fee: fee,
          discount: disc,
          net_fee: net,
          paid_amount: paid,
          outstanding: due,
          computedPaymentStatus: net > 0 && paid >= net ? "Paid" : paid > 0 && due > 0 ? "Partial" : net === 0 ? "Complimentary" : "Unpaid",
        });
      }
    });

    admissionsRows.forEach((a) => {
      const stuId = a.student_id || a.admission_id;
      if (!studentMap.has(stuId)) {
        const rollKey = a.student_code ? `roll_${String(a.student_code).trim().toLowerCase()}` : null;
        const admFee = (rollKey && admByStudentKey.get(rollKey)) || admByStudentKey.get(`id_${stuId}`);
        const fee = admFee ? admFee.total_fee : (parseFloat(a.total_fee) || 0);
        const disc = admFee ? admFee.discount : (parseFloat(a.discount) || 0);
        const net = admFee ? admFee.net_fee : Math.max(0, fee - disc);
        const paid = admFee ? admFee.paid_amount : (parseFloat(a.paid_amount) || 0);
        const due = Math.max(0, net - paid);
        studentMap.set(stuId, {
          id: stuId,
          student_id: stuId,
          name: a.student_name || "Student",
          email: a.email || "",
          contact: a.contact || "",
          roll_number: a.student_code || `#${a.admission_id}`,
          batchid: a.batchid,
          batchname: a.batchname || batch.batchname,
          course: a.course || "",
          status: a.status ?? 1,
          fee,
          total_fee: fee,
          discount: disc,
          net_fee: net,
          paid_amount: paid,
          outstanding: due,
          computedPaymentStatus: net > 0 && paid >= net ? "Paid" : paid > 0 && due > 0 ? "Partial" : net === 0 ? "Complimentary" : "Unpaid",
        });
      }
    });

    const enrolledStudents = Array.from(studentMap.values());

    // 3. Query all classes linked to this batch (tutorarc_live_class and online_classes)
    const batchSearchTerms = [String(batch.ID), batch.batchname].filter(Boolean);
    const classMap = new Map();

    try {
      const [tlcRows] = await pool.query(
        `SELECT * FROM tutorarc_live_class 
         WHERE (${batchSearchTerms.map(() => "batch_name LIKE ?").join(" OR ")})
         ORDER BY start_time DESC`,
        batchSearchTerms.map((t) => `%${t}%`)
      );
      (tlcRows || []).forEach((c) => {
        const key = c.session_id || `tlc-${c.id}`;
        classMap.set(key, {
          ID: c.id,
          session_id: c.session_id,
          classname: c.title,
          class_date: c.start_time ? new Date(c.start_time).toISOString().slice(0, 10) : "",
          starttime: c.start_time ? new Date(c.start_time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "10:00 AM",
          endtime: "",
          faculty: c.crm_teacher_id || "Faculty Mentor",
          classstatus: c.status === "in_progress" ? "Live" : c.status === "completed" ? "Completed" : "Scheduled",
          is_taken: c.status === "completed" || c.status === "in_progress",
        });
      });
    } catch (_) { }

    try {
      const [ocRows] = await pool.query(
        `SELECT * FROM online_classes 
         WHERE (${batchSearchTerms.map(() => "batchlist LIKE ?").join(" OR ")})
         ORDER BY startdate DESC`,
        batchSearchTerms.map((t) => `%${t}%`)
      );
      (ocRows || []).forEach((c) => {
        const key = c.sessionid || `oc-${c.ID}`;
        if (!classMap.has(key)) {
          classMap.set(key, {
            ID: c.ID,
            session_id: c.sessionid,
            classname: c.classname,
            class_date: c.startdate ? String(c.startdate).slice(0, 10) : "",
            starttime: c.starttime || "",
            endtime: c.endtime || "",
            faculty: c.faculty || "Faculty Mentor",
            classstatus: c.classstatus || "Scheduled",
            is_taken: c.classstatus === "Completed" || c.classstatus === "Live",
          });
        }
      });
    } catch (_) { }

    // 4. Query attendance for this batch from lms_attendance
    let attRows = [];
    try {
      const classIdList = Array.from(classMap.values()).map((c) => c.ID).filter(Boolean);
      const [att] = await pool.query(
        "SELECT * FROM lms_attendance WHERE batch_id = ? OR class_id IN (?)",
        [batch.ID, classIdList.length > 0 ? classIdList : [0]]
      );
      attRows = att || [];
    } catch (_) { }

    // 5. Build classes list with per-class roster and stats
    const batchClasses = Array.from(classMap.values()).map((c) => {
      const classAtt = attRows.filter((a) => String(a.class_id) === String(c.ID) || (c.session_id && String(a.class_id) === String(c.session_id)));
      const classAttMap = new Map();
      classAtt.forEach((a) => {
        if (a.student_id) classAttMap.set(String(a.student_id), a);
        if (a.student_name) classAttMap.set(a.student_name.trim().toLowerCase(), a);
      });

      const classRoster = enrolledStudents.map((st) => {
        const aRec = classAttMap.get(String(st.id)) || (st.name ? classAttMap.get(st.name.trim().toLowerCase()) : null);
        const rawStatus = (aRec?.status || "").toLowerCase();
        let attStatus = "Pending";
        if (rawStatus === "present" || rawStatus === "attended") attStatus = "Present";
        else if (rawStatus === "absent") attStatus = "Absent";
        else if (rawStatus === "late") attStatus = "Late";
        else if (rawStatus === "excused") attStatus = "Excused";
        else if (!c.is_taken) attStatus = "Upcoming";

        return {
          student_id: st.id,
          name: st.name,
          email: st.email || "-",
          contact: st.contact || "-",
          roll_number: st.roll_number || `#ST-${st.id}`,
          status: attStatus,
          remarks: aRec?.remarks || "",
        };
      });

      const presentCount = classRoster.filter((r) => r.status === "Present" || r.status === "Late").length;
      const absentCount = classRoster.filter((r) => r.status === "Absent").length;
      const rate = classRoster.length > 0 ? Math.round((presentCount / classRoster.length) * 100) : 0;

      return {
        ...c,
        total_enrolled: enrolledStudents.length,
        present_count: presentCount,
        absent_count: absentCount,
        attendance_rate: rate,
        roster: classRoster,
      };
    });

    // 6. Aggregate Batch Stats
    let totalFee = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    enrolledStudents.forEach((st) => {
      const net = st.net_fee || 0;
      const paid = st.paid_amount || 0;
      const out = st.outstanding || 0;
      totalFee += net;
      totalPaid += paid;
      totalOutstanding += out;
      if (out <= 0) {
        paidCount += 1;
      } else if (paid > 0) {
        partialCount += 1;
      } else {
        unpaidCount += 1;
      }
    });

    const conductedClasses = batchClasses.filter((c) => c.is_taken);
    const avgRate = conductedClasses.length > 0
      ? Math.round(conductedClasses.reduce((acc, c) => acc + (c.attendance_rate || 0), 0) / conductedClasses.length)
      : 0;
    const collectionRate = totalFee > 0 ? Math.round((totalPaid / totalFee) * 100) : 100;

    return res.json({
      success: true,
      batch,
      students: enrolledStudents,
      classes: batchClasses,
      payments,
      stats: {
        totalStudents: enrolledStudents.length,
        paidCount,
        partialCount,
        unpaidCount,
        outstandingCount: partialCount + unpaidCount,
        totalFee,
        totalPaid,
        totalOutstanding,
        collectionRate,
        totalClasses: batchClasses.length,
        classesConducted: conductedClasses.length,
        avgAttendanceRate: avgRate,
      },
    });
  } catch (err) {
    console.error("getBatchReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/batches/:id/attendance
export const saveBatchAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { class_id, class_date, records, marked_by = "Admin" } = req.body;

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: "Attendance records required" });
    }

    const cDate = class_date || new Date().toISOString().split("T")[0];

    for (const rec of records) {
      if (!rec.student_id) continue;
      let normStatus = "Present";
      const sLower = String(rec.status || "").toLowerCase();
      if (sLower === "absent") normStatus = "Absent";
      else if (sLower === "late") normStatus = "Late";
      else if (sLower === "excused") normStatus = "Excused";
      else if (sLower === "pending") normStatus = "Pending";

      const [existing] = await pool.query(
        "SELECT id FROM lms_attendance WHERE (class_id = ? OR class_id = ?) AND student_id = ? LIMIT 1",
        [class_id || 0, class_id || 0, rec.student_id]
      );

      if (existing.length > 0) {
        await pool.query(
          "UPDATE lms_attendance SET status = ?, remarks = ?, class_date = ?, batch_id = ?, marked_by = ? WHERE id = ?",
          [normStatus, rec.remarks || `Marked ${normStatus}`, cDate, id, marked_by, existing[0].id]
        );
      } else {
        await pool.query(
          `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             class_id = VALUES(class_id),
             status = VALUES(status),
             remarks = VALUES(remarks),
             student_name = VALUES(student_name),
             marked_by = VALUES(marked_by)`,
          [id, class_id || null, cDate, rec.student_id, rec.name || "Student", normStatus, rec.remarks || `Marked ${normStatus}`, marked_by]
        );
      }
    }

    return res.json({ success: true, message: "Batch attendance saved successfully" });
  } catch (err) {
    console.error("saveBatchAttendance error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Lead Sources
export const createLeadSource = async (req, res) => {
  try {
    const { source, sortorder = 0, status = 1, authstatus = 1 } = req.body;
    const sessionid = crypto.randomBytes(10).toString("hex");
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const year = now.getFullYear();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const hoursStr = String(hours).padStart(2, "0");
    const createdon = `${day}/${month}/${year}, ${hoursStr}:${minutes}:${seconds} ${ampm}`;

    const [result] = await pool.query(
      "INSERT INTO leadsource (source, sortorder, status, authstatus, sessionid, createdon, adminid) VALUES (?, ?, ?, ?, ?, ?, 1)",
      [source || "", Number(sortorder), Number(status), Number(authstatus), sessionid, createdon]
    );
    return res.json({ success: true, message: "Lead source created successfully", id: result.insertId });
  } catch (err) {
    console.error("createLeadSource error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLeadSource = async (req, res) => {
  try {
    const { id } = req.params;
    const { source, sortorder, status, authstatus } = req.body;
    await pool.query(
      `UPDATE leadsource SET 
        source = COALESCE(?, source), 
        sortorder = COALESCE(?, sortorder), 
        status = COALESCE(?, status),
        authstatus = COALESCE(?, authstatus)
       WHERE ID = ?`,
      [
        source !== undefined ? source : null,
        sortorder !== undefined ? Number(sortorder) : null,
        status !== undefined ? Number(status) : null,
        authstatus !== undefined ? Number(authstatus) : null,
        id,
      ]
    );
    return res.json({ success: true, message: "Lead source updated successfully" });
  } catch (err) {
    console.error("updateLeadSource error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLeadSource = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM leadsource WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Lead source deleted successfully" });
  } catch (err) {
    console.error("deleteLeadSource error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Lead Statuses
export const createLeadStatus = async (req, res) => {
  try {
    const { leadstatus, remarks = null, substage = 0, leadstatusid = "0", sortorder = 0, status = 1 } = req.body;
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
    const createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;
    const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;

    const [result] = await pool.query(
      "INSERT INTO leadstatus (leadstatus, remarks, substage, leadstatusid, sortorder, status, sessionid, createdon, adminid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)",
      [leadstatus || "", remarks || null, Number(substage) || 0, String(leadstatusid || "0"), Number(sortorder), Number(status), sessionid, createdon]
    );
    return res.json({ success: true, message: "Lead status created successfully", id: result.insertId });
  } catch (err) {
    console.error("createLeadStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLeadStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { leadstatus, remarks, substage, leadstatusid, sortorder, status } = req.body;
    await pool.query(
      "UPDATE leadstatus SET leadstatus = COALESCE(?, leadstatus), remarks = COALESCE(?, remarks), substage = COALESCE(?, substage), leadstatusid = COALESCE(?, leadstatusid), sortorder = COALESCE(?, sortorder), status = COALESCE(?, status) WHERE ID = ?",
      [
        leadstatus !== undefined ? leadstatus : null,
        remarks !== undefined ? remarks : null,
        substage !== undefined ? Number(substage) : null,
        leadstatusid !== undefined ? String(leadstatusid) : null,
        sortorder !== undefined ? Number(sortorder) : null,
        status !== undefined ? Number(status) : null,
        id,
      ]
    );
    return res.json({ success: true, message: "Lead status updated successfully" });
  } catch (err) {
    console.error("updateLeadStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLeadStatus = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM leadstatus WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Lead status deleted successfully" });
  } catch (err) {
    console.error("deleteLeadStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== PROFILE CRUD ====================
export const getUserProfile = async (req, res) => {
  try {
    const userId = req.query.userId || req.query.id || req.headers["x-active-user-id"];
    const contact = req.query.contact;
    const email = req.query.email;

    let rows = [];
    if (userId) {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE ID = ? LIMIT 1",
        [userId]
      );
    } else if (contact) {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE contact = ? LIMIT 1",
        [contact]
      );
    } else if (email) {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE email = ? LIMIT 1",
        [email]
      );
    } else {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE ID = 1 LIMIT 1"
      );
    }

    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, message: "Profile not found" });
    }
    return res.json({ success: true, profile: rows[0] });
  } catch (err) {
    console.error("getUserProfile error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const { id, name, email, contact, designation, city, address, pic } = req.body;
    if (!id) {
      return res.status(400).json({ success: false, message: "User ID is required" });
    }
    await pool.query(
      `UPDATE \`25_admin_sr\` SET
        name = COALESCE(?, name),
        email = COALESCE(?, email),
        contact = COALESCE(?, contact),
        designation = COALESCE(?, designation),
        city = COALESCE(?, city),
        address = COALESCE(?, address),
        pic = COALESCE(?, pic)
      WHERE ID = ?`,
      [name, email, contact, designation, city, address, pic, id]
    );
    return res.json({ success: true, message: "Profile updated successfully" });
  } catch (err) {
    console.error("updateUserProfile error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== PERFORMANCE REPORT & DAILY REPORT ====================
export const getPerformanceReport = async (req, res) => {
  try {
    const { startDate, endDate, search, presentOnly, page = 1, limit = 50 } = req.query;
    const userCtx = await getUserContext(req);

    let isoStartDate = startDate;
    if (startDate && startDate.includes("-") && startDate.split("-")[0].length === 2) {
      const [d, m, y] = startDate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }

    let isoEndDate = endDate;
    if (endDate && endDate.includes("-") && endDate.split("-")[0].length === 2) {
      const [d, m, y] = endDate.split("-");
      isoEndDate = `${y}-${m}-${d}`;
    }

    // 1. Fetch staff users from 25_admin_sr
    let adminWhere = ["(hide = 0 OR hide IS NULL)"];
    let adminParams = [];

    // If non-admin user, only fetch their own staff record
    if (!userCtx.isAdmin && userCtx.id) {
      adminWhere.push("ID = ?");
      adminParams.push(userCtx.id);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      adminWhere.push("(name LIKE ? OR email LIKE ? OR designation LIKE ? OR city LIKE ? OR contact LIKE ?)");
      adminParams.push(s, s, s, s, s);
    }
    const adminWhereSql = "WHERE " + adminWhere.join(" AND ");

    const [staffRows] = await pool.query(
      `SELECT ID, name, email, contact, role, designation, city, branchid, rd, pic FROM \`25_admin_sr\` ${adminWhereSql} ORDER BY ID ASC`,
      adminParams
    );

    // 2. Fetch daily performance attendance entries from `performance-report`
    let perfWhere = ["(hide = 0 OR hide IS NULL)"];
    let perfParams = [];
    if (isoStartDate) {
      perfWhere.push("rd >= ?");
      perfParams.push(isoStartDate);
    }
    if (isoEndDate) {
      perfWhere.push("rd <= ?");
      perfParams.push(isoEndDate);
    }
    const perfWhereSql = "WHERE " + perfWhere.join(" AND ");

    const [perfEntries] = await pool.query(
      `SELECT * FROM \`performance-report\` ${perfWhereSql} ORDER BY ID DESC`,
      perfParams
    );

    // 3. Fetch activity counts per staff member from `tech_lead_details2`
    let dtWhere = [];
    let dtParams = [];
    if (isoStartDate) {
      dtWhere.push("rd >= ?");
      dtParams.push(isoStartDate);
    }
    if (isoEndDate) {
      dtWhere.push("rd <= ?");
      dtParams.push(isoEndDate);
    }
    const dtWhereSql = dtWhere.length > 0 ? "WHERE " + dtWhere.join(" AND ") : "";

    const [activityAgg] = await pool.query(
      `SELECT 
        username,
        userid,
        COUNT(*) as totalActivities,
        COUNT(DISTINCT leadid) as leadsTouched,
        COUNT(CASE WHEN leadstatus IS NOT NULL AND leadstatus != '' THEN 1 END) as stageChanges,
        MAX(updatedon) as lastActivityTime
       FROM tech_lead_details2 ${dtWhereSql} GROUP BY username, userid`,
      dtParams
    );

    // 4. Fetch logins/visit counts from `logfiles`
    let logWhere = [];
    let logParams = [];
    if (isoStartDate) {
      logWhere.push("rd >= ?");
      logParams.push(isoStartDate);
    }
    if (isoEndDate) {
      logWhere.push("rd <= ?");
      logParams.push(isoEndDate);
    }
    const logWhereSql = logWhere.length > 0 ? "WHERE " + logWhere.join(" AND ") : "";

    const [loginAgg] = await pool.query(
      `SELECT 
        userid,
        COUNT(*) as totalLogins,
        MIN(logtime) as firstLoginTime,
        MAX(logtime) as lastLoginTime
       FROM logfiles ${logWhereSql} GROUP BY userid`,
      logParams
    );

    // Map aggregated performance for each staff member
    const reports = staffRows.map((staff) => {
      const perf = perfEntries.find((p) => String(p.userid) === String(staff.ID) || p.username?.toLowerCase() === staff.name?.toLowerCase());
      const act = activityAgg.find((a) => String(a.userid) === String(staff.ID) || a.username?.toLowerCase() === staff.name?.toLowerCase());
      const log = loginAgg.find((l) => String(l.userid) === String(staff.ID));

      const isPresent = !!perf?.attendancein || !!log || ((act?.totalActivities || 0) > 0);

      return {
        id: staff.ID,
        username: staff.name,
        email: staff.email,
        contact: staff.contact,
        role: staff.role || "Counselor",
        designation: staff.designation || "Staff Member",
        city: staff.city || "-",
        pic: staff.pic,
        attendanceIn: perf?.attendancein || log?.firstLoginTime || (isPresent ? "09:30 AM" : "-"),
        attendanceOut: perf?.attendanceout || log?.lastLoginTime || (isPresent ? "06:30 PM" : "-"),
        ipIn: perf?.ipin || log?.ip || "127.0.0.1",
        locationIn: perf?.locationin || staff.city || "Head Office",
        status: isPresent ? "Present" : "Absent",
        totalActivities: Number(act?.totalActivities || 0),
        leadsTouched: Number(act?.leadsTouched || 0),
        stageChanges: Number(act?.stageChanges || 0),
        totalLogins: Number(log?.totalLogins || 0),
        workReport: perf?.workreport || perf?.remarks || (act ? `Logged ${act.totalActivities} lead interactions` : "No activity recorded"),
        lastActivityTime: act?.lastActivityTime || perf?.createdon || "-",
      };
    });

    let filteredReports = reports;
    if (presentOnly === "true" || presentOnly === true) {
      filteredReports = reports.filter((r) => r.status === "Present");
    }

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(200, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;
    const paginatedReports = filteredReports.slice(offset, offset + pageLimit);

    return res.json({
      success: true,
      total: filteredReports.length,
      presentCount: reports.filter((r) => r.status === "Present").length,
      absentCount: reports.filter((r) => r.status === "Absent").length,
      totalActivitiesCount: reports.reduce((acc, r) => acc + r.totalActivities, 0),
      page: pageNum,
      limit: pageLimit,
      reports: paginatedReports,
    });
  } catch (err) {
    console.error("getPerformanceReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordAttendance = async (req, res) => {
  try {
    const { username, userid, attendancein, attendanceout, locationin, workreport, remarks } = req.body;
    const today = new Date().toISOString().slice(0, 10);
    const ip = req.ip || "127.0.0.1";

    await pool.query(
      `INSERT INTO \`performance-report\` (username, userid, attendancein, attendanceout, ipin, locationin, rd, workreport, remarks, createdon)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [username || "Staff", userid || 0, attendancein || new Date().toLocaleTimeString(), attendanceout || null, ip, locationin || "Office", today, workreport || "", remarks || ""]
    );

    return res.json({ success: true, message: "Attendance/Work report recorded successfully" });
  } catch (err) {
    console.error("recordAttendance error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== COLLEGE DETAILS CRUD ====================
export const getCollegeDetails = async (req, res) => {
  try {
    const { search, status, page = 1, limit = 50 } = req.query;

    let whereClauses = ["(hide = 0 OR hide IS NULL)", "(designation = 'College' OR collegename IS NOT NULL OR type = 'College')"];
    let params = [];

    if (status && status !== "all" && status !== "") {
      const stVal = status === "active" || status === "1" ? 1 : 0;
      whereClauses.push("status = ?");
      params.push(stVal);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(collegename LIKE ? OR name LIKE ? OR email LIKE ? OR contact LIKE ? OR city LIKE ?)");
      params.push(s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    const [rows] = await pool.query(
      `SELECT ID, name, email, contact, password, designation, role, collegename, city, state, rd, createdby, status, pic FROM \`25_admin_sr\` ${whereSql} ORDER BY ID DESC`,
      params
    );

    const [allColleges] = await pool.query(
      `SELECT status FROM \`25_admin_sr\` WHERE (hide = 0 OR hide IS NULL) AND (designation = 'College' OR collegename IS NOT NULL OR type = 'College')`
    );

    const activeCount = allColleges.filter((c) => Number(c.status) === 1).length;
    const inactiveCount = allColleges.filter((c) => Number(c.status) === 0).length;

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(200, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;
    const paginatedRows = rows.slice(offset, offset + pageLimit);

    return res.json({
      success: true,
      total: rows.length,
      totalCount: allColleges.length,
      activeCount,
      inactiveCount,
      page: pageNum,
      limit: pageLimit,
      colleges: paginatedRows,
    });
  } catch (err) {
    console.error("getCollegeDetails error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createCollegeDetails = async (req, res) => {
  try {
    const { collegename, name, email, contact, password, city, state, status, pic } = req.body;
    const today = new Date().toISOString().slice(0, 10);

    const [result] = await pool.query(
      `INSERT INTO \`25_admin_sr\` (collegename, name, email, contact, password, designation, type, city, state, status, pic, rd, hide)
       VALUES (?, ?, ?, ?, ?, 'College', 'College', ?, ?, ?, ?, ?, 0)`,
      [
        collegename || "New Partner College",
        name || "Contact Person",
        email || "",
        contact || "",
        password || "Pahal@321",
        city || "",
        state || "",
        status !== undefined ? Number(status) : 1,
        pic || null,
        today,
      ]
    );

    return res.json({ success: true, message: "College partner created successfully", id: result.insertId });
  } catch (err) {
    console.error("createCollegeDetails error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateCollegeDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const { collegename, name, email, contact, password, city, state, status, pic } = req.body;

    await pool.query(
      `UPDATE \`25_admin_sr\` SET
        collegename = COALESCE(?, collegename),
        name = COALESCE(?, name),
        email = COALESCE(?, email),
        contact = COALESCE(?, contact),
        password = COALESCE(?, password),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        status = COALESCE(?, status),
        pic = COALESCE(?, pic)
       WHERE ID = ?`,
      [collegename, name, email, contact, password, city, state, status !== undefined ? Number(status) : undefined, pic, id]
    );

    return res.json({ success: true, message: "College partner updated successfully" });
  } catch (err) {
    console.error("updateCollegeDetails error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteCollegeDetails = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `25_admin_sr` SET hide = 1 WHERE ID = ?", [id]);
    return res.json({ success: true, message: "College partner deleted successfully" });
  } catch (err) {
    console.error("deleteCollegeDetails error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== WEBSITE SETTINGS (25_settings) ====================
export const getWebsiteSettings = async (req, res) => {
  try {
    const adminid = req.query.adminid || 1;
    const [rows] = await pool.query("SELECT * FROM `25_settings` WHERE adminid = ? OR ID = 1 ORDER BY ID ASC LIMIT 1", [adminid]);
    if (rows.length === 0) {
      return res.json({ success: true, settings: {} });
    }
    return res.json({ success: true, settings: rows[0] });
  } catch (err) {
    console.error("getWebsiteSettings error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateWebsiteSettings = async (req, res) => {
  try {
    const adminid = req.query.adminid || req.body.adminid || 1;
    const mode = req.query.mode || req.body.mode;

    if (mode === "contact") {
      const { institute } = req.body;
      await pool.query("UPDATE `25_settings` SET institute = ? WHERE adminid = ? OR ID = 1", [institute || "", adminid]);
      return res.json({ success: true, message: "Organization details updated successfully" });
    }

    if (mode === "wapi") {
      const {
        whatsappurl,
        wapiinstanceid,
        wapitoken,
        whatsapp_groupid,
        sendwagroup = 0,
        senduserwa = 0,
        presentin = 0,
        presentout = 0,
        presentremark = 0,
      } = req.body;

      await pool.query(
        `UPDATE \`25_settings\` SET
          whatsappurl = ?,
          wapiinstanceid = ?,
          wapitoken = ?,
          whatsapp_groupid = ?,
          sendwagroup = ?,
          senduserwa = ?,
          presentin = ?,
          presentout = ?,
          presentremark = ?
        WHERE adminid = ? OR ID = 1`,
        [
          whatsappurl || "",
          wapiinstanceid || "",
          wapitoken || "",
          whatsapp_groupid || "",
          Number(sendwagroup),
          Number(senduserwa),
          Number(presentin),
          Number(presentout),
          Number(presentremark),
          adminid,
        ]
      );
      return res.json({ success: true, message: "Unofficial WhatsApp API updated successfully" });
    }

    if (mode === "owapi") {
      const { authtoken, phoneid, businessid, appid } = req.body;
      await pool.query(
        `UPDATE \`25_settings\` SET
          authtoken = ?,
          phoneid = ?,
          businessid = ?,
          appid = ?
        WHERE adminid = ? OR ID = 1`,
        [authtoken || "", phoneid || "", businessid || "", appid || "", adminid]
      );
      return res.json({ success: true, message: "Official WhatsApp API details updated successfully" });
    }

    if (mode === "smtp") {
      const { smtphost, smtpport, smtpusername, smtppassword, smtpfrom, senduseremail = 0 } = req.body;
      await pool.query(
        `UPDATE \`25_settings\` SET
          smtphost = ?,
          smtpport = ?,
          smtpusername = ?,
          smtppassword = ?,
          smtpfrom = ?,
          senduseremail = ?
        WHERE adminid = ? OR ID = 1`,
        [smtphost || "", smtpport ? Number(smtpport) : null, smtpusername || "", smtppassword || "", smtpfrom || "", Number(senduseremail), adminid]
      );
      return res.json({ success: true, message: "SMTP Email settings updated successfully" });
    }

    if (mode === "social") {
      const { facebook, instagram, twitter, linkdin, pintrest, youtube, telegram } = req.body;
      await pool.query(
        `UPDATE \`25_settings\` SET
          facebook = ?,
          instagram = ?,
          twitter = ?,
          linkdin = ?,
          pintrest = ?,
          youtube = ?,
          telegram = ?
        WHERE adminid = ? OR ID = 1`,
        [facebook || "", instagram || "", twitter || "", linkdin || "", pintrest || "", youtube || "", telegram || "", adminid]
      );
      return res.json({ success: true, message: "Social Media links updated successfully" });
    }

    if (mode === "panelnote") {
      const { supernotification, remarks } = req.body;
      await pool.query(
        `UPDATE \`25_settings\` SET
          supernotification = ?,
          remarks = ?
        WHERE adminid = ? OR ID = 1`,
        [Number(supernotification), remarks || "", adminid]
      );
      return res.json({ success: true, message: "Panel popup notification updated successfully" });
    }

    if (mode === "removepic") {
      const { column } = req.body;
      if (["favicon", "defaultpic", "logo"].includes(column)) {
        await pool.query(`UPDATE \`25_settings\` SET \`${column}\` = '' WHERE adminid = ? OR ID = 1`, [adminid]);
        return res.json({ success: true, message: `${column} removed successfully` });
      }
    }

    if (mode === "images") {
      const { favicon, defaultpic, logo } = req.body;
      await pool.query(
        `UPDATE \`25_settings\` SET
          favicon = COALESCE(?, favicon),
          defaultpic = COALESCE(?, defaultpic),
          logo = COALESCE(?, logo)
        WHERE adminid = ? OR ID = 1`,
        [favicon !== undefined ? favicon : null, defaultpic !== undefined ? defaultpic : null, logo !== undefined ? logo : null, adminid]
      );
      return res.json({ success: true, message: "Images updated successfully" });
    }

    // Generic update
    const fields = Object.keys(req.body).filter(k => k !== "adminid" && k !== "mode");
    if (fields.length > 0) {
      const setSql = fields.map(f => `\`${f}\` = ?`).join(", ");
      const values = fields.map(f => req.body[f]);
      values.push(adminid);
      await pool.query(`UPDATE \`25_settings\` SET ${setSql} WHERE adminid = ? OR ID = 1`, values);
    }

    return res.json({ success: true, message: "Settings updated successfully" });
  } catch (err) {
    console.error("updateWebsiteSettings error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== INSTITUTES / SUPER ADMIN CRUD ====================
// GET /api/institutes
export const getInstitutes = async (req, res) => {
  try {
    const { search, status } = req.query;
    let whereClauses = ["(type = 'Institute' OR designation = 'Super Admin' OR role = 'Super Admin') AND (hide = 0 OR hide IS NULL)"];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("status = ?");
      params.push(Number(status));
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(name LIKE ? OR institute LIKE ? OR contact LIKE ? OR email LIKE ? OR city LIKE ?)");
      params.push(s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    const [rows] = await pool.query(
      `SELECT ID, pre, name, COALESCE(NULLIF(institute, ''), 'Pahal Design') as institutename, email, contact, password, designation, city, state, postal, address, role, type, admin, status, pic, permissions, rd as date, rd, sessionid, createdby FROM \`25_admin_sr\` ${whereSql} ORDER BY ID DESC`,
      params
    );

    return res.json({ success: true, institutes: rows });
  } catch (err) {
    console.error("getInstitutes error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/institutes
export const createInstitute = async (req, res) => {
  try {
    const {
      pre = "Mr.",
      name,
      institutename = "Pahal Design",
      email,
      contact,
      password = "Vishal@4321",
      designation = "Super Admin",
      city = "Delhi",
      state = "",
      address = "",
      status = 1,
      permissions = "",
      role = "Manager",
    } = req.body;

    if (!name || !email) {
      return res.status(400).json({ success: false, message: "Name and Email are required" });
    }

    const rd = new Date().toISOString().slice(0, 10);
    const sessionid = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(2, 14);

    const [result] = await pool.query(
      `INSERT INTO \`25_admin_sr\` 
      (pre, name, institute, email, contact, password, designation, city, state, address, status, permissions, role, type, admin, rd, sessionid, createdby, hide)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Institute', 0, ?, ?, 'Admin', 0)`,
      [
        pre,
        name,
        institutename,
        email,
        contact,
        password,
        designation,
        city,
        state,
        address,
        Number(status),
        permissions,
        role,
        rd,
        sessionid,
      ]
    );

    return res.json({
      success: true,
      message: "Super Admin / Institute created successfully",
      id: result.insertId,
    });
  } catch (err) {
    console.error("createInstitute error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/institutes/:id
export const updateInstitute = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      pre,
      name,
      institutename,
      email,
      contact,
      password,
      designation,
      city,
      state,
      address,
      status,
      permissions,
      role,
    } = req.body;

    const updates = [];
    const params = [];

    if (pre !== undefined) { updates.push("pre = ?"); params.push(pre); }
    if (name !== undefined) { updates.push("name = ?"); params.push(name); }
    if (institutename !== undefined) {
      updates.push("institute = ?");
      params.push(institutename);
    }
    if (email !== undefined) { updates.push("email = ?"); params.push(email); }
    if (contact !== undefined) { updates.push("contact = ?"); params.push(contact); }
    if (password !== undefined) { updates.push("password = ?"); params.push(password); }
    if (designation !== undefined) { updates.push("designation = ?"); params.push(designation); }
    if (city !== undefined) { updates.push("city = ?"); params.push(city); }
    if (state !== undefined) { updates.push("state = ?"); params.push(state); }
    if (address !== undefined) { updates.push("address = ?"); params.push(address); }
    if (status !== undefined) { updates.push("status = ?"); params.push(Number(status)); }
    if (permissions !== undefined) { updates.push("permissions = ?"); params.push(permissions); }
    if (role !== undefined) { updates.push("role = ?"); params.push(role); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    await pool.query(
      `UPDATE \`25_admin_sr\` SET ${updates.join(", ")} WHERE ID = ?`,
      params
    );

    return res.json({ success: true, message: "Super Admin / Institute updated successfully" });
  } catch (err) {
    console.error("updateInstitute error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/institutes/:id
export const deleteInstitute = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `25_admin_sr` SET hide = 1 WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Super Admin / Institute deleted successfully" });
  } catch (err) {
    console.error("deleteInstitute error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/institutes/bulk
export const bulkInstitutesAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No institutes selected" });
    }

    if (action === "Delete") {
      await pool.query("UPDATE `25_admin_sr` SET hide = 1 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} institute(s) deleted successfully` });
    } else if (action === "Active" || action === "ON" || action === "1") {
      await pool.query("UPDATE `25_admin_sr` SET status = 1 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} institute(s) marked as Active` });
    } else if (action === "Inactive" || action === "OFF" || action === "0") {
      await pool.query("UPDATE `25_admin_sr` SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} institute(s) marked as Inactive` });
    }

    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkInstitutesAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/logfiles
export const getLogFiles = async (req, res) => {
  try {
    const { search, startDate, endDate, userId, page = 1, limit = 50 } = req.query;
    const userCtx = await getUserContext(req);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(10000, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const whereClauses = ["1=1"];
    const params = [];

    // Date filters
    let isoStartDate = startDate;
    if (startDate && startDate.includes("-") && startDate.split("-")[0].length === 2) {
      const [d, m, y] = startDate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }
    let isoEndDate = endDate;
    if (endDate && endDate.includes("-") && endDate.split("-")[0].length === 2) {
      const [d, m, y] = endDate.split("-");
      isoEndDate = `${y}-${m}-${d}`;
    }

    if (isoStartDate) {
      whereClauses.push("l.rd >= ?");
      params.push(isoStartDate);
    }
    if (isoEndDate) {
      whereClauses.push("l.rd <= ?");
      params.push(isoEndDate);
    }

    // Staff filter: Non-admin users are strictly scoped to their own logs
    if (!userCtx.isAdmin && userCtx.id) {
      whereClauses.push("l.userid = ?");
      params.push(userCtx.id);
    } else if (userId && userId !== "all" && userId !== "") {
      whereClauses.push("l.userid = ?");
      params.push(Number(userId));
    }

    // Search filter
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(l.remarks LIKE ? OR l.pageurl LIKE ? OR l.ip LIKE ? OR u.name LIKE ?)");
      params.push(s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Fetch summary stats
    const todayStr = new Date().toISOString().slice(0, 10);
    let totalCntSql = "SELECT COUNT(*) as total FROM `logfiles`";
    let todayCntSql = "SELECT COUNT(*) as today FROM `logfiles` WHERE rd = ?";
    let statParams = [todayStr];

    if (!userCtx.isAdmin && userCtx.id) {
      totalCntSql += " WHERE userid = ?";
      todayCntSql += " AND userid = ?";
      statParams = [todayStr, userCtx.id];
    }

    const [totalCntRows] = await pool.query(totalCntSql, (!userCtx.isAdmin && userCtx.id) ? [userCtx.id] : []);
    const [todayCntRows] = await pool.query(todayCntSql, statParams);
    const [activeStaffRows] = await pool.query("SELECT COUNT(DISTINCT userid) as activeUsers FROM `logfiles`");

    // Fetch staff list for filter dropdown
    let staffList = [];
    if (userCtx.isAdmin) {
      const [allStaff] = await pool.query(
        "SELECT ID, name, designation, type FROM `25_admin_sr` WHERE status = 1 ORDER BY name ASC"
      );
      staffList = allStaff;
    } else {
      staffList = [
        {
          ID: userCtx.id,
          name: userCtx.name,
          designation: userCtx.designation || "User",
          type: userCtx.type || "User",
        },
      ];
    }

    // Count matching records for current filter
    const countSql = `
      SELECT COUNT(*) as total 
      FROM \`logfiles\` l
      LEFT JOIN \`25_admin_sr\` u ON l.userid = u.ID
      ${whereSql}
    `;
    const [cnt] = await pool.query(countSql, params);
    const filteredTotal = cnt[0]?.total || 0;

    // Fetch paginated logs
    const selectSql = `
      SELECT 
        l.ID,
        l.userid,
        l.adminid,
        l.pageurl,
        l.ip,
        l.remarks,
        l.logtime,
        l.rd,
        l.status,
        COALESCE(u.name, 'System Admin') as staffName,
        u.type as userType,
        u.designation as userDesig
      FROM \`logfiles\` l
      LEFT JOIN \`25_admin_sr\` u ON l.userid = u.ID
      ${whereSql}
      ORDER BY l.ID DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(selectSql, [...params, pageLimit, offset]);

    return res.json({
      success: true,
      total: filteredTotal,
      stats: {
        totalLogs: totalCntRows[0]?.total || 0,
        todayLogs: todayCntRows[0]?.today || 0,
        activeUsers: !userCtx.isAdmin ? 1 : (activeStaffRows[0]?.activeUsers || staffList.length || 0),
      },
      staffList: staffList.map((s) => ({
        id: s.ID,
        name: s.name,
        designation: s.designation,
      })),
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(filteredTotal / pageLimit) || 1,
      logs: rows,
    });
  } catch (err) {
    console.error("getLogFiles error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/logfiles/clear
export const clearLogFiles = async (req, res) => {
  try {
    const userCtx = await getUserContext(req);
    if (!userCtx.isAdmin) {
      return res.status(403).json({ success: false, message: "Only administrators can clear system logs." });
    }

    const { ids } = req.body || {};
    if (Array.isArray(ids) && ids.length > 0) {
      await pool.query("DELETE FROM `logfiles` WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `Deleted ${ids.length} log record(s) successfully.` });
    }

    // Clear all older logs or all logs
    await pool.query("DELETE FROM `logfiles` WHERE ID > 0");
    return res.json({ success: true, message: "All system audit logs cleared successfully." });
  } catch (err) {
    console.error("clearLogFiles error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// CENTRALIZED HIDDEN ITEMS CONSOLE
// ==========================================
export const getHiddenItems = async (req, res) => {
  try {
    const [hiddenCourses] = await pool.query(
      `SELECT c.ID, c.coursename, c.tagline, c.fees, c.sortorder, c.status, c.createdon, c.description,
              c.is_hidden, c.hidden_at, c.hidden_reason,
              u.name as staff_name,
              (SELECT COUNT(*) FROM batches b WHERE b.course = c.ID OR (b.course = 0 AND b.package = c.coursename)) as total_batches,
              (SELECT COUNT(*) FROM students s WHERE s.course = c.coursename OR s.course = c.ID) as total_students
       FROM course_new c
       LEFT JOIN \`25_admin_sr\` u ON c.adminid = u.ID
       WHERE c.is_hidden = 1
       ORDER BY c.hidden_at DESC, c.ID DESC`
    );

    const [hiddenBatches] = await pool.query(
      `SELECT b.ID, b.batchname, b.course, b.fees, b.faculty, b.center_name, b.batch_type, b.year, b.status,
              b.createdon, b.start_date, b.end_date, b.is_hidden, b.hidden_at, b.hidden_reason, b.hidden_parent_id,
              COALESCE(c.coursename, b.package, '') as coursename,
              (SELECT COUNT(*) FROM students s WHERE s.batchid = b.ID OR s.batchid = b.batch_id OR s.batchname = b.batchname) as enrolled_students
       FROM batches b
       LEFT JOIN course c ON b.course = c.ID
       WHERE b.is_hidden = 1
       ORDER BY b.hidden_at DESC, b.ID DESC`
    );

    const [hiddenStudents] = await pool.query(
      `SELECT s.ID, s.student_id, s.name, s.email, s.contact, s.course, s.batchname, s.total_fee, s.paid_amount, s.net_fee,
              s.is_hidden, s.hidden_at, s.hidden_reason, s.hidden_parent_id, s.createdon, s.admission_date
       FROM students s
       WHERE s.is_hidden = 1
       ORDER BY s.hidden_at DESC, s.ID DESC`
    );

    await ensureAdmissionHiddenAtColumn();
    let hiddenAdmissions = [];
    try {
      hiddenAdmissions = await safeSelect(
        pool,
        `SELECT a.id, a.id AS ID, a.admission_no, a.student_id, a.student_code, a.student_name,
                a.course, a.batch_name, a.total_fee, a.net_fee, a.paid_amount, a.balance_fee,
                a.is_hidden, COALESCE(a.hidden_at, a.updated_at, a.created_at) as hidden_at,
                a.hidden_reason, a.hidden_parent_id,
                a.admission_date, a.created_at,
                COALESCE(s.name, a.student_name) as student_profile_name,
                COALESCE(s.email, a.email) as email,
                COALESCE(s.contact, a.contact) as contact,
                b.branchname
         FROM admissions a
         LEFT JOIN students s ON a.student_id = s.ID
         LEFT JOIN branches b ON a.branch_id = b.ID
         WHERE a.is_hidden = 1
         ORDER BY a.hidden_at DESC, a.id DESC`
      );
    } catch (_) { }

    if (!hiddenAdmissions || hiddenAdmissions.length === 0) {
      try {
        hiddenAdmissions = await safeSelect(
          pool,
          `SELECT a.id, a.id AS ID, a.admission_no, a.student_id, a.student_code, a.student_name,
                  a.course, a.batch_name, a.total_fee, a.net_fee, a.paid_amount, a.balance_fee,
                  a.is_hidden, COALESCE(a.updated_at, a.created_at) as hidden_at,
                  a.hidden_reason, a.hidden_parent_id,
                  a.admission_date, a.created_at,
                  COALESCE(s.name, a.student_name) as student_profile_name,
                  COALESCE(s.email, a.email) as email,
                  COALESCE(s.contact, a.contact) as contact,
                  b.branchname
           FROM admissions a
           LEFT JOIN students s ON a.student_id = s.ID
           LEFT JOIN branches b ON a.branch_id = b.ID
           WHERE a.is_hidden = 1
           ORDER BY a.updated_at DESC, a.id DESC`
        );
      } catch (_) { }
    }

    let hiddenTests = [];
    try {
      for (const ddl of [
        "ALTER TABLE lms_course_tests ADD COLUMN is_hidden TINYINT(1) NOT NULL DEFAULT 0",
        "ALTER TABLE lms_course_tests ADD COLUMN hidden_at DATETIME DEFAULT NULL",
        "ALTER TABLE lms_course_tests ADD COLUMN hidden_reason VARCHAR(255) DEFAULT NULL",
      ]) {
        try {
          await pool.query(ddl);
        } catch (_) { }
      }
      const [testRows] = await pool.query(
        `SELECT t.id, t.id AS ID, t.test_name, t.course_id, t.course_name, t.test_type,
                t.duration_minutes, t.total_marks, t.total_questions, t.status,
                t.is_hidden, COALESCE(t.hidden_at, t.updated_at, t.created_at) AS hidden_at, t.hidden_reason, t.created_at,
                (SELECT COUNT(*) FROM lms_test_questions q WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_question_count
         FROM lms_course_tests t
         WHERE t.is_hidden = 1 OR t.status = 'Archived'
         ORDER BY COALESCE(t.hidden_at, t.updated_at, t.created_at) DESC, t.id DESC`
      );
      hiddenTests = testRows;
    } catch (_testErr) {
      try {
        const [fallbackRows] = await pool.query(
          `SELECT t.id, t.id AS ID, t.test_name, t.course_id, t.course_name, t.test_type,
                  t.duration_minutes, t.total_marks, t.total_questions, t.status,
                  COALESCE(t.updated_at, t.created_at) AS hidden_at, t.created_at,
                  (SELECT COUNT(*) FROM lms_test_questions q WHERE q.test_id = t.id AND (q.status = 1 OR q.status = 'Active')) AS actual_question_count
           FROM lms_course_tests t
           WHERE t.status = 'Archived'
           ORDER BY COALESCE(t.updated_at, t.created_at) DESC, t.id DESC`
        );
        hiddenTests = fallbackRows;
      } catch (_) { }
    }

    return res.json({
      success: true,
      stats: {
        hiddenCourses: hiddenCourses.length,
        hiddenBatches: hiddenBatches.length,
        hiddenStudents: hiddenStudents.length,
        hiddenAdmissions: hiddenAdmissions.length,
        hiddenTests: hiddenTests.length,
        totalHidden:
          hiddenCourses.length +
          hiddenBatches.length +
          hiddenStudents.length +
          hiddenAdmissions.length +
          hiddenTests.length,
      },
      hiddenCourses,
      hiddenBatches,
      hiddenStudents,
      hiddenAdmissions,
      admissions: hiddenAdmissions,
      hiddenTests,
    });
  } catch (err) {
    console.error("getHiddenItems error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// PERMANENT DELETE FOR HIDDEN ITEMS (CASCADE)
// ==========================================

const safeExec = async (conn, sql, params = []) => {
  try {
    const [result] = await conn.query(sql, params);
    return result;
  } catch (err) {
    if (err?.code === "ER_NO_SUCH_TABLE" || err?.code === "ER_BAD_FIELD_ERROR") {
      return { affectedRows: 0 };
    }
    throw err;
  }
};

const safeSelect = async (conn, sql, params = []) => {
  try {
    const [rows] = await conn.query(sql, params);
    return Array.isArray(rows) ? rows : [];
  } catch (err) {
    if (err?.code === "ER_NO_SUCH_TABLE" || err?.code === "ER_BAD_FIELD_ERROR") {
      return [];
    }
    throw err;
  }
};

export const permanentDeleteStudentCore = async (conn, studentIdOrRow, { requireHidden = true } = {}) => {
  let student = null;
  if (typeof studentIdOrRow === "object" && studentIdOrRow !== null && studentIdOrRow.ID) {
    student = studentIdOrRow;
  } else {
    const numId = Number(studentIdOrRow);
    if (!Number.isFinite(numId) || numId <= 0) {
      return { deleted: false, reason: "Invalid student ID" };
    }
    const [rows] = await conn.query(
      "SELECT ID, student_id, is_hidden FROM students WHERE ID = ? LIMIT 1",
      [numId]
    );
    student = rows?.[0] || null;
  }

  if (!student) {
    return { deleted: false, notFound: true, reason: "Student not found" };
  }
  if (requireHidden && Number(student.is_hidden) !== 1) {
    return { deleted: false, notHidden: true, reason: "Only hidden students can be permanently deleted" };
  }

  const sid = Number(student.ID);
  const strId = String(sid);
  const rollId = student.student_id ? String(student.student_id).trim() : "";

  const studentPaymentIds = [sid];
  const strIdentifiers = [strId];
  if (rollId && rollId !== strId) {
    strIdentifiers.push(rollId);
    if (/^\d+$/.test(rollId)) {
      const parsedRoll = Number(rollId);
      if (Number.isSafeInteger(parsedRoll) && parsedRoll > 0) {
        studentPaymentIds.push(parsedRoll);
      }
    }
  }

  await safeExec(conn, "DELETE FROM course_enrollments WHERE student_id = ?", [sid]);
  await safeExec(conn, "DELETE FROM student_payments WHERE student_id IN (?)", [studentPaymentIds]);
  await safeExec(conn, "DELETE FROM lms_attendance WHERE student_id = ?", [sid]);
  await safeExec(conn, "DELETE FROM lms_submissions WHERE student_id = ?", [sid]);
  await safeExec(conn, "DELETE FROM lms_quiz_attempts WHERE student_id = ?", [sid]);
  await safeExec(conn, "DELETE FROM lms_test_attempts WHERE student_id = ?", [sid]);
  await safeExec(conn, "DELETE FROM justexam WHERE student_id = ?", [sid]);
  if (rollId) {
    await safeExec(conn, "DELETE FROM lms_results WHERE student_id = ? OR roll_no = ?", [sid, rollId]);
  } else {
    await safeExec(conn, "DELETE FROM lms_results WHERE student_id = ?", [sid]);
  }
  await safeExec(conn, "DELETE FROM tutorarc_students WHERE crm_student_id IN (?)", [strIdentifiers]);
  await conn.query("DELETE FROM students WHERE ID = ?", [sid]);

  return { deleted: true, id: sid };
};

const collectMatchedStudents = async (conn, directSql, directParams, enrollmentWhereSql, enrollmentParam) => {
  const ceRows = await safeSelect(
    conn,
    `SELECT student_id FROM course_enrollments WHERE ${enrollmentWhereSql}`,
    [enrollmentParam]
  );
  const directStudents = await safeSelect(
    conn,
    `SELECT ID, student_id, is_hidden FROM students WHERE ${directSql}`,
    directParams
  );
  const studentMap = new Map();
  for (const s of directStudents) studentMap.set(Number(s.ID), s);
  if (ceRows.length > 0) {
    const ceIds = ceRows.map((r) => Number(r.student_id)).filter((n) => n > 0 && !studentMap.has(n));
    if (ceIds.length > 0) {
      const extraStudents = await safeSelect(
        conn,
        "SELECT ID, student_id, is_hidden FROM students WHERE ID IN (?)",
        [ceIds]
      );
      for (const s of extraStudents) studentMap.set(Number(s.ID), s);
    }
  }
  return Array.from(studentMap.values());
};

export const permanentDeleteBatchCore = async (conn, batchIdOrRow, { requireHidden = true } = {}) => {
  let batch = null;
  if (typeof batchIdOrRow === "object" && batchIdOrRow !== null && batchIdOrRow.ID) {
    batch = batchIdOrRow;
  } else {
    const numId = Number(batchIdOrRow);
    if (!Number.isFinite(numId) || numId <= 0) {
      return { deleted: false, reason: "Invalid batch ID" };
    }
    const [rows] = await conn.query(
      "SELECT ID, batchname, batch_id, course, package, is_hidden FROM batches WHERE ID = ? LIMIT 1",
      [numId]
    );
    batch = rows?.[0] || null;
  }

  if (!batch) {
    return { deleted: false, notFound: true, reason: "Batch not found" };
  }
  if (requireHidden && Number(batch.is_hidden) !== 1) {
    return { deleted: false, notHidden: true, reason: "Only hidden batches can be permanently deleted" };
  }

  const bid = Number(batch.ID);
  const bStrId = String(bid);
  const batchCode = batch.batch_id ? String(batch.batch_id).trim() : "";
  const batchName = batch.batchname ? String(batch.batchname).trim() : "";

  // 1. Cascade delete all students belonging to this batch
  const directParts = ["batchid = ?"];
  const directParams = [bStrId];
  if (batchCode) {
    directParts.push("batchid = ?");
    directParams.push(batchCode);
  }
  if (batchName) {
    directParts.push("batchname = ?");
    directParams.push(batchName);
  }
  const matchedStudents = await collectMatchedStudents(
    conn,
    directParts.join(" OR "),
    directParams,
    "batch_id = ?",
    bid
  );

  let deletedStudents = 0;
  for (const stu of matchedStudents) {
    const stuRes = await permanentDeleteStudentCore(conn, stu, { requireHidden: false });
    if (stuRes.deleted) deletedStudents += 1;
  }

  // 2. Delete batch-level enrollments, attendance, announcements, lessons, materials
  await safeExec(conn, "DELETE FROM course_enrollments WHERE batch_id = ?", [bid]);
  await safeExec(conn, "DELETE FROM lms_attendance WHERE batch_id = ?", [bid]);
  await safeExec(conn, "DELETE FROM lms_announcements WHERE batch_id = ?", [bid]);
  await safeExec(conn, "DELETE FROM lms_lessons WHERE batch_id = ?", [bid]);
  await safeExec(conn, "DELETE FROM lms_materials WHERE batch_id = ?", [bid]);

  // 3. Delete batch assignments & their submissions
  const batchAssignments = await safeSelect(conn, "SELECT id FROM lms_assignments WHERE batch_id = ?", [bid]);
  if (batchAssignments.length > 0) {
    const assignIds = batchAssignments.map((a) => a.id);
    await safeExec(conn, "DELETE FROM lms_submissions WHERE assignment_id IN (?)", [assignIds]);
  }
  await safeExec(conn, "DELETE FROM lms_assignments WHERE batch_id = ?", [bid]);

  // 4. Delete batch quizzes & their questions/attempts
  const batchQuizzes = await safeSelect(conn, "SELECT id FROM lms_quizzes WHERE batch_id = ?", [bid]);
  if (batchQuizzes.length > 0) {
    const quizIds = batchQuizzes.map((q) => q.id);
    await safeExec(conn, "DELETE FROM lms_quiz_questions WHERE quiz_id IN (?)", [quizIds]);
    await safeExec(conn, "DELETE FROM lms_quiz_attempts WHERE quiz_id IN (?)", [quizIds]);
  }
  await safeExec(conn, "DELETE FROM lms_quizzes WHERE batch_id = ?", [bid]);

  // 5. Delete batch test papers & their questions/attempts/results
  const testWhereParts = ["batch_id = ?"];
  const testParams = [bid];
  if (batchName && batchName.toLowerCase() !== "all batches") {
    testWhereParts.push("batch_name = ?");
    testParams.push(batchName);
  }
  const batchTests = await safeSelect(
    conn,
    `SELECT id FROM lms_test_papers WHERE ${testWhereParts.join(" OR ")}`,
    testParams
  );
  if (batchTests.length > 0) {
    const testIds = batchTests.map((t) => t.id);
    await safeExec(conn, "DELETE FROM lms_test_questions WHERE test_id IN (?)", [testIds]);
    await safeExec(conn, "DELETE FROM lms_test_attempts WHERE test_id IN (?)", [testIds]);
    await safeExec(conn, "DELETE FROM lms_results WHERE test_id IN (?)", [testIds]);
    await safeExec(conn, "DELETE FROM lms_test_papers WHERE id IN (?)", [testIds]);
  }
  if (batchName && batchName.toLowerCase() !== "all batches") {
    await safeExec(conn, "DELETE FROM lms_results WHERE batch = ?", [batchName]);
  }

  // 6. Clean online_classes (strip batch token from comma-separated batchlist; delete row if empty)
  const batchTokensLower = new Set(
    [bStrId, batchCode, batchName].filter(Boolean).map((v) => v.toLowerCase())
  );
  const onlineClasses = await safeSelect(
    conn,
    "SELECT ID, batchlist FROM online_classes WHERE batchlist IS NOT NULL AND batchlist != ''"
  );
  for (const oc of onlineClasses) {
    const tokens = String(oc.batchlist)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const remaining = tokens.filter((t) => !batchTokensLower.has(t.toLowerCase()));
    if (remaining.length !== tokens.length) {
      if (remaining.length === 0) {
        await safeExec(conn, "DELETE FROM lms_attendance WHERE class_id = ?", [oc.ID]);
        await safeExec(conn, "DELETE FROM online_classes WHERE ID = ?", [oc.ID]);
      } else {
        await safeExec(conn, "UPDATE online_classes SET batchlist = ? WHERE ID = ?", [
          remaining.join(", "),
          oc.ID,
        ]);
      }
    }
  }

  // 7. Clean classesschedule & tutorarc_live_class
  const schedIdentifiers = [bStrId, batchCode, batchName].filter(Boolean);
  if (schedIdentifiers.length > 0) {
    await safeExec(conn, "DELETE FROM classesschedule WHERE batch IN (?)", [schedIdentifiers]);
    await safeExec(
      conn,
      "DELETE FROM tutorarc_live_class WHERE crm_class_id IN (?) OR batch_name IN (?)",
      [schedIdentifiers, schedIdentifiers]
    );
  }

  // 8. Delete the batch itself
  await conn.query("DELETE FROM batches WHERE ID = ?", [bid]);

  return { deleted: true, id: bid, deletedStudents };
};

export const permanentDeleteCourseCore = async (conn, courseId, { requireHidden = true } = {}) => {
  const cid = Number(courseId);
  if (!Number.isFinite(cid) || cid <= 0) {
    return { deleted: false, reason: "Invalid course ID" };
  }

  const [rows] = await conn.query(
    "SELECT ID, coursename, is_hidden FROM course_new WHERE ID = ? LIMIT 1",
    [cid]
  );
  const course = rows?.[0];
  if (!course) {
    return { deleted: false, notFound: true, reason: "Course not found" };
  }
  if (requireHidden && Number(course.is_hidden) !== 1) {
    return { deleted: false, notHidden: true, reason: "Only hidden courses can be permanently deleted" };
  }

  const courseName = course.coursename ? String(course.coursename).trim() : "";

  // 1. Cascade delete all batches belonging to this course (and their students/classes/LMS data)
  const [childBatches] = await conn.query(
    "SELECT ID, batchname, batch_id, course, package, is_hidden FROM batches WHERE course = ? OR ((course = 0 OR course IS NULL) AND ? != '' AND package = ?)",
    [cid, courseName, courseName]
  );
  let deletedBatches = 0;
  let deletedStudents = 0;
  for (const b of childBatches) {
    const bRes = await permanentDeleteBatchCore(conn, b, { requireHidden: false });
    if (bRes.deleted) {
      deletedBatches += 1;
      deletedStudents += bRes.deletedStudents || 0;
    }
  }

  // 2. Cascade delete any remaining students linked directly to this course
  const directWhere = ["course = ?"];
  const directParams = [String(cid)];
  if (courseName) {
    directWhere.push("course = ?");
    directParams.push(courseName);
  }
  const courseStudents = await collectMatchedStudents(
    conn,
    directWhere.join(" OR "),
    directParams,
    "course_id = ?",
    cid
  );
  for (const stu of courseStudents) {
    const sRes = await permanentDeleteStudentCore(conn, stu, { requireHidden: false });
    if (sRes.deleted) deletedStudents += 1;
  }

  // 3. Delete course LMS subjects and all LMS items linked to course_id or subject_id
  const subjectRows = await safeSelect(conn, "SELECT id FROM lms_subjects WHERE course_id = ?", [cid]);
  const subjectIds = subjectRows.map((r) => r.id);

  const assignRows = subjectIds.length > 0
    ? await safeSelect(conn, "SELECT id FROM lms_assignments WHERE course_id = ? OR subject_id IN (?)", [cid, subjectIds])
    : await safeSelect(conn, "SELECT id FROM lms_assignments WHERE course_id = ?", [cid]);
  if (assignRows.length > 0) {
    const assignIds = assignRows.map((a) => a.id);
    await safeExec(conn, "DELETE FROM lms_submissions WHERE assignment_id IN (?)", [assignIds]);
    await safeExec(conn, "DELETE FROM lms_assignments WHERE id IN (?)", [assignIds]);
  }

  const quizRows = subjectIds.length > 0
    ? await safeSelect(conn, "SELECT id FROM lms_quizzes WHERE course_id = ? OR subject_id IN (?)", [cid, subjectIds])
    : await safeSelect(conn, "SELECT id FROM lms_quizzes WHERE course_id = ?", [cid]);
  if (quizRows.length > 0) {
    const quizIds = quizRows.map((q) => q.id);
    await safeExec(conn, "DELETE FROM lms_quiz_questions WHERE quiz_id IN (?)", [quizIds]);
    await safeExec(conn, "DELETE FROM lms_quiz_attempts WHERE quiz_id IN (?)", [quizIds]);
    await safeExec(conn, "DELETE FROM lms_quizzes WHERE id IN (?)", [quizIds]);
  }

  if (subjectIds.length > 0) {
    const testRows = await safeSelect(conn, "SELECT id FROM lms_test_papers WHERE subject_id IN (?)", [subjectIds]);
    if (testRows.length > 0) {
      const testIds = testRows.map((t) => t.id);
      await safeExec(conn, "DELETE FROM lms_test_questions WHERE test_id IN (?)", [testIds]);
      await safeExec(conn, "DELETE FROM lms_test_attempts WHERE test_id IN (?)", [testIds]);
      await safeExec(conn, "DELETE FROM lms_results WHERE test_id IN (?)", [testIds]);
      await safeExec(conn, "DELETE FROM lms_test_papers WHERE id IN (?)", [testIds]);
    }
  }
  if (courseName) {
    await safeExec(conn, "DELETE FROM lms_results WHERE course = ?", [courseName]);
  }

  if (subjectIds.length > 0) {
    await safeExec(conn, "DELETE FROM lms_lessons WHERE course_id = ? OR subject_id IN (?)", [cid, subjectIds]);
    await safeExec(conn, "DELETE FROM lms_materials WHERE course_id = ? OR subject_id IN (?)", [cid, subjectIds]);
  } else {
    await safeExec(conn, "DELETE FROM lms_lessons WHERE course_id = ?", [cid]);
    await safeExec(conn, "DELETE FROM lms_materials WHERE course_id = ?", [cid]);
  }
  await safeExec(conn, "DELETE FROM lms_announcements WHERE course_id = ?", [cid]);
  await safeExec(conn, "DELETE FROM course_enrollments WHERE course_id = ?", [cid]);
  await safeExec(conn, "DELETE FROM lms_subjects WHERE course_id = ?", [cid]);

  // 4. Delete the course itself from course_new
  await conn.query("DELETE FROM course_new WHERE ID = ?", [cid]);

  return { deleted: true, id: cid, deletedBatches, deletedStudents };
};

const runSinglePermanentDelete = async (res, id, coreFn, entityLabel) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await coreFn(conn, id, { requireHidden: true });
    if (!result.deleted) {
      await conn.rollback();
      const status = result.notFound ? 404 : 400;
      return res.status(status).json({ success: false, message: result.reason });
    }
    await conn.commit();
    return res.json({
      success: true,
      message: `${entityLabel} and all related records permanently deleted.`,
      ...result,
    });
  } catch (err) {
    await conn.rollback();
    console.error(`permanentDelete${entityLabel} error:`, err);
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

const runBulkPermanentDelete = async (res, ids, coreFn, entityPluralLabel) => {
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ success: false, message: "No items selected" });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let count = 0;
    let skipped = 0;
    for (const id of ids) {
      const r = await coreFn(conn, id, { requireHidden: true });
      if (r.deleted) {
        count += 1;
      } else if (r.notFound) {
        skipped += 1;
      } else {
        await conn.rollback();
        return res.status(400).json({ success: false, message: r.reason });
      }
    }
    await conn.commit();
    return res.json({
      success: true,
      message: `${count} hidden ${entityPluralLabel} and all related records permanently deleted.`,
      count,
      skipped,
    });
  } catch (err) {
    await conn.rollback();
    console.error(`bulkPermanentDelete error:`, err);
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

export const permanentDeleteCourse = (req, res) =>
  runSinglePermanentDelete(res, req.params.id, permanentDeleteCourseCore, "Course");

export const bulkPermanentDeleteCourses = (req, res) =>
  runBulkPermanentDelete(res, req.body?.ids, permanentDeleteCourseCore, "course(s)");

export const permanentDeleteBatch = (req, res) =>
  runSinglePermanentDelete(res, req.params.id, permanentDeleteBatchCore, "Batch");

export const bulkPermanentDeleteBatches = (req, res) =>
  runBulkPermanentDelete(res, req.body?.ids, permanentDeleteBatchCore, "batch(es)");

export const permanentDeleteStudent = (req, res) =>
  runSinglePermanentDelete(res, req.params.id, permanentDeleteStudentCore, "Student");

export const bulkPermanentDeleteStudents = (req, res) =>
  runBulkPermanentDelete(res, req.body?.ids, permanentDeleteStudentCore, "student(s)");

// Hidden / Archived Tests: Restore & Permanent Delete
export const unhideTest = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE lms_course_tests
       SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL,
           status = CASE WHEN status = 'Archived' THEN 'Draft' ELSE status END
       WHERE id = ?`,
      [id]
    );
    return res.json({ success: true, message: "Test restored successfully." });
  } catch (err) {
    console.error("unhideTest error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkUnhideTests = async (req, res) => {
  try {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No tests selected" });
    }
    await pool.query(
      `UPDATE lms_course_tests
       SET is_hidden = 0, hidden_at = NULL, hidden_reason = NULL,
           status = CASE WHEN status = 'Archived' THEN 'Draft' ELSE status END
       WHERE id IN (?)`,
      [ids]
    );
    return res.json({ success: true, message: `${ids.length} test(s) restored successfully.` });
  } catch (err) {
    console.error("bulkUnhideTests error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

const permanentDeleteTestCore = async (conn, testId, { requireHidden = true } = {}) => {
  const [rows] = await conn.query("SELECT id, is_hidden, status FROM lms_course_tests WHERE id = ? LIMIT 1", [testId]);
  if (rows.length === 0) return { deleted: false, reason: "not_found" };
  if (requireHidden && Number(rows[0].is_hidden) !== 1 && rows[0].status !== "Archived") {
    return { deleted: false, reason: "not_hidden" };
  }

  for (const tbl of [
    "lms_test_sections",
    "lms_test_questions",
    "lms_question_comprehensions",
    "justexam",
    "lms_test_attempts",
    "lms_results",
  ]) {
    try {
      await conn.query(`DELETE FROM ${tbl} WHERE test_id = ?`, [testId]);
    } catch (_) { }
  }
  await conn.query("DELETE FROM lms_course_tests WHERE id = ?", [testId]);
  return { deleted: true };
};

export const permanentDeleteTest = (req, res) =>
  runSinglePermanentDelete(res, req.params.id, permanentDeleteTestCore, "Test");

export const bulkPermanentDeleteTests = (req, res) =>
  runBulkPermanentDelete(res, req.body?.ids, permanentDeleteTestCore, "test(s)");

export const permanentDeleteAdmissionCore = async (conn, admissionIdOrRow, { requireHidden = true } = {}) => {
  let adm = null;
  if (typeof admissionIdOrRow === "object" && admissionIdOrRow !== null && admissionIdOrRow.id) {
    adm = admissionIdOrRow;
  } else {
    const numId = Number(admissionIdOrRow);
    if (!Number.isFinite(numId) || numId <= 0) {
      return { deleted: false, reason: "Invalid admission ID" };
    }
    const [rows] = await conn.query("SELECT * FROM admissions WHERE id = ? LIMIT 1", [numId]);
    adm = rows?.[0] || null;
  }

  if (!adm) {
    return { deleted: false, notFound: true, reason: "Admission not found" };
  }
  if (requireHidden && Number(adm.is_hidden) !== 1) {
    return { deleted: false, notHidden: true, reason: "Only hidden admissions can be permanently deleted" };
  }

  const aid = Number(adm.id);
  // Safely decouple any student payments linked to this admission
  await safeExec(conn, "UPDATE student_payments SET admission_id = NULL WHERE admission_id = ?", [aid]);
  // Also delete from course_enrollments if linked
  if (adm.student_id && adm.course_id) {
    await safeExec(conn, "DELETE FROM course_enrollments WHERE student_id = ? AND course_id = ?", [adm.student_id, adm.course_id]);
  }
  // Delete from admissions table
  await conn.query("DELETE FROM admissions WHERE id = ?", [aid]);

  return { deleted: true, id: aid };
};

export const permanentDeleteAdmission = (req, res) =>
  runSinglePermanentDelete(res, req.params.id, permanentDeleteAdmissionCore, "Admission");

export const bulkPermanentDeleteAdmissions = (req, res) =>
  runBulkPermanentDelete(res, req.body?.ids, permanentDeleteAdmissionCore, "admission(s)");

// =========================================================================
// COURSE REPORT & STUDENT ATTENDANCE SYNC
// =========================================================================

// GET /api/settings/courses/:id/report - Comprehensive Course 360 Report
export const getCourseReport = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || String(id).trim() === "") {
      return res.status(400).json({ success: false, message: "Course ID is required" });
    }

    const cleanId = String(id).trim();

    // 1. Fetch course details
    const [cRows] = await pool.query(
      "SELECT * FROM course WHERE ID = ? OR coursename = ? LIMIT 1",
      [cleanId, cleanId]
    );

    if (!cRows || cRows.length === 0) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    const courseItem = cRows[0];
    const cName = courseItem.coursename || "";
    const cId = courseItem.ID;

    // 2. Fetch all batches for this course
    const [batches] = await pool.query(
      `SELECT * FROM batches 
       WHERE (is_hidden = 0 OR is_hidden IS NULL)
         AND (course = ? OR LOWER(TRIM(package)) = LOWER(TRIM(?)) OR LOWER(TRIM(batchname)) LIKE LOWER(CONCAT('%', ?, '%')))
       ORDER BY sortorder ASC, ID DESC`,
      [cId, cName, cName]
    );

    const batchIds = batches.map((b) => b.ID);
    const batchNames = batches.map((b) => b.batchname);

    // 3. Fetch all enrolled students for this course & batches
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
         s.ID as id,
         s.student_id as rollno,
         s.name,
         s.email,
         s.contact,
         s.batchid,
         s.batchname,
         s.course,
         s.admission_date,
         s.total_fee,
         s.discount,
         s.net_fee,
         s.paid_amount,
         s.status
       FROM students s
       LEFT JOIN course_enrollments ce ON s.ID = ce.student_id
       WHERE ${stuWhere.join(" AND ")}
       ORDER BY s.name ASC`,
      stuParams
    );

    // 3b. Also fetch admissions + verified student_payments for this course so paid & outstanding fees are exact
    let admissionsRows = [];
    let payments = [];
    try {
      const [admTable] = await pool.query("SHOW TABLES LIKE 'admissions'");
      if (admTable.length > 0) {
        const admOrs = ["a.course_id = ?", "LOWER(TRIM(a.course)) = LOWER(TRIM(?))"];
        const admParams = [cId, cName];
        if (batchIds.length > 0) {
          admOrs.push("a.batch_id IN (?)");
          admParams.push(batchIds);
        }
        if (batchNames.length > 0) {
          admOrs.push("a.batch_name IN (?)");
          admParams.push(batchNames);
        }

        const [admRows] = await pool.query(
          `SELECT a.id AS admission_id,
                  a.student_id,
                  a.student_code,
                  a.student_name,
                  a.email,
                  a.contact,
                  a.batch_id AS batchid,
                  a.batch_name AS batchname,
                  a.course,
                  a.admission_date,
                  a.total_fee,
                  a.additional_charges,
                  a.discount,
                  a.net_fee,
                  COALESCE(p.actual_paid, CAST(COALESCE(a.paid_amount, 0) AS DECIMAL(10,2))) AS paid_amount,
                  a.status
           FROM admissions a
           LEFT JOIN (
             SELECT admission_id, SUM(amount) AS actual_paid
             FROM student_payments
             WHERE (status = 'Success' OR status = '1' OR status = 'Verified')
               AND (is_hidden = 0 OR is_hidden IS NULL)
             GROUP BY admission_id
           ) p ON a.id = p.admission_id
           WHERE (a.is_hidden = 0 OR a.is_hidden IS NULL)
             AND (${admOrs.join(" OR ")})`,
          admParams
        );
        admissionsRows = admRows || [];

        const admIds = admissionsRows.map((a) => a.admission_id).filter(Boolean);
        if (admIds.length > 0) {
          const [payRows] = await pool.query(
            `SELECT sp.id,
                    sp.amount AS payment_amount,
                    sp.payment_mode,
                    sp.payment_date,
                    sp.transaction_id,
                    sp.status,
                    COALESCE(a.student_name, 'Student') AS student_name,
                    COALESCE(a.email, '') AS student_email
             FROM student_payments sp
             LEFT JOIN admissions a ON sp.admission_id = a.id
             WHERE sp.admission_id IN (?)
               AND (sp.is_hidden = 0 OR sp.is_hidden IS NULL)
             ORDER BY sp.payment_date DESC, sp.id DESC`,
            [admIds]
          );
          payments = payRows || [];
        }
      }
    } catch (admErr) {
      console.warn("getCourseReport admissions lookup warning:", admErr.message);
    }

    // Deduplicate students and merge admission fee totals
    const admByStudentKey = new Map();
    admissionsRows.forEach((a) => {
      const k1 = a.student_id ? `id_${a.student_id}` : null;
      const k2 = a.student_code ? `roll_${String(a.student_code).trim().toLowerCase()}` : null;
      const gross = (parseFloat(a.total_fee) || 0) + (parseFloat(a.additional_charges) || 0);
      const disc = parseFloat(a.discount) || 0;
      const net = Math.max(0, gross - disc);
      const paid = parseFloat(a.paid_amount) || 0;
      const mergeInto = (k) => {
        if (!k) return;
        const prev = admByStudentKey.get(k) || { total_fee: 0, discount: 0, net_fee: 0, paid_amount: 0, row: a };
        admByStudentKey.set(k, {
          total_fee: prev.total_fee + gross,
          discount: prev.discount + disc,
          net_fee: prev.net_fee + net,
          paid_amount: prev.paid_amount + paid,
          row: prev.row,
        });
      };
      mergeInto(k1);
      mergeInto(k2);
    });

    const uniqueStudentsMap = new Map();
    (students || []).forEach((st) => {
      const rollKey = st.rollno ? `roll_${String(st.rollno).trim().toLowerCase()}` : null;
      const idKey = `id_${st.id}`;
      const key = rollKey || idKey;
      if (!uniqueStudentsMap.has(key)) {
        const admFee = (rollKey && admByStudentKey.get(rollKey)) || admByStudentKey.get(idKey);
        const courseDefaultFee = parseFloat(courseItem.fees) || 0;
        const gross = admFee
          ? admFee.total_fee
          : (parseFloat(st.total_fee) || courseDefaultFee);
        const disc = admFee ? admFee.discount : (parseFloat(st.discount) || 0);
        const net = admFee ? admFee.net_fee : Math.max(0, gross - disc);
        const paid = admFee ? admFee.paid_amount : (parseFloat(st.paid_amount) || 0);
        const outstanding = Math.max(0, net - paid);
        uniqueStudentsMap.set(key, {
          ...st,
          total_fee: gross,
          discount: disc,
          net_fee: net,
          paid_amount: paid,
          outstanding,
        });
      }
    });

    // Include students who only exist in admissions for this course
    admissionsRows.forEach((a) => {
      const rollKey = a.student_code ? `roll_${String(a.student_code).trim().toLowerCase()}` : null;
      const idKey = a.student_id ? `id_${a.student_id}` : `adm_${a.admission_id}`;
      const key = rollKey || idKey;
      if (!uniqueStudentsMap.has(key)) {
        const admFee = (rollKey && admByStudentKey.get(rollKey)) || admByStudentKey.get(idKey);
        const net = admFee ? admFee.net_fee : Math.max(0, (parseFloat(a.total_fee) || 0) - (parseFloat(a.discount) || 0));
        const paid = admFee ? admFee.paid_amount : (parseFloat(a.paid_amount) || 0);
        uniqueStudentsMap.set(key, {
          id: a.student_id || a.admission_id,
          rollno: a.student_code || `#${a.admission_id}`,
          name: a.student_name || "Student",
          email: a.email || "",
          contact: a.contact || "",
          batchid: a.batchid,
          batchname: a.batchname || "",
          course: a.course || cName,
          admission_date: a.admission_date,
          total_fee: admFee ? admFee.total_fee : (parseFloat(a.total_fee) || 0),
          discount: admFee ? admFee.discount : (parseFloat(a.discount) || 0),
          net_fee: net,
          paid_amount: paid,
          outstanding: Math.max(0, net - paid),
          status: a.status ?? 1,
        });
      }
    });

    const uniqueStudents = Array.from(uniqueStudentsMap.values());

    // Compute batch counts and fee aggregates
    let totalExpected = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    const batchesWithCounts = batches.map((b) => {
      const enrolled = uniqueStudents.filter(
        (st) => String(st.batchid) === String(b.ID) || (st.batchname && st.batchname.toLowerCase() === (b.batchname || "").toLowerCase())
      );
      return {
        ...b,
        student_count: enrolled.length,
        enrolled_count: enrolled.length,
      };
    });

    uniqueStudents.forEach((st) => {
      const net = parseFloat(st.net_fee) || 0;
      const paid = parseFloat(st.paid_amount) || 0;
      const out = parseFloat(st.outstanding) || 0;
      totalExpected += net;
      totalReceived += paid;
      totalOutstanding += out;
      if (out <= 0) {
        paidCount += 1;
      } else if (paid > 0) {
        partialCount += 1;
      } else {
        unpaidCount += 1;
      }
    });

    const activeBatchesCount = batches.filter((b) => Number(b.status) === 1).length;
    const activeStudents = uniqueStudents.filter((st) => Number(st.status) === 1).length;
    const collectionRate = totalExpected > 0 ? Math.round((totalReceived / totalExpected) * 100) : 100;

    const modules = [
      { code: "MOD-01", title: "Freehand Sketching & Perspective Drawing", duration: "30 Hours", topics_count: 8, status: "Active" },
      { code: "MOD-02", title: "Design Aptitude Test (DAT) & Creative Thinking", duration: "45 Hours", topics_count: 12, status: "Active" },
      { code: "MOD-03", title: "General Ability Test (GAT) & Reasoning", duration: "40 Hours", topics_count: 10, status: "Active" },
      { code: "MOD-04", title: "Material Handling & 3D Prototyping", duration: "25 Hours", topics_count: 6, status: "Upcoming" },
      { code: "MOD-05", title: "Portfolio Development & Studio Test", duration: "35 Hours", topics_count: 8, status: "Upcoming" },
    ];

    return res.json({
      success: true,
      course: courseItem,
      stats: {
        totalBatches: batches.length,
        activeBatchesCount,
        totalStudents: uniqueStudents.length,
        activeStudents,
        paidCount,
        partialCount,
        unpaidCount,
        outstandingCount: partialCount + unpaidCount,
        totalExpected,
        totalReceived,
        totalOutstanding,
        collectionRate,
        avgAttendanceRate: 85,
      },
      batches: batchesWithCounts,
      students: uniqueStudents,
      payments,
      modules,
    });
  } catch (err) {
    console.error("getCourseReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students/:id/attendance - Record/Update attendance for a student's class
export const updateStudentAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { class_id, class_date, status = "Present", remarks = "", batch_id } = req.body;

    const [stu] = await pool.query("SELECT ID, name, batchid FROM students WHERE ID = ? OR student_id = ? LIMIT 1", [id, id]);
    if (stu.length === 0) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }

    const student = stu[0];
    const finalBatchId = batch_id || student.batchid || 1;
    const cDate = class_date || new Date().toISOString().split("T")[0];
    const sLower = String(status || "").toLowerCase();
    const normStatus = sLower === "absent" ? "Absent" : sLower === "late" ? "Late" : sLower === "excused" ? "Excused" : sLower === "pending" ? "Pending" : "Present";

    const [existing] = await pool.query(
      "SELECT id FROM lms_attendance WHERE (class_id = ? OR class_id = ?) AND student_id = ? LIMIT 1",
      [class_id || 0, class_id || 0, student.ID]
    );

    if (existing.length > 0) {
      await pool.query(
        "UPDATE lms_attendance SET status = ?, remarks = ?, class_date = ?, batch_id = COALESCE(?, batch_id), marked_by = 'Admin' WHERE id = ?",
        [normStatus, remarks || `Marked ${normStatus} by Admin`, cDate, finalBatchId, existing[0].id]
      );
    } else {
      await pool.query(
        `INSERT INTO lms_attendance (batch_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Admin')
         ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), class_id = VALUES(class_id), marked_by = VALUES(marked_by)`,
        [finalBatchId, class_id || null, cDate, student.ID, student.name, normStatus, remarks || `Marked ${normStatus} by Admin`]
      );
    }

    return res.json({ success: true, message: `Student attendance updated to ${normStatus}` });
  } catch (err) {
    console.error("updateStudentAttendance error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};





