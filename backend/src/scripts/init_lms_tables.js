import pool from "../config/db.js";

const lmsTablesSQL = [
  // 1. LMS Subjects
  `CREATE TABLE IF NOT EXISTS lms_subjects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    course_id INT NULL,
    subject_name VARCHAR(255) NOT NULL,
    subject_code VARCHAR(50) NULL,
    description TEXT NULL,
    icon VARCHAR(100) DEFAULT 'book-open',
    color VARCHAR(50) DEFAULT '#4f46e5',
    status TINYINT(1) DEFAULT 1,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 2. LMS Lessons & Lectures
  `CREATE TABLE IF NOT EXISTS lms_lessons (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    course_id INT NULL,
    batch_id INT NULL,
    subject_id INT NULL,
    description TEXT NULL,
    video_type ENUM('youtube', 'vimeo', 'direct', 'live') DEFAULT 'youtube',
    video_url VARCHAR(500) NULL,
    duration VARCHAR(50) NULL,
    thumbnail_url VARCHAR(500) NULL,
    attachment_url VARCHAR(500) NULL,
    attachment_name VARCHAR(255) NULL,
    sort_order INT DEFAULT 0,
    status ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
    created_by VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 3. LMS Study Materials & Notes
  `CREATE TABLE IF NOT EXISTS lms_materials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    course_id INT NULL,
    subject_id INT NULL,
    batch_id INT NULL,
    category ENUM('Notes', 'E-Book', 'Question Paper', 'Assignment Sheet', 'Syllabus', 'Reference') DEFAULT 'Notes',
    file_url VARCHAR(500) NOT NULL,
    file_name VARCHAR(255) NULL,
    file_size VARCHAR(50) NULL,
    file_type VARCHAR(50) DEFAULT 'pdf',
    description TEXT NULL,
    is_downloadable TINYINT(1) DEFAULT 1,
    status ENUM('Published', 'Draft') DEFAULT 'Published',
    downloads_count INT DEFAULT 0,
    created_by VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 4. LMS Assignments
  `CREATE TABLE IF NOT EXISTS lms_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    course_id INT NULL,
    batch_id INT NULL,
    subject_id INT NULL,
    description TEXT NULL,
    attachment_url VARCHAR(500) NULL,
    total_marks INT DEFAULT 100,
    due_date DATETIME NULL,
    status ENUM('Active', 'Closed', 'Draft') DEFAULT 'Active',
    created_by VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 5. LMS Submissions
  `CREATE TABLE IF NOT EXISTS lms_submissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assignment_id INT NOT NULL,
    student_id INT NOT NULL,
    student_name VARCHAR(255) NULL,
    student_email VARCHAR(255) NULL,
    submission_text TEXT NULL,
    file_url VARCHAR(500) NULL,
    file_name VARCHAR(255) NULL,
    marks_awarded DECIMAL(5,2) NULL,
    feedback TEXT NULL,
    status ENUM('Submitted', 'Graded', 'Late', 'Resubmission') DEFAULT 'Submitted',
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    graded_at DATETIME NULL,
    graded_by VARCHAR(100) NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 6. LMS Quizzes & Online Tests
  `CREATE TABLE IF NOT EXISTS lms_quizzes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    course_id INT NULL,
    batch_id INT NULL,
    subject_id INT NULL,
    description TEXT NULL,
    duration_minutes INT DEFAULT 30,
    total_marks INT DEFAULT 50,
    passing_marks INT DEFAULT 20,
    negative_marking DECIMAL(3,2) DEFAULT 0.00,
    start_time DATETIME NULL,
    end_time DATETIME NULL,
    status ENUM('Draft', 'Published', 'Ended') DEFAULT 'Published',
    shuffle_questions TINYINT(1) DEFAULT 1,
    created_by VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 7. LMS Quiz Questions
  `CREATE TABLE IF NOT EXISTS lms_quiz_questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    question_text TEXT NOT NULL,
    question_type ENUM('mcq', 'multiple', 'true_false', 'text') DEFAULT 'mcq',
    options_json LONGTEXT NULL,
    correct_answer TEXT NOT NULL,
    explanation TEXT NULL,
    marks DECIMAL(5,2) DEFAULT 1.00,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 8. LMS Quiz Attempts / Results
  `CREATE TABLE IF NOT EXISTS lms_quiz_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    student_id INT NOT NULL,
    student_name VARCHAR(255) NULL,
    score DECIMAL(5,2) DEFAULT 0.00,
    total_marks DECIMAL(5,2) DEFAULT 0.00,
    percentage DECIMAL(5,2) DEFAULT 0.00,
    passed TINYINT(1) DEFAULT 0,
    answers_json LONGTEXT NULL,
    time_spent_seconds INT DEFAULT 0,
    status ENUM('Completed', 'In-Progress', 'Timed-Out') DEFAULT 'Completed',
    attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 9. LMS Attendance
  `CREATE TABLE IF NOT EXISTS lms_attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    batch_id INT NOT NULL,
    class_date DATE NOT NULL,
    student_id INT NOT NULL,
    student_name VARCHAR(255) NULL,
    status ENUM('Present', 'Absent', 'Late', 'Excused') DEFAULT 'Present',
    remarks VARCHAR(255) NULL,
    marked_by VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_attendance (batch_id, class_date, student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 10. LMS Announcements & Notices
  `CREATE TABLE IF NOT EXISTS lms_announcements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    course_id INT NULL,
    batch_id INT NULL,
    priority ENUM('Low', 'Medium', 'High', 'Urgent') DEFAULT 'Medium',
    target_role ENUM('All', 'Students', 'Faculty') DEFAULT 'All',
    created_by VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 11. Dedicated LMS Page Structure & Dynamic Navigation
  `CREATE TABLE IF NOT EXISTS lms_page_structure (
    id INT(11) NOT NULL AUTO_INCREMENT,
    category INT(11) NOT NULL DEFAULT 1 COMMENT '2 = Section Header, 1 = Main Menu, 0 = Submenu',
    pagename VARCHAR(255) NOT NULL,
    page_url VARCHAR(255) DEFAULT '#',
    sort VARCHAR(50) DEFAULT '1.00',
    submenudetails VARCHAR(255) DEFAULT '',
    tab_icon VARCHAR(100) DEFAULT 'fa fa-circle-o',
    icon_color VARCHAR(50) DEFAULT '#2563eb',
    status TINYINT(1) NOT NULL DEFAULT 1,
    allotstatus TINYINT(1) NOT NULL DEFAULT 1,
    hide TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 12. Console Settings (Navigation Order & Configurations)
  `CREATE TABLE IF NOT EXISTS tb_console_settings (
    setting_key VARCHAR(100) NOT NULL,
    setting_value JSON,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (setting_key)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 13. Live Interactive Classes (TutorArc / WhiteboardZone)
  `CREATE TABLE IF NOT EXISTS tutorarc_live_class (
    id INT AUTO_INCREMENT PRIMARY KEY,
    crm_class_id VARCHAR(255) NULL,
    batch_name VARCHAR(255) NULL,
    crm_teacher_id VARCHAR(255) NOT NULL,
    tutorarc_class_id INT NOT NULL,
    session_id VARCHAR(255) NOT NULL UNIQUE,
    teacher_link TEXT NOT NULL,
    student_link TEXT NOT NULL,
    title VARCHAR(255) NOT NULL,
    start_time DATETIME NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 60,
    is_restricted TINYINT(1) NOT NULL DEFAULT 0,
    status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') DEFAULT 'scheduled',
    max_students INT NOT NULL DEFAULT 20,
    allow_audio TINYINT(1) NOT NULL DEFAULT 1,
    allow_video TINYINT(1) NOT NULL DEFAULT 1,
    allow_recording TINYINT(1) NOT NULL DEFAULT 1,
    allow_polls TINYINT(1) NOT NULL DEFAULT 0,
    allow_quiz TINYINT(1) NOT NULL DEFAULT 0,
    allow_chats TINYINT(1) NOT NULL DEFAULT 1,
    allow_screen_sharing TINYINT(1) NOT NULL DEFAULT 1,
    recording_url TEXT NULL,
    document_url TEXT NULL,
    ended_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_session_id (session_id),
    INDEX idx_crm_teacher (crm_teacher_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 14. Live Interactive Students (TutorArc Students)
  `CREATE TABLE IF NOT EXISTS tutorarc_students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    crm_student_id VARCHAR(255) NULL,
    tutorarc_student_id INT NOT NULL UNIQUE,
    crm_teacher_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    contact VARCHAR(50) NULL,
    status TINYINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tutorarc_student (tutorarc_student_id),
    INDEX idx_crm_student (crm_student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // 15. Curriculum Lectures & AI Lesson Plans
  `CREATE TABLE IF NOT EXISTS classesschedule (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sessionid VARCHAR(50) NOT NULL UNIQUE,
    headline VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NULL,
    batch TEXT NULL,
    date DATE NULL,
    time VARCHAR(50) NULL,
    pdffileurl TEXT NULL,
    audiofileurl TEXT NULL,
    videourl TEXT NULL,
    noofq INT DEFAULT 0,
    ai_script LONGTEXT NULL,
    script_status VARCHAR(20) DEFAULT 'none',
    status TINYINT DEFAULT 1,
    createdon TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedon TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`
];

export async function initializeLmsTables() {
  console.log("🚀 Initializing LMS Database Schema...");
  for (const sql of lmsTablesSQL) {
    try {
      await pool.query(sql);
    } catch (err) {
      console.error("Error executing table migration:", err.message);
    }
  }
  console.log("✅ All LMS tables created/verified successfully.");

  // Check if sample subjects exist, if not seed some starter data
  try {
    const [existingSubs] = await pool.query("SELECT COUNT(*) as count FROM lms_subjects");
    if (existingSubs[0].count === 0) {
      console.log("🌱 Seeding initial LMS subjects & sample lessons...");
      await pool.query(`
        INSERT INTO lms_subjects (subject_name, subject_code, description, icon, color) VALUES
        ('Design Aptitude (DAT)', 'DAT-101', 'Creative thinking, sketching, perspective drawing and visual perception.', 'palette', '#ec4899'),
        ('General Ability Test (GAT)', 'GAT-102', 'Quantitative aptitude, analytical reasoning, English communication.', 'brain', '#3b82f6'),
        ('Architecture Drawing (NATA/JEE Paper 2)', 'ARC-103', '3D visualization, architectural awareness, light & shade, memory drawing.', 'building', '#10b981'),
        ('Studio Test & Portfolio Preparation', 'STU-104', 'Model making, material handling, clay modeling, portfolio guidance.', 'shapes', '#f59e0b');
      `);

      // Sample Lesson
      await pool.query(`
        INSERT INTO lms_lessons (title, subject_id, description, video_type, video_url, duration, status) VALUES
        ('Introduction to Perspective Drawing & 2-Point Perspectives', 1, 'Mastering horizon lines, vanishing points, and everyday object sketching.', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '45 Mins', 'Published'),
        ('NID DAT Prelims: Color Theory & Composition Techniques', 1, 'Deep dive into color schemes, contrasts, visual weight and balance in drawing.', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '60 Mins', 'Published');
      `);

      // Sample Announcement
      await pool.query(`
        INSERT INTO lms_announcements (title, message, priority, target_role) VALUES
        ('Welcome to Pahal LMS Portal 🎉', 'Welcome to the dedicated Learning Management System. Access all video lectures, study materials, mock tests, and track your attendance here.', 'High', 'All');
      `);
      console.log("✅ Initial LMS starter seed completed.");
    }

    // Check if lms_page_structure has records, if not seed dedicated LMS pages
    try {
      const [existingPages] = await pool.query("SELECT COUNT(*) as count FROM lms_page_structure");
      if (existingPages[0].count === 0) {
        console.log("🌱 Seeding dedicated LMS Page Structure into lms_page_structure...");
        await pool.query(`
          INSERT INTO lms_page_structure (id, category, pagename, page_url, sort, submenudetails, tab_icon, icon_color, status) VALUES
          (1, 1, 'Dashboard', '#', '1.00', '101,102', 'glyphicon glyphicon-th-large', '#4f46e5', 1),
          (101, 0, 'Admin Dashboard', 'admin-dashboard', '1.01', '', 'fa fa-circle-o', '#AAAAAA', 1),
          (102, 0, 'Faculty / User Dashboard', 'user-dashboard', '1.02', '', 'fa fa-circle-o', '#AAAAAA', 1),

          (200, 2, 'ACADEMIC & COURSE MANAGEMENT', '#', '2.00', '', 'fa fa-book', '#4f46e5', 1),
          (210, 1, 'Course Management', '#', '2.10', '211,212,213', 'fa fa-graduation-cap', '#4f46e5', 1),
          (211, 0, 'Course Directory', 'courses', '2.11', '', 'fa fa-book', '#AAAAAA', 1),
          (212, 0, 'Subjects & Modules', 'subjects', '2.12', '', 'fa fa-cubes', '#AAAAAA', 1),
          (213, 0, 'Batches & Cohorts', 'batches', '2.13', '', 'fa fa-users', '#AAAAAA', 1),
          (220, 1, 'Digital Classroom', '#', '2.20', '221,222,223', 'fa fa-video-camera', '#4f46e5', 1),
          (221, 0, 'Live Online Classes', 'online-classes', '2.21', '', 'fa fa-desktop', '#AAAAAA', 1),
          (222, 0, 'Video Lectures', 'lessons', '2.22', '', 'fa fa-play-circle', '#AAAAAA', 1),
          (223, 0, 'Study Materials & Notes', 'materials', '2.23', '', 'fa fa-file-text-o', '#AAAAAA', 1),

          (300, 2, 'EXAMS & ASSESSMENTS', '#', '3.00', '', 'fa fa-check-square-o', '#4f46e5', 1),
          (310, 1, 'Assignments & Homework', '#', '3.10', '311,312', 'fa fa-tasks', '#4f46e5', 1),
          (311, 0, 'All Assignments', 'assignments', '3.11', '', 'fa fa-list-alt', '#AAAAAA', 1),
          (312, 0, 'Student Submissions', 'submissions', '3.12', '', 'fa fa-check-square-o', '#AAAAAA', 1),
          (320, 1, 'Quizzes & Online Tests', '#', '3.20', '321,322,323,324', 'fa fa-trophy', '#4f46e5', 1),
          (321, 0, 'Online Test Series', 'test-series', '3.21', '', 'fa fa-trophy', '#AAAAAA', 1),
          (322, 0, 'Quizzes & Mock Tests', 'quizzes', '3.22', '', 'fa fa-clock-o', '#AAAAAA', 1),
          (323, 0, 'Test Results & Rankings', 'results', '3.23', '', 'fa fa-bar-chart', '#AAAAAA', 1),
          (324, 0, 'Scholarship Entrance Exam', 'scholarship-test', '3.24', '', 'fa fa-star', '#AAAAAA', 1),

          (400, 2, 'STUDENTS & ADMISSIONS', '#', '4.00', '', 'fa fa-users', '#4f46e5', 1),
          (410, 1, 'Student Administration', '#', '4.10', '411,412,413,414', 'fa fa-user-plus', '#4f46e5', 1),
          (411, 0, 'Student Directory', 'students', '4.11', '', 'fa fa-address-book-o', '#AAAAAA', 1),
          (412, 0, 'New Student Enrolment', 'add-student', '4.12', '', 'fa fa-plus-circle', '#AAAAAA', 1),
          (413, 0, 'Course Admissions', 'admissions', '4.13', '', 'fa fa-id-card-o', '#AAAAAA', 1),
          (414, 0, 'Daily Attendance', 'attendance', '4.14', '', 'fa fa-calendar-check-o', '#AAAAAA', 1),

          (500, 2, 'FEES & ACCOUNTS', '#', '5.00', '', 'fa fa-inr', '#4f46e5', 1),
          (510, 1, 'Fee Management', '#', '5.10', '511,512', 'fa fa-inr', '#4f46e5', 1),
          (511, 0, 'Received Fee Payments', 'received-fee', '5.11', '', 'fa fa-money', '#AAAAAA', 1),
          (512, 0, 'Outstanding Fee Dues', 'outstanding-fee', '5.12', '', 'fa fa-exclamation-circle', '#AAAAAA', 1),

          (600, 2, 'COMMUNICATION & REPORTS', '#', '6.00', '', 'fa fa-bullhorn', '#4f46e5', 1),
          (610, 1, 'Notice & Announcements', 'announcements', '6.10', '', 'fa fa-bullhorn', '#4f46e5', 1),
          (620, 1, 'Centre & Campus Directory', 'centre-details', '6.20', '', 'fa fa-building-o', '#4f46e5', 1),
          (630, 1, 'Academic Performance Report', 'performance-report', '6.30', '', 'fa fa-line-chart', '#4f46e5', 1),

          (700, 2, 'SYSTEM & WEB ADMIN CONTROL', '#', '7.00', '', 'fa fa-cogs', '#4f46e5', 1),
          (710, 1, 'Administration & Settings', '#', '7.10', '711,712,713,714,715,716', 'fa fa-cogs', '#4f46e5', 1),
          (711, 0, 'LMS Page Structure', 'page-structure-lms', '7.11', '', 'fa fa-sitemap', '#AAAAAA', 1),
          (712, 0, 'Website Settings', 'website-settings', '7.12', '', 'fa fa-globe', '#AAAAAA', 1),
          (713, 0, 'Staff Access & Permissions', 'user-access', '7.13', '', 'fa fa-shield', '#AAAAAA', 1),
          (714, 0, 'Menu Icons Upload', 'icon-menu', '7.14', '', 'fa fa-picture-o', '#AAAAAA', 1),
          (715, 0, 'User Activity Logs', 'user-log-file', '7.15', '', 'fa fa-file-code-o', '#AAAAAA', 1),
          (716, 0, 'Super Admin Institute Profile', 'institute', '7.16', '', 'fa fa-institution', '#AAAAAA', 1)
          ON DUPLICATE KEY UPDATE status = 1, hide = 0;
        `);
        console.log("✅ Dedicated LMS page structure seeded successfully.");
      }
    } catch (e) {
      console.warn("LMS page structure seed notice:", e.message);
    }

    try {
      await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `document_url` TEXT NULL AFTER `recording_url`");
      await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `batch_name` VARCHAR(255) NULL AFTER `crm_class_id`");
      await pool.query("UPDATE `tutorarc_live_class` SET `allow_polls` = 0, `allow_quiz` = 0");
    } catch (e) {
      /* Columns already exist */
    }
  } catch (err) {
    console.error("Error seeding initial data:", err.message);
  }
}

// Allow direct execution
if (process.argv[1]?.endsWith("init_lms_tables.js")) {
  initializeLmsTables()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
