import pool from "../config/db.js";
import { fetchVerificationMapForTests } from "../../utils/testVerification.js";

/**
 * Get Student Dashboard Summary Stats
 */
export const getDashboardSummary = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;
    const studentName = req.student.name || "";

    // 1. Get Enrolled Admissions
    const [admissions] = await pool.query(
      `SELECT a.id, a.admission_no, a.course_id, a.course, a.batch_id, a.batch_name, 
              a.total_fee, a.additional_charges, a.discount, a.discount_reason, 
              a.net_fee, a.admission_date, a.status 
       FROM admissions a 
       WHERE (a.student_id = ? OR a.student_id = ? OR a.student_code = ?) 
         AND (a.is_hidden = 0 OR a.is_hidden IS NULL)
       ORDER BY a.id DESC`,
      [studentDbId, studentCode, studentCode]
    );

    const admissionIds = admissions.map((a) => a.id);

    // 2. Fetch Payments against these admissions
    let payments = [];
    if (admissionIds.length > 0) {
      const [pmts] = await pool.query(
        `SELECT id, admission_id, amount, payment_mode, transaction_id, payment_date, status 
         FROM student_payments 
         WHERE (admission_id IN (?) OR (student_id = ? AND admission_id IS NULL))
           AND (is_hidden = 0 OR is_hidden IS NULL)
         ORDER BY payment_date DESC, id DESC`,
        [admissionIds, studentDbId]
      );
      payments = pmts;
    }

    // 3. Compute admission-wise fee totals
    let totalCourseFees = 0;
    let totalAdditionalCharges = 0;
    let totalDiscount = 0;
    let totalNetPayable = 0;
    let totalPaid = 0;

    admissions.forEach((adm) => {
      const base = Number(adm.total_fee || 0);
      const add = Number(adm.additional_charges || 0);
      const disc = Number(adm.discount || 0);
      const net = Math.max(0, base + add - disc);

      const paidForAdm = payments
        .filter((p) => String(p.admission_id) === String(adm.id))
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);

      totalCourseFees += base;
      totalAdditionalCharges += add;
      totalDiscount += disc;
      totalNetPayable += net;
      totalPaid += paidForAdm;
    });

    // Also include any payments with null admission_id only if student has admissions
    if (admissions.length > 0) {
      const orphanPaid = payments
        .filter((p) => !p.admission_id)
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
      totalPaid += orphanPaid;
    }

    const totalOutstanding = Math.max(0, totalNetPayable - totalPaid);

    // 4. Attendance Statistics
    let totalClasses = 0;
    let presentClasses = 0;
    let absentClasses = 0;
    let lateClasses = 0;
    let attendancePercentage = 0;

    // A student can ONLY have attendance if they are enrolled in admissions/courses
    if (admissions.length > 0) {
      const [attStats] = await pool.query(
        `SELECT 
            COUNT(*) as total_classes,
            SUM(CASE WHEN LOWER(status) = 'present' THEN 1 ELSE 0 END) as present_count,
            SUM(CASE WHEN LOWER(status) = 'absent' THEN 1 ELSE 0 END) as absent_count,
            SUM(CASE WHEN LOWER(status) = 'late' THEN 1 ELSE 0 END) as late_count
         FROM lms_attendance 
         WHERE ((student_id = ? AND LOWER(TRIM(student_name)) = LOWER(TRIM(?))) OR student_id = ?) 
           AND (is_hidden = 0 OR is_hidden IS NULL)`,
        [studentDbId, studentName, studentCode]
      );

      totalClasses = Number(attStats[0]?.total_classes || 0);
      presentClasses = Number(attStats[0]?.present_count || 0);
      absentClasses = Number(attStats[0]?.absent_count || 0);
      lateClasses = Number(attStats[0]?.late_count || 0);
      attendancePercentage = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 100) : 0;
    }

    // 5. Active Batches list
    const batchNames = admissions.map((a) => a.batch_name).filter(Boolean);

    // 6. Upcoming Live Classes
    let liveClasses = [];
    if (batchNames.length > 0) {
      const [live] = await pool.query(
        `SELECT id, title, batch_name, start_time, duration_minutes, teacher_link, student_link, status 
         FROM tutorarc_live_class 
         WHERE batch_name IN (?) 
           AND status != 'ended'
         ORDER BY start_time ASC 
         LIMIT 4`,
        [batchNames]
      );
      liveClasses = live;
    }

    // 7. Recent Announcements
    const [announcements] = await pool.query(
      `SELECT id, title, message, priority, created_at 
       FROM lms_announcements 
       ORDER BY id DESC 
       LIMIT 5`
    );

    // 8. Academic Modules Summary (Materials, Assignments, Tests)
    let academicStats = {
      totalMaterials: 0,
      totalAssignments: 0,
      submittedAssignments: 0,
      totalTests: 0,
      attemptedTests: 0,
    };

    try {
      if (admissions.length > 0) {
        const enrolledBatchIds = admissions.map((a) => a.batch_id).filter(Boolean);
        const enrolledCourseIds = admissions.map((a) => a.course_id).filter(Boolean);

        // Batch-filtered study materials count
        const [matRow] = await pool.query(
          `SELECT COUNT(*) as c FROM lms_materials 
           WHERE (status = 'Published' OR status = 1 OR status IS NULL)
             AND (
               batch_id IN (?) 
               OR (batch_id IS NULL AND course_id IN (?))
             )`,
          [
            enrolledBatchIds.length > 0 ? enrolledBatchIds : [-1],
            enrolledCourseIds.length > 0 ? enrolledCourseIds : [-1],
          ]
        );
        academicStats.totalMaterials = Number(matRow[0]?.c || 0);

        // Batch-filtered test series count (Published + Verified only)
        const [testRows] = await pool.query(
          `SELECT id FROM lms_course_tests 
           WHERE status = 'Published' 
             AND (is_hidden = 0 OR is_hidden IS NULL)
             AND (
               batch_id IN (?) 
               OR (batch_id IS NULL AND course_id IN (?))
             )`,
          [
            enrolledBatchIds.length > 0 ? enrolledBatchIds : [-1],
            enrolledCourseIds.length > 0 ? enrolledCourseIds : [-1],
          ]
        );
        const { verificationByTestId } = await fetchVerificationMapForTests(
          pool,
          testRows.map((t) => t.id)
        );
        academicStats.totalTests = testRows.filter((t) => verificationByTestId[t.id]?.is_verified).length;
      } else {
        academicStats.totalMaterials = 0;
        academicStats.totalTests = 0;
      }

      const [assgRow] = await pool.query(`SELECT COUNT(*) as c FROM lms_assignments WHERE status = 1`);
      academicStats.totalAssignments = Number(assgRow[0]?.c || 0);

      if (admissions.length > 0) {
        const [subRow] = await pool.query(
          `SELECT COUNT(*) as c FROM lms_submissions WHERE (student_id = ? OR student_id = ?)`,
          [studentDbId, studentCode]
        );
        academicStats.submittedAssignments = Number(subRow[0]?.c || 0);

        const [attRow] = await pool.query(
          `SELECT COUNT(*) as c FROM lms_test_attempts WHERE (student_id = ? OR student_id = ?)`,
          [studentDbId, studentCode]
        );
        academicStats.attemptedTests = Number(attRow[0]?.c || 0);
      }
    } catch (e) {
      console.warn("Could not fetch academic counts:", e.message);
    }

    // 9. Recent Results (only if student is enrolled or has matching result records)
    let recentResults = [];
    if (admissions.length > 0) {
      try {
        const [results] = await pool.query(
          `SELECT id, test_id, marks_obtained, max_marks, \`rank\`, percentile, status, result_date 
           FROM lms_results 
           WHERE (student_id = ? OR student_id = ?)
             AND (is_hidden = 0 OR is_hidden IS NULL)
           ORDER BY id DESC 
           LIMIT 3`,
          [studentDbId, studentCode]
        );
        recentResults = results;
      } catch (_rErr) {
        recentResults = [];
      }
    }

    // 10. Real 7-Day Weekly Study Activity (Classes Attended + Materials / Submissions / Tests)
    const dayShortNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayFullNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const activityMap = new Map();
    const todayDate = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayDate);
      d.setDate(todayDate.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const dayNum = String(d.getDate()).padStart(2, "0");
      const iso = `${y}-${m}-${dayNum}`;
      const dow = d.getDay();
      activityMap.set(iso, {
        iso,
        day: i === 0 ? "Today" : dayShortNames[dow],
        label: i === 0 ? "Today" : dayShortNames[dow],
        fullDay: i === 0 ? "Today" : dayFullNames[dow],
        classes: 0,
        materials: 0,
        count: 0,
      });
    }

    if (admissions.length > 0) {
      try {
        const [attDaily] = await pool.query(
          `SELECT DATE(class_date) as d, COUNT(*) as c
           FROM lms_attendance
           WHERE ((student_id = ? AND LOWER(TRIM(student_name)) = LOWER(TRIM(?))) OR student_id = ?)
             AND LOWER(status) IN ('present', 'late')
             AND DATE(class_date) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
             AND (is_hidden = 0 OR is_hidden IS NULL)
           GROUP BY DATE(class_date)`,
          [studentDbId, studentName, studentCode]
        );
        attDaily.forEach((row) => {
          const iso = row.d instanceof Date
            ? `${row.d.getFullYear()}-${String(row.d.getMonth() + 1).padStart(2, "0")}-${String(row.d.getDate()).padStart(2, "0")}`
            : String(row.d || "").slice(0, 10);
          if (activityMap.has(iso)) {
            activityMap.get(iso).classes += Number(row.c || 0);
          }
        });
      } catch (_) {}

      try {
        const enrolledBatchIds = admissions.map((a) => a.batch_id).filter(Boolean);
        const enrolledCourseIds = admissions.map((a) => a.course_id).filter(Boolean);
        const [matDaily] = await pool.query(
          `SELECT DATE(created_at) as d, COUNT(*) as c
           FROM lms_materials
           WHERE (status = 'Published' OR status = 1 OR status IS NULL)
             AND (batch_id IN (?) OR (batch_id IS NULL AND course_id IN (?)))
             AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
           GROUP BY DATE(created_at)`,
          [
            enrolledBatchIds.length > 0 ? enrolledBatchIds : [-1],
            enrolledCourseIds.length > 0 ? enrolledCourseIds : [-1],
          ]
        );
        matDaily.forEach((row) => {
          const iso = row.d instanceof Date
            ? `${row.d.getFullYear()}-${String(row.d.getMonth() + 1).padStart(2, "0")}-${String(row.d.getDate()).padStart(2, "0")}`
            : String(row.d || "").slice(0, 10);
          if (activityMap.has(iso)) {
            activityMap.get(iso).materials += Number(row.c || 0);
          }
        });
      } catch (_) {}

      try {
        const [subDaily] = await pool.query(
          `SELECT DATE(created_at) as d, COUNT(*) as c
           FROM lms_submissions
           WHERE (student_id = ? OR student_id = ?)
             AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
           GROUP BY DATE(created_at)`,
          [studentDbId, studentCode]
        );
        subDaily.forEach((row) => {
          const iso = row.d instanceof Date
            ? `${row.d.getFullYear()}-${String(row.d.getMonth() + 1).padStart(2, "0")}-${String(row.d.getDate()).padStart(2, "0")}`
            : String(row.d || "").slice(0, 10);
          if (activityMap.has(iso)) {
            activityMap.get(iso).materials += Number(row.c || 0);
          }
        });
      } catch (_) {}

      try {
        const [testDaily] = await pool.query(
          `SELECT DATE(created_at) as d, COUNT(*) as c
           FROM lms_test_attempts
           WHERE (student_id = ? OR student_id = ?)
             AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
           GROUP BY DATE(created_at)`,
          [studentDbId, studentCode]
        );
        testDaily.forEach((row) => {
          const iso = row.d instanceof Date
            ? `${row.d.getFullYear()}-${String(row.d.getMonth() + 1).padStart(2, "0")}-${String(row.d.getDate()).padStart(2, "0")}`
            : String(row.d || "").slice(0, 10);
          if (activityMap.has(iso)) {
            activityMap.get(iso).materials += Number(row.c || 0);
          }
        });
      } catch (_) {}
    }

    const weeklyActivity = Array.from(activityMap.values()).map((d) => ({
      ...d,
      count: d.classes + d.materials,
    }));

    return res.json({
      success: true,
      stats: {
        enrolledCoursesCount: admissions.length,
        activeBatchesCount: new Set(batchNames).size,
        attendancePercentage,
        totalClassesAttended: presentClasses,
        totalClassesScheduled: totalClasses,
        hasAdmissions: admissions.length > 0,
        attendanceBreakdown: {
          present: presentClasses,
          absent: absentClasses,
          late: lateClasses,
          total: totalClasses,
          percentage: attendancePercentage,
        },
        fees: {
          totalCourseFees,
          totalAdditionalCharges,
          totalDiscount,
          totalNetPayable,
          totalPaid,
          totalOutstanding,
          hasAdmissions: admissions.length > 0,
        },
        academics: academicStats,
      },
      enrolledAdmissions: admissions.slice(0, 3),
      upcomingClasses: liveClasses,
      announcements,
      recentResults,
      weeklyActivity,
    });
  } catch (err) {
    console.error("Dashboard summary error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
