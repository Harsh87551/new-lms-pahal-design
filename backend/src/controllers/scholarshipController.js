import pool from "../config/db.js";

// ==========================================
// 10. LMS SCHOLARSHIP ENTRANCE EXAMS & APPLICANTS
// ==========================================

let scholarshipSchemaChecked = false;
export const ensureScholarshipTables = async () => {
  if (scholarshipSchemaChecked) return;
  try {
    // 1. Scholarship Entrance Exams
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lms_scholarship_exams (
        id INT(11) NOT NULL AUTO_INCREMENT,
        title VARCHAR(255) NOT NULL,
        code VARCHAR(50) DEFAULT 'PNDST-2026',
        exam_date DATE DEFAULT NULL,
        exam_time VARCHAR(50) DEFAULT '11:00 AM - 12:30 PM',
        mode ENUM('Online CBT', 'Offline Pen-Paper', 'Hybrid') DEFAULT 'Online CBT',
        target_courses VARCHAR(255) DEFAULT 'NID, NIFT, UCEED, NATA, Fine Arts',
        registration_fee DECIMAL(10,2) DEFAULT 0.00,
        max_scholarship INT(11) DEFAULT 100,
        total_questions INT(11) DEFAULT 50,
        duration_minutes INT(11) DEFAULT 90,
        total_marks INT(11) DEFAULT 100,
        status ENUM('Active', 'Upcoming', 'Completed', 'Closed') DEFAULT 'Active',
        description TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. Scholarship Applicants & Scorecards
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lms_scholarship_applicants (
        id INT(11) NOT NULL AUTO_INCREMENT,
        exam_id INT(11) DEFAULT 1,
        exam_name VARCHAR(255) DEFAULT 'PNDST 2026 - Pahal National Design Scholarship Test',
        roll_no VARCHAR(50) DEFAULT NULL,
        name VARCHAR(200) NOT NULL,
        email VARCHAR(150) DEFAULT NULL,
        contact VARCHAR(50) NOT NULL,
        alt_contact VARCHAR(50) DEFAULT NULL,
        city VARCHAR(100) DEFAULT NULL,
        state VARCHAR(100) DEFAULT NULL,
        target_course VARCHAR(150) DEFAULT 'NID DAT (B.Des & M.Des)',
        centre VARCHAR(100) DEFAULT 'Delhi (Hauz Khas)',
        test_status ENUM('Registered', 'Test Scheduled', 'Test Completed', 'Absent', 'Disqualified') DEFAULT 'Test Completed',
        marks_obtained DECIMAL(5,2) DEFAULT NULL,
        total_marks DECIMAL(5,2) DEFAULT 100.00,
        percentage DECIMAL(5,2) DEFAULT NULL,
        rank_num INT(11) DEFAULT NULL,
        scholarship_slab VARCHAR(100) DEFAULT NULL,
        discount_percentage INT(11) DEFAULT 0,
        approval_status ENUM('Pending Review', 'Scholarship Approved', 'Enrolled', 'Rejected') DEFAULT 'Scholarship Approved',
        approved_by VARCHAR(100) DEFAULT 'Academic Dean',
        counselor_name VARCHAR(100) DEFAULT 'Shiv Anand',
        lead_id INT(11) DEFAULT NULL,
        remarks TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. Scholarship Slabs Criteria
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lms_scholarship_slabs (
        id INT(11) NOT NULL AUTO_INCREMENT,
        slab_name VARCHAR(100) NOT NULL,
        min_percent DECIMAL(5,2) NOT NULL,
        max_percent DECIMAL(5,2) NOT NULL,
        discount_percent INT(11) NOT NULL,
        badge_color VARCHAR(50) DEFAULT '#2563eb',
        description VARCHAR(255) DEFAULT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Check if initial starter scholarship exams exist
    const [[examCount]] = await pool.query("SELECT COUNT(*) as count FROM lms_scholarship_exams");
    if (Number(examCount?.count) === 0) {
      await pool.query(`
        INSERT INTO lms_scholarship_exams (id, title, code, exam_date, exam_time, mode, target_courses, registration_fee, max_scholarship, total_questions, duration_minutes, total_marks, status, description) VALUES
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-2026', '2026-11-15', '11:00 AM - 12:30 PM', 'Online CBT', 'NID DAT, NIFT CAT & GAT, UCEED, NATA', 0.00, 100, 50, 90, 100, 'Active', 'Official national merit scholarship assessment for all 2026-2027 design, fashion & architecture aspirants.'),
        (2, 'NIFT Fashion & Creative Ability Talent Hunt 2026', 'NIFT-TH-26', '2026-11-22', '02:00 PM - 04:00 PM', 'Hybrid', 'NIFT B.Des & B.FTech', 0.00, 50, 40, 120, 100, 'Active', 'Specialized creative ability and general aptitude talent scholarship test for prospective NIFT applicants.'),
        (3, 'UCEED / CEED Merit Assessment Test', 'UCEED-MA-26', '2026-11-29', '10:00 AM - 01:00 PM', 'Online CBT', 'IIT Bombay UCEED & CEED', 0.00, 75, 60, 180, 300, 'Upcoming', 'Advanced problem solving, visualization and design aptitude test for IIT UCEED/CEED candidates.');
      `);

      await pool.query(`
        INSERT INTO lms_scholarship_slabs (slab_name, min_percent, max_percent, discount_percent, badge_color, description) VALUES
        ('100% Tuition Fee Waiver (Platinum)', 90.00, 100.00, 100, '#10b981', 'Top 5% National Rankers. Complete tuition fee waiver for full academic year.'),
        ('50% Tuition Fee Waiver (Gold)', 80.00, 89.99, 50, '#f59e0b', 'High Merit Rankers. 50% tuition discount on all comprehensive classroom batches.'),
        ('30% Tuition Fee Waiver (Silver)', 70.00, 79.99, 30, '#3b82f6', 'Merit Rankers. 30% discount on classroom and digital hybrid courses.'),
        ('15% Tuition Fee Waiver (Bronze)', 60.00, 69.99, 15, '#8b5cf6', 'Qualifying Rankers. 15% fee concession across all test series and foundation batches.'),
        ('Direct Entry / Merit Consideration', 0.00, 59.99, 0, '#64748b', 'Qualified for direct admission counseling without scholarship concession.');
      `);
    }

    // Check if initial starter applicants exist
    const [[applicantCount]] = await pool.query("SELECT COUNT(*) as count FROM lms_scholarship_applicants");
    if (Number(applicantCount?.count) === 0) {
      await pool.query(`
        INSERT INTO lms_scholarship_applicants (exam_id, exam_name, roll_no, name, email, contact, city, state, target_course, centre, test_status, marks_obtained, total_marks, percentage, rank_num, scholarship_slab, discount_percentage, approval_status, approved_by, counselor_name, remarks) VALUES
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-001', 'Sneha Mariam Mani', 'snehamm20@gmail.com', '9995821882', 'Korba', 'Chhattisgarh', 'NID DAT (B.Des & M.Des)', 'Delhi (Hauz Khas)', 'Test Completed', 94.00, 100.00, 94.00, 1, '100% Tuition Fee Waiver (Platinum)', 100, 'Enrolled', 'Academic Dean', 'Shiv Anand', 'Outstanding visual perception and 3D drawing skills. Top National Ranker.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-002', 'Aarav Sharma', 'aarav.sharma@example.com', '9811234567', 'New Delhi', 'Delhi (NCR)', 'NID DAT Prelims', 'Delhi (Hauz Khas)', 'Test Completed', 96.00, 100.00, 96.00, 2, '100% Tuition Fee Waiver (Platinum)', 100, 'Enrolled', 'Academic Dean', 'Shiv Anand', 'Excellent lateral thinking and creative perspective drawings.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-004', 'Vaishnavi Baranwal', 'vaishnavibaranwal224@gmail.com', '08319909058', 'Bengaluru', 'Karnataka', 'NIFT CAT & GAT', 'Bengaluru', 'Test Completed', 88.00, 100.00, 88.00, 4, '50% Tuition Fee Waiver (Gold)', 50, 'Scholarship Approved', 'Academic Dean', 'Shiv Anand', 'Exceptional color theory and quantitative reasoning score.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-005', 'Ananya Gupta', 'ananyaguptax110@gmail.com', '6399747546', 'Pilibhit', 'Uttar Pradesh', 'NIFT Fashion Design', 'Lucknow', 'Test Completed', 86.00, 100.00, 86.00, 5, '50% Tuition Fee Waiver (Gold)', 50, 'Scholarship Approved', 'Academic Dean', 'Shiv Anand', 'Strong design aptitude and storyboarding ability.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-008', 'Riya Sen', 'riya.sen@example.com', '9830123456', 'Kolkata', 'West Bengal', 'NIFT Fashion Communication', 'Kolkata', 'Test Completed', 82.00, 100.00, 82.00, 8, '50% Tuition Fee Waiver (Gold)', 50, 'Scholarship Approved', 'Academic Dean', 'Shiv Anand', 'Great aptitude for communication design and English comprehension.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-012', 'Tejaswini Sanjay Bodhare', 'tejuyt0609@gmail.com', '7507195511', 'Nashik', 'Maharashtra', 'UCEED B.Des Target', 'Mumbai', 'Test Completed', 78.00, 100.00, 78.00, 12, '30% Tuition Fee Waiver (Silver)', 30, 'Scholarship Approved', 'Academic Dean', 'Shiv Anand', 'High spatial reasoning and mental transformation scores.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-016', 'Hrishika Jaiswal', 'sdfsandify@gmail.com', '7836868478', 'New Delhi', 'Delhi (NCR)', 'NID M.Des Cohort', 'Delhi (South Ext)', 'Test Completed', 74.00, 100.00, 74.00, 16, '30% Tuition Fee Waiver (Silver)', 30, 'Scholarship Approved', 'Academic Dean', 'Shiv Anand', 'Strong portfolio foundation and visual perception.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-022', 'Anam Siddiqui', 'anam2008siddiqui@gmail.com', '9243808849', 'Korba', 'Chhattisgarh', 'NATA & JEE B.Arch', 'Bhopal', 'Test Completed', 68.00, 100.00, 68.00, 22, '15% Tuition Fee Waiver (Bronze)', 15, 'Scholarship Approved', 'Academic Dean', 'Shiv Anand', 'Good architectural awareness and 2D elevation drawing.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-029', 'Aditya Verma', 'aditya.verma@example.com', '9820987654', 'Mumbai', 'Maharashtra', 'UCEED Crash Course', 'Mumbai', 'Test Completed', 62.00, 100.00, 62.00, 29, '15% Tuition Fee Waiver (Bronze)', 15, 'Pending Review', 'Academic Dean', 'Shiv Anand', 'Cleared cutoff for Bronze slab. Awaiting final interview approval.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-045', 'Tanvi Patel', 'tanvi.patel@example.com', '9879123456', 'Ahmedabad', 'Gujarat', 'NATA Architecture Foundation', 'Ahmedabad', 'Test Completed', 52.00, 100.00, 52.00, 45, 'Direct Entry / Merit Consideration', 0, 'Pending Review', 'Academic Dean', 'Shiv Anand', 'Eligible for direct enrollment counseling.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-052', 'Ishaan Malhotra', 'ishaan.m@example.com', '9815123456', 'Chandigarh', 'Punjab', 'NID DAT Prelims', 'Chandigarh', 'Test Scheduled', NULL, 100.00, NULL, NULL, NULL, 0, 'Pending Review', 'Academic Dean', 'Shiv Anand', 'Registered for upcoming Sunday CBT test.'),
        (1, 'PNDST 2026 - Pahal National Design Scholarship Test', 'PNDST-26-058', 'Meera Pillai', 'meera.pillai@example.com', '9847123456', 'Kochi', 'Kerala', 'NIFT CAT & GAT', 'Bengaluru', 'Test Completed', 76.50, 100.00, 76.50, 14, '30% Tuition Fee Waiver (Silver)', 30, 'Scholarship Approved', 'Academic Dean', 'Shiv Anand', 'Drawing sheet evaluated. 30% discount concession granted.');
      `);
    }

    scholarshipSchemaChecked = true;
  } catch (err) {
    console.error("ensureScholarshipTables notice:", err.message);
  }
};

// GET /api/scholarship/applicants
export const getScholarshipApplicants = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const { search, status, slab, course, exam_id } = req.query;

    let query = "SELECT * FROM lms_scholarship_applicants WHERE 1=1";
    const params = [];

    if (status && status !== "all") {
      query += " AND approval_status = ?";
      params.push(status);
    }
    if (slab && slab !== "all") {
      query += " AND scholarship_slab LIKE ?";
      params.push(`%${slab}%`);
    }
    if (course && course !== "all") {
      query += " AND target_course LIKE ?";
      params.push(`%${course}%`);
    }
    if (exam_id && exam_id !== "all") {
      query += " AND exam_id = ?";
      params.push(Number(exam_id));
    }
    if (search && search.trim() !== "") {
      const q = `%${search.trim()}%`;
      query += " AND (name LIKE ? OR contact LIKE ? OR email LIKE ? OR roll_no LIKE ? OR city LIKE ? OR target_course LIKE ?)";
      params.push(q, q, q, q, q, q);
    }

    query += " ORDER BY COALESCE(rank_num, 9999) ASC, marks_obtained DESC, id DESC";

    const [rows] = await pool.query(query, params);

    // Dynamic KPI stats
    const [[statTotal]] = await pool.query("SELECT COUNT(*) as total FROM lms_scholarship_applicants");
    const [[statCompleted]] = await pool.query("SELECT COUNT(*) as completed FROM lms_scholarship_applicants WHERE test_status = 'Test Completed'");
    const [[statApproved]] = await pool.query("SELECT COUNT(*) as approved FROM lms_scholarship_applicants WHERE approval_status IN ('Scholarship Approved', 'Enrolled') AND discount_percentage > 0");
    const [[statEnrolled]] = await pool.query("SELECT COUNT(*) as enrolled FROM lms_scholarship_applicants WHERE approval_status = 'Enrolled'");
    const [[statAvgDiscount]] = await pool.query("SELECT AVG(discount_percentage) as avg_discount FROM lms_scholarship_applicants WHERE discount_percentage > 0");

    return res.json({
      success: true,
      count: rows.length,
      applicants: rows,
      stats: {
        totalApplicants: Number(statTotal?.total || 0),
        testsCompleted: Number(statCompleted?.completed || 0),
        scholarshipsAwarded: Number(statApproved?.approved || 0),
        enrolledCount: Number(statEnrolled?.enrolled || 0),
        avgDiscount: Math.round(Number(statAvgDiscount?.avg_discount || 0)),
      },
    });
  } catch (error) {
    console.error("Error in getScholarshipApplicants:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/scholarship/applicants
export const createScholarshipApplicant = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const {
      exam_id = 1,
      exam_name,
      name,
      email,
      contact,
      alt_contact,
      city,
      state,
      target_course,
      centre = "Delhi (Hauz Khas)",
      test_status = "Test Scheduled",
      marks_obtained,
      total_marks = 100,
      percentage,
      rank_num,
      scholarship_slab,
      discount_percentage = 0,
      approval_status = "Pending Review",
      counselor_name = "Shiv Anand",
      remarks,
    } = req.body || {};

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Applicant name is required" });
    }
    if (!contact || !contact.trim()) {
      return res.status(400).json({ success: false, message: "Contact number is required" });
    }

    // Auto-compute percentage & slab if marks provided
    let calcPercent = percentage;
    let calcSlab = scholarship_slab;
    let calcDiscount = discount_percentage;

    if (marks_obtained !== undefined && marks_obtained !== null && marks_obtained !== "") {
      const marks = Number(marks_obtained);
      const total = Number(total_marks) || 100;
      calcPercent = Number(((marks / total) * 100).toFixed(2));

      if (!calcSlab) {
        if (calcPercent >= 90) {
          calcSlab = "100% Tuition Fee Waiver (Platinum)";
          calcDiscount = 100;
        } else if (calcPercent >= 80) {
          calcSlab = "50% Tuition Fee Waiver (Gold)";
          calcDiscount = 50;
        } else if (calcPercent >= 70) {
          calcSlab = "30% Tuition Fee Waiver (Silver)";
          calcDiscount = 30;
        } else if (calcPercent >= 60) {
          calcSlab = "15% Tuition Fee Waiver (Bronze)";
          calcDiscount = 15;
        } else {
          calcSlab = "Direct Entry / Merit Consideration";
          calcDiscount = 0;
        }
      }
    }

    const rollNo = `PNDST-26-${Math.floor(100 + Math.random() * 900)}`;

    const [result] = await pool.query(
      `INSERT INTO lms_scholarship_applicants (
        exam_id, exam_name, roll_no, name, email, contact, alt_contact,
        city, state, target_course, centre, test_status, marks_obtained,
        total_marks, percentage, rank_num, scholarship_slab, discount_percentage,
        approval_status, approved_by, counselor_name, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(exam_id) || 1,
        exam_name || "PNDST 2026 - Pahal National Design Scholarship Test",
        rollNo,
        name.trim(),
        email?.trim() || null,
        contact.trim(),
        alt_contact?.trim() || null,
        city?.trim() || null,
        state?.trim() || null,
        target_course?.trim() || "NID DAT (B.Des & M.Des)",
        centre?.trim() || "Delhi (Hauz Khas)",
        test_status,
        marks_obtained !== undefined && marks_obtained !== "" ? Number(marks_obtained) : null,
        Number(total_marks) || 100,
        calcPercent !== undefined ? calcPercent : null,
        rank_num ? Number(rank_num) : null,
        calcSlab,
        Number(calcDiscount) || 0,
        approval_status,
        "Academic Dean",
        counselor_name || "Shiv Anand",
        remarks?.trim() || null,
      ]
    );

    // Sync into tech_lead2 so CRM is aware
    try {
      await pool.query(
        `INSERT INTO tech_lead2 (name, email, contact, city, state, course, utm_source, utm_campaign, leadstatus, owner, rd)
         VALUES (?, ?, ?, ?, ?, ?, 'Scholarship Portal', 'scholarship-test', ?, ?, NOW())`,
        [name.trim(), email?.trim() || "", contact.trim(), city?.trim() || "", state?.trim() || "", target_course || "", approval_status, counselor_name || "Shiv Anand"]
      );
    } catch (_) {}

    const [newApp] = await pool.query("SELECT * FROM lms_scholarship_applicants WHERE id = ?", [result.insertId]);

    return res.json({
      success: true,
      message: `Applicant "${name.trim()}" registered successfully with Roll No. ${rollNo}.`,
      applicant: newApp[0],
    });
  } catch (error) {
    console.error("Error in createScholarshipApplicant:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/scholarship/applicants/:id
export const updateScholarshipApplicant = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const { id } = req.params;
    const {
      name,
      email,
      contact,
      alt_contact,
      city,
      state,
      target_course,
      centre,
      test_status,
      counselor_name,
      remarks,
    } = req.body || {};

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Applicant name is required" });
    }

    await pool.query(
      `UPDATE lms_scholarship_applicants SET
        name = ?, email = ?, contact = ?, alt_contact = ?,
        city = ?, state = ?, target_course = ?, centre = ?,
        test_status = COALESCE(?, test_status),
        counselor_name = COALESCE(?, counselor_name),
        remarks = ?
      WHERE id = ?`,
      [
        name.trim(),
        email?.trim() || null,
        contact?.trim() || null,
        alt_contact?.trim() || null,
        city?.trim() || null,
        state?.trim() || null,
        target_course?.trim() || null,
        centre?.trim() || null,
        test_status,
        counselor_name,
        remarks?.trim() || null,
        id,
      ]
    );

    const [updated] = await pool.query("SELECT * FROM lms_scholarship_applicants WHERE id = ?", [id]);
    return res.json({ success: true, message: "Applicant details updated.", applicant: updated[0] });
  } catch (error) {
    console.error("Error in updateScholarshipApplicant:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PATCH /api/scholarship/applicants/:id/score (Authorize / Update Scorecard & Discount)
export const updateScholarshipScorecard = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const { id } = req.params;
    const {
      marks_obtained,
      total_marks = 100,
      percentage,
      rank_num,
      scholarship_slab,
      discount_percentage,
      approval_status,
      remarks,
    } = req.body || {};

    let calcPercent = percentage;
    let calcSlab = scholarship_slab;
    let calcDiscount = discount_percentage;

    if (marks_obtained !== undefined && marks_obtained !== null && marks_obtained !== "") {
      const marks = Number(marks_obtained);
      const total = Number(total_marks) || 100;
      calcPercent = Number(((marks / total) * 100).toFixed(2));

      if (calcDiscount === undefined || calcDiscount === null) {
        if (calcPercent >= 90) {
          calcSlab = calcSlab || "100% Tuition Fee Waiver (Platinum)";
          calcDiscount = 100;
        } else if (calcPercent >= 80) {
          calcSlab = calcSlab || "50% Tuition Fee Waiver (Gold)";
          calcDiscount = 50;
        } else if (calcPercent >= 70) {
          calcSlab = calcSlab || "30% Tuition Fee Waiver (Silver)";
          calcDiscount = 30;
        } else if (calcPercent >= 60) {
          calcSlab = calcSlab || "15% Tuition Fee Waiver (Bronze)";
          calcDiscount = 15;
        } else {
          calcSlab = calcSlab || "Direct Entry / Merit Consideration";
          calcDiscount = 0;
        }
      }
    }

    await pool.query(
      `UPDATE lms_scholarship_applicants SET
        test_status = 'Test Completed',
        marks_obtained = ?,
        total_marks = ?,
        percentage = ?,
        rank_num = ?,
        scholarship_slab = ?,
        discount_percentage = ?,
        approval_status = COALESCE(?, approval_status),
        remarks = COALESCE(?, remarks)
      WHERE id = ?`,
      [
        marks_obtained !== undefined && marks_obtained !== "" ? Number(marks_obtained) : null,
        Number(total_marks) || 100,
        calcPercent !== undefined ? calcPercent : null,
        rank_num ? Number(rank_num) : null,
        calcSlab,
        Number(calcDiscount) || 0,
        approval_status,
        remarks,
        id,
      ]
    );

    const [updated] = await pool.query("SELECT * FROM lms_scholarship_applicants WHERE id = ?", [id]);
    return res.json({
      success: true,
      message: `Scorecard updated: ${calcDiscount}% scholarship authorized for ${updated[0]?.name}.`,
      applicant: updated[0],
    });
  } catch (error) {
    console.error("Error in updateScholarshipScorecard:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/scholarship/applicants/:id
export const deleteScholarshipApplicant = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const { id } = req.params;
    await pool.query("DELETE FROM lms_scholarship_applicants WHERE id = ?", [id]);
    return res.json({ success: true, message: "Applicant deleted successfully." });
  } catch (error) {
    console.error("Error in deleteScholarshipApplicant:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/scholarship/applicants/bulk
export const batchScholarshipApplicants = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const { ids, action, status } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No applicants selected" });
    }

    if (action === "delete") {
      await pool.query("DELETE FROM lms_scholarship_applicants WHERE id IN (?)", [ids]);
      return res.json({ success: true, message: `${ids.length} applicant(s) deleted successfully.` });
    }

    if (action === "status" || action === "approve" || action === "enroll") {
      const targetStatus = action === "approve" ? "Scholarship Approved" : action === "enroll" ? "Enrolled" : (status || "Scholarship Approved");
      await pool.query("UPDATE lms_scholarship_applicants SET approval_status = ? WHERE id IN (?)", [targetStatus, ids]);
      return res.json({
        success: true,
        message: `${ids.length} applicant(s) marked as ${targetStatus}.`,
      });
    }

    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (error) {
    console.error("Error in batchScholarshipApplicants:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/scholarship/exams
export const getScholarshipExams = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const [exams] = await pool.query("SELECT * FROM lms_scholarship_exams ORDER BY id ASC");
    return res.json({ success: true, exams });
  } catch (error) {
    console.error("Error in getScholarshipExams:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/scholarship/exams
export const createScholarshipExam = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const {
      title,
      code,
      exam_date,
      exam_time,
      mode = "Online CBT",
      target_courses = "NID, NIFT, UCEED, NATA",
      registration_fee = 0,
      max_scholarship = 100,
      total_questions = 50,
      duration_minutes = 90,
      total_marks = 100,
      status = "Active",
      description = "",
    } = req.body || {};

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: "Exam title is required" });
    }

    const [result] = await pool.query(
      `INSERT INTO lms_scholarship_exams (
        title, code, exam_date, exam_time, mode, target_courses,
        registration_fee, max_scholarship, total_questions, duration_minutes,
        total_marks, status, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        code?.trim() || "PNDST-2026",
        exam_date || null,
        exam_time || "11:00 AM - 12:30 PM",
        mode,
        target_courses,
        Number(registration_fee) || 0,
        Number(max_scholarship) || 100,
        Number(total_questions) || 50,
        Number(duration_minutes) || 90,
        Number(total_marks) || 100,
        status,
        description,
      ]
    );

    const [newEx] = await pool.query("SELECT * FROM lms_scholarship_exams WHERE id = ?", [result.insertId]);
    return res.json({ success: true, message: "Scholarship entrance exam drive created.", exam: newEx[0] });
  } catch (error) {
    console.error("Error in createScholarshipExam:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/scholarship/slabs
export const getScholarshipSlabs = async (req, res) => {
  try {
    await ensureScholarshipTables();
    const [slabs] = await pool.query("SELECT * FROM lms_scholarship_slabs ORDER BY min_percent DESC");
    return res.json({ success: true, slabs });
  } catch (error) {
    console.error("Error in getScholarshipSlabs:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

