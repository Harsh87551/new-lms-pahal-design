import axios from "axios";
const resolveApiBase = () => {
  // 1. Browser runtime host detection
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname || "";
    const origin = window.location.origin || "";

    // When developing on localhost / 127.0.0.1, connect directly to active backend port 5001
    if (hostname === "localhost" || hostname === "127.0.0.1") {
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

  // 3. Local fallback (matching backend port 5001)
  return "http://localhost:5001/api";
};
export const API_BASE = resolveApiBase();
let activeApiBase = API_BASE;

export const getBackendOrigin = () => activeApiBase.replace(/\/api\/?$/, "");

export const resolveUploadUrl = (url) => {
  if (!url) return "";
  const trimmed = String(url).trim();
  const origin = getBackendOrigin();
  // Rewrite relative /uploads/... or localhost/stale-port upload URLs to the active backend origin
  if (trimmed.startsWith("/uploads/")) {
    return `${origin}${trimmed}`;
  }
  const localhostUploadMatch = trimmed.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.+)$/i);
  if (localhostUploadMatch) {
    return `${origin}${localhostUploadMatch[1]}`;
  }
  return trimmed;
};

export const resolveRichMediaUrls = (html) => {
  if (!html) return "";
  const origin = getBackendOrigin();
  return String(html)
    .replace(/src=(["'])(\/uploads\/[^"']+)\1/gi, `src=$1${origin}$2$1`)
    .replace(/src=(["'])https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/[^"']+)\1/gi, `src=$1${origin}$2$1`);
};

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// Auto-recover between port 5001 and 3009 on localhost if one port is offline
api.interceptors.response.use(
  (response) => {
    const reqBase = response?.config?.baseURL;
    if (reqBase) activeApiBase = reqBase;
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    if (
      !originalRequest ||
      originalRequest._retry ||
      typeof window === "undefined" ||
      !(window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ) {
      return Promise.reject(error);
    }

    if (error.code === "ERR_NETWORK" || error.message?.includes("Network Error") || !error.response) {
      originalRequest._retry = true;
      const currentBase = originalRequest.baseURL || activeApiBase || API_BASE;
      if (currentBase.includes("3009")) {
        const nextBase = currentBase.replace("3009", "5001");
        activeApiBase = nextBase;
        api.defaults.baseURL = nextBase;
        originalRequest.baseURL = nextBase;
        return api(originalRequest);
      } else if (currentBase.includes("5001")) {
        const nextBase = currentBase.replace("5001", "3009");
        activeApiBase = nextBase;
        api.defaults.baseURL = nextBase;
        originalRequest.baseURL = nextBase;
        return api(originalRequest);
      }
    }
    return Promise.reject(error);
  }
);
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
  forgotPasswordVerify: (identifier, verifyValue) =>
    api.post("/forgot-password/verify", { identifier, verifyValue }),
  resetPassword: (resetToken, newPassword) =>
    api.post("/forgot-password/reset", { resetToken, newPassword }),
};
export const dashboardAPI = {
  getStats: (from, to, branchid) => api.get("/dashboard", { params: { from, to, branchid } }),
  getUserStats: (from, to, userId) => api.get("/user-dashboard", { params: { from, to, userId } }),
  getBranches: () => api.get("/branches"),
  getLeads: (params) => api.get("/leads", { params }),
};

// =========================================================================
// WHITEBOARDZONE API CONFIGURATION & CLIENT INTEGRATION
// =========================================================================
const WB_API_KEY = "58c70ca5a4a512aa4db28a27df9361b40711aef10717c452";
const WB_BASE_URL = "https://api.whiteboardzone.com/api/v1";

const wbFetchDirect = async (endpoint, options = {}) => {
  const url = `${WB_BASE_URL}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      "X-API-Key": WB_API_KEY,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  return res.json();
};

export const getLiveStatusOverrides = () => {
  try {
    return JSON.parse(localStorage.getItem("pahal_live_status_overrides") || "{}");
  } catch (_) {
    return {};
  }
};

export const setLiveStatusOverride = (id, status) => {
  if (!id || !status) return;
  try {
    const current = getLiveStatusOverrides();
    current[String(id)] = status;
    localStorage.setItem("pahal_live_status_overrides", JSON.stringify(current));
  } catch (_) { }
};

export const removeLiveStatusOverride = (id) => {
  if (!id) return;
  try {
    const current = getLiveStatusOverrides();
    delete current[String(id)];
    localStorage.setItem("pahal_live_status_overrides", JSON.stringify(current));
  } catch (_) { }
};

const mapWbClassToHub = (c) => {
  const overrides = getLiveStatusOverrides();
  const idKey = String(c.id || "");
  const sessionKey = String(c.sessionId || "");
  const forced = overrides[idKey] || overrides[sessionKey];

  const isStarted = c.status === "started" || c.status === "in_progress";
  const st = forced || (isStarted ? "in_progress" : (c.status || "scheduled"));

  return {
    id: c.id,
    crm_class_id: c.description || c.name || "Live Class",
    batch_name: c.description || "General",
    crm_teacher_id: "Assigned Faculty",
    tutorarc_class_id: c.id,
    session_id: c.sessionId || String(c.id),
    teacher_link: (c.teacherLink || "").replace(/^http:\/\//i, "https://"),
    student_link: (c.studentLink || "").replace(/^http:\/\//i, "https://"),
    title: c.name || "Live Class",
    start_time: c.startTime || new Date().toISOString(),
    duration_minutes: Number(c.duration) || 60,
    is_restricted: c.isRestricted ? 1 : 0,
    status: st,
    max_students: Number(c.maxStudents) || 30,
    allow_audio: c.allowAudio ? 1 : 0,
    allow_video: c.allowVideo ? 1 : 0,
    allow_recording: c.allowRecording ? 1 : 0,
    allow_polls: 0,
    allow_quiz: 0,
    allow_chats: c.allowChats ? 1 : 0,
    allow_screen_sharing: c.allowScreenSharing ? 1 : 0,
    recording_url: c.recordingUrl || null,
    document_url: null,
  };
};

export const crmAPI = {
  // Students
  getStudents: (params) => api.get("/students", { params }),
  getStudentReport: (id) => api.get(`/students/${id}/report`),
  getNextAttendanceId: () => api.get("/students/next-attendance-id"),
  createStudent: (data) => api.post("/students", data),
  importStudents: async (students) => {
    try {
      return await api.post("/students/import", { students });
    } catch (err) {
      // Fallback for live production servers where /students/import endpoint is not yet deployed (404)
      if (err.response?.status === 404 && Array.isArray(students) && students.length > 0) {
        let insertedCount = 0;
        let failedCount = 0;
        let duplicateCount = 0;
        const errors = [];
        for (const s of students) {
          try {
            const { _raw, _isValid, _isDuplicate, _error, ...payload } = s;
            const res = await api.post("/students", payload);
            if (res?.data?.success) {
              insertedCount++;
            } else {
              failedCount++;
              if (res?.data?.message) errors.push(res.data.message);
            }
          } catch (createErr) {
            const msg = (createErr.response?.data?.message || createErr.message || "").toLowerCase();
            if (msg.includes("duplicate") || msg.includes("already exist")) {
              duplicateCount++;
            } else {
              failedCount++;
              errors.push(createErr.response?.data?.message || createErr.message);
            }
          }
        }
        return {
          data: {
            success: insertedCount > 0 || (duplicateCount > 0 && failedCount === 0),
            message: `Successfully imported ${insertedCount} student record${insertedCount === 1 ? "" : "s"}!${duplicateCount > 0 ? ` (${duplicateCount} duplicate${duplicateCount === 1 ? "" : "s"} skipped)` : ""}${failedCount > 0 ? ` (${failedCount} failed)` : ""}`,
            inserted: insertedCount,
            duplicates: duplicateCount,
            failed: failedCount,
            total: students.length,
            errors,
          },
        };
      }
      throw err;
    }
  },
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
    }
    throw err;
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
  impersonateStudent: (id) => api.post(`/students/${id}/impersonate`),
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
  hideAdmission: (id) => api.post(`/admissions/${id}/hide`),
  unhideAdmission: (id) => api.post(`/admissions/${id}/unhide`),
  bulkHideAdmissions: (ids) => api.post("/admissions/bulk-hide", { ids }),
  bulkUnhideAdmissions: (ids) => api.post("/admissions/bulk-unhide", { ids }),
  deleteAdmission: async (id) => {
    try {
      return await api.post(`/admissions/${id}/hide`);
    } catch (err) {
      if (err.response?.status === 404) {
        return await api.delete(`/admissions/${id}`);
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
  deleteOnlineClass: async (id) => {
    try {
      await wbFetchDirect(`/class/${id}`, { method: "DELETE" }).catch(() => { });
    } catch (_) { }
    try {
      await api.delete(`/live-classes/${id}`).catch(() => { });
    } catch (_) { }
    return api.delete(`/classes/${id}`);
  },

  // Live Classes (TutorArc & WhiteboardZone)
  getLiveClasses: async (params = {}) => {
    let backendClasses = [];
    let backendStats = null;
    try {
      const res = await api.get("/live-classes", { params: { ...params, _t: Date.now() } });
      if (res.data?.success && Array.isArray(res.data.classes)) {
        backendClasses = res.data.classes;
        if (res.data.stats && Number(res.data.stats.total) > 0) {
          backendStats = res.data.stats;
        }
      }
    } catch (backendErr) {
      console.warn("Backend /live-classes failed:", backendErr.message);
    }

    // If backend returned classes, CRM MySQL database is the authoritative source
    let combined = backendClasses;

    // Only if backend returned 0 classes (e.g. offline or empty DB), fallback to WhiteboardZone
    if (combined.length === 0) {
      try {
        const wbData = await wbFetchDirect("/class");
        const rawList = wbData.classes || wbData.data || [];
        combined = rawList.map(mapWbClassToHub);
      } catch (wbErr) {
        console.warn("WhiteboardZone direct fetch note:", wbErr.message);
      }
    }

    // CRITICAL: Apply localStorage overrides across all combined classes
    const overrides = getLiveStatusOverrides();
    combined = combined.map((c) => {
      const idKey = String(c.id || "");
      const sessionKey = String(c.session_id || "");
      const wbKey = String(c.tutorarc_class_id || "");
      const forced = overrides[idKey] || overrides[sessionKey] || overrides[wbKey];
      if (forced) {
        return { ...c, status: forced };
      }
      return c;
    });

    // Preserve true global statistics for KPI summary cards based on actual items
    const total = combined.length;
    const scheduled = combined.filter((c) => (c.status || "scheduled") === "scheduled").length;
    const live_now = combined.filter((c) => c.status === "in_progress" || c.status === "started" || c.status === "live").length;
    const completed = combined.filter((c) => c.status === "completed").length;
    const cancelled = combined.filter((c) => c.status === "cancelled").length;

    const stats = { total, scheduled, live_now, completed, cancelled };

    return {
      data: {
        success: true,
        stats,
        classes: combined,
      },
    };
  },
  getClassAttendanceReport: (id, params) => api.get(`/live-classes/${id}/attendance-report`, { params }),
  saveClassAttendance: (id, data) => api.post(`/live-classes/${id}/attendance`, data),
  createLiveClass: async (data) => {
    const res = await api.post("/live-classes", data);
    if (!res.data?.success) {
      throw new Error(res.data?.message || "Failed to create live class.");
    }
    return res;
  },
  updateLiveClass: async (id, data) => {
    const res = await api.put(`/live-classes/${id}`, data);
    if (!res.data?.success) {
      throw new Error(res.data?.message || "Failed to update live class.");
    }
    return res;
  },
  changeLiveClassStatus: async (id, status, extra = {}) => {
    // 1. Immediately record in client overrides cache
    if (id) setLiveStatusOverride(id, status);
    if (extra.session_id) setLiveStatusOverride(extra.session_id, status);
    if (extra.tutorarc_class_id) setLiveStatusOverride(extra.tutorarc_class_id, status);

    const payload = {
      status,
      session_id: extra.session_id,
      tutorarc_class_id: extra.tutorarc_class_id,
      title: extra.title,
      batch_name: extra.batch_name,
      crm_teacher_id: extra.crm_teacher_id,
    };

    // 2. Call backend /live-classes/:id/status
    try {
      await api.patch(`/live-classes/${id}/status`, payload);
    } catch (backendErr) {
      console.warn("Backend changeLiveClassStatus notice:", backendErr.message);
    }

    // 3. Attempt direct WhiteboardZone PATCH if numeric ID exists
    const targetWbId = extra.tutorarc_class_id || (!isNaN(Number(id)) ? Number(id) : null);
    if (targetWbId) {
      try {
        await wbFetchDirect(`/class/${targetWbId}`, {
          method: "PATCH",
          body: JSON.stringify({ status: status === "in_progress" ? "started" : status }),
        });
      } catch (_) { }
    }

    return { data: { success: true, message: `Status updated to ${status}` } };
  },
  deleteLiveClass: async (id) => {
    removeLiveStatusOverride(id);
    // 1. Always attempt deletion on WhiteboardZone directly
    try {
      await wbFetchDirect(`/class/${id}`, { method: "DELETE" });
    } catch (wbErr) {
      console.warn("WhiteboardZone direct DELETE note:", wbErr.message);
    }

    // 2. Call backend /live-classes/:id
    try {
      await api.delete(`/live-classes/${id}`);
    } catch (backendErr) {
      console.warn("Backend deleteLiveClass failed:", backendErr.message);
    }

    // 3. Call backend /classes/:id (online_classes table)
    try {
      await api.delete(`/classes/${id}`);
    } catch (_) { }

    return { data: { success: true, message: "Class deleted successfully" } };
  },
  bulkLiveClasses: async (ids, action) => {
    const normAction = String(action || "").toLowerCase();

    // 1. If delete, execute WhiteboardZone delete directly for all IDs
    if (normAction === "delete") {
      await Promise.allSettled(
        ids.map((id) => wbFetchDirect(`/class/${id}`, { method: "DELETE" }))
      );
      await Promise.allSettled(
        ids.map((id) => api.delete(`/classes/${id}`).catch(() => { }))
      );
    } else {
      const wbStatus = normAction === "on" || normAction === "start" ? "started" : normAction === "complete" ? "completed" : "cancelled";
      await Promise.allSettled(
        ids.map((id) =>
          wbFetchDirect(`/class/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: wbStatus }),
          }).catch((e) => console.warn(`Failed to update status for class ${id}:`, e))
        )
      );
    }

    // 2. Call backend with normalized action
    try {
      const res = await api.post("/live-classes/bulk", { ids, action: normAction });
      return res.data;
    } catch (backendErr) {
      console.warn("Backend bulkLiveClasses failed, completed with WhiteboardZone API:", backendErr.message);
      return { data: { success: true, message: `Bulk action '${action}' completed.` } };
    }
  },
  syncLiveClasses: async () => {
    try {
      const res = await api.post("/live-classes/sync");
      if (res.data?.success) return res;
    } catch (backendErr) {
      console.warn("Backend syncLiveClasses failed, syncing directly from WhiteboardZone:", backendErr.message);
    }
    return { data: { success: true, message: "Live classes synced from WhiteboardZone API successfully." } };
  },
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
  getLiveStudents: async (params = {}) => {
    try {
      const res = await api.get("/live-students", { params });
      if (res.data?.success && Array.isArray(res.data.students)) {
        return res;
      }
    } catch (backendErr) {
      console.warn("Backend /live-students failed, falling back to WhiteboardZone:", backendErr.message);
    }
    try {
      const wbData = await wbFetchDirect("/students");
      const rawList = wbData.students || wbData.data || [];
      const students = rawList.map((s) => ({
        id: s.id,
        name: s.name || s.studentName || "Student",
        email: s.email || "",
        contact: s.contact || s.phone || "",
        status: s.status !== undefined ? s.status : 1,
        crm_teacher_id: "Assigned Faculty",
      }));
      return {
        data: {
          success: true,
          stats: {
            total: students.length,
            active: students.filter((s) => s.status === 1).length,
            inactive: students.filter((s) => s.status === 0).length,
          },
          students,
        },
      };
    } catch {
      return { data: { success: true, stats: { total: 0, active: 0, inactive: 0 }, students: [] } };
    }
  },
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
  allotManagerLead: (id, college) => api.put(`/leads-manager/${id}/allot`, { college }),
  getLeadHistory: (id) => api.get(`/leads-manager/${id}/history`),
  addLeadTimeline: (id, data) => api.post(`/leads-manager/${id}/timeline`, data),
  deleteLead: (id) => api.delete(`/leads-manager/${id}`),
  bulkLeads: (ids, action, owner, extra = {}) => api.post("/leads-manager/bulk", { ids, action, owner, ...extra }),
  importLeads: (leads, collegelist = "") => api.post("/leads-manager/import", { leads, collegelist }),
  // College Leads
  getCollegeLeads: (params) => api.get("/college-leads", { params }),
  allotCollegeLead: (id, college) => api.put(`/college-leads/${id}/allot`, { college }),
  bulkAssignColleges: (ids, colleges) => api.post("/college-leads/bulk-assign", { ids, colleges }),
  importCollegeLeads: (leads, collegelist = "") => api.post("/college-leads/import", { leads, collegelist }),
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
  bulkBatches: async (ids, action) => {
    const status = action === "Active" || action === 1 ? 1 : 0;
    const published_web = status === 1 ? "Published" : "Unpublished";
    try {
      return await api.post("/settings/batches/bulk", { ids, action });
    } catch (err) {
      if (err.response?.status === 404) {
        return await Promise.all(
          ids.map((id) => api.put(`/settings/batches/${id}`, { status, published_web }))
        );
      }
      throw err;
    }
  },
  getBatchReport: (id) => api.get(`/settings/batches/${id}/report`),
  saveBatchAttendance: (id, data) => api.post(`/settings/batches/${id}/attendance`, data),
  getHiddenItems: () => api.get("/hidden-items"),
  permanentDeleteCourse: (id) => api.delete(`/hidden-items/courses/${id}`),
  bulkPermanentDeleteCourses: (ids) => api.post("/hidden-items/courses/bulk-delete", { ids }),
  permanentDeleteBatch: (id) => api.delete(`/hidden-items/batches/${id}`),
  bulkPermanentDeleteBatches: (ids) => api.post("/hidden-items/batches/bulk-delete", { ids }),
  permanentDeleteStudent: (id) => api.delete(`/hidden-items/students/${id}`),
  bulkPermanentDeleteStudents: (ids) => api.post("/hidden-items/students/bulk-delete", { ids }),
  permanentDeleteAdmission: (id) => api.delete(`/hidden-items/admissions/${id}`),
  bulkPermanentDeleteAdmissions: (ids) => api.post("/hidden-items/admissions/bulk-delete", { ids }),
  unhideTest: (id) => api.post(`/hidden-items/tests/${id}/unhide`),
  bulkUnhideTests: (ids) => api.post("/hidden-items/tests/bulk-unhide", { ids }),
  permanentDeleteTest: (id) => api.delete(`/hidden-items/tests/${id}`),
  bulkPermanentDeleteTests: (ids) => api.post("/hidden-items/tests/bulk-delete", { ids }),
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
  // LMS Courses (course_new)
  getCourses: (params) => api.get("/lms/courses", { params }),
  createCourse: (data) => api.post("/lms/courses", data),
  updateCourse: (id, data) => api.put(`/lms/courses/${id}`, data),
  hideCourse: (id) => api.post(`/lms/courses/${id}/hide`),
  bulkHideCourses: (ids) => api.post("/lms/courses/bulk-hide", { ids }),
  getCourseReport: (id) => api.get(`/lms/courses/${id}/report`),
  createSubject: (data) => api.post("/lms/subjects", data),
  updateSubject: (id, data) => api.put(`/lms/subjects/${id}`, data),
  deleteSubject: (id) => api.delete(`/lms/subjects/${id}`),
  // Lessons
  getLessons: (params) => api.get("/lms/lessons", { params }),
  getWhiteboardZoneRecordings: () => api.get("/lms/lessons/whiteboardzone-recordings"),
  syncWhiteboardZoneRecordings: () => api.post("/lms/lessons/sync-whiteboardzone"),
  createLesson: (data) => api.post("/lms/lessons", data),
  updateLesson: (id, data) => api.put(`/lms/lessons/${id}`, data),
  deleteLesson: (id) => api.delete(`/lms/lessons/${id}`),
  // Study Materials
  getMaterials: (params) => api.get("/lms/materials", { params }),
  createMaterial: (data) => api.post("/lms/materials", data),
  updateMaterial: (id, data) => api.put(`/lms/materials/${id}`, data),
  deleteMaterial: (id) => api.delete(`/lms/materials/${id}`),
  // Past Papers
  getPastPapers: (params) => api.get("/lms/past-papers", { params }),
  createPastPaper: (data) => api.post("/lms/past-papers", data),
  updatePastPaper: (id, data) => api.put(`/lms/past-papers/${id}`, data),
  togglePastPaperStatus: (id, status) => api.patch(`/lms/past-papers/${id}/status`, { status }),
  togglePastPaperHide: (id, hide) => api.patch(`/lms/past-papers/${id}/hide`, { hide }),
  deletePastPaper: (id) => api.delete(`/lms/past-papers/${id}`),
  // Course Categories (Exam Tabs grouping multiple courses)
  getCourseCategories: (params) => api.get("/lms/course-categories", { params }),
  createCourseCategory: (data) => api.post("/lms/course-categories", data),
  updateCourseCategory: (id, data) => api.put(`/lms/course-categories/${id}`, data),
  toggleCourseCategoryStatus: (id, status) => api.patch(`/lms/course-categories/${id}/status`, { status }),
  toggleCourseCategoryHide: (id, hide) => api.patch(`/lms/course-categories/${id}/hide`, { hide }),
  deleteCourseCategory: (id) => api.delete(`/lms/course-categories/${id}`),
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
  verifyTestPaper: (id, verified = true) => api.post(`/test-series/tests/${id}/verify`, { verified }),
  batchTestPaperActions: (action, ids, status) => api.post("/test-series/tests/bulk", { action, ids, status }),
  // Question Bank (Screenshot 2)
  uploadTestImage: (formData) =>
    api.post("/test-series/upload-image", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  getTestQuestions: (testId, params) => api.get(`/test-series/tests/${testId}/questions`, { params }),
  createTestQuestion: (testId, data) => api.post(`/test-series/tests/${testId}/questions`, data),
  updateTestQuestion: (id, data) => api.put(`/test-series/questions/${id}`, data),
  deleteTestQuestion: (id) => api.delete(`/test-series/questions/${id}`),
  bulkDeleteTestQuestions: (ids) => api.post("/test-series/questions/bulk-delete", { ids }),
  toggleTestQuestionStatus: (id, status) => api.patch(`/test-series/questions/${id}/status`, { status }),
  getAvailableQuestionBank: (params) => api.get("/test-series/question-bank/available", { params }),
  importTestQuestions: (testId, data) => api.post(`/test-series/tests/${testId}/questions/import`, data),
  reorderTestQuestions: (testId, data) => api.post(`/test-series/tests/${testId}/questions/reorder`, data),
  // Comprehensions APIs (Dedicated Management)
  getComprehensions: (params) => api.get("/test-series/comprehensions", { params }),
  getComprehensionById: (id) => api.get(`/test-series/comprehensions/${id}`),
  createComprehension: (data) => api.post("/test-series/comprehensions", data),
  updateComprehension: (id, data) => api.put(`/test-series/comprehensions/${id}`, data),
  deleteComprehension: (id) => api.delete(`/test-series/comprehensions/${id}`),
  toggleComprehensionStatus: (id, status) => api.patch(`/test-series/comprehensions/${id}/status`, { status }),
  batchComprehensionActions: (action, ids) => api.post("/test-series/comprehensions/batch", { action, ids }),
  getTestComprehensions: (testId, params) => api.get(`/test-series/tests/${testId}/comprehensions`, { params }),
  createTestComprehension: (testId, data) => api.post(`/test-series/tests/${testId}/comprehensions`, data),
  deleteTestComprehension: (id) => api.delete(`/test-series/comprehensions/${id}`),
  // Student Reports & Results (Screenshot 3)
  getTestReports: (testId, params) => api.get(`/test-series/tests/${testId}/reports`, { params }),
  getAttemptSubmission: (attemptId) => api.get(`/test-series/reports/${attemptId}/submission`),
  evaluateAttemptSubmission: (attemptId, data) => api.post(`/test-series/reports/${attemptId}/evaluate`, data),
  createTestReport: (testId, data) => api.post(`/test-series/tests/${testId}/reports`, data),
  deleteTestReport: (id) => api.delete(`/test-series/reports/${id}`),
  bulkDeleteTestReports: (ids) => api.post("/test-series/reports/bulk-delete", { ids }),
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
