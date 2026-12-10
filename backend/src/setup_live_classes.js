import pool from './config/db.js';

async function setup() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`tutorarc_live_class\` (
          id INT AUTO_INCREMENT PRIMARY KEY,
          crm_class_id VARCHAR(255) NULL,
          crm_teacher_id VARCHAR(255) NULL,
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

    console.log('SETUP COMPLETED SUCCESSFULLY');
    process.exit(0);
  } catch (err) {
    console.error('Setup failed:', err);
    process.exit(1);
  }
}

setup();
