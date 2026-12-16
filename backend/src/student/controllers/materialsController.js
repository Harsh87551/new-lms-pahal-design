import pool from "../config/db.js";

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
      } catch (_e) {}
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
 * Helper: Strict check if a study material is assigned to one of student's enrolled batches
 */
export const isMaterialAllowedForStudent = (material, batchContext) => {
  if (!batchContext || !batchContext.hasEnrolledBatches) {
    return false;
  }

  const mBatchIdRaw = material.batch_id ? String(material.batch_id).trim() : "";
  const mBatchNameRaw = material.batch_name ? String(material.batch_name).trim().toLowerCase() : "";
  const mCourseId = material.course_id ? String(material.course_id).trim() : null;
  const mCourseName = material.course_name ? String(material.course_name).trim().toLowerCase() : null;

  const mBatchIds = mBatchIdRaw
    ? mBatchIdRaw.split(",").map((s) => s.trim()).filter((s) => s && s !== "0" && s !== "null")
    : [];
  const mBatchNames = mBatchNameRaw
    ? mBatchNameRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const wildcardSet = new Set(["all batches", "open to all", "all", "all enrolled batches"]);
  const hasWildcardBatch = mBatchNames.some((n) => wildcardSet.has(n));
  const explicitBatchNames = mBatchNames.filter((n) => !wildcardSet.has(n));

  // 1. Check explicit batch IDs (supports single ID or comma-separated IDs)
  if (mBatchIds.length > 0 && mBatchIds.some((id) => batchContext.enrolledBatchIds.has(id))) {
    return true;
  }

  // 2. Check explicit batch names (supports single name or comma-separated multi-batch names)
  if (explicitBatchNames.length > 0 && explicitBatchNames.some((name) => batchContext.enrolledBatchNames.has(name))) {
    return true;
  }

  // If specific batches were assigned (and not a wildcard), do not leak to other batches
  if ((mBatchIds.length > 0 || explicitBatchNames.length > 0) && !hasWildcardBatch) {
    return false;
  }

  // 3. If material is set to All Batches for a specific course, match by course_id or course_name
  if (mCourseId && mCourseId !== "0" && mCourseId !== "null") {
    return (
      batchContext.enrolledCourseIds.has(mCourseId) ||
      (Boolean(mCourseName) && batchContext.enrolledCourseNames.has(mCourseName))
    );
  }

  // 4. Material is set to All Batches & All Courses -> visible to all enrolled students
  return true;
};

/**
 * Get Study Materials for Student's Enrolled Batch Only
 */
export const getStudentMaterials = async (req, res) => {
  try {
    const studentDbId = req.student.id;
    const studentCode = req.student.student_id;

    // 1. Resolve student's enrolled batch & course context
    const batchContext = await getStudentBatchEnrollmentContext(studentDbId, studentCode);

    // If student is not enrolled in any batch, strictly return empty materials
    if (!batchContext.hasEnrolledBatches) {
      return res.json({
        success: true,
        materials: [],
        enrolledBatches: [],
        meta: {
          batches: [],
          categories: [],
        },
        message: "No batch enrollment found for your student profile.",
      });
    }

    // 2. Query all published study materials
    const [allMaterials] = await pool.query(
      `SELECT m.id, m.title, m.course_id, m.subject_id, m.batch_id, m.batch_name, m.category, 
              m.file_url, m.file_name, m.file_size, m.file_type, m.description, m.is_downloadable, 
              m.downloads_count, m.price, m.created_at, c.coursename as course_name
       FROM lms_materials m
       LEFT JOIN course_new c ON m.course_id = c.ID
       WHERE LOWER(TRIM(COALESCE(m.status, 'Published'))) IN ('published', 'active', '1', '')
       ORDER BY m.id DESC`
    );

    // 3. Strictly filter materials to only those assigned to student's enrolled batch(es)
    const studentMaterials = allMaterials
      .filter((mat) => isMaterialAllowedForStudent(mat, batchContext))
      .map((mat) => {
        const matBatchIds = mat.batch_id ? String(mat.batch_id).split(",").map((s) => s.trim()) : [];
        const matBatchNames = mat.batch_name ? String(mat.batch_name).split(",").map((s) => s.trim().toLowerCase()) : [];
        const matchingBatch = batchContext.batchList.find(
          (b) =>
            (b.batch_id && matBatchIds.includes(String(b.batch_id))) ||
            (b.batch_name && matBatchNames.includes(b.batch_name.toLowerCase().trim())) ||
            (mat.course_id && String(b.course_id) === String(mat.course_id))
        );

        return {
          ...mat,
          assigned_batch_name: mat.batch_name || (!mat.batch_id ? "All Batches" : matchingBatch?.batch_name) || "Enrolled Batch",
          batch_name: mat.batch_name || (!mat.batch_id ? "All Batches" : matchingBatch?.batch_name) || "Enrolled Batch",
          course_name: mat.course_name || matchingBatch?.course || "All Courses",
          is_enrolled: true,
        };
      });

    // 4. Extract categories for filter
    const categoriesSet = new Set();
    studentMaterials.forEach((m) => {
      if (m.category) categoriesSet.add(m.category);
    });

    return res.json({
      success: true,
      materials: studentMaterials,
      enrolledBatches: batchContext.batchList,
      meta: {
        batches: batchContext.batchList,
        categories: Array.from(categoriesSet).sort(),
      },
    });
  } catch (err) {
    console.error("Study materials fetch error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
