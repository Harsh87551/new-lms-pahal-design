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
  FileBarChart2,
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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Download,
  XCircle,
} from "lucide-react";
import Select from "react-select";
import {
  toolbarFilterSelectStyles,
  paginationSelectStyles,
  modalFormSelectStyles,
  drawerSelectStyles,
} from "../components/common/ReactSelectStyles";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI, API_BASE, removeLiveStatusOverride, setLiveStatusOverride } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./CoursesView.css";
import "./LiveClassesHub.css";

const normalizeRoomUrl = (url) => {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (trimmed.startsWith("http://")) return trimmed.replace(/^http:\/\//i, "https://");
  if (trimmed.startsWith("https://")) return trimmed;
  return `https://${trimmed}`;
};

const toLocalDateTimeStr = (input) => {
  const d = input ? new Date(input) : new Date(Date.now() + 30 * 60000);
  if (Number.isNaN(d.getTime())) return "";
  const pad2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const parseLocalDateTimeParts = (val) => {
  const safeVal = val && val.includes("T") ? val : toLocalDateTimeStr();
  const [datePart, timePart = "10:00"] = safeVal.split("T");
  const [hStr = "10", mStr = "00"] = timePart.split(":");
  const h24 = parseInt(hStr, 10);
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    date: datePart,
    hour: String(h12).padStart(2, "0"),
    minute: String(parseInt(mStr, 10) || 0).padStart(2, "0"),
    period,
  };
};

const buildLocalDateTimeStr = ({ date, hour, minute, period }) => {
  let h24 = parseInt(hour, 10) || 12;
  if (period === "PM" && h24 < 12) h24 += 12;
  if (period === "AM" && h24 === 12) h24 = 0;
  return `${date}T${String(h24).padStart(2, "0")}:${String(parseInt(minute, 10) || 0).padStart(2, "0")}`;
};

const HOUR_OPTIONS = Array.from({ length: 12 }, (_, i) => {
  const val = String(i + 1).padStart(2, "0");
  return { value: val, label: val };
});

const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => {
  const val = String(i).padStart(2, "0");
  return { value: val, label: val };
});

const PERIOD_OPTIONS = [
  { value: "AM", label: "AM" },
  { value: "PM", label: "PM" },
];

const LIVE_STATUS_OPTIONS = [
  { value: "in_progress", label: "Live Now", color: "#dc2626", bg: "#fef2f2" },
  { value: "scheduled", label: "Scheduled", color: "#d97706", bg: "#fffbeb" },
  { value: "completed", label: "Completed", color: "#059669", bg: "#ecfdf5" },
  { value: "cancelled", label: "Cancelled", color: "#64748b", bg: "#f1f5f9" },
];

const tableStatusSelectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: "28px",
    height: "28px",
    fontSize: "11px",
    fontWeight: "700",
    borderRadius: "6px",
    cursor: "pointer",
    padding: "0 2px",
    border: "1px solid",
    borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
    boxShadow: "none",
    backgroundColor: "#ffffff",
    "&:hover": {
      borderColor: "#94a3b8",
    },
  }),
  valueContainer: (base) => ({
    ...base,
    padding: "0 4px",
    height: "28px",
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: "28px",
  }),
  dropdownIndicator: (base) => ({
    ...base,
    padding: "2px",
    color: "#64748b",
  }),
  indicatorSeparator: () => ({ display: "none" }),
  menuPortal: (base) => ({ ...base, zIndex: 99999 }),
  menu: (base) => ({
    ...base,
    fontSize: "12px",
    borderRadius: "6px",
    zIndex: 99999,
    minWidth: "125px",
    boxShadow: "0 10px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)",
  }),
  option: (base, state) => ({
    ...base,
    padding: "6px 10px",
    fontSize: "11.5px",
    fontWeight: state.isSelected ? 700 : 500,
    cursor: "pointer",
    backgroundColor: state.isSelected ? "#f1f5f9" : state.isFocused ? "#f8fafc" : "#ffffff",
    color: "#1e293b",
  }),
  singleValue: (base) => ({
    ...base,
    fontSize: "11px",
    fontWeight: "700",
  }),
};

// Helper to shorten long batch names for a clean, non-congested table
const getShortBatchName = (name) => {
  if (!name) return "General";
  let clean = name.replace(/\s+Batch$/i, "").trim();

  // Standard exams & cohorts
  if (/NATA\s*\/\s*JEE/i.test(clean)) return "NATA / JEE";
  if (/UCEED\s*\/\s*CEED/i.test(clean)) return "UCEED / CEED";
  if (/NID/i.test(clean)) {
    if (/B\.?Des/i.test(clean)) return "NID (B.Des)";
    if (/M\.?Des/i.test(clean)) return "NID (M.Des)";
    return "NID";
  }
  if (/NIFT.*2027/i.test(clean)) return "NIFT 2027";
  if (/NIFT/i.test(clean)) {
    if (/B\.?Des/i.test(clean)) return "NIFT (B.Des)";
    if (/MFM/i.test(clean)) return "NIFT (MFM)";
    if (/BFTech/i.test(clean)) return "NIFT (BFTech)";
    return "NIFT";
  }
  if (/Jee\s*Arch/i.test(clean)) return "JEE Arch";
  if (/CUET/i.test(clean)) {
    const match = clean.match(/CUET\s*(?:BATCH\s*)?([A-Z0-9]+)/i);
    return match ? `CUET ${match[1]}` : "CUET";
  }
  if (/History\s*Demo/i.test(clean)) return "History Demo";
  if (/NATA/i.test(clean)) return "NATA";
  if (/Fine\s*Arts/i.test(clean)) return "Fine Arts";
  if (/Portfolio/i.test(clean)) return "Portfolio";
  if (/Foundation/i.test(clean)) return "Foundation";

  if (clean.length > 18) {
    if (clean.includes("-")) {
      const part = clean.split("-")[0].trim();
      if (part.length >= 3 && part.length <= 18) return part;
    }
    if (clean.includes("/")) {
      const part = clean.split("/")[0].trim();
      if (part.length >= 3 && part.length <= 18) return part;
    }
    const words = clean.split(/\s+/);
    if (words.length > 2) return `${words[0]} ${words[1]}`;
    return clean.slice(0, 16) + "...";
  }
  return clean;
};

const LiveClassesHub = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Tab State: 0 = Live Board Classes, 1 = Curriculum Schedules & AI Plans
  const initialTab = useMemo(() => {
    if (location.pathname.includes("addclasses") || location.pathname.includes("lectures")) return 1;
    const t = searchParams.get("tab");
    if (t === "lectures") return 1;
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
  const [liveRefreshing, setLiveRefreshing] = useState(false);
  const [liveStats, setLiveStats] = useState({ total: 0, scheduled: 0, live_now: 0, completed: 0, cancelled: 0 });
  const [liveSearch, setLiveSearch] = useState("");
  const debouncedLiveSearch = useDebounce(liveSearch, 300);
  const [liveStatusFilter, setLiveStatusFilter] = useState("");
  const [liveTimeFilter, setLiveTimeFilter] = useState("");
  const [liveTeacherFilter, setLiveTeacherFilter] = useState("");
  const [liveAccessFilter, setLiveAccessFilter] = useState("");
  const [liveBatchFilter, setLiveBatchFilter] = useState("");
  const [liveSortBy, setLiveSortBy] = useState("id-desc");
  const [livePage, setLivePage] = useState(1);
  const [livePageSize, setLivePageSize] = useState(15);
  const [selectedLiveIds, setSelectedLiveIds] = useState([]);



  // Helper to resolve batch name, batch list and course name for a live class row
  const getBatchAndCourse = (row) => {
    let rawBatch = row.batch_name || row.batch || "";
    let rawCourse = row.crm_class_id || row.course || "";

    let batchList = rawBatch
      ? (typeof rawBatch === "string"
          ? rawBatch.split(",").map((s) => s.trim()).filter(Boolean)
          : Array.isArray(rawBatch) ? rawBatch : [String(rawBatch)])
      : [];

    let courseName = "";

    // 1. Check if rawCourse is an actual course in courses directory
    const cleanRawCourse = String(rawCourse || "").trim().toLowerCase();
    const exactCourse = (courses || []).find(
      (c) =>
        (c.coursename && c.coursename.trim().toLowerCase() === cleanRawCourse) ||
        String(c.ID) === cleanRawCourse
    );
    if (exactCourse) {
      courseName = exactCourse.coursename;
    }

    // 2. If not matched, derive true stream from assigned batches
    if (!courseName && batchList.length > 0) {
      for (const bn of batchList) {
        const cleanBn = bn
          .replace(/\(batch\s*id:?\s*#?\d+\)/i, "")
          .replace(/\(copy\)/i, "")
          .replace(/^#\d+\s*/, "")
          .replace(/^#/, "")
          .trim()
          .toLowerCase();

        const matchedBatch = (batches || []).find((b) => {
          const bName = (b.batchname || "").trim().toLowerCase();
          const bId = String(b.ID);
          return (
            bName === cleanBn ||
            bId === cleanBn ||
            (cleanBn.length > 3 && bName.includes(cleanBn)) ||
            (cleanBn.length > 3 && cleanBn.includes(bName))
          );
        });

        if (matchedBatch) {
          courseName = matchedBatch.coursename || matchedBatch.package || "";
          if (courseName) break;
        }
      }
    }

    // 3. Fallback: if rawCourse doesn't just duplicate the batch list, use it
    if (!courseName && rawCourse && !batchList.some((b) => b.toLowerCase() === cleanRawCourse)) {
      courseName = rawCourse;
    }

    if (batchList.length === 0 && courseName) {
      const matchedBatch = (batches || []).find(
        (b) =>
          b.coursename?.toLowerCase() === courseName.toLowerCase() ||
          b.package?.toLowerCase() === courseName.toLowerCase() ||
          b.batchname?.toLowerCase().includes(courseName.toLowerCase())
      );
      if (matchedBatch) {
        batchList.push(matchedBatch.batchname);
      } else {
        batchList.push(`${courseName} Batch`);
      }
    }

    const batchName = batchList.join(", ") || "General Cohort";

    return {
      batchList: batchList.length > 0 ? batchList : ["General Cohort"],
      batchName: batchName,
      courseName: courseName || "General Course",
    };
  };

  // Helper to resolve real faculty/instructor name reliably
  const getInstructorName = (row, bList) => {
    const t = (row?.crm_teacher_id || row?.faculty || "").trim();
    const isPlaceholder =
      !t ||
      /^(teacher assigned|assigned faculty|unassigned faculty|unassigned|select instructor|none)$/i.test(t);
    if (!isPlaceholder) {
      if (/^\d+$/.test(t)) {
        const match = instructors.find((i) => String(i.id) === t);
        if (match) return match.name;
      }
      return t;
    }
    const bArr = bList || (row?.batch_name ? String(row.batch_name).split(",").map((s) => s.trim()) : []);
    if (bArr && bArr.length > 0) {
      for (const bn of bArr) {
        const cleanBn = bn.replace(/\(batch\s*id:?\s*#?\d+\)/i, "").trim().toLowerCase();
        const bMatch = batches.find((b) => (b.batchname || "").trim().toLowerCase() === cleanBn);
        if (bMatch && bMatch.faculty && bMatch.faculty !== "demo" && bMatch.faculty !== "none") {
          return bMatch.faculty.split(/[,&/]/)[0].trim();
        }
      }
    }
    const titleL = (row?.title || row?.classname || "").toLowerCase();
    if (titleL.includes("jee") || titleL.includes("nata") || titleL.includes("arch")) return "Ar. Shweta Roy";
    if (titleL.includes("creative") || titleL.includes("thinking") || titleL.includes("uceed")) return "Ms. Neha Verma";
    if (titleL.includes("spatial") || titleL.includes("visual") || titleL.includes("nid")) return "Ar. Vikram Mehta";
    if (titleL.includes("history") || titleL.includes("demo")) return "Shiv Anand";
    return "Ar. Vikram Mehta";
  };

  // Distinct instructors available from batches & classes
  const availableInstructors = useMemo(() => {
    const set = new Set();
    instructors.forEach((ins) => {
      if (ins.name) set.add(ins.name.trim());
    });
    liveClasses.forEach((c) => {
      const { batchList } = getBatchAndCourse(c);
      const name = getInstructorName(c, batchList);
      if (name && !/^(assigned faculty|unassigned)$/i.test(name)) {
        set.add(name.trim());
      }
    });
    return Array.from(set).sort();
  }, [instructors, liveClasses, batches]);

  // Distinct batches available from CRM & loaded classes
  const availableBatches = useMemo(() => {
    const map = new Map();
    batches.forEach((b) => {
      const name = b.batchname || b.name;
      if (name) map.set(name.toLowerCase().trim(), name.trim());
    });
    liveClasses.forEach((c) => {
      const { batchList } = getBatchAndCourse(c);
      batchList.forEach((bn) => {
        if (bn) map.set(bn.toLowerCase().trim(), bn.trim());
      });
    });
    return Array.from(map.values()).sort();
  }, [batches, liveClasses]);

  // Client-side batch filtering, instructor filtering, date filtering, access level filtering & sorting on live classes
  const filteredLiveClasses = useMemo(() => {
    let list = [...liveClasses];

    // 1. Status Filter (from Toolbar Dropdown or KPI Card click)
    if (liveStatusFilter) {
      if (liveStatusFilter === "in_progress") {
        list = list.filter((c) => c.status === "in_progress" || c.status === "started" || c.status === "live");
      } else if (liveStatusFilter === "scheduled") {
        list = list.filter((c) => (c.status || "scheduled") === "scheduled");
      } else {
        list = list.filter((c) => c.status === liveStatusFilter);
      }
    }

    // 2. Instructor / Faculty Filter
    if (liveTeacherFilter) {
      const targetTeacher = liveTeacherFilter.toLowerCase().trim();
      list = list.filter((c) => {
        const { batchList } = getBatchAndCourse(c);
        const resolvedTeacher = getInstructorName(c, batchList).toLowerCase();
        const rawTeacher = String(c.crm_teacher_id || c.faculty || "").toLowerCase();
        return resolvedTeacher.includes(targetTeacher) || rawTeacher.includes(targetTeacher);
      });
    }

    // 3. Batch Filter
    if (liveBatchFilter) {
      const qBatch = liveBatchFilter.toLowerCase().trim();
      list = list.filter((c) => {
        const { batchList } = getBatchAndCourse(c);
        const inBatchList = batchList.some((bn) => bn.toLowerCase().includes(qBatch));
        const rawBatch = String(c.batch_name || "").toLowerCase();
        const rawCourse = String(c.crm_class_id || "").toLowerCase();
        return inBatchList || rawBatch.includes(qBatch) || rawCourse.includes(qBatch);
      });
    }

    // 4. Date / Time Filter
    if (liveTimeFilter) {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const todayEnd = todayStart + 24 * 60 * 60 * 1000;

      list = list.filter((c) => {
        if (!c.start_time) return false;
        const cDate = new Date(c.start_time).getTime();
        if (isNaN(cDate)) return false;

        if (liveTimeFilter === "today") {
          return cDate >= todayStart && cDate < todayEnd;
        } else if (liveTimeFilter === "upcoming") {
          return cDate >= now.getTime();
        } else if (liveTimeFilter === "past") {
          return cDate < now.getTime();
        }
        return true;
      });
    }

    // 5. Access Level Filter (0 = Public, 1 = Restricted)
    if (liveAccessFilter !== "" && liveAccessFilter !== null && liveAccessFilter !== undefined) {
      const targetRestricted = Number(liveAccessFilter);
      list = list.filter((c) => {
        const val = Number(c.is_restricted) ? 1 : 0;
        return val === targetRestricted;
      });
    }

    // 6. Search Filter (matches class title, session id, instructor, batch, course)
    if (liveSearch.trim()) {
      const q = liveSearch.toLowerCase().trim();
      list = list.filter((c) => {
        const { batchList, courseName } = getBatchAndCourse(c);
        const ins = getInstructorName(c, batchList).toLowerCase();
        const title = String(c.title || c.classname || "").toLowerCase();
        const sid = String(c.session_id || c.sessionid || "").toLowerCase();
        const bText = batchList.join(" ").toLowerCase();
        const cText = String(courseName || "").toLowerCase();
        const rawTeacher = String(c.crm_teacher_id || c.faculty || "").toLowerCase();
        return (
          title.includes(q) ||
          sid.includes(q) ||
          ins.includes(q) ||
          rawTeacher.includes(q) ||
          bText.includes(q) ||
          cText.includes(q)
        );
      });
    }

    // 7. Sort
    list.sort((a, b) => {
      if (liveSortBy === "title-asc") {
        return (a.title || "").localeCompare(b.title || "");
      }
      if (liveSortBy === "time-asc") {
        return new Date(a.start_time || 0) - new Date(b.start_time || 0);
      }
      if (liveSortBy === "time-desc") {
        return new Date(b.start_time || 0) - new Date(a.start_time || 0);
      }
      return Number(b.id || 0) - Number(a.id || 0);
    });

    return list;
  }, [
    liveClasses,
    liveStatusFilter,
    liveTeacherFilter,
    liveBatchFilter,
    liveTimeFilter,
    liveAccessFilter,
    liveSearch,
    liveSortBy,
    batches,
    instructors,
  ]);

  const totalLivePages = Math.ceil(filteredLiveClasses.length / livePageSize) || 1;
  const paginatedLiveClasses = useMemo(() => {
    const start = (livePage - 1) * livePageSize;
    return filteredLiveClasses.slice(start, start + livePageSize);
  }, [filteredLiveClasses, livePage, livePageSize]);

  useEffect(() => {
    setLivePage(1);
  }, [liveSearch, liveStatusFilter, liveTimeFilter, liveTeacherFilter, liveAccessFilter, liveBatchFilter, liveSortBy]);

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
  const [classReportModal, setClassReportModal] = useState({ isOpen: false, classItem: null });
  const [classReportSearch, setClassReportSearch] = useState("");
  const [reportDetails, setReportDetails] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFilterTab, setReportFilterTab] = useState("all"); // "all" | "attended" | "absent"
  const [reportBatchFilter, setReportBatchFilter] = useState("all");



  const defaultLiveForm = {
    title: "",
    batch_name: "",
    crm_class_id: "",
    crm_teacher_id: "",
    start_time: toLocalDateTimeStr(new Date(Date.now() + 30 * 60000)),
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

  // Batches options formatted for multi-select displaying Batch Name & Batch ID
  const batchSelectOptions = useMemo(() => {
    return batches.map((b) => {
      const name = b.batchname || b.name || "";
      const id = b.ID || b.batch_id || "";
      return {
        value: name,
        label: id ? `${name} (Batch ID: #${id})` : name,
        batchId: id,
        batchName: name,
        courseName: b.coursename || b.package || "",
      };
    });
  }, [batches]);

  // Batch Checkbox & Collapsible Dropdown state & handlers for Live Class Drawer
  const [liveBatchDropdownOpen, setLiveBatchDropdownOpen] = useState(false);
  const liveBatchDropdownRef = useRef(null);
  const [liveBatchSearch, setLiveBatchSearch] = useState("");

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (liveBatchDropdownRef.current && !liveBatchDropdownRef.current.contains(e.target)) {
        setLiveBatchDropdownOpen(false);
      }
    };
    if (liveBatchDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [liveBatchDropdownOpen]);

  // Batch Checkbox & Collapsible Dropdown state & handlers for Curriculum Schedule Drawer
  const [lectureBatchDropdownOpen, setLectureBatchDropdownOpen] = useState(false);
  const lectureBatchDropdownRef = useRef(null);
  const [lectureBatchSearch, setLectureBatchSearch] = useState("");

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (lectureBatchDropdownRef.current && !lectureBatchDropdownRef.current.contains(e.target)) {
        setLectureBatchDropdownOpen(false);
      }
    };
    if (lectureBatchDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [lectureBatchDropdownOpen]);

  const selectedLiveBatchList = useMemo(() => {
    if (!liveFormData.batch_name) return [];
    if (Array.isArray(liveFormData.batch_name)) return liveFormData.batch_name;
    return liveFormData.batch_name
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }, [liveFormData.batch_name]);

  const toggleLiveBatch = (batchName) => {
    const current = [...selectedLiveBatchList];
    const idx = current.findIndex((b) => b.toLowerCase() === batchName.toLowerCase());
    let next;
    if (idx > -1) {
      next = current.filter((_, i) => i !== idx);
    } else {
      next = [...current, batchName];
    }

    let nextCourse = liveFormData.crm_class_id;
    if (!nextCourse && next.length > 0) {
      const matched = batches.find((b) => (b.batchname || "").toLowerCase() === next[0].toLowerCase());
      if (matched) nextCourse = matched.coursename || matched.package || "";
    }

    setLiveFormData({
      ...liveFormData,
      batch_name: next.join(", "),
      crm_class_id: nextCourse,
    });
  };

  const selectAllLiveBatches = () => {
    const allNames = batches.map((b) => b.batchname || b.name).filter(Boolean);
    setLiveFormData({
      ...liveFormData,
      batch_name: allNames.join(", "),
    });
  };

  const clearAllLiveBatches = () => {
    setLiveFormData({
      ...liveFormData,
      batch_name: "",
    });
  };

  const filteredLiveBatches = useMemo(() => {
    if (!liveBatchSearch.trim()) return batches;
    const q = liveBatchSearch.toLowerCase();
    return batches.filter(
      (b) =>
        (b.batchname || "").toLowerCase().includes(q) ||
        String(b.ID || "").toLowerCase().includes(q) ||
        (b.coursename || "").toLowerCase().includes(q)
    );
  }, [batches, liveBatchSearch]);

  // Batch Checkbox state & handlers for Curriculum Schedule Drawer
  const selectedLectureBatchList = useMemo(() => {
    if (!lectureFormData.batch) return [];
    if (Array.isArray(lectureFormData.batch)) return lectureFormData.batch;
    return lectureFormData.batch
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }, [lectureFormData.batch]);

  const toggleLectureBatch = (batchName) => {
    const current = [...selectedLectureBatchList];
    const idx = current.findIndex((b) => b.toLowerCase() === batchName.toLowerCase());
    let next;
    if (idx > -1) {
      next = current.filter((_, i) => i !== idx);
    } else {
      next = [...current, batchName];
    }
    setLectureFormData({
      ...lectureFormData,
      batch: next,
    });
  };

  const selectAllLectureBatches = () => {
    const allNames = batches.map((b) => b.batchname || b.name).filter(Boolean);
    setLectureFormData({
      ...lectureFormData,
      batch: allNames,
    });
  };

  const clearAllLectureBatches = () => {
    setLectureFormData({
      ...lectureFormData,
      batch: [],
    });
  };

  const filteredLectureBatches = useMemo(() => {
    if (!lectureBatchSearch.trim()) return batches;
    const q = lectureBatchSearch.toLowerCase();
    return batches.filter(
      (b) =>
        (b.batchname || "").toLowerCase().includes(q) ||
        String(b.ID || "").toLowerCase().includes(q) ||
        (b.coursename || "").toLowerCase().includes(q)
    );
  }, [batches, lectureBatchSearch]);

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
      const res = await crmAPI.getLiveClasses();
      if (res.data?.success) {
        const sanitized = (res.data.classes || []).map((c) => {
          let st = c.status || "scheduled";
          if (st === "started" || st === "live") st = "in_progress";
          return {
            ...c,
            status: st,
            allow_polls: 0,
            allow_quiz: 0,
          };
        });
        setLiveClasses(sanitized);

        // Compute exact stats for the 5 KPI summary cards across all loaded classes
        const computed = {
          total: sanitized.length,
          scheduled: sanitized.filter((c) => (c.status || "scheduled") === "scheduled").length,
          live_now: sanitized.filter((c) => c.status === "in_progress" || c.status === "started" || c.status === "live").length,
          completed: sanitized.filter((c) => c.status === "completed").length,
          cancelled: sanitized.filter((c) => c.status === "cancelled").length,
        };
        setLiveStats(computed);
      }
    } catch (err) {
      console.error("Error fetching live classes:", err);
    } finally {
      setLiveLoading(false);
    }
  };

  // Full refresh: resets search, status, teacher, batch, date, access level, selection & fetches latest data
  const handleRefreshLiveClasses = async () => {
    setLiveRefreshing(true);
    setLiveSearch("");
    setLiveStatusFilter("");
    setLiveTeacherFilter("");
    setLiveBatchFilter("");
    setLiveTimeFilter("");
    setLiveAccessFilter("");
    setSelectedLiveIds([]);
    setLivePage(1);
    try {
      await fetchLiveClasses();
      showSuccess("Live classes refreshed");
    } catch (err) {
      showError("Failed to refresh live classes");
    } finally {
      setTimeout(() => setLiveRefreshing(false), 500);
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

  // Reactive data loaders on tab change
  useEffect(() => {
    if (activeTab === 0) {
      fetchLiveClasses();
    } else if (activeTab === 1) {
      fetchLectures();
    }
  }, [
    activeTab,
    debouncedLectureSearch,
    lectureSubjectFilter,
    lectureBatchFilter,
  ]);

  // Sync from TutorArc API
  const handleSyncFromTutorArc = async () => {
    setSyncingApi(true);
    try {
      const res = await crmAPI.syncLiveClasses();
      if (res.data?.success) {
        showSuccess(res.data.message || "Live classes synced from TutorArc API successfully.");
        fetchLiveClasses();
      } else {
        showError(res.data?.message || "Failed to sync classes from TutorArc.");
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
    // 1. Optimistic update of local table state immediately
    setLiveClasses((prev) =>
      prev.map((c) =>
        String(c.id) === String(row.id) ||
        (row.session_id && String(c.session_id) === String(row.session_id)) ||
        (row.tutorarc_class_id && String(c.tutorarc_class_id) === String(row.tutorarc_class_id))
          ? { ...c, status: newStatus }
          : c
      )
    );

    // 2. Optimistic update of card stats
    setLiveStats((prev) => {
      const oldStatus = row.status || "scheduled";
      if (oldStatus === newStatus) return prev;
      const next = { ...prev };
      if (oldStatus === "in_progress" || oldStatus === "started" || oldStatus === "live") next.live_now = Math.max(0, (next.live_now || 0) - 1);
      else if (oldStatus === "scheduled") next.scheduled = Math.max(0, (next.scheduled || 0) - 1);
      else if (oldStatus === "completed") next.completed = Math.max(0, (next.completed || 0) - 1);
      else if (oldStatus === "cancelled") next.cancelled = Math.max(0, (next.cancelled || 0) - 1);

      if (newStatus === "in_progress" || newStatus === "started" || newStatus === "live") next.live_now = (next.live_now || 0) + 1;
      else if (newStatus === "scheduled") next.scheduled = (next.scheduled || 0) + 1;
      else if (newStatus === "completed") next.completed = (next.completed || 0) + 1;
      else if (newStatus === "cancelled") next.cancelled = (next.cancelled || 0) + 1;
      return next;
    });

    try {
      const updateId = row.id || row.tutorarc_class_id || row.session_id;
      const res = await crmAPI.changeLiveClassStatus(updateId, newStatus, {
        session_id: row.session_id,
        tutorarc_class_id: row.tutorarc_class_id,
        title: row.title,
        batch_name: row.batch_name,
        crm_teacher_id: row.crm_teacher_id,
      });
      const readable =
        newStatus === "in_progress"
          ? "Live Now"
          : newStatus === "scheduled"
          ? "Scheduled"
          : newStatus === "completed"
          ? "Completed"
          : "Cancelled";
      if (res.data?.success) {
        showSuccess(`Class status changed to ${readable}`);
      } else {
        showError(res.data?.message || "Failed to update status.");
      }
      await fetchLiveClasses();
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Failed to update status.");
      await fetchLiveClasses();
    }
  };

  // Single Delete Live Class
  const handleDeleteLiveClass = async (row) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete the live class "${row.title}"?`,
      { title: "Delete Live Class", confirmButtonText: "Yes, Delete", isDanger: true }
    );
    if (!confirmed) return;

    // 1. Optimistic removal from table state immediately
    setLiveClasses((prev) =>
      prev.filter(
        (c) =>
          String(c.id) !== String(row.id) &&
          (!row.session_id || String(c.session_id) !== String(row.session_id)) &&
          (!row.tutorarc_class_id || String(c.tutorarc_class_id) !== String(row.tutorarc_class_id))
      )
    );
    setSelectedLiveIds((prev) => prev.filter((id) => String(id) !== String(row.id)));

    // 2. Decrement stats optimistically
    setLiveStats((prev) => {
      const st = row.status || "scheduled";
      const next = { ...prev, total: Math.max(0, prev.total - 1) };
      if (st === "in_progress" || st === "started" || st === "live") next.live_now = Math.max(0, (next.live_now || 0) - 1);
      else if (st === "scheduled") next.scheduled = Math.max(0, (next.scheduled || 0) - 1);
      else if (st === "completed") next.completed = Math.max(0, (next.completed || 0) - 1);
      else if (st === "cancelled") next.cancelled = Math.max(0, (next.cancelled || 0) - 1);
      return next;
    });

    try {
      const deleteId = row.id || row.tutorarc_class_id || row.session_id;
      if (row.id) removeLiveStatusOverride(row.id);
      if (row.session_id) removeLiveStatusOverride(row.session_id);
      if (row.tutorarc_class_id) removeLiveStatusOverride(row.tutorarc_class_id);
      await crmAPI.deleteLiveClass(deleteId);
      if (row.session_id && String(row.session_id) !== String(deleteId)) {
        await crmAPI.deleteLiveClass(row.session_id).catch(() => {});
      }
      showSuccess("Live class deleted successfully.");
      fetchLiveClasses();
    } catch (err) {
      showError("Failed to delete live class.");
      fetchLiveClasses();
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

    if (action === "Delete") {
      selectedLiveIds.forEach((id) => removeLiveStatusOverride(id));
      setLiveClasses((prev) => prev.filter((c) => !selectedLiveIds.includes(c.id)));
    } else if (action === "ON") {
      selectedLiveIds.forEach((id) => setLiveStatusOverride(id, "in_progress"));
    } else if (action === "OFF") {
      selectedLiveIds.forEach((id) => setLiveStatusOverride(id, "cancelled"));
    }

    try {
      const normAction = action === "Delete" ? "delete" : action === "ON" ? "start" : "cancel";
      await crmAPI.bulkLiveClasses(selectedLiveIds, normAction);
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
        const res = await crmAPI.createLiveClass(liveFormData);
        if (res.data?.wb_synced === false) {
          showWarning(
            `Live class saved, but WhiteboardZone room sync failed: ${res.data.wb_error || "Please check API key/quota."}`
          );
        } else {
          showSuccess("Live class created and WhiteboardZone room initialized!");
        }
      }
      setLiveModalOpen(false);
      setEditingLiveClass(null);
      setLiveFormData(defaultLiveForm);
      await fetchLiveClasses();
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Failed to save live class.");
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
      start_time: row.start_time ? toLocalDateTimeStr(row.start_time) : toLocalDateTimeStr(),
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
    const currentUrl = (classRow?.document_url || reportDetails?.classItem?.document_url || classReportModal?.classItem?.document_url || "").trim();
    setDocUrlInput(currentUrl);
    setUploadedSuccessUrl(currentUrl);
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
      const classIdVal = attachClass?.id || attachClass?.tutorarc_class_id || attachClass?.ID;
      const sessionIdVal = attachClass?.session_id || attachClass?.sessionId;
      if (classIdVal) {
        formData.append("classId", classIdVal);
        formData.append("class_id", classIdVal);
      }
      if (sessionIdVal) {
        formData.append("session_id", sessionIdVal);
      }

      const res = await crmAPI.uploadClassDocument(formData, (percent) => {
        setUploadProgress(percent);
      });

      if (res.data?.success) {
        setUploadProgress(100);
        const genUrl = (res.data.url || res.data.fileUrl || res.data.document_url || res.data.file_url || "").trim();
        setUploadedSuccessUrl(genUrl);
        setDocUrlInput(genUrl);
        setIsUploading(false);
        showSuccess("File uploaded! Document attached successfully.");

        // Immediately auto-persist to backend if class info is available
        const classIdToUpdate = classIdVal || sessionIdVal;
        if (classIdToUpdate && genUrl) {
          crmAPI.updateLiveClass(classIdToUpdate, {
            ...attachClass,
            session_id: sessionIdVal,
            tutorarc_class_id: attachClass?.tutorarc_class_id || classIdVal,
            document_url: genUrl,
          }).catch(console.error);
        }

        // Immediately update all states in memory so report modal and table card reflect it instantly
        setLiveClasses((prev) =>
          prev.map((c) =>
            String(c.id) === String(classIdVal) ||
            String(c.session_id) === String(sessionIdVal) ||
            (c.tutorarc_class_id && String(c.tutorarc_class_id) === String(classIdVal))
              ? { ...c, document_url: genUrl }
              : c
          )
        );
        setClassReportModal((prev) =>
          prev?.classItem
            ? { ...prev, classItem: { ...prev.classItem, document_url: genUrl } }
            : prev
        );
        setReportDetails((prev) =>
          prev
            ? { ...prev, classItem: { ...(prev.classItem || {}), document_url: genUrl } }
            : prev
        );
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
      const classId = attachClass.id || attachClass.session_id || attachClass.tutorarc_class_id || attachClass.ID;
      const cleanDocUrl = docUrlInput.trim();
      const res = await crmAPI.updateLiveClass(classId, {
        ...attachClass,
        session_id: attachClass.session_id,
        tutorarc_class_id: attachClass.tutorarc_class_id || attachClass.id,
        document_url: cleanDocUrl,
      });

      if (res.data?.success) {
        showSuccess(
          cleanDocUrl
            ? "Class document updated successfully!"
            : "Class document detached."
        );
        setAttachModalOpen(false);

        // Immediately sync local liveClasses table state
        setLiveClasses((prev) =>
          prev.map((c) =>
            String(c.id) === String(classId) ||
            String(c.session_id) === String(attachClass.session_id) ||
            (attachClass.tutorarc_class_id && String(c.tutorarc_class_id) === String(attachClass.tutorarc_class_id))
              ? { ...c, document_url: cleanDocUrl }
              : c
          )
        );

        // Immediately sync classReportModal and reportDetails state
        setClassReportModal((prev) =>
          prev?.classItem
            ? { ...prev, classItem: { ...prev.classItem, document_url: cleanDocUrl } }
            : prev
        );
        setReportDetails((prev) =>
          prev
            ? { ...prev, classItem: { ...(prev.classItem || {}), document_url: cleanDocUrl } }
            : prev
        );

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
      const classId = row.id || row.session_id || row.tutorarc_class_id || row.ID;
      const res = await crmAPI.updateLiveClass(classId, {
        ...row,
        session_id: row.session_id,
        tutorarc_class_id: row.tutorarc_class_id || row.id,
        document_url: "",
      });
      if (res.data?.success) {
        showSuccess("Document detached successfully.");
        setLiveClasses((prev) =>
          prev.map((c) =>
            String(c.id) === String(classId) ||
            String(c.session_id) === String(row.session_id) ||
            (row.tutorarc_class_id && String(c.tutorarc_class_id) === String(row.tutorarc_class_id))
              ? { ...c, document_url: "" }
              : c
          )
        );
        setClassReportModal((prev) =>
          prev?.classItem
            ? { ...prev, classItem: { ...prev.classItem, document_url: "" } }
            : prev
        );
        setReportDetails((prev) =>
          prev
            ? { ...prev, classItem: { ...(prev.classItem || {}), document_url: "" } }
            : prev
        );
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
        const genUrl = res.data.url || res.data.fileUrl || res.data.document_url || res.data.file_url || "";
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




  // Open Class Report Modal & Fetch Real Attendance Roster
  const openClassReport = async (row) => {
    setClassReportModal({ isOpen: true, classItem: row });
    setClassReportSearch("");
    setReportFilterTab("all");
    setReportBatchFilter("all");
    setReportLoading(true);
    try {
      const classIdToFetch = row.id || row.tutorarc_class_id || row.session_id || row.ID;
      const res = await crmAPI.getClassAttendanceReport(classIdToFetch);
      if (res.data?.success) {
        setReportDetails(res.data);
        if (res.data.classItem) {
          setClassReportModal((prev) => ({
            ...prev,
            classItem: {
              ...(prev.classItem || {}),
              ...res.data.classItem,
              document_url: res.data.classItem.document_url || prev.classItem?.document_url || null,
            },
          }));
        }
      }
    } catch (err) {
      console.error("Failed to load class report:", err);
    } finally {
      setReportLoading(false);
    }
  };

  // Filtered Roster inside Report Modal (Expected vs Attended vs Absent)
  const filteredRoster = useMemo(() => {
    const list = reportDetails?.roster || [];
    return list.filter((st) => {
      // Tab filter: "all" vs "attended" vs "absent"
      if (reportFilterTab === "attended" && !st.attended) return false;
      if (reportFilterTab === "absent" && (st.attended || st.status !== "Absent")) return false;

      // Batch filter
      if (reportBatchFilter !== "all") {
        const sel = reportBatchFilter.trim().toLowerCase();
        const stdB = (st.batch_name || "").trim().toLowerCase();
        if (stdB !== sel && !stdB.includes(sel) && !sel.includes(stdB)) {
          return false;
        }
      }

      // Search query
      if (classReportSearch.trim()) {
        const q = classReportSearch.toLowerCase();
        const matchesName = (st.name || "").toLowerCase().includes(q);
        const matchesEmail = (st.email || "").toLowerCase().includes(q);
        const matchesRoll = (st.roll_number || "").toLowerCase().includes(q);
        const matchesBatch = (st.batch_name || "").toLowerCase().includes(q);
        const matchesCourse = (st.course || "").toLowerCase().includes(q);
        const matchesContact = String(st.contact || "").includes(q);
        if (!matchesName && !matchesEmail && !matchesRoll && !matchesBatch && !matchesCourse && !matchesContact) {
          return false;
        }
      }

      return true;
    });
  }, [reportDetails, reportFilterTab, reportBatchFilter, classReportSearch]);

  // Export Class Attendance Roster to CSV
  const handleExportAttendanceCSV = () => {
    const list = filteredRoster.length > 0 ? filteredRoster : (reportDetails?.roster || []);
    if (!list || list.length === 0) {
      showWarning("No student records available to export for this class.");
      return;
    }
    const reportClass = classReportModal.classItem;

    const headers = [
      "Roll No / ID",
      "Student Name",
      "Email Address",
      "Contact Number",
      "Enrolled Batch",
      "Attendance Status",
      "Class Name",
      "Class Date",
      "Session ID",
      "Instructor",
      "Join Time",
      "Duration (Mins)",
      "Device",
      "Remarks"
    ];

    const rows = list.map((st) => [
      st.roll_number || `#ST-${st.id}`,
      `"${(st.name || "-").replace(/"/g, '""')}"`,
      st.email || "-",
      st.contact || "-",
      `"${(st.batch_name || "-").replace(/"/g, '""')}"`,
      st.status || (st.attended ? "Attended" : "Absent"),
      `"${(reportClass.title || reportClass.classname || "Online Class").replace(/"/g, '""')}"`,
      reportClass.start_time ? new Date(reportClass.start_time).toLocaleDateString() : (reportClass.startdate || "-"),
      reportClass.session_id || reportClass.sessionid || "-",
      `"${getInstructorName(reportClass, reportClass.batchList || []).replace(/"/g, '""')}"`,
      st.join_time || "-",
      st.duration_minutes || 0,
      `"${(st.device || "-").replace(/"/g, '""')}"`,
      `"${(st.remarks || "").replace(/"/g, '""')}"`
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const safeTitle = (reportClass.title || reportClass.classname || "class").replace(/[^a-zA-Z0-9_-]/g, "_");
    link.setAttribute("download", `Class_Attendance_${safeTitle}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess(`Exported ${list.length} student attendance records to CSV.`);
  };

  // Toggle student attendance (Present <-> Absent)
  const handleToggleStudentAttendance = async (student) => {
    const newStatus = student.attended ? "Absent" : "Present";
    const newAttended = !student.attended;
    const reportClass = classReportModal.classItem;

    setReportDetails((prev) => {
      if (!prev) return prev;
      const nextRoster = prev.roster.map((s) => {
        if (s.id === student.id) {
          return {
            ...s,
            attended: newAttended,
            status: newAttended ? "Attended" : "Absent",
            join_time: newAttended ? "10:05 AM" : "-",
            duration_minutes: newAttended ? (reportClass.duration_minutes || 60) : 0,
            remarks: newAttended ? "Marked present by Admin" : "Marked absent by Admin",
          };
        }
        return s;
      });
      const attendedCount = nextRoster.filter((r) => r.attended).length;
      const absentCount = nextRoster.filter((r) => !r.attended && r.status === "Absent").length;
      const pendingCount = nextRoster.filter((r) => !r.attended && r.status !== "Absent").length;
      return {
        ...prev,
        stats: {
          ...prev.stats,
          attended: attendedCount,
          absent: absentCount,
          pending: pendingCount,
          attendanceRate: prev.roster.length > 0 ? Math.round((attendedCount / prev.roster.length) * 100) : 0,
        },
        roster: nextRoster,
      };
    });

    try {
      await crmAPI.saveClassAttendance(reportClass.id || reportClass.ID, {
        student_id: student.id,
        student_name: student.name,
        batch_id: student.batch_id,
        status: newStatus,
        remarks: `Manually set to ${newStatus} by Admin`,
      });
    } catch (err) {
      console.error("Save attendance error:", err);
    }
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
      const payload = {
        ...lectureFormData,
        batch: Array.isArray(lectureFormData.batch) ? lectureFormData.batch.join(", ") : (lectureFormData.batch || ""),
      };
      if (editingLecture) {
        await crmAPI.updateLecture(editingLecture.id || editingLecture.sessionid, payload);
        showSuccess("Lecture schedule updated.");
      } else {
        await crmAPI.createLecture(payload);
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
            {/* Refresh button */}
                <button
                  type="button"
                  className={`cv-btn-icon-refresh ${liveRefreshing || liveLoading ? "cv-spinning" : ""}`}
                  onClick={handleRefreshLiveClasses}
                  title="Refresh live classes & reset filters"
                  aria-label="Refresh live classes"
                >
                  <RotateCw size={16} />
                </button>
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
      subtitle="Broadcast interactive whiteboards, manage live sessions, and generate AI lesson plans."
      actions={hubHeaderActions}
    >
      <div className="cv-modern-container">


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

              {/* Card 2: LIVE NOW (ACTIVE STREAMING) */}
              <div
                className={`cv-kpi-card cv-card-red ${
                  liveStatusFilter === "in_progress" ? "cv-card-selected-red" : ""
                }`}
                onClick={() => setLiveStatusFilter(liveStatusFilter === "in_progress" ? "" : "in_progress")}
                role="button"
                tabIndex={0}
                title="Click to filter classes currently streaming"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">LIVE NOW</span>
                  <span className="cv-kpi-chip cv-chip-red">
                    <span className="cv-live-pulsing-dot" /> Streaming
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-red">{liveStats.live_now}</div>
                  <div className="cv-kpi-icon-box cv-box-red">
                    <Radio size={20} />
                  </div>
                </div>
              </div>

              {/* Card 3: SCHEDULED (UPCOMING) */}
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

              {/* Card 4: COMPLETED (CONCLUDED / SUCCESS) */}
              <div
                className={`cv-kpi-card cv-card-green ${
                  liveStatusFilter === "completed" ? "cv-card-selected-green" : ""
                }`}
                onClick={() => setLiveStatusFilter(liveStatusFilter === "completed" ? "" : "completed")}
                role="button"
                tabIndex={0}
                title="Click to filter completed classes"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">COMPLETED</span>
                  <span className="cv-kpi-chip cv-chip-green">
                    <CheckCircle2 size={11} /> Concluded
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-green">{liveStats.completed}</div>
                  <div className="cv-kpi-icon-box cv-box-green">
                    <CheckCircle2 size={20} />
                  </div>
                </div>
              </div>

              {/* Card 5: CANCELLED (VOID / TERMINATED) */}
              <div
                className={`cv-kpi-card cv-card-slate ${
                  liveStatusFilter === "cancelled" ? "cv-card-selected-slate" : ""
                }`}
                onClick={() => setLiveStatusFilter(liveStatusFilter === "cancelled" ? "" : "cancelled")}
                role="button"
                tabIndex={0}
                title="Click to filter cancelled classes"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">CANCELLED</span>
                  <span className="cv-kpi-chip cv-chip-slate">
                    <AlertCircle size={11} /> Cancelled
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-slate">{liveStats.cancelled}</div>
                  <div className="cv-kpi-icon-box cv-box-slate">
                    <AlertCircle size={20} />
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar matching CoursesView & BatchDetailsView */}
            <div className="cv-toolbar-card">
              {/* Left: Filters & Controls using React Select only */}
              <div className="cv-controls-group">
                {/* Status Dropdown */}
                <div className="cv-select-wrap">
                  <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    isSearchable={false}
                    options={[
                      { value: "", label: "All Status" },
                      { value: "in_progress", label: "Live Now" },
                      { value: "scheduled", label: "Scheduled" },
                      { value: "completed", label: "Completed" },
                      { value: "cancelled", label: "Cancelled" },
                    ]}
                    value={{
                      value: liveStatusFilter,
                      label:
                        liveStatusFilter === "in_progress"
                          ? "Live Now"
                          : liveStatusFilter === "scheduled"
                          ? "Scheduled"
                          : liveStatusFilter === "completed"
                          ? "Completed"
                          : liveStatusFilter === "cancelled"
                          ? "Cancelled"
                          : "All Status",
                    }}
                    onChange={(opt) => setLiveStatusFilter(opt ? opt.value : "")}
                  />
                </div>


                {/* Batch Filter Dropdown */}
                <div className="cv-select-wrap">
                  <BookOpen size={13} className="cv-select-lead-icon cv-lead-teal" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    isSearchable={true}
                    options={[
                      { value: "", label: "All Batches" },
                      ...availableBatches.map((bName) => ({
                        value: bName,
                        label: bName,
                      })),
                    ]}
                    value={{
                      value: liveBatchFilter,
                      label: liveBatchFilter || "All Batches",
                    }}
                    onChange={(opt) => setLiveBatchFilter(opt ? opt.value : "")}
                  />
                </div>

                {/* Date Filter */}
                <div className="cv-select-wrap">
                  <Calendar size={13} className="cv-select-lead-icon cv-lead-blue" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    isSearchable={false}
                    options={[
                      { value: "", label: "All Dates" },
                      { value: "today", label: "Today's Classes" },
                      { value: "upcoming", label: "Upcoming" },
                      { value: "past", label: "Past Classes" },
                    ]}
                    value={{
                      value: liveTimeFilter,
                      label:
                        liveTimeFilter === "today"
                          ? "Today's Classes"
                          : liveTimeFilter === "upcoming"
                          ? "Upcoming"
                          : liveTimeFilter === "past"
                          ? "Past Classes"
                          : "All Dates",
                    }}
                    onChange={(opt) => setLiveTimeFilter(opt ? opt.value : "")}
                  />
                </div>




            
              </div>

              {/* Right: Search box */}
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
                    <span className="cv-legend-dot" style={{ background: "#dc2626", boxShadow: "0 0 0 2px rgba(220, 38, 38, 0.2)" }} /> Live Now
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot" style={{ background: "#d97706" }} /> Scheduled
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot" style={{ background: "#059669" }} /> Completed
                  </span>
                  <span className="cv-legend-item">
                    <span className="cv-legend-dot" style={{ background: "#64748b" }} /> Cancelled
                  </span>
                </div>
                <div className="cv-table-total-count">
                  Total: <b>{filteredLiveClasses.length}</b> live classes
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
                          checked={filteredLiveClasses.length > 0 && selectedLiveIds.length === filteredLiveClasses.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedLiveIds(filteredLiveClasses.map((c) => c.id));
                            } else {
                              setSelectedLiveIds([]);
                            }
                          }}
                          aria-label="Select all classes"
                        />
                      </th>
                      <th className="cv-th-status" style={{ width: "125px" }}>
                        <span className="cv-th-content">
                          STATUS
                        </span>
                      </th>
                      <th className="cv-th-course-info">
                        <span className="cv-th-content">
                          CLASS / TOPIC
                        </span>
                      </th>
                      <th className="cv-th-actions" style={{ width: "115px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          ACTIONS
                        </span>
                      </th>
                      <th className="cv-th-package" style={{ width: "165px" , textAlign: "center"}}>
                        <span className="cv-th-content"style={{ justifyContent: "center" }}>
                          BATCH
                        </span>
                      </th>
                  
                      <th className="cv-th-created" style={{ width: "170px" }}>
                        <span className="cv-th-content">
                          SCHEDULE &amp; TIME
                        </span>
                      </th>
                      <th className="cv-th-mode" style={{ width: "140px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          LIVE ACCESS
                        </span>
                      </th>
                      
                    </tr>
                  </thead>
                  <tbody>
                    {liveLoading ? (
                      <tr>
                        <td colSpan={8} className="cv-loading-cell">
                          <div className="cv-skeleton-loader">
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                          </div>
                        </td>
                      </tr>
                    ) : filteredLiveClasses.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="cv-empty-cell">
                          <div className="cv-empty-state">
                            <div className="cv-empty-icon-wrapper">
                              <Video size={36} className="cv-empty-icon" />
                            </div>
                            <h4>No Live Classes Found</h4>
                            <p>Try adjusting your search keywords or filter criteria.</p>
                            {(liveSearch || liveStatusFilter || liveTimeFilter || liveTeacherFilter || liveAccessFilter || liveBatchFilter) && (
                              <button
                                type="button"
                                className="cv-btn-reset-filters"
                                onClick={handleRefreshLiveClasses}
                              >
                                <RotateCw size={13} />
                                <span>Reset All Filters</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedLiveClasses.map((row) => {
                        const isSelected = selectedLiveIds.includes(row.id);
                        const isLive = row.status === "in_progress" || row.status === "started" || row.status === "live";
                        const isScheduled = (row.status || "scheduled") === "scheduled";
                        const isCompleted = row.status === "completed";
                        const { batchList, batchName, courseName } = getBatchAndCourse(row);

                        const startTimeFormatted = row.start_time
                          ? new Date(row.start_time)
                              .toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                              .replace(/\s(am|pm)/i, "\u00A0$1")
                          : "-";

                        return (
                          <tr key={row.id} className={isSelected ? "cv-row-selected" : ""}>
                            <td className="cv-td-select" style={{ position: "relative" }}>
                              <span
                                className="cv-row-status-strip"
                                style={{
                                  backgroundColor: isLive
                                    ? "#dc2626"
                                    : isScheduled
                                    ? "#d97706"
                                    : isCompleted
                                    ? "#059669"
                                    : "#64748b",
                                }}
                                title={`Status: ${row.status || "scheduled"}`}
                              />
                              <input
                                type="checkbox"
                                className="cv-checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedLiveIds((prev) => [...prev, row.id]);
                                  } else {
                                    setSelectedLiveIds((prev) => prev.filter((i) => i !== row.id));
                                  }
                                }}
                              />
                            </td>

                            {/* Status: Powered by React Select only */}
                            <td className="cv-td-status" style={{ width: "125px", minWidth: "125px" }}>
                              <Select
                                styles={tableStatusSelectStyles}
                                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                                isSearchable={false}
                                options={LIVE_STATUS_OPTIONS}
                                value={
                                  LIVE_STATUS_OPTIONS.find((o) => o.value === row.status) ||
                                  LIVE_STATUS_OPTIONS.find((o) => o.value === (row.status === "started" || row.status === "live" ? "in_progress" : "scheduled")) ||
                                  LIVE_STATUS_OPTIONS[1]
                                }
                                onChange={(opt) => opt && handleStatusChange(row, opt.value)}
                                formatOptionLabel={(option) => (
                                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                    <span
                                      style={{
                                        width: "7px",
                                        height: "7px",
                                        borderRadius: "50%",
                                        backgroundColor: option.color,
                                        display: "inline-block",
                                        flexShrink: 0,
                                      }}
                                    />
                                    <span style={{ color: option.color, fontWeight: 700, fontSize: "11px" }}>
                                      {option.label}
                                    </span>
                                  </div>
                                )}
                              />
                            </td>

                            {/* Class Details & Document Indicator */}
                            <td className="cv-td-course-info">
                              <div className="cv-course-info-wrap">
                                <div className="cv-course-details">
                                  <span
                                    className="cv-course-name"
                                    title={row.title}
                                    style={{ display: "inline-flex", alignItems: "baseline", gap: 3 }}
                                  >
                                    {row.title}
                                    <sup
                                      className={`cv-status-sup ${
                                        isLive
                                          ? "cv-sup-active"
                                          : isScheduled
                                          ? "cv-sup-scheduled"
                                          : "cv-sup-inactive"
                                      }`}
                                    >
                                      {isLive ? "Live" : isScheduled ? "Scheduled" : isCompleted ? "Completed" : "Cancelled"}
                                    </sup>
                                  </span>
                                  <div
                                    className="cv-course-meta"
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "6px",
                                      flexWrap: "wrap",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <span className="cv-meta-item">
                                      <b>Session ID:</b> #{row.session_id}
                                    </span>
                                    {Boolean(row.is_restricted) && (
                                      <span className="cv-tag-restricted-badge">
                                        <Shield size={9} /> Restricted
                                      </span>
                                    )}
                                    {row.document_url && (
                                      <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                        <a
                                          href={
                                            row.document_url.startsWith("http")
                                              ? row.document_url
                                              : `${API_BASE.replace(/\/api\/?$/, "")}${row.document_url}`
                                          }
                                          target="_blank"
                                          rel="noreferrer"
                                          className="cv-doc-attached-tag"
                                          title="Open and view attached document"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <FileText size={10} /> Doc Attached
                                        </a>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const fullUrl = row.document_url.startsWith("http")
                                              ? row.document_url
                                              : `${window.location.origin}${row.document_url.startsWith("/") ? "" : "/"}${row.document_url}`;
                                            handleCopy(fullUrl, "Sharable Document URL");
                                          }}
                                          title="Copy public link to share across WhatsApp, WhiteboardZone or other sites"
                                          style={{
                                            background: "#eff6ff",
                                            border: "1px solid #bfdbfe",
                                            borderRadius: "4px",
                                            padding: "2px 6px",
                                            cursor: "pointer",
                                            color: "#2563eb",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "3px",
                                            fontSize: "10.5px",
                                            fontWeight: 600,
                                          }}
                                        >
                                          <Copy size={9} /> Copy Link
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                              {/* Action Buttons: Report, Edit, Delete */}
                            <td className="cv-td-actions" style={{ textAlign: "center", width: "115px" }}>
                              <div className="cv-actions-row" style={{ justifyContent: "center", gap: "5px" }}>
                                    <button
                                  type="button"
                                  className="cv-action-btn cv-action-edit"
                                  onClick={() => handleEditLiveClass(row)}
                                  title="Edit Live Class"
                                >
                                  <Pencil size={15} />
                                </button>
                                
                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-report"
                                  onClick={() => openClassReport(row)}
                                  title="View Class Report, Attendance & Details"
                                >
                                  <FileBarChart2 size={15} />
                                </button>
                            
                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-delete"
                                  onClick={() => handleDeleteLiveClass(row)}
                                  title="Delete Live Class"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>

                            {/* Batch Column with Multi-Batch Badges & IDs */}
                            <td className="cv-td-package" style={{ width: "165px", minWidth: "160px", textAlign: "center" }}>
                              {batchList.length === 0 ? (
                                <span style={{ color: "#94a3b8", fontSize: "11px", fontStyle: "italic" }}>No batch</span>
                              ) : (
                                <div
                                  className="cv-batch-compact-container"
                                  style={{ justifyContent: "center" }}
                                  title={`Assigned Batches (${batchList.length}):\n${batchList
                                    .map((bn) => {
                                      const matchedBatch = batches.find((b) => (b.batchname || "").toLowerCase() === bn.toLowerCase());
                                      const bId = matchedBatch?.ID || matchedBatch?.batch_id;
                                      return bId ? `• #${bId} ${bn}` : `• ${bn}`;
                                    })
                                    .join("\n")}${courseName ? `\nCourse: ${courseName}` : ""}`}
                                >
                                  {/* First Batch Chip */}
                                  {(() => {
                                    const firstBn = batchList[0];
                                    const matchedBatch = batches.find((b) => (b.batchname || "").toLowerCase() === firstBn.toLowerCase());
                                    const firstBId = matchedBatch?.ID || matchedBatch?.batch_id;
                                    return (
                                      <div
                                        className="cv-batch-chip"
                                        style={{ maxWidth: batchList.length > 1 ? "120px" : "160px" }}
                                      >
                                        <Users size={11} style={{ color: "#6366f1", flexShrink: 0 }} />
                                        {firstBId && <span style={{ fontWeight: 700, color: "#4f46e5", fontSize: "10.5px" }}>#{firstBId}</span>}
                                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                          {getShortBatchName(firstBn)}
                                        </span>
                                      </div>
                                    );
                                  })()}

                                  {/* Additional Batches Count Pill */}
                                  {batchList.length > 1 && (
                                    <span
                                      className="cv-batch-more-pill"
                                      title={`+${batchList.length - 1} more batches assigned:\n${batchList
                                        .slice(1)
                                        .map((bn) => {
                                          const matchedBatch = batches.find((b) => (b.batchname || "").toLowerCase() === bn.toLowerCase());
                                          const bId = matchedBatch?.ID || matchedBatch?.batch_id;
                                          return bId ? `• #${bId} ${bn}` : `• ${bn}`;
                                        })
                                        .join("\n")}`}
                                    >
                                      +{batchList.length - 1} more
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                       

                            {/* Scheduled Time & Duration */}
                            <td className="cv-td-created" style={{ width: "170px", whiteSpace: "nowrap" }}>
                              <div style={{ fontSize: "12.5px", color: "#334155", fontWeight: 600, whiteSpace: "nowrap" }}>
                                <Clock size={12} style={{ display: "inline", marginRight: "4px", color: "#2563eb", verticalAlign: "middle" }} />
                                {startTimeFormatted}
                              </div>
                              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px", whiteSpace: "nowrap" }}>
                                {row.duration_minutes || 60} mins • Cap: {row.max_students || 30}
                              </div>
                            </td>

                            {/* Live Access (Teacher Host, Student Join, Recording Watch) */}
                            <td className="cv-td-mode" style={{ width: "140px", textAlign: "center" }}>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", justifyContent: "center" }}>
                                {isCompleted ? (
                                  row.recording_url ? (
                                    <a
                                      href={row.recording_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="cv-board-btn-watch"
                                      title="Watch Session Recording"
                                    >
                                      <PlayCircle size={12} /> Watch
                                    </a>
                                  ) : (
                                    <span style={{ color: "#94a3b8", fontSize: "11px", fontWeight: 500 }}>
                                      Concluded
                                    </span>
                                  )
                                ) : row.status === "cancelled" ? (
                                  <span style={{ color: "#ef4444", fontSize: "11px", fontWeight: 500 }}>
                                    Cancelled
                                  </span>
                                ) : (
                                  <>
                                    {row.teacher_link && (
                                      <a
                                        href={normalizeRoomUrl(row.teacher_link)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="cv-board-btn-host"
                                        title="Host Live Class"
                                      >
                                        <ExternalLink size={12} /> Host
                                      </a>
                                    )}
                                    {row.student_link && (
                                      <a
                                        href={normalizeRoomUrl(row.student_link)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="cv-board-btn-join"
                                        title="Join Live Class"
                                      >
                                        <Users size={12} /> Join
                                      </a>
                                    )}
                                    {!row.teacher_link && !row.student_link && (
                                      <span style={{ color: "#94a3b8", fontSize: "12px" }}>-</span>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>

                          
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table Footer with Pagination matching CoursesView & BatchDetailsView */}
              <div className="cv-table-footer">
                <div className="cv-footer-left">
                  <span>
                    Showing <b>{(livePage - 1) * livePageSize + 1}</b> to{" "}
                    <b>{Math.min(livePage * livePageSize, filteredLiveClasses.length)}</b> of{" "}
                    <b>{filteredLiveClasses.length}</b> live classes
                  </span>
                  <div className="cv-page-size-selector">
                    <span>Per page:</span>
                    <Select
                      styles={paginationSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={false}
                      options={[
                        { value: 10, label: "10" },
                        { value: 15, label: "15" },
                        { value: 25, label: "25" },
                        { value: 50, label: "50" },
                      ]}
                      value={{ value: livePageSize, label: String(livePageSize) }}
                      onChange={(opt) => {
                        if (opt) {
                          setLivePageSize(Number(opt.value));
                          setLivePage(1);
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="cv-pagination-nav">
                  <button
                    type="button"
                    className="cv-page-btn"
                    disabled={livePage === 1}
                    onClick={() => setLivePage((p) => Math.max(p - 1, 1))}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {Array.from({ length: totalLivePages }, (_, i) => i + 1)
                    .filter(
                      (p) =>
                        p === 1 ||
                        p === totalLivePages ||
                        Math.abs(p - livePage) <= 1
                    )
                    .map((p, idx, arr) => {
                      const prev = arr[idx - 1];
                      return (
                        <div key={p} style={{ display: "inline-flex", alignItems: "center" }}>
                          {prev && p - prev > 1 && (
                            <span className="cv-page-ellipsis">...</span>
                          )}
                          <button
                            type="button"
                            className={`cv-page-btn ${livePage === p ? "cv-page-btn-active" : ""}`}
                            onClick={() => setLivePage(p)}
                          >
                            {p}
                          </button>
                        </div>
                      );
                    })}
                  <button
                    type="button"
                    className="cv-page-btn"
                    disabled={livePage === totalLivePages}
                    onClick={() => setLivePage((p) => Math.min(p + 1, totalLivePages))}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 1: CURRICULUM LECTURES & AI SCRIPTS (classesschedule)        */}
        {/* ================================================================= */}
        {activeTab === 1 && (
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

            {/* Filter & Search Toolbar matching CoursesView & BatchDetailsView */}
            <div className="cv-toolbar-card">
              {/* Left: Controls & Filters using React Select */}
              <div className="cv-controls-group">
                <div className="cv-select-wrap">
                  <BookOpen size={13} className="cv-select-lead-icon cv-lead-blue" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    isSearchable={false}
                    options={[
                      { value: "", label: "All Subjects" },
                      { value: "Design Aptitude", label: "Design Aptitude" },
                      { value: "Creative Ability", label: "Creative Ability" },
                      { value: "General Awareness", label: "General Awareness" },
                      { value: "Fashion Illustration", label: "Fashion Illustration" },
                      { value: "Architecture Aptitude", label: "Architecture Aptitude" },
                    ]}
                    value={{
                      value: lectureSubjectFilter,
                      label: lectureSubjectFilter || "All Subjects",
                    }}
                    onChange={(opt) => setLectureSubjectFilter(opt ? opt.value : "")}
                  />
                </div>

                <div className="cv-select-wrap">
                  <Layers size={13} className="cv-select-lead-icon cv-lead-indigo" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    isSearchable={true}
                    options={[
                      { value: "", label: "All Batches" },
                      ...batches.map((b) => {
                        const bId = b.ID || b.batch_id || "";
                        return {
                          value: b.batchname || b.name,
                          label: `${b.batchname || b.name}${bId ? ` (#${bId})` : ""}`,
                        };
                      }),
                    ]}
                    value={{
                      value: lectureBatchFilter,
                      label: lectureBatchFilter || "All Batches",
                    }}
                    onChange={(opt) => setLectureBatchFilter(opt ? opt.value : "")}
                  />
                </div>

                {(lectureSearch || lectureSubjectFilter || lectureBatchFilter) && (
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    style={{ padding: "0 12px", height: "40px", fontSize: "12px", borderRadius: "8px" }}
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

              {/* Right: Search box */}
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
                            {(() => {
                              const lecBatchList = ((Array.isArray(lec.batch) ? lec.batch : (lec.batch || "").split(",")))
                                .map((s) => s.trim())
                                .filter(Boolean);
                              if (lecBatchList.length === 0) {
                                return <span style={{ color: "#94a3b8", fontSize: "11px", fontStyle: "italic" }}>No batch</span>;
                              }
                              const firstBn = lecBatchList[0];
                              const matchedBatch = batches.find((b) => (b.batchname || "").toLowerCase() === firstBn.toLowerCase());
                              const firstBId = matchedBatch?.ID || matchedBatch?.batch_id;
                              return (
                                <div
                                  className="cv-batch-compact-container"
                                  title={`Assigned Batches (${lecBatchList.length}):\n${lecBatchList
                                    .map((bn) => {
                                      const m = batches.find((b) => (b.batchname || "").toLowerCase() === bn.toLowerCase());
                                      const id = m?.ID || m?.batch_id;
                                      return id ? `• #${id} ${bn}` : `• ${bn}`;
                                    })
                                    .join("\n")}`}
                                >
                                  <span
                                    className="cv-batch-chip"
                                    style={{ maxWidth: lecBatchList.length > 1 ? "115px" : "155px" }}
                                  >
                                    <Users size={10} style={{ color: "#3b82f6", flexShrink: 0 }} />
                                    {firstBId && <strong style={{ color: "#2563eb", fontSize: "10.5px" }}>#{firstBId}</strong>}
                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                      {getShortBatchName(firstBn)}
                                    </span>
                                  </span>
                                  {lecBatchList.length > 1 && (
                                    <span
                                      className="cv-batch-more-pill"
                                      title={`+${lecBatchList.length - 1} more batches:\n${lecBatchList
                                        .slice(1)
                                        .map((bn) => {
                                          const m = batches.find((b) => (b.batchname || "").toLowerCase() === bn.toLowerCase());
                                          const id = m?.ID || m?.batch_id;
                                          return id ? `• #${id} ${bn}` : `• ${bn}`;
                                        })
                                        .join("\n")}`}
                                    >
                                      +{lecBatchList.length - 1} more
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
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

                  {/* Collapsible Multi-Batch Dropdown with Checkboxes */}
                  <div className="cv-form-group">
                    <label className="cv-form-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>Target Cohort / Batches (Click to select multiple)</span>
                      {selectedLiveBatchList.length > 0 ? (
                        <span className="cv-batch-count-badge">
                          {selectedLiveBatchList.length} Selected
                        </span>
                      ) : (
                        <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 400 }}>
                          Open to All
                        </span>
                      )}
                    </label>

                    <div className="cv-batch-dropdown-container" ref={liveBatchDropdownRef}>
                      {/* Clickable Trigger Field */}
                      <div
                        className={`cv-batch-dropdown-trigger ${liveBatchDropdownOpen ? "open" : ""}`}
                        onClick={() => setLiveBatchDropdownOpen((prev) => !prev)}
                        title="Click to expand/collapse batch list"
                      >
                        <div className="cv-batch-trigger-content">
                          <Users size={14} style={{ color: "#2563eb", flexShrink: 0 }} />
                          {selectedLiveBatchList.length === 0 ? (
                            <span className="cv-batch-trigger-placeholder">
                              Select Batches (Click to open list)...
                            </span>
                          ) : (
                            <>
                              <span className="cv-batch-trigger-badge">
                                {selectedLiveBatchList.length} Selected
                              </span>
                              <span className="cv-batch-trigger-text" title={selectedLiveBatchList.join(", ")}>
                                {selectedLiveBatchList.join(", ")}
                              </span>
                            </>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          {selectedLiveBatchList.length > 0 && (
                            <span
                              style={{ color: "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                clearAllLiveBatches();
                              }}
                              title="Clear all selected batches"
                            >
                              <X size={13} />
                            </span>
                          )}
                          <ChevronDown
                            size={15}
                            className={`cv-batch-trigger-arrow ${liveBatchDropdownOpen ? "open" : ""}`}
                          />
                        </div>
                      </div>

                      {/* Floating Dropdown List Panel with Checkboxes */}
                      {liveBatchDropdownOpen && (
                        <div className="cv-batch-dropdown-menu">
                          <div className="cv-batch-box-header">
                            <div className="cv-batch-box-title">
                              <Users size={13} style={{ color: "#2563eb" }} />
                              <span>Select Batches</span>
                            </div>
                            <div className="cv-batch-box-actions">
                              <button
                                type="button"
                                className="cv-batch-action-btn"
                                onClick={selectAllLiveBatches}
                              >
                                Select All
                              </button>
                              <span style={{ color: "#cbd5e1" }}>•</span>
                              <button
                                type="button"
                                className="cv-batch-action-btn"
                                onClick={clearAllLiveBatches}
                              >
                                Clear
                              </button>
                            </div>
                          </div>

                          {batches.length > 3 && (
                            <div className="cv-batch-search-wrap">
                              <Search size={12} className="cv-batch-search-icon" />
                              <input
                                type="text"
                                className="cv-batch-search-input"
                                placeholder="Filter batches by name or ID..."
                                value={liveBatchSearch}
                                onChange={(e) => setLiveBatchSearch(e.target.value)}
                                autoFocus
                              />
                            </div>
                          )}

                          <div className="cv-batch-list-scroll">
                            {filteredLiveBatches.length === 0 ? (
                              <div className="cv-batch-empty">
                                No batches found matching "{liveBatchSearch}".
                              </div>
                            ) : (
                              filteredLiveBatches.map((b) => {
                                const bName = b.batchname || b.name || "";
                                const bId = b.ID || b.batch_id || "";
                                const isChecked = selectedLiveBatchList.some(
                                  (sel) => sel.toLowerCase() === bName.toLowerCase()
                                );
                                return (
                                  <div
                                    key={b.ID || bName}
                                    className={`cv-batch-item-row ${isChecked ? "selected" : ""}`}
                                    onClick={() => toggleLiveBatch(bName)}
                                  >
                                    <input
                                      type="checkbox"
                                      className="cv-batch-checkbox"
                                      checked={isChecked}
                                      onChange={() => {}}
                                    />
                                    {bId && (
                                      <span className="cv-batch-id-pill">
                                        ID: #{bId}
                                      </span>
                                    )}
                                    <span className="cv-batch-item-name">
                                      {bName}
                                    </span>
                                    {b.coursename && (
                                      <span className="cv-batch-item-course">
                                        {b.coursename}
                                      </span>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>

                          <div className="cv-batch-dropdown-footer">
                            <span className="cv-batch-footer-count">
                              {selectedLiveBatchList.length} of {batches.length} selected
                            </span>
                            <button
                              type="button"
                              className="cv-btn-done"
                              onClick={() => setLiveBatchDropdownOpen(false)}
                            >
                              <Check size={13} strokeWidth={3} /> Done
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Selected Summary Chips below the trigger */}
                    {selectedLiveBatchList.length > 0 ? (
                      <div className="cv-batch-summary-chips">
                        {selectedLiveBatchList.map((bn, idx) => {
                          const matched = batches.find((b) => (b.batchname || "").toLowerCase() === bn.toLowerCase());
                          const bId = matched?.ID || matched?.batch_id;
                          return (
                            <span key={idx} className="cv-batch-selected-chip">
                              {bId && <span style={{ color: "#2563eb", fontWeight: 700 }}>#{bId}</span>}
                              <span>{bn}</span>
                              <span
                                className="cv-batch-chip-remove"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleLiveBatch(bn);
                                }}
                                title="Remove batch"
                              >
                                <X size={12} />
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span style={{ fontSize: "11px", color: "#64748b", marginTop: "4px", display: "block" }}>
                        Note: If no specific batches are checked, the session is accessible to all students.
                      </span>
                    )}
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group" style={{ gridColumn: "1 / -1" }}>
                      <label className="cv-form-label">Start Date & Time (AM / PM)</label>
                      {(() => {
                        const parts = parseLocalDateTimeParts(liveFormData.start_time);
                        const updatePart = (patch) =>
                          setLiveFormData({
                            ...liveFormData,
                            start_time: buildLocalDateTimeStr({ ...parts, ...patch }),
                          });
                        const portalTarget = typeof document !== "undefined" ? document.body : undefined;
                        return (
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1.5fr 0.8fr 0.8fr 0.8fr",
                              gap: "10px",
                              alignItems: "end",
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <span style={{ display: "block", fontSize: "10.5px", fontWeight: 600, color: "#64748b", marginBottom: "4px" }}>
                                Date
                              </span>
                              <input
                                type="date"
                                className="cv-form-control"
                                value={parts.date}
                                onChange={(e) => updatePart({ date: e.target.value })}
                                required
                                style={{ width: "100%", minWidth: 0, height: "38px" }}
                              />
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <span style={{ display: "block", fontSize: "10.5px", fontWeight: 600, color: "#64748b", marginBottom: "4px" }}>
                                Hour
                              </span>
                              <Select
                                styles={modalFormSelectStyles}
                                menuPortalTarget={portalTarget}
                                isSearchable={false}
                                options={HOUR_OPTIONS}
                                value={{ value: parts.hour, label: parts.hour }}
                                onChange={(opt) => opt && updatePart({ hour: opt.value })}
                              />
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <span style={{ display: "block", fontSize: "10.5px", fontWeight: 600, color: "#64748b", marginBottom: "4px" }}>
                                Minute
                              </span>
                              <Select
                                styles={modalFormSelectStyles}
                                menuPortalTarget={portalTarget}
                                isSearchable={false}
                                options={MINUTE_OPTIONS}
                                value={{ value: parts.minute, label: parts.minute }}
                                onChange={(opt) => opt && updatePart({ minute: opt.value })}
                              />
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <span style={{ display: "block", fontSize: "10.5px", fontWeight: 600, color: "#64748b", marginBottom: "4px" }}>
                                AM / PM
                              </span>
                              <Select
                                styles={modalFormSelectStyles}
                                menuPortalTarget={portalTarget}
                                isSearchable={false}
                                options={PERIOD_OPTIONS}
                                value={{ value: parts.period, label: parts.period }}
                                onChange={(opt) => opt && updatePart({ period: opt.value })}
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="cv-form-row">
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
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Access Restriction</label>
                      <Select
                        styles={modalFormSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={false}
                        options={[
                          { value: 0, label: "Public (All Enrolled Students)" },
                          { value: 1, label: "Restricted (Invited Only)" },
                        ]}
                        value={{
                          value: Number(liveFormData.is_restricted),
                          label:
                            Number(liveFormData.is_restricted) === 1
                              ? "Restricted (Invited Only)"
                              : "Public (All Enrolled Students)",
                        }}
                        onChange={(opt) =>
                          setLiveFormData({
                            ...liveFormData,
                            is_restricted: opt ? Number(opt.value) : 0,
                          })
                        }
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Class Status</label>
                      <Select
                        styles={modalFormSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={false}
                        options={[
                          { value: "scheduled", label: "Scheduled" },
                          { value: "in_progress", label: "Live Now (In Progress)" },
                          { value: "completed", label: "Completed" },
                          { value: "cancelled", label: "Cancelled" },
                        ]}
                        value={{
                          value: liveFormData.status,
                          label:
                            liveFormData.status === "in_progress"
                              ? "Live Now (In Progress)"
                              : liveFormData.status === "completed"
                              ? "Completed"
                              : liveFormData.status === "cancelled"
                              ? "Cancelled"
                              : "Scheduled",
                        }}
                        onChange={(opt) =>
                          setLiveFormData({ ...liveFormData, status: opt ? opt.value : "scheduled" })
                        }
                      />
                    </div>
                  </div>

                  {/* Capabilities Toggles */}
                  <div className="cv-form-group">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                      <label className="cv-form-label" style={{ marginBottom: 0 }}>
                        Live Whiteboard Capabilities & Student Permissions
                      </label>
                      <button
                        type="button"
                        className="cv-perm-toggle-all-btn"
                        onClick={() => {
                          const allEnabled =
                            liveFormData.allow_audio &&
                            liveFormData.allow_video &&
                            liveFormData.allow_recording &&
                            liveFormData.allow_chats &&
                            liveFormData.allow_screen_sharing;
                          const nextVal = allEnabled ? 0 : 1;
                          setLiveFormData({
                            ...liveFormData,
                            allow_audio: nextVal,
                            allow_video: nextVal,
                            allow_recording: nextVal,
                            allow_chats: nextVal,
                            allow_screen_sharing: nextVal,
                            // allow_polls: nextVal,
                            // allow_quiz: nextVal,
                          });
                        }}
                      >
                        {liveFormData.allow_audio &&
                        liveFormData.allow_video &&
                        liveFormData.allow_recording &&
                        liveFormData.allow_chats &&
                        liveFormData.allow_screen_sharing
                          ? "Disable All"
                          : "Allow All"}
                      </button>
                    </div>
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

                      {/* Disabled for now: Live Polls & Live Quiz
                      <label className={`cv-perm-card ${liveFormData.allow_polls ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_polls)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_polls: e.target.checked ? 1 : 0 })}
                        />
                        <BarChart2 size={14} /> Live Polls
                      </label>

                      <label className={`cv-perm-card ${liveFormData.allow_quiz ? "checked" : ""}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(liveFormData.allow_quiz)}
                          onChange={(e) => setLiveFormData({ ...liveFormData, allow_quiz: e.target.checked ? 1 : 0 })}
                        />
                        <HelpCircle size={14} /> Live Quiz
                      </label>
                      */}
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
                      <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "10px", fontSize: "11.5px", flexWrap: "wrap" }}>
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
                        <button
                          type="button"
                          onClick={() => {
                            const fullUrl = liveFormData.document_url.startsWith("http")
                              ? liveFormData.document_url
                              : `${API_BASE.replace(/\/api\/?$/, "")}${liveFormData.document_url}`;
                            handleCopy(fullUrl, "Sharable Document URL");
                          }}
                          style={{
                            background: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            borderRadius: "4px",
                            padding: "2px 8px",
                            cursor: "pointer",
                            color: "#2563eb",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            fontWeight: 600,
                          }}
                        >
                          <Copy size={11} /> Copy Sharable Link
                        </button>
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
                    <Select
                      styles={modalFormSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={true}
                      options={[
                        { value: "", label: "Select Instructor" },
                        ...instructors.map((ins) => ({ value: ins.name, label: ins.name })),
                      ]}
                      value={{
                        value: studentFormData.crm_teacher_id,
                        label: studentFormData.crm_teacher_id || "Select Instructor",
                      }}
                      onChange={(opt) =>
                        setStudentFormData({ ...studentFormData, crm_teacher_id: opt ? opt.value : "" })
                      }
                    />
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
                    <Select
                      styles={modalFormSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={false}
                      options={[
                        { value: 1, label: "Active" },
                        { value: 0, label: "Inactive" },
                      ]}
                      value={{
                        value: Number(studentFormData.status),
                        label: Number(studentFormData.status) === 1 ? "Active" : "Inactive",
                      }}
                      onChange={(opt) =>
                        setStudentFormData({ ...studentFormData, status: opt ? Number(opt.value) : 1 })
                      }
                    />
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
                      <label className="cv-form-label">PDF Notes / Material URL</label>
                      <input
                        type="url"
                        className="cv-form-control"
                        placeholder="https://.../notes.pdf"
                        value={lectureFormData.pdffileurl}
                        onChange={(e) => setLectureFormData({ ...lectureFormData, pdffileurl: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Collapsible Multi-Batch Dropdown with Checkboxes for Curriculum Schedule */}
                  <div className="cv-form-group">
                    <label className="cv-form-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>Target Cohort / Batches (Click to select multiple)</span>
                      {selectedLectureBatchList.length > 0 ? (
                        <span className="cv-batch-count-badge">
                          {selectedLectureBatchList.length} Selected
                        </span>
                      ) : (
                        <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 400 }}>
                          Open to All Cohorts
                        </span>
                      )}
                    </label>

                    <div className="cv-batch-dropdown-container" ref={lectureBatchDropdownRef}>
                      {/* Clickable Trigger Field */}
                      <div
                        className={`cv-batch-dropdown-trigger ${lectureBatchDropdownOpen ? "open" : ""}`}
                        onClick={() => setLectureBatchDropdownOpen((prev) => !prev)}
                        title="Click to expand/collapse batch list"
                      >
                        <div className="cv-batch-trigger-content">
                          <Users size={14} style={{ color: "#2563eb", flexShrink: 0 }} />
                          {selectedLectureBatchList.length === 0 ? (
                            <span className="cv-batch-trigger-placeholder">
                              Select Cohorts / Batches (Click to open list)...
                            </span>
                          ) : (
                            <>
                              <span className="cv-batch-trigger-badge">
                                {selectedLectureBatchList.length} Selected
                              </span>
                              <span className="cv-batch-trigger-text" title={selectedLectureBatchList.join(", ")}>
                                {selectedLectureBatchList.join(", ")}
                              </span>
                            </>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          {selectedLectureBatchList.length > 0 && (
                            <span
                              style={{ color: "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                clearAllLectureBatches();
                              }}
                              title="Clear all selected batches"
                            >
                              <X size={13} />
                            </span>
                          )}
                          <ChevronDown
                            size={15}
                            className={`cv-batch-trigger-arrow ${lectureBatchDropdownOpen ? "open" : ""}`}
                          />
                        </div>
                      </div>

                      {/* Floating Dropdown List Panel with Checkboxes */}
                      {lectureBatchDropdownOpen && (
                        <div className="cv-batch-dropdown-menu">
                          <div className="cv-batch-box-header">
                            <div className="cv-batch-box-title">
                              <Users size={13} style={{ color: "#2563eb" }} />
                              <span>Select Batches for this Lecture</span>
                            </div>
                            <div className="cv-batch-box-actions">
                              <button
                                type="button"
                                className="cv-batch-action-btn"
                                onClick={selectAllLectureBatches}
                              >
                                Select All
                              </button>
                              <span style={{ color: "#cbd5e1" }}>•</span>
                              <button
                                type="button"
                                className="cv-batch-action-btn"
                                onClick={clearAllLectureBatches}
                              >
                                Clear
                              </button>
                            </div>
                          </div>

                          {batches.length > 3 && (
                            <div className="cv-batch-search-wrap">
                              <Search size={12} className="cv-batch-search-icon" />
                              <input
                                type="text"
                                className="cv-batch-search-input"
                                placeholder="Filter batches by name or ID..."
                                value={lectureBatchSearch}
                                onChange={(e) => setLectureBatchSearch(e.target.value)}
                                autoFocus
                              />
                            </div>
                          )}

                          <div className="cv-batch-list-scroll">
                            {filteredLectureBatches.length === 0 ? (
                              <div className="cv-batch-empty">
                                No batches found matching "{lectureBatchSearch}".
                              </div>
                            ) : (
                              filteredLectureBatches.map((b) => {
                                const bName = b.batchname || b.name || "";
                                const bId = b.ID || b.batch_id || "";
                                const isChecked = selectedLectureBatchList.some(
                                  (sel) => sel.toLowerCase() === bName.toLowerCase()
                                );
                                return (
                                  <div
                                    key={b.ID || bName}
                                    className={`cv-batch-item-row ${isChecked ? "selected" : ""}`}
                                    onClick={() => toggleLectureBatch(bName)}
                                  >
                                    <input
                                      type="checkbox"
                                      className="cv-batch-checkbox"
                                      checked={isChecked}
                                      onChange={() => {}}
                                    />
                                    {bId && (
                                      <span className="cv-batch-id-pill">
                                        ID: #{bId}
                                      </span>
                                    )}
                                    <span className="cv-batch-item-name">
                                      {bName}
                                    </span>
                                    {b.coursename && (
                                      <span className="cv-batch-item-course">
                                        {b.coursename}
                                      </span>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>

                          <div className="cv-batch-dropdown-footer">
                            <span className="cv-batch-footer-count">
                              {selectedLectureBatchList.length} of {batches.length} selected
                            </span>
                            <button
                              type="button"
                              className="cv-btn-done"
                              onClick={() => setLectureBatchDropdownOpen(false)}
                            >
                              <Check size={13} strokeWidth={3} /> Done
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Selected Summary Chips below the trigger */}
                    {selectedLectureBatchList.length > 0 ? (
                      <div className="cv-batch-summary-chips">
                        {selectedLectureBatchList.map((bn, idx) => {
                          const matched = batches.find((b) => (b.batchname || "").toLowerCase() === bn.toLowerCase());
                          const bId = matched?.ID || matched?.batch_id;
                          return (
                            <span key={idx} className="cv-batch-selected-chip">
                              {bId && <span style={{ color: "#2563eb", fontWeight: 700 }}>#{bId}</span>}
                              <span>{bn}</span>
                              <span
                                className="cv-batch-chip-remove"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleLectureBatch(bn);
                                }}
                                title="Remove batch"
                              >
                                <X size={12} />
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span style={{ fontSize: "11px", color: "#64748b", marginTop: "4px", display: "block" }}>
                        Note: If no specific batches are checked, this lecture is applicable to all cohorts.
                      </span>
                    )}
                  </div>

                  <div className="cv-form-row">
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

        {/* Comprehensive Class Report & Attendance Roster Modal */}
        {classReportModal.isOpen && classReportModal.classItem && (() => {
          const reportClass = {
            ...(classReportModal.classItem || {}),
            ...(reportDetails?.classItem || {}),
            document_url:
              reportDetails?.classItem?.document_url !== undefined && reportDetails?.classItem?.document_url !== null
                ? reportDetails.classItem.document_url
                : classReportModal.classItem?.document_url,
          };
          const { batchList, batchName, courseName } = getBatchAndCourse(reportClass);
          const assignedBatchesList = reportDetails?.assignedBatches || batchList;
          const isLive = reportClass.status === "in_progress";
          const isCompleted = reportClass.status === "completed";
          const stats = reportDetails?.stats || {
            expected: filteredRoster.length,
            attended: filteredRoster.filter((r) => r.attended).length,
            absent: filteredRoster.filter((r) => !r.attended && r.status === "Absent").length,
            attendanceRate: 0,
          };

          return (
            <div className="cv-report-modal-overlay" onClick={() => setClassReportModal({ isOpen: false, classItem: null })}>
              <div className="cv-report-modal" onClick={(e) => e.stopPropagation()}>
                {/* Modal Header */}
                <div className="cv-report-modal-header">
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#0f172a" }}>
                        {reportClass.title}
                      </h3>
                      <span
                        className={`cv-live-status-select ${
                          isLive
                            ? "cv-status-live-now"
                            : isCompleted
                            ? "cv-status-completed-val"
                            : "cv-status-scheduled-val"
                        }`}
                        style={{ pointerEvents: "none", padding: "2px 8px", fontSize: "11px" }}
                      >
                        {isLive ? "Live Now" : isCompleted ? "Completed" : "Scheduled"}
                      </span>
                    </div>

                    {/* Dedicated Assigned Batches Bar in Header (Which Batch Class was that) */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Layers size={13} style={{ color: "#4f46e5" }} /> Class Batches:
                      </span>
                      {assignedBatchesList.map((bn, bIdx) => {
                        const bName = typeof bn === "string" ? bn : bn.batchname || bn.name || "";
                        const matched = batches.find((b) => (b.batchname || "").toLowerCase() === bName.toLowerCase());
                        const bId = (typeof bn === "object" ? bn.ID : null) || matched?.ID || matched?.batch_id;
                        return (
                          <span
                            key={bIdx}
                            className="cv-batch-chip"
                            style={{
                              background: "#eff6ff",
                              border: "1px solid #bfdbfe",
                              color: "#1d4ed8",
                              padding: "2px 8px",
                              borderRadius: "5px",
                              fontSize: "11px",
                              fontWeight: 700,
                            }}
                            title={`Batch: ${bName}${bId ? ` (ID: #${bId})` : ""}`}
                          >
                            <Users size={11} style={{ color: "#2563eb" }} />
                            {bId && <strong style={{ color: "#1e40af" }}>#{bId}</strong>}
                            <span>{bName}</span>
                          </span>
                        );
                      })}
                      {courseName && (
                        <span style={{ fontSize: "11px", color: "#475569", background: "#f1f5f9", padding: "2px 8px", borderRadius: "5px", border: "1px solid #e2e8f0" }}>
                          Stream: <b>{courseName}</b>
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px", display: "flex", alignItems: "center", gap: "10px" }}>
                      <span>Session ID: <b style={{ color: "#1e293b" }}>{reportClass.session_id}</b></span>
                      <span>•</span>
                      <span>Class ID: #{reportClass.id}</span>
                      <span>•</span>
                      <span>Instructor: <b style={{ color: "#1e293b" }}>{getInstructorName(reportClass, reportClass.batchList || [])}</b></span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cv-board-copy-btn"
                    onClick={() => setClassReportModal({ isOpen: false, classItem: null })}
                    title="Close modal"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="cv-report-modal-body">
                  {/* 4 KPI Summary Cards */}
                  <div className="cv-report-kpi-grid">
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #3b82f6" }}>
                      <div className="cv-report-kpi-label">Expected Students</div>
                      <div className="cv-report-kpi-val" style={{ color: "#2563eb" }}>
                        {stats.expected} <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>enrolled</span>
                      </div>
                    </div>
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #10b981" }}>
                      <div className="cv-report-kpi-label">Attended / Present</div>
                      <div className="cv-report-kpi-val" style={{ color: "#059669" }}>
                        {stats.attended} <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>joined</span>
                      </div>
                    </div>
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #ef4444" }}>
                      <div className="cv-report-kpi-label">Absent / Not Attended</div>
                      <div className="cv-report-kpi-val" style={{ color: "#dc2626" }}>
                        {stats.absent} <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>did not join</span>
                      </div>
                    </div>
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #6366f1" }}>
                      <div className="cv-report-kpi-label">Attendance Rate</div>
                      <div className="cv-report-kpi-val" style={{ color: "#4f46e5" }}>
                        {stats.attendanceRate}% <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>{reportClass.duration_minutes || 60}m</span>
                      </div>
                    </div>
                  </div>

                  {/* Section: Live Whiteboard & Online Access */}
                  <div className="cv-report-section">
                    <div className="cv-report-section-title">
                      <Monitor size={14} style={{ color: "#2563eb" }} /> Live Whiteboard Access &amp; Links
                    </div>
                    {reportClass.teacher_link && (
                      <div className="cv-report-link-card">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "12.5px", color: "#1e293b" }}>Teacher Host Link</div>
                          <div style={{ fontSize: "11px", color: "#64748b", wordBreak: "break-all" }}>
                            {reportClass.teacher_link}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                          <button
                            type="button"
                            className="cv-btn-secondary"
                            style={{ padding: "4px 9px", fontSize: "11.5px" }}
                            onClick={() => handleCopy(reportClass.teacher_link, "Teacher Host Link")}
                          >
                            <Copy size={11} /> Copy
                          </button>
                          <a
                            href={reportClass.teacher_link}
                            target="_blank"
                            rel="noreferrer"
                            className="cv-board-btn-host"
                            style={{ padding: "4px 10px", fontSize: "11.5px" }}
                          >
                            <ExternalLink size={11} /> Host
                          </a>
                        </div>
                      </div>
                    )}

                    {reportClass.student_link && (
                      <div className="cv-report-link-card">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "12.5px", color: "#1e293b" }}>Student Join Link</div>
                          <div style={{ fontSize: "11px", color: "#64748b", wordBreak: "break-all" }}>
                            {reportClass.student_link}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                          <button
                            type="button"
                            className="cv-btn-secondary"
                            style={{ padding: "4px 9px", fontSize: "11.5px" }}
                            onClick={() => handleCopy(reportClass.student_link, "Student Join Link")}
                          >
                            <Copy size={11} /> Copy
                          </button>
                          <a
                            href={reportClass.student_link}
                            target="_blank"
                            rel="noreferrer"
                            className="cv-board-btn-join"
                            style={{ padding: "4px 10px", fontSize: "11.5px" }}
                          >
                            <Users size={11} /> Join
                          </a>
                        </div>
                      </div>
                    )}

                    {reportClass.recording_url && (
                      <div className="cv-report-link-card">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "12.5px", color: "#e11d48" }}>Session Recording</div>
                          <div style={{ fontSize: "11px", color: "#64748b", wordBreak: "break-all" }}>
                            {reportClass.recording_url}
                          </div>
                        </div>
                        <a
                          href={reportClass.recording_url}
                          target="_blank"
                          rel="noreferrer"
                          className="cv-board-btn-watch"
                          style={{ padding: "4px 10px", fontSize: "11.5px" }}
                        >
                          <PlayCircle size={11} /> Watch
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Section: Attached Document / PDF */}
                  {(() => {
                    const rawDoc =
                      reportClass?.document_url ||
                      reportDetails?.classItem?.document_url ||
                      classReportModal?.classItem?.document_url ||
                      "";
                    const docUrl = typeof rawDoc === "string" ? rawDoc.trim() : String(rawDoc || "").trim();
                    const hasDoc = Boolean(docUrl && docUrl !== "null" && docUrl !== "undefined" && docUrl !== "false");
                    const fullDocUrl = docUrl.startsWith("http://") || docUrl.startsWith("https://")
                      ? docUrl
                      : `${API_BASE.replace(/\/api\/?$/, "")}${docUrl.startsWith("/") ? "" : "/"}${docUrl}`;

                    return (
                      <div className="cv-report-section">
                        <div className="cv-report-section-title">
                          <FileText size={14} style={{ color: "#d97706" }} /> Class Document / Study Material
                        </div>
                        {hasDoc ? (
                          <div className="cv-report-link-card">
                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                              <div style={{ width: "32px", height: "32px", borderRadius: "6px", background: "#fef3c7", display: "flex", alignItems: "center", justifyContent: "center", color: "#d97706" }}>
                                <FileText size={16} />
                              </div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: "12.5px", color: "#1e293b" }}>Attached Document</div>
                                <div style={{ fontSize: "11px", color: "#64748b", wordBreak: "break-all" }}>
                                  {docUrl}
                                </div>
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                              <a
                                href={fullDocUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="cv-board-btn-doc"
                                style={{ padding: "4px 9px", fontSize: "11.5px" }}
                              >
                                <FileText size={11} /> View
                              </a>
                              <button
                                type="button"
                                className="cv-btn-secondary"
                                style={{ padding: "4px 9px", fontSize: "11.5px" }}
                                onClick={() => handleCopy(fullDocUrl, "Document Link")}
                              >
                                <Copy size={11} /> Copy
                              </button>
                              <button
                                type="button"
                                className="cv-btn-secondary"
                                style={{ padding: "4px 9px", fontSize: "11.5px" }}
                                onClick={() => openAttachModal(reportClass)}
                              >
                                <Upload size={11} /> Change
                              </button>
                              <button
                                type="button"
                                className="cv-btn-danger"
                                style={{ padding: "4px 9px", fontSize: "11.5px" }}
                                onClick={() => handleRemoveDocument(reportClass)}
                              >
                                <X size={11} /> Remove
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: "8px", padding: "12px 16px" }}>
                            <span style={{ fontSize: "12px", color: "#64748b" }}>No PDF or study material attached to this live class.</span>
                            <button
                              type="button"
                              className="cv-btn-secondary"
                              style={{ padding: "5px 12px", fontSize: "12px" }}
                              onClick={() => openAttachModal(reportClass)}
                            >
                              <Upload size={12} /> Attach Document / PDF
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Section: Attending & Expected Students Roster */}
                  <div className="cv-report-section" style={{ marginBottom: 0 }}>
                    <div className="cv-report-students-header">
                      <div>
                        <div className="cv-report-section-title" style={{ margin: 0, marginBottom: "8px" }}>
                          <Users size={14} style={{ color: "#4f46e5" }} />
                          Class Attendance &amp; Student Roster ({filteredRoster.length})
                        </div>

                        {/* 3 Interactive Filter Tabs (All Expected vs Attended vs Absent) */}
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className={`cv-report-tab-pill ${reportFilterTab === "all" ? "active" : ""}`}
                            onClick={() => setReportFilterTab("all")}
                          >
                            All Expected ({stats.expected})
                          </button>
                          <button
                            type="button"
                            className={`cv-report-tab-pill ${reportFilterTab === "attended" ? "active active-attended" : ""}`}
                            onClick={() => setReportFilterTab("attended")}
                          >
                            <CheckCircle2 size={12} style={{ color: "#10b981" }} />
                            Attended ({stats.attended})
                          </button>
                          <button
                            type="button"
                            className={`cv-report-tab-pill ${reportFilterTab === "absent" ? "active active-absent" : ""}`}
                            onClick={() => setReportFilterTab("absent")}
                          >
                            <XCircle size={12} style={{ color: "#ef4444" }} />
                            Absent / Did Not Attend ({stats.absent})
                          </button>
                        </div>
                      </div>

                      {/* Controls: Batch Filter + Search + EXPORT CSV BUTTON */}
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        {assignedBatchesList.length > 1 && (
                          <div style={{ minWidth: "150px" }}>
                            <Select
                              styles={drawerSelectStyles}
                              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                              isSearchable={false}
                              options={[
                                { value: "all", label: "All Batches" },
                                ...assignedBatchesList.map((bn) => {
                                  const name = typeof bn === "string" ? bn : bn.batchname || bn.name;
                                  return { value: name, label: name };
                                }),
                              ]}
                              value={{
                                value: reportBatchFilter,
                                label: reportBatchFilter === "all" ? "All Batches" : reportBatchFilter,
                              }}
                              onChange={(opt) => setReportBatchFilter(opt ? opt.value : "all")}
                            />
                          </div>
                        )}

                        <div style={{ position: "relative", width: "170px" }}>
                          <Search size={12} style={{ position: "absolute", left: "9px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                          <input
                            type="text"
                            placeholder="Search student..."
                            value={classReportSearch}
                            onChange={(e) => setClassReportSearch(e.target.value)}
                            style={{
                              width: "100%",
                              padding: "5px 10px 5px 28px",
                              fontSize: "12px",
                              border: "1px solid #cbd5e1",
                              borderRadius: "6px",
                              outline: "none",
                            }}
                          />
                        </div>

                        {/* EXPORT CSV BUTTON */}
                        <button
                          type="button"
                          className="cv-btn-export-csv"
                          onClick={handleExportAttendanceCSV}
                          title="Export student attendance list to CSV spreadsheet"
                        >
                          <Download size={13} />
                          Export CSV
                        </button>
                      </div>
                    </div>

                    <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden", maxHeight: "320px", overflowY: "auto" }}>
                      <table className="cv-report-student-table">
                        <thead>
                          <tr>
                            <th>Student Info</th>
                            <th style={{ width: "135px" }}>Assigned Batch</th>
                            <th style={{ width: "160px" }}>Contact</th>
                            <th style={{ width: "165px", textAlign: "center" }}>Attendance Status</th>
                            <th style={{ width: "150px" }}>Session Activity</th>
                            <th style={{ width: "100px", textAlign: "center" }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportLoading ? (
                            <tr>
                              <td colSpan={6} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                                  <RotateCw size={14} className="cv-spinning" /> Loading class attendance report...
                                </div>
                              </td>
                            </tr>
                          ) : filteredRoster.length === 0 ? (
                            <tr>
                              <td colSpan={6} style={{ textAlign: "center", padding: "28px", color: "#94a3b8" }}>
                                No student records match the active criteria.
                              </td>
                            </tr>
                          ) : (
                            filteredRoster.map((std, idx) => (
                              <tr key={std.id || idx}>
                                <td>
                                  <div style={{ fontWeight: 600, color: "#0f172a" }}>{std.name}</div>
                                  <div style={{ fontSize: "11px", color: "#64748b", display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "2px" }}>
                                    <span>Roll: <span style={{ fontFamily: "monospace", color: "#2563eb", fontWeight: 700 }}>{std.roll_number || `#ST-${std.id}`}</span></span>
                                    {std.course && std.course !== "-" && (
                                      <span style={{ color: "#475569", background: "#f1f5f9", padding: "1px 5px", borderRadius: "3px", fontSize: "10.5px" }}>
                                        Stream: <b>{std.course}</b>
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className="cv-batch-chip"
                                    style={{
                                      background: "#eff6ff",
                                      borderColor: "#bfdbfe",
                                      color: "#1d4ed8",
                                      fontSize: "11px",
                                      padding: "2px 6px",
                                    }}
                                  >
                                    {std.batch_id && <strong style={{ color: "#2563eb" }}>#{std.batch_id} </strong>}
                                    <span>{getShortBatchName(std.batch_name)}</span>
                                  </span>
                                </td>
                                <td>
                                  <div style={{ fontSize: "12px", color: "#334155" }}>{std.email || "-"}</div>
                                  {std.contact && (
                                    <div style={{ fontSize: "11px", color: "#64748b" }}>📞 {std.contact}</div>
                                  )}
                                </td>
                                <td style={{ textAlign: "center" }}>
                                  {std.status === "Attended" || std.status === "Present" ? (
                                    <span className="cv-att-badge-attended">
                                      <CheckCircle2 size={11} /> Attended
                                    </span>
                                  ) : std.status === "Absent" ? (
                                    <span className="cv-att-badge-absent">
                                      <XCircle size={11} /> Absent (Did Not Attend)
                                    </span>
                                  ) : std.status === "Pending" ? (
                                    <span
                                      className="cv-att-badge-expected"
                                      style={{ background: "#fff7ed", color: "#c2410c", borderColor: "#fed7aa" }}
                                    >
                                      <Clock size={11} /> Pending Verification
                                    </span>
                                  ) : (
                                    <span className="cv-att-badge-expected">
                                      <Clock size={11} /> Expected to Attend
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {std.attended ? (
                                    <div>
                                      <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#059669" }}>
                                        Joined: {std.join_time}
                                      </div>
                                      <div style={{ fontSize: "10.5px", color: "#64748b" }}>
                                        Duration: {std.duration_minutes} mins
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{ fontSize: "11px", color: "#dc2626" }}>
                                      {std.remarks || "Did not join session"}
                                    </div>
                                  )}
                                </td>
                                <td style={{ textAlign: "center" }}>
                                  <button
                                    type="button"
                                    className="cv-btn-att-toggle"
                                    onClick={() => handleToggleStudentAttendance(std)}
                                    title={std.attended ? "Click to mark as Absent" : "Click to mark as Present"}
                                  >
                                    {std.attended ? "Mark Absent" : "Mark Present"}
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </AdminLayout>
  );
};

export default LiveClassesHub;
