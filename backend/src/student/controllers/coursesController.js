import pool from "../config/db.js";

/**
 * Get Student's Enrolled Courses & All Available Programs
 */
export const getStudentCourses = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // 1. Fetch student's admissions
    const [admissions] = await pool.query(
      `SELECT a.id, a.admission_no, a.course_id, a.course, a.batch_id, a.batch_name, 
              a.total_fee, a.additional_charges, a.discount, a.discount_reason, 
              a.net_fee, a.paid_amount, a.balance_fee, a.payment_status, a.admission_date, 
              a.academic_year, a.status,
              c.coursename, c.fees as course_fees, c.tagline, c.description as course_description
       FROM admissions a 
       LEFT JOIN course_new c ON (a.course_id = c.ID OR a.course = c.coursename)
       WHERE (a.student_id = ? OR a.student_id = ? OR a.student_code = ?) 
         AND (a.is_hidden = 0 OR a.is_hidden IS NULL)
       ORDER BY a.id DESC`,
      [studentDbId, studentCode, studentCode]
    );

    // 2. Fetch payments for each admission
    const admissionIds = admissions.map((a) => a.id);
    let payments = [];
    if (admissionIds.length > 0) {
      const [pmts] = await pool.query(
        `SELECT id, admission_id, amount, payment_date, payment_mode, status 
         FROM student_payments 
         WHERE admission_id IN (?) 
           AND (is_hidden = 0 OR is_hidden IS NULL)`,
        [admissionIds]
      );
      payments = pmts;
    }

    const enrolledCourses = admissions.map((adm) => {
      const baseFee = Number(adm.total_fee || 0);
      const additional = Number(adm.additional_charges || 0);
      const discount = Number(adm.discount || 0);
      const netPayable = Math.max(0, baseFee + additional - discount);

      const paid = payments
        .filter((p) => String(p.admission_id) === String(adm.id))
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);

      const due = Math.max(0, netPayable - paid);
      const status = due === 0 ? "Fully Paid" : paid > 0 ? "Partial" : "Unpaid";

      return {
        ...adm,
        isEnrolled: true,
        computed: {
          baseFee,
          additional,
          discount,
          netPayable,
          paidAmount: paid,
          outstandingDue: due,
          status,
        },
      };
    });

    // 3. Fetch Catalog Programs from `course` table linked with real batch fees from `batches`
    const [allDbCourses] = await pool.query(
      `SELECT c.ID as id, c.coursename as title, c.tagline, c.description, c.fees as direct_fees, c.status,
              MAX(CAST(b.fees AS UNSIGNED)) as batch_fee,
              COUNT(b.ID) as batch_count
       FROM course_new c
       LEFT JOIN batches b ON (b.course = c.ID OR (b.package IS NOT NULL AND b.package != '' AND b.package = c.coursename))
                           AND (b.is_hidden = 0 OR b.is_hidden IS NULL)
       WHERE (c.status = 1 OR c.status IS NULL)
       GROUP BY c.ID, c.coursename, c.tagline, c.description, c.fees, c.status
       ORDER BY c.ID ASC 
       LIMIT 15`
    );

    // Map all catalog courses with enrolled flag
    const enrolledTitles = new Set(
      enrolledCourses.map((e) => (e.course || e.coursename || "").toLowerCase().trim())
    );

    const defaultGradients = [
      "linear-gradient(135deg, #2563eb, #6366f1)", // Blue / Indigo
      "linear-gradient(135deg, #059669, #0d9488)", // Emerald / Teal
      "linear-gradient(135deg, #7c3aed, #a855f7)", // Purple / Violet
      "linear-gradient(135deg, #ea580c, #f59e0b)", // Orange / Amber
      "linear-gradient(135deg, #0284c7, #06b6d4)", // Sky / Cyan
      "linear-gradient(135deg, #e11d48, #ec4899)", // Pink / Rose
      "linear-gradient(135deg, #4f46e5, #3b82f6)", // Indigo / Blue
      "linear-gradient(135deg, #0d9488, #10b981)", // Teal / Mint
    ];

    const allPrograms = allDbCourses.map((c, idx) => {
      const isEnrolled = enrolledTitles.has((c.title || "").toLowerCase().trim());
      const matchingEnrollment = enrolledCourses.find(
        (e) => (e.course || e.coursename || "").toLowerCase().trim() === (c.title || "").toLowerCase().trim()
      );

      // Fee hierarchy: direct fee -> enrolled net fee -> batch fee -> FREE (fee = 0)
      let feeVal = 0;
      let isFree = false;

      if (Number(c.direct_fees) > 0) {
        feeVal = Number(c.direct_fees);
      } else if (matchingEnrollment) {
        feeVal = Number(matchingEnrollment.computed.netPayable) || Number(matchingEnrollment.computed.baseFee) || 0;
      } else if (Number(c.batch_fee) > 0) {
        feeVal = Number(c.batch_fee);
      } else {
        feeVal = 0;
        isFree = true;
      }

      if (feeVal === 0 || c.direct_fees === 0 || c.direct_fees === "0") {
        isFree = true;
      }

      return {
        id: c.id,
        courseNumber: idx + 1,
        title: c.title,
        description:
          c.description ||
          c.tagline ||
          `Master fundamental and advanced preparation modules for ${c.title} with comprehensive design studio & exam guidance.`,
        tagline: c.tagline || "Comprehensive Academic & Studio Preparation",
        fee: feeVal,
        isFree,
        mode: idx % 2 === 0 ? "Online" : "Classroom",
        notesCount: Math.max(1, (idx * 2) + 1),
        activeBatchesCount: Number(c.batch_count) > 0 ? Number(c.batch_count) : 0,
        isEnrolled,
        gradient: defaultGradients[idx % defaultGradients.length],
        enrollmentDetails: matchingEnrollment || null,
      };
    });

    // Also ensure any enrolled admission not in top DB courses is included at the beginning
    enrolledCourses.forEach((adm, idx) => {
      const alreadyInList = allPrograms.some(
        (p) => (p.title || "").toLowerCase().trim() === (adm.course || "").toLowerCase().trim()
      );
      if (!alreadyInList) {
        allPrograms.unshift({
          id: `adm-${adm.id}`,
          courseNumber: allPrograms.length + 1,
          title: adm.course || "Specialized Studio Course",
          description: "Hands-on foundation and advanced learning modules for student syllabus and portfolios.",
          tagline: "Enrolled Course Program",
          fee: adm.computed?.netPayable || 10000,
          mode: "Online & Studio",
          notesCount: 3,
          activeBatchesCount: 1,
          isEnrolled: true,
          gradient: defaultGradients[idx % defaultGradients.length],
          enrollmentDetails: adm,
        });
      }
    });

    // 4. Compute High-Level Metrics
    const totalPrograms = allPrograms.length;
    const activeEnrollmentTitle =
      enrolledCourses.length > 0 ? (enrolledCourses[0].course || "Enrolled Course") : "None Active";
    const uniqueBatches = new Set(
      enrolledCourses.map((e) => e.batch_name).filter(Boolean)
    ).size || 1;

    return res.json({
      success: true,
      stats: {
        totalPrograms,
        activeEnrollment: activeEnrollmentTitle,
        activeBatches: Math.max(uniqueBatches, 1),
      },
      allPrograms,
      courses: enrolledCourses,
    });
  } catch (err) {
    console.error("Courses fetch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
