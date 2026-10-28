import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import {
  Video,
  PlusCircle,
  Search,
  Pencil,
  X,
  ExternalLink,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  Users,
  BookOpen,
  AlertCircle,
  Trash2,
  RefreshCw,
  Radio,
  PlayCircle,
  FileText,
  Sparkles,
  Mic,
  Monitor,
  HelpCircle,
  BarChart2,
  MessageSquare,
  Shield,
  Calendar,
  ChevronRight,
  Filter,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./LiveClassesHub.css";

const LiveClassesHub = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Tab State: 0 = Live Classes, 1 = Live Students, 2 = Lecture Schedules
  const initialTab = useMemo(() => {
    if (location.pathname.includes("students-live")) return 1;
    if (location.pathname.includes("addclasses") || location.pathname.includes("lectures")) return 2;
    const t = searchParams.get("tab");
    if (t === "students") return 1;
    if (t === "lectures") return 2;
    return 0;
  }, [location.pathname, searchParams]);

  const [activeTab, setActiveTab] = useState(initialTab);

  // Common Data: Staff Instructors
  const [instructors, setInstructors] = useState([]);
  const [batches, setBatches] = useState([]);
  const [courses, setCourses] = useState([]);

  // =========================================================================
  // TAB 1: LIVE INTERACTIVE CLASSES (tutorarc_live_class)
  // =========================================================================
  const [liveClasses, setLiveClasses] = useState([]);
  const [liveLoading, setLiveLoading] = useState(true);
  const [liveStats, setLiveStats] = useState({ total: 0, scheduled: 0, live_now: 0, completed: 0, cancelled: 0 });
  const [liveSearch, setLiveSearch] = useState("");
  const debouncedLiveSearch = useDebounce(liveSearch, 300);
  const [liveStatusFilter, setLiveStatusFilter] = useState("");
  const [liveTimeFilter, setLiveTimeFilter] = useState("");
  const [liveTeacherFilter, setLiveTeacherFilter] = useState("");
  const [liveAccessFilter, setLiveAccessFilter] = useState("");
  const [selectedLiveIds, setSelectedLiveIds] = useState([]);

  // Live Class Drawer Modal State
  const [liveModalOpen, setLiveModalOpen] = useState(
    location.pathname.includes("add-live-class") || location.pathname.includes("add-new-class")
  );
  const [editingLiveClass, setEditingLiveClass] = useState(null);
  const [liveSaving, setLiveSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState("");

  const defaultLiveForm = {
    title: "",
    crm_class_id: "",
    crm_teacher_id: "",
    start_time: new Date(Date.now() + 30 * 60000).toISOString().slice(0, 16),
    duration_minutes: 60,
    is_restricted: 0,
    status: "scheduled",
    max_students: 30,
    allow_audio: 1,
    allow_video: 1,
    allow_recording: 1,
    allow_polls: 1,
    allow_quiz: 1,
    allow_chats: 1,
    allow_screen_sharing: 1,
    recording_url: "",
  };
  const [liveFormData, setLiveFormData] = useState(defaultLiveForm);

  // =========================================================================
  // TAB 2: LIVE STUDENTS (tutorarc_students)
  // =========================================================================
  const [liveStudents, setLiveStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentStats, setStudentStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [studentSearch, setStudentSearch] = useState("");
  const debouncedStudentSearch = useDebounce(studentSearch, 300);
  const [studentStatusFilter, setStudentStatusFilter] = useState("");
  const [studentTeacherFilter, setStudentTeacherFilter] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  // Live Student Drawer Modal State
  const [studentModalOpen, setStudentModalOpen] = useState(location.pathname.includes("add-student-live"));
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentSaving, setStudentSaving] = useState(false);

  const defaultStudentForm = {
    name: "",
    email: "",
    contact: "",
    password: "Student@123",
    crm_teacher_id: "",
    crm_student_id: "",
    status: 1,
  };
  const [studentFormData, setStudentFormData] = useState(defaultStudentForm);

  // =========================================================================
  // TAB 3: LECTURE SCHEDULES & AI SCRIPT (classesschedule)
  // =========================================================================
  const [lectures, setLectures] = useState([]);
  const [lecturesLoading, setLecturesLoading] = useState(false);
  const [lectureSearch, setLectureSearch] = useState("");
  const debouncedLectureSearch = useDebounce(lectureSearch, 300);
  const [lectureSubjectFilter, setLectureSubjectFilter] = useState("");
  const [lectureBatchFilter, setLectureBatchFilter] = useState("");

  // Lecture Drawer Modal State
  const [lectureModalOpen, setLectureModalOpen] = useState(false);
  const [editingLecture, setEditingLecture] = useState(null);
  const [lectureSaving, setLectureSaving] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);

  const defaultLectureForm = {
    headline: "",
    subject: "",
    batch: [],
    date: new Date().toISOString().slice(0, 10),
    time: "10:00 AM - 12:00 PM",
    pdffileurl: "",
    audiofileurl: "",
    videourl: "",
    noofq: 0,
    ai_script: "",
    script_status: "none",
    status: 1,
  };
  const [lectureFormData, setLectureFormData] = useState(defaultLectureForm);

  // Syncing state
  const [syncingApi, setSyncingApi] = useState(false);

  // Load Common Instructors & Batches
  useEffect(() => {
    const loadCommonData = async () => {
      try {
        const [instRes, batchRes, courseRes] = await Promise.all([
          crmAPI.getStaffInstructors(),
          crmAPI.getOperationalSettings(),
          crmAPI.getOperationalSettings(),
        ]);
        if (instRes.data?.success) {
          setInstructors(instRes.data.instructors || []);
        }
        if (batchRes.data?.batches) {
          setBatches(batchRes.data.batches);
        }
        if (courseRes.data?.courses) {
          setCourses(courseRes.data.courses);
        }
        fetchLiveStudents();
        fetchLectures();
      } catch (err) {
        console.warn("Could not load common instructors/batches:", err);
      }
    };
    loadCommonData();
  }, []);

  // Fetch Live Classes
  const fetchLiveClasses = async () => {
    setLiveLoading(true);
    try {
      const params = {};
      if (debouncedLiveSearch) params.search = debouncedLiveSearch;
      if (liveStatusFilter) params.status = liveStatusFilter;
      if (liveTimeFilter) params.filter_time = liveTimeFilter;
      if (liveTeacherFilter) params.teacher = liveTeacherFilter;
      if (liveAccessFilter !== "") params.is_restricted = liveAccessFilter;

      const res = await crmAPI.getLiveClasses(params);
      if (res.data?.success) {
        setLiveClasses(res.data.classes || []);
        if (res.data.stats) setLiveStats(res.data.stats);
      }
    } catch (err) {
      console.error("Error fetching live classes:", err);
    } finally {
      setLiveLoading(false);
    }
  };

  // Fetch Live Students
  const fetchLiveStudents = async () => {
    setStudentsLoading(true);
    try {
      const params = {};
      if (debouncedStudentSearch) params.search = debouncedStudentSearch;
      if (studentStatusFilter !== "") params.status = studentStatusFilter;
      if (studentTeacherFilter) params.teacher = studentTeacherFilter;

      const res = await crmAPI.getLiveStudents(params);
      if (res.data?.success) {
        setLiveStudents(res.data.students || []);
        if (res.data.stats) setStudentStats(res.data.stats);
      }
    } catch (err) {
      console.error("Error fetching live students:", err);
    } finally {
      setStudentsLoading(false);
    }
  };

  // Fetch Lecture Schedules
  const fetchLectures = async () => {
    setLecturesLoading(true);
    try {
      const params = {};
      if (debouncedLectureSearch) params.search = debouncedLectureSearch;
      if (lectureSubjectFilter) params.subject = lectureSubjectFilter;
      if (lectureBatchFilter) params.batch = lectureBatchFilter;

      const res = await crmAPI.getLectures(params);
      if (res.data?.success) {
        setLectures(res.data.lectures || []);
      }
    } catch (err) {
      console.error("Error fetching lectures:", err);
    } finally {
      setLecturesLoading(false);
    }
  };

  // Reactive data loaders on filter or tab change
  useEffect(() => {
    if (activeTab === 0) {
      fetchLiveClasses();
    } else if (activeTab === 1) {
      fetchLiveStudents();
    } else if (activeTab === 2) {
      fetchLectures();
    }
  }, [
    activeTab,
    debouncedLiveSearch,
    liveStatusFilter,
    liveTimeFilter,
    liveTeacherFilter,
    liveAccessFilter,
    debouncedStudentSearch,
    studentStatusFilter,
    studentTeacherFilter,
    debouncedLectureSearch,
    lectureSubjectFilter,
    lectureBatchFilter,
  ]);

  // Sync from TutorArc API
  const handleSyncFromTutorArc = async () => {
    setSyncingApi(true);
    try {
      if (activeTab === 0) {
        const res = await crmAPI.syncLiveClasses();
        if (res.data?.success) {
          showSuccess(res.data.message || "Live classes synced from TutorArc API successfully.");
          fetchLiveClasses();
        } else {
          showError(res.data?.message || "Failed to sync classes from TutorArc.");
        }
      } else if (activeTab === 1) {
        const res = await crmAPI.syncLiveStudents();
        if (res.data?.success) {
          showSuccess(res.data.message || "Live students synced from TutorArc API successfully.");
          fetchLiveStudents();
        } else {
          showError(res.data?.message || "Failed to sync students from TutorArc.");
        }
      }
    } catch (err) {
      console.error("Sync error:", err);
      showError("Error connecting to TutorArc API. Please check network connection.");
    } finally {
      setSyncingApi(false);
    }
  };

  // Copy helper
  const handleCopy = (text, label) => {
    if (!text) {
      showWarning("No link available to copy.");
      return;
    }
    navigator.clipboard.writeText(text);
    setCopiedLink(label);
    showSuccess(`${label} copied to clipboard!`);
    setTimeout(() => setCopiedLink(""), 2000);
  };

  // Quick Status change for a live class
  const handleStatusChange = async (row, newStatus) => {
    try {
      const res = await crmAPI.changeLiveClassStatus(row.id || row.session_id, newStatus);
      if (res.data?.success) {
        showSuccess(`Class status changed to ${newStatus}`);
        fetchLiveClasses();
      }
    } catch (err) {
      showError("Failed to update status.");
    }
  };

  // Single Delete Live Class
  const handleDeleteLiveClass = async (row) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete the live class "${row.title}"?`,
      { title: "Delete Live Class", confirmButtonText: "Yes, Delete", isDanger: true }
    );
    if (!confirmed) return;
    try {
      await crmAPI.deleteLiveClass(row.id || row.session_id);
      showSuccess("Live class deleted successfully.");
      fetchLiveClasses();
    } catch (err) {
      showError("Failed to delete live class.");
    }
  };

  // Bulk Actions for Live Classes
  const handleBulkLiveAction = async (action) => {
    if (selectedLiveIds.length === 0) {
      showWarning("Please select at least one class.");
      return;
    }
    const label = action === "Delete" ? "delete" : action === "ON" ? "set to Live Now" : "cancel";
    const confirmed = await showConfirm(
      `Are you sure you want to ${label} ${selectedLiveIds.length} selected classes?`,
      { title: "Confirm Bulk Action", confirmButtonText: "Yes, Proceed", isDanger: action === "Delete" }
    );
    if (!confirmed) return;

    try {
      await crmAPI.bulkLiveClasses(selectedLiveIds, action);
      showSuccess(`Selected classes updated successfully.`);
      setSelectedLiveIds([]);
      fetchLiveClasses();
    } catch (err) {
      showError("Bulk action failed.");
    }
  };

  // Save Live Class
  const handleSaveLiveClass = async (e) => {
    e.preventDefault();
    setLiveSaving(true);
    try {
      if (editingLiveClass) {
        await crmAPI.updateLiveClass(editingLiveClass.id || editingLiveClass.session_id, liveFormData);
        showSuccess("Live class updated successfully.");
      } else {
        await crmAPI.createLiveClass(liveFormData);
        showSuccess("Live class created and whiteboard room initialized!");
      }
      setLiveModalOpen(false);
      setEditingLiveClass(null);
      setLiveFormData(defaultLiveForm);
      fetchLiveClasses();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to save live class.");
    } finally {
      setLiveSaving(false);
    }
  };

  // Open Edit Live Class
  const handleEditLiveClass = (row) => {
    setEditingLiveClass(row);
    setLiveFormData({
      title: row.title || "",
      crm_class_id: row.crm_class_id || "",
      crm_teacher_id: row.crm_teacher_id || "",
      start_time: row.start_time ? new Date(row.start_time).toISOString().slice(0, 16) : "",
      duration_minutes: row.duration_minutes || 60,
      is_restricted: row.is_restricted ? 1 : 0,
      status: row.status || "scheduled",
      max_students: row.max_students || 30,
      allow_audio: row.allow_audio !== undefined ? Number(row.allow_audio) : 1,
      allow_video: row.allow_video !== undefined ? Number(row.allow_video) : 1,
      allow_recording: row.allow_recording !== undefined ? Number(row.allow_recording) : 1,
      allow_polls: row.allow_polls !== undefined ? Number(row.allow_polls) : 1,
      allow_quiz: row.allow_quiz !== undefined ? Number(row.allow_quiz) : 1,
      allow_chats: row.allow_chats !== undefined ? Number(row.allow_chats) : 1,
      allow_screen_sharing: row.allow_screen_sharing !== undefined ? Number(row.allow_screen_sharing) : 1,
      recording_url: row.recording_url || "",
    });
    setLiveModalOpen(true);
  };

  // Save Live Student
  const handleSaveLiveStudent = async (e) => {
    e.preventDefault();
    setStudentSaving(true);
    try {
      if (editingStudent) {
        await crmAPI.updateLiveStudent(editingStudent.id, studentFormData);
        showSuccess("Live student updated successfully.");
      } else {
        await crmAPI.createLiveStudent(studentFormData);
        showSuccess("Student enrolled in live classroom successfully!");
      }
      setStudentModalOpen(false);
      setEditingStudent(null);
      setStudentFormData(defaultStudentForm);
      fetchLiveStudents();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to enroll student.");
    } finally {
      setStudentSaving(false);
    }
  };

  // Delete Live Student
  const handleDeleteLiveStudent = async (std) => {
    const confirmed = await showConfirm(
      `Are you sure you want to remove "${std.name}" from live classes?`,
      { title: "Delete Live Student", confirmButtonText: "Yes, Delete", isDanger: true }
    );
    if (!confirmed) return;
    try {
      await crmAPI.deleteLiveStudent(std.id);
      showSuccess("Live student removed.");
      fetchLiveStudents();
    } catch (err) {
      showError("Failed to delete student.");
    }
  };

  // Toggle Live Student Status
  const handleToggleStudentStatus = async (std) => {
    const toStatus = std.status === 1 ? 0 : 1;
    try {
      await crmAPI.changeLiveStudentStatus(std.id, toStatus);
      showSuccess(`Student set to ${toStatus === 1 ? "Active" : "Inactive"}`);
      fetchLiveStudents();
    } catch (err) {
      showError("Failed to change student status.");
    }
  };

  // Bulk Student Action
  const handleBulkStudentAction = async (action) => {
    if (selectedStudentIds.length === 0) {
      showWarning("Please select at least one student.");
      return;
    }
    const label = action === "Delete" ? "delete" : action === "ON" ? "activate" : "deactivate";
    const confirmed = await showConfirm(
      `Are you sure you want to ${label} ${selectedStudentIds.length} students?`,
      { title: "Bulk Action", confirmButtonText: "Yes, Proceed", isDanger: action === "Delete" }
    );
    if (!confirmed) return;
    try {
      await crmAPI.bulkLiveStudents(selectedStudentIds, action);
      showSuccess("Students updated.");
      setSelectedStudentIds([]);
      fetchLiveStudents();
    } catch (err) {
      showError("Bulk action failed.");
    }
  };

  // Generate AI Script
  const handleGenerateAiScript = async () => {
    if (!lectureFormData.headline.trim()) {
      showWarning("Please enter a lecture topic/headline first.");
      return;
    }
    setAiGenerating(true);
    try {
      const res = await crmAPI.generateLectureScript({
        headline: lectureFormData.headline,
        subject: lectureFormData.subject,
        batch: lectureFormData.batch,
      });
      if (res.data?.success && res.data.script) {
        setLectureFormData((prev) => ({
          ...prev,
          ai_script: res.data.script,
          script_status: "ready",
        }));
        showSuccess("AI Whiteboard Lecture Script generated successfully!");
      }
    } catch (err) {
      showError("Failed to generate AI script.");
    } finally {
      setAiGenerating(false);
    }
  };

  // Save Lecture Schedule
  const handleSaveLecture = async (e) => {
    e.preventDefault();
    setLectureSaving(true);
    try {
      if (editingLecture) {
        await crmAPI.updateLecture(editingLecture.id || editingLecture.sessionid, lectureFormData);
        showSuccess("Lecture schedule updated.");
      } else {
        await crmAPI.createLecture(lectureFormData);
        showSuccess("Lecture scheduled successfully.");
      }
      setLectureModalOpen(false);
      setEditingLecture(null);
      setLectureFormData(defaultLectureForm);
      fetchLectures();
    } catch (err) {
      showError("Failed to save lecture schedule.");
    } finally {
      setLectureSaving(false);
    }
  };

  // Delete Lecture
  const handleDeleteLecture = async (lec) => {
    const confirmed = await showConfirm(`Are you sure to delete lecture "${lec.headline}"?`, {
      title: "Delete Lecture",
      confirmButtonText: "Yes, Delete",
      isDanger: true,
    });
    if (!confirmed) return;
    try {
      await crmAPI.deleteLecture(lec.id || lec.sessionid);
      showSuccess("Lecture deleted.");
      fetchLectures();
    } catch (err) {
      showError("Failed to delete lecture.");
    }
  };

  return (
    <AdminLayout>
      <div className="live-hub-container">
        {/* Top Breadcrumb */}
        <div className="live-hub-topbar">
          <div className="live-hub-breadcrumb">
            <b>Pahal Design</b>
            <ChevronRight size={13} />
            <span>Digital Classroom</span>
            <ChevronRight size={13} />
            <span className="active-link">
              {activeTab === 0
                ? "Live Interactive Classes"
                : activeTab === 1
                ? "Live Enrolled Students"
                : "Lecture Schedules & AI Plans"}
            </span>
          </div>
        </div>

        {/* Main Card */}
        <div className="live-hub-card">
          {/* Header */}
          <div className="live-hub-header">
            <div className="live-hub-header-left">
              <div className="live-hub-header-icon">
                <Video size={24} />
              </div>
              <div>
                <h1 className="live-hub-title">
                  Digital Classroom & Live Interactive Board
                  <span className="live-hub-live-badge">
                    <span className="live-hub-live-dot" /> Live Active
                  </span>
                </h1>
                <p className="live-hub-subtitle">
                  Broadcast live interactive whiteboards, manage student capacity, record sessions, and generate structured curriculum lesson plans.
                </p>
              </div>
            </div>

            <div className="live-hub-actions">
              {activeTab === 0 && (
                <>
                  <button
                    type="button"
                    className="live-btn live-btn-primary"
                    onClick={() => {
                      setEditingLiveClass(null);
                      setLiveFormData(defaultLiveForm);
                      setLiveModalOpen(true);
                    }}
                  >
                    <PlusCircle size={15} /> Add Live Class
                  </button>
                  <button
                    type="button"
                    className="live-btn live-btn-emerald"
                    onClick={handleSyncFromTutorArc}
                    disabled={syncingApi}
                    title="Sync classes directly from TutorArc API"
                  >
                    <RefreshCw size={15} className={syncingApi ? "animate-spin" : ""} />
                    {syncingApi ? "Syncing..." : "Sync from TutorArc"}
                  </button>
                </>
              )}

              {activeTab === 1 && (
                <>
                  <button
                    type="button"
                    className="live-btn live-btn-primary"
                    onClick={() => {
                      setEditingStudent(null);
                      setStudentFormData(defaultStudentForm);
                      setStudentModalOpen(true);
                    }}
                  >
                    <PlusCircle size={15} /> Add Live Student
                  </button>
                  <button
                    type="button"
                    className="live-btn live-btn-emerald"
                    onClick={handleSyncFromTutorArc}
                    disabled={syncingApi}
                    title="Sync students from TutorArc API"
                  >
                    <RefreshCw size={15} className={syncingApi ? "animate-spin" : ""} />
                    {syncingApi ? "Syncing..." : "Sync Students"}
                  </button>
                </>
              )}

              {activeTab === 2 && (
                <button
                  type="button"
                  className="live-btn live-btn-indigo"
                  onClick={() => {
                    setEditingLecture(null);
                    setLectureFormData(defaultLectureForm);
                    setLectureModalOpen(true);
                  }}
                >
                  <PlusCircle size={15} /> Schedule Lecture & AI Plan
                </button>
              )}

              <button
                type="button"
                className="live-btn live-btn-secondary"
                onClick={() => {
                  if (activeTab === 0) fetchLiveClasses();
                  if (activeTab === 1) fetchLiveStudents();
                  if (activeTab === 2) fetchLectures();
                }}
                title="Refresh Table"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>

          {/* Segmented Top Navigation Tabs */}
          <div className="live-hub-tabs-row">
            <button
              type="button"
              className={`live-hub-tab-btn ${activeTab === 0 ? "active" : ""}`}
              onClick={() => setActiveTab(0)}
            >
              <Radio size={16} />
              <span>Live Board Classes</span>
              <span className="live-hub-tab-pill">{liveStats.total}</span>
            </button>

            <button
              type="button"
              className={`live-hub-tab-btn ${activeTab === 1 ? "active" : ""}`}
              onClick={() => setActiveTab(1)}
            >
              <Users size={16} />
              <span>Live Students Roster</span>
              <span className="live-hub-tab-pill">{studentStats.total}</span>
            </button>

            <button
              type="button"
              className={`live-hub-tab-btn ${activeTab === 2 ? "active" : ""}`}
              onClick={() => setActiveTab(2)}
            >
              <BookOpen size={16} />
              <span>Curriculum Lectures & AI Scripts</span>
              <span className="live-hub-tab-pill">{lectures.length}</span>
            </button>
          </div>

          {/* ================================================================= */}
          {/* TAB 0 CONTENT: LIVE BOARD CLASSES */}
          {/* ================================================================= */}
          {activeTab === 0 && (
            <>
              {/* Metric Cards Row */}
              <div className="live-kpi-grid">
                <div
                  className={`live-kpi-card kpi-blue ${liveStatusFilter === "" ? "active-kpi" : ""}`}
                  onClick={() => setLiveStatusFilter("")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Total Classes</span>
                    <span className="live-kpi-val">{liveStats.total}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <Video size={18} />
                  </div>
                </div>

                <div
                  className={`live-kpi-card kpi-emerald ${liveStatusFilter === "in_progress" ? "active-kpi" : ""}`}
                  onClick={() => setLiveStatusFilter(liveStatusFilter === "in_progress" ? "" : "in_progress")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Live Now (Active)</span>
                    <span className="live-kpi-val">{liveStats.live_now}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <Radio size={18} />
                  </div>
                </div>

                <div
                  className={`live-kpi-card kpi-amber ${liveStatusFilter === "scheduled" ? "active-kpi" : ""}`}
                  onClick={() => setLiveStatusFilter(liveStatusFilter === "scheduled" ? "" : "scheduled")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Scheduled</span>
                    <span className="live-kpi-val">{liveStats.scheduled}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <Clock size={18} />
                  </div>
                </div>

                <div
                  className={`live-kpi-card kpi-slate ${liveStatusFilter === "completed" ? "active-kpi" : ""}`}
                  onClick={() => setLiveStatusFilter(liveStatusFilter === "completed" ? "" : "completed")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Completed</span>
                    <span className="live-kpi-val">{liveStats.completed}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <CheckCircle2 size={18} />
                  </div>
                </div>

                <div
                  className={`live-kpi-card kpi-rose ${liveStatusFilter === "cancelled" ? "active-kpi" : ""}`}
                  onClick={() => setLiveStatusFilter(liveStatusFilter === "cancelled" ? "" : "cancelled")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Cancelled</span>
                    <span className="live-kpi-val">{liveStats.cancelled}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <AlertCircle size={18} />
                  </div>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="live-filter-bar">
                <div className="live-search-wrap">
                  <Search size={15} className="live-search-icon" />
                  <input
                    type="text"
                    className="live-search-input"
                    placeholder="Search by class title, faculty, session ID..."
                    value={liveSearch}
                    onChange={(e) => setLiveSearch(e.target.value)}
                  />
                </div>

                {/* Staff Instructor Filter */}
                <select
                  className="live-filter-select"
                  value={liveTeacherFilter}
                  onChange={(e) => setLiveTeacherFilter(e.target.value)}
                >
                  <option value="">All Staff Instructors</option>
                  {instructors.map((ins) => (
                    <option key={ins.id} value={ins.name}>
                      {ins.name}
                    </option>
                  ))}
                </select>

                {/* Time Filter */}
                <select
                  className="live-filter-select"
                  value={liveTimeFilter}
                  onChange={(e) => setLiveTimeFilter(e.target.value)}
                >
                  <option value="">All Dates</option>
                  <option value="today">Today's Classes</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="past">Past Classes</option>
                </select>

                {/* Status Filter */}
                <select
                  className="live-filter-select"
                  value={liveStatusFilter}
                  onChange={(e) => setLiveStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="in_progress">Live Now (In Progress)</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                {/* Access Level Filter */}
                <select
                  className="live-filter-select"
                  value={liveAccessFilter}
                  onChange={(e) => setLiveAccessFilter(e.target.value)}
                >
                  <option value="">All Access Levels</option>
                  <option value="0">Public (All Students)</option>
                  <option value="1">Restricted Access</option>
                </select>

                {(liveSearch || liveStatusFilter || liveTimeFilter || liveTeacherFilter || liveAccessFilter !== "") && (
                  <button
                    type="button"
                    className="live-filter-reset"
                    onClick={() => {
                      setLiveSearch("");
                      setLiveStatusFilter("");
                      setLiveTimeFilter("");
                      setLiveTeacherFilter("");
                      setLiveAccessFilter("");
                    }}
                  >
                    <X size={13} /> Reset
                  </button>
                )}
              </div>

              {/* Bulk Actions Bar */}
              {selectedLiveIds.length > 0 && (
                <div className="live-bulk-bar">
                  <div className="live-bulk-info">
                    <CheckCircle2 size={16} /> {selectedLiveIds.length} classes selected
                  </div>
                  <div className="live-bulk-actions">
                    <button
                      type="button"
                      className="live-bulk-btn live-bulk-btn-on"
                      onClick={() => handleBulkLiveAction("ON")}
                    >
                      <Radio size={13} /> Set Live Now
                    </button>
                    <button
                      type="button"
                      className="live-bulk-btn live-bulk-btn-off"
                      onClick={() => handleBulkLiveAction("OFF")}
                    >
                      <X size={13} /> Cancel
                    </button>
                    <button
                      type="button"
                      className="live-bulk-btn live-bulk-btn-del"
                      onClick={() => handleBulkLiveAction("Delete")}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              )}

              {/* Table */}
              <div className="live-table-wrap">
                <table className="live-table">
                  <thead>
                    <tr>
                      <th style={{ width: "38px", textAlign: "center" }}>
                        <input
                          type="checkbox"
                          checked={liveClasses.length > 0 && selectedLiveIds.length === liveClasses.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedLiveIds(liveClasses.map((c) => c.id));
                            } else {
                              setSelectedLiveIds([]);
                            }
                          }}
                        />
                      </th>
                      <th style={{ width: "120px" }}>Status</th>
                      <th>Class Details & Capabilities</th>
                      <th style={{ width: "160px" }}>Staff Instructor</th>
                      <th style={{ width: "150px" }}>Scheduled Time</th>
                      <th style={{ width: "110px" }}>Duration & Cap</th>
                      <th style={{ width: "120px" }}>Teacher Board</th>
                      <th style={{ width: "120px" }}>Student Board</th>
                      <th style={{ width: "90px", textAlign: "center" }}>Record</th>
                      <th style={{ width: "90px", textAlign: "center" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveLoading ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                          Loading live classes...
                        </td>
                      </tr>
                    ) : liveClasses.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: "45px", color: "#94a3b8" }}>
                          No live classes found matching the criteria.
                        </td>
                      </tr>
                    ) : (
                      liveClasses.map((row) => {
                        const isLive = row.status === "in_progress";
                        const isScheduled = row.status === "scheduled";
                        const isCompleted = row.status === "completed";
                        const isCancelled = row.status === "cancelled";

                        const startTimeFormatted = row.start_time
                          ? new Date(row.start_time).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "-";

                        return (
                          <tr key={row.id}>
                            <td style={{ textAlign: "center" }}>
                              <input
                                type="checkbox"
                                checked={selectedLiveIds.includes(row.id)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedLiveIds((prev) => [...prev, row.id]);
                                  } else {
                                    setSelectedLiveIds((prev) => prev.filter((i) => i !== row.id));
                                  }
                                }}
                              />
                            </td>

                            {/* Status with quick selector */}
                            <td>
                              <div>
                                <select
                                  className={`status-pill ${
                                    isLive
                                      ? "status-live"
                                      : isScheduled
                                      ? "status-scheduled"
                                      : isCompleted
                                      ? "status-completed"
                                      : "status-cancelled"
                                  }`}
                                  value={row.status || "scheduled"}
                                  onChange={(e) => handleStatusChange(row, e.target.value)}
                                  style={{ cursor: "pointer", border: "none", outline: "none" }}
                                >
                                  <option value="scheduled">● Scheduled</option>
                                  <option value="in_progress">● Live Now</option>
                                  <option value="completed">● Completed</option>
                                  <option value="cancelled">● Cancelled</option>
                                </select>
                              </div>
                              {Boolean(row.is_restricted) && (
                                <span className="restricted-pill">Restricted</span>
                              )}
                            </td>

                            {/* Class Details & Permissions */}
                            <td>
                              <div style={{ fontWeight: 700, fontSize: "13.5px", color: "#0f172a" }}>
                                {row.title}
                              </div>
                              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                <span>Session: <b>{row.session_id}</b></span>
                                {row.crm_class_id && (
                                  <span> | Course: <b>{row.crm_class_id}</b></span>
                                )}
                              </div>
                              {/* Capabilities icon row */}
                              <div className="live-perms-row" title="TutorArc Plan Capabilities">
                                <span className={`perm-icon ${row.allow_audio ? "enabled" : "disabled"}`} title="Audio">
                                  <Mic size={12} />
                                </span>
                                <span className={`perm-icon ${row.allow_video ? "enabled" : "disabled"}`} title="Video">
                                  <Video size={12} />
                                </span>
                                <span className={`perm-icon ${row.allow_recording ? "enabled" : "disabled"}`} title="Recording">
                                  <PlayCircle size={12} />
                                </span>
                                <span className={`perm-icon ${row.allow_chats ? "enabled" : "disabled"}`} title="Chat">
                                  <MessageSquare size={12} />
                                </span>
                                <span className={`perm-icon ${row.allow_polls ? "enabled" : "disabled"}`} title="Polls">
                                  <BarChart2 size={12} />
                                </span>
                                <span className={`perm-icon ${row.allow_quiz ? "enabled" : "disabled"}`} title="Quiz">
                                  <HelpCircle size={12} />
                                </span>
                                <span className={`perm-icon ${row.allow_screen_sharing ? "enabled" : "disabled"}`} title="Screen Share">
                                  <Monitor size={12} />
                                </span>
                              </div>
                            </td>

                            {/* Staff Instructor */}
                            <td>
                              <span style={{ fontWeight: 600, color: "#1e293b" }}>{row.crm_teacher_id}</span>
                            </td>

                            {/* Scheduled Time */}
                            <td>
                              <div style={{ fontSize: "12px", color: "#334155" }}>
                                <Clock size={11} style={{ display: "inline", marginRight: "4px" }} />
                                {startTimeFormatted}
                              </div>
                            </td>

                            {/* Duration & Cap */}
                            <td>
                              <div style={{ fontWeight: 700 }}>{row.duration_minutes || 60} min</div>
                              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                <Users size={10} style={{ display: "inline", marginRight: "3px" }} />
                                Max: {row.max_students || 20}
                              </div>
                            </td>

                            {/* Teacher Live Board Link */}
                            <td>
                              {row.teacher_link ? (
                                <div style={{ display: "flex", alignItems: "center" }}>
                                  <a
                                    href={row.teacher_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn-board-host"
                                    title="Open Teacher Live Whiteboard"
                                  >
                                    <ExternalLink size={12} /> Host
                                  </a>
                                  <button
                                    type="button"
                                    className="btn-board-copy"
                                    onClick={() => handleCopy(row.teacher_link, "Teacher Link")}
                                    title="Copy Teacher Link"
                                  >
                                    <Copy size={12} />
                                  </button>
                                </div>
                              ) : (
                                "-"
                              )}
                            </td>

                            {/* Student Live Board Link */}
                            <td>
                              {row.student_link ? (
                                <div style={{ display: "flex", alignItems: "center" }}>
                                  <a
                                    href={row.student_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn-board-join"
                                    title="Open Student Live Whiteboard"
                                  >
                                    <Users size={12} /> Join
                                  </a>
                                  <button
                                    type="button"
                                    className="btn-board-copy"
                                    onClick={() => handleCopy(row.student_link, "Student Link")}
                                    title="Copy Student Link"
                                  >
                                    <Copy size={12} />
                                  </button>
                                </div>
                              ) : (
                                "-"
                              )}
                            </td>

                            {/* Recording URL */}
                            <td style={{ textAlign: "center" }}>
                              {row.recording_url ? (
                                <a
                                  href={row.recording_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn-board-rec"
                                  title="Watch Recording"
                                >
                                  <PlayCircle size={13} /> Watch
                                </a>
                              ) : (
                                <span style={{ color: "#cbd5e1" }}>-</span>
                              )}
                            </td>

                            {/* Action Buttons */}
                            <td style={{ textAlign: "center" }}>
                              <div className="live-action-btn-group" style={{ justifyContent: "center" }}>
                                <button
                                  type="button"
                                  className="live-action-icon-btn"
                                  onClick={() => handleEditLiveClass(row)}
                                  title="Edit Live Class"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="live-action-icon-btn btn-delete"
                                  onClick={() => handleDeleteLiveClass(row)}
                                  title="Delete Live Class"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* ================================================================= */}
          {/* TAB 1 CONTENT: LIVE STUDENTS ROSTER (tutorarc_students) */}
          {/* ================================================================= */}
          {activeTab === 1 && (
            <>
              {/* Metric Cards Row */}
              <div className="live-kpi-grid">
                <div
                  className={`live-kpi-card kpi-blue ${studentStatusFilter === "" ? "active-kpi" : ""}`}
                  onClick={() => setStudentStatusFilter("")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Total Live Students</span>
                    <span className="live-kpi-val">{studentStats.total}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <Users size={18} />
                  </div>
                </div>

                <div
                  className={`live-kpi-card kpi-emerald ${studentStatusFilter === "1" ? "active-kpi" : ""}`}
                  onClick={() => setStudentStatusFilter(studentStatusFilter === "1" ? "" : "1")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Active Students</span>
                    <span className="live-kpi-val">{studentStats.active}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <CheckCircle2 size={18} />
                  </div>
                </div>

                <div
                  className={`live-kpi-card kpi-rose ${studentStatusFilter === "0" ? "active-kpi" : ""}`}
                  onClick={() => setStudentStatusFilter(studentStatusFilter === "0" ? "" : "0")}
                >
                  <div className="live-kpi-info">
                    <span className="live-kpi-label">Inactive Students</span>
                    <span className="live-kpi-val">{studentStats.inactive}</span>
                  </div>
                  <div className="live-kpi-icon-box">
                    <AlertCircle size={18} />
                  </div>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="live-filter-bar">
                <div className="live-search-wrap">
                  <Search size={15} className="live-search-icon" />
                  <input
                    type="text"
                    className="live-search-input"
                    placeholder="Search students by name, email, contact, CRM ID..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>

                <select
                  className="live-filter-select"
                  value={studentTeacherFilter}
                  onChange={(e) => setStudentTeacherFilter(e.target.value)}
                >
                  <option value="">All Assigned Teachers</option>
                  {instructors.map((ins) => (
                    <option key={ins.id} value={ins.name}>
                      {ins.name}
                    </option>
                  ))}
                </select>

                <select
                  className="live-filter-select"
                  value={studentStatusFilter}
                  onChange={(e) => setStudentStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>

                {(studentSearch || studentTeacherFilter || studentStatusFilter !== "") && (
                  <button
                    type="button"
                    className="live-filter-reset"
                    onClick={() => {
                      setStudentSearch("");
                      setStudentTeacherFilter("");
                      setStudentStatusFilter("");
                    }}
                  >
                    <X size={13} /> Reset
                  </button>
                )}
              </div>

              {/* Bulk Student Actions */}
              {selectedStudentIds.length > 0 && (
                <div className="live-bulk-bar">
                  <div className="live-bulk-info">
                    <Users size={16} /> {selectedStudentIds.length} students selected
                  </div>
                  <div className="live-bulk-actions">
                    <button
                      type="button"
                      className="live-bulk-btn live-bulk-btn-on"
                      onClick={() => handleBulkStudentAction("ON")}
                    >
                      <Check size={13} /> Set Active
                    </button>
                    <button
                      type="button"
                      className="live-bulk-btn live-bulk-btn-off"
                      onClick={() => handleBulkStudentAction("OFF")}
                    >
                      <X size={13} /> Set Inactive
                    </button>
                    <button
                      type="button"
                      className="live-bulk-btn live-bulk-btn-del"
                      onClick={() => handleBulkStudentAction("Delete")}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              )}

              {/* Table */}
              <div className="live-table-wrap">
                <table className="live-table">
                  <thead>
                    <tr>
                      <th style={{ width: "38px", textAlign: "center" }}>
                        <input
                          type="checkbox"
                          checked={liveStudents.length > 0 && selectedStudentIds.length === liveStudents.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStudentIds(liveStudents.map((s) => s.id));
                            } else {
                              setSelectedStudentIds([]);
                            }
                          }}
                        />
                      </th>
                      <th style={{ width: "100px" }}>Status</th>
                      <th>Student Info</th>
                      <th style={{ width: "160px" }}>Contact & Email</th>
                      <th style={{ width: "150px" }}>Assigned Instructor</th>
                      <th style={{ width: "130px" }}>TutorArc ID</th>
                      <th style={{ width: "130px" }}>CRM Student ID</th>
                      <th style={{ width: "100px", textAlign: "center" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentsLoading ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                          Loading live students...
                        </td>
                      </tr>
                    ) : liveStudents.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: "45px", color: "#94a3b8" }}>
                          No live students registered yet. Click "+ Add Live Student" or "Sync Students".
                        </td>
                      </tr>
                    ) : (
                      liveStudents.map((std) => (
                        <tr key={std.id}>
                          <td style={{ textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={selectedStudentIds.includes(std.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedStudentIds((prev) => [...prev, std.id]);
                                } else {
                                  setSelectedStudentIds((prev) => prev.filter((i) => i !== std.id));
                                }
                              }}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`status-pill ${std.status === 1 ? "status-live" : "status-cancelled"}`}
                              onClick={() => handleToggleStudentStatus(std)}
                              style={{ cursor: "pointer", border: "none" }}
                              title="Click to toggle status"
                            >
                              {std.status === 1 ? "● Active" : "● Inactive"}
                            </button>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>{std.name}</div>
                          </td>
                          <td>
                            <div style={{ fontSize: "12px", color: "#334155" }}>{std.email}</div>
                            {std.contact && (
                              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                📞 {std.contact}
                              </div>
                            )}
                          </td>
                          <td>
                            <span style={{ fontWeight: 600, color: "#1e293b" }}>{std.crm_teacher_id}</span>
                          </td>
                          <td>
                            <span style={{ fontFamily: "monospace", color: "#2563eb", fontWeight: 700 }}>
                              #{std.tutorarc_student_id}
                            </span>
                          </td>
                          <td>
                            <span style={{ fontFamily: "monospace", color: "#475569" }}>
                              {std.crm_student_id || "-"}
                            </span>
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <div className="live-action-btn-group" style={{ justifyContent: "center" }}>
                              <button
                                type="button"
                                className="live-action-icon-btn"
                                onClick={() => {
                                  setEditingStudent(std);
                                  setStudentFormData({
                                    name: std.name || "",
                                    email: std.email || "",
                                    contact: std.contact || "",
                                    password: "",
                                    crm_teacher_id: std.crm_teacher_id || "",
                                    crm_student_id: std.crm_student_id || "",
                                    status: std.status ?? 1,
                                  });
                                  setStudentModalOpen(true);
                                }}
                                title="Edit Student"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                className="live-action-icon-btn btn-delete"
                                onClick={() => handleDeleteLiveStudent(std)}
                                title="Delete Student"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* ================================================================= */}
          {/* TAB 2 CONTENT: CURRICULUM LECTURES & AI SCRIPTS (classesschedule) */}
          {/* ================================================================= */}
          {activeTab === 2 && (
            <>
              {/* Filter Bar */}
              <div className="live-filter-bar">
                <div className="live-search-wrap">
                  <Search size={15} className="live-search-icon" />
                  <input
                    type="text"
                    className="live-search-input"
                    placeholder="Search lectures by headline, subject, batch..."
                    value={lectureSearch}
                    onChange={(e) => setLectureSearch(e.target.value)}
                  />
                </div>

                <select
                  className="live-filter-select"
                  value={lectureSubjectFilter}
                  onChange={(e) => setLectureSubjectFilter(e.target.value)}
                >
                  <option value="">All Subjects</option>
                  <option value="Design Aptitude">Design Aptitude</option>
                  <option value="Creative Ability">Creative Ability</option>
                  <option value="General Awareness">General Awareness</option>
                  <option value="Fashion Illustration">Fashion Illustration</option>
                  <option value="Architecture Aptitude">Architecture Aptitude</option>
                </select>

                <select
                  className="live-filter-select"
                  value={lectureBatchFilter}
                  onChange={(e) => setLectureBatchFilter(e.target.value)}
                >
                  <option value="">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.id || b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>

                {(lectureSearch || lectureSubjectFilter || lectureBatchFilter) && (
                  <button
                    type="button"
                    className="live-filter-reset"
                    onClick={() => {
                      setLectureSearch("");
                      setLectureSubjectFilter("");
                      setLectureBatchFilter("");
                    }}
                  >
                    <X size={13} /> Reset
                  </button>
                )}
              </div>

              {/* Lectures Table */}
              <div className="live-table-wrap">
                <table className="live-table">
                  <thead>
                    <tr>
                      <th style={{ width: "50px" }}>SN</th>
                      <th>Lecture Headline / Topic</th>
                      <th style={{ width: "160px" }}>Subject</th>
                      <th style={{ width: "220px" }}>Assigned Cohorts / Batches</th>
                      <th style={{ width: "150px" }}>Schedule Time</th>
                      <th style={{ width: "150px" }}>Learning Assets</th>
                      <th style={{ width: "130px" }}>AI Lesson Plan</th>
                      <th style={{ width: "90px", textAlign: "center" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lecturesLoading ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                          Loading lectures...
                        </td>
                      </tr>
                    ) : lectures.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: "45px", color: "#94a3b8" }}>
                          No scheduled lectures found. Click "+ Schedule Lecture & AI Plan".
                        </td>
                      </tr>
                    ) : (
                      lectures.map((lec, idx) => (
                        <tr key={lec.id || lec.sessionid}>
                          <td><b>#{idx + 1}</b></td>
                          <td>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>{lec.headline}</div>
                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                              Session: {lec.sessionid}
                            </div>
                          </td>
                          <td>
                            <span className="live-hub-tab-pill" style={{ background: "#eff6ff", color: "#2563eb", fontWeight: 700 }}>
                              {lec.subject || "General"}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontSize: "12px", color: "#334155" }}>
                              <Users size={11} style={{ display: "inline", marginRight: "4px" }} />
                              {lec.batch || "All Cohorts"}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: "12px", color: "#334155" }}>
                              <Calendar size={11} style={{ display: "inline", marginRight: "4px" }} />
                              {lec.date
                                ? new Date(lec.date).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : "-"}
                            </div>
                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                              <Clock size={11} style={{ display: "inline", marginRight: "4px" }} />
                              {lec.time || "Regular"}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              {lec.pdffileurl ? (
                                <a
                                  href={lec.pdffileurl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="perm-icon enabled"
                                  title="Download Notes PDF"
                                >
                                  <FileText size={13} />
                                </a>
                              ) : (
                                <span className="perm-icon disabled"><FileText size={13} /></span>
                              )}
                              {lec.videourl ? (
                                <a
                                  href={lec.videourl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="perm-icon enabled"
                                  title="Watch Video Lecture"
                                >
                                  <PlayCircle size={13} />
                                </a>
                              ) : (
                                <span className="perm-icon disabled"><PlayCircle size={13} /></span>
                              )}
                              {lec.noofq > 0 && (
                                <span className="live-hub-tab-pill" title={`${lec.noofq} Quiz Questions`}>
                                  {lec.noofq} Qs
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            {lec.ai_script ? (
                              <button
                                type="button"
                                className="live-btn live-btn-indigo"
                                style={{ height: "28px", padding: "0 10px", fontSize: "11.5px" }}
                                onClick={() => {
                                  setEditingLecture(lec);
                                  setLectureFormData({
                                    headline: lec.headline || "",
                                    subject: lec.subject || "",
                                    batch: lec.batch ? lec.batch.split(",") : [],
                                    date: lec.date || "",
                                    time: lec.time || "",
                                    pdffileurl: lec.pdffileurl || "",
                                    audiofileurl: lec.audiofileurl || "",
                                    videourl: lec.videourl || "",
                                    noofq: lec.noofq || 0,
                                    ai_script: lec.ai_script || "",
                                    script_status: lec.script_status || "ready",
                                    status: lec.status ?? 1,
                                  });
                                  setLectureModalOpen(true);
                                }}
                              >
                                <Sparkles size={12} /> Plan ({lec.script_status || "Ready"})
                              </button>
                            ) : (
                              <span style={{ fontSize: "11px", color: "#94a3b8" }}>No Plan</span>
                            )}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <div className="live-action-btn-group" style={{ justifyContent: "center" }}>
                              <button
                                type="button"
                                className="live-action-icon-btn"
                                onClick={() => {
                                  setEditingLecture(lec);
                                  setLectureFormData({
                                    headline: lec.headline || "",
                                    subject: lec.subject || "",
                                    batch: lec.batch ? lec.batch.split(",") : [],
                                    date: lec.date || "",
                                    time: lec.time || "",
                                    pdffileurl: lec.pdffileurl || "",
                                    audiofileurl: lec.audiofileurl || "",
                                    videourl: lec.videourl || "",
                                    noofq: lec.noofq || 0,
                                    ai_script: lec.ai_script || "",
                                    script_status: lec.script_status || "none",
                                    status: lec.status ?? 1,
                                  });
                                  setLectureModalOpen(true);
                                }}
                                title="Edit Schedule"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                className="live-action-icon-btn btn-delete"
                                onClick={() => handleDeleteLecture(lec)}
                                title="Delete Lecture"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* ================================================================= */}
        {/* DRAWER 1: ADD / EDIT LIVE CLASS (add-live-class.php) */}
        {/* ================================================================= */}
        {liveModalOpen && (
          <div className="live-drawer-overlay" onClick={() => setLiveModalOpen(false)}>
            <div className="live-drawer-panel" onClick={(e) => e.stopPropagation()}>
              <div className="live-drawer-header">
                <h3 className="live-drawer-title">
                  <Radio size={18} style={{ color: "#2563eb" }} />
                  {editingLiveClass ? "Edit Live Class" : "Create New Live Interactive Class"}
                </h3>
                <button
                  type="button"
                  className="live-drawer-close"
                  onClick={() => setLiveModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleSaveLiveClass} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
                <div className="live-drawer-body">
                  <div className="drawer-form-group">
                    <label className="drawer-form-label">
                      Class Title / Topic <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="drawer-form-control"
                      placeholder="e.g. NID DAT Studio Sketching Masterclass"
                      value={liveFormData.title}
                      onChange={(e) => setLiveFormData({ ...liveFormData, title: e.target.value })}
                      required
                    />
                  </div>

                  <div className="drawer-form-row">
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">CRM Course / Stream</label>
                      <select
                        className="drawer-form-control"
                        value={liveFormData.crm_class_id}
                        onChange={(e) => setLiveFormData({ ...liveFormData, crm_class_id: e.target.value })}
                      >
                        <option value="">Select Course (Optional)</option>
                        {courses.map((c) => (
                          <option key={c.id || c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">
                        Staff Instructor <span className="req">*</span>
                      </label>
                      <select
                        className="drawer-form-control"
                        value={liveFormData.crm_teacher_id}
                        onChange={(e) => setLiveFormData({ ...liveFormData, crm_teacher_id: e.target.value })}
                        required
                      >
                        <option value="">Select Instructor</option>
                        {instructors.map((ins) => (
                          <option key={ins.id} value={ins.name}>
                            {ins.name} ({ins.designation || "Faculty"})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="drawer-form-row">
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Start Date & Time</label>
                      <input
                        type="datetime-local"
                        className="drawer-form-control"
                        value={liveFormData.start_time}
                        onChange={(e) => setLiveFormData({ ...liveFormData, start_time: e.target.value })}
                        required
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Duration (Minutes)</label>
                      <input
                        type="number"
                        className="drawer-form-control"
                        min="15"
                        max="360"
                        value={liveFormData.duration_minutes}
                        onChange={(e) => setLiveFormData({ ...liveFormData, duration_minutes: Number(e.target.value) })}
                        required
                      />
                    </div>
                  </div>

                  <div className="drawer-form-row">
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Max Students Capacity</label>
                      <input
                        type="number"
                        className="drawer-form-control"
                        min="5"
                        max="200"
                        value={liveFormData.max_students}
                        onChange={(e) => setLiveFormData({ ...liveFormData, max_students: Number(e.target.value) })}
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Access Restriction</label>
                      <select
                        className="drawer-form-control"
                        value={liveFormData.is_restricted}
                        onChange={(e) => setLiveFormData({ ...liveFormData, is_restricted: Number(e.target.value) })}
                      >
                        <option value={0}>Public (All Enrolled Students)</option>
                        <option value={1}>Restricted (Invited Only)</option>
                      </select>
                    </div>
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">Class Status</label>
                    <select
                      className="drawer-form-control"
                      value={liveFormData.status}
                      onChange={(e) => setLiveFormData({ ...liveFormData, status: e.target.value })}
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="in_progress">Live Now (In Progress)</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  {/* Capabilities Toggles */}
                  <div className="drawer-form-group">
                    <label className="drawer-form-label">Live Whiteboard Capabilities & Student Permissions</label>
                    <div className="perm-check-grid">
                      <label className={`perm-check-item ${liveFormData.allow_audio ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_audio)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_audio: e.target.checked ? 1 : 0 })}
                        />
                        <Mic size={14} /> Allow Audio
                      </label>

                      <label className={`perm-check-item ${liveFormData.allow_video ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_video)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_video: e.target.checked ? 1 : 0 })}
                        />
                        <Video size={14} /> Allow Video
                      </label>

                      <label className={`perm-check-item ${liveFormData.allow_recording ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_recording)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_recording: e.target.checked ? 1 : 0 })}
                        />
                        <PlayCircle size={14} /> Auto Recording
                      </label>

                      <label className={`perm-check-item ${liveFormData.allow_chats ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_chats)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_chats: e.target.checked ? 1 : 0 })}
                        />
                        <MessageSquare size={14} /> Live Group Chat
                      </label>

                      <label className={`perm-check-item ${liveFormData.allow_polls ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_polls)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_polls: e.target.checked ? 1 : 0 })}
                        />
                        <BarChart2 size={14} /> Interactive Polls
                      </label>

                      <label className={`perm-check-item ${liveFormData.allow_quiz ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_quiz)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_quiz: e.target.checked ? 1 : 0 })}
                        />
                        <HelpCircle size={14} /> In-Session Quiz
                      </label>

                      <label className={`perm-check-item ${liveFormData.allow_screen_sharing ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_screen_sharing)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_screen_sharing: e.target.checked ? 1 : 0 })}
                        />
                        <Monitor size={14} /> Screen Sharing
                      </label>
                    </div>
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">Session Recording URL (Optional)</label>
                    <input
                      type="url"
                      className="drawer-form-control"
                      placeholder="https://..."
                      value={liveFormData.recording_url}
                      onChange={(e) => setLiveFormData({ ...liveFormData, recording_url: e.target.value })}
                    />
                  </div>
                </div>

                <div className="live-drawer-footer">
                  <button
                    type="button"
                    className="live-btn live-btn-secondary"
                    onClick={() => setLiveModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="live-btn live-btn-primary"
                    disabled={liveSaving}
                  >
                    <Radio size={14} />
                    {liveSaving
                      ? "Initializing..."
                      : editingLiveClass
                      ? "Save Changes"
                      : "Initialize Live Classroom"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* DRAWER 2: ADD / EDIT LIVE STUDENT (add-student-live.php) */}
        {/* ================================================================= */}
        {studentModalOpen && (
          <div className="live-drawer-overlay" onClick={() => setStudentModalOpen(false)}>
            <div className="live-drawer-panel" style={{ maxWidth: "520px" }} onClick={(e) => e.stopPropagation()}>
              <div className="live-drawer-header">
                <h3 className="live-drawer-title">
                  <Users size={18} style={{ color: "#2563eb" }} />
                  {editingStudent ? "Edit Live Student" : "Enroll Student in Live Classroom"}
                </h3>
                <button
                  type="button"
                  className="live-drawer-close"
                  onClick={() => setStudentModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleSaveLiveStudent} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
                <div className="live-drawer-body">
                  <div className="drawer-form-group">
                    <label className="drawer-form-label">
                      Full Name <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="drawer-form-control"
                      placeholder="e.g. Devansh Rastogi"
                      value={studentFormData.name}
                      onChange={(e) => setStudentFormData({ ...studentFormData, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">
                      Email Address <span className="req">*</span>
                    </label>
                    <input
                      type="email"
                      className="drawer-form-control"
                      placeholder="devansh@example.com"
                      value={studentFormData.email}
                      onChange={(e) => setStudentFormData({ ...studentFormData, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">Contact / Mobile Phone</label>
                    <input
                      type="tel"
                      className="drawer-form-control"
                      placeholder="9876543210"
                      value={studentFormData.contact}
                      onChange={(e) => setStudentFormData({ ...studentFormData, contact: e.target.value })}
                    />
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">Assigned Staff Instructor</label>
                    <select
                      className="drawer-form-control"
                      value={studentFormData.crm_teacher_id}
                      onChange={(e) => setStudentFormData({ ...studentFormData, crm_teacher_id: e.target.value })}
                    >
                      <option value="">Select Instructor</option>
                      {instructors.map((ins) => (
                        <option key={ins.id} value={ins.name}>
                          {ins.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">CRM Student ID (Optional)</label>
                    <input
                      type="text"
                      className="drawer-form-control"
                      placeholder="PAHAL-2026-1014"
                      value={studentFormData.crm_student_id}
                      onChange={(e) => setStudentFormData({ ...studentFormData, crm_student_id: e.target.value })}
                    />
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">Status</label>
                    <select
                      className="drawer-form-control"
                      value={studentFormData.status}
                      onChange={(e) => setStudentFormData({ ...studentFormData, status: Number(e.target.value) })}
                    >
                      <option value={1}>Active</option>
                      <option value={0}>Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="live-drawer-footer">
                  <button
                    type="button"
                    className="live-btn live-btn-secondary"
                    onClick={() => setStudentModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="live-btn live-btn-primary"
                    disabled={studentSaving}
                  >
                    <Users size={14} />
                    {studentSaving ? "Saving..." : editingStudent ? "Save Changes" : "Enroll Student"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* DRAWER 3: SCHEDULE LECTURE & AI LESSON PLAN (addclasses.php) */}
        {/* ================================================================= */}
        {lectureModalOpen && (
          <div className="live-drawer-overlay" onClick={() => setLectureModalOpen(false)}>
            <div className="live-drawer-panel" style={{ maxWidth: "680px" }} onClick={(e) => e.stopPropagation()}>
              <div className="live-drawer-header">
                <h3 className="live-drawer-title">
                  <Sparkles size={18} style={{ color: "#4f46e5" }} />
                  {editingLecture ? "Edit Lecture Schedule & AI Plan" : "Schedule New Lecture & Generate AI Script"}
                </h3>
                <button
                  type="button"
                  className="live-drawer-close"
                  onClick={() => setLectureModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleSaveLecture} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
                <div className="live-drawer-body">
                  <div className="drawer-form-group">
                    <label className="drawer-form-label">
                      Lecture Headline / Topic <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="drawer-form-control"
                      placeholder="e.g. Design Perspective & Vanishing Point Projections"
                      value={lectureFormData.headline}
                      onChange={(e) => setLectureFormData({ ...lectureFormData, headline: e.target.value })}
                      required
                    />
                  </div>

                  <div className="drawer-form-row">
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Subject / Discipline</label>
                      <input
                        type="text"
                        className="drawer-form-control"
                        placeholder="e.g. Design Aptitude"
                        value={lectureFormData.subject}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, subject: e.target.value })}
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Scheduled Date</label>
                      <input
                        type="date"
                        className="drawer-form-control"
                        value={lectureFormData.date}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, date: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="drawer-form-row">
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Session Timings</label>
                      <input
                        type="text"
                        className="drawer-form-control"
                        placeholder="10:00 AM - 12:00 PM"
                        value={lectureFormData.time}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, time: e.target.value })}
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Target Cohort / Batch</label>
                      <select
                        className="drawer-form-control"
                        value={Array.isArray(lectureFormData.batch) ? lectureFormData.batch[0] || "" : lectureFormData.batch}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, batch: [e.target.value] })}
                      >
                        <option value="">Select Cohort</option>
                        {batches.map((b) => (
                          <option key={b.id || b.name} value={b.name}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="drawer-form-row">
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">PDF Notes / Material URL</label>
                      <input
                        type="url"
                        className="drawer-form-control"
                        placeholder="https://.../notes.pdf"
                        value={lectureFormData.pdffileurl}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, pdffileurl: e.target.value })}
                      />
                    </div>

                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Video Lecture URL (YouTube / Embed)</label>
                      <input
                        type="url"
                        className="drawer-form-control"
                        placeholder="https://..."
                        value={lectureFormData.videourl}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, videourl: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="drawer-form-group">
                    <label className="drawer-form-label">Number of Practice Questions / Quiz</label>
                    <input
                      type="number"
                      className="drawer-form-control"
                      min="0"
                      value={lectureFormData.noofq}
                      onChange={(e) => setLectureFormData({ ...lectureFormData, noofq: Number(e.target.value) })}
                    />
                  </div>

                  {/* AI Whiteboard Script Generator */}
                  <div className="ai-generator-box">
                    <div className="ai-generator-top">
                      <div className="ai-generator-badge">
                        <Sparkles size={16} /> AI Lecture Script & Pedagogical Whiteboard Plan
                      </div>
                      <button
                        type="button"
                        className="live-btn live-btn-indigo"
                        style={{ height: "30px", fontSize: "12px", padding: "0 12px" }}
                        onClick={handleGenerateAiScript}
                        disabled={aiGenerating}
                      >
                        <Sparkles size={13} className={aiGenerating ? "animate-spin" : ""} />
                        {aiGenerating ? "Synthesizing Plan..." : "Generate AI Plan"}
                      </button>
                    </div>

                    <textarea
                      className="ai-script-textarea"
                      placeholder="Click 'Generate AI Plan' to automatically formulate structured whiteboard teaching notes, timing breakdown, student studio exercises, and quiz prompts..."
                      value={lectureFormData.ai_script}
                      onChange={(e) => setLectureFormData({ ...lectureFormData, ai_script: e.target.value })}
                    />

                    {lectureFormData.ai_script && (
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                        <span style={{ fontSize: "11px", color: "#4f46e5", fontWeight: 700 }}>
                          Status: {lectureFormData.script_status.toUpperCase()}
                        </span>
                        <button
                          type="button"
                          className="live-btn live-btn-secondary"
                          style={{ height: "28px", fontSize: "11px", padding: "0 10px" }}
                          onClick={() => handleCopy(lectureFormData.ai_script, "AI Script")}
                        >
                          <Copy size={12} /> Copy Script
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="live-drawer-footer">
                  <button
                    type="button"
                    className="live-btn live-btn-secondary"
                    onClick={() => setLectureModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="live-btn live-btn-indigo"
                    disabled={lectureSaving}
                  >
                    <BookOpen size={14} />
                    {lectureSaving ? "Scheduling..." : editingLecture ? "Save Changes" : "Save Lecture Schedule"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default LiveClassesHub;
