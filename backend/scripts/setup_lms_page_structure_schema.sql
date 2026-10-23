-- =============================================================================
-- PAHAL DESIGN LMS: DEDICATED LMS PAGE STRUCTURE SCHEMA & SEED
-- Table: `lms_page_structure`
--
-- This script creates a completely isolated, clean page structure table 
-- exclusively for the LMS (without any CRM leads/enquiries pollution).
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Create Dedicated LMS Page Structure Table
CREATE TABLE IF NOT EXISTS `lms_page_structure` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `category` INT(11) NOT NULL DEFAULT 1 COMMENT '2 = Section Header, 1 = Main Menu, 0 = Submenu',
  `pagename` VARCHAR(255) NOT NULL,
  `page_url` VARCHAR(255) DEFAULT '#',
  `sort` VARCHAR(50) DEFAULT '1.00',
  `submenudetails` VARCHAR(255) DEFAULT '',
  `tab_icon` VARCHAR(100) DEFAULT 'fa fa-circle-o',
  `icon_color` VARCHAR(50) DEFAULT '#2563eb',
  `status` TINYINT(1) NOT NULL DEFAULT 1,
  `allotstatus` TINYINT(1) NOT NULL DEFAULT 1,
  `hide` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Clean Existing LMS Page Structure Records (Idempotent Refresh)
TRUNCATE TABLE `lms_page_structure`;

-- 3. Top Standalone Dashboard
INSERT INTO `lms_page_structure` (`id`, `category`, `pagename`, `page_url`, `sort`, `submenudetails`, `tab_icon`, `icon_color`, `status`, `allotstatus`, `hide`)
VALUES
(1, 1, 'Dashboard', '#', '1.00', '101,102', 'glyphicon glyphicon-th-large', '#4f46e5', 1, 1, 0),
(101, 0, 'Admin Dashboard', 'admin-dashboard', '1.01', '', 'fa fa-circle-o', '#AAAAAA', 1, 1, 0),
(102, 0, 'Faculty / User Dashboard', 'user-dashboard', '1.02', '', 'fa fa-circle-o', '#AAAAAA', 1, 1, 0);

-- 4. Section 1: ACADEMIC & COURSE MANAGEMENT
INSERT INTO `lms_page_structure` (`id`, `category`, `pagename`, `page_url`, `sort`, `submenudetails`, `tab_icon`, `icon_color`, `status`, `allotstatus`, `hide`)
VALUES
(200, 2, 'ACADEMIC & COURSE MANAGEMENT', '#', '2.00', '', 'fa fa-book', '#4f46e5', 1, 1, 0),
(210, 1, 'Course Management', '#', '2.10', '211,212,213', 'fa fa-graduation-cap', '#4f46e5', 1, 1, 0),
(211, 0, 'Course Directory', 'courses', '2.11', '', 'fa fa-book', '#AAAAAA', 1, 1, 0),
(212, 0, 'Subjects & Modules', 'subjects', '2.12', '', 'fa fa-cubes', '#AAAAAA', 1, 1, 0),
(213, 0, 'Batches & Cohorts', 'batches', '2.13', '', 'fa fa-users', '#AAAAAA', 1, 1, 0),
(220, 1, 'Digital Classroom', '#', '2.20', '221,222,223', 'fa fa-video-camera', '#4f46e5', 1, 1, 0),
(221, 0, 'Live Online Classes', 'online-classes', '2.21', '', 'fa fa-desktop', '#AAAAAA', 1, 1, 0),
(222, 0, 'Video Lectures', 'lessons', '2.22', '', 'fa fa-play-circle', '#AAAAAA', 1, 1, 0),
(223, 0, 'Study Materials & Notes', 'materials', '2.23', '', 'fa fa-file-text-o', '#AAAAAA', 1, 1, 0);

-- 5. Section 2: EXAMS & ASSESSMENTS
INSERT INTO `lms_page_structure` (`id`, `category`, `pagename`, `page_url`, `sort`, `submenudetails`, `tab_icon`, `icon_color`, `status`, `allotstatus`, `hide`)
VALUES
(300, 2, 'EXAMS & ASSESSMENTS', '#', '3.00', '', 'fa fa-check-square-o', '#4f46e5', 1, 1, 0),
(310, 1, 'Assignments & Homework', '#', '3.10', '311,312', 'fa fa-tasks', '#4f46e5', 1, 1, 0),
(311, 0, 'All Assignments', 'assignments', '3.11', '', 'fa fa-list-alt', '#AAAAAA', 1, 1, 0),
(312, 0, 'Student Submissions', 'submissions', '3.12', '', 'fa fa-check-square-o', '#AAAAAA', 1, 1, 0),
(320, 1, 'Quizzes & Online Tests', '#', '3.20', '321,322,323,324', 'fa fa-trophy', '#4f46e5', 1, 1, 0),
(321, 0, 'Online Test Series', 'test-series', '3.21', '', 'fa fa-trophy', '#AAAAAA', 1, 1, 0),
(322, 0, 'Quizzes & Mock Tests', 'quizzes', '3.22', '', 'fa fa-clock-o', '#AAAAAA', 1, 1, 0),
(323, 0, 'Test Results & Rankings', 'results', '3.23', '', 'fa fa-bar-chart', '#AAAAAA', 1, 1, 0),
(324, 0, 'Scholarship Entrance Exam', 'scholarship-test', '3.24', '', 'fa fa-star', '#AAAAAA', 1, 1, 0);

-- 6. Section 3: STUDENTS & ADMISSIONS
INSERT INTO `lms_page_structure` (`id`, `category`, `pagename`, `page_url`, `sort`, `submenudetails`, `tab_icon`, `icon_color`, `status`, `allotstatus`, `hide`)
VALUES
(400, 2, 'STUDENTS & ADMISSIONS', '#', '4.00', '', 'fa fa-users', '#4f46e5', 1, 1, 0),
(410, 1, 'Student Administration', '#', '4.10', '411,412,413,414', 'fa fa-user-plus', '#4f46e5', 1, 1, 0),
(411, 0, 'Student Directory', 'students', '4.11', '', 'fa fa-address-book-o', '#AAAAAA', 1, 1, 0),
(412, 0, 'New Student Enrolment', 'add-student', '4.12', '', 'fa fa-plus-circle', '#AAAAAA', 1, 1, 0),
(413, 0, 'Course Admissions', 'admissions', '4.13', '', 'fa fa-id-card-o', '#AAAAAA', 1, 1, 0),
(414, 0, 'Daily Attendance', 'attendance', '4.14', '', 'fa fa-calendar-check-o', '#AAAAAA', 1, 1, 0);

-- 7. Section 4: FEES & ACCOUNTS
INSERT INTO `lms_page_structure` (`id`, `category`, `pagename`, `page_url`, `sort`, `submenudetails`, `tab_icon`, `icon_color`, `status`, `allotstatus`, `hide`)
VALUES
(500, 2, 'FEES & ACCOUNTS', '#', '5.00', '', 'fa fa-inr', '#4f46e5', 1, 1, 0),
(510, 1, 'Fee Management', '#', '5.10', '511,512', 'fa fa-inr', '#4f46e5', 1, 1, 0),
(511, 0, 'Received Fee Payments', 'received-fee', '5.11', '', 'fa fa-money', '#AAAAAA', 1, 1, 0),
(512, 0, 'Outstanding Fee Dues', 'outstanding-fee', '5.12', '', 'fa fa-exclamation-circle', '#AAAAAA', 1, 1, 0);

-- 8. Section 5: COMMUNICATION & REPORTS
INSERT INTO `lms_page_structure` (`id`, `category`, `pagename`, `page_url`, `sort`, `submenudetails`, `tab_icon`, `icon_color`, `status`, `allotstatus`, `hide`)
VALUES
(600, 2, 'COMMUNICATION & REPORTS', '#', '6.00', '', 'fa fa-bullhorn', '#4f46e5', 1, 1, 0),
(610, 1, 'Notice & Announcements', 'announcements', '6.10', '', 'fa fa-bullhorn', '#4f46e5', 1, 1, 0),
(620, 1, 'Centre & Campus Directory', 'centre-details', '6.20', '', 'fa fa-building-o', '#4f46e5', 1, 1, 0),
(630, 1, 'Academic Performance Report', 'performance-report', '6.30', '', 'fa fa-line-chart', '#4f46e5', 1, 1, 0);

-- 9. Section 6: SYSTEM & WEB ADMIN CONTROL
INSERT INTO `lms_page_structure` (`id`, `category`, `pagename`, `page_url`, `sort`, `submenudetails`, `tab_icon`, `icon_color`, `status`, `allotstatus`, `hide`)
VALUES
(700, 2, 'SYSTEM & WEB ADMIN CONTROL', '#', '7.00', '', 'fa fa-cogs', '#4f46e5', 1, 1, 0),
(710, 1, 'Administration & Settings', '#', '7.10', '711,712,713,714,715,716', 'fa fa-cogs', '#4f46e5', 1, 1, 0),
(711, 0, 'LMS Page Structure', 'page-structure-lms', '7.11', '', 'fa fa-sitemap', '#AAAAAA', 1, 1, 0),
(712, 0, 'Website Settings', 'website-settings', '7.12', '', 'fa fa-globe', '#AAAAAA', 1, 1, 0),
(713, 0, 'Staff Access & Permissions', 'user-access', '7.13', '', 'fa fa-shield', '#AAAAAA', 1, 1, 0),
(714, 0, 'Menu Icons Upload', 'icon-menu', '7.14', '', 'fa fa-picture-o', '#AAAAAA', 1, 1, 0),
(715, 0, 'User Activity Logs', 'user-log-file', '7.15', '', 'fa fa-file-code-o', '#AAAAAA', 1, 1, 0),
(716, 0, 'Super Admin Institute Profile', 'institute', '7.16', '', 'fa fa-institution', '#AAAAAA', 1, 1, 0);

SET FOREIGN_KEY_CHECKS = 1;

