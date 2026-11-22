-- ==============================================================================
-- PAHAL DESIGN LMS - Complete Database Tables & Schema Setup Script
-- Database: paha_crm2025
-- Compatible with MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- ==============================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+05:30";

-- -----------------------------------------------------------------------------
-- 1. COURSES Details(`course`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `course` (
  `ID` INT(11) NOT NULL AUTO_INCREMENT,
  `coursename` VARCHAR(255) NOT NULL,
  `coursecode` VARCHAR(50) DEFAULT NULL,
  `subtitle` VARCHAR(255) DEFAULT NULL,
  `category` VARCHAR(100) DEFAULT 'Design',
  `coursetype` VARCHAR(100) DEFAULT 'Classroom / Hybrid',
  `fees` DECIMAL(10,2) DEFAULT 45000.00,
  `duration` VARCHAR(100) DEFAULT '1 Year',
  `instructor` VARCHAR(255) DEFAULT 'Shiv Anand',
  `total_lessons` INT(11) DEFAULT 48,
  `students_count` INT(11) DEFAULT 0,
  `sortorder` INT(11) DEFAULT 1,
  `status` TINYINT(1) DEFAULT 1,
  `adminid` INT(11) DEFAULT 1,
  `sessionid` INT(11) DEFAULT 1,
  `createdon` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. ACADEMIC BATCHES (`batches`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `batches` (
  `ID` INT(11) NOT NULL AUTO_INCREMENT,
  `batchname` VARCHAR(255) NOT NULL,
  `course` VARCHAR(255) DEFAULT NULL,
  `course_id` INT(11) DEFAULT NULL,
  `fees` DECIMAL(10,2) DEFAULT 0.00,
  `start_date` DATE DEFAULT NULL,
  `end_date` DATE DEFAULT NULL,
  `faculty` VARCHAR(255) DEFAULT 'Senior Faculty',
  `center_name` VARCHAR(255) DEFAULT 'Hauz Khas, New Delhi',
  `batch_time` VARCHAR(100) DEFAULT '10:00 AM - 01:00 PM',
  `schedule_days` VARCHAR(100) DEFAULT 'Mon, Wed, Fri',
  `seats` INT(11) DEFAULT 35,
  `enrolled_students` INT(11) DEFAULT 0,
  `progress_percent` INT(11) DEFAULT 25,
  `batch_status` VARCHAR(50) DEFAULT 'Ongoing',
  `sortorder` INT(11) DEFAULT 1,
  `status` TINYINT(1) DEFAULT 1,
  `adminid` INT(11) DEFAULT 1,
  `sessionid` INT(11) DEFAULT 1,
  `createdon` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. BRANCHES & CAMPUS CENTRES (`branches`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `branches` (
  `ID` INT(11) NOT NULL AUTO_INCREMENT,
  `branchname` VARCHAR(255) NOT NULL,
  `address` TEXT DEFAULT NULL,
  `city` VARCHAR(100) DEFAULT 'New Delhi',
  `state` VARCHAR(100) DEFAULT 'Delhi',
  `phone` VARCHAR(50) DEFAULT '+91-9899429740',
  `email` VARCHAR(150) DEFAULT 'info@pahaldesign.com',
  `status` TINYINT(1) DEFAULT 1,
  `hide` TINYINT(1) DEFAULT 0,
  `branchint` VARCHAR(20) DEFAULT NULL,
  `adminid` INT(11) DEFAULT 1,
  `sessionid` INT(11) DEFAULT 1,
  `createdon` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. LIVE / ONLINE CLASSROOM SESSIONS (`online_classes`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `online_classes` (
  `ID` INT(11) NOT NULL AUTO_INCREMENT,
  `topic` VARCHAR(255) NOT NULL,
  `classname` VARCHAR(255) DEFAULT NULL,
  `course_id` INT(11) DEFAULT NULL,
  `batch_id` INT(11) DEFAULT NULL,
  `batchlist` VARCHAR(255) DEFAULT NULL,
  `startdate` DATE DEFAULT NULL,
  `starttime` VARCHAR(50) DEFAULT '10:30 AM',
  `endtime` VARCHAR(50) DEFAULT '12:30 PM',
  `faculty` VARCHAR(255) DEFAULT 'Ms. Priya Sharma',
  `classlink` VARCHAR(500) DEFAULT 'https://meet.google.com',
  `youtube_url` VARCHAR(500) DEFAULT NULL,
  `zoom_meetingid` VARCHAR(100) DEFAULT NULL,
  `zoom_password` VARCHAR(100) DEFAULT NULL,
  `classstatus` VARCHAR(50) DEFAULT 'Upcoming',
  `status` VARCHAR(50) DEFAULT '1',
  `sortorder` INT(11) DEFAULT 1,
  `adminid` INT(11) DEFAULT 1,
  `sessionid` INT(11) DEFAULT 1,
  `createdon` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. LMS SUBJECTS & CURRICULUM MODULES (`lms_subjects`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_subjects` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `course_id` INT(11) DEFAULT NULL,
  `subject_name` VARCHAR(255) NOT NULL,
  `subject_code` VARCHAR(50) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `icon` VARCHAR(100) DEFAULT 'book-open',
  `color` VARCHAR(50) DEFAULT '#4f46e5',
  `sort_order` INT(11) DEFAULT 0,
  `status` TINYINT(1) DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_subj_course` (`course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. LMS VIDEO LESSONS & TOPICS (`lms_lessons`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_lessons` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `course_id` INT(11) DEFAULT NULL,
  `batch_id` INT(11) DEFAULT NULL,
  `subject_id` INT(11) DEFAULT NULL,
  `course_name` VARCHAR(255) DEFAULT NULL,
  `batch_name` VARCHAR(255) DEFAULT NULL,
  `faculty_name` VARCHAR(255) DEFAULT 'Faculty Instructor',
  `topic` VARCHAR(255) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `video_type` ENUM('youtube', 'vimeo', 'upload', 'link') DEFAULT 'youtube',
  `video_url` VARCHAR(500) DEFAULT NULL,
  `duration` VARCHAR(50) DEFAULT '45 mins',
  `thumbnail_url` VARCHAR(500) DEFAULT NULL,
  `attachment_url` VARCHAR(500) DEFAULT NULL,
  `attachment_name` VARCHAR(255) DEFAULT NULL,
  `sort_order` INT(11) DEFAULT 0,
  `status` ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
  `created_by` VARCHAR(100) DEFAULT 'Admin',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lessons_course` (`course_id`),
  KEY `idx_lessons_subject` (`subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. LMS STUDY MATERIALS & E-NOTES (`lms_materials`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_materials` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `course_id` INT(11) DEFAULT NULL,
  `subject_id` INT(11) DEFAULT NULL,
  `batch_id` INT(11) DEFAULT NULL,
  `batch_name` VARCHAR(500) DEFAULT NULL,
  `category` ENUM('Notes', 'Syllabus', 'Previous Paper', 'E-Book', 'Assignment Guide') DEFAULT 'Notes',
  `file_url` VARCHAR(500) NOT NULL,
  `file_name` VARCHAR(255) DEFAULT NULL,
  `file_size` VARCHAR(50) DEFAULT '2.4 MB',
  `file_type` VARCHAR(50) DEFAULT 'pdf',
  `description` TEXT DEFAULT NULL,
  `is_downloadable` TINYINT(1) DEFAULT 1,
  `status` ENUM('Published', 'Archived') DEFAULT 'Published',
  `created_by` VARCHAR(100) DEFAULT 'Admin',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_mat_course` (`course_id`),
  KEY `idx_mat_subject` (`subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 8. LMS ASSIGNMENTS & HOMEWORK (`lms_assignments`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_assignments` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `course_id` INT(11) DEFAULT NULL,
  `batch_id` INT(11) DEFAULT NULL,
  `subject_id` INT(11) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `attachment_url` VARCHAR(500) DEFAULT NULL,
  `total_marks` DECIMAL(5,2) DEFAULT 100.00,
  `due_date` DATE DEFAULT NULL,
  `status` ENUM('Active', 'Closed', 'Draft') DEFAULT 'Active',
  `created_by` VARCHAR(100) DEFAULT 'Admin',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 9. LMS ASSIGNMENT SUBMISSIONS & GRADING (`lms_submissions`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_submissions` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `assignment_id` INT(11) NOT NULL,
  `student_id` INT(11) NOT NULL,
  `student_name` VARCHAR(255) NOT NULL,
  `student_email` VARCHAR(150) DEFAULT NULL,
  `submission_text` TEXT DEFAULT NULL,
  `file_url` VARCHAR(500) DEFAULT NULL,
  `file_name` VARCHAR(255) DEFAULT NULL,
  `marks_awarded` DECIMAL(5,2) DEFAULT NULL,
  `feedback` TEXT DEFAULT NULL,
  `status` ENUM('Submitted', 'Graded', 'Resubmission Requested') DEFAULT 'Submitted',
  `submitted_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `graded_at` DATETIME DEFAULT NULL,
  `graded_by` VARCHAR(100) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_assign_student` (`assignment_id`, `student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 10. LMS QUIZZES & MOCK TESTS (`lms_quizzes`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_quizzes` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `course_id` INT(11) DEFAULT NULL,
  `batch_id` INT(11) DEFAULT NULL,
  `subject_id` INT(11) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `duration_minutes` INT(11) DEFAULT 45,
  `total_marks` DECIMAL(5,2) DEFAULT 50.00,
  `passing_marks` DECIMAL(5,2) DEFAULT 20.00,
  `negative_marking` DECIMAL(4,2) DEFAULT 0.25,
  `start_time` DATETIME DEFAULT NULL,
  `end_time` DATETIME DEFAULT NULL,
  `shuffle_questions` TINYINT(1) DEFAULT 1,
  `status` ENUM('Published', 'Draft', 'Closed') DEFAULT 'Published',
  `created_by` VARCHAR(100) DEFAULT 'Admin',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 11. LMS QUIZ QUESTIONS BANK (`lms_quiz_questions`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_quiz_questions` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `quiz_id` INT(11) NOT NULL,
  `question_text` TEXT NOT NULL,
  `question_type` ENUM('mcq', 'multiple_choice', 'true_false', 'short_answer') DEFAULT 'mcq',
  `options_json` LONGTEXT DEFAULT NULL,
  `correct_answer` VARCHAR(255) NOT NULL,
  `explanation` TEXT DEFAULT NULL,
  `marks` DECIMAL(4,2) DEFAULT 1.00,
  `sort_order` INT(11) DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_quiz_id` (`quiz_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 12. LMS QUIZ ATTEMPTS & SCORECARDS (`lms_quiz_attempts`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_quiz_attempts` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `quiz_id` INT(11) NOT NULL,
  `student_id` INT(11) NOT NULL,
  `student_name` VARCHAR(255) DEFAULT 'Student',
  `score` DECIMAL(5,2) DEFAULT 0.00,
  `total_marks` DECIMAL(5,2) DEFAULT 50.00,
  `percentage` DECIMAL(5,2) DEFAULT 0.00,
  `passed` TINYINT(1) DEFAULT 0,
  `answers_json` LONGTEXT DEFAULT NULL,
  `time_spent_seconds` INT(11) DEFAULT 0,
  `attempted_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_attempt_quiz` (`quiz_id`),
  KEY `idx_attempt_student` (`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 13. LMS TEST RESULTS & RANKING (`lms_results`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_results` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `test_id` INT(11) DEFAULT NULL,
  `student_id` INT(11) NOT NULL,
  `student_name` VARCHAR(255) NOT NULL,
  `roll_no` VARCHAR(50) DEFAULT NULL,
  `course` VARCHAR(255) DEFAULT 'Design Prep',
  `batch` VARCHAR(255) DEFAULT 'Morning Cohort',
  `marks_obtained` DECIMAL(6,2) DEFAULT 0.00,
  `max_marks` DECIMAL(6,2) DEFAULT 100.00,
  `rank` INT(11) DEFAULT 1,
  `percentile` DECIMAL(5,2) DEFAULT 95.00,
  `status` VARCHAR(50) DEFAULT 'Pass',
  `result_date` DATE DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 14. LMS DAILY ATTENDANCE TRACKER (`lms_attendance`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_attendance` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `batch_id` INT(11) NOT NULL,
  `class_date` DATE NOT NULL,
  `student_id` INT(11) NOT NULL,
  `student_name` VARCHAR(255) DEFAULT NULL,
  `status` ENUM('Present', 'Absent', 'Late', 'Excused') DEFAULT 'Present',
  `remarks` VARCHAR(255) DEFAULT NULL,
  `marked_by` VARCHAR(100) DEFAULT 'Faculty',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_batch_date_student` (`batch_id`, `class_date`, `student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 15. LMS ANNOUNCEMENTS & NOTICE BOARD (`lms_announcements`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_announcements` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `course_id` INT(11) DEFAULT NULL,
  `batch_id` INT(11) DEFAULT NULL,
  `priority` ENUM('Low', 'Medium', 'High', 'Urgent') DEFAULT 'Medium',
  `target_role` VARCHAR(50) DEFAULT 'All',
  `created_by` VARCHAR(100) DEFAULT 'Admin',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 16. STUDENTS Details(`students`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `students` (
  `ID` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) DEFAULT NULL,
  `studentname` VARCHAR(255) DEFAULT NULL,
  `email` VARCHAR(150) DEFAULT NULL,
  `contact` VARCHAR(50) DEFAULT NULL,
  `phonenumber` VARCHAR(50) DEFAULT NULL,
  `father_name` VARCHAR(255) DEFAULT NULL,
  `fathername` VARCHAR(255) DEFAULT NULL,
  `mother_name` VARCHAR(255) DEFAULT NULL,
  `gender` VARCHAR(20) DEFAULT 'Male',
  `dob` DATE DEFAULT NULL,
  `address` TEXT DEFAULT NULL,
  `city` VARCHAR(100) DEFAULT NULL,
  `state` VARCHAR(100) DEFAULT NULL,
  `pincode` VARCHAR(20) DEFAULT NULL,
  `course` VARCHAR(255) DEFAULT NULL,
  `batchid` INT(11) DEFAULT NULL,
  `batchname` VARCHAR(255) DEFAULT NULL,
  `branchid` INT(11) DEFAULT NULL,
  `branch` VARCHAR(255) DEFAULT NULL,
  `total_fee` DECIMAL(10,2) DEFAULT 0.00,
  `discount` DECIMAL(10,2) DEFAULT 0.00,
  `net_fee` DECIMAL(10,2) DEFAULT 0.00,
  `paid_amount` DECIMAL(10,2) DEFAULT 0.00,
  `amount` DECIMAL(10,2) DEFAULT 0.00,
  `fee_balance` DECIMAL(10,2) DEFAULT 0.00,
  `payment_mode` VARCHAR(50) DEFAULT 'UPI',
  `transaction_id` VARCHAR(100) DEFAULT NULL,
  `admission_date` DATE DEFAULT NULL,
  `remarks` TEXT DEFAULT NULL,
  `status` TINYINT(1) DEFAULT 1,
  `adminid` INT(11) DEFAULT 1,
  `sessionid` INT(11) DEFAULT 1,
  `createdon` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 17. COURSE ENROLLMENTS MAPPING (`course_enrollments`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `course_enrollments` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `student_id` INT(11) NOT NULL,
  `course_id` INT(11) NOT NULL,
  `batch_id` INT(11) DEFAULT NULL,
  `enrollment_date` DATE DEFAULT NULL,
  `status` TINYINT(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_std_course_batch` (`student_id`, `course_id`, `batch_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 18. STUDENT FEE PAYMENTS & TRANSACTIONS (`student_payments`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `student_payments` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `student_id` INT(11) NOT NULL,
  `student_name` VARCHAR(255) NOT NULL,
  `receipt_no` VARCHAR(50) DEFAULT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `payment_mode` VARCHAR(50) DEFAULT 'Online / UPI',
  `transaction_id` VARCHAR(100) DEFAULT NULL,
  `payment_date` DATE DEFAULT NULL,
  `remarks` VARCHAR(255) DEFAULT 'Course fee installment',
  `collected_by` VARCHAR(100) DEFAULT 'Accounts Office',
  `status` VARCHAR(50) DEFAULT 'Success',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 19. OUTSTANDING FEE DUES (`outstanding_fee`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `outstanding_fee` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `student_id` INT(11) NOT NULL,
  `student_name` VARCHAR(255) NOT NULL,
  `course` VARCHAR(255) DEFAULT NULL,
  `batch` VARCHAR(255) DEFAULT NULL,
  `total_fee` DECIMAL(10,2) DEFAULT 0.00,
  `paid_fee` DECIMAL(10,2) DEFAULT 0.00,
  `balance_fee` DECIMAL(10,2) DEFAULT 0.00,
  `due_date` DATE DEFAULT NULL,
  `last_reminder_date` DATE DEFAULT NULL,
  `status` VARCHAR(50) DEFAULT 'Due',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 20. LMS DEDICATED PAGE STRUCTURE (`lms_page_structure`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_page_structure` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `category` INT(11) NOT NULL DEFAULT 1 COMMENT '2 = Section Header, 1 = Main Menu, 0 = Submenu',
  `pagename` VARCHAR(255) NOT NULL,
  `page_url` VARCHAR(255) DEFAULT '#',
  `sort` VARCHAR(50) DEFAULT '1.00',
  `submenudetails` VARCHAR(255) DEFAULT '',
  `tab_icon` VARCHAR(100) DEFAULT 'fa fa-circle-o',
  `icon_color` VARCHAR(50) DEFAULT '#4f46e5',
  `status` TINYINT(1) DEFAULT 1,
  `allotstatus` TINYINT(1) DEFAULT 1,
  `hide` TINYINT(1) DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 21. LMS WEBSITE SETTINGS (`25_settings`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `25_settings` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) DEFAULT 'Pahal Design LMS',
  `email` VARCHAR(150) DEFAULT 'info@pahaldesign.com',
  `contact` VARCHAR(50) DEFAULT '+91-9899429740',
  `address` TEXT DEFAULT 'Corporate Office: Hauz Khas, New Delhi',
  `marquee_text` TEXT DEFAULT 'Admissions Open for NID, NIFT, UCEED & CEED 2026-27 Batches. Scholarship Test Every Sunday!',
  `logo_url` VARCHAR(500) DEFAULT NULL,
  `status` TINYINT(1) DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 22. USER ACCOUNTS & PRIVILEGES (`25_admin_sr`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `25_admin_sr` (
  `ID` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `admin` TINYINT(1) DEFAULT 0,
  `type` VARCHAR(50) DEFAULT 'admin',
  `designation` VARCHAR(100) DEFAULT 'Web Admin',
  `role` VARCHAR(50) DEFAULT 'admin',
  `permissions` TEXT DEFAULT '',
  `status` TINYINT(1) DEFAULT 1,
  `pic` VARCHAR(500) DEFAULT '',
  `createdon` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 23. TEST SERIES: TARGET EXAMINATIONS (`lms_test_exams`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_test_exams` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `slug` VARCHAR(150) DEFAULT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `upcoming` TINYINT(1) DEFAULT 0,
  `sort_order` INT(11) DEFAULT 0,
  `status` ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 24. TEST SERIES: SUBJECTS & PAPERS (`lms_test_subjects`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_test_subjects` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `exam_id` INT(11) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `sort_order` INT(11) DEFAULT 0,
  `status` ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_test_subj_exam` (`exam_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 25. TEST SERIES: PAPER CLASSIFICATIONS (`lms_test_classifications`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_test_classifications` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `exam_id` INT(11) NOT NULL,
  `subject_id` INT(11) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `year` INT(11) DEFAULT 2025,
  `manual_count` INT(11) DEFAULT 0,
  `sort_order` INT(11) DEFAULT 0,
  `status` ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_class_exam` (`exam_id`),
  KEY `idx_class_subj` (`subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 26. TEST SERIES: MOCK TEST PAPERS (`lms_test_papers`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lms_test_papers` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `exam_id` INT(11) NOT NULL,
  `subject_id` INT(11) NOT NULL,
  `classification_id` INT(11) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `paper_format` ENUM('PYQ', 'MCQ', 'Sketching', 'Hybrid') DEFAULT 'MCQ',
  `paper_scope` ENUM('Full', 'Sectional') DEFAULT 'Full',
  `year` INT(11) DEFAULT 2025,
  `total_questions` INT(11) DEFAULT 30,
  `duration_minutes` INT(11) DEFAULT 60,
  `total_marks` INT(11) DEFAULT 100,
  `passing_marks` INT(11) DEFAULT 40,
  `negative_marking` DECIMAL(4,2) DEFAULT 0.25,
  `difficulty` ENUM('Easy', 'Moderate', 'Hard') DEFAULT 'Moderate',
  `file_url` VARCHAR(500) DEFAULT NULL,
  `test_url` VARCHAR(500) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `status` ENUM('Published', 'Draft', 'Archived') DEFAULT 'Published',
  `created_by` VARCHAR(100) DEFAULT 'Admin',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_paper_exam` (`exam_id`),
  KEY `idx_paper_subject` (`subject_id`),
  KEY `idx_paper_classification` (`classification_id`),
  KEY `idx_paper_format` (`paper_format`),
  KEY `idx_paper_scope` (`paper_scope`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

