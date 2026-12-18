import pool from "../config/db.js";
import { fetchVerificationMapForTests } from "../../utils/testVerification.js";

/**
 * Get Student's Assigned Batches and All Available Batches
 */
export const getStudentBatches = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // 1. Fetch student's enrolled admissions & batch info
    const [admissions] = await pool.query(
      `SELECT DISTINCT a.id as admission_id, a.admission_no, a.batch_id, a.batch_name, 
              a.course, a.course_id, a.total_fee, a.additional_charges, a.discount, 
              a.net_fee, a.paid_amount, a.balance_fee, a.payment_status,
              a.academic_year, a.admission_date, a.status as adm_status
       FROM admissions a 
       WHERE (a.student_id = ? OR a.student_id = ? OR a.student_code = ?)
         AND a.batch_name IS NOT NULL 
         AND a.batch_name != ''
         AND (a.is_hidden = 0 OR a.is_hidden IS NULL)`,
      [studentDbId, studentCode, studentCode]
    );

    const enrolledBatchNames = admissions.map((a) => a.batch_name?.trim()).filter(Boolean);
    const enrolledBatchIds = admissions.map((a) => a.batch_id).filter(Boolean);

    // 2. Fetch all active batches from `batches` table
    const [allDbBatches] = await pool.query(
      `SELECT b.ID as id, b.batchname, b.course, b.package, b.center_name, 
              b.year, b.fees, b.cross_price, b.batch_type, b.batch_time, b.start_date, b.end_date, 
              b.seats, b.status, b.is_free_batch, c.coursename
       FROM batches b
       LEFT JOIN course_new c ON (b.course = c.ID OR (b.package IS NOT NULL AND b.package != '' AND b.package = c.coursename))
       WHERE (b.is_hidden = 0 OR b.is_hidden IS NULL)
       ORDER BY b.ID DESC`
    );

    const gradientPalette = [
      "linear-gradient(135deg, #2563eb, #6366f1)",
      "linear-gradient(135deg, #059669, #0d9488)",
      "linear-gradient(135deg, #7c3aed, #a855f7)",
      "linear-gradient(135deg, #ea580c, #f59e0b)",
      "linear-gradient(135deg, #0284c7, #06b6d4)",
      "linear-gradient(135deg, #e11d48, #ec4899)",
    ];

    // Helper map of enrolled batch names for fast lookup
    const enrolledNameSet = new Set(enrolledBatchNames.map((n) => n.toLowerCase()));

    // 3. Map all batches with enrollment details
    const formattedBatches = allDbBatches.map((b, idx) => {
      const bName = b.batchname?.trim() || `Batch #${b.id}`;
      const isEnrolled =
        enrolledNameSet.has(bName.toLowerCase()) ||
        enrolledBatchIds.includes(b.id) ||
        enrolledBatchIds.includes(String(b.id));

      const matchingAdmission = admissions.find(
        (a) =>
          a.batch_name?.toLowerCase().trim() === bName.toLowerCase() ||
          String(a.batch_id) === String(b.id)
      );

      const courseTitle =
        matchingAdmission?.course ||
        b.coursename ||
        b.package ||
        "Design Entrance Preparation";

      const isFreeBatch =
        String(b.is_free_batch || "").toLowerCase() === "yes" ||
        b.fees === 0 ||
        b.fees === "0" ||
        (matchingAdmission && (matchingAdmission.net_fee === 0 || matchingAdmission.total_fee === 0));

      // Fee hierarchy: student admission net_fee -> admission total_fee -> batch fee -> 0 if free else fallback
      let feeVal = 0;
      if (isFreeBatch) {
        feeVal = 0;
      } else if (matchingAdmission) {
        feeVal =
          Number(matchingAdmission.net_fee) > 0
            ? Number(matchingAdmission.net_fee)
            : Number(matchingAdmission.total_fee) > 0
            ? Number(matchingAdmission.total_fee)
            : Number(b.fees) || 0;
      } else if (Number(b.fees) > 0) {
        feeVal = Number(b.fees);
      } else {
        feeVal = 0;
      }

      const isActuallyFree = isFreeBatch || feeVal === 0;

      return {
        id: b.id,
        batchNumber: idx + 1,
        batch_name: bName,
        course_name: courseTitle,
        center_name: b.center_name || "Delhi NCR / Online",
        academic_year: b.year || "2026-27",
        batch_type: b.batch_type || "Classroom / Hybrid",
        batch_time: b.batch_time || "10:00 AM - 1:00 PM (Regular)",
        fee: feeVal,
        isFree: isActuallyFree,
        cross_price: Number(b.cross_price) || null,
        status: b.status === 1 || b.status === "Active" ? "Active" : "Active",
        isEnrolled,
        admission_no: matchingAdmission?.admission_no || null,
        admission_date: matchingAdmission?.admission_date || null,
        gradient: gradientPalette[idx % gradientPalette.length],
        enrollmentDetails: matchingAdmission || null,
      };
    });

    // Also include any enrolled batch from admissions not in batches table
    admissions.forEach((adm, idx) => {
      const exists = formattedBatches.some(
        (fb) => fb.batch_name.toLowerCase() === adm.batch_name?.toLowerCase().trim()
      );
      if (!exists && adm.batch_name) {
        formattedBatches.unshift({
          id: `adm-b-${adm.admission_id}`,
          batchNumber: formattedBatches.length + 1,
          batch_name: adm.batch_name,
          course_name: adm.course || "Specialized Studio Course",
          center_name: "Main Campus / Online",
          academic_year: adm.academic_year || "2026-27",
          batch_type: "Regular Classroom & Online",
          batch_time: "Regular Schedule",
          fee: 10000,
          status: "Active",
          isEnrolled: true,
          admission_no: adm.admission_no,
          admission_date: adm.admission_date,
          gradient: gradientPalette[idx % gradientPalette.length],
        });
      }
    });

    const enrolledOnly = formattedBatches.filter((b) => b.isEnrolled);
    const exploreOnly = formattedBatches.filter((b) => !b.isEnrolled);

    return res.json({
      success: true,
      stats: {
        totalBatches: formattedBatches.length,
        myBatchesCount: enrolledOnly.length,
        activeSchedules: formattedBatches.length,
      },
      batches: enrolledOnly,
      allBatches: formattedBatches,
    });
  } catch (err) {
    console.error("Batches fetch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get Specific Batch Services: Materials, Tests, Live Classes, and Overview
 */
export const getBatchServices = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;
    const { id } = req.params;

    // 1. Resolve student's admissions
    const [admissions] = await pool.query(
      `SELECT DISTINCT a.id as admission_id, a.admission_no, a.batch_id, a.batch_name, 
              a.course, a.course_id, a.total_fee, a.additional_charges, a.discount, 
              a.net_fee, a.paid_amount, a.balance_fee, a.payment_status,
              a.academic_year, a.admission_date
       FROM admissions a 
       WHERE (a.student_id = ? OR a.student_id = ? OR a.student_code = ?)
         AND (a.is_hidden = 0 OR a.is_hidden IS NULL)`,
      [studentDbId, studentCode, studentCode]
    );

    // 2. Fetch target batch info
    let batch = null;
    let matchingAdmission = null;

    if (String(id).startsWith("adm-b-")) {
      const admId = id.replace("adm-b-", "");
      matchingAdmission = admissions.find((a) => String(a.admission_id) === String(admId));
      if (matchingAdmission) {
        batch = {
          id,
          batch_name: matchingAdmission.batch_name,
          course_name: matchingAdmission.course || "Design Program",
          center_name: "Campus / Online",
          academic_year: matchingAdmission.academic_year || "2026-27",
          batch_type: "Classroom & Online",
          batch_time: "Regular Schedule",
          fee: Number(matchingAdmission.net_fee) || Number(matchingAdmission.total_fee) || 0,
          isEnrolled: true,
          admission_no: matchingAdmission.admission_no,
          admission_date: matchingAdmission.admission_date,
        };
      }
    } else {
      const [dbRows] = await pool.query(
        `SELECT b.ID as id, b.batchname, b.course, b.package, b.center_name, 
                b.year, b.fees, b.cross_price, b.batch_type, b.batch_time, b.start_date, b.end_date, 
                b.seats, b.status, b.is_free_batch, c.coursename
         FROM batches b
         LEFT JOIN course_new c ON (b.course = c.ID OR (b.package IS NOT NULL AND b.package != '' AND b.package = c.coursename))
         WHERE b.ID = ?
         LIMIT 1`,
        [id]
      );

      if (dbRows.length > 0) {
        const b = dbRows[0];
        const bName = b.batchname?.trim() || `Batch #${b.id}`;

        matchingAdmission = admissions.find(
          (a) =>
            String(a.batch_id) === String(b.id) ||
            (a.batch_name && a.batch_name.trim().toLowerCase() === bName.toLowerCase())
        );

        const isEnrolled = Boolean(matchingAdmission);

        batch = {
          id: b.id,
          course_id: b.course || matchingAdmission?.course_id || null,
          batch_name: bName,
          course_name: matchingAdmission?.course || b.coursename || b.package || "Design Entrance Preparation",
          center_name: b.center_name || "Campus / Online",
          academic_year: b.year || "2026-27",
          batch_type: b.batch_type || "Classroom / Hybrid",
          batch_time: b.batch_time || "10:00 AM - 1:00 PM (Regular)",
          fee: Number(b.fees) || 0,
          isFree: String(b.is_free_batch || "").toLowerCase() === "yes" || Number(b.fees) === 0,
          cross_price: Number(b.cross_price) || null,
          isEnrolled,
          admission_no: matchingAdmission?.admission_no || null,
          admission_date: matchingAdmission?.admission_date || null,
        };
      }
    }

    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found." });
    }

    const batchName = batch.batch_name;
    const batchDbId = Number(batch.id) > 0 ? Number(batch.id) : -1;

    // 3. Fetch Study Materials for this batch
    const [materials] = await pool.query(
      `SELECT id, title, description, category, file_url, file_type, file_size, batch_id, batch_name, created_at
       FROM lms_materials
       WHERE (status = 'Published' OR status = 1 OR status IS NULL)
         AND (
           batch_id = ? 
           OR (batch_name IS NOT NULL AND LOWER(TRIM(batch_name)) = LOWER(TRIM(?)))
         )
       ORDER BY id DESC`,
      [batchDbId, batchName]
    );

    const batchCourseId = batch.course_id || -1;

    // 4. Fetch Test Series for this batch (Published + Verified only)
    const [rawTests] = await pool.query(
      `SELECT id, course_id, course_name, batch_id, batch_name, test_type, test_name,
              start_date, end_date, start_time, end_time, duration_minutes, total_marks, total_questions, status
       FROM lms_course_tests
       WHERE status = 'Published'
         AND (is_hidden = 0 OR is_hidden IS NULL)
         AND (
           batch_id = ? 
           OR (batch_name IS NOT NULL AND LOWER(TRIM(batch_name)) = LOWER(TRIM(?)))
           OR (course_id = ? AND (batch_id IS NULL OR batch_id = 0))
         )
       ORDER BY id DESC`,
      [batchDbId, batchName, batchCourseId]
    );
    const { verificationByTestId } = await fetchVerificationMapForTests(
      pool,
      rawTests.map((t) => t.id)
    );
    const tests = rawTests.filter((t) => verificationByTestId[t.id]?.is_verified);

    // 5. Fetch Live Classes for this batch
    // (A) tutorarc_live_class
    const [tutorClasses] = await pool.query(
      `SELECT id, title, batch_name, crm_teacher_id as faculty, start_time, duration_minutes, student_link, status
       FROM tutorarc_live_class
       WHERE LOWER(TRIM(batch_name)) = LOWER(TRIM(?)) OR LOWER(batch_name) LIKE ?
       ORDER BY start_time DESC`,
      [batchName, `%${batchName}%`]
    );

    // (B) online_classes
    const [onlineClasses] = await pool.query(
      `SELECT ID as id, classname as title, batchlist, faculty, startdate, starttime, endtime, classlink, zoom_meetingid, status
       FROM online_classes
       WHERE (status = 1 OR status IS NULL)
         AND (LOWER(batchlist) LIKE ? OR FIND_IN_SET(?, batchlist) > 0)
       ORDER BY startdate DESC, ID DESC`,
      [`%${batchName}%`, batchName]
    );

    const formattedClasses = [
      ...tutorClasses.map((c) => ({
        id: `tutor-${c.id}`,
        title: c.title,
        platform: "TutorArc Whiteboard",
        faculty: c.faculty || "Faculty",
        date: c.start_time ? new Date(c.start_time).toLocaleDateString("en-IN") : "Scheduled",
        time: c.start_time ? new Date(c.start_time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "Live Class",
        duration: `${c.duration_minutes || 60} Mins`,
        link: c.student_link || "#",
        status: c.status || "scheduled",
      })),
      ...onlineClasses.map((c) => ({
        id: `online-${c.id}`,
        title: c.title,
        platform: c.zoom_meetingid ? "Zoom Meeting" : "Live Classroom",
        faculty: c.faculty || "Faculty Mentor",
        date: c.startdate || "Scheduled",
        time: c.starttime ? `${c.starttime} ${c.endtime ? "- " + c.endtime : ""}` : "Class Time",
        duration: "Regular",
        link: c.classlink || "#",
        status: "scheduled",
      })),
    ];

    return res.json({
      success: true,
      batch,
      materials,
      tests,
      liveClasses: formattedClasses,
      stats: {
        materialsCount: materials.length,
        testsCount: tests.length,
        liveClassesCount: formattedClasses.length,
      },
    });
  } catch (err) {
    console.error("Batch services fetch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
