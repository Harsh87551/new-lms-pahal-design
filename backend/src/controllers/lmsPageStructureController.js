import pool from "../config/db.js";

// ==========================================
// 8. DEDICATED LMS PAGE STRUCTURE & SIDEBAR
// ==========================================

export const DEFAULT_LMS_PAGES = [
  { id: 1, category: 1, pagename: 'Dashboard', page_url: '#', sort: '1.00', submenudetails: '101,102', tab_icon: 'glyphicon glyphicon-th-large', icon_color: '#4f46e5', status: 1 },
  { id: 101, category: 0, pagename: 'Admin Dashboard', page_url: 'admin-dashboard', sort: '1.01', tab_icon: 'fa fa-circle-o', icon_color: '#AAAAAA', status: 1 },
  { id: 102, category: 0, pagename: 'Faculty / User Dashboard', page_url: 'user-dashboard', sort: '1.02', tab_icon: 'fa fa-circle-o', icon_color: '#AAAAAA', status: 1 },

  { id: 200, category: 2, pagename: 'ACADEMIC & COURSE MANAGEMENT', page_url: '#', sort: '2.00', tab_icon: 'fa fa-book', icon_color: '#4f46e5', status: 1 },
  { id: 210, category: 1, pagename: 'Students Resources', page_url: '#', sort: '2.10', submenudetails: '211,214,213,221,222,223,226,321', tab_icon: 'fa fa-graduation-cap', icon_color: '#4f46e5', status: 1 },
  { id: 211, category: 0, pagename: 'Course Management', page_url: 'courses', sort: '2.11', tab_icon: 'fa fa-book', icon_color: '#AAAAAA', status: 1 },
  { id: 214, category: 0, pagename: 'Course Categories', page_url: 'course-category', sort: '2.12', tab_icon: 'fa fa-tags', icon_color: '#AAAAAA', status: 1 },
  { id: 212, category: 0, pagename: 'Subjects & Modules', page_url: 'subjects', sort: '2.12', tab_icon: 'fa fa-cubes', icon_color: '#AAAAAA', status: 0 },
  { id: 213, category: 0, pagename: 'Batch Management', page_url: 'batches', sort: '2.13', tab_icon: 'fa fa-users', icon_color: '#AAAAAA', status: 1 },
  { id: 220, category: 1, pagename: 'Online Classroom', page_url: '#', sort: '2.20', submenudetails: '221,222,223', tab_icon: 'fa fa-video-camera', icon_color: '#4f46e5', status: 0 },
  { id: 221, category: 0, pagename: 'Online Classes', page_url: 'classes', sort: '2.21', tab_icon: 'fa fa-desktop', icon_color: '#AAAAAA', status: 1 },
  { id: 222, category: 0, pagename: 'Recorded Video', page_url: 'lessons', sort: '2.22', tab_icon: 'fa fa-play-circle', icon_color: '#AAAAAA', status: 1 },
  { id: 223, category: 0, pagename: 'Study Material', page_url: 'materials', sort: '2.23', tab_icon: 'fa fa-file-text-o', icon_color: '#AAAAAA', status: 1 },
  { id: 226, category: 0, pagename: 'Past Papers', page_url: 'past-papers', sort: '2.26', tab_icon: 'fa fa-file-pdf-o', icon_color: '#AAAAAA', status: 1 },

  { id: 300, category: 2, pagename: 'EXAMS & ASSESSMENTS', page_url: '#', sort: '3.00', tab_icon: 'fa fa-check-square-o', icon_color: '#4f46e5', status: 0 },
  { id: 310, category: 1, pagename: 'Assignments & Homework', page_url: '#', sort: '3.10', submenudetails: '311,312', tab_icon: 'fa fa-tasks', icon_color: '#4f46e5', status: 0 },
  { id: 311, category: 0, pagename: 'All Assignments', page_url: 'assignments', sort: '3.11', tab_icon: 'fa fa-list-alt', icon_color: '#AAAAAA', status: 0 },
  { id: 312, category: 0, pagename: 'Student Submissions', page_url: 'submissions', sort: '3.12', tab_icon: 'fa fa-check-square-o', icon_color: '#AAAAAA', status: 0 },
  { id: 320, category: 1, pagename: 'Quizzes & Online Tests', page_url: '#', sort: '3.20', submenudetails: '321,322,323,324', tab_icon: 'fa fa-trophy', icon_color: '#4f46e5', status: 0 },
  { id: 321, category: 0, pagename: 'Test Series', page_url: 'test-series', sort: '3.21', tab_icon: 'fa fa-trophy', icon_color: '#AAAAAA', status: 1 },
  { id: 322, category: 0, pagename: 'Quizzes & Mock Tests', page_url: 'quizzes', sort: '3.22', tab_icon: 'fa fa-clock-o', icon_color: '#AAAAAA', status: 0 },
  { id: 323, category: 0, pagename: 'Test Results & Rankings', page_url: 'results', sort: '3.23', tab_icon: 'fa fa-bar-chart', icon_color: '#AAAAAA', status: 0 },
  { id: 324, category: 0, pagename: 'Scholarship Entrance Exam', page_url: 'scholarship-test', sort: '3.24', tab_icon: 'fa fa-star', icon_color: '#AAAAAA', status: 0 },

  { id: 400, category: 2, pagename: 'STUDENTS & ADMISSIONS', page_url: '#', sort: '4.00', tab_icon: 'fa fa-users', icon_color: '#4f46e5', status: 1 },
  { id: 410, category: 1, pagename: 'Student Management', page_url: '#', sort: '4.10', submenudetails: '411,413', tab_icon: 'fa fa-user-plus', icon_color: '#4f46e5', status: 1 },
  { id: 411, category: 0, pagename: 'Student Details', page_url: 'students', sort: '4.11', tab_icon: 'fa fa-address-book-o', icon_color: '#AAAAAA', status: 1 },
  { id: 412, category: 0, pagename: 'New Student Enrolment', page_url: 'add-student', sort: '4.12', tab_icon: 'fa fa-plus-circle', icon_color: '#AAAAAA', status: 0 },
  { id: 413, category: 0, pagename: 'Admission Details', page_url: 'admissions', sort: '4.13', tab_icon: 'fa fa-id-card-o', icon_color: '#AAAAAA', status: 1 },
  { id: 414, category: 0, pagename: 'Daily Attendance', page_url: 'attendance', sort: '4.14', tab_icon: 'fa fa-calendar-check-o', icon_color: '#AAAAAA', status: 0 },

  { id: 500, category: 2, pagename: 'FEES & ACCOUNTS', page_url: '#', sort: '5.00', tab_icon: 'fa fa-inr', icon_color: '#4f46e5', status: 1 },
  { id: 510, category: 1, pagename: 'Fee Management', page_url: '#', sort: '5.10', submenudetails: '511,512', tab_icon: 'fa fa-inr', icon_color: '#4f46e5', status: 1 },
  { id: 511, category: 0, pagename: 'Paid Fee', page_url: 'received-fee', sort: '5.11', tab_icon: 'fa fa-money', icon_color: '#AAAAAA', status: 1 },
  { id: 512, category: 0, pagename: 'Pending Fee', page_url: 'outstanding-fee', sort: '5.12', tab_icon: 'fa fa-exclamation-circle', icon_color: '#AAAAAA', status: 1 },

  { id: 600, category: 2, pagename: 'COMMUNICATION & REPORTS', page_url: '#', sort: '6.00', tab_icon: 'fa fa-bullhorn', icon_color: '#4f46e5', status: 1 },
  { id: 610, category: 1, pagename: 'Notice & Announcements', page_url: 'announcements', sort: '6.10', submenudetails: '', tab_icon: 'fa fa-bullhorn', icon_color: '#4f46e5', status: 1 },
  { id: 620, category: 1, pagename: 'Centre & Campus Directory', page_url: 'centre-details', sort: '6.20', submenudetails: '', tab_icon: 'fa fa-building-o', icon_color: '#4f46e5', status: 1 },
  { id: 630, category: 1, pagename: 'Academic Performance Report', page_url: 'performance-report', sort: '6.30', submenudetails: '', tab_icon: 'fa fa-line-chart', icon_color: '#4f46e5', status: 1 },

  { id: 700, category: 2, pagename: 'SYSTEM & WEB ADMIN CONTROL', page_url: '#', sort: '7.00', tab_icon: 'fa fa-cogs', icon_color: '#4f46e5', status: 1 },
  { id: 710, category: 1, pagename: 'Administration & Settings', page_url: '#', sort: '7.10', submenudetails: '711,712,713,714,715,716', tab_icon: 'fa fa-cogs', icon_color: '#4f46e5', status: 1 },
  { id: 711, category: 0, pagename: 'LMS Page Structure', page_url: 'page-structure-lms', sort: '7.11', tab_icon: 'fa fa-sitemap', icon_color: '#AAAAAA', status: 1 },
  { id: 712, category: 0, pagename: 'Website Settings', page_url: 'website-settings', sort: '7.12', tab_icon: 'fa fa-globe', icon_color: '#AAAAAA', status: 1 },
  { id: 713, category: 0, pagename: 'Staff Access & Permissions', page_url: 'user-access', sort: '7.13', tab_icon: 'fa fa-shield', icon_color: '#AAAAAA', status: 1 },
  { id: 714, category: 0, pagename: 'Menu Icons Upload', page_url: 'icon-menu', sort: '7.14', tab_icon: 'fa fa-picture-o', icon_color: '#AAAAAA', status: 1 },
  { id: 715, category: 0, pagename: 'User Activity Logs', page_url: 'user-log-file', sort: '7.15', tab_icon: 'fa fa-file-code-o', icon_color: '#AAAAAA', status: 1 },
  { id: 716, category: 0, pagename: 'Super Admin Institute Profile', page_url: 'institute', sort: '7.16', tab_icon: 'fa fa-institution', icon_color: '#AAAAAA', status: 1 },
];

export const getLmsPageStructure = async (req, res) => {
  try {
    const { search, status, category } = req.query;

    // Check if table exists
    try {
      const [tableCheck] = await pool.query("SHOW TABLES LIKE 'lms_page_structure'");
      if (!tableCheck || tableCheck.length === 0) {
        return res.json({
          success: true,
          stats: { active: 30, inactive: 0, archive: 0, total: 30, sectionCount: 6, mainCount: 11, subCount: 19 },
          count: DEFAULT_LMS_PAGES.length,
          pages: DEFAULT_LMS_PAGES,
        });
      }
    } catch (e) {}

    // Calculate dynamic stats
    let activeCount = 0;
    let inactiveCount = 0;
    let archiveCount = 0;
    let sectionCount = 0;
    let mainCount = 0;
    let subCount = 0;
    let totalCount = 0;

    try {
      const [statsRows] = await pool.query(
        "SELECT status, category, hide, COUNT(*) as count FROM `lms_page_structure` GROUP BY status, category, hide"
      );
      for (const row of statsRows) {
        const c = Number(row.count);
        if (Number(row.hide) === 1) {
          archiveCount += c;
          continue;
        }
        totalCount += c;
        if (Number(row.status) === 1) activeCount += c;
        else inactiveCount += c;

        if (Number(row.category) === 2) sectionCount += c;
        else if (Number(row.category) === 1) mainCount += c;
        else if (Number(row.category) === 0) subCount += c;
      }
    } catch (e) {
      console.warn("Stats query notice:", e.message);
    }

    // Build filter query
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
      `SELECT id as ID, id, category, pagename, page_url, sort, submenudetails, tab_icon, icon_color, status, allotstatus, hide, created_at, updated_at 
       FROM \`lms_page_structure\` ${whereSql} 
       ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, id ASC`,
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
      count: rows.length,
      pages: rows,
    });
  } catch (error) {
    console.error("Error in getLmsPageStructure:", error);
    return res.json({
      success: true,
      stats: { active: DEFAULT_LMS_PAGES.length, inactive: 0, archive: 0, total: DEFAULT_LMS_PAGES.length, sectionCount: 6, mainCount: 11, subCount: 19 },
      count: DEFAULT_LMS_PAGES.length,
      pages: DEFAULT_LMS_PAGES,
    });
  }
};

export const addLmsPageStructure = async (req, res) => {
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
      icon_color = "#2563eb",
      parent_id,
    } = req.body;

    if (!pagename || !pagename.trim()) {
      return res.status(400).json({ success: false, message: "Page name is required" });
    }

    const [result] = await pool.query(
      `INSERT INTO \`lms_page_structure\` 
       (category, pagename, page_url, sort, submenudetails, tab_icon, icon_color, status, allotstatus, hide) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        Number(category),
        pagename.trim(),
        page_url ? page_url.trim() : (Number(category) === 2 ? "#" : "#"),
        String(sort || "1.00"),
        submenudetails || "",
        tab_icon || "fa fa-circle-o",
        icon_color || "#2563eb",
        Number(status),
        Number(allotstatus),
      ]
    );

    const newId = result.insertId;

    // If a parent_id is passed for submenu, append to parent's submenudetails
    if (Number(category) === 0 && parent_id) {
      try {
        const [[parent]] = await pool.query("SELECT id, submenudetails FROM `lms_page_structure` WHERE id = ?", [parent_id]);
        if (parent) {
          const existing = parent.submenudetails ? parent.submenudetails.split(",").map((s) => s.trim()).filter(Boolean) : [];
          if (!existing.includes(String(newId))) {
            existing.push(String(newId));
            await pool.query("UPDATE `lms_page_structure` SET submenudetails = ? WHERE id = ?", [existing.join(","), parent_id]);
          }
        }
      } catch (errParent) {
        console.warn("Parent submenudetails append error:", errParent.message);
      }
    }

    return res.json({
      success: true,
      message: "LMS Page added successfully",
      id: newId,
    });
  } catch (error) {
    console.error("Error in addLmsPageStructure:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateLmsPageStructure = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      pagename,
      page_url,
      category,
      sort,
      status,
      allotstatus,
      tab_icon,
      submenudetails,
      icon_color,
      hide,
    } = req.body;

    const updates = [];
    const params = [];

    if (pagename !== undefined) {
      updates.push("`pagename` = ?");
      params.push(pagename.trim());
    }
    if (page_url !== undefined) {
      updates.push("`page_url` = ?");
      params.push(page_url.trim());
    }
    if (category !== undefined) {
      updates.push("`category` = ?");
      params.push(Number(category));
    }
    if (sort !== undefined) {
      updates.push("`sort` = ?");
      params.push(String(sort));
    }
    if (status !== undefined) {
      updates.push("`status` = ?");
      params.push(Number(status));
    }
    if (allotstatus !== undefined) {
      updates.push("`allotstatus` = ?");
      params.push(Number(allotstatus));
    }
    if (tab_icon !== undefined) {
      updates.push("`tab_icon` = ?");
      params.push(tab_icon);
    }
    if (submenudetails !== undefined) {
      updates.push("`submenudetails` = ?");
      params.push(submenudetails);
    }
    if (icon_color !== undefined) {
      updates.push("`icon_color` = ?");
      params.push(icon_color);
    }
    if (hide !== undefined) {
      updates.push("`hide` = ?");
      params.push(Number(hide));
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }

    params.push(id);
    await pool.query(`UPDATE \`lms_page_structure\` SET ${updates.join(", ")} WHERE \`id\` = ?`, params);

    return res.json({ success: true, message: "LMS Page updated successfully" });
  } catch (error) {
    console.error("Error in updateLmsPageStructure:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteLmsPageStructure = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE `lms_page_structure` SET `hide` = 1 WHERE `id` = ?", [id]);
    return res.json({ success: true, message: "LMS Page removed successfully" });
  } catch (error) {
    console.error("Error in deleteLmsPageStructure:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const batchLmsPageStructure = async (req, res) => {
  try {
    const { action, ids } = req.body;
    if (!action || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "Valid action and IDs array are required" });
    }

    if (action === "ON") {
      await pool.query(
        `UPDATE \`lms_page_structure\` SET \`status\` = 1 WHERE \`id\` IN (${ids.map(() => "?").join(",")})`,
        ids
      );
    } else if (action === "OFF") {
      await pool.query(
        `UPDATE \`lms_page_structure\` SET \`status\` = 0 WHERE \`id\` IN (${ids.map(() => "?").join(",")})`,
        ids
      );
    } else if (action === "Delete") {
      await pool.query(
        `UPDATE \`lms_page_structure\` SET \`hide\` = 1 WHERE \`id\` IN (${ids.map(() => "?").join(",")})`,
        ids
      );
    } else {
      return res.status(400).json({ success: false, message: "Unsupported action: " + action });
    }

    return res.json({
      success: true,
      message: `Batch action "${action}" applied to ${ids.length} records successfully`,
    });
  } catch (error) {
    console.error("Error in batchLmsPageStructure:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getLmsSidebarMenu = async (req, res) => {
  try {
    let pages = [];
    try {
      const [rows] = await pool.query(
        "SELECT id as ID, category, pagename, page_url, sort, submenudetails, tab_icon, icon_color, status, allotstatus, hide FROM `lms_page_structure` WHERE status = 1 AND hide = 0 ORDER BY CAST(sort AS DECIMAL(10,2)) ASC, id ASC"
      );
      if (rows && rows.length > 0) {
        pages = rows;
      }
    } catch (e) {}

    if (pages.length === 0) {
      pages = DEFAULT_LMS_PAGES;
    }

    const subMenuMap = new Map();
    pages.filter((p) => Number(p.category) === 0).forEach((sub) => subMenuMap.set(String(sub.ID), sub));

    const mainAndSections = pages.filter((p) => Number(p.category) === 1 || Number(p.category) === 2);

    const menuTree = mainAndSections.map((main) => {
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

      let subItems = [];
      if (main.submenudetails) {
        const ids = String(main.submenudetails).split(",").map((s) => s.trim()).filter(Boolean);
        for (const sid of ids) {
          const sub = subMenuMap.get(sid);
          if (sub) {
            subItems.push({
              id: sub.ID,
              name: sub.pagename,
              url: sub.page_url,
              icon: sub.tab_icon,
              sort: sub.sort,
            });
          }
        }
        subItems.sort((a, b) => parseFloat(a.sort || 0) - parseFloat(b.sort || 0));
      }

      return {
        id: main.ID,
        name: main.pagename,
        url: main.page_url,
        icon: main.tab_icon,
        sort: main.sort,
        category: 1,
        isSection: false,
        submenus: subItems,
      };
    });

    return res.json({ success: true, menu: menuTree });
  } catch (error) {
    console.error("Error in getLmsSidebarMenu:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const reorderLmsPageStructure = async (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : (req.body?.items || []);
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Items array is required" });
    }

    // Update only the dedicated lms_page_structure table
    for (const item of items) {
      const id = item.ID || item.id;
      const sort = item.sort;
      if (id !== undefined && sort !== undefined) {
        try {
          await pool.query("UPDATE `lms_page_structure` SET `sort` = ? WHERE `id` = ?", [String(sort), id]);
        } catch (e) {}
      }
    }

    return res.json({ success: true, message: "LMS navigation order saved successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 9. CONSOLE NAVIGATION ORDER (tb_console_settings)
// ==========================================

export const getConsoleNavigationOrder = async (req, res) => {
  try {
    // Ensure table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tb_console_settings (
        setting_key VARCHAR(100) NOT NULL,
        setting_value JSON,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (setting_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [rows] = await pool.query(
      "SELECT setting_value FROM tb_console_settings WHERE setting_key = 'navigation_order' LIMIT 1"
    );

    if (rows && rows.length > 0 && rows[0].setting_value) {
      let val = rows[0].setting_value;
      if (typeof val === "string") {
        try {
          val = JSON.parse(val);
        } catch (e) {}
      }
      return res.json({
        success: true,
        order: {
          sidebarOrder: (() => {
            const arr = Array.isArray(val.sidebarOrder) ? [...val.sidebarOrder] : [];
            if (!arr.includes("/course-category")) {
              const cIdx = arr.indexOf("/courses");
              arr.splice(cIdx >= 0 ? cIdx + 1 : arr.length, 0, "/course-category");
            }
            return arr;
          })(),
          settingsOrder: Array.isArray(val.settingsOrder) ? val.settingsOrder : [],
          inactiveItems: Array.isArray(val.inactiveItems) ? val.inactiveItems : [],
          inactiveSidebarItems: Array.isArray(val.inactiveSidebarItems) ? val.inactiveSidebarItems : [],
          inactiveSettingsItems: Array.isArray(val.inactiveSettingsItems) ? val.inactiveSettingsItems : [],
          coderHiddenItems: Array.isArray(val.coderHiddenItems) ? val.coderHiddenItems : [],
          deletedSectionIds: Array.isArray(val.deletedSectionIds) ? val.deletedSectionIds : [],
          hierarchy: (() => {
            if (!Array.isArray(val.hierarchy)) return null;
            for (const sec of val.hierarchy) {
              for (const m of sec.mainMenus || []) {
                if (
                  (m.id === "menu:students-resources" || /students resources/i.test(m.name || "")) &&
                  Array.isArray(m.submenus) &&
                  !m.submenus.some((s) => s.url === "/course-category" || s.id === "/course-category")
                ) {
                  const cSubIdx = m.submenus.findIndex((s) => s.url === "/courses" || s.id === "/courses");
                  m.submenus.splice(cSubIdx >= 0 ? cSubIdx + 1 : m.submenus.length, 0, {
                    id: "/course-category",
                    name: "Course Categories",
                    url: "/course-category",
                    permission: "academics:read",
                    description: "Group courses into exam tabs with icons and sort order",
                  });
                }
              }
            }
            return val.hierarchy;
          })(),
        },
      });
    }

    return res.json({
      success: true,
      order: null,
    });
  } catch (error) {
    console.error("Error fetching console navigation order:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const saveConsoleNavigationOrder = async (req, res) => {
  try {
    const {
      sidebarOrder,
      settingsOrder,
      inactiveItems,
      inactiveSidebarItems,
      inactiveSettingsItems,
      coderHiddenItems,
      deletedSectionIds,
      hierarchy,
    } = req.body || {};

    const orderData = {
      sidebarOrder: Array.isArray(sidebarOrder) ? sidebarOrder : [],
      settingsOrder: Array.isArray(settingsOrder) ? settingsOrder : [],
      inactiveItems: Array.isArray(inactiveItems) ? inactiveItems : [],
      inactiveSidebarItems: Array.isArray(inactiveSidebarItems) ? inactiveSidebarItems : [],
      inactiveSettingsItems: Array.isArray(inactiveSettingsItems) ? inactiveSettingsItems : [],
      coderHiddenItems: Array.isArray(coderHiddenItems) ? coderHiddenItems : [],
      deletedSectionIds: Array.isArray(deletedSectionIds) ? deletedSectionIds : [],
      hierarchy: Array.isArray(hierarchy) ? hierarchy : null,
    };

    // Ensure table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tb_console_settings (
        setting_key VARCHAR(100) NOT NULL,
        setting_value JSON,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (setting_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const jsonStr = JSON.stringify(orderData);

    await pool.query(
      `INSERT INTO tb_console_settings (setting_key, setting_value, updated_at)
       VALUES ('navigation_order', ?, NOW())
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()`,
      [jsonStr]
    );

    return res.json({
      success: true,
      message: "Console navigation order updated successfully!",
      order: orderData,
    });
  } catch (error) {
    console.error("Error saving console navigation order:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

