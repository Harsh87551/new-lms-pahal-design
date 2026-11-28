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
    batch_name VARCHAR(500) NULL,
    category ENUM('Notes', 'E-Book', 'Question Paper', 'Assignment Sheet', 'Syllabus', 'Reference') DEFAULT 'Notes',
    file_url VARCHAR(500) NOT NULL,
    file_name VARCHAR(255) NULL,
    file_size VARCHAR(50) NULL,
    file_type VARCHAR(50) DEFAULT 'pdf',
    description TEXT NULL,
    is_downloadable TINYINT(1) DEFAULT 1,
    status ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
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
  // Ensure description, tagline, assigned_staff columns in course and batches tables
  try {
    const [cCols] = await pool.query("DESCRIBE course");
    if (!cCols.some((c) => c.Field.toLowerCase() === "description")) {
      await pool.query("ALTER TABLE course ADD COLUMN description TEXT NULL AFTER fees");
      console.log("✅ Added description column to course table.");
    }
    if (!cCols.some((c) => c.Field.toLowerCase() === "tagline")) {
      await pool.query("ALTER TABLE course ADD COLUMN tagline VARCHAR(255) NULL AFTER coursename");
      console.log("✅ Added tagline column to course table.");
    }
    if (!cCols.some((c) => c.Field.toLowerCase() === "assigned_staff")) {
      await pool.query("ALTER TABLE course ADD COLUMN assigned_staff VARCHAR(100) NULL AFTER adminid");
      console.log("✅ Added assigned_staff column to course table.");
    }
  } catch (err) {
    console.error("Error ensuring course columns:", err.message);
  }
  try {
    const [bCols] = await pool.query("DESCRIBE batches");
    if (!bCols.some((b) => b.Field.toLowerCase() === "description")) {
      await pool.query("ALTER TABLE batches ADD COLUMN description TEXT NULL AFTER package");
      console.log("✅ Added description column to batches table.");
    }
    if (!bCols.some((b) => b.Field.toLowerCase() === "published_web")) {
      await pool.query("ALTER TABLE batches ADD COLUMN published_web VARCHAR(50) DEFAULT 'Published' AFTER description");
      console.log("✅ Added published_web column to batches table.");
    }
  } catch (err) {
    console.error("Error ensuring batches columns:", err.message);
  }

  // Ensure batch_name column in lms_materials table
  try {
    const [mCols] = await pool.query("DESCRIBE lms_materials");
    if (!mCols.some((c) => c.Field.toLowerCase() === "batch_name")) {
      await pool.query("ALTER TABLE lms_materials ADD COLUMN batch_name VARCHAR(500) NULL DEFAULT NULL AFTER batch_id");
      console.log("✅ Added batch_name column to lms_materials table.");
    }
  } catch (err) {
    console.error("Error ensuring lms_materials batch_name column:", err.message);
  }

  // Ensure is_hidden, hidden_at, hidden_reason, hidden_parent_id columns in course, batches, and students tables
  try {
    await pool.query("ALTER TABLE course ADD COLUMN IF NOT EXISTS is_hidden TINYINT(1) DEFAULT 0");
    await pool.query("ALTER TABLE course ADD COLUMN IF NOT EXISTS hidden_at DATETIME NULL");
    await pool.query("ALTER TABLE course ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(50) DEFAULT NULL");

    await pool.query("ALTER TABLE batches ADD COLUMN IF NOT EXISTS is_hidden TINYINT(1) DEFAULT 0");
    await pool.query("ALTER TABLE batches ADD COLUMN IF NOT EXISTS hidden_at DATETIME NULL");
    await pool.query("ALTER TABLE batches ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(50) DEFAULT NULL");
    await pool.query("ALTER TABLE batches ADD COLUMN IF NOT EXISTS hidden_parent_id INT NULL");

    await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS is_hidden TINYINT(1) DEFAULT 0");
    await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS hidden_at DATETIME NULL");
    await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(50) DEFAULT NULL");
    await pool.query("ALTER TABLE students ADD COLUMN IF NOT EXISTS hidden_parent_id INT NULL");
    console.log("✅ Ensured hide/unhide tracking columns in course, batches, and students tables.");
  } catch (err) {
    console.error("Error ensuring hide/unhide tracking columns:", err.message);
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
