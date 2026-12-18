import express from "express";
import {
  getPastPapers,
  createPastPaper,
  updatePastPaper,
  togglePastPaperStatus,
  togglePastPaperHide,
  deletePastPaper,
} from "../controllers/pastPapersController.js";
import {
  getCourseCategories,
  createCourseCategory,
  updateCourseCategory,
  toggleCourseCategoryStatus,
  toggleCourseCategoryHide,
  deleteCourseCategory,
} from "../controllers/courseCategoryController.js";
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
  getWhiteboardZoneRecordings,
  syncWhiteboardZoneRecordings,
  getMaterials,
  createMaterial,
  updateMaterial,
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
  getLmsCourses,
  createLmsCourse,
  updateLmsCourse,
  hideLmsCourse,
  bulkHideLmsCourses,
  getLmsCourseReport,
} from "../controllers/lmsController.js";

import {
  getScholarshipApplicants,
  createScholarshipApplicant,
  updateScholarshipApplicant,
  updateScholarshipScorecard,
  deleteScholarshipApplicant,
  batchScholarshipApplicants,
  getScholarshipExams,
  createScholarshipExam,
  getScholarshipSlabs,
} from "../controllers/scholarshipController.js";

import {
  getTestSeriesStructure,
  getTestSeriesOptions,
  getTestSeriesPapers,
  getTestPaperById,
  createTestPaper,
  updateTestPaper,
  deleteTestPaper,
  toggleTestPaperStatus,
  verifyTestPaper,
  batchTestPaperActions,
  getTestQuestions,
  createTestQuestion,
  updateTestQuestion,
  deleteTestQuestion,
  bulkDeleteTestQuestions,
  toggleTestQuestionStatus,
  getAvailableQuestionBank,
  importTestQuestions,
  reorderTestQuestions,
  getTestComprehensions,
  getTestComprehensionById,
  createTestComprehension,
  updateTestComprehension,
  deleteTestComprehension,
  toggleTestComprehensionStatus,
  batchTestComprehensionActions,
  getTestReports,
  getAttemptSubmissionForEvaluation,
  evaluateAttemptSubmission,
  createTestReport,
  deleteTestReport,
  bulkDeleteTestReports,
  getExamDetailsForStudent,
  getExamSession,
  saveExamSession,
  getStudentDashboardData,
  getOnlineClasses,
  submitEnquiry,
  studentLogin,
  uploadTestSeriesImage,
} from "../controllers/testSeriesController.js";

import {
  getLmsPageStructure,
  addLmsPageStructure,
  updateLmsPageStructure,
  deleteLmsPageStructure,
  batchLmsPageStructure,
  getLmsSidebarMenu,
  reorderLmsPageStructure,
  getConsoleNavigationOrder,
  saveConsoleNavigationOrder,
} from "../controllers/lmsPageStructureController.js";

const router = express.Router();

// Dashboard
router.get("/lms/stats", getLmsDashboardStats);

// LMS Courses (uses `course_new` table)
router.get("/lms/courses", getLmsCourses);
router.post("/lms/courses", createLmsCourse);
router.put("/lms/courses/:id", updateLmsCourse);
router.post("/lms/courses/:id/hide", hideLmsCourse);
router.post("/lms/courses/bulk-hide", bulkHideLmsCourses);
router.get("/lms/courses/:id/report", getLmsCourseReport);

// Subjects / Modules
router.get("/lms/subjects", getSubjects);
router.post("/lms/subjects", createSubject);
router.put("/lms/subjects/:id", updateSubject);
router.delete("/lms/subjects/:id", deleteSubject);

// Lessons / Lectures
router.get("/lms/lessons", getLessons);
router.get("/lms/lessons/whiteboardzone-recordings", getWhiteboardZoneRecordings);
router.post("/lms/lessons/sync-whiteboardzone", syncWhiteboardZoneRecordings);
router.post("/lms/lessons", createLesson);
router.put("/lms/lessons/:id", updateLesson);
router.delete("/lms/lessons/:id", deleteLesson);

// Materials & Resources
router.get("/lms/materials", getMaterials);
router.post("/lms/materials", createMaterial);
router.put("/lms/materials/:id", updateMaterial);
router.delete("/lms/materials/:id", deleteMaterial);

// Past Papers
router.get("/lms/past-papers", getPastPapers);
router.post("/lms/past-papers", createPastPaper);
router.put("/lms/past-papers/:id", updatePastPaper);
router.patch("/lms/past-papers/:id/status", togglePastPaperStatus);
router.patch("/lms/past-papers/:id/hide", togglePastPaperHide);
router.delete("/lms/past-papers/:id", deletePastPaper);

// Course Categories (Exam Tabs grouping multiple courses)
router.get("/lms/course-categories", getCourseCategories);
router.post("/lms/course-categories", createCourseCategory);
router.put("/lms/course-categories/:id", updateCourseCategory);
router.patch("/lms/course-categories/:id/status", toggleCourseCategoryStatus);
router.patch("/lms/course-categories/:id/hide", toggleCourseCategoryHide);
router.delete("/lms/course-categories/:id", deleteCourseCategory);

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

// Test Series (Target Examination -> Subject -> Classification -> Mock Tests)
// Admin Upload & Control Table -> Visible on test-frontend-web
router.get("/test-series/options", getTestSeriesOptions);
router.get("/test-series/structure", getTestSeriesStructure);
router.get("/test-series/tests", getTestSeriesPapers);
router.get("/test-series/tests/:id", getTestPaperById);
router.post("/test-series/tests", createTestPaper);
router.put("/test-series/tests/:id", updateTestPaper);
router.delete("/test-series/tests/:id", deleteTestPaper);
router.patch("/test-series/tests/:id/status", toggleTestPaperStatus);
router.post("/test-series/tests/:id/verify", verifyTestPaper);
router.post("/test-series/tests/bulk", batchTestPaperActions);

// Test Series Question Bank
router.get("/test-series/question-bank/available", getAvailableQuestionBank);
router.post("/test-series/tests/:id/questions/import", importTestQuestions);
router.post("/test-series/tests/:id/questions/reorder", reorderTestQuestions);
router.get("/test-series/tests/:id/questions", getTestQuestions);
router.post("/test-series/tests/:id/questions", createTestQuestion);
router.get("/test-series/questions", getTestQuestions);
router.put("/test-series/questions/:id", updateTestQuestion);
router.delete("/test-series/questions/:id", deleteTestQuestion);
router.post("/test-series/questions/bulk-delete", bulkDeleteTestQuestions);
router.patch("/test-series/questions/:id/status", toggleTestQuestionStatus);

// Test Series Comprehensions
router.get("/test-series/comprehensions", getTestComprehensions);
router.get("/test-series/comprehensions/:id", getTestComprehensionById);
router.post("/test-series/comprehensions", createTestComprehension);
router.put("/test-series/comprehensions/:id", updateTestComprehension);
router.delete("/test-series/comprehensions/:id", deleteTestComprehension);
router.patch("/test-series/comprehensions/:id/status", toggleTestComprehensionStatus);
router.post("/test-series/comprehensions/batch", batchTestComprehensionActions);
router.get("/test-series/tests/:id/comprehensions", getTestComprehensions);
router.post("/test-series/tests/:id/comprehensions", createTestComprehension);

// Image Upload (CKEditor / Question & Option Images)
router.post("/test-series/upload-image", uploadTestSeriesImage);
router.post("/lms/test-series/upload-image", uploadTestSeriesImage);

// Test Series Student Reports & Results
router.get("/test-series/tests/:id/reports", getTestReports);
router.post("/test-series/tests/:id/reports", createTestReport);
router.get("/test-series/reports", getTestReports);
router.get("/test-series/reports/:id/submission", getAttemptSubmissionForEvaluation);
router.post("/test-series/reports/:id/evaluate", evaluateAttemptSubmission);
router.delete("/test-series/reports/:id", deleteTestReport);
router.post("/test-series/reports/bulk-delete", bulkDeleteTestReports);

// Also support prefixed /lms/test-series
router.get("/lms/test-series", getTestSeriesStructure);
router.get("/test-series", getTestSeriesStructure);
router.get("/lms/test-series/options", getTestSeriesOptions);
router.get("/lms/test-series/structure", getTestSeriesStructure);
router.get("/lms/test-series/tests", getTestSeriesPapers);
router.get("/lms/test-series/tests/:id", getTestPaperById);
router.post("/lms/test-series/tests", createTestPaper);
router.put("/lms/test-series/tests/:id", updateTestPaper);
router.delete("/lms/test-series/tests/:id", deleteTestPaper);
router.patch("/lms/test-series/tests/:id/status", toggleTestPaperStatus);
router.post("/lms/test-series/tests/:id/verify", verifyTestPaper);
router.post("/lms/test-series/tests/bulk", batchTestPaperActions);
router.get("/lms/test-series/question-bank/available", getAvailableQuestionBank);
router.post("/lms/test-series/tests/:id/questions/import", importTestQuestions);
router.post("/lms/test-series/tests/:id/questions/reorder", reorderTestQuestions);
router.get("/lms/test-series/tests/:id/questions", getTestQuestions);
router.post("/lms/test-series/tests/:id/questions", createTestQuestion);
router.get("/lms/test-series/questions", getTestQuestions);
router.put("/lms/test-series/questions/:id", updateTestQuestion);
router.delete("/lms/test-series/questions/:id", deleteTestQuestion);
router.post("/lms/test-series/questions/bulk-delete", bulkDeleteTestQuestions);
router.patch("/lms/test-series/questions/:id/status", toggleTestQuestionStatus);
router.get("/lms/test-series/tests/:id/reports", getTestReports);
router.post("/lms/test-series/tests/:id/reports", createTestReport);
router.get("/lms/test-series/reports", getTestReports);
router.get("/lms/test-series/reports/:id/submission", getAttemptSubmissionForEvaluation);
router.post("/lms/test-series/reports/:id/evaluate", evaluateAttemptSubmission);
router.delete("/lms/test-series/reports/:id", deleteTestReport);
router.post("/lms/test-series/reports/bulk-delete", bulkDeleteTestReports);

// Student Exam & Dashboard APIs for Test-frontend-web
router.get("/lms/exams/:id/session", getExamSession);
router.post("/lms/exams/:id/session", saveExamSession);
router.get("/test-series/tests/:id/session", getExamSession);
router.post("/test-series/tests/:id/session", saveExamSession);
router.get("/lms/exams/:id", getExamDetailsForStudent);
router.get("/lms/exams", getTestSeriesPapers);
router.get("/lms/student-dashboard", getStudentDashboardData);
router.get("/lms/online-classes", getOnlineClasses);
router.post("/enquiries", submitEnquiry);
router.post("/lms/enquiries", submitEnquiry);
router.post("/auth/student-login", studentLogin);
router.post("/lms/student-login", studentLogin);

// Scholarship Entrance Exams, Slabs & Applicant Scorecards
router.get("/scholarship/applicants", getScholarshipApplicants);
router.post("/scholarship/applicants", createScholarshipApplicant);
router.put("/scholarship/applicants/:id", updateScholarshipApplicant);
router.patch("/scholarship/applicants/:id/score", updateScholarshipScorecard);
router.delete("/scholarship/applicants/:id", deleteScholarshipApplicant);
router.post("/scholarship/applicants/bulk", batchScholarshipApplicants);
router.get("/scholarship/exams", getScholarshipExams);
router.post("/scholarship/exams", createScholarshipExam);
router.get("/scholarship/slabs", getScholarshipSlabs);

router.get("/lms/scholarship/applicants", getScholarshipApplicants);
router.post("/lms/scholarship/applicants", createScholarshipApplicant);
router.put("/lms/scholarship/applicants/:id", updateScholarshipApplicant);
router.patch("/lms/scholarship/applicants/:id/score", updateScholarshipScorecard);
router.delete("/lms/scholarship/applicants/:id", deleteScholarshipApplicant);
router.post("/lms/scholarship/applicants/bulk", batchScholarshipApplicants);
router.get("/lms/scholarship/exams", getScholarshipExams);
router.post("/lms/scholarship/exams", createScholarshipExam);
router.get("/lms/scholarship/slabs", getScholarshipSlabs);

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
