import express from "express";
import {
  getLmsDashboardStats,
  getSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  getLessons,
  createLesson,
  updateLesson,
  deleteLesson,
  getMaterials,
  createMaterial,
  deleteMaterial,
  getAssignments,
  createAssignment,
  getSubmissionsByAssignment,
  submitAssignment,
  gradeSubmission,
  getQuizzes,
  getQuizDetails,
  createQuiz,
  submitQuizAttempt,
  getBatchAttendance,
  markAttendance,
  getAnnouncements,
  createAnnouncement,
  getTestSeriesStructure,
  getTestSeriesPapers,
  getTestPaperById,
  getLmsPageStructure,
  addLmsPageStructure,
  updateLmsPageStructure,
  deleteLmsPageStructure,
  batchLmsPageStructure,
  getLmsSidebarMenu,
  reorderLmsPageStructure,
  getConsoleNavigationOrder,
  saveConsoleNavigationOrder,
} from "../controllers/lmsController.js";

const router = express.Router();

// Dashboard
router.get("/lms/stats", getLmsDashboardStats);

// Subjects / Modules
router.get("/lms/subjects", getSubjects);
router.post("/lms/subjects", createSubject);
router.put("/lms/subjects/:id", updateSubject);
router.delete("/lms/subjects/:id", deleteSubject);

// Lessons / Lectures
router.get("/lms/lessons", getLessons);
router.post("/lms/lessons", createLesson);
router.put("/lms/lessons/:id", updateLesson);
router.delete("/lms/lessons/:id", deleteLesson);

// Materials & Resources
router.get("/lms/materials", getMaterials);
router.post("/lms/materials", createMaterial);
router.delete("/lms/materials/:id", deleteMaterial);

// Assignments & Homework
router.get("/lms/assignments", getAssignments);
router.post("/lms/assignments", createAssignment);
router.get("/lms/assignments/:assignment_id/submissions", getSubmissionsByAssignment);
router.post("/lms/assignments/submit", submitAssignment);
router.post("/lms/assignments/grade/:submission_id", gradeSubmission);

// Quizzes & Online Tests
router.get("/lms/quizzes", getQuizzes);
router.get("/lms/quizzes/:id", getQuizDetails);
router.post("/lms/quizzes", createQuiz);
router.post("/lms/quizzes/attempt", submitQuizAttempt);

// Attendance
router.get("/lms/attendance", getBatchAttendance);
router.post("/lms/attendance", markAttendance);

// Announcements
router.get("/lms/announcements", getAnnouncements);
router.post("/lms/announcements", createAnnouncement);

// Test Series 3-tier hierarchy (Target Examination -> Subject -> Classification -> Mock Tests)
router.get("/test-series/structure", getTestSeriesStructure);
router.get("/test-series/tests", getTestSeriesPapers);
router.get("/test-series/tests/:id", getTestPaperById);
// Also support prefixed /lms/test-series
router.get("/lms/test-series/structure", getTestSeriesStructure);
router.get("/lms/test-series/tests", getTestSeriesPapers);
router.get("/lms/test-series/tests/:id", getTestPaperById);

// Dedicated LMS Page Structure & Dynamic Navigation (Exclusively on lms_page_structure)
router.get("/lms/page-structure", getLmsPageStructure);
router.get("/lms/page-structure-lms", getLmsPageStructure);
router.post("/lms/page-structure", addLmsPageStructure);
router.put("/lms/page-structure/:id", updateLmsPageStructure);
router.delete("/lms/page-structure/:id", deleteLmsPageStructure);
router.post("/lms/page-structure/batch", batchLmsPageStructure);
router.post("/lms/page-structure/reorder", reorderLmsPageStructure);
router.get("/lms/sidebar-menu", getLmsSidebarMenu);

// Console Navigation Settings (tb_console_settings)
router.get("/console-settings/navigation-order", getConsoleNavigationOrder);
router.post("/console-settings/navigation-order", saveConsoleNavigationOrder);
router.get("/lms/console-settings/navigation-order", getConsoleNavigationOrder);
router.post("/lms/console-settings/navigation-order", saveConsoleNavigationOrder);

export default router;
