import pool from "../config/db.js";

let tableEnsured = false;

export const ensurePastPapersTable = async () => {
  if (tableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS past_papers (
      id INT(11) NOT NULL AUTO_INCREMENT,
      status TINYINT(1) NOT NULL DEFAULT 1,
      hide TINYINT(1) NOT NULL DEFAULT 0,
      title VARCHAR(255) NOT NULL,
      pdf TEXT DEFAULT NULL,
      year INT(11) DEFAULT NULL,
      course VARCHAR(255) NOT NULL,
      price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      is_paid TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_past_papers_course (course),
      KEY idx_past_papers_year (year),
      KEY idx_past_papers_hide (hide)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  try {
    const [priceCol] = await pool.query("SHOW COLUMNS FROM past_papers LIKE 'price'");
    if (!priceCol || priceCol.length === 0) {
      await pool.query("ALTER TABLE past_papers ADD COLUMN price DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER course");
    }
  } catch (_) { }
  try {
    const [paidCol] = await pool.query("SHOW COLUMNS FROM past_papers LIKE 'is_paid'");
    if (!paidCol || paidCol.length === 0) {
      await pool.query("ALTER TABLE past_papers ADD COLUMN is_paid TINYINT(1) NOT NULL DEFAULT 0 AFTER price");
    }
  } catch (_) { }
  tableEnsured = true;
};

// GET /api/lms/past-papers
export const getPastPapers = async (req, res) => {
  try {
    await ensurePastPapersTable();
    const { course, year, status, hide, pricing, search } = req.query || {};

    const where = [];
    const params = [];

    if (hide === "1" || hide === "true") {
      where.push("hide = 1");
    } else if (hide === "all") {
      // show both hidden and visible
    } else {
      where.push("hide = 0");
    }

    if (course && course !== "all") {
      where.push("LOWER(TRIM(course)) = LOWER(TRIM(?))");
      params.push(course);
    }

    if (year && year !== "all") {
      where.push("year = ?");
      params.push(Number(year));
    }

    if (status === "1" || status === "0") {
      where.push("status = ?");
      params.push(Number(status));
    }

    if (pricing === "paid") {
      where.push("(COALESCE(price, 0) > 0 OR is_paid = 1)");
    } else if (pricing === "free") {
      where.push("(COALESCE(price, 0) <= 0 AND (is_paid = 0 OR is_paid IS NULL))");
    }

    if (search && String(search).trim() !== "") {
      const like = `%${String(search).trim()}%`;
      where.push("(title LIKE ? OR course LIKE ? OR CAST(year AS CHAR) LIKE ?)");
      params.push(like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const [papers] = await pool.query(
      `SELECT id, status, hide, title, pdf, year, course, price, is_paid, created_at
       FROM past_papers
       ${whereSql}
       ORDER BY year DESC, id DESC`,
      params
    );

    const [[statsRow]] = await pool.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN hide = 0 AND status = 1 THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN hide = 0 AND status = 0 THEN 1 ELSE 0 END) AS inactive,
        SUM(CASE WHEN hide = 1 THEN 1 ELSE 0 END) AS hidden
      FROM past_papers
    `);

    const [courseRows] = await pool.query(
      `SELECT ID, coursename FROM course_new WHERE (is_hidden = 0 OR is_hidden IS NULL) ORDER BY coursename ASC`
    );

    const [yearRows] = await pool.query(
      `SELECT DISTINCT year FROM past_papers WHERE year IS NOT NULL ORDER BY year DESC`
    );

    return res.json({
      success: true,
      papers: papers || [],
      courses: courseRows || [],
      years: (yearRows || []).map((y) => y.year),
      stats: {
        total: Number(statsRow?.total || 0),
        active: Number(statsRow?.active || 0),
        inactive: Number(statsRow?.inactive || 0),
        hidden: Number(statsRow?.hidden || 0),
      },
    });
  } catch (err) {
    console.error("getPastPapers error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/lms/past-papers
export const createPastPaper = async (req, res) => {
  try {
    await ensurePastPapersTable();
    const { title, pdf, year, course, status, hide, price, is_paid } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: "Title is required" });
    }
    if (!course || !String(course).trim()) {
      return res.status(400).json({ success: false, message: "Course is required" });
    }

    const parsedYear = year !== undefined && year !== null && String(year).trim() !== "" ? Number(year) : null;
    if (parsedYear !== null && (Number.isNaN(parsedYear) || parsedYear < 1950 || parsedYear > 2100)) {
      return res.status(400).json({ success: false, message: "Please enter a valid year" });
    }

    const statusVal = status !== undefined ? (Number(status) === 0 ? 0 : 1) : 1;
    const hideVal = hide !== undefined ? (Number(hide) === 1 ? 1 : 0) : 0;
    const safePrice =
      Number.isFinite(Number(price)) && Number(price) > 0
        ? Number(Number(price).toFixed(2))
        : 0;
    const isPaidVal =
      safePrice > 0 || Number(is_paid) === 1 || is_paid === true ? 1 : 0;

    const [result] = await pool.query(
      `INSERT INTO past_papers (status, hide, title, pdf, year, course, price, is_paid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        statusVal,
        hideVal,
        String(title).trim(),
        pdf ? String(pdf).trim() : null,
        parsedYear,
        String(course).trim(),
        safePrice,
        isPaidVal,
      ]
    );

    return res.json({
      success: true,
      id: result.insertId,
      message: "Past paper added successfully",
    });
  } catch (err) {
    console.error("createPastPaper error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/lms/past-papers/:id
export const updatePastPaper = async (req, res) => {
  try {
    await ensurePastPapersTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    const { title, pdf, year, course, status, hide, price, is_paid } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: "Title is required" });
    }
    if (!course || !String(course).trim()) {
      return res.status(400).json({ success: false, message: "Course is required" });
    }

    const parsedYear = year !== undefined && year !== null && String(year).trim() !== "" ? Number(year) : null;
    const statusVal = status !== undefined ? (Number(status) === 0 ? 0 : 1) : 1;
    const hideVal = hide !== undefined ? (Number(hide) === 1 ? 1 : 0) : 0;
    const safePrice =
      Number.isFinite(Number(price)) && Number(price) > 0
        ? Number(Number(price).toFixed(2))
        : 0;
    const isPaidVal =
      safePrice > 0 || Number(is_paid) === 1 || is_paid === true ? 1 : 0;

    await pool.query(
      `UPDATE past_papers
       SET status = ?, hide = ?, title = ?, pdf = ?, year = ?, course = ?, price = ?, is_paid = ?
       WHERE id = ?`,
      [
        statusVal,
        hideVal,
        String(title).trim(),
        pdf ? String(pdf).trim() : null,
        parsedYear,
        String(course).trim(),
        safePrice,
        isPaidVal,
        id,
      ]
    );

    return res.json({ success: true, message: "Past paper updated successfully" });
  } catch (err) {
    console.error("updatePastPaper error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/lms/past-papers/:id/status
export const togglePastPaperStatus = async (req, res) => {
  try {
    await ensurePastPapersTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    const { status } = req.body || {};
    if (status === 0 || status === 1 || status === "0" || status === "1") {
      await pool.query("UPDATE past_papers SET status = ? WHERE id = ?", [Number(status), id]);
    } else {
      await pool.query("UPDATE past_papers SET status = IF(status = 1, 0, 1) WHERE id = ?", [id]);
    }

    return res.json({ success: true, message: "Past paper status updated" });
  } catch (err) {
    console.error("togglePastPaperStatus error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/lms/past-papers/:id/hide
export const togglePastPaperHide = async (req, res) => {
  try {
    await ensurePastPapersTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    const { hide } = req.body || {};
    if (hide === 0 || hide === 1 || hide === "0" || hide === "1") {
      await pool.query("UPDATE past_papers SET hide = ? WHERE id = ?", [Number(hide), id]);
    } else {
      await pool.query("UPDATE past_papers SET hide = IF(hide = 1, 0, 1) WHERE id = ?", [id]);
    }

    return res.json({ success: true, message: "Past paper visibility updated" });
  } catch (err) {
    console.error("togglePastPaperHide error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/lms/past-papers/:id
export const deletePastPaper = async (req, res) => {
  try {
    await ensurePastPapersTable();
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Valid ID is required" });

    await pool.query("DELETE FROM past_papers WHERE id = ?", [id]);
    return res.json({ success: true, message: "Past paper deleted successfully" });
  } catch (err) {
    console.error("deletePastPaper error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
