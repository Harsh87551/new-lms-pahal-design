import pool from './config/db.js';

async function setup() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`tutorarc_live_class\` (
          id INT AUTO_INCREMENT PRIMARY KEY,
          crm_class_id VARCHAR(255) NULL,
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
          ended_at DATETIME NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_session_id (session_id),
          INDEX idx_crm_teacher (crm_teacher_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('✓ tutorarc_live_class table ready');
    try {
      await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `document_url` TEXT NULL AFTER `recording_url`");
      await pool.query("ALTER TABLE `tutorarc_live_class` ADD COLUMN `batch_name` VARCHAR(255) NULL AFTER `crm_class_id`");
      await pool.query("UPDATE `tutorarc_live_class` SET `allow_polls` = 0, `allow_quiz` = 0");
    } catch (e) { /* Column already exists */ }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`tutorarc_students\` (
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('✓ tutorarc_students table ready');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`classesschedule\` (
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('✓ classesschedule table ready');

    // Check count of tutorarc_live_class
    const [liveRows] = await pool.query('SELECT COUNT(*) as cnt FROM `tutorarc_live_class`');
    if (liveRows[0].cnt === 0) {
      console.log('Seeding initial live classes...');
      await pool.query(`
        INSERT INTO \`tutorarc_live_class\` 
        (crm_class_id, crm_teacher_id, tutorarc_class_id, session_id, teacher_link, student_link, title, start_time, duration_minutes, is_restricted, status, max_students, allow_audio, allow_video, allow_recording, allow_polls, allow_quiz, allow_chats, allow_screen_sharing, recording_url)
        VALUES 
        ('NID (B.Des)', 'Ar. Vikram Mehta', 101, 'live_261028_101', 'https://board.whiteboardzone.com/teacher/live_261028_101', 'https://board.whiteboardzone.com/student/live_261028_101', 'Spatial Visualisation & Orthographic Projection Masterclass', DATE_ADD(NOW(), INTERVAL 2 HOUR), 90, 0, 'scheduled', 30, 1, 1, 1, 1, 1, 1, 1, NULL),
        ('UCEED / CEED Design Aptitude Sprint', 'Ms. Neha Verma', 102, 'live_261028_102', 'https://board.whiteboardzone.com/teacher/live_261028_102', 'https://board.whiteboardzone.com/student/live_261028_102', 'Creative Design Thinking & Problem Solving Sprint', DATE_SUB(NOW(), INTERVAL 15 MINUTE), 60, 1, 'in_progress', 25, 1, 1, 1, 1, 1, 1, 1, NULL),
        ('Jee Arch', 'Prof. Arvind Sharma', 103, 'live_261028_103', 'https://board.whiteboardzone.com/teacher/live_261028_103', 'https://board.whiteboardzone.com/student/live_261028_103', 'Architectural Awareness & Building Elements Review', DATE_SUB(NOW(), INTERVAL 2 DAY), 60, 0, 'completed', 40, 1, 1, 1, 1, 1, 1, 1, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      `);
      console.log('✓ Seeded live classes');
    }

    // Check count of tutorarc_students
    const [stuRows] = await pool.query('SELECT COUNT(*) as cnt FROM `tutorarc_students`');
    if (stuRows[0].cnt === 0) {
      console.log('Seeding initial live students...');
      await pool.query(`
        INSERT INTO \`tutorarc_students\` 
        (crm_student_id, tutorarc_student_id, crm_teacher_id, name, email, contact, status)
        VALUES
        ('PAHAL-2026-1014', 5001, 'Ar. Vikram Mehta', 'Devansh Rastogi', 'devansh.r@gmail.com', '9766778899', 1),
        ('PAHAL-2026-1013', 5002, 'Ms. Neha Verma', 'Pooja Hegde', 'pooja.h@gmail.com', '9755667788', 1),
        ('PAHAL-2026-1012', 5003, 'Prof. Arvind Sharma', 'Arjun Reddy', 'arjun.reddy@gmail.com', '9744556677', 1)
      `);
      console.log('✓ Seeded live students');
    }

    // Check count of classesschedule
    const [schedRows] = await pool.query('SELECT COUNT(*) as cnt FROM `classesschedule`');
    if (schedRows[0].cnt === 0) {
      console.log('Seeding initial lecture schedules...');
      await pool.query(`
        INSERT INTO \`classesschedule\`
        (sessionid, headline, subject, batch, date, time, pdffileurl, videourl, noofq, ai_script, script_status, status)
        VALUES
        ('sched_261028_01', 'Design Drawing - Perspective Basics and Vanishing Points', 'Design Aptitude', 'UCEED / CEED Design Aptitude Sprint', CURDATE(), '11:00 AM - 01:00 PM', 'https://pahaldesign.com/notes/perspective-drawing.pdf', 'https://youtube.com/embed/demo', 15, 'Lesson Script: Step 1 Introduction to 1-point and 2-point perspectives. Step 2 Live sketch demonstration. Step 3 Horizon line exercises.', 'approved', 1),
        ('sched_261028_02', 'Colour Harmony, Contrast and Emotional Associations', 'Creative Ability', 'NIFT / NID Masterclass - Chennai Centre', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '02:00 PM - 04:00 PM', 'https://pahaldesign.com/notes/color-theory.pdf', '', 10, 'Introduction to Johannes Itten colour wheel. Tints, shades, complementary tones.', 'ready', 1)
      `);
      console.log('✓ Seeded lecture schedules');
    }

    console.log('SETUP COMPLETED SUCCESSFULLY');
    process.exit(0);
  } catch (err) {
    console.error('Setup failed:', err);
    process.exit(1);
  }
}

setup();
