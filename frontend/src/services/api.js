import axios from "axios";
// const API_BASE = "http://localhost:5000/api";
const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5001/api";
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
    createStudent: (data) => api.post("/students", data),
    updateStudent: (id, data) => api.put(`/students/${id}`, data),
    deleteStudent: (id) => api.delete(`/students/${id}`),
    bulkStudents: (ids, action) => api.post("/students/bulk", { ids, action }),
    // Admissions
    getAdmissions: (params) => api.get("/admissions", { params }),
    createAdmission: (data) => api.post("/admissions", data),
    updateAdmission: (id, data) => api.put(`/admissions/${id}`, data),
    deleteAdmission: (id) => api.delete(`/admissions/${id}`),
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
    deleteCourse: (id) => api.delete(`/settings/courses/${id}`),
    createBatch: (data) => api.post("/settings/batches", data),
    updateBatch: (id, data) => api.put(`/settings/batches/${id}`, data),
    deleteBatch: (id) => api.delete(`/settings/batches/${id}`),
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
    deletePageStructure: (id) => api.delete(`/page-structure/${id}`),
    getMenuIcons: () => api.get("/menu-icons"),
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
};
export default api;
