import express from "express";
import {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  bulkStudentsAction,
  getAdmissions,
  createAdmission,
  updateAdmission,
  deleteAdmission,
  bulkAdmissionsAction,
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
  getLiveClasses,
  createLiveClass,
  updateLiveClass,
  changeLiveClassStatus,
  deleteLiveClass,
  uploadClassDocument,
  uploadDocument,
  bulkLiveClasses,
  syncLiveClassesFromApi,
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
  getLeadsManager,
  getCollegeLeads,
  allotCollegeLead,
  bulkAssignColleges,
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
  getCourseReport,
  getStudentReport,
  createBatch,
  updateBatch,
  deleteBatch,
  bulkBatchesAction,
  getBatchStudentsReport,
  saveBatchClassAttendance,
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
  reorderPageStructure,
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
} from "../controllers/crmController.js";

const router = express.Router();

// Institutes / Super Admin Routes
router.get("/institutes", getInstitutes);
router.post("/institutes", createInstitute);
router.put("/institutes/:id", updateInstitute);
router.delete("/institutes/:id", deleteInstitute);
router.post("/institutes/bulk", bulkInstitutesAction);


// Students Routes
router.get("/students", getStudents);
router.get("/students/:id/report", getStudentReport);
router.post("/students", createStudent);
router.put("/students/:id", updateStudent);
router.delete("/students/:id", deleteStudent);
router.post("/students/bulk", bulkStudentsAction);

// Admissions Routes
router.get("/admissions", getAdmissions);
router.post("/admissions", createAdmission);
router.put("/admissions/:id", updateAdmission);
router.delete("/admissions/:id", deleteAdmission);
router.post("/admissions/bulk", bulkAdmissionsAction);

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

// Classes Routes
router.get("/classes", getOnlineClasses);
router.post("/classes", createOnlineClass);
router.put("/classes/:id", updateOnlineClass);
router.delete("/classes/:id", deleteOnlineClass);

// Live Interactive Classes (TutorArc & WhiteboardZone)
router.get("/live-classes", getLiveClasses);
router.post("/live-classes", createLiveClass);
router.post("/live-classes/upload-document", uploadClassDocument);
router.post("/upload-document", uploadDocument);
router.post("/materials/upload", uploadDocument);
router.post("/lms/materials/upload", uploadDocument);
router.put("/live-classes/:id", updateLiveClass);
router.patch("/live-classes/:id/status", changeLiveClassStatus);
router.delete("/live-classes/:id", deleteLiveClass);
router.post("/live-classes/bulk", bulkLiveClasses);
router.post("/live-classes/sync", syncLiveClassesFromApi);

// Live Students (TutorArc Students)
router.get("/live-students", getLiveStudents);
router.post("/live-students", createLiveStudent);
router.put("/live-students/:id", updateLiveStudent);
router.patch("/live-students/:id/status", changeLiveStudentStatus);
router.delete("/live-students/:id", deleteLiveStudent);
router.post("/live-students/bulk", bulkLiveStudents);
router.post("/live-students/sync", syncLiveStudentsFromApi);

// Classroom Lectures & AI Lesson Plans
router.get("/lectures", getLectures);
router.post("/lectures", createLecture);
router.put("/lectures/:id", updateLecture);
router.delete("/lectures/:id", deleteLecture);
router.post("/lectures/generate-script", generateAiLectureScript);

// Staff Instructors & Teachers
router.get("/staff-instructors", getStaffInstructors);

// Leads Routes
router.get("/leads-manager", getLeadsManager);
router.post("/leads-manager", createLead);
router.put("/leads-manager/:id", updateLead);
router.delete("/leads-manager/:id", deleteLead);
router.post("/leads-manager/bulk", bulkLeadsAction);
router.post("/leads-manager/import", importLeads);

// College Leads Routes
router.get("/college-leads", getCollegeLeads);
router.put("/college-leads/:id/allot", allotCollegeLead);
router.post("/college-leads/bulk-assign", bulkAssignColleges);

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
router.get("/settings/courses/:id/report", getCourseReport);
router.get("/courses/:id/report", getCourseReport);

router.post("/settings/batches", createBatch);
router.post("/settings/batches/bulk", bulkBatchesAction);
router.get("/settings/batches/:id/report", getBatchStudentsReport);
router.get("/batches/:id/report", getBatchStudentsReport);
router.post("/settings/batches/:id/attendance", saveBatchClassAttendance);
router.post("/batches/:id/attendance", saveBatchClassAttendance);
router.put("/settings/batches/:id", updateBatch);
router.delete("/settings/batches/:id", deleteBatch);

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
router.post("/page-structure/reorder", reorderPageStructure);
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