import axios from "axios";
const resolveApiBase = () => {
    // 1. Browser runtime host detection
    if (typeof window !== "undefined") {
        const hostname = window.location.hostname || "";
        const origin = window.location.origin || "";

        // When developing on localhost / 127.0.0.1, always talk to the local backend port 3009
        if (hostname === "localhost" || hostname === "127.0.0.1") {
            if (import.meta.env.VITE_API_BASE && (import.meta.env.VITE_API_BASE.includes("localhost") || import.meta.env.VITE_API_BASE.includes("127.0.0.1"))) {
                return import.meta.env.VITE_API_BASE.replace(/\/+$/, "");
            }
            return "http://localhost:5001/api";
        }

        // When hosted on live domain
        if (hostname.endsWith("pahaldesign.com") || hostname.includes("pahaldesign") || origin.includes("pahaldesign.com")) {
            return "https://apibc.pahaldesign.com/api";
        }
    }

    // 2. Explicit environment variable (from .env or .env.production)
    if (import.meta.env.VITE_API_BASE) {
        return import.meta.env.VITE_API_BASE.replace(/\/+$/, "");
    }

    // 3. Local fallback (matching backend port 3009)
    return "http://localhost:5001/api";
};
export const API_BASE = resolveApiBase();
const api = axios.create({
    baseURL: API_BASE,
    withCredentials: true,
    headers: { "Content-Type": "application/json" },
});
// Attach active user context from localStorage (supports both logged in user and impersonated user)
api.interceptors.request.use((config) => {
    try {
        const userStr = localStorage.getItem("pahal_user");
        if (userStr) {
            const user = JSON.parse(userStr);
            if (user && user.id) {
                config.headers["x-active-user-id"] = String(user.id);
                config.headers["x-active-user-role"] = String(user.role || "");
                config.headers["x-active-user-admin"] = String(user.admin ?? 0);
                if (user.branchid)
                    config.headers["x-active-user-branch"] = String(user.branchid);
                if (user.center)
                    config.headers["x-active-user-center"] = String(user.center);
            }
        }
    }
    catch {
        // ignore parse errors
    }
    return config;
});
export const authAPI = {
    login: (contact, password, stayLogin) => api.post("/login", { contact, password, stayLogin }),
    logout: () => api.post("/logout"),
    checkAuth: () => api.get("/check_auth"),
};
export const dashboardAPI = {
    getStats: (from, to, branchid) => api.get("/dashboard", { params: { from, to, branchid } }),
    getUserStats: (from, to, userId) => api.get("/user-dashboard", { params: { from, to, userId } }),
    getBranches: () => api.get("/branches"),
    getLeads: (params) => api.get("/leads", { params }),
};
export const crmAPI = {
    // Students
    getStudents: (params) => api.get("/students", { params }),
    getStudentReport: (id) => api.get(`/students/${id}/report`),
    createStudent: (data) => api.post("/students", data),
    updateStudent: (id, data) => api.put(`/students/${id}`, data),
    deleteStudent: async (id) => {
      try {
        return await api.post(`/students/${id}/hide`);
      } catch (err) {
        if (err.response?.status === 404) {
          try {
            return await api.delete(`/students/${id}`);
          } catch {
            return await api.post("/students/bulk", { ids: [id], action: "Delete" });
          }
        }
        throw err;
      }
    },
    hideStudent: async (id) => {
      try {
        return await api.post(`/students/${id}/hide`);
      } catch (err) {
        if (err.response?.status === 404) {
          try {
            return await api.post("/students/bulk", { ids: [id], action: "Hide" });
          } catch {
            return await api.post("/students/bulk", { ids: [id], action: "Delete" });
          }
        }
        throw err;
      }
    },
    unhideStudent: (id) => api.post(`/students/${id}/unhide`),
    bulkHideStudents: async (ids) => {
      try {
        return await api.post("/students/bulk-hide", { ids });
      } catch (err) {
        if (err.response?.status === 404) {
          try {
            return await api.post("/students/bulk", { ids, action: "Hide" });
          } catch {
            return await api.post("/students/bulk", { ids, action: "Delete" });
          }
        }
        throw err;
      }
    },
    bulkUnhideStudents: (ids) => api.post("/students/bulk-unhide", { ids }),
    bulkStudents: (ids, action) => api.post("/students/bulk", { ids, action }),
    // Admissions
    getAdmissions: (params) => api.get("/admissions", { params }),
    createAdmission: (data) => api.post("/admissions", data),
    updateAdmission: (id, data) => api.put(`/admissions/${id}`, data),
    deleteAdmission: async (id) => {
      try {
        return await api.post(`/students/${id}/hide`);
      } catch (err) {
        if (err.response?.status === 404) {
          try {
            return await api.delete(`/students/${id}`);
          } catch {
            return await api.post("/students/bulk", { ids: [id], action: "Delete" });
          }
        }
        throw err;
      }
    },
    bulkAdmissions: (ids, action) => api.post("/admissions/bulk", { ids, action }),
    // Enquiries
    getEnquiries: (params) => api.get("/enquiries", { params }),
    createEnquiry: (data) => api.post("/enquiries", data),
    updateEnquiry: (id, data) => api.put(`/enquiries/${id}`, data),
    deleteEnquiry: (id) => api.delete(`/enquiries/${id}`),
    bulkEnquiries: (ids, action) => api.post("/enquiries/bulk", { ids, action }),
    // Fees
    getFees: (params) => api.get("/fees", { params }),
    getReceivedFees: (params) => api.get("/fees/received", { params }),
    getOutstandingFees: (params) => api.get("/fees/outstanding", { params }),
    recordFeeReceipt: (data) => api.post("/fees/receipt", data),
    updateFeeRecord: (id, data) => api.put(`/fees/${id}`, data),
    deleteFeeRecord: (id) => api.delete(`/fees/${id}`),
    // Classes
    getClasses: (params) => api.get("/classes", { params }),
    getOnlineClasses: (params) => api.get("/classes", { params }),
    createOnlineClass: (data) => api.post("/classes", data),
    updateOnlineClass: (id, data) => api.put(`/classes/${id}`, data),
    deleteOnlineClass: (id) => api.delete(`/classes/${id}`),

    // Live Classes (TutorArc & WhiteboardZone)
    getLiveClasses: (params) => api.get("/live-classes", { params }),
    getClassAttendanceReport: (id, params) => api.get(`/live-classes/${id}/attendance-report`, { params }),
    saveClassAttendance: (id, data) => api.post(`/live-classes/${id}/attendance`, data),
    createLiveClass: (data) => api.post("/live-classes", data),
    updateLiveClass: (id, data) => api.put(`/live-classes/${id}`, data),
    changeLiveClassStatus: (id, status) => api.patch(`/live-classes/${id}/status`, { status }),
    deleteLiveClass: (id) => api.delete(`/live-classes/${id}`),
    bulkLiveClasses: (ids, action) => api.post("/live-classes/bulk", { ids, action }),
    syncLiveClasses: () => api.post("/live-classes/sync"),
    uploadClassDocument: (formData, onProgress) =>
      api.post("/live-classes/upload-document", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      }),
    uploadDocument: (formData, onProgress) =>
      api.post("/upload-document", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      }),

    // Live Students
    getLiveStudents: (params) => api.get("/live-students", { params }),
    createLiveStudent: (data) => api.post("/live-students", data),
    updateLiveStudent: (id, data) => api.put(`/live-students/${id}`, data),
    changeLiveStudentStatus: (id, status) => api.patch(`/live-students/${id}/status`, { status }),
    deleteLiveStudent: (id) => api.delete(`/live-students/${id}`),
    bulkLiveStudents: (ids, action) => api.post("/live-students/bulk", { ids, action }),
    syncLiveStudents: () => api.post("/live-students/sync"),

    // Lectures & Lesson Plans
    getLectures: (params) => api.get("/lectures", { params }),
    createLecture: (data) => api.post("/lectures", data),
    updateLecture: (id, data) => api.put(`/lectures/${id}`, data),
    deleteLecture: (id) => api.delete(`/lectures/${id}`),
    generateLectureScript: (data) => api.post("/lectures/generate-script", data),

    // Staff Instructors
    getStaffInstructors: () => api.get("/staff-instructors"),
    // Leads
    getLeadsManager: (params) => api.get("/leads-manager", { params }),
    createLead: (data) => api.post("/leads-manager", data),
    updateLead: (id, data) => api.put(`/leads-manager/${id}`, data),
    deleteLead: (id) => api.delete(`/leads-manager/${id}`),
    bulkLeads: (ids, action, owner) => api.post("/leads-manager/bulk", { ids, action, owner }),
    importLeads: (leads) => api.post("/leads-manager/import", { leads }),
    // College Leads
    getCollegeLeads: (params) => api.get("/college-leads", { params }),
    allotCollegeLead: (id, college) => api.put(`/college-leads/${id}/allot`, { college }),
    bulkAssignColleges: (ids, colleges) => api.post("/college-leads/bulk-assign", { ids, colleges }),
    // Download Question Leads
    getDownloadQuestionLeads: (params) => api.get("/download-question-leads", { params }),
    // User Access
    getUserAccess: () => api.get("/user-access"),
    createUserAccess: (data) => api.post("/user-access", data),
    updateUserAccess: (id, data) => api.put(`/user-access/${id}`, data),
    deleteUserAccess: (id) => api.delete(`/user-access/${id}`),
    bulkUserAccess: (ids, action) => api.post("/user-access/bulk", { ids, action }),
    // Operational Settings
    getOperationalSettings: () => api.get("/settings/all"),
    createBranch: (data) => api.post("/settings/branches", data),
    updateBranch: (id, data) => api.put(`/settings/branches/${id}`, data),
    deleteBranch: (id) => api.delete(`/settings/branches/${id}`),
    createCourse: (data) => api.post("/settings/courses", data),
    updateCourse: (id, data) => api.put(`/settings/courses/${id}`, data),
    deleteCourse: (id) => api.post(`/settings/courses/${id}/hide`),
    hideCourse: (id) => api.post(`/settings/courses/${id}/hide`),
    unhideCourse: (id) => api.post(`/settings/courses/${id}/unhide`),
    bulkHideCourses: (ids) => api.post("/settings/courses/bulk-hide", { ids }),
    bulkUnhideCourses: (ids) => api.post("/settings/courses/bulk-unhide", { ids }),
    getCourseReport: (id) => api.get(`/settings/courses/${id}/report`),
    createBatch: (data) => api.post("/settings/batches", data),
    updateBatch: (id, data) => api.put(`/settings/batches/${id}`, data),
    deleteBatch: (id) => api.post(`/settings/batches/${id}/hide`),
    hideBatch: (id) => api.post(`/settings/batches/${id}/hide`),
    unhideBatch: (id) => api.post(`/settings/batches/${id}/unhide`),
    bulkHideBatches: (ids) => api.post("/settings/batches/bulk-hide", { ids }),
    bulkUnhideBatches: (ids) => api.post("/settings/batches/bulk-unhide", { ids }),
    bulkBatches: (ids, action) => api.post("/settings/batches/bulk", { ids, action }),
    getBatchReport: (id) => api.get(`/settings/batches/${id}/report`),
    saveBatchAttendance: (id, data) => api.post(`/settings/batches/${id}/attendance`, data),
    getHiddenItems: () => api.get("/hidden-items"),
    permanentDeleteCourse: (id) => api.delete(`/hidden-items/courses/${id}`),
    bulkPermanentDeleteCourses: (ids) => api.post("/hidden-items/courses/bulk-delete", { ids }),
    permanentDeleteBatch: (id) => api.delete(`/hidden-items/batches/${id}`),
    bulkPermanentDeleteBatches: (ids) => api.post("/hidden-items/batches/bulk-delete", { ids }),
    permanentDeleteStudent: (id) => api.delete(`/hidden-items/students/${id}`),
    bulkPermanentDeleteStudents: (ids) => api.post("/hidden-items/students/bulk-delete", { ids }),
    createLeadSource: (data) => api.post("/settings/sources", data),
    updateLeadSource: (id, data) => api.put(`/settings/sources/${id}`, data),
    deleteLeadSource: (id) => api.delete(`/settings/sources/${id}`),
    createLeadStatus: (data) => api.post("/settings/statuses", data),
    updateLeadStatus: (id, data) => api.put(`/settings/statuses/${id}`, data),
    deleteLeadStatus: (id) => api.delete(`/settings/statuses/${id}`),
    // Profile & Password
    getProfile: (param) => {
        if (typeof param === "object" && param !== null) {
            return api.get("/profile", { params: param });
        }
        if (typeof param === "number" || (typeof param === "string" && /^\d+$/.test(param) && param.length < 9)) {
            return api.get("/profile", { params: { userId: param } });
        }
        return api.get("/profile", { params: { contact: param } });
    },
    updateProfile: (data) => api.put("/profile", data),
    changePassword: (data) => api.post("/change-password", data),
    // Page Structure & Sidebar
    getSidebarMenu: (userId, all) => api.get("/sidebar-menu", { params: { userId, all: all ? "true" : undefined } }),
    getPageStructure: (params) => api.get("/page-structure", { params }),
    updatePageStructure: (id, data) => api.put(`/page-structure/${id}`, data),
    addPageStructure: (data) => api.post("/page-structure", data),
    reorderPageStructure: (items) => {
      const payload = Array.isArray(items) ? { items } : (items && Array.isArray(items.items) ? items : { items: items || [] });
      return api.post("/page-structure/reorder", payload);
    },
    // Performance Report
    getPerformanceReport: (params) => api.get("/performance-report", { params }),
    recordAttendance: (data) => api.post("/performance-report/attendance", data),
    // College Details & Partner Management
    getCollegeDetails: (params) => api.get("/college-details", { params }),
    createCollegeDetails: (data) => api.post("/college-details", data),
    updateCollegeDetails: (id, data) => api.put(`/college-details/${id}`, data),
    deleteCollegeDetails: (id) => api.delete(`/college-details/${id}`),
    // Icon Menu / Menu Icons Management
    getIconMenu: (params) => api.get("/icon-menu", { params }),
    createIconMenu: (data) => api.post("/icon-menu", data),
    updateIconMenu: (id, data) => api.put(`/icon-menu/${id}`, data),
    deleteIconMenu: (id) => api.delete(`/icon-menu/${id}`),
    bulkIconMenu: (ids, action) => api.post("/icon-menu/bulk", { ids, action }),
    // Website Settings (25_settings)
    getWebsiteSettings: (params) => api.get("/website-settings", { params }),
    updateWebsiteSettings: (data, params) => api.put("/website-settings", data, { params }),
    // Institutes
    getInstitutes: (params) => api.get("/institutes", { params }),
    createInstitute: (data) => api.post("/institutes", data),
    updateInstitute: (id, data) => api.put(`/institutes/${id}`, data),
    deleteInstitute: (id) => api.delete(`/institutes/${id}`),
    bulkInstitutes: (ids, action) => api.post("/institutes/bulk", { ids, action }),
    // User Log Files
    getLogFiles: (params) => api.get("/logfiles", { params }),
    clearLogFiles: (ids) => api.post("/logfiles/clear", { ids }),
};
export const lmsAPI = {
    // Stats
    getStats: () => api.get("/lms/stats"),
    // Subjects
    getSubjects: (params) => api.get("/lms/subjects", { params }),
    createSubject: (data) => api.post("/lms/subjects", data),
    updateSubject: (id, data) => api.put(`/lms/subjects/${id}`, data),
    deleteSubject: (id) => api.delete(`/lms/subjects/${id}`),
    // Lessons
    getLessons: (params) => api.get("/lms/lessons", { params }),
    createLesson: (data) => api.post("/lms/lessons", data),
    updateLesson: (id, data) => api.put(`/lms/lessons/${id}`, data),
    deleteLesson: (id) => api.delete(`/lms/lessons/${id}`),
    // Study Materials
    getMaterials: (params) => api.get("/lms/materials", { params }),
    createMaterial: (data) => api.post("/lms/materials", data),
    deleteMaterial: (id) => api.delete(`/lms/materials/${id}`),
    uploadDocument: (formData, onProgress) =>
      api.post("/upload-document", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      }),
    // Assignments
    getAssignments: (params) => api.get("/lms/assignments", { params }),
    createAssignment: (data) => api.post("/lms/assignments", data),
    getSubmissions: (assignmentId) => api.get(`/lms/assignments/${assignmentId}/submissions`),
    submitAssignment: (data) => api.post("/lms/assignments/submit", data),
    gradeSubmission: (submissionId, data) => api.post(`/lms/assignments/grade/${submissionId}`, data),
    // Quizzes & Tests
    getQuizzes: (params) => api.get("/lms/quizzes", { params }),
    getQuizDetails: (id) => api.get(`/lms/quizzes/${id}`),
    createQuiz: (data) => api.post("/lms/quizzes", data),
    submitQuizAttempt: (data) => api.post("/lms/quizzes/attempt", data),
    // Attendance
    getAttendance: (params) => api.get("/lms/attendance", { params }),
    markAttendance: (data) => api.post("/lms/attendance", data),
    // Announcements
    getAnnouncements: () => api.get("/lms/announcements"),
    createAnnouncement: (data) => api.post("/lms/announcements", data),
    // Test Series 3-tier hierarchy & Admin Control Table
    getTestSeriesOptions: () => api.get("/test-series/options"),
    getTestSeriesStructure: () => api.get("/test-series/structure"),
    getTestSeriesPapers: (params) => api.get("/test-series/tests", { params }),
    getTestPaperById: (id) => api.get(`/test-series/tests/${id}`),
    createTestPaper: (data) => api.post("/test-series/tests", data),
    updateTestPaper: (id, data) => api.put(`/test-series/tests/${id}`, data),
    deleteTestPaper: (id) => api.delete(`/test-series/tests/${id}`),
    toggleTestPaperStatus: (id, status) => api.patch(`/test-series/tests/${id}/status`, { status }),
    batchTestPaperActions: (action, ids, status) => api.post("/test-series/tests/bulk", { action, ids, status }),
    // Question Bank (Screenshot 2)
    getTestQuestions: (testId, params) => api.get(`/test-series/tests/${testId}/questions`, { params }),
    createTestQuestion: (testId, data) => api.post(`/test-series/tests/${testId}/questions`, data),
    updateTestQuestion: (id, data) => api.put(`/test-series/questions/${id}`, data),
    deleteTestQuestion: (id) => api.delete(`/test-series/questions/${id}`),
    toggleTestQuestionStatus: (id, status) => api.patch(`/test-series/questions/${id}/status`, { status }),
    // Student Reports & Results (Screenshot 3)
    getTestReports: (testId, params) => api.get(`/test-series/tests/${testId}/reports`, { params }),
    createTestReport: (testId, data) => api.post(`/test-series/tests/${testId}/reports`, data),
    deleteTestReport: (id) => api.delete(`/test-series/reports/${id}`),
    // Scholarship Entrance Exams, Slabs & Applicant Scorecards
    getScholarshipApplicants: (params) => api.get("/scholarship/applicants", { params }),
    createScholarshipApplicant: (data) => api.post("/scholarship/applicants", data),
    updateScholarshipApplicant: (id, data) => api.put(`/scholarship/applicants/${id}`, data),
    updateScholarshipScorecard: (id, data) => api.patch(`/scholarship/applicants/${id}/score`, data),
    deleteScholarshipApplicant: (id) => api.delete(`/scholarship/applicants/${id}`),
    batchScholarshipApplicants: (action, ids, status) => api.post("/scholarship/applicants/bulk", { action, ids, status }),
    getScholarshipExams: () => api.get("/scholarship/exams"),
    createScholarshipExam: (data) => api.post("/scholarship/exams", data),
    getScholarshipSlabs: () => api.get("/scholarship/slabs"),
    // Dedicated LMS Page Structure & Dynamic Sidebar (exclusively on lms_page_structure)
    getLmsPageStructure: (params) => api.get("/lms/page-structure", { params }),
    addLmsPageStructure: (data) => api.post("/lms/page-structure", data),
    updateLmsPageStructure: (id, data) => api.put(`/lms/page-structure/${id}`, data),
    deleteLmsPageStructure: (id) => api.delete(`/lms/page-structure/${id}`),
    batchLmsPageStructure: (action, ids) => api.post("/lms/page-structure/batch", { action, ids }),
    reorderLmsPageStructure: (items) => {
        const payload = Array.isArray(items) ? { items } : (items && Array.isArray(items.items) ? items : { items: items || [] });
        return api.post("/lms/page-structure/reorder", payload);
    },
    getLmsSidebarMenu: (userId) => api.get("/lms/sidebar-menu", { params: { userId } }),
    getConsoleNavigationOrder: () => api.get("/console-settings/navigation-order"),
    saveConsoleNavigationOrder: (data) => api.post("/console-settings/navigation-order", data),
};
export default api;
