import pool from "../config/db.js";

let tableEnsured = false;

export const ensureCourseCategoryTable = async () => {
  if (tableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS course_category (
      id INT(11) NOT NULL AUTO_INCREMENT,
      icon VARCHAR(255) DEFAULT NULL,
      course_id VARCHAR(255) DEFAULT NULL,
      category_name VARCHAR(150) NOT NULL,
      sortorder INT(11) NOT NULL DEFAULT 50,
      status TINYINT(1) NOT NULL DEFAULT 1,
      hide TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_course_cat_status (status),
      KEY idx_course_cat_hide (hide),
      KEY idx_course_cat_sort (sortorder)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  const [cols] = await pool.query("SHOW COLUMNS FROM `course_category` LIKE 'course_id'");
  if (!cols || cols.length === 0) {
    await pool.query("ALTER TABLE `course_category` ADD COLUMN `course_id` VARCHAR(255) DEFAULT NULL AFTER `icon`");
  }
  tableEnsured = true;
};

const normalizeCourseIds = (raw) => {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean).join(",");
  }
  if (raw === null || raw === undefined) return "";
  return String(raw)
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .join(",");
};

// GET /api/lms/course-categories
export const getCourseCategories = async (req, res) => {
  try {
    await ensureCourseCategoryTable();
    const { status, hide, search } = req.query || {};

    const where = [];
    const params = [];

    if (hide === "1" || hide === "true") {
      where.push("hide = 1");
    } else if (hide === "all") {
      // show all
    } else {
      where.push("hide = 0");
    }

    if (status === "1" || status === "0") {
      where.push("status = ?");
      params.push(Number(status));
    }

    if (search && String(search).trim() !== "") {
      const like = `%${String(search).trim()}%`;
      where.push("category_name LIKE ?");
      params.push(like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const [categories] = await pool.query(
      `SELECT id, icon, course_id, category_name, sortorder, status, hide, created_at
       FROM course_category
       ${whereSql}
       ORDER BY sortorder ASC, id DESC`,
      params
    );

    const [courseRows] = await pool.query(
      `SELECT ID, coursename, category, status
       FROM course_new
       WHERE (is_hidden = 0 OR is_hidden IS NULL)
       ORDER BY sortorder ASC, coursename ASC`
    );

    const courseById = new Map();
    (courseRows || []).forEach((c) => courseById.set(String(c.ID), c));

    const enriched = (categories || []).map((cat) => {
      const ids = normalizeCourseIds(cat.course_id)
        .split(",")
        .filter(Boolean);
      const linkedCourses = ids
        .map((cid) => courseById.get(String(cid)))
        .filter(Boolean)
        .map((c) => ({ ID: c.ID, coursename: c.coursename }));
      return {
        ...cat,
        course_ids: ids,
        linked_courses: linkedCourses,
      };
    });

    const [[statsRow]] = await pool.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN hide = 0 AND status = 1 THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN hide = 0 AND status = 0 THEN 1 ELSE 0 END) AS inactive,
        SUM(CASE WHEN hide = 1 THEN 1 ELSE 0 END) AS hidden
      FROM course_category
    `);

    return res.json({
      success: true,
      categories: enriched,
      courses: courseRows || [],
      stats: {
        total: Number(statsRow?.total || 0),
        active: Number(statsRow?.active || 0),
        inactive: Number(statsRow?.inactive || 0),
        hidden: Number(statsRow?.hidden || 0),
      },
    });
  } catch (err) {
    console.error("getCourseCategories error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/lms/course-categories
export const createCourseCategory = async (req, res) => {
  try {
    await ensureCourseCategoryTable();
    const { icon, course_id, course_ids, category_name, sortorder, status, hide } = req.body || {};

    if (!category_name || !String(category_name).trim()) {
      return res.status(400).json({ success: false, message: "Category name is required" });
    }

    const resolvedCourseIds = normalizeCourseIds(course_ids !== undefined ? course_ids : course_id);
    const safeSortOrder = Number.isFinite(Number(sortorder)) ? Number(sortorder) : 50;
    const statusVal = status !== undefined ? (Number(status) === 0 ? 0 : 1) : 1;
    const hideVal = hide !== undefined ? (Number(hide) === 1 ? 1 : 0) : 0;

    const [result] = await pool.query(
      `INSERT INTO course_category (icon, course_id, category_name, sortorder, status, hide)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        icon ? String(icon).trim() : null,
        resolvedCourseIds || null,
        String(category_name).trim(),
        safeSortOrder,
        statusVal,
        hideVal,
      ]
    );

    return res.json({
      success: true,
      id: result.insertId,
      message: "Course category created successfully",
    });
  } catch (err) {
    console.error("createCourseCategory error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/lms/course-categories/:id
export const updateCourseCategory = async (req, res) => {
  try {
    await ensureCourseCategoryTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    const { icon, course_id, course_ids, category_name, sortorder, status, hide } = req.body || {};
    if (!category_name || !String(category_name).trim()) {
      return res.status(400).json({ success: false, message: "Category name is required" });
    }

    const resolvedCourseIds = normalizeCourseIds(course_ids !== undefined ? course_ids : course_id);
    const safeSortOrder = Number.isFinite(Number(sortorder)) ? Number(sortorder) : 50;
    const statusVal = status !== undefined ? (Number(status) === 0 ? 0 : 1) : 1;
    const hideVal = hide !== undefined ? (Number(hide) === 1 ? 1 : 0) : 0;

    await pool.query(
      `UPDATE course_category
       SET icon = ?, course_id = ?, category_name = ?, sortorder = ?, status = ?, hide = ?
       WHERE id = ?`,
      [
        icon ? String(icon).trim() : null,
        resolvedCourseIds || null,
        String(category_name).trim(),
        safeSortOrder,
        statusVal,
        hideVal,
        id,
      ]
    );

    return res.json({ success: true, message: "Course category updated successfully" });
  } catch (err) {
    console.error("updateCourseCategory error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/lms/course-categories/:id/status
export const toggleCourseCategoryStatus = async (req, res) => {
  try {
    await ensureCourseCategoryTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    const { status } = req.body || {};
    if (status === 0 || status === 1 || status === "0" || status === "1") {
      await pool.query("UPDATE course_category SET status = ? WHERE id = ?", [Number(status), id]);
    } else {
      await pool.query("UPDATE course_category SET status = IF(status = 1, 0, 1) WHERE id = ?", [id]);
    }

    return res.json({ success: true, message: "Course category status updated" });
  } catch (err) {
    console.error("toggleCourseCategoryStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/lms/course-categories/:id/hide
export const toggleCourseCategoryHide = async (req, res) => {
  try {
    await ensureCourseCategoryTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    const { hide } = req.body || {};
    if (hide === 0 || hide === 1 || hide === "0" || hide === "1") {
      await pool.query("UPDATE course_category SET hide = ? WHERE id = ?", [Number(hide), id]);
    } else {
      await pool.query("UPDATE course_category SET hide = IF(hide = 1, 0, 1) WHERE id = ?", [id]);
    }

    return res.json({ success: true, message: "Course category visibility updated" });
  } catch (err) {
    console.error("toggleCourseCategoryHide error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/lms/course-categories/:id
export const deleteCourseCategory = async (req, res) => {
  try {
    await ensureCourseCategoryTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    await pool.query("DELETE FROM course_category WHERE id = ?", [id]);
    return res.json({ success: true, message: "Course category deleted successfully" });
  } catch (err) {
    console.error("deleteCourseCategory error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
