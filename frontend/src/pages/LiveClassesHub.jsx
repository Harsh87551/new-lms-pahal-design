import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import {
  Video,
  Plus,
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
  RotateCw,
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
  Layers,
  TrendingUp,
  Tag,
  Filter,
  CheckSquare,
  Upload,
  UploadCloud,
  Link as LinkIcon,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI, API_BASE } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./CoursesView.css";
import "./LiveClassesHub.css";

const LiveClassesHub = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Tab State: 0 = Live Board Classes, 1 = Live Students Roster, 2 = Curriculum Schedules & AI Plans
  const initialTab = useMemo(() => {
    if (location.pathname.includes("students-live")) return 1;
    if (location.pathname.includes("addclasses") || location.pathname.includes("lectures")) return 2;
    const t = searchParams.get("tab");
    if (t === "students") return 1;
    if (t === "lectures") return 2;
    return 0;
  }, [location.pathname, searchParams]);

  const [activeTab, setActiveTab] = useState(initialTab);

  // Common Data: Staff Instructors & Batches & Courses
  const [instructors, setInstructors] = useState([]);
  const [batches, setBatches] = useState([]);
  const [courses, setCourses] = useState([]);

  // =========================================================================
  // TAB 0: LIVE INTERACTIVE CLASSES (tutorarc_live_class)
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
  // Document Attachment & Upload Modal State
  const [attachModalOpen, setAttachModalOpen] = useState(false);
  const [attachClass, setAttachClass] = useState(null);
  const [docUrlInput, setDocUrlInput] = useState("");
  const [attachTab, setAttachTab] = useState("upload"); // "upload" | "drive"
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadFileName, setUploadFileName] = useState("");
  const [uploadFileSize, setUploadFileSize] = useState("");
  const [uploadedSuccessUrl, setUploadedSuccessUrl] = useState("");
  const modalFileInputRef = useRef(null);
  const [drawerUploadProgress, setDrawerUploadProgress] = useState(0);
  const [isDrawerUploading, setIsDrawerUploading] = useState(false);



  const defaultLiveForm = {
    title: "",
    batch_name: "",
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
    allow_polls: 0,
    allow_quiz: 0,
    allow_chats: 1,
    allow_screen_sharing: 1,
    recording_url: "",
    document_url: "",
  };
  const [liveFormData, setLiveFormData] = useState(defaultLiveForm);

  // =========================================================================
  // TAB 1: LIVE STUDENTS (tutorarc_students)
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
  // TAB 2: LECTURE SCHEDULES & AI SCRIPT (classesschedule)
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
        const sanitized = (res.data.classes || []).map((c) => ({
          ...c,
          allow_polls: 0,
          allow_quiz: 0,
        }));
        setLiveClasses(sanitized);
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
      allow_polls: 0,
      allow_quiz: 0,
      allow_chats: row.allow_chats !== undefined ? Number(row.allow_chats) : 1,
      allow_screen_sharing: row.allow_screen_sharing !== undefined ? Number(row.allow_screen_sharing) : 1,
      recording_url: row.recording_url || "",
      document_url: row.document_url || "",
      batch_name: row.batch_name || "",
    });
    setLiveModalOpen(true);
  };

  // Document Attachment & Upload Handlers
  const openAttachModal = (classRow) => {
    setAttachClass(classRow);
    const currentUrl = classRow.document_url || "";
    setDocUrlInput(currentUrl);
    setUploadedSuccessUrl("");
    setUploadProgress(0);
    setIsUploading(false);
    setAttachTab(currentUrl.startsWith("http") ? "drive" : "upload");
    setAttachModalOpen(true);
  };

  const handleModalFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadFileName(file.name);
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    setUploadFileSize(`${sizeMB} MB`);
    setIsUploading(true);
    setUploadProgress(0);
    setUploadedSuccessUrl("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (attachClass?.id) {
        formData.append("classId", attachClass.id);
      }

      const res = await crmAPI.uploadClassDocument(formData, (percent) => {
        setUploadProgress(percent);
      });

      if (res.data?.success) {
        setUploadProgress(100);
        const genUrl = res.data.document_url || res.data.fileUrl || "";
        setUploadedSuccessUrl(genUrl);
        setDocUrlInput(genUrl);
        setIsUploading(false);
        showSuccess("File uploaded! Document URL generated successfully.");
      } else {
        setIsUploading(false);
        showError(res.data?.message || "Failed to upload document");
      }
    } catch (err) {
      setIsUploading(false);
      showError(err.response?.data?.message || err.message || "Upload failed");
    }
  };

  const handleSaveAttachedDoc = async () => {
    if (!attachClass) return;

    try {
      const res = await crmAPI.updateLiveClass(attachClass.id, {
        ...attachClass,
        document_url: docUrlInput.trim(),
      });

      if (res.data?.success) {
        showSuccess(
          docUrlInput.trim()
            ? "Class document updated successfully!"
            : "Class document detached."
        );
        setAttachModalOpen(false);
        fetchLiveClasses();
      } else {
        showError(res.data?.message || "Failed to update document");
      }
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Failed to save document");
    }
  };

  const handleRemoveDocument = async (row) => {
    const confirmed = await showConfirm(
      "Remove Document",
      `Are you sure you want to detach the document from "${row.title}"?`
    );
    if (!confirmed) return;

    try {
      const res = await crmAPI.updateLiveClass(row.id, {
        ...row,
        document_url: "",
      });
      if (res.data?.success) {
        showSuccess("Document detached successfully.");
        fetchLiveClasses();
      } else {
        showError(res.data?.message || "Failed to remove document");
      }
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Failed to remove document");
    }
  };

  const handleDrawerFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsDrawerUploading(true);
    setDrawerUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await crmAPI.uploadClassDocument(formData, (percent) => {
        setDrawerUploadProgress(percent);
      });

      if (res.data?.success) {
        setDrawerUploadProgress(100);
        const genUrl = res.data.document_url || res.data.fileUrl || "";
        setLiveFormData((prev) => ({
          ...prev,
          document_url: genUrl,
        }));
        showSuccess("File uploaded! Document URL generated and inserted.");
        setTimeout(() => {
          setIsDrawerUploading(false);
          setDrawerUploadProgress(0);
        }, 1500);
      } else {
        setIsDrawerUploading(false);
        showError(res.data?.message || "Failed to upload document");
      }
    } catch (err) {
      setIsDrawerUploading(false);
      showError(err.response?.data?.message || err.message || "Upload failed");
    }
  };

  // Helper to resolve batch name and course name for a live class row
  const getBatchAndCourse = (row) => {
    let batchName = row.batch_name || row.batch || "";
    let courseName = row.crm_class_id || row.course || "";

    if (!batchName && courseName) {
      const matchedBatch = batches.find(
        (b) =>
          b.coursename?.toLowerCase() === courseName.toLowerCase() ||
          b.package?.toLowerCase() === courseName.toLowerCase() ||
          b.batchname?.toLowerCase().includes(courseName.toLowerCase())
      );
      if (matchedBatch) {
        batchName = matchedBatch.batchname;
      } else {
        batchName = `${courseName} Batch`;
      }
    }

    if (!courseName && batchName) {
      const matchedBatch = batches.find(
        (b) => b.batchname?.toLowerCase() === batchName.toLowerCase()
      );
      if (matchedBatch) {
        courseName = matchedBatch.coursename || matchedBatch.package || "";
      }
    }

    return {
      batchName: batchName || "General Cohort",
      courseName: courseName || "General Course",
    };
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

  // Derived counts for Tab 2
  const lecturesWithAi = useMemo(() => lectures.filter((l) => Boolean(l.ai_script)).length, [lectures]);
  const lecturesWithAssets = useMemo(() => lectures.filter((l) => Boolean(l.pdffileurl || l.videourl)).length, [lectures]);

  // Export Live Students List as CSV
  const handleExportLiveStudentsCSV = () => {
    const list = selectedStudentIds.length > 0
      ? liveStudents.filter((s) => selectedStudentIds.includes(s.id))
      : liveStudents;
    if (!list || list.length === 0) {
      showWarning("No live student records available to export.");
      return;
    }
    const headers = ["Student ID", "Full Name", "Email Address", "Assigned Faculty", "Status", "Joined On"];
    const escapeCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = list.map((s) => [
      escapeCsv(s.id),
      escapeCsv(s.name),
      escapeCsv(s.email),
      escapeCsv(s.teacher_name || s.teacher || "All Mentors"),
      escapeCsv(Number(s.status) === 1 ? "Active" : "Inactive"),
      escapeCsv(s.created_at ? new Date(s.created_at).toLocaleDateString("en-IN") : "-"),
    ].join(","));
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + encodeURIComponent([headers.join(","), ...rows].join("\n"));
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", `Live_Students_List_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess(`Exported ${list.length} student record${list.length === 1 ? "" : "s"} successfully!`);
  };

  // Top Action Bar passed into AdminLayout actions prop
  const hubHeaderActions = (
    <div className="lead-header-actions">
      {activeTab === 0 && (
        <>
          <button
            type="button"
            className="btn-dash-refresh"
            onClick={handleSyncFromTutorArc}
            disabled={syncingApi}
            title="Sync live classes directly from TutorArc API"
          >
            <RefreshCw size={14} className={syncingApi ? "cv-spinning" : ""} style={{ color: "#059669" }} />
            <span>{syncingApi ? "Syncing..." : "Sync API"}</span>
          </button>
          <button
            type="button"
            className="btn-dash-create"
            onClick={() => {
              setEditingLiveClass(null);
              setLiveFormData(defaultLiveForm);
              setLiveModalOpen(true);
            }}
            title="Initialize a new interactive live board class"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Create Live Class</span>
          </button>
        </>
      )}

      {activeTab === 1 && (
        <>
          <button
            type="button"
            className="btn-dash-refresh"
            onClick={handleExportLiveStudentsCSV}
            title="Export live students list as CSV spreadsheet"
          >
            <Download size={14} style={{ color: "#059669" }} />
            <span>Export Students List</span>
          </button>
          <button
            type="button"
            className="btn-dash-refresh"
            onClick={handleSyncFromTutorArc}
            disabled={syncingApi}
            title="Sync students from TutorArc API"
          >
            <RefreshCw size={14} className={syncingApi ? "cv-spinning" : ""} style={{ color: "#059669" }} />
            <span>{syncingApi ? "Syncing..." : "Sync Students"}</span>
          </button>
          <button
            type="button"
            className="btn-dash-create"
            onClick={() => {
              setEditingStudent(null);
              setStudentFormData(defaultStudentForm);
              setStudentModalOpen(true);
            }}
            title="Enroll a new student in live classes"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Add Live Student</span>
          </button>
        </>
      )}

      {activeTab === 2 && (
        <button
          type="button"
          className="btn-dash-create"
          onClick={() => {
            setEditingLecture(null);
            setLectureFormData(defaultLectureForm);
            setLectureModalOpen(true);
          }}
          title="Schedule lecture & generate structured pedagogical AI script"
        >
          <Sparkles size={16} strokeWidth={2.5} />
          <span>Schedule Lecture & AI Plan</span>
        </button>
      )}
    </div>
  );

  return (
    <AdminLayout
      title="Online Classes Directory"
      pageName="Online Classes Directory"
      icon={<Video size={24} className="lead-page-title-icon" />}
      subtitle="Broadcast interactive whiteboards, manage live session rosters, and generate AI lesson plans."
      actions={hubHeaderActions}
    >
      <div className="cv-modern-container">
        {/* ================================================================= */}
        {/* SEGMENTED HUB TABS (Top navigation between the 3 sections)         */}
        {/* ================================================================= */}
        <div className="cv-hub-tabs-row">
          <button
            type="button"
            className={`cv-hub-tab-btn ${activeTab === 0 ? "active" : ""}`}
            onClick={() => setActiveTab(0)}
          >
            <Radio size={16} />
            <span>Live Interactive Classes</span>
            <span className="cv-hub-tab-pill">{liveStats.total}</span>
          </button>

          <button
            type="button"
            className={`cv-hub-tab-btn ${activeTab === 1 ? "active" : ""}`}
            onClick={() => setActiveTab(1)}
          >
            <Users size={16} />
            <span>Live Students Roster</span>
            <span className="cv-hub-tab-pill">{studentStats.total}</span>
          </button>

          <button
            type="button"
            className={`cv-hub-tab-btn ${activeTab === 2 ? "active" : ""}`}
            onClick={() => setActiveTab(2)}
          >
            <BookOpen size={16} />
            <span>Curriculum Schedules & AI Plans</span>
            <span className="cv-hub-tab-pill">{lectures.length}</span>
          </button>
        </div>

        {/* ================================================================= */}
        {/* TAB 0: LIVE INTERACTIVE CLASSES (tutorarc_live_class)             */}
        {/* ================================================================= */}
        {activeTab === 0 && (
          <>
            {/* 5 KPI Summary Cards Grid matching CoursesView & BatchDetailsView */}
            <div className="cv-kpi-grid cv-kpi-grid-5">
              {/* Card 1: TOTAL CLASSES */}
              <div
                className={`cv-kpi-card cv-card-blue ${liveStatusFilter === "" ? "cv-card-selected" : ""}`}
                onClick={() => setLiveStatusFilter("")}
                role="button"
                tabIndex={0}
                title="Click to view all live classes"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">TOTAL CLASSES</span>
                  <span className="cv-kpi-chip cv-chip-blue">
                    <Layers size={11} /> All Sessions
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value">{liveStats.total}</div>
                  <div className="cv-kpi-icon-box cv-box-blue">
                    <Video size={20} />
                  </div>
                </div>
              </div>

              {/* Card 2: LIVE NOW (ACTIVE) */}
              <div
                className={`cv-kpi-card cv-card-green ${
                  liveStatusFilter === "in_progress" ? "cv-card-selected-green" : ""
                }`}
                onClick={() => setLiveStatusFilter(liveStatusFilter === "in_progress" ? "" : "in_progress")}
                role="button"
                tabIndex={0}
                title="Click to filter classes currently streaming"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">LIVE NOW</span>
                  <span className="cv-kpi-chip cv-chip-green">
                    <span className="cv-live-pulsing-dot" /> Streaming
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-green">{liveStats.live_now}</div>
                  <div className="cv-kpi-icon-box cv-box-green">
                    <Radio size={20} />
                  </div>
                </div>
              </div>

              {/* Card 3: SCHEDULED */}
              <div
                className={`cv-kpi-card cv-card-amber ${
                  liveStatusFilter === "scheduled" ? "cv-card-selected-amber" : ""
                }`}
                onClick={() => setLiveStatusFilter(liveStatusFilter === "scheduled" ? "" : "scheduled")}
                role="button"
                tabIndex={0}
                title="Click to filter scheduled classes"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">SCHEDULED</span>
                  <span className="cv-kpi-chip cv-chip-amber">
                    <Clock size={11} /> Upcoming
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-amber">{liveStats.scheduled}</div>
                  <div className="cv-kpi-icon-box cv-box-amber">
                    <Clock size={20} />
                  </div>
                </div>
              </div>

              {/* Card 4: COMPLETED */}
              <div
                className={`cv-kpi-card cv-card-slate ${
                  liveStatusFilter === "completed" ? "cv-card-selected-slate" : ""
                }`}
                onClick={() => setLiveStatusFilter(liveStatusFilter === "completed" ? "" : "completed")}
                role="button"
                tabIndex={0}
                title="Click to filter completed classes"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">COMPLETED</span>
                  <span className="cv-kpi-chip cv-chip-slate">
                    <CheckCircle2 size={11} /> Concluded
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-slate">{liveStats.completed}</div>
                  <div className="cv-kpi-icon-box cv-box-slate">
                    <CheckCircle2 size={20} />
                  </div>
                </div>
              </div>

              {/* Card 5: CANCELLED */}
              <div
                className={`cv-kpi-card cv-card-red ${
                  liveStatusFilter === "cancelled" ? "cv-card-selected-red" : ""
                }`}
                onClick={() => setLiveStatusFilter(liveStatusFilter === "cancelled" ? "" : "cancelled")}
                role="button"
                tabIndex={0}
                title="Click to filter cancelled classes"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">CANCELLED</span>
                  <span className="cv-kpi-chip cv-chip-red">
                    <AlertCircle size={11} /> Cancelled
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-red">{liveStats.cancelled}</div>
                  <div className="cv-kpi-icon-box cv-box-red">
                    <AlertCircle size={20} />
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar matching CoursesView */}
            <div className="cv-toolbar-card">
              {/* Left: Search box */}
              <div className="cv-search-container">
                <Search size={16} className="cv-search-magnifier" />
                <input
                  type="text"
                  className="cv-search-control"
                  placeholder="Search class title, faculty, session ID..."
                  value={liveSearch}
                  onChange={(e) => setLiveSearch(e.target.value)}
                />
                {liveSearch ? (
                  <button
                    type="button"
                    className="cv-search-clear"
                    onClick={() => setLiveSearch("")}
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <span className="cv-search-badge">Search</span>
                )}
              </div>

              {/* Right: Controls & Filters */}
              <div className="cv-controls-group">
                {/* Staff Instructor Select */}
                <div className="cv-select-wrap">
                  <Users size={13} className="cv-select-lead-icon cv-lead-purple" />
                  <select
                    className="cv-native-select cv-select-with-lead"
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
                </div>

                {/* Date Filter */}
                <div className="cv-select-wrap">
                  <Calendar size={13} className="cv-select-lead-icon cv-lead-blue" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={liveTimeFilter}
                    onChange={(e) => setLiveTimeFilter(e.target.value)}
                  >
                    <option value="">All Dates</option>
                    <option value="today">Today's Classes</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="past">Past Classes</option>
                  </select>
                </div>

                {/* Status Filter */}
                <div className="cv-select-wrap">
                  <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={liveStatusFilter}
                    onChange={(e) => setLiveStatusFilter(e.target.value)}
                  >
                    <option value="">All Statuses</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="in_progress">Live Now (In Progress)</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                {/* Access Level Filter */}
                <div className="cv-select-wrap">
                  <Shield size={13} className="cv-select-lead-icon cv-lead-amber" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={liveAccessFilter}
                    onChange={(e) => setLiveAccessFilter(e.target.value)}
                  >
                    <option value="">All Access Levels</option>
                    <option value="0">Public (All Students)</option>
                    <option value="1">Restricted Access</option>
                  </select>
                </div>

                {/* Reset button if active filters */}
                {(liveSearch || liveStatusFilter || liveTimeFilter || liveTeacherFilter || liveAccessFilter !== "") && (
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    style={{ padding: "0 12px", height: "40px", fontSize: "12px" }}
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

                {/* Refresh button */}
                <button
                  type="button"
                  className={`cv-btn-icon-refresh ${liveLoading ? "cv-spinning" : ""}`}
                  onClick={fetchLiveClasses}
                  title="Refresh live classes table"
                >
                  <RotateCw size={16} />
                </button>
              </div>
            </div>

            {/* Bulk Action Bar matching CoursesView */}
            {selectedLiveIds.length > 0 && (
              <div className="cv-bulk-banner">
                <div className="cv-bulk-info">
                  <span className="cv-bulk-pill">{selectedLiveIds.length}</span>
                  <span>Class(es) selected</span>
                </div>
                <div className="cv-bulk-buttons">
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-active"
                    onClick={() => handleBulkLiveAction("ON")}
                  >
                    <Radio size={14} /> Set Live Now
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-inactive"
                    onClick={() => handleBulkLiveAction("OFF")}
                  >
                    <X size={14} /> Cancel Session
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-delete"
                    onClick={() => handleBulkLiveAction("Delete")}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk-clear"
                    onClick={() => setSelectedLiveIds([])}
                  >
                    Deselect All
                  </button>
                </div>
              </div>
            )}

            {/* Main Table Card matching CoursesView */}
            <div className="cv-table-card">
              {/* Status Legend Bar */}
              <div className="cv-status-legend-bar">
                <div className="cv-legend-container">
                  <span className="cv-legend-title">STATUS:</span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot cv-legend-dot-active" /> Live Now
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot" style={{ background: "#2563eb" }} /> Scheduled
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot" style={{ background: "#94a3b8" }} /> Completed
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot cv-legend-dot-disabled" /> Cancelled
                  </span>
                </div>
                <div className="cv-table-total-count">
                  Total: <b>{liveClasses.length}</b> live classes
                </div>
              </div>

              <div className="cv-table-responsive">
                <table className="cv-modern-table">
                  <thead>
                    <tr>
                      <th className="cv-th-select" style={{ width: "36px", textAlign: "center" }}>
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={liveClasses.length > 0 && selectedLiveIds.length === liveClasses.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedLiveIds(liveClasses.map((c) => c.id));
                            } else {
                              setSelectedLiveIds([]);
                            }
                          }}
                          aria-label="Select all classes"
                        />
                      </th>
                      <th style={{ width: "95px" }}>
                        <span className="cv-th-content">
                          <Radio size={12} className="cv-th-icon cv-icon-green" />
                          STATUS
                        </span>
                      </th>
                      <th>
                        <span className="cv-th-content">
                          <BookOpen size={12} className="cv-th-icon cv-icon-blue" />
                          CLASS DETAILS &amp; CAPABILITIES
                        </span>
                      </th>
                      <th style={{ width: "140px" }}>
                        <span className="cv-th-content">
                          <Layers size={12} className="cv-th-icon cv-icon-indigo" />
                          BATCH
                        </span>
                      </th>
                      <th style={{ width: "135px" }}>
                        <span className="cv-th-content">
                          <Users size={12} className="cv-th-icon cv-icon-purple" />
                          INSTRUCTOR
                        </span>
                      </th>
                      <th style={{ width: "135px" }}>
                        <span className="cv-th-content">
                          <Clock size={12} className="cv-th-icon cv-icon-amber" />
                          SCHEDULED TIME
                        </span>
                      </th>
                      <th style={{ width: "95px" }}>
                        <span className="cv-th-content">
                          <Layers size={12} className="cv-th-icon cv-icon-indigo" />
                          DURATION &amp; CAP
                        </span>
                      </th>
                      <th style={{ width: "135px" }}>
                        <span className="cv-th-content">
                          <FileText size={12} className="cv-th-icon cv-icon-amber" />
                          DOCUMENT / PDF
                        </span>
                      </th>
                      <th style={{ width: "95px" }}>
                        <span className="cv-th-content">
                          <Monitor size={12} className="cv-th-icon cv-icon-blue" />
                          TEACHER
                        </span>
                      </th>
                      <th style={{ width: "95px" }}>
                        <span className="cv-th-content">
                          <Users size={12} className="cv-th-icon cv-icon-teal" />
                          STUDENT
                        </span>
                      </th>
                      <th style={{ width: "75px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          <PlayCircle size={12} className="cv-th-icon cv-icon-red" />
                          REC
                        </span>
                      </th>
                      <th style={{ width: "70px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          ACTIONS
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveLoading ? (
                      <tr>
                        <td colSpan={12} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                            <RotateCw size={16} className="cv-spinning" /> Loading live classes...
                          </div>
                        </td>
                      </tr>
                    ) : liveClasses.length === 0 ? (
                      <tr>
                        <td colSpan={12} style={{ textAlign: "center", padding: "45px", color: "#94a3b8" }}>
                          No live classes found matching the criteria. Click "+ Create Live Class" to initialize.
                        </td>
                      </tr>
                    ) : (
                      liveClasses.map((row) => {
                        const isLive = row.status === "in_progress";
                        const isScheduled = row.status === "scheduled";
                        const isCompleted = row.status === "completed";
                        const { batchName, courseName } = getBatchAndCourse(row);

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
                            <td className="cv-th-select" style={{ position: "relative" }}>
                              <span
                                className="cv-row-status-strip"
                                style={{
                                  backgroundColor: isLive
                                    ? "#10b981"
                                    : isScheduled
                                    ? "#3b82f6"
                                    : isCompleted
                                    ? "#94a3b8"
                                    : "#ef4444",
                                }}
                                title={`Status: ${row.status || "scheduled"}`}
                              />
                              <input
                                type="checkbox"
                                className="cv-checkbox"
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

                            {/* Status with precise interactive micro-badge */}
                            <td style={{ width: "95px" }}>
                              <select
                                className={`cv-live-status-select ${
                                  isLive
                                    ? "cv-status-live-now"
                                    : isScheduled
                                    ? "cv-status-scheduled-val"
                                    : isCompleted
                                    ? "cv-status-completed-val"
                                    : "cv-status-cancelled-val"
                                }`}
                                value={row.status || "scheduled"}
                                onChange={(e) => handleStatusChange(row, e.target.value)}
                                title="Change class status"
                              >
                                <option value="scheduled">● Scheduled</option>
                                <option value="in_progress">● Live Now</option>
                                <option value="completed">● Completed</option>
                                <option value="cancelled">● Cancelled</option>
                              </select>
                            </td>

                            {/* Class Details & Capabilities */}
                            <td>
                              <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a", lineHeight: 1.3 }}>
                                {row.title}
                              </div>
                              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "3px", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                <span>Session: <b>{row.session_id}</b></span>
                                {Boolean(row.is_restricted) && (
                                  <span className="cv-tag-restricted-badge">
                                    <Shield size={9} /> Restricted
                                  </span>
                                )}
                              </div>
                              {/* Capabilities icon row */}
                              <div className="cv-capabilities-row" title="Active Whiteboard Capabilities">
                                <span className={`cv-cap-icon ${row.allow_audio ? "enabled" : "disabled"}`} title="Audio">
                                  <Mic size={12} />
                                </span>
                                <span className={`cv-cap-icon ${row.allow_video ? "enabled" : "disabled"}`} title="Video">
                                  <Video size={12} />
                                </span>
                                <span className={`cv-cap-icon ${row.allow_recording ? "enabled" : "disabled"}`} title="Recording">
                                  <PlayCircle size={12} />
                                </span>
                                <span className={`cv-cap-icon ${row.allow_chats ? "enabled" : "disabled"}`} title="Chat">
                                  <MessageSquare size={12} />
                                </span>
                                <span className={`cv-cap-icon ${row.allow_screen_sharing ? "enabled" : "disabled"}`} title="Screen Share">
                                  <Monitor size={12} />
                                </span>
                              </div>
                            </td>

                            {/* Batch Column with Course Name on Hover */}
                            <td style={{ width: "140px" }}>
                              <div
                                className="cv-batch-chip"
                                title={`Course: ${courseName}`}
                              >
                                <Users size={11} style={{ color: "#6366f1", flexShrink: 0 }} />
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {batchName}
                                </span>
                              </div>
                            </td>

                            {/* Staff Instructor */}
                            <td>
                              <div style={{ fontWeight: 600, color: "#1e293b" }}>{row.crm_teacher_id}</div>
                              <div style={{ fontSize: "11px", color: "#64748b" }}>Faculty Mentor</div>
                            </td>

                            {/* Scheduled Time */}
                            <td>
                              <div style={{ fontSize: "12px", color: "#334155", fontWeight: 500 }}>
                                <Clock size={11} style={{ display: "inline", marginRight: "4px", color: "#2563eb" }} />
                                {startTimeFormatted}
                              </div>
                            </td>

                            {/* Duration & Cap */}
                            <td>
                              <div style={{ fontWeight: 700, color: "#0f172a" }}>{row.duration_minutes || 60} mins</div>
                              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                <Users size={10} style={{ display: "inline", marginRight: "3px" }} />
                                Cap: {row.max_students || 30}
                              </div>
                            </td>

                            {/* Attached Document / PDF */}
                            <td>
                              {row.document_url ? (
                                <div style={{ display: "flex", alignItems: "center" }}>
                                  <a
                                    href={
                                      row.document_url.startsWith("http")
                                        ? row.document_url
                                        : `${API_BASE.replace(/\/api\/?$/, "")}${row.document_url}`
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                    className="cv-board-btn-doc"
                                    title="Open / View document in new tab"
                                  >
                                    <FileText size={11} /> View Doc
                                  </a>
                                  <button
                                    type="button"
                                    className="cv-board-copy-btn"
                                    onClick={() => {
                                      const fullSharableUrl = row.document_url.startsWith("http")
                                        ? row.document_url
                                        : `${API_BASE.replace(/\/api\/?$/, "")}${row.document_url}`;
                                      handleCopy(fullSharableUrl, "Sharable Document Link");
                                    }}
                                    title="Copy Sharable Document URL"
                                  >
                                    <Copy size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className="cv-board-copy-btn"
                                    onClick={() => openAttachModal(row)}
                                    title="Change document or Google Drive URL"
                                  >
                                    <Upload size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className="cv-board-copy-btn cv-board-btn-remove"
                                    onClick={() => handleRemoveDocument(row)}
                                    title="Remove attached document"
                                  >
                                    <X size={11} />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  className="cv-board-btn-attach"
                                  onClick={() => openAttachModal(row)}
                                  title="Attach Google Drive URL or upload file from PC"
                                >
                                  <Upload size={11} /> Attach Doc
                                </button>
                              )}
                            </td>

                            {/* Teacher Live Board Link */}
                            <td>
                              {row.teacher_link ? (
                                <div style={{ display: "flex", alignItems: "center" }}>
                                  <a
                                    href={row.teacher_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="cv-board-btn-host"
                                    title="Open Teacher Live Whiteboard"
                                  >
                                    <ExternalLink size={12} /> Host
                                  </a>
                                  <button
                                    type="button"
                                    className="cv-board-copy-btn"
                                    onClick={() => handleCopy(row.teacher_link, "Teacher Link")}
                                    title="Copy Teacher Link"
                                  >
                                    <Copy size={12} />
                                  </button>
                                </div>
                              ) : (
                                <span style={{ color: "#94a3b8" }}>-</span>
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
                                    className="cv-board-btn-join"
                                    title="Open Student Live Whiteboard"
                                  >
                                    <Users size={12} /> Join
                                  </a>
                                  <button
                                    type="button"
                                    className="cv-board-copy-btn"
                                    onClick={() => handleCopy(row.student_link, "Student Link")}
                                    title="Copy Student Link"
                                  >
                                    <Copy size={12} />
                                  </button>
                                </div>
                              ) : (
                                <span style={{ color: "#94a3b8" }}>-</span>
                              )}
                            </td>

                            {/* Recording URL */}
                            <td style={{ textAlign: "center" }}>
                              {row.recording_url ? (
                                <a
                                  href={row.recording_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="cv-board-btn-watch"
                                  title="Watch Session Recording"
                                >
                                  <PlayCircle size={13} /> Watch
                                </a>
                              ) : (
                                <span style={{ color: "#cbd5e1" }}>-</span>
                              )}
                            </td>

                            {/* Action Buttons */}
                            <td style={{ textAlign: "center" }}>
                              <div className="cv-actions-row" style={{ justifyContent: "center" }}>
                                <button
                                  type="button"
                                  className="cv-action-btn cv-btn-edit"
                                  onClick={() => handleEditLiveClass(row)}
                                  title="Edit Live Class"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="cv-action-btn cv-btn-delete"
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

              {/* Table Footer with Pagination matching CoursesView */}
              <div className="cv-table-footer">
                <div className="cv-footer-left">
                  Showing <b>1</b> to <b>{liveClasses.length}</b> of <b>{liveStats.total}</b> live classes
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 1: LIVE STUDENTS ROSTER (tutorarc_students)                   */}
        {/* ================================================================= */}
        {activeTab === 1 && (
          <>
            {/* 3 KPI Summary Cards Grid matching CoursesView */}
            <div className="cv-kpi-grid cv-kpi-grid-3">
              {/* Card 1: TOTAL LIVE STUDENTS */}
              <div
                className={`cv-kpi-card cv-card-blue ${studentStatusFilter === "" ? "cv-card-selected" : ""}`}
                onClick={() => setStudentStatusFilter("")}
                role="button"
                tabIndex={0}
                title="Click to view all live students"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">TOTAL LIVE STUDENTS</span>
                  <span className="cv-kpi-chip cv-chip-blue">
                    <Users size={11} /> Registered
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value">{studentStats.total}</div>
                  <div className="cv-kpi-icon-box cv-box-blue">
                    <Users size={20} />
                  </div>
                </div>
              </div>

              {/* Card 2: ACTIVE STUDENTS */}
              <div
                className={`cv-kpi-card cv-card-green ${studentStatusFilter === "1" ? "cv-card-selected-green" : ""}`}
                onClick={() => setStudentStatusFilter(studentStatusFilter === "1" ? "" : "1")}
                role="button"
                tabIndex={0}
                title="Click to filter active live students"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">ACTIVE STUDENTS</span>
                  <span className="cv-kpi-chip cv-chip-green">
                    <CheckCircle2 size={11} /> Eligible
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-green">{studentStats.active}</div>
                  <div className="cv-kpi-icon-box cv-box-green">
                    <CheckCircle2 size={20} />
                  </div>
                </div>
              </div>

              {/* Card 3: INACTIVE STUDENTS */}
              <div
                className={`cv-kpi-card cv-card-red ${studentStatusFilter === "0" ? "cv-card-selected-red" : ""}`}
                onClick={() => setStudentStatusFilter(studentStatusFilter === "0" ? "" : "0")}
                role="button"
                tabIndex={0}
                title="Click to filter inactive students"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">INACTIVE STUDENTS</span>
                  <span className="cv-kpi-chip cv-chip-red">
                    <AlertCircle size={11} /> Inactive
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-red">{studentStats.inactive}</div>
                  <div className="cv-kpi-icon-box cv-box-red">
                    <AlertCircle size={20} />
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar matching CoursesView */}
            <div className="cv-toolbar-card">
              {/* Left: Search box */}
              <div className="cv-search-container">
                <Search size={16} className="cv-search-magnifier" />
                <input
                  type="text"
                  className="cv-search-control"
                  placeholder="Search students by name, email, contact, CRM ID..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                />
                {studentSearch ? (
                  <button
                    type="button"
                    className="cv-search-clear"
                    onClick={() => setStudentSearch("")}
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <span className="cv-search-badge">Search</span>
                )}
              </div>

              {/* Right: Controls & Filters */}
              <div className="cv-controls-group">
                <div className="cv-select-wrap">
                  <Users size={13} className="cv-select-lead-icon cv-lead-purple" />
                  <select
                    className="cv-native-select cv-select-with-lead"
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
                </div>

                <div className="cv-select-wrap">
                  <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={studentStatusFilter}
                    onChange={(e) => setStudentStatusFilter(e.target.value)}
                  >
                    <option value="">All Statuses</option>
                    <option value="1">Active Only</option>
                    <option value="0">Inactive Only</option>
                  </select>
                </div>

                {(studentSearch || studentTeacherFilter || studentStatusFilter !== "") && (
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    style={{ padding: "0 12px", height: "40px", fontSize: "12px" }}
                    onClick={() => {
                      setStudentSearch("");
                      setStudentTeacherFilter("");
                      setStudentStatusFilter("");
                    }}
                  >
                    <X size={13} /> Reset
                  </button>
                )}

                <button
                  type="button"
                  className={`cv-btn-icon-refresh ${studentsLoading ? "cv-spinning" : ""}`}
                  onClick={fetchLiveStudents}
                  title="Refresh students table"
                >
                  <RotateCw size={16} />
                </button>
              </div>
            </div>

            {/* Bulk Student Actions Banner */}
            {selectedStudentIds.length > 0 && (
              <div className="cv-bulk-banner">
                <div className="cv-bulk-info">
                  <span className="cv-bulk-pill">{selectedStudentIds.length}</span>
                  <span>Student(s) selected</span>
                </div>
                <div className="cv-bulk-buttons">
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-active"
                    onClick={() => handleBulkStudentAction("ON")}
                  >
                    <Check size={14} /> Set Active
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-inactive"
                    onClick={() => handleBulkStudentAction("OFF")}
                  >
                    <X size={14} /> Set Inactive
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-delete"
                    onClick={() => handleBulkStudentAction("Delete")}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk-clear"
                    onClick={() => setSelectedStudentIds([])}
                  >
                    Deselect All
                  </button>
                </div>
              </div>
            )}

            {/* Students Table Card */}
            <div className="cv-table-card">
              <div className="cv-status-legend-bar">
                <div className="cv-legend-container">
                  <span className="cv-legend-title">STATUS:</span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot cv-legend-dot-active" /> Active Student
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot cv-legend-dot-disabled" /> Inactive
                  </span>
                </div>
                <div className="cv-table-total-count">
                  Total: <b>{liveStudents.length}</b> students
                </div>
              </div>

              <div className="cv-table-responsive">
                <table className="cv-modern-table">
                  <thead>
                    <tr>
                      <th className="cv-th-select" style={{ width: "36px", textAlign: "center" }}>
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={liveStudents.length > 0 && selectedStudentIds.length === liveStudents.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStudentIds(liveStudents.map((s) => s.id));
                            } else {
                              setSelectedStudentIds([]);
                            }
                          }}
                          aria-label="Select all students"
                        />
                      </th>
                      <th style={{ width: "95px" }}>
                        <span className="cv-th-content">
                          <CheckCircle2 size={12} className="cv-th-icon cv-icon-green" />
                          STATUS
                        </span>
                      </th>
                      <th>
                        <span className="cv-th-content">
                          <Users size={12} className="cv-th-icon cv-icon-blue" />
                          STUDENT INFO
                        </span>
                      </th>
                      <th style={{ width: "160px" }}>
                        <span className="cv-th-content">
                          <Tag size={12} className="cv-th-icon cv-icon-indigo" />
                          CONTACT &amp; EMAIL
                        </span>
                      </th>
                      <th style={{ width: "135px" }}>
                        <span className="cv-th-content">
                          <Users size={12} className="cv-th-icon cv-icon-purple" />
                          INSTRUCTOR
                        </span>
                      </th>
                      <th style={{ width: "105px" }}>
                        <span className="cv-th-content">
                          <Shield size={12} className="cv-th-icon cv-icon-teal" />
                          TUTORARC
                        </span>
                      </th>
                      <th style={{ width: "115px" }}>
                        <span className="cv-th-content">
                          <Layers size={12} className="cv-th-icon cv-icon-amber" />
                          CRM ID
                        </span>
                      </th>
                      <th style={{ width: "70px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          ACTIONS
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentsLoading ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                            <RotateCw size={16} className="cv-spinning" /> Loading live students...
                          </div>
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
                          <td className="cv-th-select" style={{ position: "relative" }}>
                            <span
                              className="cv-row-status-strip"
                              style={{
                                backgroundColor: std.status === 1 ? "#10b981" : "#ef4444",
                              }}
                              title={std.status === 1 ? "Status: Active" : "Status: Inactive"}
                            />
                            <input
                              type="checkbox"
                              className="cv-checkbox"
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
                          <td style={{ width: "95px" }}>
                            <button
                              type="button"
                              className={`cv-live-status-select ${
                                std.status === 1 ? "cv-status-live-now" : "cv-status-cancelled-val"
                              }`}
                              onClick={() => handleToggleStudentStatus(std)}
                              title="Click to toggle active status"
                            >
                              {std.status === 1 ? "● Active" : "● Inactive"}
                            </button>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13.5px" }}>
                              {std.name}
                            </div>
                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                              Online Classroom Enrolled
                            </div>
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
                            <div style={{ fontWeight: 600, color: "#1e293b" }}>{std.crm_teacher_id}</div>
                            <div style={{ fontSize: "11px", color: "#64748b" }}>Instructor</div>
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
                            <div className="cv-actions-row" style={{ justifyContent: "center" }}>
                              <button
                                type="button"
                                className="cv-action-btn cv-btn-edit"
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
                                className="cv-action-btn cv-btn-delete"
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

              <div className="cv-table-footer">
                <div className="cv-footer-left">
                  Showing <b>1</b> to <b>{liveStudents.length}</b> of <b>{studentStats.total}</b> students
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 2: CURRICULUM LECTURES & AI SCRIPTS (classesschedule)        */}
        {/* ================================================================= */}
        {activeTab === 2 && (
          <>
            {/* 3 KPI Summary Cards Grid matching CoursesView */}
            <div className="cv-kpi-grid cv-kpi-grid-3">
              {/* Card 1: TOTAL LECTURES */}
              <div
                className="cv-kpi-card cv-card-blue"
                role="button"
                tabIndex={0}
                title="Total scheduled curriculum lectures"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">TOTAL LECTURES</span>
                  <span className="cv-kpi-chip cv-chip-blue">
                    <BookOpen size={11} /> Curriculum
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value">{lectures.length}</div>
                  <div className="cv-kpi-icon-box cv-box-blue">
                    <BookOpen size={20} />
                  </div>
                </div>
              </div>

              {/* Card 2: AI SCRIPTS READY */}
              <div
                className="cv-kpi-card cv-card-purple"
                role="button"
                tabIndex={0}
                title="Lectures with synthesized AI Whiteboard Scripts"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">AI LESSON PLANS</span>
                  <span className="cv-kpi-chip cv-chip-purple">
                    <Sparkles size={11} /> Ready
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-purple">{lecturesWithAi}</div>
                  <div className="cv-kpi-icon-box cv-box-purple">
                    <Sparkles size={20} />
                  </div>
                </div>
              </div>

              {/* Card 3: ASSETS ATTACHED */}
              <div
                className="cv-kpi-card cv-card-teal"
                role="button"
                tabIndex={0}
                title="Lectures with video or PDF notes attached"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">MEDIA ASSETS</span>
                  <span className="cv-kpi-chip cv-chip-teal">
                    <FileText size={11} /> PDF & Video
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-teal">{lecturesWithAssets}</div>
                  <div className="cv-kpi-icon-box cv-box-teal">
                    <FileText size={20} />
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar matching CoursesView */}
            <div className="cv-toolbar-card">
              {/* Left: Search box */}
              <div className="cv-search-container">
                <Search size={16} className="cv-search-magnifier" />
                <input
                  type="text"
                  className="cv-search-control"
                  placeholder="Search lectures by headline, subject, batch..."
                  value={lectureSearch}
                  onChange={(e) => setLectureSearch(e.target.value)}
                />
                {lectureSearch ? (
                  <button
                    type="button"
                    className="cv-search-clear"
                    onClick={() => setLectureSearch("")}
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <span className="cv-search-badge">Search</span>
                )}
              </div>

              {/* Right: Controls & Filters */}
              <div className="cv-controls-group">
                <div className="cv-select-wrap">
                  <BookOpen size={13} className="cv-select-lead-icon cv-lead-blue" />
                  <select
                    className="cv-native-select cv-select-with-lead"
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
                </div>

                <div className="cv-select-wrap">
                  <Layers size={13} className="cv-select-lead-icon cv-lead-indigo" />
                  <select
                    className="cv-native-select cv-select-with-lead"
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
                </div>

                {(lectureSearch || lectureSubjectFilter || lectureBatchFilter) && (
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    style={{ padding: "0 12px", height: "40px", fontSize: "12px" }}
                    onClick={() => {
                      setLectureSearch("");
                      setLectureSubjectFilter("");
                      setLectureBatchFilter("");
                    }}
                  >
                    <X size={13} /> Reset
                  </button>
                )}

                <button
                  type="button"
                  className={`cv-btn-icon-refresh ${lecturesLoading ? "cv-spinning" : ""}`}
                  onClick={fetchLectures}
                  title="Refresh lectures table"
                >
                  <RotateCw size={16} />
                </button>
              </div>
            </div>

            {/* Lectures Table Card */}
            <div className="cv-table-card">
              <div className="cv-status-legend-bar">
                <div className="cv-legend-container">
                  <span className="cv-legend-title">CURRICULUM:</span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot cv-legend-dot-active" /> Scheduled Session
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot" style={{ background: "#7c3aed" }} /> AI Lesson Plan Ready
                  </span>
                </div>
                <div className="cv-table-total-count">
                  Total: <b>{lectures.length}</b> lectures
                </div>
              </div>

              <div className="cv-table-responsive">
                <table className="cv-modern-table">
                  <thead>
                    <tr>
                      <th style={{ width: "45px" }}>SN</th>
                      <th>
                        <span className="cv-th-content">
                          <BookOpen size={12} className="cv-th-icon cv-icon-blue" />
                          LECTURE TOPIC / HEADLINE
                        </span>
                      </th>
                      <th style={{ width: "140px" }}>
                        <span className="cv-th-content">
                          <Tag size={12} className="cv-th-icon cv-icon-indigo" />
                          SUBJECT
                        </span>
                      </th>
                      <th style={{ width: "190px" }}>
                        <span className="cv-th-content">
                          <Layers size={12} className="cv-th-icon cv-icon-purple" />
                          ASSIGNED COHORTS
                        </span>
                      </th>
                      <th style={{ width: "145px" }}>
                        <span className="cv-th-content">
                          <Calendar size={12} className="cv-th-icon cv-icon-amber" />
                          SCHEDULE TIME
                        </span>
                      </th>
                      <th style={{ width: "120px" }}>
                        <span className="cv-th-content">
                          <FileText size={12} className="cv-th-icon cv-icon-teal" />
                          ASSETS
                        </span>
                      </th>
                      <th style={{ width: "125px" }}>
                        <span className="cv-th-content">
                          <Sparkles size={12} className="cv-th-icon cv-icon-purple" />
                          AI LESSON PLAN
                        </span>
                      </th>
                      <th style={{ width: "70px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          ACTIONS
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lecturesLoading ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                            <RotateCw size={16} className="cv-spinning" /> Loading lectures...
                          </div>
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
                            <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13.5px" }}>
                              {lec.headline}
                            </div>
                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                              Session: {lec.sessionid}
                            </div>
                          </td>
                          <td>
                            <span className="cv-hub-tab-pill" style={{ background: "#eff6ff", color: "#2563eb", fontWeight: 700 }}>
                              {lec.subject || "General"}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontSize: "12px", color: "#334155" }}>
                              <Users size={11} style={{ display: "inline", marginRight: "4px", color: "#64748b" }} />
                              {lec.batch || "All Cohorts"}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: "12px", color: "#334155" }}>
                              <Calendar size={11} style={{ display: "inline", marginRight: "4px", color: "#2563eb" }} />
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
                                  className="cv-cap-icon enabled"
                                  title="Download Notes PDF"
                                >
                                  <FileText size={13} />
                                </a>
                              ) : (
                                <span className="cv-cap-icon disabled"><FileText size={13} /></span>
                              )}
                              {lec.videourl ? (
                                <a
                                  href={lec.videourl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="cv-cap-icon enabled"
                                  title="Watch Video Lecture"
                                >
                                  <PlayCircle size={13} />
                                </a>
                              ) : (
                                <span className="cv-cap-icon disabled"><PlayCircle size={13} /></span>
                              )}
                              {lec.noofq > 0 && (
                                <span className="cv-hub-tab-pill" title={`${lec.noofq} Practice Questions`}>
                                  {lec.noofq} Qs
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            {lec.ai_script ? (
                              <button
                                type="button"
                                className="cv-btn-indigo"
                                style={{ height: "30px", padding: "0 12px", fontSize: "11.5px" }}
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
                                <Sparkles size={12} /> View Script
                              </button>
                            ) : (
                              <span style={{ fontSize: "11px", color: "#94a3b8" }}>No AI Plan</span>
                            )}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <div className="cv-actions-row" style={{ justifyContent: "center" }}>
                              <button
                                type="button"
                                className="cv-action-btn cv-btn-edit"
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
                                className="cv-action-btn cv-btn-delete"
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

              <div className="cv-table-footer">
                <div className="cv-footer-left">
                  Showing <b>1</b> to <b>{lectures.length}</b> of <b>{lectures.length}</b> lectures
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* DRAWER 1: CREATE / EDIT LIVE BOARD CLASS                          */}
        {/* ================================================================= */}
        {liveModalOpen && (
          <div className="cv-drawer-overlay" onClick={() => setLiveModalOpen(false)}>
            <div className="cv-drawer-panel" onClick={(e) => e.stopPropagation()}>
              <div className="cv-drawer-header">
                <h3 className="cv-drawer-title">
                  <Radio size={18} style={{ color: "#2563eb" }} />
                  {editingLiveClass ? "Edit Live Class" : "Create New Live Interactive Class"}
                </h3>
                <button
                  type="button"
                  className="cv-drawer-close"
                  onClick={() => setLiveModalOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveLiveClass} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
                <div className="cv-drawer-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Class Title / Topic <span className="cv-req">*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-control"
                      placeholder="e.g. NID DAT Studio Sketching Masterclass"
                      value={liveFormData.title}
                      onChange={(e) => setLiveFormData({ ...liveFormData, title: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Assigned Batch</label>
                      <select
                        className="cv-form-control"
                        value={liveFormData.batch_name || ""}
                        onChange={(e) => {
                          const bName = e.target.value;
                          const matched = batches.find((b) => b.batchname === bName);
                          setLiveFormData({
                            ...liveFormData,
                            batch_name: bName,
                            crm_class_id: matched?.coursename || matched?.package || liveFormData.crm_class_id,
                          });
                        }}
                      >
                        <option value="">Select Batch (Optional)</option>
                        {batches.map((b) => (
                          <option key={b.ID || b.batchname} value={b.batchname}>
                            {b.batchname} {b.coursename ? `(${b.coursename})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Course / Stream</label>
                      <select
                        className="cv-form-control"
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
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">
                        Staff Instructor <span className="cv-req">*</span>
                      </label>
                      <select
                        className="cv-form-control"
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

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Start Date & Time</label>
                      <input
                        type="datetime-local"
                        className="cv-form-control"
                        value={liveFormData.start_time}
                        onChange={(e) => setLiveFormData({ ...liveFormData, start_time: e.target.value })}
                        required
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Duration (Minutes)</label>
                      <input
                        type="number"
                        className="cv-form-control"
                        min="15"
                        max="360"
                        value={liveFormData.duration_minutes}
                        onChange={(e) => setLiveFormData({ ...liveFormData, duration_minutes: Number(e.target.value) })}
                        required
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Max Students Capacity</label>
                      <input
                        type="number"
                        className="cv-form-control"
                        min="5"
                        max="200"
                        value={liveFormData.max_students}
                        onChange={(e) => setLiveFormData({ ...liveFormData, max_students: Number(e.target.value) })}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Access Restriction</label>
                      <select
                        className="cv-form-control"
                        value={liveFormData.is_restricted}
                        onChange={(e) => setLiveFormData({ ...liveFormData, is_restricted: Number(e.target.value) })}
                      >
                        <option value={0}>Public (All Enrolled Students)</option>
                        <option value={1}>Restricted (Invited Only)</option>
                      </select>
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Class Status</label>
                    <select
                      className="cv-form-control"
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
                  <div className="cv-form-group">
                    <label className="cv-form-label">Live Whiteboard Capabilities & Student Permissions</label>
                    <div className="cv-perm-grid">
                      <label className={`cv-perm-card ${liveFormData.allow_audio ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_audio)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_audio: e.target.checked ? 1 : 0 })}
                        />
                        <Mic size={14} /> Allow Audio
                      </label>

                      <label className={`cv-perm-card ${liveFormData.allow_video ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_video)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_video: e.target.checked ? 1 : 0 })}
                        />
                        <Video size={14} /> Allow Video
                      </label>

                      <label className={`cv-perm-card ${liveFormData.allow_recording ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_recording)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_recording: e.target.checked ? 1 : 0 })}
                        />
                        <PlayCircle size={14} /> Auto Recording
                      </label>

                      <label className={`cv-perm-card ${liveFormData.allow_chats ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_chats)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_chats: e.target.checked ? 1 : 0 })}
                        />
                        <MessageSquare size={14} /> Group Chat
                      </label>


                      <label className={`cv-perm-card ${liveFormData.allow_screen_sharing ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_screen_sharing)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_screen_sharing: e.target.checked ? 1 : 0 })}
                        />
                        <Monitor size={14} /> Screen Share
                      </label>
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Session Recording URL (Optional)</label>
                    <input
                      type="url"
                      className="cv-form-control"
                      placeholder="https://..."
                      value={liveFormData.recording_url}
                      onChange={(e) => setLiveFormData({ ...liveFormData, recording_url: e.target.value })}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      <FileText size={12} style={{ display: "inline", marginRight: "4px", color: "#d97706" }} />
                      Class Document / Notes (Google Drive URL or Upload from PC)
                    </label>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <input
                        type="text"
                        className="cv-form-control"
                        placeholder="Paste Google Drive URL or click upload from PC"
                        value={liveFormData.document_url || ""}
                        onChange={(e) => setLiveFormData({ ...liveFormData, document_url: e.target.value })}
                      />
                      <label
                        className="cv-btn-secondary"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          padding: "0 14px",
                          height: "40px",
                          fontSize: "12px",
                          fontWeight: 600,
                        }}
                      >
                        <UploadCloud size={14} /> Upload from PC
                        <input
                          type="file"
                          style={{ display: "none" }}
                          onChange={handleDrawerFileUpload}
                          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
                        />
                      </label>
                    </div>
                    {isDrawerUploading && (
                      <div style={{ marginTop: "8px" }}>
                        <div className="cv-progress-bar-container" style={{ height: "6px", margin: "6px 0 3px" }}>
                          <div className="cv-progress-bar-fill" style={{ width: `${drawerUploadProgress}%` }} />
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", textAlign: "right" }}>
                          {drawerUploadProgress < 100 ? `Uploading: ${drawerUploadProgress}%` : "✓ Upload complete! URL generated."}
                        </div>
                      </div>
                    )}
                    {liveFormData.document_url && (
                      <div style={{ marginTop: "6px", fontSize: "11.5px" }}>
                        <a
                          href={
                            liveFormData.document_url.startsWith("http")
                              ? liveFormData.document_url
                              : `${API_BASE.replace(/\/api\/?$/, "")}${liveFormData.document_url}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "#2563eb", display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: 600, textDecoration: "none" }}
                        >
                          <ExternalLink size={11} /> Test / Preview Document Link ↗
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                <div className="cv-drawer-footer">
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={() => setLiveModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cv-btn-primary"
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
        {/* DRAWER 2: ENROLL / EDIT LIVE STUDENT                              */}
        {/* ================================================================= */}
        {studentModalOpen && (
          <div className="cv-drawer-overlay" onClick={() => setStudentModalOpen(false)}>
            <div className="cv-drawer-panel" style={{ maxWidth: "520px" }} onClick={(e) => e.stopPropagation()}>
              <div className="cv-drawer-header">
                <h3 className="cv-drawer-title">
                  <Users size={18} style={{ color: "#2563eb" }} />
                  {editingStudent ? "Edit Live Student" : "Enroll Student in Live Classroom"}
                </h3>
                <button
                  type="button"
                  className="cv-drawer-close"
                  onClick={() => setStudentModalOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveLiveStudent} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
                <div className="cv-drawer-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Full Name <span className="cv-req">*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-control"
                      placeholder="e.g. Devansh Rastogi"
                      value={studentFormData.name}
                      onChange={(e) => setStudentFormData({ ...studentFormData, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Email Address <span className="cv-req">*</span>
                    </label>
                    <input
                      type="email"
                      className="cv-form-control"
                      placeholder="devansh@example.com"
                      value={studentFormData.email}
                      onChange={(e) => setStudentFormData({ ...studentFormData, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Contact / Mobile Phone</label>
                    <input
                      type="tel"
                      className="cv-form-control"
                      placeholder="9876543210"
                      value={studentFormData.contact}
                      onChange={(e) => setStudentFormData({ ...studentFormData, contact: e.target.value })}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Assigned Staff Instructor</label>
                    <select
                      className="cv-form-control"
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

                  <div className="cv-form-group">
                    <label className="cv-form-label">CRM Student ID (Optional)</label>
                    <input
                      type="text"
                      className="cv-form-control"
                      placeholder="PAHAL-2026-1014"
                      value={studentFormData.crm_student_id}
                      onChange={(e) => setStudentFormData({ ...studentFormData, crm_student_id: e.target.value })}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Status</label>
                    <select
                      className="cv-form-control"
                      value={studentFormData.status}
                      onChange={(e) => setStudentFormData({ ...studentFormData, status: Number(e.target.value) })}
                    >
                      <option value={1}>Active</option>
                      <option value={0}>Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="cv-drawer-footer">
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={() => setStudentModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cv-btn-primary"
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
        {/* DRAWER 3: SCHEDULE LECTURE & GENERATE AI SCRIPT                   */}
        {/* ================================================================= */}
        {lectureModalOpen && (
          <div className="cv-drawer-overlay" onClick={() => setLectureModalOpen(false)}>
            <div className="cv-drawer-panel" style={{ maxWidth: "680px" }} onClick={(e) => e.stopPropagation()}>
              <div className="cv-drawer-header">
                <h3 className="cv-drawer-title">
                  <Sparkles size={18} style={{ color: "#4f46e5" }} />
                  {editingLecture ? "Edit Lecture Schedule & AI Plan" : "Schedule New Lecture & Generate AI Script"}
                </h3>
                <button
                  type="button"
                  className="cv-drawer-close"
                  onClick={() => setLectureModalOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveLecture} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
                <div className="cv-drawer-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Lecture Headline / Topic <span className="cv-req">*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-control"
                      placeholder="e.g. Design Perspective & Vanishing Point Projections"
                      value={lectureFormData.headline}
                      onChange={(e) => setLectureFormData({ ...lectureFormData, headline: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Subject / Discipline</label>
                      <input
                        type="text"
                        className="cv-form-control"
                        placeholder="e.g. Design Aptitude"
                        value={lectureFormData.subject}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, subject: e.target.value })}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Scheduled Date</label>
                      <input
                        type="date"
                        className="cv-form-control"
                        value={lectureFormData.date}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, date: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Session Timings</label>
                      <input
                        type="text"
                        className="cv-form-control"
                        placeholder="10:00 AM - 12:00 PM"
                        value={lectureFormData.time}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, time: e.target.value })}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Target Cohort / Batch</label>
                      <select
                        className="cv-form-control"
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

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">PDF Notes / Material URL</label>
                      <input
                        type="url"
                        className="cv-form-control"
                        placeholder="https://.../notes.pdf"
                        value={lectureFormData.pdffileurl}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, pdffileurl: e.target.value })}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Video Lecture URL (YouTube / Embed)</label>
                      <input
                        type="url"
                        className="cv-form-control"
                        placeholder="https://..."
                        value={lectureFormData.videourl}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, videourl: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Number of Practice Questions / Quiz</label>
                    <input
                      type="number"
                      className="cv-form-control"
                      min="0"
                      value={lectureFormData.noofq}
                      onChange={(e) => setLectureFormData({ ...lectureFormData, noofq: Number(e.target.value) })}
                    />
                  </div>

                  {/* AI Whiteboard Script Generator */}
                  <div className="cv-ai-panel-box">
                    <div className="cv-ai-panel-header">
                      <div className="cv-ai-panel-title">
                        <Sparkles size={16} /> AI Whiteboard Lecture Script & Pedagogical Plan
                      </div>
                      <button
                        type="button"
                        className="cv-btn-indigo"
                        style={{ height: "32px", fontSize: "12px", padding: "0 14px" }}
                        onClick={handleGenerateAiScript}
                        disabled={aiGenerating}
                      >
                        <Sparkles size={13} className={aiGenerating ? "cv-spinning" : ""} />
                        {aiGenerating ? "Synthesizing Plan..." : "Generate AI Plan"}
                      </button>
                    </div>

                    <textarea
                      className="cv-ai-textarea"
                      placeholder="Click 'Generate AI Plan' to automatically formulate structured whiteboard teaching notes, timing breakdown, student studio exercises, and quiz prompts..."
                      value={lectureFormData.ai_script}
                      onChange={(e) => setLectureFormData({ ...lectureFormData, ai_script: e.target.value })}
                    />

                    {lectureFormData.ai_script && (
                      <div className="cv-ai-panel-footer">
                        <span style={{ fontSize: "11px", color: "#4f46e5", fontWeight: 700 }}>
                          Status: {lectureFormData.script_status.toUpperCase()}
                        </span>
                        <button
                          type="button"
                          className="cv-btn-secondary"
                          style={{ height: "28px", fontSize: "11px", padding: "0 10px" }}
                          onClick={() => handleCopy(lectureFormData.ai_script, "AI Script")}
                        >
                          <Copy size={12} /> Copy Script
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="cv-drawer-footer">
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={() => setLectureModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cv-btn-indigo"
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
        {/* Attach Document Modal (Dual-Mode: Google Drive URL & Upload from PC with Progress Bar) */}
        {attachModalOpen && (
          <div className="cv-attach-modal-overlay">
            <div className="cv-attach-modal">
              <div className="cv-attach-modal-header">
                <div className="cv-attach-modal-header-left">
                  <div className="cv-attach-modal-icon">
                    <FileText size={22} />
                  </div>
                  <div>
                    <h4 className="cv-attach-modal-title">Attach Class Document / Notes</h4>
                    <p className="cv-attach-modal-subtitle">
                      Class: <b>{attachClass?.title}</b>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-board-copy-btn"
                  onClick={() => setAttachModalOpen(false)}
                  title="Close modal"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Dual Mode Switcher Tabs */}
              <div className="cv-attach-tabs">
                <button
                  type="button"
                  className={`cv-attach-tab-btn ${attachTab === "upload" ? "active" : ""}`}
                  onClick={() => setAttachTab("upload")}
                >
                  <UploadCloud size={14} /> Upload File from PC
                </button>
                <button
                  type="button"
                  className={`cv-attach-tab-btn ${attachTab === "drive" ? "active" : ""}`}
                  onClick={() => setAttachTab("drive")}
                >
                  <LinkIcon size={14} /> Google Drive / Web URL
                </button>
              </div>

              {/* Mode 1: Upload from PC */}
              {attachTab === "upload" && (
                <div>
                  <div
                    className="cv-dropzone-box"
                    onClick={() => modalFileInputRef.current?.click()}
                  >
                    <UploadCloud size={34} style={{ color: "#2563eb", margin: "0 auto 8px", display: "block" }} />
                    <div style={{ fontWeight: 600, fontSize: "13px", color: "#1e293b" }}>
                      Click to choose document from your PC
                    </div>
                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                      Supports PDF, DOC, DOCX, PPT, PPTX, Images (up to 50MB)
                    </div>
                    <input
                      type="file"
                      ref={modalFileInputRef}
                      style={{ display: "none" }}
                      onChange={handleModalFileUpload}
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*,application/*"
                    />
                  </div>

                  {/* Real-time Percentage Progress Bar */}
                  {isUploading && (
                    <div style={{ marginTop: "14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "5px" }}>
                        <span style={{ fontWeight: 600, color: "#1e293b" }}>{uploadFileName}</span>
                        <span style={{ color: "#64748b" }}>{uploadFileSize}</span>
                      </div>
                      <div className="cv-progress-bar-container">
                        <div className="cv-progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginTop: "4px" }}>
                        <span style={{ color: "#64748b" }}>
                          {uploadProgress < 100 ? "Uploading file from PC..." : "Finalizing upload..."}
                        </span>
                        <span style={{ fontWeight: 700, color: "#2563eb" }}>{uploadProgress}%</span>
                      </div>
                    </div>
                  )}

                  {/* Generated URL Box */}
                  {uploadedSuccessUrl && (
                    <div className="cv-generated-url-box">
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}>
                        <CheckCircle2 size={14} color="#16a34a" /> Document Uploaded &amp; URL Generated!
                      </div>
                      <span className="cv-generated-url-text">{uploadedSuccessUrl}</span>
                      <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <a
                          href={
                            uploadedSuccessUrl.startsWith("http")
                              ? uploadedSuccessUrl
                              : `${API_BASE.replace(/\/api\/?$/, "")}${uploadedSuccessUrl}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "#2563eb", fontSize: "11.5px", fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                        >
                          <ExternalLink size={11} /> Test preview generated file ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            const fullUrl = uploadedSuccessUrl.startsWith("http")
                              ? uploadedSuccessUrl
                              : `${API_BASE.replace(/\/api\/?$/, "")}${uploadedSuccessUrl}`;
                            handleCopy(fullUrl, "Sharable Document URL");
                          }}
                          style={{ background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "5px", padding: "2px 8px", fontSize: "11px", fontWeight: 600, color: "#334155", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" }}
                        >
                          <Copy size={11} /> Copy Sharable Link
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mode 2: Google Drive / Web URL */}
              {attachTab === "drive" && (
                <div>
                  <div className="cv-form-group" style={{ marginBottom: "12px" }}>
                    <label className="cv-form-label" style={{ fontWeight: 600, fontSize: "12.5px" }}>
                      Google Drive or Web Document Link
                    </label>
                    <input
                      type="url"
                      className="cv-form-control"
                      placeholder="https://drive.google.com/file/d/... or https://..."
                      value={docUrlInput}
                      onChange={(e) => setDocUrlInput(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <div style={{ fontSize: "11.5px", color: "#64748b", background: "#f8fafc", padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                    💡 <b>Google Drive Tip:</b> Ensure your sharing setting in Drive is set to <i>"Anyone with the link can view"</i> so students and staff can open it seamlessly.
                  </div>
                </div>
              )}

              {/* Current URL preview and Clear Option */}
              {docUrlInput && (
                <div style={{ marginTop: "14px", padding: "10px 12px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "340px", fontSize: "11.5px", color: "#334155" }}>
                    <b>Active Link:</b> {docUrlInput}
                  </div>
                  <button
                    type="button"
                    style={{ background: "none", border: "none", color: "#dc2626", fontSize: "11px", cursor: "pointer", fontWeight: 600 }}
                    onClick={() => {
                      setDocUrlInput("");
                      setUploadedSuccessUrl("");
                    }}
                  >
                    Clear
                  </button>
                </div>
              )}

              <div className="cv-attach-modal-footer">
                <button
                  type="button"
                  className="cv-btn-secondary"
                  onClick={() => setAttachModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cv-btn-primary"
                  onClick={handleSaveAttachedDoc}
                >
                  <Check size={14} /> Save &amp; Attach Document
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default LiveClassesHub;
