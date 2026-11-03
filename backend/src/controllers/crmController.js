import pool from "../config/db.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Readable } from "stream";

const __crm_filename = fileURLToPath(import.meta.url);
const __crm_dirname = path.dirname(__crm_filename);
import crypto from "crypto";
import {
  getUserContext,
  getLeadUserScope,
  getEnquiryUserScope,
  getStudentUserScope,
  getPerformanceUserScope,
} from "../utils/userContext.js";

// GET /api/students
export const getStudents = async (req, res) => {
  try {
    const {
      search,
      course,
      batchid,
      batchname,
      branchid,
      status,
      startdate,
      enddate,
      page = 1,
      limit = 100,
    } = req.query;
    const userCtx = await getUserContext(req);

    let whereClauses = ["1=1"];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause);
      params.push(...studentScope.params);
    }

    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("s.status = ?");
      params.push(Number(status));
    }
    if (branchid && branchid !== "all" && branchid !== "") {
      whereClauses.push("(s.branchid = ? OR br.ID = ?)");
      params.push(branchid, branchid);
    }
    if (batchid && batchid !== "all" && batchid !== "") {
      whereClauses.push("(s.batchid = ? OR b.ID = ?)");
      params.push(batchid, batchid);
    }
    if (batchname && batchname !== "all" && batchname !== "") {
      whereClauses.push("(s.batchname = ? OR b.batchname = ?)");
      params.push(batchname, batchname);
    }
    if (course && course.trim() !== "" && course !== "all") {
      whereClauses.push("(s.course = ? OR b.package = ? OR c.coursename = ?)");
      params.push(course, course, course);
    }
    if (startdate && startdate.trim() !== "") {
      whereClauses.push(
        "(s.date >= ? OR s.register_date >= ? OR s.admission_date >= ? OR s.createdon >= ?)",
      );
      params.push(startdate, startdate, startdate, startdate);
    }
    if (enddate && enddate.trim() !== "") {
      whereClauses.push(
        "(s.date <= ? OR s.register_date <= ? OR s.admission_date <= ? OR s.createdon <= ?)",
      );
      params.push(enddate, enddate, enddate, enddate);
    }
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(
        "(s.name LIKE ? OR s.contact LIKE ? OR s.email LIKE ? OR s.student_id LIKE ? OR s.batchname LIKE ? OR s.course LIKE ? OR s.city LIKE ? OR br.branchname LIKE ? OR b.batchname LIKE ?)",
      );
      params.push(s, s, s, s, s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    const [countRows] = await pool.query(
      `SELECT COUNT(DISTINCT s.ID) as total 
       FROM students s 
       LEFT JOIN batches b ON (s.batchid = b.ID OR s.batchname = b.batchname)
       LEFT JOIN course c ON (b.course = c.ID OR b.package = c.coursename OR s.course = c.coursename)
       LEFT JOIN branches br ON s.branchid = br.ID
       ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(500, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const [rawStudents] = await pool.query(
      `SELECT s.ID, s.status, s.adminid, s.name, s.email, s.contact, s.batchid, s.branchid, s.acontact, s.gender,
              s.address, s.state, s.city, s.sessionid, s.createdon, s.father_name, s.mother_name, s.dob, s.category,
              COALESCE(NULLIF(TRIM(s.course), ''), MAX(c.coursename), NULLIF(TRIM(MAX(b.package)), ''), 'General Design') AS course,
              s.total_fee, s.discount, s.net_fee, s.paid_amount, s.payment_mode, s.transaction_id,
              s.admission_date, s.remarks, s.admission_type, s.pincode, s.school_college, s.counselor_id,
              s.student_id, s.register_date,
              COALESCE(NULLIF(TRIM(s.batchname), ''), MAX(b.batchname), 'Unassigned Batch') AS batchname,
              s.feetype, s.paymentstatus, s.date, s.amount, s.discount_reason,
              MAX(br.branchname) AS branchname,
              MAX(b.batch_type) AS batch_type,
              MAX(b.year) AS batch_year,
              MAX(b.center_name) AS batch_center
       FROM students s
       LEFT JOIN batches b ON (s.batchid = b.ID OR s.batchname = b.batchname)
       LEFT JOIN course c ON (b.course = c.ID OR b.package = c.coursename OR s.course = c.coursename)
       LEFT JOIN branches br ON s.branchid = br.ID
       ${whereSql}
       GROUP BY s.ID
       ORDER BY s.ID DESC
       LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset],
    );

    const students = rawStudents.map((st) => {
      const net = parseFloat(st.net_fee) || parseFloat(st.total_fee) || 0;
      const paid = parseFloat(st.paid_amount) || 0;
      const outstanding = Math.max(0, net - paid);
      let computedStatus = st.paymentstatus;
      if (!computedStatus || computedStatus === "0" || computedStatus === "Pending") {
        if (outstanding === 0 && paid > 0) computedStatus = "Paid";
        else if (paid > 0 && outstanding > 0) computedStatus = "Partial";
        else computedStatus = "Unpaid";
      }
      return {
        ...st,
        net_fee: String(net),
        paid_amount: String(paid),
        outstanding,
        computed_payment_status: computedStatus,
      };
    });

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

// POST /api/students
export const createStudent = async (req, res) => {
  try {
    const {
      student_id,
      name,
      email,
      contact,
      father_name,
      mother_name,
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
      amount,
      additional_charges,
      paid_amount,
      net_fee,
      discount,
      discount_reason,
      payment_mode,
      transaction_id,
      admission_date,
      register_date,
      date,
      status = 1,
    } = req.body;

    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const randPart = String(Math.floor(100000 + Math.random() * 900000));

    // REUSE existing student_id if student already exists in database
    let generatedId = null;

    // 1. Check if an existing student exists with this contact number and has a student_id
    if (contact && String(contact).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE contact = ? AND student_id IS NOT NULL AND TRIM(student_id) != '' ORDER BY ID ASC LIMIT 1",
        [String(contact).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 2. Check if student_id passed from frontend belongs to an existing student in database
    if (!generatedId && student_id && String(student_id).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE student_id = ? AND student_id IS NOT NULL AND TRIM(student_id) != '' LIMIT 1",
        [String(student_id).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 3. Check if an existing student exists with this name and has a student_id
    if (!generatedId && name && String(name).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND student_id IS NOT NULL AND TRIM(student_id) != '' ORDER BY ID ASC LIMIT 1",
        [String(name).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 4. Check if an existing student exists with this email and has a student_id
    if (!generatedId && email && String(email).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM(?)) AND student_id IS NOT NULL AND TRIM(student_id) != '' ORDER BY ID ASC LIMIT 1",
        [String(email).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 5. If it's a completely new student and a valid student_id was provided, use it
    if (!generatedId && student_id && String(student_id).trim() !== "") {
      generatedId = String(student_id).trim();
    }

    // 6. Otherwise generate a new ID only for new students
    if (!generatedId) {
      generatedId = `${yy}${mm}${dd}${randPart}`;
    }

    // 7. Harmonize: If this contact exists, make sure all rows for this student share the canonical student_id
    if (contact && String(contact).trim() !== "") {
      await pool.query(
        "UPDATE students SET student_id = ? WHERE contact = ? AND (student_id IS NULL OR student_id = '' OR student_id != ?)",
        [generatedId, String(contact).trim(), generatedId],
      );
    }

    let finalCourse = (course || "").trim();
    let finalBatchName = (batchname || "").trim();
    let finalBatchId = (batchid ? String(batchid).trim() : "");

    if (finalBatchId && !finalBatchName) {
      const [bRows] = await pool.query(
        "SELECT b.ID, b.batchname, b.fees, b.package, c.coursename FROM batches b LEFT JOIN course c ON b.course = c.ID WHERE b.ID = ? LIMIT 1",
        [finalBatchId],
      );
      if (bRows.length > 0) {
        finalBatchName = bRows[0].batchname;
        if (!finalCourse) {
          finalCourse = bRows[0].coursename || bRows[0].package || "";
        }
      }
    } else if (finalBatchName && !finalBatchId) {
      const [bRows] = await pool.query(
        "SELECT b.ID, b.batchname, b.fees, b.package, c.coursename FROM batches b LEFT JOIN course c ON b.course = c.ID WHERE b.batchname = ? LIMIT 1",
        [finalBatchName],
      );
      if (bRows.length > 0) {
        finalBatchId = String(bRows[0].ID);
        if (!finalCourse) {
          finalCourse = bRows[0].coursename || bRows[0].package || "";
        }
      }
    } else if (finalBatchId && finalBatchName && !finalCourse) {
      const [bRows] = await pool.query(
        "SELECT b.package, c.coursename FROM batches b LEFT JOIN course c ON b.course = c.ID WHERE b.ID = ? LIMIT 1",
        [finalBatchId],
      );
      if (bRows.length > 0) {
        finalCourse = bRows[0].coursename || bRows[0].package || "";
      }
    }

    const finalTotal = parseFloat(total_fee || amount) || 0;
    const finalAdditional = parseFloat(additional_charges) || 0;
    const finalDiscount = parseFloat(discount) || 0;
    const finalNet = net_fee ? parseFloat(net_fee) : Math.max(0, finalTotal + finalAdditional - finalDiscount);
    const finalPaid = parseFloat(paid_amount) || 0;
    let finalPaymentStatus = "Unpaid";
    if (finalPaid >= finalNet && finalNet > 0) {
      finalPaymentStatus = "Paid";
    } else if (finalPaid > 0) {
      finalPaymentStatus = "Partial";
    }

    const sessionid = crypto.randomBytes(10).toString("hex");
    const createdon = `${dd}/${mm}/${now.getFullYear()}, ${now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

    const [insertResult] = await pool.query(
      `INSERT INTO students (
        student_id, name, email, contact, father_name, mother_name, dob, course,
        batchname, batchid, branchid, city, state, pincode, school_college,
        counselor_id, category, remarks, total_fee, paid_amount, net_fee,
        discount, discount_reason, payment_mode, transaction_id, admission_date,
        register_date, date, status, sessionid, createdon, adminid, paymentstatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generatedId,
        name || "",
        email || "",
        contact || "",
        father_name || "",
        mother_name || "",
        dob || "",
        finalCourse,
        finalBatchName,
        finalBatchId,
        branchid || "",
        city || "",
        state || "",
        pincode || "",
        school_college || "",
        counselor_id || "1",
        category || "Website",
        remarks || "",
        String(finalTotal),
        String(finalPaid),
        String(finalNet),
        discount || "0",
        discount_reason || "",
        payment_mode || "Cash",
        transaction_id || "",
        admission_date || new Date().toISOString().slice(0, 10),
        register_date || new Date().toISOString().slice(0, 10),
        date || new Date().toISOString().slice(0, 10),
        status !== undefined ? Number(status) : 1,
        sessionid,
        createdon,
        1,
        finalPaymentStatus,
      ],
    );

    return res.json({
      success: true,
      message: "Student created successfully",
      studentId: insertResult.insertId,
      student_id: generatedId,
    });
  } catch (err) {
    console.error("createStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/students/:id
export const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      student_id,
      name,
      email,
      contact,
      father_name,
      mother_name,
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
      paymentstatus,
      transaction_id,
      admission_date,
      register_date,
      date,
      status,
    } = req.body;

    let finalCourse = course !== undefined ? (course ? String(course).trim() : null) : null;
    let finalBatchName = batchname !== undefined ? (batchname ? String(batchname).trim() : null) : null;
    let finalBatchId = batchid !== undefined ? (batchid ? String(batchid).trim() : null) : null;

    if (finalBatchId && !finalBatchName) {
      const [bRows] = await pool.query(
        "SELECT b.ID, b.batchname, b.fees, b.package, c.coursename FROM batches b LEFT JOIN course c ON b.course = c.ID WHERE b.ID = ? LIMIT 1",
        [finalBatchId],
      );
      if (bRows.length > 0) {
        finalBatchName = bRows[0].batchname;
        if (!finalCourse) {
          finalCourse = bRows[0].coursename || bRows[0].package || null;
        }
      }
    } else if (finalBatchName && !finalBatchId) {
      const [bRows] = await pool.query(
        "SELECT b.ID, b.batchname, b.fees, b.package, c.coursename FROM batches b LEFT JOIN course c ON b.course = c.ID WHERE b.batchname = ? LIMIT 1",
        [finalBatchName],
      );
      if (bRows.length > 0) {
        finalBatchId = String(bRows[0].ID);
        if (!finalCourse) {
          finalCourse = bRows[0].coursename || bRows[0].package || null;
        }
      }
    }

    let resolvedPaymentStatus = paymentstatus !== undefined ? paymentstatus : null;
    if (resolvedPaymentStatus === null && (paid_amount !== undefined || total_fee !== undefined || net_fee !== undefined)) {
      const [curr] = await pool.query("SELECT total_fee, net_fee, paid_amount FROM students WHERE ID = ?", [id]);
      if (curr.length > 0) {
        const curNet = parseFloat(net_fee !== undefined ? net_fee : (curr[0].net_fee || curr[0].total_fee || 0));
        const curPaid = parseFloat(paid_amount !== undefined ? paid_amount : (curr[0].paid_amount || 0));
        if (curPaid >= curNet && curNet > 0) resolvedPaymentStatus = "Paid";
        else if (curPaid > 0) resolvedPaymentStatus = "Partial";
        else resolvedPaymentStatus = "Unpaid";
      }
    }

    await pool.query(
      `UPDATE students SET
        student_id = COALESCE(?, student_id),
        name = COALESCE(?, name),
        email = COALESCE(?, email),
        contact = COALESCE(?, contact),
        father_name = COALESCE(?, father_name),
        mother_name = COALESCE(?, mother_name),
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
        paymentstatus = COALESCE(?, paymentstatus),
        transaction_id = COALESCE(?, transaction_id),
        admission_date = COALESCE(?, admission_date),
        register_date = COALESCE(?, register_date),
        date = COALESCE(?, date),
        status = COALESCE(?, status)
      WHERE ID = ?`,
      [
        student_id !== undefined ? student_id : null,
        name !== undefined ? name : null,
        email !== undefined ? email : null,
        contact !== undefined ? contact : null,
        father_name !== undefined ? father_name : null,
        mother_name !== undefined ? mother_name : null,
        dob !== undefined ? dob : null,
        finalCourse !== null ? finalCourse : (course !== undefined ? course : null),
        finalBatchName !== null ? finalBatchName : (batchname !== undefined ? batchname : null),
        finalBatchId !== null ? finalBatchId : (batchid !== undefined ? batchid : null),
        branchid !== undefined ? branchid : null,
        city !== undefined ? city : null,
        state !== undefined ? state : null,
        pincode !== undefined ? pincode : null,
        school_college !== undefined ? school_college : null,
        counselor_id !== undefined ? counselor_id : null,
        category !== undefined ? category : null,
        remarks !== undefined ? remarks : null,
        total_fee !== undefined ? total_fee : null,
        paid_amount !== undefined ? paid_amount : null,
        net_fee !== undefined ? net_fee : null,
        discount !== undefined ? discount : null,
        discount_reason !== undefined ? discount_reason : null,
        payment_mode !== undefined ? payment_mode : null,
        resolvedPaymentStatus !== null ? resolvedPaymentStatus : null,
        transaction_id !== undefined ? transaction_id : null,
        admission_date !== undefined ? admission_date : null,
        register_date !== undefined ? register_date : null,
        date !== undefined ? date : null,
        status !== undefined ? Number(status) : null,
        id,
      ],
    );

    return res.json({ success: true, message: "Student updated successfully" });
  } catch (err) {
    console.error("updateStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/students/:id
export const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM students WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Student deleted successfully" });
  } catch (err) {
    console.error("deleteStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/students/bulk
export const bulkStudentsAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No students selected" });
    }

    if (action === "Delete") {
      await pool.query("DELETE FROM students WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `${ids.length} student(s) deleted successfully`,
      });
    } else if (action === "ON") {
      await pool.query("UPDATE students SET status = 1 WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `${ids.length} student(s) marked as Active`,
      });
    } else if (action === "OFF") {
      await pool.query("UPDATE students SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `${ids.length} student(s) marked as Inactive`,
      });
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
      student_id,
      newstudentid,
      page = 1,
      limit = 50,
    } = req.query;
    const userCtx = await getUserContext(req);

    let whereClauses = [];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause);
      params.push(...studentScope.params);
    }

    const targetStudentId = student_id || newstudentid;
    if (targetStudentId && String(targetStudentId).trim() !== "") {
      whereClauses.push("(student_id = ? OR contact = ?)");
      params.push(
        String(targetStudentId).trim(),
        String(targetStudentId).trim(),
      );
    }

    if (course) {
      whereClauses.push("course = ?");
      params.push(course);
    }
    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(
        "(name LIKE ? OR contact LIKE ? OR student_id LIKE ? OR email LIKE ? OR city LIKE ?)",
      );
      params.push(s, s, s, s, s);
    }

    const whereSql =
      whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";

    const [countRows] = await pool.query(
      `SELECT COUNT(*) as total FROM students ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(100, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const [admissions] = await pool.query(
      `SELECT ID, student_id, name, contact, email, father_name, branchid, course, batchname, admission_date, date, admission_type, total_fee, paid_amount, net_fee, discount, payment_mode, counselor_id, city, state, sessionid, status, createdon FROM students ${whereSql} ORDER BY ID DESC LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset],
    );

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: pageLimit,
      totalPages: Math.ceil(total / pageLimit),
      admissions,
    });
  } catch (err) {
    console.error("getAdmissions error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/enquiries
export const getEnquiries = async (req, res) => {
  try {
    const {
      search,
      status,
      course,
      priority,
      page = 1,
      limit = 50,
    } = req.query;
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
      whereClauses.push(
        "(name LIKE ? OR contact LIKE ? OR email LIKE ? OR enquiry_no LIKE ? OR city LIKE ? OR course LIKE ? OR center_name LIKE ? OR source LIKE ?)",
      );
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
       FROM enquiries WHERE (status = 1 OR status IS NULL OR status = '')`,
    );

    const [filteredCountRows] = await pool.query(
      `SELECT COUNT(*) as total FROM enquiries ${whereSql}`,
      params,
    );
    const total = Number(filteredCountRows[0]?.total || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(200, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const [enquiries] = await pool.query(
      `SELECT ID, enquiry_no, name, father_name, contact, email, course, city, center_name, source, enquiry_status, priority, enquiry_date, followup_date, remarks, status, sessionid, createdon FROM enquiries ${whereSql} ORDER BY ID DESC LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset],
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
    const {
      search,
      course,
      branchid,
      payment_mode,
      page = 1,
      limit = 50,
    } = req.query;
    const userCtx = await getUserContext(req);

    const cleanPaidCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(paid_amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanTotalCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(total_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanNetCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(net_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanAmountCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanDiscountCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(discount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";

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

    let whereClauses = [
      "(status = '1' OR status IS NULL OR status = '')",
      `${effPaidExpr} > 0`,
    ];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause);
      params.push(...studentScope.params);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(
        "(student_id LIKE ? OR name LIKE ? OR contact LIKE ? OR email LIKE ? OR transaction_id LIKE ? OR course LIKE ? OR batchname LIKE ?)",
      );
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
      whereClauses.push(
        "(branchid = ? OR branchid = (SELECT branchname FROM branches WHERE ID = ? LIMIT 1) OR branchid = (SELECT ID FROM branches WHERE branchname = ? LIMIT 1))",
      );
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
      params,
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
      [...params, pageLimit, offset],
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
    const {
      search,
      course,
      branchid,
      payment_mode,
      page = 1,
      limit = 50,
    } = req.query;
    const userCtx = await getUserContext(req);

    const cleanPaidCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(paid_amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanTotalCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(total_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanNetCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(net_fee, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanAmountCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(amount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";
    const cleanDiscountCol =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(discount, '0'), ',', ''), '₹', ''), 'Rs.', ''), 'Rs', ''), '/-', ''), ' ', '')";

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

    let whereClauses = [
      "(status = '1' OR status IS NULL OR status = '')",
      `${dueSqlExpr} > 0`,
    ];
    let params = [];

    // Apply user scoping for non-admin users
    const studentScope = getStudentUserScope(userCtx);
    if (studentScope.clause) {
      whereClauses.push(studentScope.clause);
      params.push(...studentScope.params);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(
        "(student_id LIKE ? OR name LIKE ? OR contact LIKE ? OR email LIKE ? OR course LIKE ? OR batchname LIKE ?)",
      );
      params.push(s, s, s, s, s, s);
    }
    if (course && course !== "all" && course.trim() !== "") {
      whereClauses.push("course = ?");
      params.push(course.trim());
    }
    if (branchid && branchid !== "all" && branchid !== "") {
      whereClauses.push(
        "(branchid = ? OR branchid = (SELECT branchname FROM branches WHERE ID = ? LIMIT 1) OR branchid = (SELECT ID FROM branches WHERE branchname = ? LIMIT 1))",
      );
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
      params,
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
      [...params, pageLimit, offset],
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
       FROM online_classes`,
    );

    let whereClauses = [];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      const sVal =
        status === "Active" ? 1 : status === "Inactive" ? 0 : Number(status);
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
      whereClauses.push(
        "(classname LIKE ? OR faculty LIKE ? OR batchlist LIKE ?)",
      );
      params.push(s, s, s);
    }

    const whereSql =
      whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";

    const [classes] = await pool.query(
      `SELECT ID, status, classname, batchlist, startdate, starttime, endtime, classlink, youtube_url, classstatus, faculty, zoom_meetingid, zoom_password, sortorder, createdon, sessionid 
       FROM online_classes ${whereSql} 
       ORDER BY CAST(sortorder AS DECIMAL(10,2)) ASC, ID ASC`,
      params,
    );

    return res.json({
      success: true,
      stats: {
        active: Number(counts[0]?.activeCount || 0),
        inactive: Number(counts[0]?.inactiveCount || 0),
        total: Number(counts[0]?.totalCount || 0),
      },
      classes: (classes || []).map((c) => ({ ...c, allow_polls: 0, allow_quiz: 0 })),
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
      return res
        .status(400)
        .json({ success: false, message: "Class name is required" });
    }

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
        batchlist || "",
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
      ],
    );

    return res.json({
      success: true,
      message: "Online class created successfully",
      id: result.insertId,
    });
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
      updates.push("batchlist = ?");
      params.push(batchlist);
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
      return res
        .status(400)
        .json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    await pool.query(
      `UPDATE online_classes SET ${updates.join(", ")} WHERE ID = ?`,
      params,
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
    await pool.query("DELETE FROM online_classes WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Class deleted successfully" });
  } catch (err) {
    console.error("deleteOnlineClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =============================================================================
// LIVE CLASSES & DIGITAL CLASSROOM CONTROLLERS (tutorarc_live_class, tutorarc_students, classesschedule)
// =============================================================================
const TUTORARC_API_KEY = process.env.TUTORARC_API_KEY || "sk_12304985332f2bdae2b44362fc4a028c3c83dfafc8ea0626";
const TUTORARC_API_BASE = "https://api.whiteboardzone.com/api/v1";

// Dynamic synchronization helper for WhiteboardZone / TutorArc live classes
export const syncTutorarcClasses = async () => {
  try {
    const tutorRes = await fetch(`${TUTORARC_API_BASE}/class?limit=100`, {
      headers: {
        "x-api-key": TUTORARC_API_KEY,
        "Content-Type": "application/json",
      },
    });

    if (!tutorRes.ok) {
      console.warn(`TutorArc API responded with status ${tutorRes.status}`);
      return false;
    }

    const apiData = await tutorRes.json();
    const items = apiData?.data || [];

    for (const item of items) {
      if (!item.sessionId) continue;
      const startTime = item.startTime
        ? new Date(item.startTime).toISOString().slice(0, 19).replace("T", " ")
        : new Date().toISOString().slice(0, 19).replace("T", " ");
      const endedAt = item.endedAt
        ? new Date(item.endedAt).toISOString().slice(0, 19).replace("T", " ")
        : null;
      const duration = Number(item.duration) || 60;

      let status = "scheduled";
      if (item.status === "started" || item.status === "in_progress" || item.status === "live") {
        status = "in_progress";
      } else if (item.status === "completed" || item.isClassEnded === 1) {
        status = "completed";
      } else if (item.status === "cancelled") {
        status = "cancelled";
      }

      await pool.query(
        `INSERT INTO tutorarc_live_class (
          crm_class_id, crm_teacher_id, tutorarc_class_id, session_id,
          teacher_link, student_link, title, start_time,
          duration_minutes, is_restricted, status, max_students,
          allow_audio, allow_video, allow_recording, allow_polls,
          allow_quiz, allow_chats, allow_screen_sharing, recording_url, ended_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          status = VALUES(status),
          teacher_link = VALUES(teacher_link),
          student_link = VALUES(student_link),
          start_time = VALUES(start_time),
          duration_minutes = VALUES(duration_minutes),
          is_restricted = VALUES(is_restricted),
          max_students = VALUES(max_students),
          allow_audio = VALUES(allow_audio),
          allow_video = VALUES(allow_video),
          allow_recording = VALUES(allow_recording),
          allow_polls = VALUES(allow_polls),
          allow_quiz = VALUES(allow_quiz),
          allow_chats = VALUES(allow_chats),
          allow_screen_sharing = VALUES(allow_screen_sharing),
          recording_url = COALESCE(VALUES(recording_url), recording_url),
          ended_at = COALESCE(VALUES(ended_at), ended_at)`,
        [
          item.description || "Live Interactive Class",
          item.teacherId || "Teacher Assigned",
          Number(item.id) || 0,
          item.sessionId,
          item.teacherLink ? String(item.teacherLink).replace(/^http:\/\//i, "https://") : `https://board.whiteboardzone.com/teacher/${item.sessionId}`,
          item.studentLink ? String(item.studentLink).replace(/^http:\/\//i, "https://") : `https://board.whiteboardzone.com/student/${item.sessionId}`,
          item.name || "Live Session",
          startTime,
          duration,
          item.isRestricted ? 1 : 0,
          status,
          Number(item.maxStudents) || 30,
          item.allowAudio !== undefined ? Number(item.allowAudio) : 1,
          item.allowVideo !== undefined ? Number(item.allowVideo) : 1,
          item.allowRecording !== undefined ? Number(item.allowRecording) : 1,
          item.allowPolls !== undefined ? Number(item.allowPolls) : 0,
          item.allowQuiz !== undefined ? Number(item.allowQuiz) : 0,
          item.allowChats !== undefined ? Number(item.allowChats) : 1,
          item.allowScreenSharing !== undefined ? Number(item.allowScreenSharing) : 1,
          item.recordingUrl || null,
          endedAt,
        ]
      );

      // Mirror to online_classes table for standard class views
      try {
        const [ocExists] = await pool.query(
          "SELECT ID FROM online_classes WHERE zoom_meetingid = ? OR classname = ? LIMIT 1",
          [item.sessionId, item.name || "Live Session"]
        );
        const ocStatus = status === "in_progress" ? "Live" : status === "completed" ? "Completed" : "Upcoming";
        const cDate = startTime.slice(0, 10);
        const cTime = startTime.slice(11, 16) || "10:00";
        if (ocExists && ocExists.length > 0) {
          await pool.query(
            "UPDATE online_classes SET classstatus = ?, classlink = ?, faculty = ? WHERE ID = ?",
            [ocStatus, item.studentLink || item.teacherLink, item.teacherId || "Teacher Assigned", ocExists[0].ID]
          );
        } else {
          await pool.query(
            `INSERT INTO online_classes (classname, batchlist, startdate, starttime, classlink, classstatus, faculty, zoom_meetingid, status, adminid, sessionid, createdon)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, NOW())`,
            [item.name || "Live Session", item.description || "General Batch", cDate, cTime, item.studentLink || item.teacherLink, ocStatus, item.teacherId || "Teacher Assigned", item.sessionId]
          );
        }
      } catch (_ocErr) {
        // non-blocking
      }
    }
    return true;
  } catch (syncErr) {
    console.warn("TutorArc dynamic sync error:", syncErr.message);
    return false;
  }
};

// GET /api/live-classes
export const getLiveClasses = async (req, res) => {
  try {
    const { search, status, is_restricted, teacher, filter_time, page = 1, limit = 100 } = req.query;

    // Dynamically fetch and sync latest classes from the TutorArc API
    try {
      await syncTutorarcClasses();
    } catch (_syncErr) {
      console.warn("Dynamic API sync skipped before getLiveClasses:", _syncErr.message);
    }

    // Aggregate statistics
    const [statsRows] = await pool.query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) as scheduled,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as live_now,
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

    let where = [];
    let params = [];

    if (status && status !== "" && status !== "all") {
      where.push("status = ?");
      params.push(status);
    }

    if (is_restricted !== undefined && is_restricted !== "" && is_restricted !== "all") {
      where.push("is_restricted = ?");
      params.push(Number(is_restricted));
    }

    if (teacher && teacher !== "" && teacher !== "all") {
      where.push("crm_teacher_id = ?");
      params.push(teacher);
    }

    if (filter_time === "today") {
      where.push("DATE(start_time) = CURDATE()");
    } else if (filter_time === "upcoming") {
      where.push("start_time >= NOW()");
    } else if (filter_time === "past") {
      where.push("start_time < NOW()");
    }

    if (search && search.trim()) {
      const s = `%${search.trim()}%`;
      where.push("(title LIKE ? OR crm_teacher_id LIKE ? OR session_id LIKE ? OR crm_class_id LIKE ?)");
      params.push(s, s, s, s);
    }

    const whereSql = where.length > 0 ? "WHERE " + where.join(" AND ") : "";

    const [classes] = await pool.query(
      `SELECT * FROM tutorarc_live_class 
       ${whereSql} 
       ORDER BY 
         CASE WHEN status = 'in_progress' THEN 1 WHEN status = 'scheduled' THEN 2 WHEN status = 'completed' THEN 3 ELSE 4 END, 
         start_time DESC, id DESC`,
      params
    );

    return res.json({
      success: true,
      stats,
      classes: (classes || []).map((c) => ({ ...c, allow_polls: 0, allow_quiz: 0 })),
    });
  } catch (err) {
    console.error("getLiveClasses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/live-classes/upload-document
export const uploadClassDocument = async (req, res) => {
  try {
    const uploadsDir = path.join(__crm_dirname, "../../uploads/class_documents");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    let fileName = "";
    let fileBuffer = null;
    let classId = null;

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
      classId = formData.get("classId") || formData.get("id") || formData.get("sessionId");

      if (!file || typeof file === "string") {
        return res.status(400).json({ success: false, message: "No document file provided" });
      }

      fileName = file.name || "document.pdf";
      fileBuffer = Buffer.from(await file.arrayBuffer());
    } else if (req.body && (req.body.fileData || req.body.file)) {
      const base64Str = req.body.fileData || req.body.file;
      fileName = req.body.fileName || "document.pdf";
      classId = req.body.classId || req.body.id || req.body.sessionId;
      const base64Clean = base64Str.replace(/^data:[^;]+;base64,/, "");
      fileBuffer = Buffer.from(base64Clean, "base64");
    } else {
      return res.status(400).json({ success: false, message: "Invalid document upload payload" });
    }

    const ext = path.extname(fileName) || ".pdf";
    const baseName = path.basename(fileName, ext).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50);
    const uniqueFileName = `${Date.now()}_${baseName}${ext}`;
    const filePath = path.join(uploadsDir, uniqueFileName);

    fs.writeFileSync(filePath, fileBuffer);

    const forwardedHost = req.headers["x-forwarded-host"];
    const reqHost = forwardedHost || req.get("host") || "localhost:3009";
    const forwardedProto = req.headers["x-forwarded-proto"];
    const protocol = forwardedProto || (req.protocol === "https" ? "https" : "http");
    const baseUrl = (process.env.PUBLIC_BASE_URL || process.env.APP_URL || `${protocol}://${reqHost}`).replace(/\/+$/, "");

    const relativeUrl = `/api/uploads/class_documents/${uniqueFileName}`;
    const fullSharableUrl = `${baseUrl}${relativeUrl}`;
    const documentUrl = fullSharableUrl;

    const lowerExt = ext.toLowerCase();
    const isPdf = lowerExt === ".pdf";
    const isOffice = [".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx"].includes(lowerExt);
    const isImage = [".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif"].includes(lowerExt);

    // Provide universal viewer url for third-party embeds & cross-site viewability
    const viewerUrl = isOffice
      ? `https://docs.google.com/viewer?url=${encodeURIComponent(fullSharableUrl)}&embedded=true`
      : fullSharableUrl;

    const sizeMB = (fileBuffer.length / (1024 * 1024)).toFixed(2);
    const sizeFormatted = fileBuffer.length > 1048576 
      ? `${sizeMB} MB` 
      : `${Math.round(fileBuffer.length / 1024)} KB`;

    if (classId) {
      try {
        await pool.query(
          "UPDATE tutorarc_live_class SET document_url = ? WHERE id = ? OR session_id = ?",
          [documentUrl, classId, classId]
        );
      } catch (dbErr) {
        console.warn("Could not auto-link document to live class:", dbErr.message);
      }
    }

    return res.json({
      success: true,
      message: "Document uploaded successfully",
      document_url: documentUrl,
      fileUrl: documentUrl,
      file_url: documentUrl,
      sharable_url: fullSharableUrl,
      viewer_url: viewerUrl,
      relative_url: relativeUrl,
      fileName: fileName,
      file_name: fileName,
      fileSize: sizeFormatted,
      file_size: sizeFormatted,
      file_size_bytes: fileBuffer.length,
      file_type: isPdf ? "pdf" : isOffice ? "doc" : isImage ? "image" : ext.replace(".", ""),
      mime_type: isPdf ? "application/pdf" : undefined,
    });
  } catch (err) {
    console.error("uploadClassDocument error:", err);
    return res.status(500).json({ success: false, message: err.message || "Upload failed" });
  }
};

export const uploadDocument = uploadClassDocument;

// POST /api/live-classes
export const createLiveClass = async (req, res) => {
  try {
    const {
      title,
      crm_class_id,
      batch_name,
      crm_teacher_id,
      start_time,
      duration_minutes = 60,
      is_restricted = 0,
      status = "scheduled",
      max_students = 20,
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

    const formattedStartTime = start_time ? new Date(start_time).toISOString().slice(0, 19).replace("T", " ") : new Date().toISOString().slice(0, 19).replace("T", " ");
    const defaultSessionId = "live_" + Date.now().toString().slice(-8) + "_" + Math.random().toString(36).substring(2, 6);
    let sessionId = defaultSessionId;
    let tutorarcClassId = Math.floor(Date.now() / 1000);
    let teacherLink = `https://board.whiteboardzone.com/teacher/${sessionId}`;
    let studentLink = `https://board.whiteboardzone.com/student/${sessionId}`;

    // Attempt to register with TutorArc API
    try {
      const apiPayload = {
        name: title.trim(),
        description: crm_class_id || title.trim(),
        startTime: new Date(start_time || Date.now()).toISOString(),
        duration: Number(duration_minutes) || 60,
        isRestricted: Boolean(Number(is_restricted)),
        teacherId: crm_teacher_id || "Teacher",
      };

      const tutorRes = await fetch(`${TUTORARC_API_BASE}/class`, {
        method: "POST",
        headers: {
          "x-api-key": TUTORARC_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(apiPayload),
      });

      if (tutorRes.ok) {
        const tutorData = await tutorRes.json();
        const dataObj = tutorData?.data || tutorData;
        if (dataObj?.sessionId) sessionId = dataObj.sessionId;
        if (dataObj?.teacherLink) teacherLink = String(dataObj.teacherLink).replace(/^http:\/\//i, "https://");
        if (dataObj?.studentLink) studentLink = String(dataObj.studentLink).replace(/^http:\/\//i, "https://");
        if (dataObj?.id) tutorarcClassId = Number(dataObj.id);
      }
    } catch (apiErr) {
      console.warn("TutorArc create API skipped or offline, using fallback board links:", apiErr.message);
    }

    const [result] = await pool.query(
      `INSERT INTO tutorarc_live_class (
        crm_class_id,
      batch_name, crm_teacher_id, tutorarc_class_id, session_id,
        teacher_link, student_link, title, start_time,
        duration_minutes, is_restricted, status, max_students,
        allow_audio, allow_video, allow_recording, allow_polls,
        allow_quiz, allow_chats, allow_screen_sharing, recording_url, document_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crm_class_id || "",
        batch_name || null,
        crm_teacher_id || "Teacher",
        tutorarcClassId,
        sessionId,
        teacherLink,
        studentLink,
        title.trim(),
        formattedStartTime,
        Number(duration_minutes) || 60,
        Number(is_restricted) ? 1 : 0,
        status || "scheduled",
        Number(max_students) || 20,
        Number(allow_audio) ? 1 : 0,
        Number(allow_video) ? 1 : 0,
        Number(allow_recording) ? 1 : 0,
        Number(allow_polls) ? 1 : 0,
        Number(allow_quiz) ? 1 : 0,
        Number(allow_chats) ? 1 : 0,
        Number(allow_screen_sharing) ? 1 : 0,
        recording_url || null,
        document_url || null,
      ]
    );

    return res.json({
      success: true,
      message: "Live class created and whiteboard room initialized",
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

// PUT /api/live-classes/:id
export const updateLiveClass = async (req, res) => {
  try {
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
      teacher_link,
      student_link,
      document_url,
    } = req.body;

    const updates = [];
    const params = [];

    if (title !== undefined) { updates.push("title = ?"); params.push(title.trim()); }
    if (crm_class_id !== undefined) { updates.push("crm_class_id = ?"); params.push(crm_class_id); }
    if (batch_name !== undefined) { updates.push("batch_name = ?"); params.push(batch_name || null); }
    if (crm_teacher_id !== undefined) { updates.push("crm_teacher_id = ?"); params.push(crm_teacher_id); }
    if (start_time !== undefined) {
      const fTime = new Date(start_time).toISOString().slice(0, 19).replace("T", " ");
      updates.push("start_time = ?");
      params.push(fTime);
    }
    if (duration_minutes !== undefined) { updates.push("duration_minutes = ?"); params.push(Number(duration_minutes)); }
    if (is_restricted !== undefined) { updates.push("is_restricted = ?"); params.push(Number(is_restricted)); }
    if (status !== undefined) {
      updates.push("status = ?");
      params.push(status);
      if (status === "completed") {
        updates.push("ended_at = NOW()");
      }
    }
    if (max_students !== undefined) { updates.push("max_students = ?"); params.push(Number(max_students)); }
    if (allow_audio !== undefined) { updates.push("allow_audio = ?"); params.push(Number(allow_audio)); }
    if (allow_video !== undefined) { updates.push("allow_video = ?"); params.push(Number(allow_video)); }
    if (allow_recording !== undefined) { updates.push("allow_recording = ?"); params.push(Number(allow_recording)); }
    if (allow_polls !== undefined) { updates.push("allow_polls = ?"); params.push(Number(allow_polls)); }
    if (allow_quiz !== undefined) { updates.push("allow_quiz = ?"); params.push(Number(allow_quiz)); }
    if (allow_chats !== undefined) { updates.push("allow_chats = ?"); params.push(Number(allow_chats)); }
    if (allow_screen_sharing !== undefined) { updates.push("allow_screen_sharing = ?"); params.push(Number(allow_screen_sharing)); }
    if (recording_url !== undefined) { updates.push("recording_url = ?"); params.push(recording_url || null); }
    if (document_url !== undefined) { updates.push("document_url = ?"); params.push(document_url || null); }
    if (teacher_link !== undefined) { updates.push("teacher_link = ?"); params.push(teacher_link); }
    if (student_link !== undefined) { updates.push("student_link = ?"); params.push(student_link); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    params.push(id);
    await pool.query(
      `UPDATE tutorarc_live_class SET ${updates.join(", ")} WHERE id = ? OR session_id = ?`,
      params
    );

    return res.json({ success: true, message: "Live class updated successfully" });
  } catch (err) {
    console.error("updateLiveClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/live-classes/:id/status
export const changeLiveClassStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["scheduled", "in_progress", "completed", "cancelled"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status value" });
    }

    if (status === "completed") {
      await pool.query(
        "UPDATE tutorarc_live_class SET status = ?, ended_at = NOW() WHERE id = ? OR session_id = ?",
        [status, id, id]
      );
    } else {
      await pool.query(
        "UPDATE tutorarc_live_class SET status = ? WHERE id = ? OR session_id = ?",
        [status, id, id]
      );
    }

    return res.json({ success: true, message: `Class status updated to ${status}` });
  } catch (err) {
    console.error("changeLiveClassStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/live-classes/:id
export const deleteLiveClass = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM tutorarc_live_class WHERE id = ? OR session_id = ?", [id, id]);
    return res.json({ success: true, message: "Live class deleted successfully" });
  } catch (err) {
    console.error("deleteLiveClass error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/live-classes/bulk
export const bulkLiveClasses = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No class IDs provided" });
    }

    if (action === "Delete") {
      await pool.query(`DELETE FROM tutorarc_live_class WHERE id IN (?)`, [ids]);
      return res.json({ success: true, message: `${ids.length} classes deleted successfully` });
    } else if (action === "ON") {
      await pool.query(`UPDATE tutorarc_live_class SET status = 'in_progress' WHERE id IN (?)`, [ids]);
      return res.json({ success: true, message: `${ids.length} classes set to Live Now` });
    } else if (action === "OFF") {
      await pool.query(`UPDATE tutorarc_live_class SET status = 'cancelled' WHERE id IN (?)`, [ids]);
      return res.json({ success: true, message: `${ids.length} classes cancelled` });
    }

    return res.status(400).json({ success: false, message: "Invalid bulk action" });
  } catch (err) {
    console.error("bulkLiveClasses error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/live-classes/sync
export const syncLiveClassesFromApi = async (req, res) => {
  try {
    const success = await syncTutorarcClasses();
    if (!success) {
      return res.status(502).json({ success: false, message: "Failed to connect to TutorArc API." });
    }

    const [classes] = await pool.query(
      "SELECT * FROM tutorarc_live_class ORDER BY start_time DESC, id DESC"
    );

    return res.json({
      success: true,
      count: classes.length,
      message: `Successfully synchronized ${classes.length} live classes from TutorArc API`,
      classes: (classes || []).map((c) => ({ ...c, allow_polls: 0, allow_quiz: 0 })),
    });
  } catch (err) {
    console.error("syncLiveClassesFromApi error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =============================================================================
// LIVE STUDENTS CONTROLLERS (tutorarc_students)
// =============================================================================

// GET /api/live-students
export const getLiveStudents = async (req, res) => {
  try {
    const { search, status, teacher } = req.query;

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

    let where = [];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      where.push("status = ?");
      params.push(Number(status));
    }

    if (teacher && teacher !== "" && teacher !== "all") {
      where.push("crm_teacher_id = ?");
      params.push(teacher);
    }

    if (search && search.trim()) {
      const s = `%${search.trim()}%`;
      where.push("(name LIKE ? OR email LIKE ? OR contact LIKE ? OR crm_student_id LIKE ?)");
      params.push(s, s, s, s);
    }

    const whereSql = where.length > 0 ? "WHERE " + where.join(" AND ") : "";
    const [students] = await pool.query(
      `SELECT * FROM tutorarc_students ${whereSql} ORDER BY id DESC`,
      params
    );

    return res.json({
      success: true,
      stats,
      students,
    });
  } catch (err) {
    console.error("getLiveStudents error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/live-students
export const createLiveStudent = async (req, res) => {
  try {
    const { name, email, contact, crm_teacher_id, crm_student_id, password = "Student@123", status = 1 } = req.body;

    if (!name || !email) {
      return res.status(400).json({ success: false, message: "Name and email are required" });
    }

    // Check duplicate
    const [existing] = await pool.query("SELECT id FROM tutorarc_students WHERE email = ? LIMIT 1", [email.trim()]);
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: `Student with email ${email} is already registered` });
    }

    let tutorarcStudentId = Math.floor(Date.now() / 1000) + Math.floor(Math.random() * 1000);

    // Call TutorArc API
    try {
      const apiPayload = {
        name: name.trim(),
        email: email.trim(),
        password: password || "Student@123",
        contact: contact || "",
        teacherId: crm_teacher_id || "Teacher",
      };

      const tutorRes = await fetch(`${TUTORARC_API_BASE}/students`, {
        method: "POST",
        headers: {
          "x-api-key": TUTORARC_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(apiPayload),
      });

      if (tutorRes.ok) {
        const tutorData = await tutorRes.json();
        const stdId = tutorData?.studentId || tutorData?.data?.id || tutorData?.id;
        if (stdId) tutorarcStudentId = Number(stdId);
      }
    } catch (apiErr) {
      console.warn("TutorArc create student API skipped or offline:", apiErr.message);
    }

    const [result] = await pool.query(
      `INSERT INTO tutorarc_students (crm_student_id, tutorarc_student_id, crm_teacher_id, name, email, contact, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        crm_student_id || "",
        tutorarcStudentId,
        crm_teacher_id || "Teacher",
        name.trim(),
        email.trim(),
        contact || "",
        Number(status) ? 1 : 0,
      ]
    );

    return res.json({
      success: true,
      message: "Student enrolled in live classroom successfully",
      id: result.insertId,
      tutorarc_student_id: tutorarcStudentId,
    });
  } catch (err) {
    console.error("createLiveStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/live-students/:id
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

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    await pool.query(`UPDATE tutorarc_students SET ${updates.join(", ")} WHERE id = ?`, params);

    return res.json({ success: true, message: "Student record updated successfully" });
  } catch (err) {
    console.error("updateLiveStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/live-students/:id/status
export const changeLiveStudentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    await pool.query("UPDATE tutorarc_students SET status = ? WHERE id = ?", [Number(status) ? 1 : 0, id]);
    return res.json({ success: true, message: `Status updated to ${Number(status) ? "Active" : "Inactive"}` });
  } catch (err) {
    console.error("changeLiveStudentStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/live-students/:id
export const deleteLiveStudent = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM tutorarc_students WHERE id = ?", [id]);
    return res.json({ success: true, message: "Live student deleted successfully" });
  } catch (err) {
    console.error("deleteLiveStudent error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/live-students/bulk
export const bulkLiveStudents = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No student IDs provided" });
    }

    if (action === "Delete") {
      await pool.query(`DELETE FROM tutorarc_students WHERE id IN (?)`, [ids]);
      return res.json({ success: true, message: `${ids.length} students removed` });
    } else if (action === "ON") {
      await pool.query(`UPDATE tutorarc_students SET status = 1 WHERE id IN (?)`, [ids]);
      return res.json({ success: true, message: `${ids.length} students set to Active` });
    } else if (action === "OFF") {
      await pool.query(`UPDATE tutorarc_students SET status = 0 WHERE id IN (?)`, [ids]);
      return res.json({ success: true, message: `${ids.length} students set to Inactive` });
    }

    return res.status(400).json({ success: false, message: "Invalid bulk action" });
  } catch (err) {
    console.error("bulkLiveStudents error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/live-students/sync
export const syncLiveStudentsFromApi = async (req, res) => {
  try {
    const tutorRes = await fetch(`${TUTORARC_API_BASE}/students?limit=100`, {
      headers: {
        "x-api-key": TUTORARC_API_KEY,
        "Content-Type": "application/json",
      },
    });

    if (!tutorRes.ok) {
      return res.status(502).json({ success: false, message: `TutorArc API error: ${tutorRes.status}` });
    }

    const apiData = await tutorRes.json();
    const items = apiData?.data || [];
    let synced = 0;

    for (const item of items) {
      const tutorStdId = Number(item.id || item.studentId);
      if (!tutorStdId) continue;

      await pool.query(
        `INSERT INTO tutorarc_students (tutorarc_student_id, crm_teacher_id, name, email, contact, status)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           email = VALUES(email),
           contact = VALUES(contact),
           status = VALUES(status)`,
        [
          tutorStdId,
          item.teacherId || "Teacher",
          item.name || "Student",
          item.email || `student_${tutorStdId}@live.whiteboardzone.com`,
          item.contact || item.phone || "",
          item.status !== undefined ? Number(item.status) : 1,
        ]
      );
      synced++;
    }

    return res.json({ success: true, count: synced, message: `Synced ${synced} students from TutorArc` });
  } catch (err) {
    console.error("syncLiveStudentsFromApi error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =============================================================================
// LECTURE SCHEDULES & AI SCRIPT CONTROLLERS (classesschedule)
// =============================================================================

// GET /api/lectures
export const getLectures = async (req, res) => {
  try {
    const { search, subject, batch, status } = req.query;
    let where = [];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      where.push("status = ?");
      params.push(Number(status));
    }

    if (subject && subject !== "" && subject !== "all") {
      where.push("subject = ?");
      params.push(subject);
    }

    if (batch && batch !== "" && batch !== "all") {
      where.push("batch LIKE ?");
      params.push(`%${batch}%`);
    }

    if (search && search.trim()) {
      const s = `%${search.trim()}%`;
      where.push("(headline LIKE ? OR subject LIKE ? OR batch LIKE ?)");
      params.push(s, s, s);
    }

    const whereSql = where.length > 0 ? "WHERE " + where.join(" AND ") : "";
    const [lectures] = await pool.query(
      `SELECT * FROM classesschedule ${whereSql} ORDER BY date DESC, id DESC`,
      params
    );

    return res.json({ success: true, lectures });
  } catch (err) {
    console.error("getLectures error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/lectures
export const createLecture = async (req, res) => {
  try {
    const {
      headline,
      subject,
      batch,
      date,
      time,
      pdffileurl = "",
      audiofileurl = "",
      videourl = "",
      noofq = 0,
      ai_script = "",
      script_status = "none",
      status = 1,
    } = req.body;

    if (!headline || !headline.trim()) {
      return res.status(400).json({ success: false, message: "Lecture headline is required" });
    }

    const sessionId = "sched_" + Date.now().toString().slice(-8);
    const batchStr = Array.isArray(batch) ? batch.join(",") : (batch || "");

    const [result] = await pool.query(
      `INSERT INTO classesschedule (
        sessionid, headline, subject, batch, date, time,
        pdffileurl, audiofileurl, videourl, noofq, ai_script, script_status, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sessionId,
        headline.trim(),
        subject || "",
        batchStr,
        date || new Date().toISOString().slice(0, 10),
        time || "10:00 AM - 12:00 PM",
        pdffileurl || "",
        audiofileurl || "",
        videourl || "",
        Number(noofq) || 0,
        ai_script || "",
        script_status || "none",
        Number(status) ? 1 : 0,
      ]
    );

    return res.json({
      success: true,
      message: "Lecture scheduled successfully",
      id: result.insertId,
      sessionid: sessionId,
    });
  } catch (err) {
    console.error("createLecture error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/lectures/:id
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
    if (batch !== undefined) {
      const bStr = Array.isArray(batch) ? batch.join(",") : (batch || "");
      updates.push("batch = ?");
      params.push(bStr);
    }
    if (date !== undefined) { updates.push("date = ?"); params.push(date); }
    if (time !== undefined) { updates.push("time = ?"); params.push(time); }
    if (pdffileurl !== undefined) { updates.push("pdffileurl = ?"); params.push(pdffileurl); }
    if (audiofileurl !== undefined) { updates.push("audiofileurl = ?"); params.push(audiofileurl); }
    if (videourl !== undefined) { updates.push("videourl = ?"); params.push(videourl); }
    if (noofq !== undefined) { updates.push("noofq = ?"); params.push(Number(noofq)); }
    if (ai_script !== undefined) { updates.push("ai_script = ?"); params.push(ai_script); }
    if (script_status !== undefined) { updates.push("script_status = ?"); params.push(script_status); }
    if (status !== undefined) { updates.push("status = ?"); params.push(Number(status)); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    params.push(id);
    await pool.query(`UPDATE classesschedule SET ${updates.join(", ")} WHERE id = ? OR sessionid = ?`, params);

    return res.json({ success: true, message: "Lecture updated successfully" });
  } catch (err) {
    console.error("updateLecture error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/lectures/:id
export const deleteLecture = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM classesschedule WHERE id = ? OR sessionid = ?", [id, id]);
    return res.json({ success: true, message: "Lecture schedule deleted successfully" });
  } catch (err) {
    console.error("deleteLecture error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/lectures/generate-script
export const generateAiLectureScript = async (req, res) => {
  try {
    const { headline, subject, batch, duration = 60 } = req.body;
    if (!headline || !headline.trim()) {
      return res.status(400).json({ success: false, message: "Headline or lecture topic is required" });
    }

    const topic = headline.trim();
    const subj = subject || "Design & Creative Studies";
    const dur = Number(duration) || 60;
    const batchName = Array.isArray(batch) ? batch.join(", ") : (batch || "All Regular Cohorts");

    // Synthesize structured, highly usable pedagogical lesson script
    const script = `## 🎓 Comprehensive Lesson Plan & Whiteboard Lecture Script
**Topic:** ${topic}
**Subject / Discipline:** ${subj}
**Target Cohort(s):** ${batchName}
**Session Duration:** ${dur} Minutes

---

### 📌 1. Pedagogical Objectives & Key Takeaways
- **Primary Goal:** Guide students through theoretical fundamentals and spatial execution of **${topic}**.
- **Skill Competency:** Enhance observational acumen, visual hierarchy, and timed exam-grade sketch accuracy.
- **Exam Relevance:** Directly prepares candidates for NID DAT / UCEED / NIFT studio test scenarios.

---

### ⏱️ 2. Step-by-Step Classroom Delivery Timeline

#### 🚀 Phase 1: Icebreaker & Conceptual Orientation (00:00 - 00:10 | 10 Mins)
- Welcome the cohort and conduct a 3-minute rapid check on previous assignment questions.
- Blackboard Anchor Concept: Define core definitions, real-world context, and historical origins of **${topic}**.
- Faculty Prompt: *"Ask two students how they visualize this problem in real three-dimensional space."*

#### 🎨 Phase 2: Live Faculty Whiteboard Demonstration (00:10 - 00:30 | 20 Mins)
- Begin live drawing on the digital whiteboard canvas with step-by-step wireframe constructions.
- Demonstrate standard perspective / visual proportion grids and common student pitfalls:
  - Error #1: Skewed vanishing points and inconsistent horizon elevation.
  - Error #2: Neglecting light-source direction and shadow cast logic.
- Encourage real-time questions in the live chat module.

#### ✍️ Phase 3: Synchronous Student Studio Exercise (00:30 - 00:45 | 15 Mins)
- Give students a timed 12-minute rapid-exercise prompt on their physical sketchbooks or digital pads.
- Faculty reviews uploaded snapshot drafts or screen shares from 2-3 volunteers for instant critique.

#### 💡 Phase 4: Interactive Assessment & Poll / Quiz (00:45 - 00:55 | 10 Mins)
- Launch interactive classroom poll questions:
  1. *"What primary factor determines spatial depth in this layout?"*
  2. *"Which lighting angle creates maximum volume definition?"*
- Address doubt clearances from the chat channel.

#### 🎯 Phase 5: Synthesis, Homework & Wrap-Up (00:55 - 01:00 | 5 Mins)
- Summarize 3 core golden rules covered in today's class.
- Announce homework assignment: Complete 2 refined layouts and upload to student portal before the next cohort session.

---

### 📝 3. Faculty Teaching Notes & Whiteboard Cheat-Sheet
- Keep digital markers set to High-Contrast Navy / Crimson for annotations.
- Provide positive reinforcement for unconventional creative explorations.`;

    return res.json({
      success: true,
      headline: topic,
      subject: subj,
      script_status: "ready",
      script,
    });
  } catch (err) {
    console.error("generateAiLectureScript error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/staff-instructors
export const getStaffInstructors = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT ID, pre, name, email, contact, role, designation, sessionid 
      FROM \`25_admin_sr\` 
      WHERE (type = 'Staff' OR role LIKE '%Teacher%' OR role LIKE '%Faculty%' OR status = 1)
        AND (hide = 0 OR hide IS NULL)
      ORDER BY name ASC
    `);

    const instructors = rows.map((r) => ({
      id: r.ID,
      name: `${r.pre ? r.pre + " " : ""}${r.name}`.trim(),
      rawName: r.name,
      email: r.email,
      contact: r.contact,
      role: r.role || "Instructor",
      designation: r.designation || "Faculty",
      sessionid: r.sessionid,
    }));

    return res.json({ success: true, instructors });
  } catch (err) {
    console.error("getStaffInstructors error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};


// GET /api/leads-manager
export const getLeadsManager = async (req, res) => {
  try {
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

    const effectiveFrom = startDate || from;
    const effectiveTo = endDate || to;

    if (effectiveFrom) {
      whereClauses.push("rd >= ?");
      params.push(effectiveFrom);
    }
    if (effectiveTo) {
      whereClauses.push("rd <= ?");
      params.push(effectiveTo);
    }
    if (source && source !== "all") {
      const sources = Array.isArray(source)
        ? source
        : source
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      if (sources.length === 1) {
        whereClauses.push("utm_source = ?");
        params.push(sources[0]);
      } else if (sources.length > 1) {
        whereClauses.push(
          `utm_source IN (${sources.map(() => "?").join(",")})`,
        );
        params.push(...sources);
      }
    }
    if (status && status !== "all") {
      whereClauses.push("leadstatus = ?");
      params.push(status);
    }
    if (leadStage && leadStage.trim() !== "" && leadStage !== "all") {
      const stages = Array.isArray(leadStage)
        ? leadStage
        : leadStage
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      if (stages.length === 1) {
        const ls = `%${stages[0]}%`;
        whereClauses.push("(leadstatus LIKE ? OR leadsubstage LIKE ?)");
        params.push(ls, ls);
      } else if (stages.length > 1) {
        const stageOrs = stages
          .map(() => "(leadstatus LIKE ? OR leadsubstage LIKE ?)")
          .join(" OR ");
        whereClauses.push(`(${stageOrs})`);
        stages.forEach((s) => {
          const ls = `%${s}%`;
          params.push(ls, ls);
        });
      }
    }
    if (owner && owner.trim() !== "" && owner !== "all") {
      const owners = Array.isArray(owner)
        ? owner
        : owner
            .split(",")
            .map((o) => o.trim())
            .filter(Boolean);
      if (owners.length === 1) {
        const ow = `%${owners[0]}%`;
        whereClauses.push("(owner LIKE ? OR assignid LIKE ?)");
        params.push(ow, ow);
      } else if (owners.length > 1) {
        const ownerOrs = owners
          .map(() => "(owner LIKE ? OR assignid LIKE ?)")
          .join(" OR ");
        whereClauses.push(`(${ownerOrs})`);
        owners.forEach((o) => {
          const ow = `%${o}%`;
          params.push(ow, ow);
        });
      }
    }
    if (campaign && campaign.trim() !== "" && campaign !== "all") {
      const camps = Array.isArray(campaign)
        ? campaign
        : campaign
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean);
      if (camps.length === 1) {
        const camp = `%${camps[0]}%`;
        whereClauses.push(
          "(utm_campaign LIKE ? OR utm_source LIKE ? OR remarks LIKE ?)",
        );
        params.push(camp, camp, camp);
      } else if (camps.length > 1) {
        const campOrs = camps
          .map(
            () =>
              "(utm_campaign LIKE ? OR utm_source LIKE ? OR remarks LIKE ?)",
          )
          .join(" OR ");
        whereClauses.push(`(${campOrs})`);
        camps.forEach((c) => {
          const camp = `%${c}%`;
          params.push(camp, camp, camp);
        });
      }
    }
    if (queryFor && queryFor.trim() !== "" && queryFor !== "all") {
      const qfs = Array.isArray(queryFor)
        ? queryFor
        : queryFor
            .split(",")
            .map((q) => q.trim())
            .filter(Boolean);
      if (qfs.length === 1) {
        const qf = `%${qfs[0]}%`;
        whereClauses.push(
          "(utm_campaign LIKE ? OR utm_source LIKE ? OR course LIKE ? OR preparing_for LIKE ? OR course_preparation LIKE ? OR remarks LIKE ?)",
        );
        params.push(qf, qf, qf, qf, qf, qf);
      } else if (qfs.length > 1) {
        const qfOrs = qfs
          .map(
            () =>
              "(utm_campaign LIKE ? OR utm_source LIKE ? OR course LIKE ? OR preparing_for LIKE ? OR course_preparation LIKE ? OR remarks ?)",
          )
          .join(" OR ");
        whereClauses.push(`(${qfOrs})`);
        qfs.forEach((q) => {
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
      whereClauses.push(
        "(name LIKE ? OR contact LIKE ? OR acontact LIKE ? OR email LIKE ? OR city LIKE ? OR state LIKE ? OR course LIKE ? OR utm_source LIKE ? OR owner LIKE ?)",
      );
      params.push(s, s, s, s, s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Exact dynamic SQL KPI calculations
    const [kpiRows] = await pool.query(
      `SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN verified = 1 THEN 1 END) as verified_count,
        COUNT(CASE WHEN (verified = 0 OR verified IS NULL) THEN 1 END) as unverified_count
       FROM tech_lead2 ${whereSql}`,
      params,
    );
    const total = Number(kpiRows[0]?.total || 0);
    const verifiedCount = Number(kpiRows[0]?.verified_count || 0);
    const unverifiedCount = Number(kpiRows[0]?.unverified_count || 0);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(500, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const [leads] = await pool.query(
      `SELECT ID, status, sessionid, assignid, name, email, contact, acontact, city, state, utm_source, utm_campaign, leadstatus, leadsubstage, verified, course, centre, owner, grade, location_preference, course_preparation, preparing_for, fee_budget, location, createdon, rd, remarks FROM tech_lead2 ${whereSql} ORDER BY rd DESC, ID DESC LIMIT ? OFFSET ?`,
      [...params, pageLimit, offset],
    );

    return res.json({
      success: true,
      total,
      verifiedCount,
      unverifiedCount,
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
    if (
      startDate &&
      startDate.includes("-") &&
      startDate.split("-")[0].length === 2
    ) {
      const [d, m, y] = startDate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }
    let isoEndDate = endDate;
    if (
      endDate &&
      endDate.includes("-") &&
      endDate.split("-")[0].length === 2
    ) {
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
      whereClauses.push(
        "(name LIKE ? OR email LIKE ? OR contact LIKE ? OR collegelist LIKE ?)",
      );
      params.push(s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    // Fetch colleges dynamically from 25_admin_sr for lookup mapping and UI
    let colleges = [];
    const collegeMap = new Map();
    try {
      const [collegeRows] = await pool.query(
        "SELECT ID, name, collegename FROM `25_admin_sr` WHERE type = 'College' OR designation = 'College' OR (collegename IS NOT NULL AND collegename != '') ORDER BY ID ASC",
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
      const [cnt1] = await pool.query(
        `SELECT COUNT(*) as total FROM \`tech_lead1\` ${whereSql}`,
        params,
      );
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
        message:
          "Access denied. Only Super Admins, Admins, and Managers can allocate colleges.",
      });
    }

    const { id } = req.params;
    const { college, collegelist } = req.body;
    const val =
      college !== undefined
        ? college
        : collegelist !== undefined
          ? collegelist
          : "";
    const collegeStr = String(val || "").trim();

    await pool.query("UPDATE `tech_lead1` SET collegelist = ? WHERE ID = ?", [
      collegeStr,
      id,
    ]);

    return res.json({
      success: true,
      message: `College allotment updated successfully.`,
    });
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
        message:
          "Access denied. Only Super Admins, Admins, and Managers can allocate colleges.",
      });
    }

    const { ids, collegelist, colleges } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Please select at least one lead." });
    }

    const collegesStr =
      collegelist !== undefined
        ? String(collegelist).trim()
        : Array.isArray(colleges)
          ? colleges.join(",").trim()
          : String(colleges || "").trim();

    await pool.query(
      "UPDATE `tech_lead1` SET `collegelist` = ? WHERE ID IN (?)",
      [collegesStr, ids],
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
      whereClauses.push(
        "(name LIKE ? OR email LIKE ? OR contact LIKE ? OR city LIKE ? OR course LIKE ? OR sessionid LIKE ?)",
      );
      params.push(s, s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    let targetTable = "download_leads";
    let total = 0;
    let leads = [];

    try {
      const [countRows] = await pool.query(
        `SELECT COUNT(*) as total FROM \`${targetTable}\` ${whereSql}`,
        params,
      );
      total = Number(countRows[0]?.total || 0);
    } catch (e1) {
      try {
        targetTable = "tech_lead2";
        const techWhere =
          "WHERE (utm_source LIKE '%download%' OR utm_source LIKE '%question%' OR utm_campaign LIKE '%question%' OR remarks LIKE '%question%' OR remarks LIKE '%download%' OR 1=1)";
        const [countRows] = await pool.query(
          `SELECT COUNT(*) as total FROM \`${targetTable}\` ${techWhere}`,
          [],
        );
        total = Number(countRows[0]?.total || 0);
      } catch (e2) {
        total = 0;
      }
    }

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(500, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    try {
      if (targetTable === "download_leads") {
        const [rows] = await pool.query(
          `SELECT ID, name, email, contact, city, state, course, status, sessionid, createdon, rd, utm_source, utm_campaign, utm_medium, location 
           FROM \`download_leads\` ${whereSql} ORDER BY ID DESC LIMIT ? OFFSET ?`,
          [...params, pageLimit, offset],
        );
        leads = rows;
      } else {
        const [rows] = await pool.query(
          `SELECT ID, name, email, contact, city, state, course, status, createdon, rd, remarks 
           FROM \`tech_lead2\` WHERE hide = 0 ORDER BY rd DESC, ID DESC LIMIT ? OFFSET ?`,
          [pageLimit, offset],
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
    let query =
      "SELECT ID, pre, name, name as username, contact, email, password, designation, city as center, role, type, admin, status, branchid, rd as date, pic, subject, sessionid, permissions FROM `25_admin_sr` WHERE (hide = 0 OR hide IS NULL OR hide = '0')";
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
       ORDER BY b.ID DESC`,
    );
    const [courses] = await pool.query(
      `SELECT c.ID, c.coursename, c.fees, c.sortorder, c.status, c.createdon, c.sessionid,
              COUNT(DISTINCT b.ID) as batch_count,
              COUNT(DISTINCT s.ID) as student_count,
              COALESCE(SUM(CAST(NULLIF(s.net_fee, '') AS DECIMAL(10,2))), 0) as total_expected,
              COALESCE(SUM(CAST(NULLIF(s.paid_amount, '') AS DECIMAL(10,2))), 0) as total_received
       FROM course c
       LEFT JOIN batches b ON (b.course = c.ID OR b.package = c.coursename)
       LEFT JOIN students s ON (s.course = c.coursename OR s.batchid = b.ID OR s.batchname = b.batchname) AND (s.status = 1 OR s.status IS NULL)
       GROUP BY c.ID
       ORDER BY c.sortorder ASC, c.ID DESC`,
    );
    const [sources] = await pool.query(
      "SELECT ID, source, status, sortorder, authstatus, createdon FROM leadsource ORDER BY ID DESC",
    );
    const [statuses] = await pool.query(
      "SELECT ID, leadstatus, remarks, status, sortorder, substage, leadstatusid, createdon, sessionid FROM leadstatus ORDER BY sortorder DESC, ID DESC",
    );
    const [batches] = await pool.query(
      `SELECT b.ID, b.batchname, b.course, b.package, b.fees, b.faculty, b.center_name, b.batch_type, b.year, b.sortorder, b.status, b.createdon, b.sessionid,
              COALESCE(MAX(c.coursename), NULLIF(b.package, ''), 'General Design') AS coursename,
              COALESCE(MAX(c.ID), NULLIF(b.course, 0)) AS course_id,
              COUNT(DISTINCT s.ID) as student_count,
              COALESCE(SUM(CAST(NULLIF(s.net_fee, '') AS DECIMAL(10,2))), SUM(CAST(NULLIF(s.total_fee, '') AS DECIMAL(10,2))), 0) as total_expected,
              COALESCE(SUM(CAST(NULLIF(s.paid_amount, '') AS DECIMAL(10,2))), 0) as total_received
       FROM batches b
       LEFT JOIN course c ON (b.course = c.ID OR b.package = c.coursename)
       LEFT JOIN students s ON (s.batchid = b.ID OR s.batchname = b.batchname) AND (s.status = 1 OR s.status IS NULL)
       GROUP BY b.ID
       ORDER BY b.ID DESC`,
    );

    // Attach classes taken count to each batch
    let allOnlineClasses = [];
    try {
      const [cls] = await pool.query(
        "SELECT ID, classname, batchlist, startdate, classstatus FROM online_classes"
      );
      allOnlineClasses = cls || [];
    } catch (_cErr) {
      allOnlineClasses = [];
    }

    const todayStr = new Date().toISOString().split("T")[0];
    const enrichedBatches = batches.map((b) => {
      const bNameLower = (b.batchname || "").toLowerCase().trim();
      const bIdStr = String(b.ID);
      const matched = allOnlineClasses.filter((c) => {
        const listStr = (c.batchlist || "").toLowerCase();
        return listStr === bNameLower || listStr.includes(bNameLower) || listStr === bIdStr;
      });
      const taken = matched.filter((c) => {
        const isCompleted = (c.classstatus || "").toLowerCase() === "completed";
        const isLive = (c.classstatus || "").toLowerCase() === "live";
        const cDate = c.startdate ? (typeof c.startdate === "string" ? c.startdate.split("T")[0] : new Date(c.startdate).toISOString().split("T")[0]) : "";
        const datePassed = cDate && cDate <= todayStr;
        return isCompleted || isLive || datePassed;
      });
      return {
        ...b,
        classes_count: matched.length,
        classes_taken: taken.length,
      };
    });

    return res.json({
      success: true,
      branches,
      courses,
      sources,
      statuses,
      batches: enrichedBatches,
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
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    const [rows] = await pool.query(
      "SELECT * FROM `25_admin_sr` WHERE (contact = ? OR username = ?) AND status = 1 LIMIT 1",
      [contact, contact],
    );

    if (!rows || rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const user = rows[0];
    const oldMd5 = crypto.createHash("md5").update(oldPassword).digest("hex");
    const currentPass = user.password || "";

    if (currentPass !== oldPassword && currentPass !== oldMd5) {
      return res
        .status(401)
        .json({ success: false, message: "Incorrect current password" });
    }

    // Update password
    await pool.query("UPDATE `25_admin_sr` SET password = ? WHERE ID = ?", [
      newPassword,
      user.ID,
    ]);

    return res.json({
      success: true,
      message: "Password updated successfully!",
    });
  } catch (err) {
    console.error("changePassword error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/sidebar-menu
export const getSidebarMenu = async (req, res) => {
  try {
    const isAll =
      req.query.all === "true" ||
      req.query.all === "1" ||
      req.query.all === true;
    const userId = !isAll
      ? req.query.userId ||
        req.headers["x-active-user-id"] ||
        req.cookies.pahal_admin_id
      : null;
    let permissions = null;
    let isMasterAdminWithoutPerms = false;

    if (userId && !isAll) {
      const [userRows] = await pool.query(
        "SELECT admin, permissions, type, designation, role FROM `25_admin_sr` WHERE ID = ?",
        [userId],
      );
      if (userRows.length > 0) {
        const u = userRows[0];
        const tLower = (u.type || "").toLowerCase().trim();
        const dLower = (u.designation || "").toLowerCase().trim();

        // Master Web Admin has unrestricted access ONLY if no specific permissions string is configured
        isMasterAdminWithoutPerms =
          (Number(u.admin) === 1 ||
            tLower === "admin" ||
            dLower === "web admin") &&
          (!u.permissions || u.permissions.trim() === "");

        // All other users, including Super Admin, obey the Panel Module Permissions set by Web Admin
        if (
          !isMasterAdminWithoutPerms &&
          u.permissions &&
          u.permissions.trim() !== ""
        ) {
          permissions = u.permissions
            .split(",")
            .map((s) => Number(s.trim()))
            .filter((n) => !isNaN(n) && n > 0);
        }
      }
    }

    const [mainMenus] = await pool.query(
      "SELECT ID, status, allotstatus, category, pagename, page_url, sort, submenudetails, tab_icon, icon_color FROM `25_page_structure` WHERE (category = 1 OR category = 2) AND status = 1 AND hide = 0 ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, ID ASC"
    );

    const [subMenus] = await pool.query(
      "SELECT ID, status, allotstatus, category, pagename, page_url, sort, tab_icon, icon_color FROM `25_page_structure` WHERE category = 0 AND status = 1 AND hide = 0 ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, ID ASC"
    );

    const subMenuMap = new Map();
    subMenus.forEach((s) => subMenuMap.set(String(s.ID), s));

    let menuTree = mainMenus.map((main) => {
      // If item is a Section Header
      if (Number(main.category) === 2) {
        return {
          id: main.ID,
          name: main.pagename,
          url: main.page_url || "#",
          icon: main.tab_icon,
          sort: main.sort,
          category: 2,
          isSection: true,
          submenus: [],
        };
      }

      // If user has specific permissions set, verify main menu ID is permitted
      if (
        !isAll &&
        !isMasterAdminWithoutPerms &&
        permissions &&
        !permissions.includes(main.ID)
      ) {
        return null;
      }

      let items = [];
      if (main.submenudetails) {
        const ids = main.submenudetails
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        for (const id of ids) {
          const sub = subMenuMap.get(id);
          if (sub) {
            if (
              isAll ||
              isMasterAdminWithoutPerms ||
              !permissions ||
              permissions.includes(sub.ID)
            ) {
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
        category: 1,
        isSection: false,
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

    return res.json({ success: true, menu: menuTree });
  } catch (err) {
    console.error("getSidebarMenu error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/page-structure
export const getPageStructure = async (req, res) => {
  try {
    const { search, status, category } = req.query;

    const [statsRows] = await pool.query(
      "SELECT status, category, count(*) as count FROM `25_page_structure` WHERE hide = 0 GROUP BY status, category"
    );
    let activeCount = 0;
    let inactiveCount = 0;
    let archiveCount = 0;
    let sectionCount = 0;
    let mainCount = 0;
    let subCount = 0;
    let totalCount = 0;

    for (const row of statsRows) {
      const c = Number(row.count);
      totalCount += c;
      if (row.status === 1) activeCount += c;
      else if (row.status === 0) inactiveCount += c;
      else if (row.status === 2) archiveCount += c;

      if (Number(row.category) === 2) sectionCount += c;
      else if (Number(row.category) === 1) mainCount += c;
      else if (Number(row.category) === 0) subCount += c;
    }

    let whereClauses = ["hide = 0"];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("status = ?");
      params.push(Number(status));
    }

    if (category !== undefined && category !== "" && category !== "all") {
      whereClauses.push("category = ?");
      params.push(Number(category));
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push("(pagename LIKE ? OR page_url LIKE ?)");
      params.push(s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");
    const [rows] = await pool.query(
      `SELECT ID, status, allotstatus, createdon, category, pagename, page_url, sort, submenudetails, tab_icon, icon_color FROM \`25_page_structure\` ${whereSql} ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, ID ASC`,
      params
    );

    return res.json({
      success: true,
      stats: {
        active: activeCount,
        inactive: inactiveCount,
        archive: archiveCount,
        sectionCount,
        mainCount,
        subCount,
        total: totalCount,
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
    const {
      status,
      allotstatus,
      sort,
      pagename,
      page_url,
      category,
      tab_icon,
      submenudetails,
    } = req.body;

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
      return res
        .status(400)
        .json({ success: false, message: "No fields to update" });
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
    const {
      pagename,
      page_url,
      category = 0,
      sort = "1.00",
      status = 1,
      allotstatus = 1,
      tab_icon = "fa fa-circle-o",
      submenudetails = "",
    } = req.body;

    if (!pagename) {
      return res
        .status(400)
        .json({ success: false, message: "Page name is required" });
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
      "INSERT INTO `25_page_structure` (pagename, page_url, category, sort, status, allotstatus, tab_icon, submenudetails, metatitle, metadescription, metakeywords, metpic, icon_color, createdon, sessionid, hide) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', '', '', '#4f46e5', ?, ?, 0)",
      [
        pagename,
        page_url || (Number(category) === 2 ? "#" : "#"),
        Number(category),
        sort,
        Number(status),
        Number(allotstatus),
        tab_icon,
        submenudetails,
        createdon,
        sessionid,
      ]
    );

    return res.json({
      success: true,
      message: "Page added successfully",
      id: result.insertId,
    });
  } catch (err) {
    console.error("addPageStructure error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/page-structure/:id
export const deletePageStructure = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `25_page_structure` SET hide = 1 WHERE ID = ?", [
      id,
    ]);
    return res.json({ success: true, message: "Page deleted successfully" });
  } catch (err) {
    console.error("deletePageStructure error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/page-structure/reorder
export const reorderPageStructure = async (req, res) => {
  try {
    let items = req.body.items || req.body;
    if (items && !Array.isArray(items) && Array.isArray(items.items)) {
      items = items.items;
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Items array is required" });
    }

    const ids = [];
    const cases = [];
    const params = [];

    for (const it of items) {
      const id = Number(it.id || it.ID);
      const sortVal = String(it.sort ?? "1.00");
      if (!isNaN(id) && id > 0) {
        ids.push(id);
        cases.push("WHEN ID = ? THEN ?");
        params.push(id, sortVal);
      }
    }

    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: "No valid IDs provided" });
    }

    params.push(...ids);
    const sql = `UPDATE \`25_page_structure\` SET sort = CASE ${cases.join(" ")} ELSE sort END WHERE ID IN (${ids.map(() => "?").join(",")})`;
    await pool.query(sql, params);

    return res.json({ success: true, message: "Page order updated successfully", count: ids.length });
  } catch (err) {
    console.error("reorderPageStructure error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/menu-icons
export const getMenuIcons = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM `25_icon_menu` WHERE status = 1 ORDER BY CAST(sort AS DECIMAL(10,1)) ASC",
    );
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
      params,
    );

    const [allRows] = await pool.query(
      "SELECT status FROM `25_icon_menu` WHERE (hide = 0 OR hide IS NULL)",
    );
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
      [
        icon_name,
        icon_class,
        String(sort),
        Number(status),
        sessionid,
        createdon,
      ],
    );

    return res.json({
      success: true,
      message: "Icon created successfully",
      id: result.insertId,
    });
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
      ],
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
    await pool.query(
      "UPDATE `25_icon_menu` SET hide = 1, status = 2 WHERE ID = ?",
      [id],
    );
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
      return res
        .status(400)
        .json({ success: false, message: "No icons selected" });
    }
    if (action === "Delete" || action === "Archive") {
      await pool.query(
        "UPDATE `25_icon_menu` SET status = 2, hide = 1 WHERE ID IN (?)",
        [ids],
      );
      return res.json({
        success: true,
        message: `${ids.length} icon(s) archived successfully`,
      });
    } else if (action === "ON" || action === "Active") {
      await pool.query(
        "UPDATE `25_icon_menu` SET status = 1, hide = 0 WHERE ID IN (?)",
        [ids],
      );
      return res.json({
        success: true,
        message: `${ids.length} icon(s) set to Active`,
      });
    } else if (action === "OFF" || action === "Inactive") {
      await pool.query("UPDATE `25_icon_menu` SET status = 0 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} icon(s) set to Inactive`,
      });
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
      contact,
      email,
      course,
      batchname,
      admission_date,
      admission_type = "Regular",
      total_fee = "0",
      paid_amount = "0",
      counselor_id = "1",
      city = "Delhi",
      state = "Delhi",
    } = req.body;

    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const randPart = String(Math.floor(100000 + Math.random() * 900000));

    // REUSE existing student_id if student already exists in database
    let generatedId = null;

    // 1. Check if an existing student exists with this contact number and has a student_id
    if (contact && String(contact).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE contact = ? AND student_id IS NOT NULL AND TRIM(student_id) != '' ORDER BY ID ASC LIMIT 1",
        [String(contact).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 2. Check if student_id passed from frontend belongs to an existing student in database
    if (!generatedId && student_id && String(student_id).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE student_id = ? AND student_id IS NOT NULL AND TRIM(student_id) != '' LIMIT 1",
        [String(student_id).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 3. Check if an existing student exists with this name and has a student_id
    if (!generatedId && name && String(name).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND student_id IS NOT NULL AND TRIM(student_id) != '' ORDER BY ID ASC LIMIT 1",
        [String(name).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 4. Check if an existing student exists with this email and has a student_id
    if (!generatedId && email && String(email).trim() !== "") {
      const [existing] = await pool.query(
        "SELECT student_id FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM(?)) AND student_id IS NOT NULL AND TRIM(student_id) != '' ORDER BY ID ASC LIMIT 1",
        [String(email).trim()],
      );
      if (existing.length > 0 && existing[0].student_id) {
        generatedId = String(existing[0].student_id).trim();
      }
    }

    // 5. If it's a completely new student and a valid student_id was provided, use it
    if (!generatedId && student_id && String(student_id).trim() !== "") {
      generatedId = String(student_id).trim();
    }

    // 6. Otherwise generate a new ID only for new students
    if (!generatedId) {
      generatedId = `${yy}${mm}${dd}${randPart}`;
    }

    // 7. Harmonize: If this contact exists, make sure all rows for this student share the canonical student_id
    if (contact && String(contact).trim() !== "") {
      await pool.query(
        "UPDATE students SET student_id = ? WHERE contact = ? AND (student_id IS NULL OR student_id = '' OR student_id != ?)",
        [generatedId, String(contact).trim(), generatedId],
      );
    }

    const sessionid = crypto.randomBytes(10).toString("hex");
    const createdon = `${dd}/${mm}/${new Date().getFullYear()}, ${new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

    const [result] = await pool.query(
      `INSERT INTO students (
        student_id, name, contact, email, course, batchname, admission_date,
        admission_type, total_fee, paid_amount, net_fee, counselor_id, city, state,
        status, sessionid, createdon, adminid
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1)`,
      [
        generatedId,
        name || "",
        contact || "",
        email || "",
        course || "",
        batchname || "",
        admission_date || new Date().toISOString().slice(0, 10),
        admission_type,
        total_fee,
        paid_amount,
        total_fee,
        counselor_id,
        city,
        state,
        sessionid,
        createdon,
      ],
    );

    return res.json({
      success: true,
      message: "Admission created successfully",
      id: result.insertId,
      student_id: generatedId,
    });
  } catch (err) {
    console.error("createAdmission error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateAdmission = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      student_id,
      contact,
      email,
      course,
      batchname,
      admission_date,
      admission_type,
      total_fee,
      paid_amount,
      counselor_id,
      city,
      state,
      status,
    } = req.body;

    await pool.query(
      `UPDATE students SET
        name = COALESCE(?, name),
        student_id = COALESCE(?, student_id),
        contact = COALESCE(?, contact),
        email = COALESCE(?, email),
        course = COALESCE(?, course),
        batchname = COALESCE(?, batchname),
        admission_date = COALESCE(?, admission_date),
        admission_type = COALESCE(?, admission_type),
        total_fee = COALESCE(?, total_fee),
        paid_amount = COALESCE(?, paid_amount),
        net_fee = COALESCE(?, net_fee),
        counselor_id = COALESCE(?, counselor_id),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        status = COALESCE(?, status)
      WHERE ID = ?`,
      [
        name,
        student_id,
        contact,
        email,
        course,
        batchname,
        admission_date,
        admission_type,
        total_fee,
        paid_amount,
        total_fee,
        counselor_id,
        city,
        state,
        status !== undefined ? Number(status) : null,
        id,
      ],
    );

    return res.json({
      success: true,
      message: "Admission updated successfully",
    });
  } catch (err) {
    console.error("updateAdmission error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteAdmission = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM students WHERE ID = ?", [id]);
    return res.json({
      success: true,
      message: "Admission deleted successfully",
    });
  } catch (err) {
    console.error("deleteAdmission error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkAdmissionsAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No records selected" });
    }
    if (action === "Delete") {
      await pool.query("DELETE FROM students WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `${ids.length} admission(s) deleted successfully`,
      });
    } else if (action === "ON") {
      await pool.query("UPDATE students SET status = 1 WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `${ids.length} admission(s) set to Active`,
      });
    } else if (action === "OFF") {
      await pool.query("UPDATE students SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `${ids.length} admission(s) set to Inactive`,
      });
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
      ],
    );

    return res.json({
      success: true,
      message: "Enquiry created successfully",
      id: result.insertId,
      enquiry_no,
    });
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
      ],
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
      return res
        .status(400)
        .json({ success: false, message: "No records selected" });
    }
    if (action === "Delete") {
      await pool.query("DELETE FROM enquiries WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `${ids.length} enquiry(s) deleted successfully`,
      });
    } else if (action === "ON") {
      await pool.query("UPDATE enquiries SET status = 1 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} enquiry(s) set to Active`,
      });
    } else if (action === "OFF") {
      await pool.query("UPDATE enquiries SET status = 0 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} enquiry(s) set to Inactive`,
      });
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
      amount,
      payment_mode = "UPI / Online",
      transaction_id = "",
      remarks = "",
      transaction_date = new Date().toISOString().slice(0, 10),
    } = req.body;

    const numAmount = Number(amount);
    if ((!student_id && !student_pk_id) || isNaN(numAmount) || numAmount <= 0) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Valid student identifier and positive amount required",
        });
    }

    // Insert transaction into outstanding_fee
    await pool.query(
      "INSERT INTO outstanding_fee (adminid, student_id, total_fee, paid_amount, transaction_date) VALUES (1, ?, ?, ?, ?)",
      [student_id || student_pk_id, numAmount, numAmount, transaction_date],
    );

    // Fetch existing student to update paid_amount and paymentstatus
    const [rows] = await pool.query(
      "SELECT ID, net_fee, total_fee, paid_amount FROM students WHERE ID = ? OR student_id = ? LIMIT 1",
      [student_pk_id || 0, student_id || ""],
    );

    if (rows && rows.length > 0) {
      const stu = rows[0];
      const newPaid = Number(stu.paid_amount || 0) + numAmount;
      const netFee = Number(stu.net_fee || stu.total_fee || 0);
      const newStatus = newPaid >= netFee ? "Paid" : "Partial";

      await pool.query(
        "UPDATE students SET paid_amount = ?, payment_mode = ?, paymentstatus = ?, transaction_id = COALESCE(NULLIF(?, ''), transaction_id) WHERE ID = ?",
        [newPaid, payment_mode, newStatus, transaction_id, stu.ID],
      );
    } else {
      await pool.query(
        "UPDATE students SET paid_amount = COALESCE(paid_amount, 0) + ?, payment_mode = ?, paymentstatus = 'Paid' WHERE student_id = ? OR ID = ?",
        [numAmount, payment_mode, student_id, student_id],
      );
    }

    return res.json({
      success: true,
      message: "Fee payment recorded successfully",
    });
  } catch (err) {
    console.error("recordFeeReceipt error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateFeeRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const { total_fee, paid_amount, paymentstatus, payment_mode } = req.body;
    await pool.query(
      `UPDATE students SET
        total_fee = COALESCE(?, total_fee),
        paid_amount = COALESCE(?, paid_amount),
        paymentstatus = COALESCE(?, paymentstatus),
        payment_mode = COALESCE(?, payment_mode)
      WHERE ID = ?`,
      [total_fee, paid_amount, paymentstatus, payment_mode, id],
    );
    return res.json({
      success: true,
      message: "Fee record updated successfully",
    });
  } catch (err) {
    console.error("updateFeeRecord error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteFeeRecord = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      "UPDATE students SET paid_amount = 0, paymentstatus = 'Unpaid' WHERE ID = ?",
      [id],
    );
    return res.json({
      success: true,
      message: "Fee record cleared successfully",
    });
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
      ],
    );

    return res.json({
      success: true,
      message: "Lead created successfully",
      id: result.insertId,
    });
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
      ],
    );
    return res.json({ success: true, message: "Lead updated successfully" });
  } catch (err) {
    console.error("updateLead error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLead = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      "UPDATE tech_lead2 SET hide = 1, status = 0 WHERE ID = ?",
      [id],
    );
    return res.json({ success: true, message: "Lead deleted successfully" });
  } catch (err) {
    console.error("deleteLead error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkLeadsAction = async (req, res) => {
  try {
    const { ids, action, owner } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No leads selected" });
    }
    if (action === "Delete") {
      await pool.query(
        "UPDATE tech_lead2 SET hide = 1, status = 0 WHERE ID IN (?)",
        [ids],
      );
      return res.json({
        success: true,
        message: `${ids.length} lead(s) deleted successfully`,
      });
    } else if (action === "ON") {
      await pool.query(
        "UPDATE tech_lead2 SET status = 1, hide = 0 WHERE ID IN (?)",
        [ids],
      );
      return res.json({
        success: true,
        message: `${ids.length} lead(s) marked Active`,
      });
    } else if (action === "OFF") {
      await pool.query("UPDATE tech_lead2 SET status = 0 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} lead(s) marked Inactive`,
      });
    } else if (action === "Assign") {
      if (!owner) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Please select a counselor / owner to assign",
          });
      }
      await pool.query("UPDATE tech_lead2 SET owner = ? WHERE ID IN (?)", [
        owner,
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} lead(s) successfully assigned to ${owner}`,
      });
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
    const { leads } = req.body;
    if (!Array.isArray(leads) || leads.length === 0) {
      return res
        .status(400)
        .json({
          success: false,
          message: "No lead records provided for import",
        });
    }

    let insertedCount = 0;
    const now = new Date();
    const rd = now.toISOString().slice(0, 10);
    const createdon = now.toISOString().slice(0, 19).replace("T", " ");

    for (const lead of leads) {
      if (!lead.name && !lead.contact && !lead.email) continue;
      const sessionid = crypto.randomBytes(10).toString("hex");

      await pool.query(
        `INSERT INTO tech_lead2 (
          name, contact, acontact, email, city, state, utm_source, utm_campaign,
          course, centre, leadstatus, leadsubstage, owner, grade, location_preference,
          course_preparation, preparing_for, fee_budget, location, remarks, verified,
          status, hide, rd, createdon, sessionid, adminid
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, 1)`,
        [
          lead.name || "Imported Lead",
          lead.contact || "",
          lead.acontact || "",
          lead.email || "",
          lead.city || "",
          lead.state || "",
          lead.utm_source || lead.source || "Imported",
          lead.utm_campaign || lead.campaign || "",
          lead.course || "",
          lead.centre || lead.center || "",
          lead.leadstatus || lead.status || "Untouched",
          lead.leadsubstage || "",
          lead.owner || "",
          lead.grade || "",
          lead.location_preference || "",
          lead.course_preparation || "",
          lead.preparing_for || "",
          lead.fee_budget || "",
          lead.location || "",
          lead.remarks || "Imported via LMS bulk import",
          lead.verified !== undefined ? Number(lead.verified) : 1,
          lead.rd || rd,
          lead.createdon || createdon,
          sessionid,
        ],
      );
      insertedCount++;
    }

    return res.json({
      success: true,
      message: `Successfully imported ${insertedCount} leads into database!`,
      count: insertedCount,
    });
  } catch (err) {
    console.error("importLeads error:", err);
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
        permissions || "",
      ],
    );

    return res.json({
      success: true,
      message: "User account created successfully",
      id: result.insertId,
    });
  } catch (err) {
    console.error("createUserAccess error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      pre,
      name,
      contact,
      email,
      designation,
      center,
      role,
      admin,
      status,
      password,
      subject,
      pic,
      permissions,
    } = req.body;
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
      ],
    );
    return res.json({
      success: true,
      message: "User account updated successfully",
    });
  } catch (err) {
    console.error("updateUserAccess error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      "UPDATE `25_admin_sr` SET hide = 1, status = 0 WHERE ID = ?",
      [id],
    );
    return res.json({
      success: true,
      message: "User account deleted successfully",
    });
  } catch (err) {
    console.error("deleteUserAccess error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkUserAccessAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No users selected" });
    }
    if (action === "Delete") {
      await pool.query(
        "UPDATE `25_admin_sr` SET hide = 1, status = 0 WHERE ID IN (?)",
        [ids],
      );
      return res.json({
        success: true,
        message: `${ids.length} user(s) deleted successfully`,
      });
    } else if (action === "ON") {
      await pool.query(
        "UPDATE `25_admin_sr` SET status = 1, hide = 0 WHERE ID IN (?)",
        [ids],
      );
      return res.json({
        success: true,
        message: `${ids.length} user(s) set to Active`,
      });
    } else if (action === "OFF") {
      await pool.query("UPDATE `25_admin_sr` SET status = 0 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} user(s) set to Inactive`,
      });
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
    const timeStr = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    const createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;
    const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;

    const [result] = await pool.query(
      "INSERT INTO branches (branchname, address, assignid, status, sessionid, createdon, adminid, hide) VALUES (?, ?, ?, ?, ?, ?, 1, 0)",
      [
        branchname || "",
        address,
        Number(assignid) || 0,
        Number(status),
        sessionid,
        createdon,
      ],
    );
    return res.json({
      success: true,
      message: "Centre created successfully",
      id: result.insertId,
    });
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
      ],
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
    await pool.query("UPDATE branches SET hide = 1, status = 0 WHERE ID = ?", [
      id,
    ]);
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
      fees = "0",
      status = 1,
      sortorder = 50,
      courses,
    } = req.body;
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const timeStr = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    const createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;

    // Extract names to insert (supporting array `courses`, newline-separated `coursename`, or single `coursename`)
    let namesToInsert = [];
    if (Array.isArray(courses) && courses.length > 0) {
      namesToInsert = courses
        .map((c) => (typeof c === "string" ? c.trim() : c?.coursename?.trim()))
        .filter(Boolean);
    } else if (typeof coursename === "string" && coursename.includes("\n")) {
      namesToInsert = coursename
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (coursename && String(coursename).trim()) {
      namesToInsert = [String(coursename).trim()];
    }

    if (namesToInsert.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Course name is required" });
    }

    if (namesToInsert.length === 1) {
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      const [result] = await pool.query(
        "INSERT INTO course (coursename, fees, status, sortorder, createdon, sessionid, adminid) VALUES (?, ?, ?, ?, ?, ?, 1)",
        [
          namesToInsert[0],
          fees || "0",
          Number(status),
          Number(sortorder),
          createdon,
          sessionid,
        ],
      );
      return res.json({
        success: true,
        message: "Course created successfully",
        id: result.insertId,
      });
    }

    // Bulk insertion: insert each with its unique sessionid and sortorder
    for (let i = 0; i < namesToInsert.length; i++) {
      const name = namesToInsert[i];
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      await pool.query(
        "INSERT INTO course (coursename, fees, status, sortorder, createdon, sessionid, adminid) VALUES (?, ?, ?, ?, ?, ?, 1)",
        [
          name,
          fees || "0",
          Number(status),
          Number(sortorder),
          createdon,
          sessionid,
        ],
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
    const { coursename, fees, status, sortorder } = req.body;
    await pool.query(
      "UPDATE course SET coursename = COALESCE(?, coursename), fees = COALESCE(?, fees), status = COALESCE(?, status), sortorder = COALESCE(?, sortorder) WHERE ID = ?",
      [
        coursename,
        fees,
        status !== undefined ? Number(status) : null,
        sortorder !== undefined ? Number(sortorder) : null,
        id,
      ],
    );
    return res.json({ success: true, message: "Course updated successfully" });
  } catch (err) {
    console.error("updateCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM course WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Course deleted successfully" });
  } catch (err) {
    console.error("deleteCourse error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Batches
export const createBatch = async (req, res) => {
  try {
    const {
      batchname,
      batches,
      package: rawPackage = "",
      course = 0,
      fees = "0",
      faculty = "",
      center_name = "",
      batch_type = "Online Batch",
      year = "2026-27",
      sortorder = 1,
      status = 1,
    } = req.body;

    let resolvedCourseId = Number(course) || 0;
    let resolvedPackage = rawPackage ? String(rawPackage).trim() : "";
    if (resolvedPackage && !resolvedCourseId) {
      const [cRows] = await pool.query("SELECT ID, coursename FROM course WHERE coursename = ? LIMIT 1", [resolvedPackage]);
      if (cRows.length > 0) resolvedCourseId = cRows[0].ID;
    } else if (resolvedCourseId && !resolvedPackage) {
      const [cRows] = await pool.query("SELECT ID, coursename FROM course WHERE ID = ? LIMIT 1", [resolvedCourseId]);
      if (cRows.length > 0) resolvedPackage = cRows[0].coursename;
    }

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const timeStr = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;

    // Support bulk creation if batches array or multiline batchname is provided
    let namesToInsert = [];
    if (Array.isArray(batches) && batches.length > 0) {
      namesToInsert = batches
        .map((b) => (typeof b === "string" ? b.trim() : b?.batchname?.trim()))
        .filter(Boolean);
    } else if (typeof batchname === "string" && batchname.includes("\n")) {
      namesToInsert = batchname
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (batchname && batchname.trim()) {
      namesToInsert = [batchname.trim()];
    }

    if (namesToInsert.length === 0) {
      return res.status(400).json({ success: false, message: "Batch name is required" });
    }

    let lastInsertId = null;
    for (let i = 0; i < namesToInsert.length; i++) {
      const bName = namesToInsert[i];
      const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;
      const order = Number(sortorder) + i;

      const [result] = await pool.query(
        `INSERT INTO batches (
          batchname, package, course, fees, faculty, center_name, batch_type,
          year, sortorder, status, createdon, sessionid, adminid, batch_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          bName,
          resolvedPackage,
          resolvedCourseId,
          fees || "0",
          faculty || "",
          center_name || "",
          batch_type || "Online Batch",
          year || "2026-27",
          order,
          Number(status),
          createdon,
          sessionid,
          bName,
        ],
      );
      lastInsertId = result.insertId;
    }

    return res.json({
      success: true,
      message: `${namesToInsert.length} batch(es) created successfully`,
      id: lastInsertId,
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
      package: rawPackage,
      course,
      fees,
      faculty,
      center_name,
      batch_type,
      year,
      sortorder,
      status,
    } = req.body;

    let resolvedCourseId = course !== undefined ? (Number(course) || 0) : null;
    let resolvedPackage = rawPackage !== undefined ? String(rawPackage).trim() : null;

    if (resolvedPackage && resolvedCourseId === null) {
      const [cRows] = await pool.query("SELECT ID, coursename FROM course WHERE coursename = ? LIMIT 1", [resolvedPackage]);
      if (cRows.length > 0) resolvedCourseId = cRows[0].ID;
    } else if (resolvedCourseId && resolvedPackage === null) {
      const [cRows] = await pool.query("SELECT ID, coursename FROM course WHERE ID = ? LIMIT 1", [resolvedCourseId]);
      if (cRows.length > 0) resolvedPackage = cRows[0].coursename;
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
        status = COALESCE(?, status)
      WHERE ID = ?`,
      [
        batchname !== undefined ? batchname : null,
        resolvedPackage !== null ? resolvedPackage : null,
        resolvedCourseId !== null ? resolvedCourseId : null,
        fees !== undefined ? fees : null,
        faculty !== undefined ? faculty : null,
        center_name !== undefined ? center_name : null,
        batch_type !== undefined ? batch_type : null,
        year !== undefined ? year : null,
        sortorder !== undefined ? Number(sortorder) : null,
        status !== undefined ? Number(status) : null,
        id,
      ],
    );
    return res.json({ success: true, message: "Batch updated successfully" });
  } catch (err) {
    console.error("updateBatch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteBatch = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM batches WHERE ID = ?", [id]);
    return res.json({ success: true, message: "Batch deleted successfully" });
  } catch (err) {
    console.error("deleteBatch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const bulkBatchesAction = async (req, res) => {
  try {
    const { ids, action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No batches selected" });
    }
    if (action === "Delete") {
      await pool.query("DELETE FROM batches WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} batch(es) deleted successfully` });
    } else if (action === "Active" || action === 1) {
      await pool.query("UPDATE batches SET status = 1 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} batch(es) set to Active` });
    } else if (action === "Inactive" || action === 0) {
      await pool.query("UPDATE batches SET status = 0 WHERE ID IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} batch(es) set to Inactive` });
    }
    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("bulkBatchesAction error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/settings/batches/:id/report - Detailed Enrolled Students & Fee Report
export const getBatchStudentsReport = async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch batch details
    const [batches] = await pool.query(
      `SELECT b.*, c.coursename 
       FROM batches b 
       LEFT JOIN course c ON (b.course = c.ID OR b.package = c.coursename)
       WHERE b.ID = ?`,
      [id]
    );

    if (batches.length === 0) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }

    const batch = batches[0];

    // Fetch all students enrolled in this batch
    const [students] = await pool.query(
      `SELECT 
         s.ID, s.student_id, s.name, s.email, s.contact, s.acontact,
         s.gender, s.city, s.state, s.course, s.batchid, s.batchname,
         s.admission_date, s.createdon, s.paymentstatus, s.payment_mode,
         s.transaction_id, s.status, s.remarks,
         COALESCE(NULLIF(s.total_fee, ''), '0') as total_fee,
         COALESCE(NULLIF(s.discount, ''), '0') as discount,
         COALESCE(NULLIF(s.net_fee, ''), NULLIF(s.total_fee, ''), '0') as net_fee,
         COALESCE(NULLIF(s.paid_amount, ''), '0') as paid_amount,
         b.branchname
       FROM students s
       LEFT JOIN branches b ON s.branchid = b.ID
       WHERE (s.batchid = ? OR s.batchname = ?) AND (s.status = 1 OR s.status IS NULL)
       ORDER BY s.ID DESC`,
      [id, batch.batchname]
    );

    let totalExpected = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    const studentRows = students.map((s) => {
      const net = parseFloat(s.net_fee) || parseFloat(s.total_fee) || 0;
      const paid = parseFloat(s.paid_amount) || 0;
      const outstanding = Math.max(0, net - paid);

      totalExpected += net;
      totalReceived += paid;
      totalOutstanding += outstanding;

      let computedStatus = s.paymentstatus;
      if (!computedStatus || computedStatus === "0") {
        if (outstanding === 0 && paid > 0) computedStatus = "Paid";
        else if (paid > 0 && outstanding > 0) computedStatus = "Partial";
        else computedStatus = "Unpaid";
      }

      if (computedStatus === "Paid" || outstanding === 0) paidCount++;
      else if (computedStatus === "Partial" || (paid > 0 && outstanding > 0)) partialCount++;
      else unpaidCount++;

      return {
        ...s,
        net_fee: net,
        paid_amount: paid,
        outstanding,
        computedStatus,
      };
    });

    const totalStudents = studentRows.length;
    const collectionRate = totalExpected > 0 
      ? Math.round((totalReceived / totalExpected) * 100) 
      : 0;

    // Fetch payments log for students in this batch
    let recentPayments = [];
    try {
      const [payments] = await pool.query(
        `SELECT p.id, p.student_id, p.payment_amount, p.payment_mode, p.transaction_id, p.payment_date, p.status,
                s.name as student_name, s.email as student_email
         FROM student_payments p
         JOIN students s ON (p.student_id = s.ID OR p.student_id = s.student_id)
         WHERE (s.batchid = ? OR s.batchname = ?)
         ORDER BY p.id DESC LIMIT 25`,
        [id, batch.batchname]
      );
      recentPayments = payments || [];
    } catch (_pErr) {
      recentPayments = [];
    }

    // Fetch classes and attendance for this batch
    let batchClasses = [];
    try {
      const [allOnlineClasses] = await pool.query(
        "SELECT * FROM online_classes ORDER BY startdate DESC, ID DESC"
      );
      const bNameLower = (batch.batchname || "").toLowerCase().trim();
      const bIdStr = String(batch.ID);
      batchClasses = (allOnlineClasses || []).filter((c) => {
        const listStr = (c.batchlist || "").toLowerCase();
        return listStr === bNameLower || listStr.includes(bNameLower) || listStr === bIdStr;
      });
    } catch (_cErr) {
      console.warn("Error fetching online_classes:", _cErr.message);
      batchClasses = [];
    }

    // Fetch attendance records from lms_attendance for this batch
    let batchAttendance = [];
    try {
      const [att] = await pool.query(
        `SELECT a.*, s.name as student_full_name, s.student_id as student_code
         FROM lms_attendance a
         LEFT JOIN students s ON (a.student_id = s.ID OR a.student_id = s.student_id)
         WHERE a.batch_id = ? OR a.batch_id = ?
         ORDER BY a.class_date DESC, a.id DESC`,
        [id, batch.ID]
      );
      batchAttendance = att || [];
    } catch (_aErr) {
      console.warn("Error fetching lms_attendance:", _aErr.message);
      batchAttendance = [];
    }

    const todayStr = new Date().toISOString().split("T")[0];

    // Process each class with attendance statistics
    const processedClasses = batchClasses.map((oc) => {
      const cDate = oc.startdate
        ? typeof oc.startdate === "string"
          ? oc.startdate.split("T")[0]
          : new Date(oc.startdate).toISOString().split("T")[0]
        : "";

      // Match attendance rows by class_id OR matching class_date
      const classAtt = batchAttendance.filter((a) => {
        if (a.class_id && Number(a.class_id) === Number(oc.ID)) return true;
        if (!a.class_id && a.class_date) {
          const aDate =
            typeof a.class_date === "string"
              ? a.class_date.split("T")[0]
              : new Date(a.class_date).toISOString().split("T")[0];
          return aDate === cDate;
        }
        return false;
      });

      const isCompleted = (oc.classstatus || "").toLowerCase() === "completed";
      const isLive = (oc.classstatus || "").toLowerCase() === "live";
      const datePassed = cDate && cDate <= todayStr;
      const hasAttendance = classAtt.length > 0;
      const isTaken = isCompleted || isLive || datePassed || hasAttendance;

      const presentStudents = classAtt.filter((a) => a.status === "Present");
      const absentStudents = classAtt.filter((a) => a.status === "Absent");
      const lateStudents = classAtt.filter((a) => a.status === "Late");

      // Build full student roster for this class
      const roster = studentRows.map((st) => {
        const attRec = classAtt.find(
          (a) =>
            Number(a.student_id) === Number(st.ID) ||
            String(a.student_id) === String(st.student_id)
        );
        return {
          student_id: st.ID,
          student_code: st.student_id || `#${st.ID}`,
          name: st.name,
          email: st.email,
          contact: st.contact,
          status: attRec ? attRec.status : (isTaken ? "Unmarked" : "Pending"),
          remarks: attRec?.remarks || "",
          marked_by: attRec?.marked_by || oc.faculty || batch.faculty || "Faculty Assigned",
        };
      });

      const presentCount = presentStudents.length;
      const absentCount = absentStudents.length;
      const lateCount = lateStudents.length;
      const totalEnrolled = studentRows.length;
      const attendanceRate =
        totalEnrolled > 0
          ? Math.round((presentCount / totalEnrolled) * 100)
          : 0;

      return {
        ...oc,
        class_date: cDate,
        is_taken: isTaken,
        present_count: presentCount,
        absent_count: absentCount,
        late_count: lateCount,
        total_enrolled: totalEnrolled,
        attendance_rate: attendanceRate,
        roster,
      };
    });

    // Also include any standalone attendance dates that do not correspond to an existing online_class
    const coveredDates = new Set(processedClasses.map((c) => c.class_date).filter(Boolean));
    const coveredClassIds = new Set(processedClasses.map((c) => Number(c.ID)));

    const unlinkedAtt = batchAttendance.filter((a) => {
      if (a.class_id && coveredClassIds.has(Number(a.class_id))) return false;
      const aDate = a.class_date
        ? typeof a.class_date === "string"
          ? a.class_date.split("T")[0]
          : new Date(a.class_date).toISOString().split("T")[0]
        : "";
      if (aDate && coveredDates.has(aDate)) return false;
      return true;
    });

    const unlinkedByDate = {};
    unlinkedAtt.forEach((a) => {
      const dStr = a.class_date
        ? typeof a.class_date === "string"
          ? a.class_date.split("T")[0]
          : new Date(a.class_date).toISOString().split("T")[0]
        : todayStr;
      if (!unlinkedByDate[dStr]) unlinkedByDate[dStr] = [];
      unlinkedByDate[dStr].push(a);
    });

    Object.entries(unlinkedByDate).forEach(([dStr, attGroup], uIdx) => {
      const present = attGroup.filter((a) => a.status === "Present");
      const absent = attGroup.filter((a) => a.status === "Absent");
      const late = attGroup.filter((a) => a.status === "Late");
      const roster = studentRows.map((st) => {
        const att = attGroup.find(
          (a) =>
            Number(a.student_id) === Number(st.ID) ||
            String(a.student_id) === String(st.student_id)
        );
        return {
          student_id: st.ID,
          student_code: st.student_id || `#${st.ID}`,
          name: st.name,
          email: st.email,
          contact: st.contact,
          status: att ? att.status : "Unmarked",
          remarks: att?.remarks || "",
          marked_by: att?.marked_by || batch.faculty || "Faculty Assigned",
        };
      });
      processedClasses.push({
        ID: `session-${dStr}-${uIdx}`,
        classname: "Classroom Lecture / Session",
        batchlist: batch.batchname,
        startdate: dStr,
        class_date: dStr,
        starttime: "10:00 AM",
        endtime: "12:00 PM",
        faculty: batch.faculty || "Faculty Assigned",
        classstatus: "Completed",
        is_taken: true,
        present_count: present.length,
        absent_count: absent.length,
        late_count: late.length,
        total_enrolled: studentRows.length,
        attendance_rate:
          studentRows.length > 0
            ? Math.round((present.length / studentRows.length) * 100)
            : 100,
        roster,
      });
    });

    // Sort classes chronologically descending (latest class first)
    processedClasses.sort((a, b) => {
      const dateA = a.class_date || a.startdate || "";
      const dateB = b.class_date || b.startdate || "";
      return dateB.localeCompare(dateA);
    });

    // Compute classes metrics
    const totalClasses = processedClasses.length;
    const classesTakenList = processedClasses.filter((c) => c.is_taken);
    const classesTaken = classesTakenList.length;
    const upcomingClasses = processedClasses.filter((c) => !c.is_taken).length;

    let totalPresentSum = 0;
    classesTakenList.forEach((c) => {
      totalPresentSum += c.present_count || 0;
    });

    const avgAttendancePerClass =
      classesTaken > 0 ? (totalPresentSum / classesTaken).toFixed(1) : 0;
    const possibleAttendances = classesTaken * totalStudents;
    const overallAttendanceRate =
      possibleAttendances > 0
        ? Math.round((totalPresentSum / possibleAttendances) * 100)
        : 0;

    const classesStats = {
      totalClasses,
      classesTaken,
      upcomingClasses,
      avgAttendancePerClass: Number(avgAttendancePerClass),
      overallAttendanceRate,
      totalPresentSum,
    };

    // Attach student attendance breakdown to each student row
    const enrichedStudentRows = studentRows.map((st) => {
      let attendedCount = 0;
      let absentCount = 0;
      let lateCount = 0;

      classesTakenList.forEach((c) => {
        const rec = c.roster?.find(
          (r) =>
            Number(r.student_id) === Number(st.ID) ||
            String(r.student_code) === String(st.student_id)
        );
        if (rec?.status === "Present") attendedCount++;
        else if (rec?.status === "Absent") absentCount++;
        else if (rec?.status === "Late") {
          attendedCount++;
          lateCount++;
        }
      });

      const attRate =
        classesTaken > 0
          ? Math.round((attendedCount / classesTaken) * 100)
          : 100;

      return {
        ...st,
        classes_attended: attendedCount,
        classes_absent: absentCount,
        classes_late: lateCount,
        total_classes_taken: classesTaken,
        attendance_rate: attRate,
      };
    });

    return res.json({
      success: true,
      batch,
      stats: {
        totalStudents,
        totalExpected,
        totalReceived,
        totalOutstanding,
        collectionRate,
        paidCount,
        partialCount,
        unpaidCount,
        classesTaken,
        totalClasses,
        overallAttendanceRate,
        avgAttendancePerClass: Number(avgAttendancePerClass),
      },
      classesStats,
      classes: processedClasses,
      students: enrichedStudentRows,
      recentPayments,
    });
  } catch (err) {
    console.error("getBatchStudentsReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/settings/courses/:id/report - Detailed Course Analytics, Associated Batches, Enrolled Students & Curriculum
export const getCourseReport = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Fetch course details
    const [courses] = await pool.query(
      `SELECT * FROM course WHERE ID = ?`,
      [id]
    );

    if (courses.length === 0) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    const course = courses[0];
    const courseName = course.coursename || "";

    // 2. Fetch all batches under this course
    const [batches] = await pool.query(
      `SELECT b.*,
         (SELECT COUNT(*) FROM students s WHERE (s.batchid = b.ID OR s.batchname = b.batchname) AND (s.status = 1 OR s.status IS NULL)) as student_count,
         COALESCE((SELECT SUM(COALESCE(NULLIF(s.paid_amount, ''), '0')) FROM students s WHERE (s.batchid = b.ID OR s.batchname = b.batchname) AND (s.status = 1 OR s.status IS NULL)), 0) as total_received,
         COALESCE((SELECT SUM(COALESCE(NULLIF(s.net_fee, ''), NULLIF(s.total_fee, ''), '0')) FROM students s WHERE (s.batchid = b.ID OR s.batchname = b.batchname) AND (s.status = 1 OR s.status IS NULL)), 0) as total_expected
       FROM batches b
       WHERE b.course = ? OR b.package = ? OR b.package LIKE ? OR b.course = ?
       ORDER BY b.ID DESC`,
      [id, courseName, `%${courseName}%`, courseName]
    );

    // 3. Fetch all students enrolled in this course (either direct course match or via its batches)
    const batchIds = batches.map((b) => b.ID);
    const batchNames = batches.map((b) => b.batchname).filter(Boolean);

    let students = [];
    if (batchIds.length > 0) {
      const [stuRows] = await pool.query(
        `SELECT 
           s.ID, s.student_id, s.name, s.email, s.contact, s.acontact,
           s.gender, s.city, s.state, s.course, s.batchid, s.batchname,
           s.admission_date, s.createdon, s.paymentstatus, s.payment_mode,
           s.transaction_id, s.status, s.remarks,
           COALESCE(NULLIF(s.total_fee, ''), '0') as total_fee,
           COALESCE(NULLIF(s.discount, ''), '0') as discount,
           COALESCE(NULLIF(s.net_fee, ''), NULLIF(s.total_fee, ''), '0') as net_fee,
           COALESCE(NULLIF(s.paid_amount, ''), '0') as paid_amount,
           br.branchname
         FROM students s
         LEFT JOIN branches br ON s.branchid = br.ID
         WHERE (s.course = ? OR s.course = ? OR s.batchid IN (?) OR s.batchname IN (?))
           AND (s.status = 1 OR s.status IS NULL)
         ORDER BY s.ID DESC`,
        [id, courseName, batchIds, batchNames]
      );
      students = stuRows || [];
    } else {
      const [stuRows] = await pool.query(
        `SELECT 
           s.ID, s.student_id, s.name, s.email, s.contact, s.acontact,
           s.gender, s.city, s.state, s.course, s.batchid, s.batchname,
           s.admission_date, s.createdon, s.paymentstatus, s.payment_mode,
           s.transaction_id, s.status, s.remarks,
           COALESCE(NULLIF(s.total_fee, ''), '0') as total_fee,
           COALESCE(NULLIF(s.discount, ''), '0') as discount,
           COALESCE(NULLIF(s.net_fee, ''), NULLIF(s.total_fee, ''), '0') as net_fee,
           COALESCE(NULLIF(s.paid_amount, ''), '0') as paid_amount,
           br.branchname
         FROM students s
         LEFT JOIN branches br ON s.branchid = br.ID
         WHERE (s.course = ? OR s.course = ?)
           AND (s.status = 1 OR s.status IS NULL)
         ORDER BY s.ID DESC`,
        [id, courseName]
      );
      students = stuRows || [];
    }

    let totalExpected = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    const studentRows = students.map((s) => {
      const net = parseFloat(s.net_fee) || parseFloat(s.total_fee) || parseFloat(course.fees) || 0;
      const paid = parseFloat(s.paid_amount) || 0;
      const outstanding = Math.max(0, net - paid);

      totalExpected += net;
      totalReceived += paid;
      totalOutstanding += outstanding;

      let computedStatus = s.paymentstatus;
      if (!computedStatus || computedStatus === "0") {
        if (outstanding === 0 && paid > 0) computedStatus = "Paid";
        else if (paid > 0 && outstanding > 0) computedStatus = "Partial";
        else computedStatus = "Unpaid";
      }

      if (computedStatus === "Paid" || outstanding === 0) paidCount++;
      else if (computedStatus === "Partial" || (paid > 0 && outstanding > 0)) partialCount++;
      else unpaidCount++;

      return {
        ...s,
        net_fee: net,
        paid_amount: paid,
        outstanding,
        computedStatus,
      };
    });

    const totalStudents = studentRows.length;
    const collectionRate =
      totalExpected > 0 ? Math.round((totalReceived / totalExpected) * 100) : 0;

    const activeBatchesCount = batches.filter((b) => Number(b.status) === 1).length;

    // 4. Curriculum Modules logic tailored for coaching programs
    const modules = [
      {
        code: "MOD-01",
        title: "Freehand Sketching & Perspective Drawing",
        duration: "30 Hours",
        topics_count: 8,
        description: "1-Point, 2-Point & 3-Point perspective, human figures, light and shade, drapery rendering.",
        status: "Active",
      },
      {
        code: "MOD-02",
        title: "Design Aptitude Test (DAT) & Creative Thinking",
        duration: "45 Hours",
        topics_count: 12,
        description: "Lateral thinking, visual perception, futuristic problem solving, visual puns and storytelling.",
        status: "Active",
      },
      {
        code: "MOD-03",
        title: "General Ability Test (GAT) & Reasoning",
        duration: "40 Hours",
        topics_count: 10,
        description: "Quantitative aptitude, analytical reasoning, English communication & general awareness.",
        status: "Active",
      },
      {
        code: "MOD-04",
        title: "Material Handling & 3D Prototyping",
        duration: "25 Hours",
        topics_count: 6,
        description: "Clay, wire, paper origami, thermocol, composite craft model making with time limits.",
        status: "Upcoming",
      },
      {
        code: "MOD-05",
        title: "Portfolio Development & Studio Test",
        duration: "35 Hours",
        topics_count: 8,
        description: "Original artworks compilation, personal design style, interview simulation & mock panel viva.",
        status: "Upcoming",
      },
    ];

    // 5. Recent Payments
    let recentPayments = [];
    if (studentRows.length > 0) {
      try {
        const studentIds = studentRows.map((s) => s.ID);
        const [payments] = await pool.query(
          `SELECT p.id, p.student_id, p.payment_amount, p.payment_mode, p.transaction_id, p.payment_date, p.status,
                  s.name as student_name, s.email as student_email
           FROM student_payments p
           JOIN students s ON (p.student_id = s.ID OR p.student_id = s.student_id)
           WHERE s.ID IN (?)
           ORDER BY p.id DESC LIMIT 25`,
          [studentIds]
        );
        recentPayments = payments || [];
      } catch (_pErr) {
        recentPayments = [];
      }
    }

    return res.json({
      success: true,
      course,
      batches,
      students: studentRows,
      modules,
      recentPayments,
      stats: {
        totalStudents,
        totalBatches: batches.length,
        activeBatchesCount,
        totalExpected,
        totalReceived,
        totalOutstanding,
        collectionRate,
        paidCount,
        partialCount,
        unpaidCount,
      },
    });
  } catch (err) {
    console.error("getCourseReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/students/:id/report - Comprehensive 360° Student Report
export const getStudentReport = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Fetch student primary details
    const [students] = await pool.query(
      `SELECT s.*, b.branchname 
       FROM students s 
       LEFT JOIN branches b ON s.branchid = b.ID 
       WHERE s.ID = ? OR s.student_id = ?`,
      [id, id]
    );

    if (students.length === 0) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }

    const student = students[0];
    const studentDbId = student.ID;
    const studentCode = student.student_id || `STU-${studentDbId}`;
    const studentContact = student.contact || "";
    const studentEmail = student.email || "";

    // 2. Fetch all batches & courses this student has purchased/enrolled in
    let siblingStudentRows = [];
    try {
      const [sib] = await pool.query(
        `SELECT s.ID, s.course, s.batchid, s.batchname, s.admission_date, s.createdon,
                s.total_fee, s.discount, s.net_fee, s.paid_amount, s.paymentstatus, s.status,
                s.branchid, s.transaction_id, s.payment_mode, br.branchname
         FROM students s
         LEFT JOIN branches br ON s.branchid = br.ID
         WHERE (s.ID = ? OR (s.contact = ? AND s.contact != '') OR (s.email = ? AND s.email != '') OR (s.student_id = ? AND s.student_id != ''))
         ORDER BY s.ID DESC`,
        [studentDbId, studentContact, studentEmail, studentCode]
      );
      siblingStudentRows = sib && sib.length > 0 ? sib : [student];
    } catch {
      siblingStudentRows = [student];
    }

    const enrolledBatchIds = new Set();
    const enrolledBatchNames = new Set();
    const enrolledCourseNames = new Set();

    siblingStudentRows.forEach((r) => {
      if (r.batchid) enrolledBatchIds.add(Number(r.batchid));
      if (r.batchname) enrolledBatchNames.add(r.batchname.trim());
      if (r.course) enrolledCourseNames.add(r.course.trim());
    });
    if (student.batchid) enrolledBatchIds.add(Number(student.batchid));
    if (student.batchname) enrolledBatchNames.add(student.batchname.trim());
    if (student.course) enrolledCourseNames.add(student.course.trim());

    let dbBatches = [];
    const bIdArr = Array.from(enrolledBatchIds);
    const bNameArr = Array.from(enrolledBatchNames);
    const cNameArr = Array.from(enrolledCourseNames);

    if (bIdArr.length > 0 || bNameArr.length > 0 || cNameArr.length > 0) {
      try {
        const [batchList] = await pool.query(
          `SELECT b.*, c.coursename
           FROM batches b
           LEFT JOIN course c ON (b.course = c.ID OR b.package = c.coursename)
           WHERE b.ID IN (?) OR b.batchname IN (?)
           ORDER BY b.ID DESC`,
          [
            bIdArr.length > 0 ? bIdArr : [-1],
            bNameArr.length > 0 ? bNameArr : ["__NONE__"],
          ]
        );
        dbBatches = batchList || [];
      } catch {
        dbBatches = [];
      }
    }

    // Map all student enrolled batches directly from sibling enrollment records
    const enrolledBatches = [];
    const seenBatchKeys = new Set();

    for (const sib of siblingStudentRows) {
      const bKey = `${sib.batchid || ""}-${(sib.batchname || "").toLowerCase()}-${(sib.course || "").toLowerCase()}`;
      if (seenBatchKeys.has(bKey)) continue;
      seenBatchKeys.add(bKey);

      const matchedBatch = dbBatches.find(
        (b) =>
          (sib.batchid && Number(b.ID) === Number(sib.batchid)) ||
          (sib.batchname && b.batchname && b.batchname.trim().toLowerCase() === sib.batchname.trim().toLowerCase())
      );

      const fee = parseFloat(sib.total_fee) || 0;
      const disc = parseFloat(sib.discount) || 0;
      const net = parseFloat(sib.net_fee) || Math.max(0, fee - disc);
      const paid = parseFloat(sib.paid_amount) || 0;
      const due = Math.max(0, net - paid);

      enrolledBatches.push({
        ID: matchedBatch ? matchedBatch.ID : sib.batchid || sib.ID,
        batchname: matchedBatch?.batchname || sib.batchname || "General Batch",
        coursename: matchedBatch?.coursename || matchedBatch?.package || sib.course || "Main Course",
        faculty: matchedBatch?.faculty || matchedBatch?.facultyname || "Faculty Mentor",
        center_name: matchedBatch?.center_name || sib.branchname || student.branchname || "Main Campus",
        batch_type: matchedBatch?.batch_type || "Regular Batch",
        year: matchedBatch?.year || "2026-27",
        timings: matchedBatch?.timings || "Regular Slot",
        status: matchedBatch?.status !== undefined ? matchedBatch.status : sib.status ?? 1,
        total_fee: fee,
        net_fee: net,
        paid_amount: paid,
        outstanding: due,
        paymentstatus: due === 0 && paid > 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid",
      });
    }

    if (enrolledBatches.length === 0 && (student.batchname || student.course)) {
      enrolledBatches.push({
        ID: student.batchid || 1,
        batchname: student.batchname || "Main Batch",
        coursename: student.course || "Main Course",
        faculty: "Faculty Mentor",
        center_name: student.branchname || "Head Office",
        batch_type: "Regular Batch",
        year: "2026-27",
        timings: "Regular Slot",
        status: 1,
        total_fee: parseFloat(student.total_fee) || 0,
        net_fee: parseFloat(student.net_fee) || parseFloat(student.total_fee) || 0,
        paid_amount: parseFloat(student.paid_amount) || 0,
        outstanding: Math.max(0, (parseFloat(student.net_fee) || parseFloat(student.total_fee) || 0) - (parseFloat(student.paid_amount) || 0)),
        paymentstatus: "Pending",
      });
    }

    // 3. Fetch all classes for the student's batches
    let studentClasses = [];
    try {
      const [allOnlineClasses] = await pool.query(
        "SELECT * FROM online_classes ORDER BY startdate DESC, ID DESC LIMIT 200"
      );
      const targetBatchNames = enrolledBatches.map((b) => (b.batchname || "").toLowerCase().trim()).filter(Boolean);
      const targetBatchIds = enrolledBatches.map((b) => String(b.ID));

      studentClasses = (allOnlineClasses || []).filter((c) => {
        const listStr = (c.batchlist || "").toLowerCase();
        return (
          targetBatchNames.some((bn) => listStr.includes(bn)) ||
          targetBatchIds.some((bid) => listStr === bid || listStr.includes(bid)) ||
          targetBatchNames.length === 0
        );
      });
    } catch {
      studentClasses = [];
    }

    // 4. Fetch all attendance entries for this student from lms_attendance
    let studentAttendance = [];
    try {
      const [attRows] = await pool.query(
        `SELECT a.* FROM lms_attendance a
         WHERE a.student_id = ? OR a.student_id = ?
         ORDER BY a.class_date DESC, a.id DESC`,
        [studentDbId, studentCode]
      );
      studentAttendance = attRows || [];
    } catch {
      studentAttendance = [];
    }

    const todayStr = new Date().toISOString().split("T")[0];
    let classesAttended = 0;
    let classesAbsent = 0;
    let classesLate = 0;
    let classesTaken = 0;

    const processedClasses = studentClasses.map((c) => {
      const cDate = c.startdate
        ? typeof c.startdate === "string"
          ? c.startdate.split("T")[0]
          : new Date(c.startdate).toISOString().split("T")[0]
        : "";

      const att = studentAttendance.find((a) => {
        if (a.class_id && Number(a.class_id) === Number(c.ID)) return true;
        if (!a.class_id && a.class_date) {
          const aDate =
            typeof a.class_date === "string"
              ? a.class_date.split("T")[0]
              : new Date(a.class_date).toISOString().split("T")[0];
          return aDate === cDate;
        }
        return false;
      });

      const isCompleted = (c.classstatus || "").toLowerCase() === "completed";
      const isLive = (c.classstatus || "").toLowerCase() === "live";
      const isPassed = cDate && cDate <= todayStr;
      const isConducted = isCompleted || isLive || isPassed || Boolean(att);

      let attendanceStatus = "Upcoming";
      if (att) {
        attendanceStatus = att.status || "Present";
      } else if (isConducted) {
        attendanceStatus = "Absent";
      }

      if (isConducted) {
        classesTaken++;
        if (attendanceStatus === "Present") classesAttended++;
        else if (attendanceStatus === "Late") {
          classesAttended++;
          classesLate++;
        } else if (attendanceStatus === "Absent") classesAbsent++;
      }

      return {
        ID: c.ID,
        classname: c.classname || `Lecture #${c.ID}`,
        topic: c.topic || "Core Curriculum Topic",
        faculty: c.faculty || c.facultyname || "Faculty Assigned",
        class_date: c.class_date || cDate || "—",
        sessiontime: c.sessiontime || c.time || "Regular Slot",
        meeting_url: c.meeting_url || c.zoom_url || "",
        classstatus: c.classstatus || (isConducted ? "Completed" : "Scheduled"),
        isConducted,
        attendanceStatus,
        remarks: att?.remarks || "",
      };
    });

    const attendanceRate =
      classesTaken > 0 ? Math.round((classesAttended / classesTaken) * 100) : 100;

    // Attach batch-specific attendance metrics to enrolledBatches
    enrolledBatches.forEach((b) => {
      const bName = (b.batchname || "").toLowerCase().trim();
      const bId = String(b.ID);
      const bClasses = processedClasses.filter((c) => {
        const listStr = (c.batchlist || "").toLowerCase();
        return listStr.includes(bName) || listStr === bId || (c.batch_id && String(c.batch_id) === bId);
      });
      const bTaken = bClasses.filter((c) => c.isConducted).length;
      const bAttended = bClasses.filter((c) => c.isConducted && (c.attendanceStatus === "Present" || c.attendanceStatus === "Late")).length;
      const bAbsent = bClasses.filter((c) => c.isConducted && c.attendanceStatus === "Absent").length;
      b.classes_taken = bTaken;
      b.classes_attended = bAttended;
      b.classes_absent = bAbsent;
      b.attendance_rate = bTaken > 0 ? Math.round((bAttended / bTaken) * 100) : 100;
    });

    // 5. Financial statistics aggregated across ALL student enrollments (multi-course aware)
    let aggregatedTotalFee = 0;
    let aggregatedDiscount = 0;
    let aggregatedNetFee = 0;
    let aggregatedPaidAmount = 0;

    const courseBreakdown = [];

    for (const sib of siblingStudentRows) {
      let rowFee = parseFloat(sib.total_fee) || 0;
      const rowDisc = parseFloat(sib.discount) || 0;

      // If total_fee is 0, check course catalog for standard fees
      if (rowFee === 0 && sib.course) {
        try {
          const [cRows] = await pool.query(
            "SELECT fees FROM `course` WHERE coursename = ? OR ID = ? LIMIT 1",
            [sib.course, sib.course]
          );
          if (cRows && cRows.length > 0 && parseFloat(cRows[0].fees) > 0) {
            rowFee = parseFloat(cRows[0].fees);
          }
        } catch {
          // ignore
        }
      }

      const rowNet = parseFloat(sib.net_fee) || Math.max(0, rowFee - rowDisc);
      const rowPaid = parseFloat(sib.paid_amount) || 0;
      const rowDue = Math.max(0, rowNet - rowPaid);

      aggregatedTotalFee += rowFee;
      aggregatedDiscount += rowDisc;
      aggregatedNetFee += rowNet;
      aggregatedPaidAmount += rowPaid;

      let rowStatus = "Unpaid";
      if (rowNet > 0 && rowPaid >= rowNet) rowStatus = "Paid";
      else if (rowPaid > 0 && rowDue > 0) rowStatus = "Partial";
      else if (rowNet === 0 && rowPaid === 0) rowStatus = "Complimentary";

      // Calculate attendance specifically for this student's course & batch
      const cName = (sib.course || "").toLowerCase().trim();
      const bName = (sib.batchname || "").toLowerCase().trim();
      const bId = String(sib.batchid || "");
      const matchedCourseClasses = processedClasses.filter((c) => {
        const listStr = (c.batchlist || "").toLowerCase();
        const topicStr = (c.topic || "").toLowerCase();
        return (
          (bName && listStr.includes(bName)) ||
          (bId && (listStr === bId || listStr.includes(bId))) ||
          (cName && (listStr.includes(cName) || topicStr.includes(cName)))
        );
      });
      const cTaken = matchedCourseClasses.filter((c) => c.isConducted).length;
      const cAttended = matchedCourseClasses.filter((c) => c.isConducted && (c.attendanceStatus === "Present" || c.attendanceStatus === "Late")).length;
      const cAbsent = matchedCourseClasses.filter((c) => c.isConducted && c.attendanceStatus === "Absent").length;
      const cAttRate = cTaken > 0 ? Math.round((cAttended / cTaken) * 100) : 100;

      courseBreakdown.push({
        id: sib.ID,
        course: sib.course || "General Design",
        batchname: sib.batchname || "Main Batch",
        batchid: sib.batchid,
        branchname: sib.branchname || student.branchname || "Main Campus",
        total_fee: rowFee,
        discount: rowDisc,
        net_fee: rowNet,
        paid_amount: rowPaid,
        outstanding: rowDue,
        status: sib.status !== undefined && sib.status !== null ? Number(sib.status) : 1,
        admission_date: sib.admission_date || sib.createdon || "",
        paymentstatus: rowStatus,
        classes_taken: cTaken,
        classes_attended: cAttended,
        classes_absent: cAbsent,
        attendance_rate: cAttRate,
      });
    }

    const aggregatedOutstanding = Math.max(0, aggregatedNetFee - aggregatedPaidAmount);
    const collectionRate =
      aggregatedNetFee > 0
        ? Math.min(100, Math.round((aggregatedPaidAmount / aggregatedNetFee) * 100))
        : aggregatedPaidAmount > 0
        ? 100
        : 0;

    let computedPaymentStatus = "Unpaid";
    if (aggregatedNetFee > 0 && aggregatedPaidAmount >= aggregatedNetFee) {
      computedPaymentStatus = "Paid";
    } else if (aggregatedPaidAmount > 0 && aggregatedOutstanding > 0) {
      computedPaymentStatus = "Partial";
    } else if (aggregatedNetFee === 0 && aggregatedPaidAmount === 0) {
      computedPaymentStatus = "Complimentary";
    } else if (aggregatedPaidAmount > 0) {
      computedPaymentStatus = "Partial";
    }

    // 6. Payment Receipts across all sibling enrollments + outstanding_fee transactions
    const recentPayments = [];
    try {
      const [txRows] = await pool.query(
        "SELECT * FROM outstanding_fee WHERE student_id = ? OR student_id = ? ORDER BY id DESC LIMIT 50",
        [studentCode, studentDbId]
      );
      if (txRows && txRows.length > 0) {
        txRows.forEach((tx) => {
          recentPayments.push({
            id: tx.id || tx.ID,
            student_id: studentDbId,
            student_code: studentCode,
            student_name: student.name,
            payment_date: tx.transaction_date || tx.created_at || todayStr,
            payment_amount: Number(tx.paid_amount || tx.total_fee || 0),
            payment_mode: tx.payment_mode || "Online / UPI",
            transaction_id: tx.transaction_id || `TXN-${tx.id}`,
            status: "Verified",
          });
        });
      }
    } catch {
      // ignore
    }

    // Fallback: If no outstanding_fee rows found but sibling rows have paid_amount, generate receipts
    if (recentPayments.length === 0) {
      siblingStudentRows.forEach((sib, idx) => {
        const p = parseFloat(sib.paid_amount) || 0;
        if (p > 0 || sib.transaction_id) {
          recentPayments.push({
            id: sib.ID + 500 + idx,
            student_id: sib.ID,
            student_code: studentCode,
            student_name: student.name,
            payment_date: sib.admission_date || sib.createdon || todayStr,
            payment_amount: p,
            payment_mode: sib.payment_mode || "Online / UPI",
            transaction_id: sib.transaction_id || `TXN-${studentCode}-${sib.ID}`,
            course: sib.course,
            status: "Verified",
          });
        }
      });
    }

    const uniqueCourses = Array.from(new Set(siblingStudentRows.map((s) => s.course).filter(Boolean)));
    const uniqueBatches = Array.from(new Set(siblingStudentRows.map((s) => s.batchname).filter(Boolean)));

    return res.json({
      success: true,
      student: {
        ...student,
        computedPaymentStatus,
        net_fee: aggregatedNetFee,
        total_fee: aggregatedTotalFee,
        discount: aggregatedDiscount,
        paid_amount: aggregatedPaidAmount,
        outstanding: aggregatedOutstanding,
        courses: uniqueCourses,
        course: uniqueCourses.join(", ") || student.course || "General Design",
        batches: uniqueBatches,
        batchname: uniqueBatches.join(", ") || student.batchname || "Main Batch",
      },
      courseBreakdown,
      batches: enrolledBatches,
      classes: processedClasses,
      payments: recentPayments,
      stats: {
        totalBatches: enrolledBatches.length,
        totalCourses: uniqueCourses.length,
        totalClasses: processedClasses.length,
        classesTaken,
        classesAttended,
        classesAbsent,
        classesLate,
        attendanceRate,
        totalFee: aggregatedTotalFee,
        discount: aggregatedDiscount,
        netFee: aggregatedNetFee,
        paidAmount: aggregatedPaidAmount,
        outstanding: aggregatedOutstanding,
        collectionRate,
        computedPaymentStatus,
      },
    });
  } catch (err) {
    console.error("getStudentReport error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/settings/batches/:id/attendance - Save or update attendance for a class session
export const saveBatchClassAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { class_id, course_id, class_date, records, marked_by } = req.body;

    if (!records || !Array.isArray(records)) {
      return res.status(400).json({ success: false, message: "Records array is required" });
    }

    const dateStr = class_date || new Date().toISOString().split("T")[0];

    for (const rec of records) {
      await pool.query(
        `INSERT INTO lms_attendance (batch_id, course_id, class_id, class_date, student_id, student_name, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE course_id = COALESCE(VALUES(course_id), course_id), class_id = VALUES(class_id), status = VALUES(status), remarks = VALUES(remarks), marked_by = VALUES(marked_by)`,
        [
          id,
          rec.course_id || course_id || null,
          class_id || null,
          dateStr,
          rec.student_id,
          rec.student_name || rec.name || null,
          rec.status || "Present",
          rec.remarks || null,
          marked_by || "Faculty Assigned",
        ]
      );
    }

    return res.json({
      success: true,
      message: `Attendance for ${records.length} students recorded successfully.`,
    });
  } catch (err) {
    console.error("saveBatchClassAttendance error:", err);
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
      [
        source || "",
        Number(sortorder),
        Number(status),
        Number(authstatus),
        sessionid,
        createdon,
      ],
    );
    return res.json({
      success: true,
      message: "Lead source created successfully",
      id: result.insertId,
    });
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
      ],
    );
    return res.json({
      success: true,
      message: "Lead source updated successfully",
    });
  } catch (err) {
    console.error("updateLeadSource error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLeadSource = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM leadsource WHERE ID = ?", [id]);
    return res.json({
      success: true,
      message: "Lead source deleted successfully",
    });
  } catch (err) {
    console.error("deleteLeadSource error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Lead Statuses
export const createLeadStatus = async (req, res) => {
  try {
    const {
      leadstatus,
      remarks = null,
      substage = 0,
      leadstatusid = "0",
      sortorder = 0,
      status = 1,
    } = req.body;
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const timeStr = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    const createdon = `${dd}/${mm}/${yyyy}, ${timeStr}`;
    const sessionid = `${String(yyyy).slice(-2)}${mm}${dd}${Math.floor(1000000 + Math.random() * 9000000)}`;

    const [result] = await pool.query(
      "INSERT INTO leadstatus (leadstatus, remarks, substage, leadstatusid, sortorder, status, sessionid, createdon, adminid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)",
      [
        leadstatus || "",
        remarks || null,
        Number(substage) || 0,
        String(leadstatusid || "0"),
        Number(sortorder),
        Number(status),
        sessionid,
        createdon,
      ],
    );
    return res.json({
      success: true,
      message: "Lead status created successfully",
      id: result.insertId,
    });
  } catch (err) {
    console.error("createLeadStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateLeadStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { leadstatus, remarks, substage, leadstatusid, sortorder, status } =
      req.body;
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
      ],
    );
    return res.json({
      success: true,
      message: "Lead status updated successfully",
    });
  } catch (err) {
    console.error("updateLeadStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteLeadStatus = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM leadstatus WHERE ID = ?", [id]);
    return res.json({
      success: true,
      message: "Lead status deleted successfully",
    });
  } catch (err) {
    console.error("deleteLeadStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== PROFILE CRUD ====================
export const getUserProfile = async (req, res) => {
  try {
    const userId =
      req.query.userId || req.query.id || req.headers["x-active-user-id"];
    const contact = req.query.contact;
    const email = req.query.email;

    let rows = [];
    if (userId) {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE ID = ? LIMIT 1",
        [userId],
      );
    } else if (contact) {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE contact = ? LIMIT 1",
        [contact],
      );
    } else if (email) {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE email = ? LIMIT 1",
        [email],
      );
    } else {
      [rows] = await pool.query(
        "SELECT ID, name, contact, email, designation, city, state, postal, address, role, type, admin, pic, createdby, rd, permissions, institutename, center FROM `25_admin_sr` WHERE ID = 1 LIMIT 1",
      );
    }

    if (!rows || rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Profile not found" });
    }
    return res.json({ success: true, profile: rows[0] });
  } catch (err) {
    console.error("getUserProfile error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const { id, name, email, contact, designation, city, address, pic } =
      req.body;
    if (!id) {
      return res
        .status(400)
        .json({ success: false, message: "User ID is required" });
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
      [name, email, contact, designation, city, address, pic, id],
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
    const {
      startDate,
      endDate,
      search,
      presentOnly,
      page = 1,
      limit = 50,
    } = req.query;
    const userCtx = await getUserContext(req);

    let isoStartDate = startDate;
    if (
      startDate &&
      startDate.includes("-") &&
      startDate.split("-")[0].length === 2
    ) {
      const [d, m, y] = startDate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }

    let isoEndDate = endDate;
    if (
      endDate &&
      endDate.includes("-") &&
      endDate.split("-")[0].length === 2
    ) {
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
      adminWhere.push(
        "(name LIKE ? OR email LIKE ? OR designation LIKE ? OR city LIKE ? OR contact LIKE ?)",
      );
      adminParams.push(s, s, s, s, s);
    }
    const adminWhereSql = "WHERE " + adminWhere.join(" AND ");

    const [staffRows] = await pool.query(
      `SELECT ID, name, email, contact, role, designation, city, branchid, rd, pic FROM \`25_admin_sr\` ${adminWhereSql} ORDER BY ID ASC`,
      adminParams,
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
      perfParams,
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
    const dtWhereSql =
      dtWhere.length > 0 ? "WHERE " + dtWhere.join(" AND ") : "";

    const [activityAgg] = await pool.query(
      `SELECT 
        username,
        userid,
        COUNT(*) as totalActivities,
        COUNT(DISTINCT leadid) as leadsTouched,
        COUNT(CASE WHEN leadstatus IS NOT NULL AND leadstatus != '' THEN 1 END) as stageChanges,
        MAX(updatedon) as lastActivityTime
       FROM tech_lead_details2 ${dtWhereSql} GROUP BY username, userid`,
      dtParams,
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
    const logWhereSql =
      logWhere.length > 0 ? "WHERE " + logWhere.join(" AND ") : "";

    const [loginAgg] = await pool.query(
      `SELECT 
        userid,
        COUNT(*) as totalLogins,
        MIN(logtime) as firstLoginTime,
        MAX(logtime) as lastLoginTime
       FROM logfiles ${logWhereSql} GROUP BY userid`,
      logParams,
    );

    // Map aggregated performance for each staff member
    const reports = staffRows.map((staff) => {
      const perf = perfEntries.find(
        (p) =>
          String(p.userid) === String(staff.ID) ||
          p.username?.toLowerCase() === staff.name?.toLowerCase(),
      );
      const act = activityAgg.find(
        (a) =>
          String(a.userid) === String(staff.ID) ||
          a.username?.toLowerCase() === staff.name?.toLowerCase(),
      );
      const log = loginAgg.find((l) => String(l.userid) === String(staff.ID));

      const isPresent =
        !!perf?.attendancein || !!log || (act?.totalActivities || 0) > 0;

      return {
        id: staff.ID,
        username: staff.name,
        email: staff.email,
        contact: staff.contact,
        role: staff.role || "Counselor",
        designation: staff.designation || "Staff Member",
        city: staff.city || "-",
        pic: staff.pic,
        attendanceIn:
          perf?.attendancein ||
          log?.firstLoginTime ||
          (isPresent ? "09:30 AM" : "-"),
        attendanceOut:
          perf?.attendanceout ||
          log?.lastLoginTime ||
          (isPresent ? "06:30 PM" : "-"),
        ipIn: perf?.ipin || log?.ip || "127.0.0.1",
        locationIn: perf?.locationin || staff.city || "Head Office",
        status: isPresent ? "Present" : "Absent",
        totalActivities: Number(act?.totalActivities || 0),
        leadsTouched: Number(act?.leadsTouched || 0),
        stageChanges: Number(act?.stageChanges || 0),
        totalLogins: Number(log?.totalLogins || 0),
        workReport:
          perf?.workreport ||
          perf?.remarks ||
          (act
            ? `Logged ${act.totalActivities} lead interactions`
            : "No activity recorded"),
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
      totalActivitiesCount: reports.reduce(
        (acc, r) => acc + r.totalActivities,
        0,
      ),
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
    const {
      username,
      userid,
      attendancein,
      attendanceout,
      locationin,
      workreport,
      remarks,
    } = req.body;
    const today = new Date().toISOString().slice(0, 10);
    const ip = req.ip || "127.0.0.1";

    await pool.query(
      `INSERT INTO \`performance-report\` (username, userid, attendancein, attendanceout, ipin, locationin, rd, workreport, remarks, createdon)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        username || "Staff",
        userid || 0,
        attendancein || new Date().toLocaleTimeString(),
        attendanceout || null,
        ip,
        locationin || "Office",
        today,
        workreport || "",
        remarks || "",
      ],
    );

    return res.json({
      success: true,
      message: "Attendance/Work report recorded successfully",
    });
  } catch (err) {
    console.error("recordAttendance error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== COLLEGE DETAILS CRUD ====================
export const getCollegeDetails = async (req, res) => {
  try {
    const { search, status, page = 1, limit = 50 } = req.query;

    let whereClauses = [
      "(hide = 0 OR hide IS NULL)",
      "(designation = 'College' OR collegename IS NOT NULL OR type = 'College')",
    ];
    let params = [];

    if (status && status !== "all" && status !== "") {
      const stVal = status === "active" || status === "1" ? 1 : 0;
      whereClauses.push("status = ?");
      params.push(stVal);
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(
        "(collegename LIKE ? OR name LIKE ? OR email LIKE ? OR contact LIKE ? OR city LIKE ?)",
      );
      params.push(s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    const [rows] = await pool.query(
      `SELECT ID, name, email, contact, password, designation, role, collegename, city, state, rd, createdby, status, pic FROM \`25_admin_sr\` ${whereSql} ORDER BY ID DESC`,
      params,
    );

    const [allColleges] = await pool.query(
      `SELECT status FROM \`25_admin_sr\` WHERE (hide = 0 OR hide IS NULL) AND (designation = 'College' OR collegename IS NOT NULL OR type = 'College')`,
    );

    const activeCount = allColleges.filter(
      (c) => Number(c.status) === 1,
    ).length;
    const inactiveCount = allColleges.filter(
      (c) => Number(c.status) === 0,
    ).length;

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
    const {
      collegename,
      name,
      email,
      contact,
      password,
      city,
      state,
      status,
      pic,
    } = req.body;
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
      ],
    );

    return res.json({
      success: true,
      message: "College partner created successfully",
      id: result.insertId,
    });
  } catch (err) {
    console.error("createCollegeDetails error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateCollegeDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      collegename,
      name,
      email,
      contact,
      password,
      city,
      state,
      status,
      pic,
    } = req.body;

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
      [
        collegename,
        name,
        email,
        contact,
        password,
        city,
        state,
        status !== undefined ? Number(status) : undefined,
        pic,
        id,
      ],
    );

    return res.json({
      success: true,
      message: "College partner updated successfully",
    });
  } catch (err) {
    console.error("updateCollegeDetails error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteCollegeDetails = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `25_admin_sr` SET hide = 1 WHERE ID = ?", [id]);
    return res.json({
      success: true,
      message: "College partner deleted successfully",
    });
  } catch (err) {
    console.error("deleteCollegeDetails error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ==================== WEBSITE SETTINGS (25_settings) ====================
export const getWebsiteSettings = async (req, res) => {
  try {
    const adminid = req.query.adminid || 1;
    const [rows] = await pool.query(
      "SELECT * FROM `25_settings` WHERE adminid = ? OR ID = 1 ORDER BY ID ASC LIMIT 1",
      [adminid],
    );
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
      await pool.query(
        "UPDATE `25_settings` SET institute = ? WHERE adminid = ? OR ID = 1",
        [institute || "", adminid],
      );
      return res.json({
        success: true,
        message: "Organization details updated successfully",
      });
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
        ],
      );
      return res.json({
        success: true,
        message: "Unofficial WhatsApp API updated successfully",
      });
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
        [
          authtoken || "",
          phoneid || "",
          businessid || "",
          appid || "",
          adminid,
        ],
      );
      return res.json({
        success: true,
        message: "Official WhatsApp API details updated successfully",
      });
    }

    if (mode === "smtp") {
      const {
        smtphost,
        smtpport,
        smtpusername,
        smtppassword,
        smtpfrom,
        senduseremail = 0,
      } = req.body;
      await pool.query(
        `UPDATE \`25_settings\` SET
          smtphost = ?,
          smtpport = ?,
          smtpusername = ?,
          smtppassword = ?,
          smtpfrom = ?,
          senduseremail = ?
        WHERE adminid = ? OR ID = 1`,
        [
          smtphost || "",
          smtpport ? Number(smtpport) : null,
          smtpusername || "",
          smtppassword || "",
          smtpfrom || "",
          Number(senduseremail),
          adminid,
        ],
      );
      return res.json({
        success: true,
        message: "SMTP Email settings updated successfully",
      });
    }

    if (mode === "social") {
      const {
        facebook,
        instagram,
        twitter,
        linkdin,
        pintrest,
        youtube,
        telegram,
      } = req.body;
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
        [
          facebook || "",
          instagram || "",
          twitter || "",
          linkdin || "",
          pintrest || "",
          youtube || "",
          telegram || "",
          adminid,
        ],
      );
      return res.json({
        success: true,
        message: "Social Media links updated successfully",
      });
    }

    if (mode === "panelnote") {
      const { supernotification, remarks } = req.body;
      await pool.query(
        `UPDATE \`25_settings\` SET
          supernotification = ?,
          remarks = ?
        WHERE adminid = ? OR ID = 1`,
        [Number(supernotification), remarks || "", adminid],
      );
      return res.json({
        success: true,
        message: "Panel popup notification updated successfully",
      });
    }

    if (mode === "removepic") {
      const { column } = req.body;
      if (["favicon", "defaultpic", "logo"].includes(column)) {
        await pool.query(
          `UPDATE \`25_settings\` SET \`${column}\` = '' WHERE adminid = ? OR ID = 1`,
          [adminid],
        );
        return res.json({
          success: true,
          message: `${column} removed successfully`,
        });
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
        [
          favicon !== undefined ? favicon : null,
          defaultpic !== undefined ? defaultpic : null,
          logo !== undefined ? logo : null,
          adminid,
        ],
      );
      return res.json({
        success: true,
        message: "Images updated successfully",
      });
    }

    // Generic update
    const fields = Object.keys(req.body).filter(
      (k) => k !== "adminid" && k !== "mode",
    );
    if (fields.length > 0) {
      const setSql = fields.map((f) => `\`${f}\` = ?`).join(", ");
      const values = fields.map((f) => req.body[f]);
      values.push(adminid);
      await pool.query(
        `UPDATE \`25_settings\` SET ${setSql} WHERE adminid = ? OR ID = 1`,
        values,
      );
    }

    return res.json({
      success: true,
      message: "Settings updated successfully",
    });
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
    let whereClauses = [
      "(type = 'Institute' OR designation = 'Super Admin' OR role = 'Super Admin') AND (hide = 0 OR hide IS NULL)",
    ];
    let params = [];

    if (status !== undefined && status !== "" && status !== "all") {
      whereClauses.push("status = ?");
      params.push(Number(status));
    }

    if (search && search.trim() !== "") {
      const s = `%${search.trim()}%`;
      whereClauses.push(
        "(name LIKE ? OR institute LIKE ? OR contact LIKE ? OR email LIKE ? OR city LIKE ?)",
      );
      params.push(s, s, s, s, s);
    }

    const whereSql = "WHERE " + whereClauses.join(" AND ");

    const [rows] = await pool.query(
      `SELECT ID, pre, name, COALESCE(NULLIF(institute, ''), 'Pahal Design') as institutename, email, contact, password, designation, city, state, postal, address, role, type, admin, status, pic, permissions, rd as date, rd, sessionid, createdby FROM \`25_admin_sr\` ${whereSql} ORDER BY ID DESC`,
      params,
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
      return res
        .status(400)
        .json({ success: false, message: "Name and Email are required" });
    }

    const rd = new Date().toISOString().slice(0, 10);
    const sessionid = new Date()
      .toISOString()
      .replace(/[-:T.Z]/g, "")
      .slice(2, 14);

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
      ],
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

    if (pre !== undefined) {
      updates.push("pre = ?");
      params.push(pre);
    }
    if (name !== undefined) {
      updates.push("name = ?");
      params.push(name);
    }
    if (institutename !== undefined) {
      updates.push("institute = ?");
      params.push(institutename);
    }
    if (email !== undefined) {
      updates.push("email = ?");
      params.push(email);
    }
    if (contact !== undefined) {
      updates.push("contact = ?");
      params.push(contact);
    }
    if (password !== undefined) {
      updates.push("password = ?");
      params.push(password);
    }
    if (designation !== undefined) {
      updates.push("designation = ?");
      params.push(designation);
    }
    if (city !== undefined) {
      updates.push("city = ?");
      params.push(city);
    }
    if (state !== undefined) {
      updates.push("state = ?");
      params.push(state);
    }
    if (address !== undefined) {
      updates.push("address = ?");
      params.push(address);
    }
    if (status !== undefined) {
      updates.push("status = ?");
      params.push(Number(status));
    }
    if (permissions !== undefined) {
      updates.push("permissions = ?");
      params.push(permissions);
    }
    if (role !== undefined) {
      updates.push("role = ?");
      params.push(role);
    }

    if (updates.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    await pool.query(
      `UPDATE \`25_admin_sr\` SET ${updates.join(", ")} WHERE ID = ?`,
      params,
    );

    return res.json({
      success: true,
      message: "Super Admin / Institute updated successfully",
    });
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
    return res.json({
      success: true,
      message: "Super Admin / Institute deleted successfully",
    });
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
      return res
        .status(400)
        .json({ success: false, message: "No institutes selected" });
    }

    if (action === "Delete") {
      await pool.query("UPDATE `25_admin_sr` SET hide = 1 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} institute(s) deleted successfully`,
      });
    } else if (action === "Active" || action === "ON" || action === "1") {
      await pool.query("UPDATE `25_admin_sr` SET status = 1 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} institute(s) marked as Active`,
      });
    } else if (action === "Inactive" || action === "OFF" || action === "0") {
      await pool.query("UPDATE `25_admin_sr` SET status = 0 WHERE ID IN (?)", [
        ids,
      ]);
      return res.json({
        success: true,
        message: `${ids.length} institute(s) marked as Inactive`,
      });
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
    const {
      search,
      startDate,
      endDate,
      userId,
      page = 1,
      limit = 50,
    } = req.query;
    const userCtx = await getUserContext(req);

    const pageNum = Math.max(1, Number(page));
    const pageLimit = Math.max(1, Math.min(500, Number(limit)));
    const offset = (pageNum - 1) * pageLimit;

    const whereClauses = ["1=1"];
    const params = [];

    // Date filters
    let isoStartDate = startDate;
    if (
      startDate &&
      startDate.includes("-") &&
      startDate.split("-")[0].length === 2
    ) {
      const [d, m, y] = startDate.split("-");
      isoStartDate = `${y}-${m}-${d}`;
    }
    let isoEndDate = endDate;
    if (
      endDate &&
      endDate.includes("-") &&
      endDate.split("-")[0].length === 2
    ) {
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
      whereClauses.push(
        "(l.remarks LIKE ? OR l.pageurl LIKE ? OR l.ip LIKE ? OR u.name LIKE ?)",
      );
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

    const [totalCntRows] = await pool.query(
      totalCntSql,
      !userCtx.isAdmin && userCtx.id ? [userCtx.id] : [],
    );
    const [todayCntRows] = await pool.query(todayCntSql, statParams);
    const [activeStaffRows] = await pool.query(
      "SELECT COUNT(DISTINCT userid) as activeUsers FROM `logfiles`",
    );

    // Fetch staff list for filter dropdown
    let staffList = [];
    if (userCtx.isAdmin) {
      const [allStaff] = await pool.query(
        "SELECT ID, name, designation, type FROM `25_admin_sr` WHERE status = 1 ORDER BY name ASC",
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
        activeUsers: !userCtx.isAdmin
          ? 1
          : activeStaffRows[0]?.activeUsers || staffList.length || 0,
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
      return res
        .status(403)
        .json({
          success: false,
          message: "Only administrators can clear system logs.",
        });
    }

    const { ids } = req.body || {};
    if (Array.isArray(ids) && ids.length > 0) {
      await pool.query("DELETE FROM `logfiles` WHERE ID IN (?)", [ids]);
      return res.json({
        success: true,
        message: `Deleted ${ids.length} log record(s) successfully.`,
      });
    }

    // Clear all older logs or all logs
    await pool.query("DELETE FROM `logfiles` WHERE ID > 0");
    return res.json({
      success: true,
      message: "All system audit logs cleared successfully.",
    });
  } catch (err) {
    console.error("clearLogFiles error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
