import express from "express";
import {
  getStudents,
  createStudent,
  getNextAttendanceId,
  importStudents,
  getStudentReport,
  updateStudent,
  deleteStudent,
  bulkStudentsAction,
  getAdmissions,
  createAdmission,
  updateAdmission,
  deleteAdmission,
  hideAdmission,
  unhideAdmission,
  bulkHideAdmissions,
  bulkUnhideAdmissions,
  bulkAdmissionsAction,
  permanentDeleteAdmission,
  bulkPermanentDeleteAdmissions,
  getEnquiries,
  createEnquiry,
  updateEnquiry,
  deleteEnquiry,
  bulkEnquiriesAction,
  getFees,
  getOutstandingFees,
  recordFeeReceipt,
  updateFeeRecord,
  deleteFeeRecord,
  getOnlineClasses,
  createOnlineClass,
  updateOnlineClass,
  deleteOnlineClass,
  getLeadsManager,
  getLeadHistory,
  addLeadTimeline,
  allotManagerLead,
  getCollegeLeads,
  allotCollegeLead,
  bulkAssignColleges,
  importCollegeLeads,
  getDownloadQuestionLeads,
  createLead,
  updateLead,
  deleteLead,
  bulkLeadsAction,
  importLeads,
  getUserAccess,
  createUserAccess,
  updateUserAccess,
  deleteUserAccess,
  bulkUserAccessAction,
  getOperationalSettings,
  createBranch,
  updateBranch,
  deleteBranch,
  createCourse,
  updateCourse,
  deleteCourse,
  createBatch,
  updateBatch,
  deleteBatch,
  createLeadSource,
  updateLeadSource,
  deleteLeadSource,
  createLeadStatus,
  updateLeadStatus,
  deleteLeadStatus,
  getUserProfile,
  updateUserProfile,
  changePassword,
  getSidebarMenu,
  getPageStructure,
  updatePageStructure,
  addPageStructure,
  deletePageStructure,
  getMenuIcons,
  getPerformanceReport,
  recordAttendance,
  getCollegeDetails,
  createCollegeDetails,
  updateCollegeDetails,
  deleteCollegeDetails,
  getIconMenu,
  createIconMenu,
  updateIconMenu,
  deleteIconMenu,
  bulkIconMenuAction,
  getWebsiteSettings,
  updateWebsiteSettings,
  getInstitutes,
  createInstitute,
  updateInstitute,
  deleteInstitute,
  bulkInstitutesAction,
  getLogFiles,
  clearLogFiles,
  hideCourse,
  unhideCourse,
  bulkHideCourses,
  bulkUnhideCourses,
  hideBatch,
  unhideBatch,
  bulkHideBatches,
  bulkUnhideBatches,
  bulkBatches,
  getBatchReport,
  saveBatchAttendance,
  hideStudent,
  unhideStudent,
  impersonateStudentPortal,
  bulkHideStudents,
  bulkUnhideStudents,
  getHiddenItems,
  permanentDeleteCourse,
  bulkPermanentDeleteCourses,
  permanentDeleteBatch,
  bulkPermanentDeleteBatches,
  permanentDeleteStudent,
  bulkPermanentDeleteStudents,
  unhideTest,
  bulkUnhideTests,
  permanentDeleteTest,
  bulkPermanentDeleteTests,
  getCourseReport,
  updateStudentAttendance,
} from "../controllers/crmController.js";
import {
  getLiveClasses,
  createLiveClass,
  updateLiveClass,
  changeLiveClassStatus,
  deleteLiveClass,
  bulkLiveClasses,
  syncLiveClassesFromApi,
  uploadClassDocument,
  uploadDocument,
  getLiveStudents,
  createLiveStudent,
  updateLiveStudent,
  changeLiveStudentStatus,
  deleteLiveStudent,
  bulkLiveStudents,
  syncLiveStudentsFromApi,
  getLectures,
  createLecture,
  updateLecture,
  deleteLecture,
  generateAiLectureScript,
  getStaffInstructors,
  getClassAttendanceReport,
  saveClassAttendance,
} from "../controllers/liveClassesController.js";

const router = express.Router();

// Institutes / Super Admin Routes
router.get("/institutes", getInstitutes);
router.post("/institutes", createInstitute);
router.put("/institutes/:id", updateInstitute);
router.delete("/institutes/:id", deleteInstitute);
router.post("/institutes/bulk", bulkInstitutesAction);


// Students Routes
router.get("/students", getStudents);
router.get("/students/next-attendance-id", getNextAttendanceId);
router.post("/students/import", importStudents);
router.post("/students", createStudent);
router.get("/students/:id/report", getStudentReport);
router.post("/students/:id/attendance", updateStudentAttendance);
router.put("/students/:id", updateStudent);
router.delete("/students/:id", deleteStudent);
router.post("/students/:id/hide", hideStudent);
router.post("/students/:id/unhide", unhideStudent);
router.post("/students/:id/impersonate", impersonateStudentPortal);
router.post("/students/bulk", bulkStudentsAction);
router.post("/students/bulk-hide", bulkHideStudents);
router.post("/students/bulk-unhide", bulkUnhideStudents);

// Admissions Routes
router.get("/admissions", getAdmissions);
router.post("/admissions", createAdmission);
router.put("/admissions/:id", updateAdmission);
router.delete("/admissions/:id", deleteAdmission);
router.post("/admissions/:id/hide", hideAdmission);
router.post("/admissions/:id/unhide", unhideAdmission);
router.post("/admissions/bulk", bulkAdmissionsAction);
router.post("/admissions/bulk-hide", bulkHideAdmissions);
router.post("/admissions/bulk-unhide", bulkUnhideAdmissions);

// Enquiries Routes
router.get("/enquiries", getEnquiries);
router.post("/enquiries", createEnquiry);
router.put("/enquiries/:id", updateEnquiry);
router.delete("/enquiries/:id", deleteEnquiry);
router.post("/enquiries/bulk", bulkEnquiriesAction);

// Fees Routes
router.get("/fees/outstanding", getOutstandingFees);
router.get("/fees/received", getFees);
router.get("/fees", getFees);
router.post("/fees/receipt", recordFeeReceipt);
router.put("/fees/:id", updateFeeRecord);
router.delete("/fees/:id", deleteFeeRecord);

// Classes Routes (CRM Online Classes)
router.get("/classes", getOnlineClasses);
router.post("/classes", createOnlineClass);
router.put("/classes/:id", updateOnlineClass);
router.delete("/classes/:id", deleteOnlineClass);

// Live Interactive Whiteboard Classes
router.get("/live-classes", getLiveClasses);
router.post("/live-classes", createLiveClass);
router.get("/live-classes/:id/attendance-report", getClassAttendanceReport);
router.post("/live-classes/:id/attendance", saveClassAttendance);
router.put("/live-classes/:id", updateLiveClass);
router.patch("/live-classes/:id/status", changeLiveClassStatus);
router.delete("/live-classes/:id", deleteLiveClass);
router.post("/live-classes/bulk", bulkLiveClasses);
router.post("/live-classes/sync", syncLiveClassesFromApi);
router.post("/live-classes/upload-document", uploadClassDocument);
router.post("/upload-document", uploadDocument);

// Live Classroom Students
router.get("/live-students", getLiveStudents);
router.post("/live-students", createLiveStudent);
router.put("/live-students/:id", updateLiveStudent);
router.patch("/live-students/:id/status", changeLiveStudentStatus);
router.delete("/live-students/:id", deleteLiveStudent);
router.post("/live-students/bulk", bulkLiveStudents);
router.post("/live-students/sync", syncLiveStudentsFromApi);

// Curriculum Lectures & AI Whiteboard Scripts
router.get("/lectures", getLectures);
router.post("/lectures", createLecture);
router.put("/lectures/:id", updateLecture);
router.delete("/lectures/:id", deleteLecture);
router.post("/lectures/generate-script", generateAiLectureScript);

// Staff Instructors & Mentors Directory
router.get("/staff-instructors", getStaffInstructors);

// Leads Routes
router.get("/leads-manager", getLeadsManager);
router.get("/leads-manager/:id/history", getLeadHistory);
router.post("/leads-manager/:id/timeline", addLeadTimeline);
router.post("/leads-manager", createLead);
router.put("/leads-manager/:id", updateLead);
router.put("/leads-manager/:id/allot", allotManagerLead);
router.delete("/leads-manager/:id", deleteLead);
router.post("/leads-manager/bulk", bulkLeadsAction);
router.post("/leads-manager/import", importLeads);

// College Leads Routes
router.get("/college-leads", getCollegeLeads);
router.put("/college-leads/:id/allot", allotCollegeLead);
router.post("/college-leads/bulk-assign", bulkAssignColleges);
router.post("/college-leads/import", importCollegeLeads);

// Download Question Leads Routes
router.get("/download-question-leads", getDownloadQuestionLeads);

// User Access Routes
router.get("/user-access", getUserAccess);
router.post("/user-access", createUserAccess);
router.put("/user-access/:id", updateUserAccess);
router.delete("/user-access/:id", deleteUserAccess);
router.post("/user-access/bulk", bulkUserAccessAction);

// Operational Settings Routes
router.get("/settings/all", getOperationalSettings);
router.post("/settings/branches", createBranch);
router.put("/settings/branches/:id", updateBranch);
router.delete("/settings/branches/:id", deleteBranch);

router.post("/settings/courses", createCourse);
router.put("/settings/courses/:id", updateCourse);
router.delete("/settings/courses/:id", deleteCourse);
router.post("/settings/courses/:id/hide", hideCourse);
router.post("/settings/courses/:id/unhide", unhideCourse);
router.post("/settings/courses/bulk-hide", bulkHideCourses);
router.post("/settings/courses/bulk-unhide", bulkUnhideCourses);
router.get("/settings/courses/:id/report", getCourseReport);

router.post("/settings/batches", createBatch);
router.put("/settings/batches/:id", updateBatch);
router.delete("/settings/batches/:id", deleteBatch);
router.post("/settings/batches/:id/hide", hideBatch);
router.post("/settings/batches/:id/unhide", unhideBatch);
router.post("/settings/batches/bulk-hide", bulkHideBatches);
router.post("/settings/batches/bulk-unhide", bulkUnhideBatches);
router.post("/settings/batches/bulk", bulkBatches);
router.get("/settings/batches/:id/report", getBatchReport);
router.post("/settings/batches/:id/attendance", saveBatchAttendance);

// Centralized Hidden Items Routes
router.get("/hidden-items", getHiddenItems);
router.delete("/hidden-items/courses/:id", permanentDeleteCourse);
router.post("/hidden-items/courses/bulk-delete", bulkPermanentDeleteCourses);
router.delete("/hidden-items/batches/:id", permanentDeleteBatch);
router.post("/hidden-items/batches/bulk-delete", bulkPermanentDeleteBatches);
router.delete("/hidden-items/students/:id", permanentDeleteStudent);
router.post("/hidden-items/students/bulk-delete", bulkPermanentDeleteStudents);
router.delete("/hidden-items/admissions/:id", permanentDeleteAdmission);
router.post("/hidden-items/admissions/bulk-delete", bulkPermanentDeleteAdmissions);
router.post("/hidden-items/tests/:id/unhide", unhideTest);
router.post("/hidden-items/tests/bulk-unhide", bulkUnhideTests);
router.delete("/hidden-items/tests/:id", permanentDeleteTest);
router.post("/hidden-items/tests/bulk-delete", bulkPermanentDeleteTests);

router.post("/settings/sources", createLeadSource);
router.put("/settings/sources/:id", updateLeadSource);
router.delete("/settings/sources/:id", deleteLeadSource);

router.post("/settings/statuses", createLeadStatus);
router.put("/settings/statuses/:id", updateLeadStatus);
router.delete("/settings/statuses/:id", deleteLeadStatus);

// Profile & Auth
router.get("/profile", getUserProfile);
router.put("/profile", updateUserProfile);
router.post("/change-password", changePassword);

// Page Structure & Dynamic Sidebar
router.get("/sidebar-menu", getSidebarMenu);
router.get("/page-structure", getPageStructure);
router.post("/page-structure", addPageStructure);
router.put("/page-structure/:id", updatePageStructure);
router.delete("/page-structure/:id", deletePageStructure);
router.get("/menu-icons", getMenuIcons);

// Performance & Daily Report
router.get("/performance-report", getPerformanceReport);
router.post("/performance-report/attendance", recordAttendance);

// College Details Routes
router.get("/college-details", getCollegeDetails);
router.post("/college-details", createCollegeDetails);
router.put("/college-details/:id", updateCollegeDetails);
router.delete("/college-details/:id", deleteCollegeDetails);

// Icon Menu Routes
router.get("/icon-menu", getIconMenu);
router.post("/icon-menu", createIconMenu);
router.put("/icon-menu/:id", updateIconMenu);
router.delete("/icon-menu/:id", deleteIconMenu);
router.post("/icon-menu/bulk", bulkIconMenuAction);

// Website Settings Routes
router.get("/website-settings", getWebsiteSettings);
router.put("/website-settings", updateWebsiteSettings);
router.post("/website-settings", updateWebsiteSettings);

// User Log Files Routes
router.get("/logfiles", getLogFiles);
router.get("/user-log-file", getLogFiles);
router.delete("/logfiles/clear", clearLogFiles);
router.post("/logfiles/clear", clearLogFiles);

export default router;