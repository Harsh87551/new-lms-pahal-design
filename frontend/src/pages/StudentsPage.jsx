import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";

import {
  Users,
  PlusCircle,
  UserPlus,
  Calendar,
  Building2,
  ToggleRight,
  Search,
  RotateCcw,
  CreditCard,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  XCircle,
  TrendingUp,
  AlertCircle,
  Hash,
  Phone,
  Clock,
  Sparkles,
  Key,
  Trash2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  X,
  FileBarChart2,
  Layers,
  Banknote,
  FileSpreadsheet,
  Printer,
  Wallet,
  CalendarCheck,
  UserCheck,
  UserX,
  Check,
  ExternalLink,
  User,
  Receipt,
  Download,
  Upload,
  Filter,
  ArrowUpDown,
  Pencil,
  Play,
  Tag,
  FileText,
  Mail,
  Archive,
} from "lucide-react";
import * as XLSX from "xlsx";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI, dashboardAPI, lmsAPI } from "../services/api";
import CustomDatePicker, { getTodayFormatted } from "../components/common/CustomDatePicker";
import Select from "react-select";
import {
  standard38SelectStyles,
  toolbarFilterSelectStyles,
  paginationSelectStyles,
} from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import {
  showConfirm,
  showSuccess,
  showError,
  showWarning,
  showCascadeDeleteConfirm,
  showHideConfirm,
  showUnhideConfirm,
} from "../utils/sweetalert";
import { formatDateDisplay, formatDateTime } from "../utils/dateUtils";
import "./CoursesView.css";
import "./StudentsPage.css";
import "./AdmissionsPage.css";

const formatDateDMY = (dateStr) => {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch (_) {
    return String(dateStr);
  }
};

// Diverse, harmonious color palettes for student avatar badges (matching CoursesView)
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" }, // Royal Blue
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" }, // Emerald Green
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" }, // Electric Purple
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" }, // Coral Orange
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" }, // Berry Pink
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" }, // Teal
  { bg: "#fefce8", color: "#a16207", border: "#fef08a" }, // Amber Gold
  { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" }, // Indigo
  { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" }, // Crimson Rose
  { bg: "#ecfeff", color: "#0e7490", border: "#a5f3fc" }, // Cyan Ocean
];

const getAvatarStyle = (name, id) => {
  let hash = Number(id) || 0;
  if (!hash && name) {
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
};

const getInitials = (name) => {
  if (!name) return "ST";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

// Helper to shorten long batch names for a clean, non-congested display
const getShortBatchName = (name) => {
  if (!name || name === "0" || name === 0 || name.toLowerCase() === "general") return "";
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

  // If still long, take before first hyphen or slash or first 2 words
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
    if (words.length > 1 && (words[0] + " " + words[1]).length <= 18) {
      return words[0] + " " + words[1];
    }
    return clean.slice(0, 16) + "…";
  }
  return clean;
};

// Global Academic Validation Helpers: prevent "0" / sentinel placeholders from displaying anywhere
export const isRealBatchName = (name) => {
  if (!name) return false;
  const s = String(name).trim().toLowerCase();
  return s !== "" && s !== "0" && s !== "none" && s !== "null" && s !== "undefined" && s !== "general";
};

export const isRealBatchId = (id) => {
  if (!id && id !== 0) return false;
  const s = String(id).trim();
  return s !== "" && s !== "0" && s !== "null" && s !== "undefined";
};

export const isRealCourseName = (name) => {
  if (!name) return false;
  const s = String(name).trim().toLowerCase();
  return s !== "" && s !== "0" && s !== "none" && s !== "null" && s !== "undefined" && s !== "general design";
};

// Normalize any date string (DD-MM-YYYY, YYYY-MM-DD, DD/MM/YYYY) to standard ISO YYYY-MM-DD
const toIsoDate = (val) => {
  if (!val) return "";
  const s = String(val).trim();
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  const ymd = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
};

// Numeric Date Formatter (DD/MM/YYYY) matching classic design
const formatNumericDate = (val) => {
  if (!val) return "—";
  if (typeof val === "string") {
    const match = val.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (match) {
      return `${match[1].padStart(2, "0")}/${match[2].padStart(2, "0")}/${match[3]}`;
    }
    const ymd = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymd) {
      return `${ymd[3]}/${ymd[2]}/${ymd[1]}`;
    }
  }
  const d = new Date(val);
  if (isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const StudentsPage = () => {
  const navigate = useNavigate();

  // Main Data States
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hiddenCount, setHiddenCount] = useState(0);

  // Dynamic Operational Settings
  const [branches, setBranches] = useState([]);
  const [coursesList, setCoursesList] = useState([]);
  const [batchesList, setBatchesList] = useState([]);

  // Filter Bar States
  const [startDate, setStartDate] = useState("11-11-2026");
  const [endDate, setEndDate] = useState(getTodayFormatted);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const debouncedSearchKeyword = useDebounce(searchKeyword, 400);

  // Checkbox Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortBy, setSortBy] = useState("id-desc");

  // React Select Options
  const branchOptions = useMemo(
    () => [
      { value: "", label: "All Branches" },
      ...branches.map((b) => ({ value: String(b.ID), label: b.branchname })),
    ],
    [branches]
  );

  const courseOptions = useMemo(
    () => [
      { value: "", label: "All Courses" },
      ...coursesList.map((c) => ({ value: c.name, label: c.name })),
    ],
    [coursesList]
  );

  const statusOptions = useMemo(
    () => [
      { value: "", label: "All Status" },
      { value: "1", label: "Active Only" },
      { value: "0", label: "Inactive Only" },
    ],
    []
  );

  const sortOptions = [
    { value: "id-desc", label: "Latest First (ID)" },
    { value: "name-asc", label: "Name (A-Z)" },
    { value: "course-asc", label: "Course (A-Z)" },
    { value: "fee-desc", label: "Fee (High to Low)" },
  ];

  const paymentModeOptions = [
    { value: "Cash", label: "Cash" },
    { value: "UPI / QR", label: "UPI / QR" },
    { value: "Net Banking", label: "Net Banking" },
    { value: "Credit / Debit Card", label: "Credit / Debit Card" },
    { value: "Cheque", label: "Cheque" },
  ];

  // Modal: Fee Details
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeStudent, setFeeStudent] = useState(null);
  const [feeStudentReportBreakdown, setFeeStudentReportBreakdown] = useState([]);
  const [selectedFeeCourseId, setSelectedFeeCourseId] = useState("");
  const [feeLoadingHistory, setFeeLoadingHistory] = useState(false);
  const [studentPaymentHistory, setStudentPaymentHistory] = useState([]);
  const [isSubmittingFeePayment, setIsSubmittingFeePayment] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentModeInput, setPaymentModeInput] = useState("Cash");
  const [paymentRemarksInput, setPaymentRemarksInput] = useState("");

  // Modal: Import Students Upload & Preview
  const [showImportUploadModal, setShowImportUploadModal] = useState(false);
  const [isDraggingImportFile, setIsDraggingImportFile] = useState(false);
  const importFileInputRef = useRef(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importRecords, setImportRecords] = useState([]);
  const [importStats, setImportStats] = useState({ total: 0, valid: 0, duplicates: 0, invalid: 0 });
  const [isImporting, setIsImporting] = useState(false);

  // Modal: + Course Enrollment
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [courseStudent, setCourseStudent] = useState(null);
  const [courseStudentReportBreakdown, setCourseStudentReportBreakdown] = useState([]);
  const [newCourseName, setNewCourseName] = useState("");
  const [newBatchName, setNewBatchName] = useState("");
  const [newCourseFee, setNewCourseFee] = useState("0");
  const [newAdditionalCharges, setNewAdditionalCharges] = useState("0");
  const [newDiscount, setNewDiscount] = useState("0");
  const [newDiscountReason, setNewDiscountReason] = useState("");
  const [newPaidAmount, setNewPaidAmount] = useState("0");
  const [newPaymentMode, setNewPaymentMode] = useState("Cash");
  const [newRemarks, setNewRemarks] = useState("");
  const [newCourseRemarks, setNewCourseRemarks] = useState("");
  const [isSubmittingNewAdmission, setIsSubmittingNewAdmission] = useState(false);

  // Modal: Edit Student
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [editFormData, setEditFormData] = useState({
    name: "",
    student_id: "",
    attendance_id: "",
    academic_session: "2026-27",
    gender: "Female",
    contact: "",
    email: "",
    branchid: "",
    course: "",
    batchid: "",
    batchname: "",
    status: 1,
    father_name: "",
    father_contact: "",
    mother_name: "",
    mother_contact: "",
    address1: "",
    address2: "",
    dob: "",
    city: "",
    state: "",
    pincode: "",
    total_fee: "0",
  });
  const [editSaving, setEditSaving] = useState(false);

  // Modal: Comprehensive 360° Student Report
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportStudent, setReportStudent] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportTab, setReportTab] = useState("attendance"); // "attendance" | "batches" | "fees" | "payments" | "profile"
  const [reportSearch, setReportSearch] = useState("");
  const [reportAttFilter, setReportAttFilter] = useState("all"); // "all" | "present" | "absent" | "late" | "upcoming"
  const [reportBatchFilter, setReportBatchFilter] = useState("all"); // "all" | "active" | "completed"

  // Load Operational Settings
  const loadOperationalSettings = useCallback(async () => {
    try {
      const [bRes, sRes, lmsRes] = await Promise.all([
        dashboardAPI.getBranches(),
        crmAPI.getOperationalSettings(),
        lmsAPI.getCourses().catch(() => null),
      ]);
      if (bRes.data?.success && Array.isArray(bRes.data.branches)) {
        setBranches(bRes.data.branches);
      } else if (sRes.data?.success && Array.isArray(sRes.data.branches)) {
        setBranches(sRes.data.branches);
      }
      const rawCourses =
        lmsRes?.data?.success && Array.isArray(lmsRes.data.courses)
          ? lmsRes.data.courses
          : Array.isArray(sRes?.data?.courses)
            ? sRes.data.courses
            : null;
      if (rawCourses) {
        setCoursesList(
          rawCourses.map((c) => ({
            id: c.ID,
            name: c.coursename || c.name || `Course #${c.ID}`,
            fee: c.fees || c.total_fee || 0,
          }))
        );
      }
      const rawBatches =
        lmsRes?.data?.success && Array.isArray(lmsRes.data.batches)
          ? lmsRes.data.batches
          : Array.isArray(sRes?.data?.batches)
            ? sRes.data.batches
            : null;
      if (rawBatches) {
        const courseMap = new Map((rawCourses || []).map((c) => [String(c.ID), c.coursename || c.name || ""]));
        setBatchesList(
          rawBatches.map((b) => {
            const resolvedCourseName =
              (b.course && courseMap.get(String(b.course))) || b.coursename || b.package || "";
            return {
              id: b.ID,
              name: b.batchname || b.name || `Batch #${b.ID}`,
              course: b.course,
              coursename: resolvedCourseName,
              package: b.package || resolvedCourseName,
              fees: b.fees !== undefined && b.fees !== null ? b.fees : "",
              fee: b.fees !== undefined && b.fees !== null ? b.fees : 0,
            };
          })
        );
      }
    } catch (err) {
      console.error("Error loading operational settings:", err);
    }
  }, []);

  // Fetch student Detailsrecords from API
  const fetchStudents = useCallback(async (overrideParams = null) => {
    setLoading(true);
    try {
      const params = { limit: "all" };
      const kw = overrideParams && overrideParams.search !== undefined ? overrideParams.search : debouncedSearchKeyword;
      const br = overrideParams && overrideParams.branchid !== undefined ? overrideParams.branchid : selectedBranch;
      const st = overrideParams && overrideParams.status !== undefined ? overrideParams.status : selectedStatus;
      const cr = overrideParams && overrideParams.course !== undefined ? overrideParams.course : selectedCourse;
      const sd = overrideParams && overrideParams.startdate !== undefined ? overrideParams.startdate : startDate;
      const ed = overrideParams && overrideParams.enddate !== undefined ? overrideParams.enddate : endDate;

      if (kw && kw.trim()) params.search = kw.trim();
      if (br && br !== "all") params.branchid = br;
      if (cr && cr !== "all") params.course = cr;
      if (sd) params.startdate = sd;
      if (ed) params.enddate = ed;
      const res = await crmAPI.getStudents(params);
      if (res.data?.success) {
        setStudents(res.data.students || []);
      } else {
        setStudents([]);
      }
      crmAPI.getHiddenItems().then((hRes) => {
        const count = hRes.data?.stats?.hiddenStudents ?? hRes.data?.hiddenStudents?.length;
        if (count !== undefined) {
          setHiddenCount(Number(count) || 0);
        }
      }).catch((err) => console.error("Error fetching hidden students count:", err));
    } catch (e) {
      console.error("Error fetching students:", e);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearchKeyword, selectedBranch, selectedCourse, startDate, endDate]);

  useEffect(() => {
    loadOperationalSettings();
    fetchStudents();
  }, [loadOperationalSettings, fetchStudents]);

  // Canonical student ID map
  const canonicalStudentIdMap = useMemo(() => {
    const map = new Map();
    students.forEach((s) => {
      const sid = s.student_id ? String(s.student_id).trim() : "";
      if (sid) {
        if (s.contact) map.set(s.contact.trim(), sid);
        if (s.name) map.set(s.name.trim().toLowerCase(), sid);
        if (s.email) map.set(s.email.trim().toLowerCase(), sid);
      }
    });
    return map;
  }, [students]);

  const getCanonicalStudentId = useCallback(
    (student) => {
      if (!student) return "";
      const contactKey = student.contact ? String(student.contact).trim() : "";
      const nameKey = student.name ? String(student.name).trim().toLowerCase() : "";
      const emailKey = student.email ? String(student.email).trim().toLowerCase() : "";
      return (
        (student.student_id ? String(student.student_id).trim() : "") ||
        (contactKey && canonicalStudentIdMap.get(contactKey)) ||
        (nameKey && canonicalStudentIdMap.get(nameKey)) ||
        (emailKey && canonicalStudentIdMap.get(emailKey))
      );
    },
    [canonicalStudentIdMap]
  );

  const alreadyTakenCourses = useMemo(() => {
    if (!courseStudent) return [];
    const sid = getCanonicalStudentId(courseStudent);
    return students
      .filter(
        (s) =>
          (sid && getCanonicalStudentId(s) === sid) ||
          (s.contact && courseStudent.contact && s.contact === courseStudent.contact) ||
          (s.name && courseStudent.name && s.name.toLowerCase() === courseStudent.name.toLowerCase())
      )
      .filter((s) => isRealCourseName(s.course) || isRealBatchName(s.batchname));
  }, [students, courseStudent, getCanonicalStudentId]);

  const feeStudentCourses = useMemo(() => {
    if (!feeStudent) return [];
    if (feeStudentReportBreakdown && feeStudentReportBreakdown.length > 0) {
      return feeStudentReportBreakdown.map((cb) => ({
        ...cb,
        ID: cb.id,
        id: cb.id,
      }));
    }
    const sid = getCanonicalStudentId(feeStudent);
    return students
      .filter(
        (s) =>
          (sid && getCanonicalStudentId(s) === sid) ||
          (s.contact && feeStudent.contact && s.contact === feeStudent.contact) ||
          (s.name && feeStudent.name && s.name.toLowerCase() === feeStudent.name.toLowerCase())
      )
      .filter((s) => isRealCourseName(s.course) || isRealBatchName(s.batchname) || (parseFloat(s.total_fee) || 0) > 0);
  }, [students, feeStudent, feeStudentReportBreakdown, getCanonicalStudentId]);

  // Batch-Wise Fee Calculation & Active Selection Hooks
  const availableFeeCourses = useMemo(() => {
    if (feeStudentCourses && feeStudentCourses.length > 0) return feeStudentCourses;
    return feeStudent ? [feeStudent] : [];
  }, [feeStudentCourses, feeStudent]);

  const selectedFeeCourseRecord = useMemo(() => {
    if (!feeStudent) return null;
    const found = availableFeeCourses.find((c) => String(c.ID) === String(selectedFeeCourseId));
    return found || availableFeeCourses[0] || feeStudent;
  }, [feeStudent, availableFeeCourses, selectedFeeCourseId]);

  const selectedCourseTotalFee = useMemo(() => {
    if (!selectedFeeCourseRecord) return 0;
    return Number(selectedFeeCourseRecord.total_fee || selectedFeeCourseRecord.net_fee || 0);
  }, [selectedFeeCourseRecord]);

  const selectedCourseAlreadyPaid = useMemo(() => {
    if (!selectedFeeCourseRecord) return 0;
    return Number(selectedFeeCourseRecord.paid_amount || 0);
  }, [selectedFeeCourseRecord]);

  const selectedCourseRemainingFee = useMemo(() => {
    return Math.max(0, selectedCourseTotalFee - selectedCourseAlreadyPaid);
  }, [selectedCourseTotalFee, selectedCourseAlreadyPaid]);

  const payingNowAmount = useMemo(() => {
    const val = Number(paymentAmount);
    return isNaN(val) || val < 0 ? 0 : val;
  }, [paymentAmount]);

  const balanceAfterPayment = useMemo(() => {
    return Math.max(0, selectedCourseRemainingFee - payingNowAmount);
  }, [selectedCourseRemainingFee, payingNowAmount]);

  const isCourseFullyPaid = selectedCourseRemainingFee === 0;

  const selectedBatchPaymentHistory = useMemo(() => {
    if (!studentPaymentHistory || studentPaymentHistory.length === 0) return [];
    if (!selectedFeeCourseRecord) return [];

    const admId = String(selectedFeeCourseRecord.id || selectedFeeCourseRecord.ID || "");
    const targetCourse = (selectedFeeCourseRecord.course || "").trim().toLowerCase();

    return studentPaymentHistory.filter((p) => {
      if (p.admission_id && admId && String(p.admission_id) === admId) return true;
      if (!p.admission_id && targetCourse) {
        const pCourse = (p.course || "").toLowerCase();
        const pRem = (p.remarks || "").toLowerCase();
        if (pCourse === targetCourse || pRem.includes(targetCourse)) return true;
      }
      return false;
    });
  }, [studentPaymentHistory, selectedFeeCourseRecord]);

  // Group raw student enrollment records by student entity so that a student enrolled in multiple courses appears in exactly ONE row
  const groupedStudents = useMemo(() => {
    if (!Array.isArray(students) || students.length === 0) return [];

    const studentGroupMap = new Map();

    students.forEach((rec) => {
      const sid = rec.student_id ? String(rec.student_id).trim() : "";
      // Only merge records sharing the same unique student_id; keep duplicate contacts/emails/names distinct
      const groupKey = sid ? `sid:${sid}` : `id:${rec.ID}`;

      if (!studentGroupMap.has(groupKey)) {
        studentGroupMap.set(groupKey, {
          primary: { ...rec },
          enrollments: [rec],
        });
      } else {
        const group = studentGroupMap.get(groupKey);
        group.enrollments.push(rec);
        // Enrich primary with more complete fields if any were missing
        if (!group.primary.student_id && rec.student_id) group.primary.student_id = rec.student_id;
        if (!group.primary.attendance_id && rec.attendance_id) group.primary.attendance_id = rec.attendance_id;
        if (!group.primary.contact && rec.contact) group.primary.contact = rec.contact;
        if (!group.primary.email && rec.email) group.primary.email = rec.email;
        if (!group.primary.branchid && rec.branchid) group.primary.branchid = rec.branchid;
        if (!group.primary.branchname && rec.branchname) group.primary.branchname = rec.branchname;
      }
    });

    return Array.from(studentGroupMap.values()).map(({ primary, enrollments }) => {
      const courseSet = new Set();
      const courseList = [];
      const batchSet = new Set();
      const batchList = [];
      const allIds = [];

      let totalFee = 0;
      let totalDiscount = 0;
      let totalNetFee = 0;
      let totalPaid = 0;
      let hasActive = false;

      enrollments.forEach((e) => {
        if (e.ID) allIds.push(e.ID);
        const c = (e.course || "").trim();
        if (c && c !== "0" && c.toLowerCase() !== "general design" && !courseSet.has(c.toLowerCase())) {
          courseSet.add(c.toLowerCase());
          courseList.push(c);
        }
        const b = (e.batchname || "").trim();
        if (b && b !== "0" && b.toLowerCase() !== "general" && !batchSet.has(b.toLowerCase())) {
          batchSet.add(b.toLowerCase());
          batchList.push(b);
        }

        const fee = parseFloat(e.total_fee) || 0;
        const disc = parseFloat(e.discount) || 0;
        const net = parseFloat(e.net_fee) || Math.max(0, fee - disc);
        const paid = parseFloat(e.paid_amount) || 0;

        totalFee += fee;
        totalDiscount += disc;
        totalNetFee += net;
        totalPaid += paid;

        if (e.status === 1 || e.status === "1" || e.status === undefined) {
          hasActive = true;
        }
      });

      const outstanding = Math.max(0, totalNetFee - totalPaid);

      let computedStatus = "Unpaid";
      if (totalNetFee > 0 && totalPaid >= totalNetFee) {
        computedStatus = "Paid";
      } else if (totalPaid > 0 && outstanding > 0) {
        computedStatus = "Partial";
      } else if (totalNetFee === 0 && totalPaid === 0) {
        computedStatus = "Complimentary";
      } else if (totalPaid > 0) {
        computedStatus = "Partial";
      }

      const coursesString = courseList.join(", ");
      const batchesString = batchList.join(", ");

      const resolvedCourse = courseList.length > 0 ? coursesString : (primary.course && isRealCourseName(primary.course) ? primary.course : "");
      const resolvedBatch = batchList.length > 0 ? batchesString : (primary.batchname && isRealBatchName(primary.batchname) ? primary.batchname : "");

      return {
        ...primary,
        allIds,
        enrollments,
        courses: courseList,
        course: resolvedCourse,
        batches: batchList,
        batchname: resolvedBatch,
        total_fee: String(totalFee),
        discount: String(totalDiscount),
        net_fee: String(totalNetFee),
        paid_amount: String(totalPaid),
        outstanding,
        computed_payment_status: computedStatus,
        status: hasActive ? 1 : 0,
      };
    });
  }, [students]);

  // KPI Statistics
  const totalCount = groupedStudents.length;
  const activeCount = useMemo(
    () =>
      groupedStudents.filter(
        (s) => s.status === 1 || s.status === "1" || s.status === undefined
      ).length,
    [groupedStudents]
  );
  const inactiveCount = useMemo(
    () => groupedStudents.filter((s) => s.status === 0 || s.status === "0").length,
    [groupedStudents]
  );
  const uniqueCoursesCount = useMemo(() => {
    const set = new Set();
    groupedStudents.forEach((s) => {
      if (Array.isArray(s.courses)) {
        s.courses.forEach((c) => set.add(c.trim()));
      } else if (s.course && s.course.trim()) {
        set.add(s.course.trim());
      }
    });
    return set.size;
  }, [groupedStudents]);

  const pctActive = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 100;

  // Client-side filtering logic
  const filteredStudents = useMemo(() => {
    return groupedStudents.filter((item) => {
      if (debouncedSearchKeyword.trim()) {
        const s = debouncedSearchKeyword.toLowerCase();
        const matchesName = (item.name || "").toLowerCase().includes(s);
        const matchesContact = (item.contact || "").toLowerCase().includes(s);
        const matchesId = (item.student_id || "").toLowerCase().includes(s) || (item.attendance_id || "").toLowerCase().includes(s);
        const matchesCourse =
          (item.course || "").toLowerCase().includes(s) ||
          (Array.isArray(item.courses) && item.courses.some((c) => c.toLowerCase().includes(s)));
        const matchesBatch =
          (item.batchname || "").toLowerCase().includes(s) ||
          (Array.isArray(item.batches) && item.batches.some((b) => b.toLowerCase().includes(s)));
        const matchesEmail = (item.email || "").toLowerCase().includes(s);
        if (!matchesName && !matchesContact && !matchesId && !matchesCourse && !matchesBatch && !matchesEmail) {
          return false;
        }
      }
      if (selectedStatus !== "") {
        const itemStatus = item.status !== undefined && item.status !== null ? String(item.status) : "1";
        if (itemStatus !== selectedStatus) return false;
      }
      if (selectedBranch !== "" && selectedBranch !== "all") {
        if (String(item.branchid || "") !== String(selectedBranch)) return false;
      }
      if (selectedCourse !== "" && selectedCourse !== "all") {
        const courseMatches =
          (item.course || "").toLowerCase() === selectedCourse.toLowerCase() ||
          (Array.isArray(item.courses) &&
            item.courses.some((c) => c.toLowerCase() === selectedCourse.toLowerCase()));
        if (!courseMatches) return false;
      }
      if (startDate) {
        const recDate = item.date || item.register_date || item.admission_date || item.createdon || "";
        const sNorm = toIsoDate(startDate);
        const rNorm = toIsoDate(recDate);
        if (rNorm && sNorm && rNorm < sNorm) return false;
      }
      if (endDate) {
        const recDate = item.date || item.register_date || item.admission_date || item.createdon || "";
        const eNorm = toIsoDate(endDate);
        const rNorm = toIsoDate(recDate);
        if (rNorm && eNorm && rNorm > eNorm) return false;
      }
      return true;
    });
  }, [groupedStudents, debouncedSearchKeyword, selectedStatus, selectedBranch, selectedCourse, startDate, endDate]);

  // Sort filtered students
  const sortedStudents = useMemo(() => {
    const list = [...filteredStudents];
    if (sortBy === "name-asc") {
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else if (sortBy === "course-asc") {
      const getCourse = (s) => (Array.isArray(s.courses) ? s.courses[0] : s.course) || "";
      list.sort((a, b) => getCourse(a).localeCompare(getCourse(b)));
    } else if (sortBy === "fee-desc") {
      list.sort((a, b) => Number(b.total_fee || 0) - Number(a.total_fee || 0));
    } else {
      list.sort((a, b) => {
        const idDiff = Number(b.ID || 0) - Number(a.ID || 0);
        if (idDiff !== 0) return idDiff;
        return Number(b.student_id || 0) - Number(a.student_id || 0);
      });
    }
    return list;
  }, [filteredStudents, sortBy]);

  // Reset pagination when filter criteria change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchKeyword, selectedStatus, selectedBranch, selectedCourse, startDate, endDate, sortBy]);

  // Pagination calculations
  const totalPages = Math.max(
    1,
    Math.ceil(
      sortedStudents.length /
      (pageSize === "all" ? sortedStudents.length || 1 : pageSize)
    )
  );

  const paginatedStudents = useMemo(() => {
    if (pageSize === "all") return sortedStudents;
    const start = (currentPage - 1) * pageSize;
    return sortedStudents.slice(start, start + pageSize);
  }, [sortedStudents, currentPage, pageSize]);

  // Checkbox Selection
  const isAllSelected =
    paginatedStudents.length > 0 &&
    paginatedStudents.every((s) => {
      const ids = s.allIds || [s.ID];
      return ids.some((id) =>
        selectedIds.some((sId) => String(sId) === String(id))
      );
    });

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const pageIds = paginatedStudents.flatMap((s) => s.allIds || [s.ID]);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    } else {
      const pageIds = new Set(
        paginatedStudents.flatMap((s) => s.allIds || [s.ID]).map(String)
      );
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(String(id))));
    }
  };

  const handleSelectRow = (rowOrId) => {
    const targetIds =
      typeof rowOrId === "object" && rowOrId !== null
        ? rowOrId.allIds || [rowOrId.ID]
        : [rowOrId];
    const isSelected = targetIds.some((id) =>
      selectedIds.some((sId) => String(sId) === String(id))
    );
    if (isSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !targetIds.some((tId) => String(tId) === String(id)))
      );
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...targetIds])));
    }
  };

  const handleToggleSelect = handleSelectRow;

  // Card filter click handler
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setSelectedStatus("");
    } else if (filterType === "active") {
      setSelectedStatus((prev) => (prev === "1" ? "" : "1"));
    } else if (filterType === "inactive") {
      setSelectedStatus((prev) => (prev === "0" ? "" : "0"));
    } else if (filterType === "courses") {
      setSelectedCourse("");
    } else if (filterType === "hidden-students" || filterType === "deleted") {
      navigate("/hidden-items?tab=students");
    }
  };

  // Bulk Actions
  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) {
      showWarning("Please select at least one student record.");
      return;
    }
    if (action === "Delete" || action === "Hide") {
      const confirmed = await showHideConfirm({
        entityType: "student",
        count: selectedIds.length,
        isBulk: true,
      });
      if (!confirmed) return;
      try {
        await crmAPI.bulkHideStudents(selectedIds);
        showSuccess("Student hidden successfully.");
      } catch (err) {
        console.error("Bulk hide error:", err);
        showError("Failed to hide selected students.");
      }
      fetchStudents();
      setSelectedIds([]);
      return;
    }
    if (selectedIds.length === 0) {
      showWarning("Please select at least one student record.");
      return;
    }
    const actionText =
      action === "Delete"
        ? "delete selected student(s)"
        : action === "ON"
          ? "set selected student(s) to Active"
          : "set selected student(s) to Inactive";
    const title =
      action === "Delete"
        ? "Confirm Delete"
        : action === "ON"
          ? "Confirm Activation"
          : "Confirm Deactivation";
    const confirmButtonText =
      action === "Delete"
        ? "Yes, Delete"
        : action === "ON"
          ? "Yes, Set Active"
          : "Yes, Set Inactive";

    const confirmed = await showConfirm(
      `Are you sure you want to ${actionText} (${selectedIds.length} record(s))?`,
      {
        title,
        confirmButtonText,
        isDanger: action !== "ON",
      }
    );
    if (!confirmed) {
      return;
    }
    try {
      await crmAPI.bulkStudents(selectedIds, action);
      const pastTense =
        action === "Delete"
          ? "deleted"
          : action === "ON"
            ? "set to Active"
            : "set to Inactive";
      showSuccess(`Selected student(s) ${pastTense} successfully.`);
    } catch (err) {
      console.error("Bulk action error:", err);
      showError("Failed to execute action on selected students.");
    }
    fetchStudents();
    setSelectedIds([]);
  };

  // Reset Filters
  const handleReset = () => {
    setStartDate("11-11-2026");
    setEndDate(getTodayFormatted());
    setSelectedBranch("");
    setSelectedCourse("");
    setSelectedStatus("");
    setSearchKeyword("");
    setSortBy("id-desc");
    setSelectedIds([]);
    setCurrentPage(1);
    fetchStudents({
      search: "",
      branchid: "",
      status: "",
      course: "",
      startdate: "",
      enddate: "",
    });
  };

  const handleSearch = () => {
    setCurrentPage(1);
    fetchStudents();
  };

  // Edit Student Modal Handlers
  const openEditModal = (student) => {
    setEditingStudent(student);
    setEditFormData({
      name: student.name || "",
      student_id: student.student_id ? String(student.student_id) : "",
      attendance_id: student.attendance_id ? String(student.attendance_id) : "",
      academic_session: student.academic_session || "2026-27",
      gender: student.gender || "Female",
      contact: student.contact || "",
      email: student.email || "",
      branchid: String(student.branchid || ""),
      course: student.course || (Array.isArray(student.courses) && student.courses[0]) || "",
      batchid: String(student.batchid || ""),
      batchname: student.batchname || (Array.isArray(student.batches) && student.batches[0]) || "",
      status: student.status !== undefined && student.status !== null ? Number(student.status) : 1,
      father_name: student.father_name || "",
      father_contact: student.father_contact || "",
      mother_name: student.mother_name || "",
      mother_contact: student.mother_contact || "",
      address1: student.address1 || "",
      address2: student.address2 || "",
      dob: student.dob ? String(student.dob).slice(0, 10) : "",
      city: student.city || "",
      state: student.state || "",
      pincode: student.pincode || "",
      total_fee: String(student.net_fee || student.total_fee || "0"),
    });
    setEditModalOpen(true);
  };

  const handleSaveStudentEdit = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    if (!editFormData.name.trim()) {
      showError("Student name is required.");
      return;
    }
    setEditSaving(true);
    try {
      const payload = {
        name: editFormData.name.trim(),
        student_id: editFormData.student_id.trim() || undefined,
        academic_session: editFormData.academic_session,
        gender: editFormData.gender,
        contact: editFormData.contact.trim() || undefined,
        email: editFormData.email.trim() || undefined,
        branchid: editFormData.branchid || "",
        course: editFormData.course || undefined,
        batchid: editFormData.batchid || undefined,
        batchname: editFormData.batchname || undefined,
        status: Number(editFormData.status),
        father_name: editFormData.father_name.trim(),
        father_contact: editFormData.father_contact.trim(),
        mother_name: editFormData.mother_name.trim(),
        mother_contact: editFormData.mother_contact.trim(),
        address1: editFormData.address1.trim(),
        address2: editFormData.address2.trim(),
        dob: editFormData.dob || undefined,
        city: editFormData.city.trim() || undefined,
        state: editFormData.state.trim() || undefined,
        pincode: editFormData.pincode.trim() || undefined,
        total_fee: editFormData.total_fee || "0",
      };
      const res = await crmAPI.updateStudent(editingStudent.ID, payload);
      if (res.data?.success || res.status === 200) {
        showSuccess(`Student "${editFormData.name.trim()}" updated successfully.`);
        setEditModalOpen(false);
        fetchStudents();
      } else {
        showError(res.data?.message || "Failed to update student record.");
      }
    } catch (err) {
      console.error("Error updating student:", err);
      showError(err.response?.data?.message || err.message || "Failed to update student record.");
    } finally {
      setEditSaving(false);
    }
  };

  // Fee Details Modal
  const openFeeModal = async (student) => {
    setFeeStudent(student);
    const initialId = String(student.ID || "");
    setSelectedFeeCourseId(initialId);
    setPaymentAmount("");
    setPaymentModeInput("Cash");
    setPaymentRemarksInput("");
    setFeeModalOpen(true);
    setFeeLoadingHistory(true);
    setFeeStudentReportBreakdown([]);
    try {
      const res = await crmAPI.getStudentReport(student.ID || student.student_id);
      if (res?.data?.courseBreakdown && res.data.courseBreakdown.length > 0) {
        setFeeStudentReportBreakdown(res.data.courseBreakdown);
        if (res.data.courseBreakdown[0]?.id) {
          setSelectedFeeCourseId(String(res.data.courseBreakdown[0].id));
        }
      }
      if (res?.data?.payments) {
        setStudentPaymentHistory(res.data.payments);
      } else {
        setStudentPaymentHistory([]);
      }
    } catch (err) {
      console.warn("Failed to fetch payment history:", err);
      setStudentPaymentHistory([]);
    } finally {
      setFeeLoadingHistory(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!feeStudent || !selectedFeeCourseRecord) {
      showWarning("Please select a valid course/batch.");
      return;
    }

    const payAmount = Number(paymentAmount);
    if (!payAmount || isNaN(payAmount) || payAmount <= 0) {
      showWarning("Please enter a valid payment amount.");
      return;
    }

    if (selectedCourseRemainingFee <= 0) {
      showWarning("This course/batch is already fully paid. No further payments can be collected.");
      return;
    }

    if (payAmount > selectedCourseRemainingFee) {
      showWarning(
        `Payment amount (₹${payAmount.toLocaleString()}) cannot exceed the remaining balance of ₹${selectedCourseRemainingFee.toLocaleString()}.`
      );
      return;
    }

    const targetAdmissionId = selectedFeeCourseRecord.id || selectedFeeCourseRecord.admission_id;
    const targetEnrollmentId = selectedFeeCourseRecord.ID || targetAdmissionId;
    const currentPaid = Number(selectedFeeCourseRecord.paid_amount || 0);
    const updatedPaid = currentPaid + payAmount;
    const newPaymentStatus = updatedPaid >= selectedCourseTotalFee ? "Paid" : "Partial";

    setIsSubmittingFeePayment(true);
    try {
      const finalRemarks = paymentRemarksInput.trim()
        ? paymentRemarksInput.trim()
        : `Fee payment for ${selectedFeeCourseRecord.course || "Course"}${isRealBatchName(selectedFeeCourseRecord.batchname) ? ` (${selectedFeeCourseRecord.batchname})` : ""
        }`;

      const payload = {
        admission_id: targetAdmissionId,
        student_id: selectedFeeCourseRecord.student_id || String(targetEnrollmentId),
        student_pk_id: targetEnrollmentId,
        amount: payAmount,
        payment_mode: paymentModeInput,
        name: selectedFeeCourseRecord.name || feeStudent.name,
        contact: selectedFeeCourseRecord.contact || feeStudent.contact,
        course: selectedFeeCourseRecord.course,
        batchname: selectedFeeCourseRecord.batchname,
        transaction_date: new Date().toISOString().slice(0, 10),
        remarks: finalRemarks,
      };

      await crmAPI.recordFeeReceipt(payload);

      showSuccess(
        `Payment of ₹${payAmount.toLocaleString()} recorded successfully for ${selectedFeeCourseRecord.course || "course"
        }.`
      );
      setPaymentAmount("");
      setPaymentRemarksInput("");

      // Refresh student records across the entire app
      await fetchStudents();

      // Refresh payment history inside the open ledger modal
      try {
        const repRes = await crmAPI.getStudentReport(targetEnrollmentId || feeStudent.ID);
        if (repRes?.data?.courseBreakdown) {
          setFeeStudentReportBreakdown(repRes.data.courseBreakdown);
        }
        if (repRes?.data?.payments) {
          setStudentPaymentHistory(repRes.data.payments);
        }
      } catch (_) { }
    } catch (err) {
      console.error("Payment submission failed:", err);
      // Fallback: update student table record directly
      try {
        await crmAPI.updateStudent(targetEnrollmentId, {
          paid_amount: String(updatedPaid),
          paymentstatus: newPaymentStatus,
          payment_mode: paymentModeInput,
          remarks: paymentRemarksInput.trim() || undefined,
        });
        showSuccess(`Payment of ₹${payAmount.toLocaleString()} updated successfully.`);
        setPaymentAmount("");
        setPaymentRemarksInput("");
        await fetchStudents();
      } catch (subErr) {
        showError(err.response?.data?.message || subErr.message || "Failed to record fee payment.");
      }
    } finally {
      setIsSubmittingFeePayment(false);
    }
  };

  // Filter batches matching currently selected course in enrollment modal
  const getBatchesForCourse = useCallback((courseNameOrId, batches = batchesList, courses = coursesList) => {
    if (!courseNameOrId) return [];
    const q = String(courseNameOrId).trim().toLowerCase();
    const foundCourse = (courses || []).find(
      (c) => (c.name || "").trim().toLowerCase() === q || String(c.id) === q
    );
    const courseIdStr = foundCourse ? String(foundCourse.id) : "";
    const courseNameStr = foundCourse ? (foundCourse.name || "").trim().toLowerCase() : q;

    return (batches || []).filter((b) => {
      const bCourseStr = String(b.course || "").trim();
      const bCourseName = (b.coursename || "").trim().toLowerCase();
      const bPackage = (b.package || "").trim().toLowerCase();

      // 1. Direct course ID match (e.g. b.course === course.id)
      if (courseIdStr && bCourseStr && bCourseStr === courseIdStr) return true;

      // 2. Exact course name or package match
      if (bCourseName && (bCourseName === courseNameStr || bCourseName === q)) return true;
      if (bPackage && (bPackage === courseNameStr || bPackage === q)) return true;

      // 3. Substring match for descriptive course names (length > 3)
      if (courseNameStr.length > 3) {
        if (bCourseName && (bCourseName.includes(courseNameStr) || courseNameStr.includes(bCourseName))) return true;
        if (bPackage && (bPackage.includes(courseNameStr) || courseNameStr.includes(bPackage))) return true;
      }

      return false;
    });
  }, [batchesList, coursesList]);

  const getBatchesForSelectedCourse = useCallback(
    (cName) => {
      if (!cName) return [];
      const cLower = cName.trim().toLowerCase();
      const matchedCourseObj = (coursesList || []).find(
        (c) => (c.name || "").trim().toLowerCase() === cLower
      );
      const matchedCourseId = matchedCourseObj?.id;

      return (batchesList || []).filter((b) => {
        if (
          matchedCourseId &&
          (String(b.course) === String(matchedCourseId) ||
            String(b.course_id) === String(matchedCourseId) ||
            String(b.courseid) === String(matchedCourseId))
        ) {
          return true;
        }
        const bCourseLower = (b.coursename || b.package || "")
          .trim()
          .toLowerCase();
        if (bCourseLower && bCourseLower === cLower) return true;
        return false;
      });
    },
    [batchesList, coursesList]
  );

  const availableBatches = useMemo(() => {
    return getBatchesForSelectedCourse(newCourseName);
  }, [newCourseName, getBatchesForSelectedCourse]);

  const courseModalOptions = useMemo(() => {
    return (coursesList || []).map((c) => ({
      value: c.name,
      label: c.name,
    }));
  }, [coursesList]);

  const batchModalOptions = useMemo(() => {
    if (!newCourseName) {
      return [{ value: "", label: "Select Course First", isDisabled: true }];
    }
    if (availableBatches.length === 0) {
      return [{ value: "", label: "No batch is available", isDisabled: true }];
    }
    return availableBatches.map((b) => {
      const bName = b.name || b.batchname;
      const bFee = b.fees || b.fee;
      const feeLabel =
        bFee !== undefined && bFee !== null && String(bFee).trim() !== "" && Number(bFee) > 0
          ? ` (₹${Number(bFee).toLocaleString()})`
          : "";
      return {
        value: bName,
        label: `${bName}${feeLabel}`,
      };
    });
  }, [newCourseName, availableBatches]);

  const modalSelectStyles = useMemo(
    () => ({
      control: (base, state) => ({
        ...base,
        minHeight: "42px",
        height: "42px",
        borderRadius: "8px",
        borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.2)" : "none",
        fontSize: "13px",
        fontWeight: 600,
        backgroundColor: "#ffffff",
        "&:hover": { borderColor: state.isFocused ? "#3b82f6" : "#94a3b8" },
      }),
      valueContainer: (base) => ({ ...base, padding: "0 10px" }),
      singleValue: (base) => ({ ...base, color: "#1e293b", fontWeight: 600 }),
      placeholder: (base) => ({ ...base, color: "#94a3b8", fontWeight: 500 }),
      menuPortal: (base) => ({ ...base, zIndex: 999999 }),
      menu: (base) => ({
        ...base,
        borderRadius: "8px",
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
        border: "1px solid #e2e8f0",
      }),
      option: (base, state) => ({
        ...base,
        fontSize: "13px",
        fontWeight: state.isSelected ? 700 : 500,
        backgroundColor: state.isSelected
          ? "#2563eb"
          : state.isFocused
            ? "#eff6ff"
            : "transparent",
        color: state.isSelected ? "#ffffff" : "#1e293b",
        cursor: "pointer",
        padding: "8px 12px",
      }),
    }),
    []
  );

  const handleCourseChange = (courseName) => {
    setNewCourseName(courseName);
    if (!courseName) {
      setNewBatchName("");
      setNewCourseFee("0");
      return;
    }
    const matching = getBatchesForSelectedCourse(courseName);
    if (matching.length > 0) {
      const chosen = matching[0];
      const chosenName = chosen.name || chosen.batchname;
      setNewBatchName(chosenName);
      const bFee = chosen.fees || chosen.fee;
      if (bFee !== undefined && bFee !== null && String(bFee).trim() !== "" && Number(bFee) > 0) {
        setNewCourseFee(String(bFee));
      } else {
        setNewCourseFee("0");
      }
    } else {
      setNewBatchName("");
      setNewCourseFee("0");
    }
  };

  const handleBatchChange = (batchName) => {
    setNewBatchName(batchName);
    if (!batchName) {
      setNewCourseFee("0");
      return;
    }
    const chosenBatch = (availableBatches || []).find(
      (b) => (b.name || b.batchname) === batchName
    );
    if (chosenBatch) {
      const bFee = chosenBatch.fees || chosenBatch.fee;
      if (bFee !== undefined && bFee !== null && String(bFee).trim() !== "" && Number(bFee) > 0) {
        setNewCourseFee(String(bFee));
      } else {
        setNewCourseFee("0");
      }
    } else {
      setNewCourseFee("0");
    }
  };

  const enrolledCoursesList = useMemo(() => {
    if (courseStudentReportBreakdown && courseStudentReportBreakdown.length > 0) {
      return courseStudentReportBreakdown;
    }
    return alreadyTakenCourses;
  }, [courseStudentReportBreakdown, alreadyTakenCourses]);

  // + Course Modal
  const openCourseModal = async (student) => {
    const canonicalId =
      getCanonicalStudentId(student) || student.student_id || String(student.ID);
    setCourseStudent({
      ...student,
      student_id: canonicalId,
    });
    setCourseStudentReportBreakdown([]);
    setNewCourseName("");
    setNewBatchName("");
    setNewCourseFee("0");
    setNewAdditionalCharges("0");
    setNewDiscount("0");
    setNewDiscountReason("");
    setNewPaidAmount("0");
    setNewPaymentMode("Cash");
    setNewRemarks("");
    setCourseModalOpen(true);

    try {
      const rep = await crmAPI.getStudentReport(student.ID || student.student_id);
      if (rep?.data?.courseBreakdown) {
        setCourseStudentReportBreakdown(rep.data.courseBreakdown);
      }
    } catch (_err) { }

    let freshBatches = batchesList;
    let freshCourses = coursesList;

    try {
      const [sRes, lmsRes] = await Promise.all([
        crmAPI.getOperationalSettings(),
        lmsAPI.getCourses().catch(() => null),
      ]);
      const rawCourses =
        lmsRes?.data?.success && Array.isArray(lmsRes.data.courses)
          ? lmsRes.data.courses
          : Array.isArray(sRes?.data?.courses)
            ? sRes.data.courses
            : null;
      if (rawCourses) {
        freshCourses = rawCourses.map((c) => ({
          id: c.ID,
          name: c.coursename || c.name || `Course #${c.ID}`,
          fee: c.fees || c.total_fee || 0,
        }));
        setCoursesList(freshCourses);
      }
      const rawBatches =
        lmsRes?.data?.success && Array.isArray(lmsRes.data.batches)
          ? lmsRes.data.batches
          : Array.isArray(sRes?.data?.batches)
            ? sRes.data.batches
            : null;
      if (rawBatches) {
        const courseMap = new Map((rawCourses || []).map((c) => [String(c.ID), c.coursename || c.name || ""]));
        freshBatches = rawBatches.map((b) => {
          const resolvedCourseName =
            (b.course && courseMap.get(String(b.course))) || b.coursename || b.package || "";
          return {
            id: b.ID,
            name: b.batchname || b.name || `Batch #${b.ID}`,
            course: b.course,
            coursename: resolvedCourseName,
            package: b.package || resolvedCourseName,
            fees: b.fees !== undefined && b.fees !== null ? b.fees : "",
            fee: b.fees !== undefined && b.fees !== null ? b.fees : 0,
          };
        });
        setBatchesList(freshBatches);
      }
    } catch (fetchErr) {
      console.warn("Could not refresh settings for course modal:", fetchErr);
    }
  };

  const handleCompleteNewCourseAdmission = async (e) => {
    e.preventDefault();
    if (!courseStudent) {
      showWarning("Please select a student first");
      return;
    }
    if (!newCourseName.trim()) {
      showWarning("Please select a Course for admission");
      return;
    }

    setIsSubmittingNewAdmission(true);
    try {
      const chosenBatch = (batchesList || []).find(
        (b) => (b.name || b.batchname) === newBatchName
      );

      const netCalc = Math.max(
        0,
        (parseFloat(newCourseFee) || 0) +
        (parseFloat(newAdditionalCharges) || 0) -
        (parseFloat(newDiscount) || 0)
      );

      const canonicalId =
        getCanonicalStudentId(courseStudent) ||
        courseStudent.student_id ||
        String(courseStudent.ID);

      const payload = {
        student_id: canonicalId,
        student_pk_id: courseStudent.ID,
        name: courseStudent.name,
        contact: courseStudent.contact || "",
        email: courseStudent.email || "",
        branchid: courseStudent.branchid || undefined,
        course: newCourseName,
        batchname: newBatchName || undefined,
        batchid: chosenBatch?.id || chosenBatch?.ID || undefined,
        total_fee: newCourseFee || "0",
        additional_charges: newAdditionalCharges || "0",
        discount: newDiscount || "0",
        discount_reason: newDiscountReason.trim(),
        paid_amount: newPaidAmount || "0",
        net_fee: String(netCalc),
        sessionid: courseStudent.sessionid || "2025-26",
        admission_date: new Date().toISOString().split("T")[0],
        admission_type: "Regular",
        payment_mode: newPaymentMode || "Cash",
        remarks: newRemarks ? newRemarks.trim() : "",
        status: 1,
      };

      const res = await crmAPI.createAdmission(payload);
      if (res?.data?.success) {
        showSuccess(
          `Student ${courseStudent.name} (#${canonicalId}) enrolled in ${newCourseName} successfully!`
        );
        setCourseModalOpen(false);
        setNewCourseName("");
        setNewBatchName("");
        setNewCourseFee("0");
        setNewAdditionalCharges("0");
        setNewDiscount("0");
        setNewDiscountReason("");
        setNewPaidAmount("0");
        setNewPaymentMode("Cash");
        setNewRemarks("");
        fetchStudents();
      }
    } catch (err) {
      showError(err.response?.data?.message || "Failed to complete course admission");
    } finally {
      setIsSubmittingNewAdmission(false);
    }
  };

  // Delete Single Student with Comprehensive Cascade Warning
  const handleHideSingleStudent = async (student) => {
    const confirmed = await showHideConfirm({
      entityType: "student",
      entityName: student.name,
      count: 1,
      isBulk: false,
    });
    if (!confirmed) return;

    try {
      const idsToHide =
        Array.isArray(student.allIds) && student.allIds.length > 0
          ? student.allIds
          : [student.ID];
      await crmAPI.bulkHideStudents(idsToHide);
      showSuccess("Student hidden successfully.");
      fetchStudents();
    } catch (err) {
      console.error("Error hiding student:", err);
      showError("Failed to hide student record.");
    }
  };

  const handleDeleteSingleStudent = handleHideSingleStudent;
  const handleDeleteSingleStudent_LEGACY = async (student) => {
    const confirmed = await showCascadeDeleteConfirm({
      entityType: "student",
      entityName: student.name,
      count: 1,
      isBulk: false,
    });
    if (!confirmed) return;

    try {
      const idsToDelete =
        Array.isArray(student.allIds) && student.allIds.length > 0
          ? student.allIds
          : [student.ID];
      await crmAPI.bulkStudents(idsToDelete, "Delete");
      showSuccess(`Student "${student.name}" and all associated academic records deleted successfully.`);
      fetchStudents();
    } catch (err) {
      console.error("Error deleting student:", err);
      showError("Failed to delete student record.");
    }
  };

  // Format Currency (₹)
  const formatCurrency = (val) => {
    if (val === null || val === undefined || val === "" || isNaN(val)) return "₹0";
    return `₹${Number(val).toLocaleString("en-IN")}`;
  };

  // Fallback Student Report Data Generator (Ensures robust 360° reporting even offline)
  const buildFallbackStudentReport = (student) => {
    const studentDbId = student.ID || 1;
    const studentCode = getCanonicalStudentId(student) || student.student_id || `STU-${studentDbId}`;
    const studentName = student.name || "Student";

    const isRealBatch = (bName, bId) => {
      const nameStr = String(bName || "").trim().toLowerCase();
      const idStr = String(bId || "").trim();
      const isInvalidName = !nameStr || nameStr === "0" || nameStr === "none" || nameStr === "null" || nameStr === "undefined" || nameStr === "general";
      const isInvalidId = !idStr || idStr === "0" || idStr === "null" || idStr === "undefined";
      return !(isInvalidName && isInvalidId);
    };

    const isRealCourse = (cName) => {
      const nameStr = String(cName || "").trim().toLowerCase();
      return nameStr !== "" && nameStr !== "0" && nameStr !== "none" && nameStr !== "null" && nameStr !== "undefined" && nameStr !== "general design";
    };

    const courseTitle = isRealCourse(student.course) ? student.course : "";
    const batchTitle = isRealBatch(student.batchname, student.batchid) ? student.batchname : "";
    const branchTitle = branches.find((b) => String(b.ID) === String(student.branchid))?.branchname || "Main Campus";

    let totalFee = parseFloat(student.total_fee) || 0;
    let discount = parseFloat(student.discount) || 0;
    let netFee = Math.max(0, totalFee - discount);
    let paidAmount = parseFloat(student.paid_amount) || 0;
    let outstanding = Math.max(0, netFee - paidAmount);

    let enrolledBatches = [];
    let courseBreakdown = [];

    if (Array.isArray(student.enrollments) && student.enrollments.length > 0) {
      const validEnrollments = student.enrollments.filter(
        (e) => isRealBatch(e.batchname, e.batchid) || isRealCourse(e.course)
      );

      if (validEnrollments.length > 0) {
        totalFee = 0;
        discount = 0;
        netFee = 0;
        paidAmount = 0;

        validEnrollments.forEach((e, idx) => {
          const fee = parseFloat(e.total_fee) || 0;
          const disc = parseFloat(e.discount) || 0;
          const net = Math.max(0, fee - disc);
          const paid = parseFloat(e.paid_amount) || 0;
          const due = Math.max(0, net - paid);

          totalFee += fee;
          discount += disc;
          netFee += net;
          paidAmount += paid;

          if (isRealBatch(e.batchname, e.batchid)) {
            enrolledBatches.push({
              ID: e.batchid || 100 + idx,
              batchname: e.batchname || `Batch #${idx + 1}`,
              coursename: isRealCourse(e.course) ? e.course : "Design Program",
              faculty: "Faculty Mentor",
              center_name: e.branchname || branchTitle,
              batch_type: "Regular Program Batch",
              year: "2026-27",
              timings: "10:00 AM - 01:00 PM",
              status: e.status ?? 1,
              total_fee: fee,
              discount: disc,
              net_fee: net,
              paid_amount: paid,
              outstanding: due,
              paymentstatus: due === 0 && paid > 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid",
            });
          }

          if (isRealCourse(e.course)) {
            courseBreakdown.push({
              id: e.ID || idx + 1,
              course: e.course,
              batchname: e.batchname || "Main Batch",
              total_fee: fee,
              discount: disc,
              net_fee: net,
              paid_amount: paid,
              outstanding: due,
              status: e.status ?? 1,
              admission_date: e.admission_date || e.createdon || "",
              paymentstatus: due === 0 && paid > 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid",
            });
          }
        });

        outstanding = Math.max(0, netFee - paidAmount);
      }
    } else if (batchTitle) {
      enrolledBatches = [
        {
          ID: student.batchid && String(student.batchid) !== "0" ? student.batchid : 101,
          batchname: batchTitle,
          coursename: courseTitle || "Design Program",
          faculty: "Faculty Mentor",
          center_name: branchTitle,
          batch_type: "Regular Weekday Batch",
          year: "2026-27",
          timings: "10:00 AM - 01:00 PM",
          status: 1,
          total_fee: totalFee,
          discount: discount,
          net_fee: netFee,
          paid_amount: paidAmount,
          outstanding: outstanding,
          paymentstatus: paidAmount >= netFee && netFee > 0 ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid",
        },
      ];
      if (courseTitle) {
        courseBreakdown = [
          {
            id: studentDbId,
            course: courseTitle,
            batchname: batchTitle,
            total_fee: totalFee,
            discount: discount,
            net_fee: netFee,
            paid_amount: paidAmount,
            outstanding: outstanding,
            status: 1,
            admission_date: student.admission_date || student.createdon || "",
            paymentstatus: paidAmount >= netFee && netFee > 0 ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid",
          },
        ];
      }
    }

    const collectionRate = netFee > 0 ? Math.min(100, Math.round((paidAmount / netFee) * 100)) : 100;
    const computedPaymentStatus =
      paidAmount >= netFee && netFee > 0
        ? "Paid"
        : paidAmount > 0 && outstanding > 0
          ? "Partial"
          : "Unpaid";

    // Fallback payment receipts (from actual student paid amount)
    const recentPayments = [];
    if (paidAmount > 0) {
      recentPayments.push({
        id: `adm-${studentDbId}`,
        student_id: studentDbId,
        student_code: studentCode,
        student_name: studentName,
        payment_date: student.admission_date || student.register_date || "2026-11-14",
        payment_amount: paidAmount,
        payment_mode: student.payment_mode || "Cash",
        transaction_id: student.transaction_id || `TXN-${studentDbId}-01`,
        status: "Verified",
      });
    }

    return {
      success: true,
      student: {
        ...student,
        computedPaymentStatus,
        net_fee: netFee,
        total_fee: totalFee,
        discount: discount,
        paid_amount: paidAmount,
        outstanding,
      },
      courseBreakdown,
      batches: enrolledBatches,
      classes: [],
      payments: recentPayments,
      stats: {
        totalBatches: enrolledBatches.length,
        totalClasses: 0,
        classesTaken: 0,
        classesAttended: 0,
        classesAbsent: 0,
        classesLate: 0,
        attendanceRate: 0,
        totalFee,
        discount,
        netFee,
        paidAmount,
        outstanding,
        collectionRate,
        computedPaymentStatus,
      },
    };
  };

  // Open Student Comprehensive Report Modal
  // Open Student Panel (student.pahaldesign.com) as this specific student
  const handleOpenStudentPanel = async (student) => {
    if (!student?.ID) return;
    const popup = window.open("about:blank", "_blank");
    try {
      const res = await crmAPI.impersonateStudent(student.ID);
      if (res.data?.success && res.data.portalUrl) {
        if (popup) {
          popup.location.href = res.data.portalUrl;
        } else {
          window.location.href = res.data.portalUrl;
        }
      } else {
        if (popup) popup.close();
        showError(res.data?.message || "Could not open Student Panel for this student.");
      }
    } catch (err) {
      if (popup) popup.close();
      showError(err?.response?.data?.message || "Failed to access Student Panel for this student.");
    }
  };

  const handleOpenStudentReport = async (student, initialTab = "attendance") => {
    setReportStudent(student);
    setReportTab(initialTab);
    setReportSearch("");
    setReportAttFilter("all");
    setReportBatchFilter("all");
    setShowReportModal(true);
    setReportLoading(true);

    try {
      const res = await crmAPI.getStudentReport(student.ID || student.student_id);
      if (res && res.data && res.data.success) {
        setReportData(res.data);
      } else if (res && res.data && res.data.student) {
        setReportData(res.data);
      } else {
        setReportData(buildFallbackStudentReport(student));
      }
    } catch (err) {
      console.warn("Using fallback student report:", err?.message);
      setReportData(buildFallbackStudentReport(student));
    } finally {
      setReportLoading(false);
    }
  };

  // Modal Filtered Classes (Attendance)
  const modalFilteredClasses = useMemo(() => {
    if (!reportData?.classes) return [];
    let list = reportData.classes;
    if (reportAttFilter === "present") {
      list = list.filter((c) => c.attendanceStatus === "Present");
    } else if (reportAttFilter === "absent") {
      list = list.filter((c) => c.attendanceStatus === "Absent");
    } else if (reportAttFilter === "late") {
      list = list.filter((c) => c.attendanceStatus === "Late");
    } else if (reportAttFilter === "pending") {
      list = list.filter((c) => c.attendanceStatus === "Pending");
    } else if (reportAttFilter === "upcoming") {
      list = list.filter((c) => c.attendanceStatus === "Upcoming" || !c.isConducted);
    }
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase().trim();
      list = list.filter(
        (c) =>
          (c.classname || "").toLowerCase().includes(q) ||
          (c.topic || "").toLowerCase().includes(q) ||
          (c.faculty || "").toLowerCase().includes(q) ||
          (c.class_date || "").includes(q)
      );
    }
    return list;
  }, [reportData, reportAttFilter, reportSearch]);

  // Modal Valid & Filtered Batches
  const validBatches = useMemo(() => {
    return (reportData?.batches || []).filter(
      (b) => isRealBatchName(b.batchname) || isRealBatchId(b.ID)
    );
  }, [reportData?.batches]);

  const modalFilteredBatches = useMemo(() => {
    let list = validBatches;
    if (reportBatchFilter === "active") {
      list = list.filter((b) => Number(b.status) === 1);
    } else if (reportBatchFilter === "completed") {
      list = list.filter((b) => Number(b.status) === 0 || Number(b.status) === 2);
    }
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase().trim();
      list = list.filter(
        (b) =>
          (b.batchname || "").toLowerCase().includes(q) ||
          (b.coursename || "").toLowerCase().includes(q) ||
          (b.faculty || "").toLowerCase().includes(q) ||
          (b.center_name || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [validBatches, reportBatchFilter, reportSearch]);

  // Modal Filtered Payments
  const modalFilteredPayments = useMemo(() => {
    if (!reportData?.payments) return [];
    if (!reportSearch.trim()) return reportData.payments;
    const q = reportSearch.toLowerCase().trim();
    return reportData.payments.filter(
      (p) =>
        (p.transaction_id || "").toLowerCase().includes(q) ||
        (p.payment_mode || "").toLowerCase().includes(q) ||
        String(p.payment_amount).includes(q) ||
        (p.payment_date || "").includes(q)
    );
  }, [reportData, reportSearch]);

  // Modal Course & Batch Fee Breakdown List
  const breakdownList = useMemo(() => {
    if (Array.isArray(reportData?.courseBreakdown) && reportData.courseBreakdown.length > 0) {
      const validItems = reportData.courseBreakdown.filter(
        (item) => isRealCourseName(item.course) || isRealBatchName(item.batchname) || (parseFloat(item.total_fee) || 0) > 0
      );
      if (validItems.length > 0) {
        return validItems.map((item, idx) => {
          const fee = parseFloat(item.total_fee) || 0;
          const disc = parseFloat(item.discount) || 0;
          const net = Math.max(0, fee - disc);
          const paid = parseFloat(item.paid_amount) || 0;
          const due = Math.max(0, net - paid);
          let ps = "Unpaid";
          if (net > 0 && paid >= net) ps = "Paid";
          else if (paid > 0 && due > 0) ps = "Partial";
          else if (net === 0 && paid === 0) ps = "Complimentary";
          return {
            ...item,
            id: item.id || idx + 1,
            course: isRealCourseName(item.course) ? item.course : "—",
            batchname: isRealBatchName(item.batchname) ? item.batchname : "—",
            total_fee: fee,
            discount: disc,
            net_fee: net,
            paid_amount: paid,
            outstanding: due,
            paymentstatus: ps,
          };
        });
      }
    }
    if (Array.isArray(reportStudent?.enrollments) && reportStudent.enrollments.length > 0) {
      const validEnrollments = reportStudent.enrollments.filter(
        (e) => isRealCourseName(e.course) || isRealBatchName(e.batchname) || (parseFloat(e.total_fee) || 0) > 0
      );
      if (validEnrollments.length > 0) {
        return validEnrollments.map((e, idx) => {
          const fee = parseFloat(e.total_fee) || 0;
          const disc = parseFloat(e.discount) || 0;
          const net = Math.max(0, fee - disc);
          const paid = parseFloat(e.paid_amount) || 0;
          const due = Math.max(0, net - paid);
          let ps = "Unpaid";
          if (net > 0 && paid >= net) ps = "Paid";
          else if (paid > 0 && due > 0) ps = "Partial";
          else if (net === 0 && paid === 0) ps = "Complimentary";
          return {
            id: e.ID || idx + 1,
            course: isRealCourseName(e.course) ? e.course : (isRealCourseName(reportStudent?.course) ? reportStudent.course : "—"),
            batchname: isRealBatchName(e.batchname) ? e.batchname : (isRealBatchName(reportStudent?.batchname) ? reportStudent.batchname : "—"),
            total_fee: fee,
            discount: disc,
            net_fee: net,
            paid_amount: paid,
            outstanding: due,
            paymentstatus: ps,
            admission_date: e.admission_date || e.createdon || "",
          };
        });
      }
    }
    const fallbackFee = parseFloat(reportData?.stats?.totalFee ?? reportStudent?.total_fee ?? 0);
    const fallbackDisc = parseFloat(reportData?.stats?.discount ?? reportStudent?.discount ?? 0);
    const fallbackNet = Math.max(0, fallbackFee - fallbackDisc);
    const fallbackPaid = parseFloat(reportData?.stats?.paidAmount ?? reportStudent?.paid_amount ?? 0);
    const fallbackDue = Math.max(0, fallbackNet - fallbackPaid);
    let fallbackPs = "Unpaid";
    if (fallbackNet > 0 && fallbackPaid >= fallbackNet) fallbackPs = "Paid";
    else if (fallbackPaid > 0 && fallbackDue > 0) fallbackPs = "Partial";
    else if (fallbackNet === 0 && fallbackPaid === 0) fallbackPs = "Complimentary";

    const resolvedCourse = isRealCourseName(reportStudent?.course) ? reportStudent.course : "";
    const resolvedBatch = isRealBatchName(reportStudent?.batchname) ? reportStudent.batchname : "";

    if (!resolvedCourse && !resolvedBatch && fallbackFee === 0 && fallbackPaid === 0) {
      return [];
    }

    return [
      {
        id: 1,
        course: resolvedCourse || "—",
        batchname: resolvedBatch || "—",
        total_fee: fallbackFee,
        discount: fallbackDisc,
        net_fee: fallbackNet,
        paid_amount: fallbackPaid,
        outstanding: fallbackDue,
        paymentstatus: fallbackPs,
        admission_date: reportStudent?.admission_date || reportStudent?.createdon || "",
      },
    ];
  }, [reportData, reportStudent]);

  // Export Student Comprehensive Report CSV
  const handleExportStudentCSV = () => {
    if (!reportStudent || !reportData) return;
    const lines = [];
    lines.push(`PAHAL DESIGN LMS - STUDENT COMPREHENSIVE REPORT`);
    lines.push(`Generated On,"${new Date().toLocaleString()}"`);
    lines.push(`Student Name,"${reportStudent.name || ""}"`);
    lines.push(`Login ID,"${getCanonicalStudentId(reportStudent) || reportStudent.student_id || reportStudent.ID || ""}"`);
    lines.push(`Assigned Course,"${reportStudent.course || ""}"`);
    lines.push(`Batch Cohort,"${reportStudent.batchname || ""}"`);
    lines.push(`Mobile Contact,"${reportStudent.contact || ""}"`);
    lines.push(`Email Address,"${reportStudent.email || ""}"`);
    lines.push(`Total Course Fee,"${reportData.stats?.totalFee || 0}"`);
    lines.push(`Discount / Scholarship,"${reportData.stats?.discount || 0}"`);
    lines.push(`Net Payable Fee,"${reportData.stats?.netFee || 0}"`);
    lines.push(`Total Paid Amount,"${reportData.stats?.paidAmount || 0}"`);
    lines.push(`Outstanding Balance,"${reportData.stats?.outstanding || 0}"`);
    lines.push(`Attendance Rate,"${reportData.stats?.attendanceRate || 0}%"`);
    lines.push(``);
    lines.push(`ENROLLED BATCHES & COURSES`);
    lines.push(`Batch Name,Course / Stream,Faculty In-Charge,Center / Campus,Batch Status`);
    (reportData.batches || []).forEach((b) => {
      lines.push(`"${b.batchname || ""}","${b.coursename || ""}","${b.faculty || ""}","${b.center_name || ""}","${Number(b.status) === 1 ? "Active" : "Completed"}"`);
    });
    lines.push(``);
    lines.push(`CLASSES & ATTENDANCE ROSTER`);
    lines.push(`Session / Lecture,Topic,Faculty,Class Date,Session Slot,Class Status,Attendance Status,Remarks`);
    (reportData.classes || []).forEach((c) => {
      lines.push(`"${c.classname || ""}","${c.topic || ""}","${c.faculty || ""}","${c.class_date || ""}","${c.sessiontime || ""}","${c.classstatus || ""}","${c.attendanceStatus || ""}","${c.remarks || ""}"`);
    });
    lines.push(``);
    lines.push(`PAYMENT RECEIPTS & LEDGER`);
    lines.push(`Transaction Ref,Payment Date,Payment Mode,Amount Paid (INR),Verification Status`);
    (reportData.payments || []).forEach((p) => {
      lines.push(`"${p.transaction_id || ""}","${p.payment_date || ""}","${p.payment_mode || ""}","${p.payment_amount || 0}","${p.status || "Verified"}"`);
    });

    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(lines.join("\n"));
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", `Student_Report_${(reportStudent.name || "Student").replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Report Handler
  const handlePrintReport = () => {
    window.print();
  };

  // Export Students DetailsList as CSV spreadsheet
  const handleExportStudentsList = () => {
    const list =
      selectedIds.length > 0
        ? filteredStudents.filter((s) => (s.allIds || [s.ID]).some((id) => selectedIds.includes(id)))
        : filteredStudents;

    if (!list || list.length === 0) {
      showWarning("No student records available to export.");
      return;
    }

    const headers = [
      "Login ID",
      "Student Name",
      "Mobile Contact",
      "Email Address",
      "Centre / Branch",
      "Enrolled Course(s)",
      "Batch Cohort(s)",
      "Total Fee (INR)",
      "Discount (INR)",
      "Net Payable Fee (INR)",
      "Paid Amount (INR)",
      "Outstanding Dues (INR)",
      "Payment Status",
      "Student Status",
      "Admission / Registration Date",
    ];

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const resolveBranchName = (s) => {
      const explicit = s.branchname && s.branchname !== "0" ? String(s.branchname).trim() : "";
      if (explicit) return explicit;
      const rawId = s.branchid && s.branchid !== "0" ? String(s.branchid).trim() : "";
      if (!rawId) return "";
      const found = branches.find(
        (b) =>
          String(b.ID) === rawId ||
          String(b.branchname || "").trim().toLowerCase() === rawId.toLowerCase()
      );
      return found ? found.branchname : rawId;
    };

    const rows = list.map((s) => {
      const loginId = getCanonicalStudentId(s) || s.student_id || s.ID || "";
      const regDate = formatDateDisplay(s.date || s.register_date || s.admission_date || s.createdon || "");
      const isActive = s.status === 1 || s.status === "1" || s.status === undefined;
      const branchLabel = resolveBranchName(s);
      return [
        escapeCsv(loginId),
        escapeCsv(s.name || ""),
        escapeCsv(s.contact || ""),
        escapeCsv(s.email || ""),
        escapeCsv(branchLabel),
        escapeCsv(s.course || ""),
        escapeCsv(s.batchname || ""),
        Number(s.total_fee || 0),
        Number(s.discount || 0),
        Number(s.net_fee || s.total_fee || 0),
        Number(s.paid_amount || 0),
        Number(s.outstanding || 0),
        escapeCsv(s.computed_payment_status || "Unpaid"),
        escapeCsv(isActive ? "Active" : "Inactive"),
        escapeCsv(regDate || ""),
      ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + encodeURIComponent([headers.join(","), ...rows].join("\n"));
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute("download", `Students_List_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showSuccess(`Exported ${list.length} student record${list.length === 1 ? "" : "s"} successfully!`);
  };

  // Map imported CSV / Excel row to student database fields
  const mapStudentImportRow = (row) => {
    const mapped = {
      student_id: "",
      attendance_id: "",
      name: "",
      contact: "",
      email: "",
      gender: "",
      academic_session: "",
      course: "",
      batchname: "",
      branchid: "",
      father_name: "",
      father_contact: "",
      mother_name: "",
      mother_contact: "",
      dob: "",
      address: "",
      address1: "",
      address2: "",
      city: "",
      state: "",
      pincode: "",
      total_fee: "0",
      paid_amount: "0",
      discount: "0",
      payment_mode: "Cash",
      admission_date: "",
      status: 1,
    };

    Object.entries(row).forEach(([key, val]) => {
      const k = String(key || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
      const v = String(val !== undefined && val !== null ? val : "").trim();

      if (k.includes("attendance")) {
        mapped.attendance_id = v;
      } else if (k.includes("loginid") || k.includes("studentid") || k === "id" || k.includes("rollno") || k.includes("regno")) {
        mapped.student_id = v;
      } else if (k.includes("studentname") || k === "name" || k.includes("fullname") || k.includes("candidatename")) {
        mapped.name = v;
      } else if (k.includes("father") && (k.includes("mobile") || k.includes("contact") || k.includes("phone"))) {
        mapped.father_contact = v;
      } else if (k.includes("mother") && (k.includes("mobile") || k.includes("contact") || k.includes("phone"))) {
        mapped.mother_contact = v;
      } else if (k.includes("father")) {
        mapped.father_name = v;
      } else if (k.includes("mother")) {
        mapped.mother_name = v;
      } else if (k === "mobile" || k === "contact" || k === "phone" || k.includes("phonenumber") || k.includes("mobileno") || k.includes("contactno")) {
        mapped.contact = v;
      } else if (k.includes("email") || k.includes("mail")) {
        mapped.email = v;
      } else if (k === "gender" || k.includes("sex")) {
        mapped.gender = v;
      } else if (k.includes("academicsession") || k === "session") {
        mapped.academic_session = v;
      } else if (k.includes("branch") || k.includes("centre") || k.includes("center") || k.includes("campus")) {
        mapped.branchid = v;
      } else if (k === "dob" || k.includes("birth")) {
        mapped.dob = v;
      } else if (k === "address1") {
        mapped.address1 = v;
      } else if (k === "address2") {
        mapped.address2 = v;
      } else if (k.includes("address") && !mapped.address1) {
        mapped.address1 = v;
      } else if (k.includes("city")) {
        mapped.city = v;
      } else if (k.includes("state")) {
        mapped.state = v;
      } else if (k.includes("pin") || k.includes("zip")) {
        mapped.pincode = v;
      } else if (k.includes("totalfee") || k === "fee" || k === "fees" || k.includes("coursefee")) {
        mapped.total_fee = v.replace(/[^0-9.]/g, "") || "0";
      } else if (k.includes("paidamount") || k.includes("paidfee") || k === "paid") {
        mapped.paid_amount = v.replace(/[^0-9.]/g, "") || "0";
      } else if (k.includes("discount")) {
        mapped.discount = v.replace(/[^0-9.]/g, "") || "0";
      } else if (k.includes("paymentmode") || k === "mode") {
        mapped.payment_mode = v;
      } else if (k.includes("enrollmentdate") || k.includes("admissiondate") || k.includes("registerdate") || k.includes("registrationdate") || k === "date") {
        mapped.admission_date = v;
      } else if (k.includes("status")) {
        mapped.status = v.toLowerCase().includes("inact") || v === "0" ? 0 : 1;
      }
    });

    return mapped;
  };

  // Parse uploaded CSV / Excel file and open Preview Modal
  const processImportFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          showError("Uploaded spreadsheet contains no sheets.");
          return;
        }
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: "", raw: false });

        if (!rawRows || rawRows.length === 0) {
          showWarning("Uploaded file contains no data rows.");
          return;
        }

        // Build existing student contacts map for duplicate detection
        const existingContacts = new Set(
          (students || [])
            .map((s) => (s.contact ? String(s.contact).trim() : ""))
            .filter(Boolean)
        );

        let validCount = 0;
        let dupCount = 0;
        let invalidCount = 0;
        let activeBranchGroup = "";

        const parsedList = [];
        rawRows.forEach((rawRow) => {
          const mapped = mapStudentImportRow(rawRow);
          if (mapped.name && /^branch\s*:/i.test(mapped.name) && !mapped.contact && !mapped.attendance_id) {
            activeBranchGroup = mapped.name.replace(/^branch\s*:\s*/i, "").trim();
            return;
          }
          if (!mapped.branchid && activeBranchGroup) {
            mapped.branchid = activeBranchGroup;
          }
          const hasEssential = Boolean(mapped.name || mapped.contact || mapped.email);
          const isDup = Boolean(mapped.contact && existingContacts.has(mapped.contact));
          const isValid = hasEssential;

          if (!hasEssential) {
            invalidCount++;
          } else {
            validCount++;
            if (isDup) dupCount++;
          }

          parsedList.push({
            ...mapped,
            _rowId: parsedList.length + 1,
            _isValid: isValid,
            _isDup: isDup,
            _isInvalid: !hasEssential,
          });
        });

        setImportFileName(file.name);
        setImportRecords(parsedList);
        setImportStats({
          total: parsedList.length,
          valid: validCount,
          duplicates: dupCount,
          invalid: invalidCount,
        });
        setShowImportUploadModal(false);
        setShowImportModal(true);
      } catch (err) {
        console.error("Error parsing student spreadsheet:", err);
        showError("Failed to parse file. Please upload a valid CSV or Excel (.xlsx, .xls) file.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Download pre-formatted Excel template for Student Import
  const handleDownloadStudentTemplate = () => {
    const sampleRows = [
      {
        "Student Name": "Aarav Sharma",
        "Mobile": "9876543210",
        "Email": "aarav.sharma@example.com",
        "Attendance ID": "PD6000123",
        "Academic Session": "2026-27",
        "Gender": "Male",
        "Branch": "Head Office",
        "Father Name": "Rajesh Sharma",
        "Father Mobile": "9876543211",
        "City": "New Delhi",
        "State": "Delhi",
        "Status": "Active",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students_Template");
    XLSX.writeFile(wb, "Students_Import_Template.xlsx");
  };

  // Open Import Students Upload Modal first
  const handleImportStudentsList = () => {
    setIsDraggingImportFile(false);
    setShowImportUploadModal(true);
  };

  const handleConfirmImport = async () => {
    const validToImport = importRecords.filter((r) => r._isValid);
    if (validToImport.length === 0) {
      showWarning("No valid records found to import.");
      return;
    }

    setIsImporting(true);
    try {
      const CHUNK_SIZE = 50;
      let totalInserted = 0;
      let totalDuplicates = 0;
      let totalSkipped = 0;
      let totalFailed = 0;

      for (let i = 0; i < validToImport.length; i += CHUNK_SIZE) {
        const chunk = validToImport.slice(i, i + CHUNK_SIZE);
        const res = await crmAPI.importStudents(chunk);
        if (res?.data?.success) {
          totalInserted += Number(res.data.inserted || 0);
          totalDuplicates += Number(res.data.duplicates || 0);
          totalSkipped += Number(res.data.skipped || 0);
          totalFailed += Number(res.data.failed || 0);
        } else {
          showError(res?.data?.message || "Failed to import a batch of student records.");
          setIsImporting(false);
          return;
        }
      }

      const summaryParts = [`Successfully imported ${totalInserted} student record${totalInserted === 1 ? "" : "s"}!`];
      const noteParts = [];
      if (totalDuplicates > 0) noteParts.push(`${totalDuplicates} duplicate${totalDuplicates === 1 ? "" : "s"} skipped`);
      if (totalSkipped > 0) noteParts.push(`${totalSkipped} invalid skipped`);
      if (totalFailed > 0) noteParts.push(`${totalFailed} failed`);
      showSuccess(noteParts.length > 0 ? `${summaryParts[0]} (${noteParts.join(", ")})` : summaryParts[0]);

      setShowImportModal(false);
      setImportRecords([]);
      fetchStudents();
    } catch (err) {
      console.error("Error importing students:", err);
      showError(err.response?.data?.message || err.message || "Failed to import student records.");
    } finally {
      setIsImporting(false);
    }
  };

  const studentActions = (
    <div className="lead-header-actions">

      <button
        type="button"
        className="btn-dash-refresh"
        onClick={handleExportStudentsList}
        title="Export students list as CSV spreadsheet"
      >
        <Download size={14} style={{ color: "#059669" }} />
        <span>Export</span>
      </button>

      <button
        type="button"
        className="btn-dash-refresh"
        onClick={handleImportStudentsList}
        title="Import students list as CSV spreadsheet"
      >
        <Upload size={14} style={{ color: "#059669" }} />
        <span>Import</span>
      </button>

      <button
        type="button"
        className="btn-dash-create"
        onClick={() => navigate("/add-student")}
        title="Register and enroll a new student"
      >
        <UserPlus size={15} strokeWidth={2.5} />
        <span>Add Student</span>
      </button>
      {/* Refresh Button */}
      <button
        type="button"
        className={`cv-btn-icon-refresh ${loading ? "cv-spinning" : ""}`}
        onClick={handleReset}
        title="Refresh students & reset all filters"
      >
        <RotateCw size={16} />
      </button>
    </div>
  );

  return (
    <AdminLayout title="Student Details" actions={studentActions} hideBreadcrumbTrail={true}>

      <div className="cv-modern-container students-page-container">
        {/* 4 KPI Summary Cards Grid with Vibrant Gradients & Micro-Badges */}
        <div className="cv-kpi-grid">
          {/* Card 1: TOTAL STUDENTS */}
          <div
            className={`cv-kpi-card cv-card-blue ${selectedStatus === "" && !selectedCourse ? "cv-card-selected" : ""
              }`}
            onClick={() => handleCardFilterClick("all")}
            role="button"
            tabIndex={0}
            title="Click to view all students (clear status filter)"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL STUDENTS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{totalCount}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <Users size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: ACTIVE STUDENTS */}
          <div
            className={`cv-kpi-card cv-card-green ${selectedStatus === "1" ? "cv-card-selected-green" : ""
              }`}
            onClick={() => handleCardFilterClick("active")}
            role="button"
            tabIndex={0}
            title="Click to filter active students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE STUDENTS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{activeCount}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: INACTIVE STUDENTS */}
          <div
            className={`cv-kpi-card cv-card-inactive cv-card-red ${selectedStatus === "0" ? "cv-card-selected-red" : ""
              }`}
            onClick={() => handleCardFilterClick("inactive")}
            role="button"
            tabIndex={0}
            title="Click to filter inactive students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE STUDENTS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">{inactiveCount}</div>
              <div className="cv-kpi-icon-box cv-box-red">
                <XCircle size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Deleted Students */}
          <div
            className="cv-kpi-card cv-card-deleted cv-card-red"
            onClick={() => handleCardFilterClick("hidden-students")}
            role="button"
            tabIndex={0}
            title="Click to view and restore deleted students in Trash Console"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ARCHIVED STUDENTS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-deleted">{hiddenCount}</div>
              <div className="cv-kpi-icon-box cv-box-deleted">
                <Archive size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar matching CoursesView */}
        <div className="cv-toolbar-card">
          <div className="cv-controls-group">
            {/* Start Date */}
            <div className="cv-select-wrap cv-date-wrap" title="Filter by Start Date">
              <Calendar size={13} className="cv-select-lead-icon cv-lead-teal" />
              <CustomDatePicker
                value={startDate}
                onChange={(val) => setStartDate(val)}
                placeholder="Start Date"
              />
            </div>

            {/* End Date */}
            <div className="cv-select-wrap cv-date-wrap" title="Filter by End Date">
              <Calendar size={13} className="cv-select-lead-icon cv-lead-teal" />
              <CustomDatePicker
                value={endDate}
                onChange={(val) => setEndDate(val)}
                placeholder="End Date"
              />
            </div>
            {/* Status Dropdown */}
            <div className="cv-select-wrap">
              <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={false}
                options={statusOptions}
                value={statusOptions.find((opt) => opt.value === selectedStatus) || statusOptions[0]}
                onChange={(opt) => setSelectedStatus(opt ? opt.value : "")}
              />
            </div>

          </div>

          {/* Right: Search box matching Courses */}
          <div className="cv-search-container">
            <Search size={16} className="cv-search-magnifier" />
            <input
              type="text"
              className="cv-search-control"
              placeholder="Search by student name, contact, login ID, course, batch..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
            {searchKeyword ? (
              <button
                type="button"
                className="cv-search-clear"
                onClick={() => setSearchKeyword("")}
                title="Clear search"
              >
                <X size={14} />
              </button>
            ) : (
              <span className="cv-search-badge">Search</span>
            )}
          </div>
        </div>

        {/* Bulk Action Bar (Visible when rows are selected) */}
        {selectedIds.length > 0 && (
          <div className="cv-bulk-banner" style={{ marginBottom: "16px" }}>
            <div className="cv-bulk-info">
              <span className="cv-bulk-pill">{selectedIds.length}</span>
              <span>Student(s) selected</span>
            </div>
            <div className="cv-bulk-buttons">
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-active"
                onClick={() => handleBulkAction("ON")}
              >
                <CheckCircle2 size={14} /> Set Active
              </button>
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-inactive"
                onClick={() => handleBulkAction("OFF")}
              >
                <XCircle size={14} /> Set Inactive
              </button>
              <button
                type="button"
                className="cv-btn-bulk"
                onClick={() => handleBulkAction("Hide")}
                style={{ background: "#475569", color: "#fff", borderColor: "#334155" }}
                title="Delete selected student(s)"
              >
                <Trash2 size={14} /> Delete
              </button>
              <button
                type="button"
                className="cv-btn-bulk-clear"
                onClick={() => setSelectedIds([])}
              >
                Deselect All
              </button>
            </div>
          </div>
        )}

        {/* Main Table Card with Rich Colored Column Headers & Row Badges */}
        <div className="cv-table-card">
          {/* Top Bar matching screenshot: Red X, Green Dot, Red Dot, Record Count, and Compact Pagination */}
          <div
            className="student-table-topbar"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 16px",
              background: "#ffffff",
              borderBottom: "1px solid #e2e8f0",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {/* Red X Button (Reset or Delete selected) */}
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.length > 0) {
                    handleBulkAction("Hide");
                  } else {
                    handleReset();
                  }
                }}
                title={selectedIds.length > 0 ? `Delete ${selectedIds.length} selected student(s)` : "Reset all filters"}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#ef4444",
                  fontSize: "17px",
                  fontWeight: 900,
                  cursor: "pointer",
                  lineHeight: 1,
                  padding: "2px",
                }}
              >
                ✕
              </button>

              {/* Green Dot (Filter Active) */}
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === "1" ? "" : "1"))}
                title={selectedStatus === "1" ? "Active filter applied (click to show all)" : "Filter Active students"}
                style={{
                  width: "12px",
                  height: "12px",
                  borderRadius: "50%",
                  background: "#22c55e",
                  border: selectedStatus === "1" ? "2px solid #15803d" : "none",
                  boxShadow: selectedStatus === "1" ? "0 0 0 2px rgba(34, 197, 94, 0.4)" : "none",
                  cursor: "pointer",
                  padding: 0,
                }}
              />

              {/* Red Dot (Filter Inactive) */}
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === "0" ? "" : "0"))}
                title={selectedStatus === "0" ? "Inactive filter applied (click to show all)" : "Filter Inactive students"}
                style={{
                  width: "12px",
                  height: "12px",
                  borderRadius: "50%",
                  background: "#ef4444",
                  border: selectedStatus === "0" ? "2px solid #b91c1c" : "none",
                  boxShadow: selectedStatus === "0" ? "0 0 0 2px rgba(239, 68, 68, 0.4)" : "none",
                  cursor: "pointer",
                  padding: 0,
                }}
              />

              {/* Record Count */}
              <span style={{ fontSize: "13.5px", fontWeight: 700, color: "#1e293b", marginLeft: "4px" }}>
                Record = <b>{filteredStudents.length}</b>
              </span>
            </div>

            {/* Top Pagination */}
            {totalPages > 1 && pageSize !== "all" && (
              <div
                className="student-top-pagination"
                style={{ display: "flex", alignItems: "center", gap: "3px", flexWrap: "wrap" }}
              >
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  style={{
                    border: "1px solid #cbd5e1",
                    background: currentPage === 1 ? "#f8fafc" : "#ffffff",
                    color: currentPage === 1 ? "#94a3b8" : "#4338ca",
                    padding: "3px 8px",
                    fontSize: "12px",
                    fontWeight: 500,
                    borderRadius: "2px",
                    cursor: currentPage === 1 ? "not-allowed" : "pointer",
                  }}
                >
                  Previous
                </button>

                {(() => {
                  const pages = [];
                  if (totalPages <= 20) {
                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                  } else {
                    for (let i = 1; i <= 15; i++) pages.push(i);
                    pages.push("...");
                    pages.push(totalPages - 1);
                    pages.push(totalPages);
                  }
                  return pages.map((item, idx) =>
                    item === "..." ? (
                      <span key={`top-ell-${idx}`} style={{ padding: "0 4px", color: "#64748b", fontSize: "12px" }}>
                        ...
                      </span>
                    ) : (
                      <button
                        key={`top-page-${item}`}
                        type="button"
                        onClick={() => setCurrentPage(item)}
                        style={{
                          border: "1px solid #cbd5e1",
                          background: currentPage === item ? "#1e1b4b" : "#ffffff",
                          color: currentPage === item ? "#ffffff" : "#4338ca",
                          padding: "3px 7px",
                          fontSize: "12px",
                          fontWeight: currentPage === item ? 700 : 500,
                          borderRadius: "2px",
                          cursor: "pointer",
                          minWidth: "24px",
                          textAlign: "center",
                        }}
                      >
                        {item}
                      </button>
                    )
                  );
                })()}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  style={{
                    border: "1px solid #cbd5e1",
                    background: currentPage >= totalPages ? "#f8fafc" : "#ffffff",
                    color: currentPage >= totalPages ? "#94a3b8" : "#4338ca",
                    padding: "3px 8px",
                    fontSize: "12px",
                    fontWeight: 500,
                    borderRadius: "2px",
                    cursor: currentPage >= totalPages ? "not-allowed" : "pointer",
                  }}
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div className="cv-table-responsive" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
            <table className="cv-modern-table students-clean-table">
              <thead>
                <tr>

                  <th style={{ width: "45px", textAlign: "center" }}>
                    <input
                      type="checkbox"
                      className="cv-checkbox"
                      checked={isAllSelected}
                      onChange={handleSelectAll}
                      aria-label="Select all students on current page"
                      title="Select all on this page"
                      style={{ cursor: "pointer" }}
                    />
                  </th>
                  <th style={{ width: "70px", textAlign: "center" }}>
                    SN
                  </th>
                  <th style={{ width: "95px", textAlign: "left" }}>
                    Status
                  </th>
                  <th style={{ minWidth: "300px", textAlign: "left" }}>
                    Student Name
                  </th>
                  <th style={{ width: "130px", textAlign: "center" }}>
                    Mobile
                  </th>
                  <th style={{ width: "140px", textAlign: "center" }}>
                    Attendance ID
                  </th>
                  <th style={{ width: "110px", textAlign: "center" }}>
                    Date
                  </th>
                  <th style={{ width: "60px", textAlign: "center" }}>
                    #
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="cv-loading-cell">
                      <div className="cv-skeleton-loader">
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                      </div>
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <Users size={36} className="cv-empty-icon" />
                        </div>
                        <h4>No Students Found</h4>
                        <p>Try adjusting your search keywords, dates, center, course, or status filters.</p>
                        {(searchKeyword || selectedStatus || selectedCourse || selectedBranch || startDate || endDate) && (
                          <button
                            type="button"
                            className="cv-btn-reset-filters"
                            onClick={handleReset}
                          >
                            <RotateCw size={13} />
                            <span>Reset All Filters</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((row, idx) => {
                    const rowIds = row.allIds || [row.ID];
                    const isSelected = rowIds.some((id) =>
                      selectedIds.some((sId) => String(sId) === String(id))
                    );
                    const hasValidCategory = row.category && !row.category.toLowerCase().includes("website");
                    const sourceTag = hasValidCategory ? row.category.toUpperCase() : (row.category || null);
                    const loginId = getCanonicalStudentId(row) || row.student_id || row.contact || "-";
                    const attendanceId = row.attendance_id ? String(row.attendance_id).trim() : "-";
                    const courseTitle = row.course || "";
                    const batchTitle = row.batchname || "";
                    const mobileNo = row.contact || "-";
                    const isActive = row.status === 1 || row.status === "1" || row.status === undefined;
                    const snNumber = filteredStudents.length - ((currentPage - 1) * (pageSize === "all" ? filteredStudents.length : pageSize) + idx);
                    const enrollmentsCount = Array.isArray(row.admissions) ? row.admissions.length : (Array.isArray(row.courses) ? row.courses.length : 0);

                    return (
                      <tr
                        key={row.student_id || row.ID || idx}
                        className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                      >
                        {/* 1. Checkbox in First Column */}
                        <td
                          className="cv-td-select"
                          style={{ width: "45px", textAlign: "center", cursor: "pointer" }}
                          onClick={(e) => {
                            if (e.target.tagName !== "INPUT") {
                              handleSelectRow(row);
                            }
                          }}
                        >
                          <span
                            className="cv-row-status-strip"
                            style={{
                              backgroundColor: isActive ? "#10b981" : "#ef4444",
                            }}
                          />
                          <input
                            type="checkbox"
                            className="cv-checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectRow(row)}
                            aria-label={`Select student ${row.name || row.ID}`}
                            style={{ cursor: "pointer" }}
                          />
                        </td>

                        {/* 2. SN (Decreasing sequence matching screenshot) */}
                        <td style={{ width: "70px", textAlign: "center", fontWeight: 700, color: "#1e293b", fontSize: "14px" }}>
                          {snNumber}
                        </td>
                        {/* 3. Status (● Active / ● Inactive) */}
                        <td>
                          <span
                            style={{
                              color: isActive ? "rgb(22, 163, 74)" : "rgb(220, 38, 38)",
                              fontWeight: 400,
                              fontSize: "12.5px",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                            }}
                          >
                            <span style={{ fontSize: "14px", lineHeight: 1 }}>●</span> {isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        {/* 4. Student Name & Actions ([count] Name Website ✏️ ... Fee Admission + Intact Batch Chip) */}
                        <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                <span style={{ color: "#475569", fontWeight: 700, fontSize: "12.5px" }}>
                                  [{enrollmentsCount}]
                                </span>
                                <span
                                  className="cv-student-name"
                                  style={{ fontWeight: 700, color: "#1e293b", fontSize: "14px", cursor: "pointer" }}
                                  onClick={() => handleOpenStudentReport(row, "attendance")}
                                  title="Click to view 360° Academic & Attendance Report"
                                >
                                  {row.name}
                                  {(() => {
                                    const catLower = String(row.category || "").trim().toLowerCase();
                                    const isTestSeriesSite =
                                      catLower === "test series website" ||
                                      String(row.remarks || "").trim().toLowerCase().includes("registered via test series website");
                                    const isBulkImport = catLower === "bulk import";
                                    if (!isTestSeriesSite && !isBulkImport) return null;
                                    const supLabel = isTestSeriesSite ? "Test Series" : "Bulk Import";
                                    return (
                                      <>
                                        {" "}
                                        <sup
                                          className="cv-status-sup"
                                          style={{
                                            fontSize: "10.5px",
                                            fontWeight: 600,
                                            color: isTestSeriesSite ? "#2563eb" : "#64748b",
                                          }}
                                          title={isTestSeriesSite ? "Registered via Test Series Website" : "Bulk Import"}
                                        >
                                          {supLabel}
                                        </sup>
                                      </>
                                    );
                                  })()}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => openEditModal(row)}
                                  title="Edit Student Details"
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    cursor: "pointer",
                                    color: "#0ea5e9",
                                    padding: "0 2px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                  }}
                                >
                                  <Pencil size={12} />
                                </button>
                                {(() => {
                                  const bName =
                                    (row.branchname && row.branchname !== "0" ? row.branchname : "") ||
                                    branches.find((b) => String(b.ID) === String(row.branchid))?.branchname ||
                                    (row.branchid && row.branchid !== "0" ? String(row.branchid) : "");
                                  return bName ? (
                                    <span
                                      style={{
                                        fontSize: "11px",
                                        fontWeight: 600,
                                        padding: "1px 7px",
                                        borderRadius: "10px",
                                        background: "#f1f5f9",
                                        color: "#475569",
                                        border: "1px solid #e2e8f0",
                                      }}
                                    >
                                      {bName}
                                    </span>
                                  ) : null;
                                })()}
                              </div>

                              {/* Fee & Admission Pills */}
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                                <button
                                  type="button"
                                  className="btn-pill-fee"
                                  onClick={() => openFeeModal(row)}
                                  title="View Fee Ledger & Record Payment"
                                >
                                  FEES
                                </button>
                                <button
                                  type="button"
                                  className="btn-pill-admission"
                                  onClick={() => openCourseModal(row)}
                                  title="Enroll in New Course / Assign Batch"
                                >
                                  ADMISSION
                                </button>
                              </div>
                            </div>


                          </div>
                        </td>

                        {/* 5. Mobile */}
                        <td style={{ textAlign: "center" }}>
                          {mobileNo !== "-" ? (
                            <a
                              href={`https://wa.me/${mobileNo.replace(/\D/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: "#334155", textDecoration: "none", fontWeight: 500, fontSize: "14px" }}
                              title={`Chat with ${row.name} on WhatsApp`}
                            >
                              {mobileNo}
                            </a>
                          ) : (
                            <span style={{ color: "#94a3b8" }}>—</span>
                          )}
                        </td>

                        {/* 6. Attendance ID */}
                        <td style={{ textAlign: "center" }}>
                          <span
                            style={{ color: "#1d4ed8", fontWeight: 600, fontSize: "14px", cursor: "pointer" }}
                            onClick={() => handleOpenStudentReport(row, "attendance")}
                            title="Click to view 360° Academic & Attendance Report"
                          >
                            {attendanceId}
                          </span>
                        </td>

                        {/* 7. Date (DD/MM/YYYY) */}
                        <td style={{ textAlign: "center" }}>
                          <span style={{ color: "#475569", fontSize: "14px", whiteSpace: "nowrap" }}>
                            {formatNumericDate(row.admission_date || row.register_date || row.date || row.createdon)}
                          </span>
                        </td>

                        {/* 8. # Action Column (Play arrow ▶ to open Student Panel + delete) */}
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                            <button
                              type="button"
                              className="btn-student-play"
                              onClick={() => handleOpenStudentPanel(row)}
                              title={`Open ${row.name}'s Student Panel Dashboard`}
                            >
                              <Play size={11} fill="#0f172a" color="#0f172a" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSingleStudent(row)}
                              title="Delete student record (safely preserved in database)"
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                padding: "4px",
                                color: "#dc2626",
                                opacity: 0.5,
                                display: "inline-flex",
                                alignItems: "center",
                              }}
                              className="student-row-delete-icon"
                            >
                              <Trash2 size={12} />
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

          {/* Universal Table Pagination Footer matching CoursesView */}
          {!loading && sortedStudents.length > 0 && (
            <div className="cv-table-footer">
              <div className="cv-footer-left">
                <span>
                  Showing <b>{(currentPage - 1) * (pageSize === "all" ? sortedStudents.length : pageSize) + 1}</b> to{" "}
                  <b>{pageSize === "all" ? sortedStudents.length : Math.min(currentPage * pageSize, sortedStudents.length)}</b> of{" "}
                  <b>{sortedStudents.length}</b> students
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
                      { value: 100, label: "100" },
                    ]}
                    value={{ value: pageSize, label: String(pageSize) }}
                    onChange={(opt) => {
                      if (opt) {
                        const val = opt.value === "all" ? "all" : Number(opt.value);
                        setPageSize(val);
                        setCurrentPage(1);
                      }
                    }}
                  />
                </div>
              </div>

              {pageSize !== "all" && totalPages > 1 && (
                <div className="cv-pagination">
                  <button
                    type="button"
                    className="cv-page-btn cv-page-prev"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    title="Previous page"
                  >
                    <ChevronLeft size={15} /> Prev
                  </button>
                  <div className="cv-page-numbers">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                      .reduce((acc, p, i, arr) => {
                        if (i > 0 && p - arr[i - 1] > 1) acc.push("...");
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((item, idx) =>
                        item === "..." ? (
                          <span key={`ellipsis-${idx}`} className="cv-page-ellipsis">…</span>
                        ) : (
                          <button
                            key={item}
                            type="button"
                            className={`cv-page-btn ${currentPage === item ? "cv-page-active" : ""}`}
                            onClick={() => setCurrentPage(item)}
                          >
                            {item}
                          </button>
                        )
                      )}
                  </div>
                  <button
                    type="button"
                    className="cv-page-btn cv-page-next"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    title="Next page"
                  >
                    Next <ChevronRight size={15} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal: Fee Details & Record Payment */}
        {feeModalOpen && feeStudent && (
          <div className="students-drawer-overlay" onClick={() => setFeeModalOpen(false)}>
            <div className="students-drawer-panel" style={{ maxWidth: "560px" }} onClick={(e) => e.stopPropagation()}>
              <div className="students-drawer-header students-drawer-header-fee">
                <span className="students-drawer-title">
                  <CreditCard size={18} /> Fee Records - {feeStudent.name}
                </span>
                <button type="button" className="students-drawer-close" onClick={() => setFeeModalOpen(false)}>
                  &times;
                </button>
              </div>

              <div className="students-drawer-body">
                {/* Fee Statistics Grid */}
                <div className="fee-stats-grid">
                  <div className="fee-stat-box fee-stat-box-blue">
                    <span className="fee-stat-label">Total Fee</span>
                    <span className="fee-stat-val">
                      ₹{feeStudentCourses.reduce((sum, c) => sum + Number(c.total_fee || 0), 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="fee-stat-box fee-stat-box-green">
                    <span className="fee-stat-label">Paid Fee</span>
                    <span className="fee-stat-val" style={{ color: "#16a34a" }}>
                      ₹{feeStudentCourses.reduce((sum, c) => sum + Number(c.paid_amount || 0), 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="fee-stat-box fee-stat-box-red">
                    <span className="fee-stat-label">Remaining Fee</span>
                    <span className="fee-stat-val" style={{ color: "#dc2626" }}>
                      ₹{Math.max(
                        0,
                        feeStudentCourses.reduce((sum, c) => sum + Number(c.total_fee || 0), 0) -
                        feeStudentCourses.reduce((sum, c) => sum + Number(c.paid_amount || 0), 0)
                      ).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="drawer-section-card">
                  <div className="drawer-section-title">
                    <BookOpen size={13} /> Fee Breakdown as per Admission ({feeStudentCourses.length})
                  </div>
                  {feeStudentCourses.map((c, idx) => {
                    const cNet = Number(c.total_fee || 0);
                    const cPaid = Number(c.paid_amount || 0);
                    const cDue = Math.max(0, cNet - cPaid);
                    return (
                      <div
                        key={c.ID || idx}
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                          padding: "12px",
                          marginBottom: "10px",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontWeight: 700, color: "#1e293b", fontSize: "13.5px" }}>
                            🎓 {c.course || "Course Record"}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 700,
                              padding: "3px 9px",
                              borderRadius: "12px",
                              background: cDue === 0 ? "#dcfce7" : "#fee2e2",
                              color: cDue === 0 ? "#15803d" : "#b91c1c",
                            }}
                          >
                            {cDue === 0 ? "Paid In Full" : `Due: ₹${cDue.toLocaleString()}`}
                          </span>
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "5px" }}>
                          Batch: <b>{isRealBatchName(c.batchname) ? c.batchname : "Unassigned"}</b> | Net Fee: ₹{cNet.toLocaleString()} | Paid: ₹{cPaid.toLocaleString()}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    className="cv-btn-secondary"
                    style={{ width: "100%", justifyContent: "center", marginTop: "10px" }}
                    onClick={() => {
                      const q = feeStudent.contact || feeStudent.student_id || feeStudent.name;
                      setFeeModalOpen(false);
                      navigate(`/received-fees?search=${encodeURIComponent(String(q))}`);
                    }}
                  >
                    <CreditCard size={14} style={{ color: "#2563eb" }} />
                    <span>View Received Fee Ledger</span>
                  </button>
                </div>

                <form onSubmit={handleRecordPayment}>
                  <div className="drawer-section-card">
                    <div className="drawer-section-title">
                      <CreditCard size={13} /> Collect / Add Fee Payment
                    </div>

                    {/* 1. Course / Batch Dropdown */}
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">
                        Course / Batch <span style={{ color: "#ef4444" }}>*</span>
                      </label>
                      <Select
                        options={availableFeeCourses.map((c) => {
                          const cTotal = Number(c.total_fee || c.net_fee || 0);
                          const cPaid = Number(c.paid_amount || 0);
                          const cRem = Math.max(0, cTotal - cPaid);
                          const bName = isRealBatchName(c.batchname) ? c.batchname : "Unassigned Batch";
                          const cName = c.course || "Course Record";
                          return {
                            value: String(c.ID),
                            label: `${cName} (${bName}) — Due: ₹${cRem.toLocaleString()}`,
                            courseName: cName,
                            batchName: bName,
                          };
                        })}
                        value={{
                          value: String(selectedFeeCourseRecord?.ID || ""),
                          label: `${selectedFeeCourseRecord?.course || "Course Record"} (${isRealBatchName(selectedFeeCourseRecord?.batchname)
                            ? selectedFeeCourseRecord.batchname
                            : "Unassigned Batch"
                            }) — Due: ₹${selectedCourseRemainingFee.toLocaleString()}`,
                        }}
                        onChange={(opt) => {
                          if (opt) {
                            setSelectedFeeCourseId(opt.value);
                            setPaymentAmount("");
                          }
                        }}
                        styles={standard38SelectStyles}
                        isSearchable={false}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>

                    {/* 2. Automatic Batch-Wise Fee Calculation Details */}
                    <div
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        padding: "12px",
                        marginBottom: "12px",
                        display: "grid",
                        gridTemplateColumns: "repeat(2, 1fr)",
                        gap: "10px",
                      }}
                    >
                      <div style={{ background: "#ffffff", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>Total Course Fee</div>
                        <div style={{ fontSize: "15px", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>
                          ₹{selectedCourseTotalFee.toLocaleString()}
                        </div>
                      </div>
                      <div style={{ background: "#ffffff", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>Already Paid</div>
                        <div style={{ fontSize: "15px", fontWeight: 700, color: "#16a34a", marginTop: "2px" }}>
                          ₹{selectedCourseAlreadyPaid.toLocaleString()}
                        </div>
                      </div>
                      <div style={{ background: "#ffffff", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>Remaining Fee</div>
                        <div
                          style={{
                            fontSize: "15px",
                            fontWeight: 700,
                            color: selectedCourseRemainingFee > 0 ? "#dc2626" : "#16a34a",
                            marginTop: "2px",
                          }}
                        >
                          ₹{selectedCourseRemainingFee.toLocaleString()}
                        </div>
                      </div>
                      <div style={{ background: "#ffffff", padding: "8px 10px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>Balance After Payment</div>
                        <div
                          style={{
                            fontSize: "15px",
                            fontWeight: 700,
                            color: balanceAfterPayment === 0 ? "#16a34a" : "#2563eb",
                            marginTop: "2px",
                          }}
                        >
                          ₹{balanceAfterPayment.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {/* 3. Selected Batch Payment History */}
                    <div style={{ marginBottom: "14px" }}>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "#475569",
                          marginBottom: "6px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                          <Clock size={12} style={{ color: "#2563eb" }} />
                          Batch Payment History ({isRealBatchName(selectedFeeCourseRecord?.batchname) ? selectedFeeCourseRecord.batchname : selectedFeeCourseRecord?.course || "Selected"})
                        </span>
                        <span style={{ fontSize: "11px", fontWeight: 600, color: "#16a34a" }}>
                          Received: ₹{selectedCourseAlreadyPaid.toLocaleString()}
                        </span>
                      </div>

                      {feeLoadingHistory ? (
                        <div style={{ fontSize: "11.5px", color: "#64748b", padding: "8px", textAlign: "center" }}>
                          Loading payment history from database...
                        </div>
                      ) : selectedBatchPaymentHistory.length > 0 ? (
                        <div
                          style={{
                            background: "#ffffff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "6px",
                            overflow: "hidden",
                            maxHeight: "120px",
                            overflowY: "auto",
                          }}
                        >
                          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11.5px" }}>
                            <thead>
                              <tr style={{ background: "#f1f5f9", color: "#475569", textAlign: "left" }}>
                                <th style={{ padding: "5px 8px", fontWeight: 600 }}>Date</th>
                                <th style={{ padding: "5px 8px", fontWeight: 600 }}>Receipt #</th>
                                <th style={{ padding: "5px 8px", fontWeight: 600 }}>Mode</th>
                                <th style={{ padding: "5px 8px", fontWeight: 600 }}>Remarks</th>
                                <th style={{ padding: "5px 8px", fontWeight: 600, textAlign: "right" }}>Amount</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedBatchPaymentHistory.map((p, pIdx) => (
                                <tr key={p.id || pIdx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                  <td style={{ padding: "5px 8px", color: "#334155" }}>
                                    {p.payment_date || p.transaction_date || "-"}
                                  </td>
                                  <td style={{ padding: "5px 8px", color: "#64748b" }}>
                                    {p.receipt_no || p.transaction_id || `REC-${pIdx + 1}`}
                                  </td>
                                  <td style={{ padding: "5px 8px", color: "#334155" }}>
                                    {p.payment_mode || "Online"}
                                  </td>
                                  <td style={{ padding: "5px 8px", color: "#475569", maxWidth: "150px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={p.remarks || ""}>
                                    {p.remarks || "-"}
                                  </td>
                                  <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700, color: "#16a34a" }}>
                                    ₹{Number(p.amount || p.payment_amount || 0).toLocaleString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : selectedCourseAlreadyPaid > 0 ? (
                        <div
                          style={{
                            background: "#f0fdf4",
                            border: "1px solid #bbf7d0",
                            borderRadius: "6px",
                            padding: "8px 10px",
                            fontSize: "11.5px",
                            color: "#166534",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <span>Verified Registration / Admission Payment</span>
                          <span style={{ fontWeight: 700 }}>₹{selectedCourseAlreadyPaid.toLocaleString()}</span>
                        </div>
                      ) : (
                        <div
                          style={{
                            background: "#f8fafc",
                            border: "1px dashed #cbd5e1",
                            borderRadius: "6px",
                            padding: "8px 10px",
                            fontSize: "11.5px",
                            color: "#64748b",
                            textAlign: "center",
                          }}
                        >
                          No payments received yet for this batch (Already Paid: ₹0).
                        </div>
                      )}
                    </div>

                    {/* 4. Paying Now Input */}
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">
                        Amount (₹) <span style={{ color: "#ef4444" }}>*</span>
                      </label>
                      <input
                        type="number"
                        className="drawer-form-control"
                        placeholder={
                          isCourseFullyPaid
                            ? "Course is fully paid (₹0 due)"
                            : `Enter payment amount (Max: ₹${selectedCourseRemainingFee.toLocaleString()})`
                        }
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        disabled={isCourseFullyPaid || isSubmittingFeePayment}
                        min="1"
                        max={selectedCourseRemainingFee}
                        required={!isCourseFullyPaid}
                      />
                      {isCourseFullyPaid && (
                        <div style={{ fontSize: "11.5px", color: "#16a34a", marginTop: "4px", fontWeight: 600 }}>
                          ✓ This course/batch is fully paid. No additional collection required.
                        </div>
                      )}
                      {!isCourseFullyPaid && payingNowAmount > selectedCourseRemainingFee && (
                        <div style={{ fontSize: "11.5px", color: "#dc2626", marginTop: "4px", fontWeight: 600 }}>
                          ⚠ Payment cannot exceed the remaining fee of ₹${selectedCourseRemainingFee.toLocaleString()}.
                        </div>
                      )}
                    </div>

                    {/* 5. Payment Mode */}
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">Payment Mode</label>
                      <Select
                        options={paymentModeOptions}
                        value={paymentModeOptions.find((opt) => opt.value === paymentModeInput) || paymentModeOptions[0]}
                        onChange={(opt) => setPaymentModeInput(opt ? opt.value : "Cash")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>

                    {/* 6. Payment Remarks / Cheque Details */}
                    <div className="drawer-form-group">
                      <label className="drawer-form-label">
                        Payment Remarks <span style={{ fontSize: "12px", fontWeight: 400, color: "#64748b" }}>(Optional)</span>
                      </label>
                      <input
                        type="text"
                        className="drawer-form-control"
                        placeholder="e.g., Cheque #123456 HDFC, UTR #987654, Cash counter ref..."
                        value={paymentRemarksInput}
                        onChange={(e) => setPaymentRemarksInput(e.target.value)}
                      />
                    </div>

                    <button
                      type="submit"
                      className="cv-btn-primary"
                      disabled={isCourseFullyPaid || isSubmittingFeePayment || payingNowAmount > selectedCourseRemainingFee}
                      style={{
                        width: "100%",
                        justifyContent: "center",
                        marginTop: "12px",
                        height: "40px",
                        opacity: isCourseFullyPaid || isSubmittingFeePayment || payingNowAmount > selectedCourseRemainingFee ? 0.6 : 1,
                        cursor: isCourseFullyPaid || isSubmittingFeePayment || payingNowAmount > selectedCourseRemainingFee ? "not-allowed" : "pointer",
                      }}
                    >
                      <CreditCard size={15} />
                      <span>
                        {isSubmittingFeePayment
                          ? "Recording Payment..."
                          : isCourseFullyPaid
                            ? "Update Payment"
                            : "Record Fee Receipt"}
                      </span>
                    </button>
                  </div>
                </form>
              </div>

              <div className="students-drawer-footer">
                <button type="button" className="cv-btn-secondary" onClick={() => setFeeModalOpen(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Import Students Preview */}
        {/* MODAL: IMPORT STUDENTS UPLOAD & TEMPLATE */}
        {showImportUploadModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15, 23, 42, 0.55)",
              backdropFilter: "blur(3px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 10050,
              padding: "16px",
            }}
            onClick={() => setShowImportUploadModal(false)}
          >
            <div
              style={{
                maxWidth: "560px",
                width: "100%",
                borderRadius: "14px",
                overflow: "hidden",
                background: "#ffffff",
                boxShadow: "0 20px 50px rgba(15, 23, 42, 0.25)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "18px 22px",
                  borderBottom: "1px solid #f1f5f9",
                  background: "linear-gradient(135deg, #f8fafc 0%, #f0fdf4 100%)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "9px",
                      background: "#dcfce7",
                      color: "#16a34a",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <FileSpreadsheet size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>
                      Import Students
                    </h3>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}>
                      Upload Excel (.xlsx, .xls) or CSV to import students into your directory
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImportUploadModal(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#ef4444",
                    cursor: "pointer",
                    padding: "4px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: "14px" }}>
                {/* Hidden File Input */}
                <input
                  ref={importFileInputRef}
                  type="file"
                  accept=".csv, .xlsx, .xls"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target?.files?.[0];
                    if (file) processImportFile(file);
                    e.target.value = "";
                  }}
                />

                {/* Drag & Drop / Click Zone */}
                <div
                  onClick={() => importFileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingImportFile(true);
                  }}
                  onDragLeave={() => setIsDraggingImportFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingImportFile(false);
                    const file = e.dataTransfer?.files?.[0];
                    if (file) processImportFile(file);
                  }}
                  style={{
                    border: `1.5px dashed ${isDraggingImportFile ? "#2563eb" : "#cbd5e1"}`,
                    background: isDraggingImportFile ? "#eff6ff" : "#ffffff",
                    borderRadius: "10px",
                    padding: "32px 20px",
                    textAlign: "center",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <div
                    style={{
                      width: "42px",
                      height: "42px",
                      borderRadius: "10px",
                      background: "#eff6ff",
                      color: "#2563eb",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Upload size={20} />
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                    Click to upload or drag &amp; drop spreadsheet
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>
                    Supports .xlsx, .xls, and .csv files
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  padding: "12px 22px 18px",
                  borderTop: "1px solid #f1f5f9",
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowImportUploadModal(false)}
                  style={{
                    padding: "8px 18px",
                    borderRadius: "7px",
                    border: "none",
                    background: "#ef4444",
                    color: "#ffffff",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    cursor: "pointer",
                    letterSpacing: "0.03em",
                  }}
                >
                  CANCEL
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: IMPORT STUDENTS PREVIEW */}
        {showImportModal && (
          <div className="students-drawer-overlay" onClick={() => !isImporting && setShowImportModal(false)}>
            <div className="students-drawer-panel" style={{ maxWidth: "96vw", width: "1260px" }} onClick={(e) => e.stopPropagation()}>
              <div className="students-drawer-header students-drawer-header-course">
                <span className="students-drawer-title">
                  <Upload size={18} /> Import Students Preview — {importFileName}
                </span>
                <button
                  type="button"
                  className="students-drawer-close"
                  onClick={() => !isImporting && setShowImportModal(false)}
                >
                  &times;
                </button>
              </div>

              <div className="students-drawer-body">
                {/* Statistics Badges */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "16px" }}>
                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>Total in File</div>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>
                      {importStats.total}
                    </div>
                  </div>
                  <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: "#166534", fontWeight: 600 }}>Valid to Import</div>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: "#15803d", marginTop: "2px" }}>
                      {importStats.valid}
                    </div>
                  </div>
                  <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: "#92400e", fontWeight: 600 }}>Duplicates (Included)</div>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: "#b45309", marginTop: "2px" }}>
                      {importStats.duplicates}
                    </div>
                  </div>
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: "#991b1b", fontWeight: 600 }}>Invalid Rows</div>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: "#dc2626", marginTop: "2px" }}>
                      {importStats.invalid}
                    </div>
                  </div>
                </div>

                {/* Preview Table */}
                <div className="drawer-section-card" style={{ padding: "0px", overflow: "hidden" }}>
                  <div style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0", background: "#f8fafc", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#1e293b" }}>
                      Detected Records Preview ({importRecords.length})
                    </span>
                    <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                      Showing preview of parsed spreadsheet records
                    </span>
                  </div>

                  <div style={{ maxHeight: "340px", overflowY: "auto", overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", whiteSpace: "nowrap" }}>
                      <thead>
                        <tr style={{ background: "#f1f5f9", color: "#475569", textAlign: "left", position: "sticky", top: 0, zIndex: 1 }}>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>#</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Student Name</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Attendance Id</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>DOB</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Gender</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Enrollment Date</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Academic Session</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Mobile</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Address 1</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Address 2</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Father Name</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Father Mobile</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Mother Name</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600 }}>Mother Mobile</th>
                          <th style={{ padding: "7px 10px", fontWeight: 600, textAlign: "center" }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importRecords.map((r) => (
                          <tr
                            key={r._rowId}
                            style={{
                              borderBottom: "1px solid #f1f5f9",
                              background: r._isDup ? "#fffbeb" : r._isInvalid ? "#fef2f2" : "#ffffff",
                            }}
                          >
                            <td style={{ padding: "7px 10px", color: "#64748b" }}>{r._rowId}</td>
                            <td style={{ padding: "7px 10px", fontWeight: 600, color: "#1e293b" }}>
                              {r.name || <span style={{ color: "#dc2626" }}>Missing</span>}
                            </td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>
                              {r.attendance_id || <span style={{ color: "#94a3b8" }}>Auto</span>}
                            </td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.dob || "-"}</td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.gender || "-"}</td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.admission_date || "-"}</td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.academic_session || "-"}</td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>
                              {r.contact || <span style={{ color: "#94a3b8" }}>-</span>}
                            </td>
                            <td style={{ padding: "7px 10px", color: "#334155", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis" }} title={r.address1}>
                              {r.address1 || "-"}
                            </td>
                            <td style={{ padding: "7px 10px", color: "#334155", maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis" }} title={r.address2}>
                              {r.address2 || "-"}
                            </td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.father_name || "-"}</td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.father_contact || "-"}</td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.mother_name || "-"}</td>
                            <td style={{ padding: "7px 10px", color: "#334155" }}>{r.mother_contact || "-"}</td>
                            <td style={{ padding: "7px 10px", textAlign: "center" }}>
                              {r._isInvalid ? (
                                <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "10px", background: "#fee2e2", color: "#b91c1c" }}>
                                  Invalid
                                </span>
                              ) : r._isDup ? (
                                <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "10px", background: "#fef3c7", color: "#b45309" }}>
                                  Duplicate (Import)
                                </span>
                              ) : (
                                <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "10px", background: "#dcfce7", color: "#15803d" }}>
                                  Ready
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="students-drawer-footer" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <button
                  type="button"
                  className="cv-btn-secondary"
                  onClick={() => !isImporting && setShowImportModal(false)}
                  disabled={isImporting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cv-btn-primary"
                  onClick={handleConfirmImport}
                  disabled={importStats.valid === 0 || isImporting}
                  style={{
                    opacity: importStats.valid === 0 || isImporting ? 0.6 : 1,
                    cursor: importStats.valid === 0 || isImporting ? "not-allowed" : "pointer",
                  }}
                >
                  <Upload size={14} />
                  <span>
                    {isImporting ? "Importing..." : `Confirm & Import (${importStats.valid} Student${importStats.valid === 1 ? "" : "s"})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            MODAL: STUDENT COURSE ADMISSION (Exact match to AdmissionsPage master modal)
            ========================================================================= */}
        {courseModalOpen && courseStudent && (
          <div className="adm-modal-backdrop" onClick={() => setCourseModalOpen(false)}>
            <div className="adm-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="adm-modal-header">
                <div className="adm-modal-header-left">
                  <div className="adm-modal-icon-box">
                    <GraduationCap size={22} />
                  </div>
                  <div>
                    <h3 className="adm-modal-title">Student Course Admission</h3>
                    <p className="adm-modal-subtitle">
                      Search student, view enrolled courses, and take admission in a new course
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="adm-modal-close-btn"
                  onClick={() => setCourseModalOpen(false)}
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form className="adm-modal-form" onSubmit={handleCompleteNewCourseAdmission}>
                <div className="adm-modal-body">
                  {/* Student Profile Card (Current Student automatically populated) */}
                  <div className="adm-profile-card">
                    <div className="adm-profile-top">
                      <div className="adm-profile-user-left">
                        <div>
                          <div className="adm-profile-name">{courseStudent.name}</div>
                          <div className="adm-profile-id">
                            Student ID: {getCanonicalStudentId(courseStudent) || courseStudent.student_id || courseStudent.ID}
                          </div>
                        </div>
                      </div>

                      <span className="adm-profile-status-pill">
                        <User size={12} /> Active
                      </span>
                    </div>

                    <div className="adm-profile-info-row">
                      <div className="adm-profile-info-item">
                        <Phone size={13} style={{ color: "#2563eb" }} />
                        <span>{courseStudent.contact || "No Contact"}</span>
                      </div>
                      <div className="adm-profile-info-item">
                        <Mail size={13} style={{ color: "#2563eb" }} />
                        <span>{courseStudent.email || "No Email"}</span>
                      </div>
                      <div className="adm-profile-info-item">
                        <Calendar size={13} style={{ color: "#2563eb" }} />
                        <div>
                          <div style={{ fontSize: "11px", color: "#94a3b8" }}>Admission Date</div>
                          <div style={{ fontWeight: 600 }}>
                            {formatDateDMY(
                              courseStudent.admission_date ||
                              courseStudent.date ||
                              courseStudent.createdon
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Already Taken Courses Section */}
                  <div className="adm-section-header">
                    <Layers size={16} style={{ color: "#7c3aed" }} />
                    <span>
                      Already Taken Courses ({enrolledCoursesList.length})
                    </span>
                  </div>

                  {enrolledCoursesList.length > 0 ? (
                    enrolledCoursesList.map((ec, cIdx) => (
                      <div key={ec.id || ec.ID || cIdx} className="adm-taken-card">
                        <div className="adm-taken-left">
                          <div className="adm-taken-icon-box">
                            <GraduationCap size={18} />
                          </div>
                          <div>
                            <div className="adm-taken-title">{ec.course}</div>
                            <div className="adm-taken-batch">
                              Batch: {ec.batch_name || ec.batchname || "0"}
                            </div>
                          </div>
                        </div>

                        <div className="adm-taken-fees">
                          <div className="adm-taken-fee-item">
                            <span className="adm-taken-fee-lbl">Total Fee</span>
                            <span className="adm-taken-fee-val">
                              {formatCurrency(ec.net_fee || ec.total_fee)}
                            </span>
                          </div>

                          <span className="adm-taken-fee-divider">|</span>

                          <div className="adm-taken-fee-item">
                            <span className="adm-taken-fee-lbl">Paid</span>
                            <span className="adm-taken-fee-val">
                              {formatCurrency(ec.paid_amount)}
                            </span>
                          </div>

                          <span className="adm-taken-enrolled-badge">
                            <CheckCircle2 size={12} strokeWidth={2.5} /> Enrolled
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: "12px", color: "#64748b", padding: "8px 4px" }}>
                      No prior courses enrolled.
                    </div>
                  )}

                  {/* Take Admission in New Course Section */}
                  <div className="adm-section-header" style={{ marginTop: "20px" }}>
                    <PlusCircle size={17} style={{ color: "#2563eb" }} />
                    <span>Take Admission in New Course</span>
                  </div>

                  <div className="adm-new-form-grid">
                    {/* Select New Course */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <BookOpen size={13} style={{ color: "#2563eb" }} />
                        Select New Course <span style={{ color: "#ef4444" }}>*</span>
                      </label>
                      <Select
                        options={courseModalOptions}
                        value={
                          newCourseName
                            ? courseModalOptions.find((opt) => opt.value === newCourseName) || {
                              value: newCourseName,
                              label: newCourseName,
                            }
                            : null
                        }
                        onChange={(opt) => handleCourseChange(opt ? opt.value : "")}
                        isSearchable={true}
                        placeholder="Select New Course..."
                        styles={modalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>

                    {/* Batch Name */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <Users size={13} style={{ color: "#2563eb" }} />
                        Batch Name <span style={{ color: "#ef4444" }}>*</span>
                        {newCourseName && (
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 500,
                              color: availableBatches.length > 0 ? "#16a34a" : "#dc2626",
                              marginLeft: "4px",
                            }}
                          >
                            {availableBatches.length > 0
                              ? `(${availableBatches.length} batch${availableBatches.length > 1 ? "es" : ""})`
                              : "(No batch available)"}
                          </span>
                        )}
                      </label>
                      <Select
                        options={batchModalOptions}
                        value={
                          newBatchName
                            ? batchModalOptions.find((opt) => opt.value === newBatchName) || {
                              value: newBatchName,
                              label: newBatchName,
                            }
                            : availableBatches.length === 0 && newCourseName
                              ? { value: "", label: "No batch is available" }
                              : null
                        }
                        onChange={(opt) => handleBatchChange(opt ? opt.value : "")}
                        isSearchable={availableBatches.length > 0}
                        isDisabled={!newCourseName || availableBatches.length === 0}
                        placeholder={
                          !newCourseName
                            ? "Select a course first..."
                            : availableBatches.length === 0
                              ? "No batch is available"
                              : "Select Batch..."
                        }
                        styles={modalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                      {newCourseName && availableBatches.length === 0 && (
                        <div style={{ fontSize: "11.5px", color: "#dc2626", marginTop: "4px", fontWeight: 500 }}>
                          ⚠️ No batch is available under {newCourseName}.
                        </div>
                      )}
                    </div>

                    {/* Course Fee (Strictly Fetched from Batch) */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <Banknote size={13} style={{ color: "#2563eb" }} />
                        Course Fee (₹) <span style={{ color: "#ef4444" }}>*</span>
                        <span style={{ fontSize: "11px", fontWeight: 500, color: "#16a34a", marginLeft: "4px" }}>
                          (Fetched from Batch)
                        </span>
                      </label>
                      <input
                        type="number"
                        className="adm-form-control"
                        required
                        value={newCourseFee}
                        onChange={(e) => setNewCourseFee(e.target.value)}
                      />
                    </div>

                    {/* Additional Charges */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <Receipt size={13} style={{ color: "#2563eb" }} />
                        Additional Charges (₹)
                      </label>
                      <input
                        type="number"
                        className="adm-form-control"
                        placeholder="0"
                        value={newAdditionalCharges}
                        onChange={(e) => setNewAdditionalCharges(e.target.value)}
                      />
                    </div>

                    {/* Discount */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <Tag size={13} style={{ color: "#2563eb" }} />
                        Discount (₹)
                      </label>
                      <input
                        type="number"
                        className="adm-form-control"
                        placeholder="0"
                        value={newDiscount}
                        onChange={(e) => setNewDiscount(e.target.value)}
                      />
                    </div>

                    {/* Discount Reason */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <FileText size={13} style={{ color: "#2563eb" }} />
                        Discount Reason
                      </label>
                      <input
                        type="text"
                        className="adm-form-control"
                        placeholder="e.g. Merit, Referral, Early Bird"
                        value={newDiscountReason}
                        onChange={(e) => setNewDiscountReason(e.target.value)}
                      />
                    </div>

                    {/* Initial Paid Amount */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <CreditCard size={13} style={{ color: "#2563eb" }} />
                        Initial Paid Amount (₹) <span style={{ color: "#ef4444" }}>*</span>
                      </label>
                      <input
                        type="number"
                        className="adm-form-control"
                        required
                        value={newPaidAmount}
                        onChange={(e) => setNewPaidAmount(e.target.value)}
                      />
                    </div>

                    {/* Net Fee Preview */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <Sparkles size={13} style={{ color: "#7c3aed" }} />
                        Net Course Fee (₹)
                      </label>
                      <input
                        type="text"
                        className="adm-form-control"
                        readOnly
                        style={{
                          background: "#f8fafc",
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                        value={formatCurrency(
                          Math.max(
                            0,
                            (parseFloat(newCourseFee) || 0) +
                            (parseFloat(newAdditionalCharges) || 0) -
                            (parseFloat(newDiscount) || 0)
                          )
                        )}
                      />
                    </div>

                    {/* Payment Mode */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <Wallet size={13} style={{ color: "#2563eb" }} />
                        Payment Mode
                      </label>
                      <Select
                        options={[
                          { value: "Cash", label: "Cash" },
                          { value: "UPI / Online", label: "UPI / Online" },
                          { value: "Bank Transfer (NEFT/RTGS)", label: "Bank Transfer (NEFT/RTGS)" },
                          { value: "Cheque", label: "Cheque" },
                          { value: "Credit / Debit Card", label: "Credit / Debit Card" },
                          { value: "Demand Draft", label: "Demand Draft" },
                        ]}
                        value={{ value: newPaymentMode, label: newPaymentMode }}
                        onChange={(opt) => setNewPaymentMode(opt?.value || "Cash")}
                        isSearchable={false}
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>

                    {/* Remarks / Cheque Details */}
                    <div className="adm-form-field">
                      <label className="adm-field-label">
                        <FileText size={13} style={{ color: "#2563eb" }} />
                        Remarks / Cheque Details (Optional)
                      </label>
                      <input
                        type="text"
                        className="adm-form-control"
                        placeholder="e.g. Cheque #123456 HDFC Bank, or UTR/Txn ID"
                        value={newRemarks}
                        onChange={(e) => setNewRemarks(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Dynamic Fee Summary Strip */}
                  <div className="adm-fee-summary-strip">
                    <div className="adm-fee-summary-item">
                      <span className="adm-fee-summary-label">Batch Fee</span>
                      <span className="adm-fee-summary-val">{formatCurrency(newCourseFee)}</span>
                    </div>
                    <div className="adm-fee-summary-item">
                      <span className="adm-fee-summary-label">Additional</span>
                      <span className="adm-fee-summary-val" style={{ color: "#2563eb" }}>
                        +{formatCurrency(newAdditionalCharges)}
                      </span>
                    </div>
                    <div className="adm-fee-summary-item">
                      <span className="adm-fee-summary-label">Discount</span>
                      <span className="adm-fee-summary-val" style={{ color: "#dc2626" }}>
                        -{formatCurrency(newDiscount)}
                      </span>
                    </div>
                    <div className="adm-fee-summary-item">
                      <span className="adm-fee-summary-label">Net Payable</span>
                      <span className="adm-fee-summary-val" style={{ color: "#0f172a" }}>
                        {formatCurrency(
                          Math.max(
                            0,
                            (parseFloat(newCourseFee) || 0) +
                            (parseFloat(newAdditionalCharges) || 0) -
                            (parseFloat(newDiscount) || 0)
                          )
                        )}
                      </span>
                    </div>
                    <div className="adm-fee-summary-item">
                      <span className="adm-fee-summary-label">Balance Due</span>
                      <span
                        className="adm-fee-summary-val"
                        style={{
                          color:
                            Math.max(
                              0,
                              Math.max(
                                0,
                                (parseFloat(newCourseFee) || 0) +
                                (parseFloat(newAdditionalCharges) || 0) -
                                (parseFloat(newDiscount) || 0)
                              ) - (parseFloat(newPaidAmount) || 0)
                            ) > 0
                              ? "#dc2626"
                              : "#16a34a",
                        }}
                      >
                        {formatCurrency(
                          Math.max(
                            0,
                            Math.max(
                              0,
                              (parseFloat(newCourseFee) || 0) +
                              (parseFloat(newAdditionalCharges) || 0) -
                              (parseFloat(newDiscount) || 0)
                            ) - (parseFloat(newPaidAmount) || 0)
                          )
                        )}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn-adm-complete-enroll"
                    disabled={isSubmittingNewAdmission}
                  >
                    <PlusCircle size={16} />
                    {isSubmittingNewAdmission
                      ? "Completing Enrollment..."
                      : "Complete Enrollment in New Course"}
                  </button>
                </div>

                <div className="adm-modal-footer">
                  <button type="button" className="btn-adm-cancel" onClick={() => setCourseModalOpen(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            EDIT STUDENT MODAL (Matching CoursesView Standard)
            ========================================================================= */}
        {editModalOpen && editingStudent && (
          <div
            className="students-drawer-overlay"
            onClick={() => setEditModalOpen(false)}
            role="presentation"
          >
            <div
              className="students-drawer-panel"
              style={{ maxWidth: "960px", width: "95%", borderRadius: "14px" }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              <div className="students-drawer-header">
                <span className="students-drawer-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Pencil size={18} style={{ color: "#2563eb" }} /> Edit Student Profile - {editingStudent.name}
                </span>
                <button
                  type="button"
                  className="students-drawer-close"
                  onClick={() => setEditModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleSaveStudentEdit}>
                <div className="students-drawer-body" style={{ maxHeight: "74vh", overflowY: "auto", padding: "18px 24px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "14px 16px" }}>
                    {/* Full Name */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        STUDENT FULL NAME <span style={{ color: "#ef4444" }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        required
                        value={editFormData.name}
                        onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                        placeholder="e.g. Rahul Sharma"
                      />
                    </div>

                    {/* Contact / Mobile */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        CONTACT MOBILE / WHATSAPP
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        value={editFormData.contact}
                        onChange={(e) => setEditFormData({ ...editFormData, contact: e.target.value })}
                        placeholder="10-digit mobile number"
                      />
                    </div>

                    {/* Email */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        EMAIL ADDRESS
                      </label>
                      <input
                        type="email"
                        className="students-filter-control"
                        value={editFormData.email}
                        onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                        placeholder="student@example.com"
                      />
                    </div>

                    {/* Student Login ID */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        STUDENT LOGIN ID
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        value={editFormData.student_id}
                        onChange={(e) => setEditFormData({ ...editFormData, student_id: e.target.value })}
                        placeholder="Unique Student ID"
                      />
                    </div>

                    {/* Attendance ID (Locked in Edit Mode) */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        ATTENDANCE ID
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        value={editFormData.attendance_id}
                        disabled
                        readOnly
                        title="Attendance ID cannot be edited"
                        style={{
                          backgroundColor: "#f1f5f9",
                          color: "#64748b",
                          cursor: "not-allowed",
                        }}
                        placeholder="PD6000..."
                      />
                    </div>

                    {/* Gender */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        GENDER
                      </label>
                      <Select
                        options={[
                          { value: "Female", label: "Female" },
                          { value: "Male", label: "Male" },
                          { value: "Other", label: "Other" },
                        ]}
                        value={
                          [
                            { value: "Female", label: "Female" },
                            { value: "Male", label: "Male" },
                            { value: "Other", label: "Other" },
                          ].find((g) => g.value === editFormData.gender) || {
                            value: editFormData.gender || "Female",
                            label: editFormData.gender || "Female",
                          }
                        }
                        onChange={(opt) => setEditFormData({ ...editFormData, gender: opt ? opt.value : "Female" })}
                        isSearchable={false}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        menuPosition="fixed"
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                        }}
                      />
                    </div>

                    {/* Academic Session */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        ACADEMIC SESSION
                      </label>
                      <Select
                        options={[
                          { value: "2025-26", label: "2025-26" },
                          { value: "2026-27", label: "2026-27" },
                          { value: "2027-28", label: "2027-28" },
                          { value: "2028-29", label: "2028-29" },
                        ]}
                        value={
                          [
                            { value: "2025-26", label: "2025-26" },
                            { value: "2026-27", label: "2026-27" },
                            { value: "2027-28", label: "2027-28" },
                            { value: "2028-29", label: "2028-29" },
                          ].find((s) => s.value === editFormData.academic_session) || {
                            value: editFormData.academic_session || "2026-27",
                            label: editFormData.academic_session || "2026-27",
                          }
                        }
                        onChange={(opt) => setEditFormData({ ...editFormData, academic_session: opt ? opt.value : "2026-27" })}
                        isSearchable
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        menuPosition="fixed"
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                        }}
                      />
                    </div>

                    {/* Center / Campus */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        CAMPUS / BRANCH
                      </label>
                      <Select
                        options={branches.map((b) => ({ value: String(b.ID), label: b.branchname }))}
                        value={
                          branches
                            .map((b) => ({ value: String(b.ID), label: b.branchname }))
                            .find((opt) => opt.value === String(editFormData.branchid)) || null
                        }
                        onChange={(opt) => setEditFormData({ ...editFormData, branchid: opt ? opt.value : "" })}
                        placeholder="Select branch / centre"
                        isClearable
                        isSearchable
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        menuPosition="fixed"
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                        }}
                      />
                    </div>

                    {/* Status */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        ENROLLMENT STATUS
                      </label>
                      <Select
                        options={[
                          { value: 1, label: "Active" },
                          { value: 0, label: "Inactive" },
                        ]}
                        value={{
                          value: Number(editFormData.status),
                          label: Number(editFormData.status) === 1 ? "Active" : "Inactive",
                        }}
                        onChange={(opt) => setEditFormData({ ...editFormData, status: opt ? opt.value : 1 })}
                        isSearchable={false}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        menuPosition="fixed"
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                        }}
                      />
                    </div>

                    {/* Father's Name */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        FATHER'S NAME
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        value={editFormData.father_name}
                        onChange={(e) => setEditFormData({ ...editFormData, father_name: e.target.value })}
                        placeholder="Father's full name"
                      />
                    </div>

                    {/* Father's Contact */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        FATHER'S CONTACT
                      </label>
                      <input
                        type="tel"
                        className="students-filter-control"
                        value={editFormData.father_contact}
                        onChange={(e) => setEditFormData({ ...editFormData, father_contact: e.target.value })}
                        placeholder="Father's mobile number"
                      />
                    </div>

                    {/* Mother's Name */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        MOTHER'S NAME
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        value={editFormData.mother_name}
                        onChange={(e) => setEditFormData({ ...editFormData, mother_name: e.target.value })}
                        placeholder="Mother's full name"
                      />
                    </div>

                    {/* Mother's Contact */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        MOTHER'S CONTACT
                      </label>
                      <input
                        type="tel"
                        className="students-filter-control"
                        value={editFormData.mother_contact}
                        onChange={(e) => setEditFormData({ ...editFormData, mother_contact: e.target.value })}
                        placeholder="Mother's mobile number"
                      />
                    </div>

                    {/* Date of Birth */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        DATE OF BIRTH
                      </label>
                      <input
                        type="date"
                        className="students-filter-control"
                        value={editFormData.dob}
                        onChange={(e) => setEditFormData({ ...editFormData, dob: e.target.value })}
                      />
                    </div>

                    {/* Address 1 */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        ADDRESS 1
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        value={editFormData.address1}
                        onChange={(e) => setEditFormData({ ...editFormData, address1: e.target.value })}
                        placeholder="House / Flat / Street"
                      />
                    </div>

                    {/* Address 2 */}
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                        ADDRESS 2
                      </label>
                      <input
                        type="text"
                        className="students-filter-control"
                        value={editFormData.address2}
                        onChange={(e) => setEditFormData({ ...editFormData, address2: e.target.value })}
                        placeholder="Locality / City / Pincode / State"
                      />
                    </div>

                  </div>
                </div>

                <div className="students-drawer-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "10px", padding: "14px 24px", borderTop: "1px solid #e2e8f0" }}>
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={() => setEditModalOpen(false)}
                    disabled={editSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cv-btn-primary"
                    disabled={editSaving}
                  >
                    {editSaving ? "Saving Changes..." : "Save Student Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            COMPREHENSIVE 360° STUDENT REPORT MODAL
            Deep-dive report: Academic records, batches, classes & attendance, fees & receipts
           ========================================================================= */}
        {showReportModal && (
          <div
            className="batch-report-overlay batch-report-backdrop"
            onClick={() => setShowReportModal(false)}
            role="presentation"
          >
            <div
              className="batch-report-modal"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              {/* Modal Header with Student Avatar, Name, ID, Contact, Branch & Status */}
              <div className="batch-report-header">
                <div className="batch-report-header-left">
                  <div
                    className="cv-avatar-badge"
                    style={{
                      width: "46px",
                      height: "46px",
                      borderRadius: "12px",
                      fontSize: "17px",
                      fontWeight: 800,
                      backgroundColor: reportStudent
                        ? getAvatarStyle(reportStudent.name, reportStudent.ID || reportStudent.student_id).bg
                        : "#eff6ff",
                      color: reportStudent
                        ? getAvatarStyle(reportStudent.name, reportStudent.ID || reportStudent.student_id).color
                        : "#2563eb",
                      borderColor: reportStudent
                        ? getAvatarStyle(reportStudent.name, reportStudent.ID || reportStudent.student_id).border
                        : "#bfdbfe",
                      flexShrink: 0,
                      boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                    }}
                  >
                    {reportStudent ? getInitials(reportStudent.name) : "ST"}
                  </div>
                  <div>
                    <h3 className="batch-report-header-title">
                      <span>{reportStudent?.name ? reportStudent.name.charAt(0).toUpperCase() + reportStudent.name.slice(1) : "Student Academic Report"}</span>
                      <span className="batch-report-header-tag">
                        {reportStudent ? (getCanonicalStudentId(reportStudent) || reportStudent.student_id || `ID #${reportStudent.ID}`) : ""}
                      </span>
                    </h3>
                    <div className="batch-report-header-meta">
                      <span>
                        <Phone size={11} style={{ display: "inline", verticalAlign: "middle", marginRight: "3px" }} />
                        {reportStudent?.contact || "No Contact"}
                      </span>
                      <span>•</span>
                      {(() => {
                        const cList = (reportData?.student?.courses || reportStudent?.courses || [reportStudent?.course])
                          .filter(isRealCourseName);
                        return (
                          <span title={cList.join(", ") || "No courses enrolled"}>
                            <BookOpen size={11} style={{ display: "inline", verticalAlign: "middle", marginRight: "3px" }} />
                            {cList.length > 0 ? `Courses (${cList.length}): ${cList.join(", ")}` : "No Courses"}
                          </span>
                        );
                      })()}
                      <span>•</span>
                      {(() => {
                        const bList = (reportData?.student?.batches || reportStudent?.batches || [reportStudent?.batchname])
                          .filter(isRealBatchName);
                        return (
                          <span title={bList.join(", ") || "No batches enrolled"}>
                            <Users size={11} style={{ display: "inline", verticalAlign: "middle", marginRight: "3px" }} />
                            {bList.length > 0 ? `Batches (${bList.length}): ${bList.join(", ")}` : "No Batches"}
                          </span>
                        );
                      })()}
                      <span>•</span>
                      <span className="batch-report-header-tag" style={{ background: "rgba(16, 185, 129, 0.15)", color: "#34d399", borderColor: "rgba(16, 185, 129, 0.3)" }}>
                        {reportStudent?.status === 1 || reportStudent?.status === "1" || reportStudent?.status === undefined
                          ? "● Active Student"
                          : "● Inactive Student"}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="batch-report-close-btn"
                  onClick={() => setShowReportModal(false)}
                  title="Close report"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="batch-report-body">
                {reportLoading ? (
                  <div className="batch-report-skeleton">
                    <div className="cv-skeleton-loader" style={{ padding: "30px" }}>
                      <div className="cv-skeleton-row" style={{ height: "70px", marginBottom: "16px" }} />
                      <div className="cv-skeleton-row" style={{ height: "40px", marginBottom: "16px" }} />
                      <div className="cv-skeleton-row" style={{ height: "200px" }} />
                    </div>
                  </div>
                ) : (
                  <>
                    {/* 5 Executive KPI Cards Grid (Clickable) */}
                    <div className="batch-report-kpi-grid">
                      {/* 1. Attendance Rate */}
                      <div
                        className={`batch-report-kpi-card ${reportTab === "attendance" ? "batch-report-kpi-card-active" : ""
                          }`}
                        onClick={() => {
                          setReportTab("attendance");
                          setReportAttFilter("all");
                        }}
                        role="button"
                        tabIndex={0}
                        title="Click to view all classes and attendance records"
                      >
                        <div className="batch-kpi-top">
                          <span className="batch-kpi-label">Attendance Rate</span>
                          <div className="batch-kpi-icon-wrap batch-kpi-icon-green">
                            <CalendarCheck size={16} />
                          </div>
                        </div>
                        <div className="batch-kpi-value" style={{ color: "#059669" }}>
                          {reportData?.stats?.attendanceRate ?? 100}%
                        </div>
                        <div className="batch-kpi-sub">
                          {reportData?.stats ? (
                            reportData.stats.classesTaken > 0 ? (
                              <span>
                                <b>{reportData.stats.classesAttended}</b> attended of <b>{reportData.stats.classesTaken}</b> conducted
                              </span>
                            ) : (
                              <span>0 attended of 0 conducted</span>
                            )
                          ) : (
                            "Live lecture attendance"
                          )}
                        </div>
                      </div>

                      {/* 2. Enrolled Batches */}
                      <div
                        className={`batch-report-kpi-card ${reportTab === "batches" ? "batch-report-kpi-card-active" : ""
                          }`}
                        onClick={() => {
                          setReportTab("batches");
                          setReportBatchFilter("all");
                        }}
                        role="button"
                        tabIndex={0}
                        title="Click to view all purchased / enrolled batches"
                      >
                        <div className="batch-kpi-top">
                          <span className="batch-kpi-label">Enrolled Batches</span>
                          <div className="batch-kpi-icon-wrap batch-kpi-icon-purple">
                            <Layers size={16} />
                          </div>
                        </div>
                        <div className="batch-kpi-value" style={{ color: "#7e22ce" }}>
                          {validBatches.length}
                          <span style={{ fontSize: "14px", fontWeight: 500, color: "#64748b", marginLeft: "4px" }}>
                            Cohort(s)
                          </span>
                        </div>
                        <div className="batch-kpi-sub">
                          {(() => {
                            const bNames = validBatches
                              .map((b) => b.batchname)
                              .filter(isRealBatchName);
                            if (bNames.length > 0) return bNames.join(", ");
                            const validCourses = (reportStudent?.courses || [reportStudent?.course])
                              .filter(isRealCourseName);
                            if (validCourses.length > 0) return validCourses.join(", ");
                            return "No Enrolled Batches";
                          })()}
                        </div>
                      </div>

                      {/* 3. Total Billed (Net Fee) */}
                      <div
                        className={`batch-report-kpi-card ${reportTab === "fees" ? "batch-report-kpi-card-active" : ""
                          }`}
                        onClick={() => setReportTab("fees")}
                        role="button"
                        tabIndex={0}
                        title="Click to view fee ledger breakdown"
                      >
                        <div className="batch-kpi-top">
                          <span className="batch-kpi-label">Net Course Fee</span>
                          <div className="batch-kpi-icon-wrap batch-kpi-icon-blue">
                            <Banknote size={16} />
                          </div>
                        </div>
                        <div className="batch-kpi-value" style={{ color: "#2563eb" }}>
                          {formatCurrency(
                            reportData?.stats?.netFee ??
                            Math.max(0, (parseFloat(reportStudent?.total_fee) || 0) - (parseFloat(reportStudent?.discount) || 0))
                          )}
                        </div>
                        <div className="batch-kpi-sub">
                          <span>
                            Discount: {formatCurrency(reportData?.stats?.discount ?? reportStudent?.discount ?? 0)}
                          </span>
                        </div>
                      </div>

                      {/* 4. Total Paid Amount (Fees Received) */}
                      <div
                        className={`batch-report-kpi-card ${reportTab === "payments" ? "batch-report-kpi-card-active" : ""
                          }`}
                        onClick={() => setReportTab("payments")}
                        role="button"
                        tabIndex={0}
                        title="Click to view payment receipts and transactions"
                      >
                        <div className="batch-kpi-top">
                          <span className="batch-kpi-label">Fees Received</span>
                          <div className="batch-kpi-icon-wrap batch-kpi-icon-green">
                            <Wallet size={16} />
                          </div>
                        </div>
                        <div className="batch-kpi-value" style={{ color: "#16a34a" }}>
                          {formatCurrency(reportData?.stats?.paidAmount ?? reportStudent?.paid_amount ?? 0)}
                        </div>
                        <div className="batch-kpi-sub">
                          <span>
                            {reportData?.payments?.length || (Number(reportStudent?.paid_amount) > 0 ? 1 : 0)} verified receipt(s)
                          </span>
                        </div>
                      </div>

                      {/* 5. Outstanding Fees */}
                      <div
                        className={`batch-report-kpi-card ${reportTab === "fees" ? "batch-report-kpi-card-active" : ""
                          }`}
                        onClick={() => setReportTab("fees")}
                        role="button"
                        tabIndex={0}
                        title="Click to view balance dues"
                      >
                        <div className="batch-kpi-top">
                          <span className="batch-kpi-label">Outstanding Fees</span>
                          <div className="batch-kpi-icon-wrap batch-kpi-icon-red">
                            <AlertCircle size={16} />
                          </div>
                        </div>
                        <div
                          className="batch-kpi-value"
                          style={{
                            color: (reportData?.stats?.outstanding ?? 0) > 0 ? "#dc2626" : "#16a34a",
                          }}
                        >
                          {formatCurrency(reportData?.stats?.outstanding ?? 0)}
                        </div>
                        <div className="batch-kpi-sub">
                          {(() => {
                            const ps = (reportData?.stats?.computedPaymentStatus || "").toLowerCase();
                            const rawStatus = (reportStudent?.paymentstatus || "").toString().trim().toUpperCase();
                            const isPaid =
                              ps === "paid" ||
                              rawStatus === "Y" ||
                              rawStatus === "PAID" ||
                              (Number(reportData?.stats?.outstanding || 0) === 0 &&
                                (Number(reportData?.stats?.paidAmount || 0) > 0 || Number(reportData?.stats?.netFee || 0) === 0));
                            const isPartial = ps === "partial" || rawStatus === "P" || rawStatus === "PARTIAL";
                            const isComp =
                              ps === "complimentary" ||
                              (Number(reportData?.stats?.netFee || 0) === 0 && Number(reportData?.stats?.paidAmount || 0) === 0);

                            if (isPaid) {
                              return (
                                <span className="student-status-badge student-status-paid">
                                  <Check size={11} /> Paid
                                </span>
                              );
                            }
                            if (isComp) {
                              return (
                                <span className="student-status-badge student-status-comp">
                                  ● Complimentary
                                </span>
                              );
                            }
                            if (isPartial) {
                              return (
                                <span className="student-status-badge student-status-partial">
                                  ● Partial Dues
                                </span>
                              );
                            }
                            return (
                              <span className="student-status-badge student-status-unpaid">
                                ● Unpaid
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* Fee Clearance Progress Bar Card */}
                    <div
                      className="batch-report-progress-card"
                      onClick={() => setReportTab("fees")}
                      role="button"
                      tabIndex={0}
                      title="Click to view fee settlement details"
                    >
                      <div className="batch-progress-header">
                        <span>
                          Fee Clearance &amp; Settlement Progress:{" "}
                          <b>
                            {Number(reportData?.stats?.netFee || 0) === 0 && Number(reportData?.stats?.paidAmount || 0) === 0
                              ? "100% Cleared (No Active Dues)"
                              : `${reportData?.stats?.collectionRate ?? 0}% Cleared`}
                          </b>
                        </span>
                        <span>
                          {Number(reportData?.stats?.netFee || 0) === 0 && Number(reportData?.stats?.paidAmount || 0) === 0 ? (
                            <span style={{ color: "#059669", fontWeight: 700 }}>Complimentary / Settled</span>
                          ) : (
                            `${formatCurrency(reportData?.stats?.paidAmount ?? 0)} of ${formatCurrency(reportData?.stats?.netFee ?? 0)}`
                          )}
                        </span>
                      </div>
                      <div className="batch-progress-track">
                        <div
                          className="batch-progress-fill"
                          style={{
                            width: `${Number(reportData?.stats?.netFee || 0) === 0 && Number(reportData?.stats?.paidAmount || 0) === 0
                              ? 100
                              : Math.min(100, reportData?.stats?.collectionRate ?? 0)
                              }%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Toolbar & Tabs Row */}
                    <div className="batch-report-controls">
                      <div className="batch-report-tabs">
                        <button
                          type="button"
                          className={`batch-tab-btn ${reportTab === "attendance" ? "batch-tab-btn-active" : ""
                            }`}
                          onClick={() => {
                            setReportTab("attendance");
                            setReportAttFilter("all");
                          }}
                        >
                          <CalendarCheck size={14} />
                          <span>Classes &amp; Attendance</span>
                          <span className="batch-tab-count-badge">
                            {reportData?.classes?.length ?? 0}
                          </span>
                        </button>

                        <button
                          type="button"
                          className={`batch-tab-btn ${reportTab === "batches" ? "batch-tab-btn-active" : ""
                            }`}
                          onClick={() => {
                            setReportTab("batches");
                            setReportBatchFilter("all");
                          }}
                        >
                          <Layers size={14} />
                          <span>Enrolled Batches</span>
                          <span className="batch-tab-count-badge">
                            {validBatches.length}
                          </span>
                        </button>

                        <button
                          type="button"
                          className={`batch-tab-btn ${reportTab === "fees" ? "batch-tab-btn-active" : ""
                            }`}
                          onClick={() => setReportTab("fees")}
                        >
                          <Wallet size={14} />
                          <span>Fee &amp; Installment Ledger</span>
                        </button>

                        <button
                          type="button"
                          className={`batch-tab-btn ${reportTab === "payments" ? "batch-tab-btn-active" : ""
                            }`}
                          onClick={() => setReportTab("payments")}
                        >
                          <Receipt size={14} />
                          <span>Payment Receipts</span>
                          <span className="batch-tab-count-badge">
                            {reportData?.payments?.length ?? 0}
                          </span>
                        </button>

                        <button
                          type="button"
                          className={`batch-tab-btn ${reportTab === "profile" ? "batch-tab-btn-active" : ""
                            }`}
                          onClick={() => setReportTab("profile")}
                        >
                          <User size={14} />
                          <span>Profile &amp; Bio</span>
                        </button>
                      </div>

                      {/* Search & Export Actions */}
                      <div className="batch-report-actions-right">
                        <div className="batch-search-box">
                          <Search size={14} className="batch-search-icon" />
                          <input
                            type="text"
                            className="batch-search-input"
                            placeholder="Search records..."
                            value={reportSearch}
                            onChange={(e) => setReportSearch(e.target.value)}
                          />
                        </div>
                        <button
                          type="button"
                          className="batch-btn-tool"
                          onClick={handleExportStudentCSV}
                          title="Export CSV Report"
                        >
                          <FileSpreadsheet size={13} color="#059669" />
                          <span>Export CSV</span>
                        </button>
                        <button
                          type="button"
                          className="batch-btn-tool"
                          onClick={handlePrintReport}
                          title="Print Student Report"
                        >
                          <Printer size={13} color="#2563eb" />
                          <span>Print</span>
                        </button>
                      </div>
                    </div>

                    {/* Sub-Filters Chips */}
                    {reportTab === "attendance" && (
                      <div className="batch-status-filters">
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportAttFilter === "all" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportAttFilter("all")}
                        >
                          All Sessions ({reportData?.classes?.length ?? 0})
                        </button>
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportAttFilter === "present" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportAttFilter("present")}
                        >
                          ● Present (
                          {reportData?.classes?.filter((c) => c.attendanceStatus === "Present").length ?? 0}
                          )
                        </button>
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportAttFilter === "absent" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportAttFilter("absent")}
                        >
                          ● Absent (
                          {reportData?.classes?.filter((c) => c.attendanceStatus === "Absent").length ?? 0}
                          )
                        </button>
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportAttFilter === "late" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportAttFilter("late")}
                        >
                          ● Late (
                          {reportData?.classes?.filter((c) => c.attendanceStatus === "Late").length ?? 0}
                          )
                        </button>
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportAttFilter === "pending" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportAttFilter("pending")}
                        >
                          ● Pending (
                          {reportData?.classes?.filter((c) => c.attendanceStatus === "Pending").length ?? 0}
                          )
                        </button>
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportAttFilter === "upcoming" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportAttFilter("upcoming")}
                        >
                          ● Upcoming (
                          {reportData?.classes?.filter((c) => c.attendanceStatus === "Upcoming" || !c.isConducted).length ?? 0}
                          )
                        </button>
                      </div>
                    )}

                    {reportTab === "batches" && (
                      <div className="batch-status-filters">
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportBatchFilter === "all" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportBatchFilter("all")}
                        >
                          All Batches ({validBatches.length})
                        </button>
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportBatchFilter === "active" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportBatchFilter("active")}
                        >
                          ● Active (
                          {validBatches.filter((b) => Number(b.status) === 1).length}
                          )
                        </button>
                        <button
                          type="button"
                          className={`batch-filter-chip ${reportBatchFilter === "completed" ? "batch-filter-chip-active" : ""
                            }`}
                          onClick={() => setReportBatchFilter("completed")}
                        >
                          ● Completed (
                          {validBatches.filter((b) => Number(b.status) !== 1).length}
                          )
                        </button>
                      </div>
                    )}

                    {/* TAB 1: CLASSES & ATTENDANCE */}
                    {reportTab === "attendance" && (
                      <div className="batch-report-tab-pane">
                        <div className="batch-table-wrap">
                          <table className="batch-inner-table batch-report-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                                <th style={{ minWidth: "260px" }}>Lecture &amp; Topic</th>
                                <th style={{ minWidth: "180px", width: "190px" }}>Faculty Mentor</th>
                                <th style={{ minWidth: "170px", width: "180px" }}>Date &amp; Time Slot</th>
                                <th style={{ width: "130px", textAlign: "center" }}>Attendance</th>
                                <th style={{ width: "120px", textAlign: "center" }}>Session Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {modalFilteredClasses.length === 0 ? (
                                <tr>
                                  <td colSpan={6} className="batch-empty-table-cell">
                                    No classes found matching the selected filter.
                                  </td>
                                </tr>
                              ) : (
                                modalFilteredClasses.map((c, i) => {
                                  const isPresent = c.attendanceStatus === "Present";
                                  const isAbsent = c.attendanceStatus === "Absent";
                                  const isLate = c.attendanceStatus === "Late";
                                  const isPending = c.attendanceStatus === "Pending";
                                  const isPreAdmission = c.attendanceStatus === "Pre-Admission";

                                  return (
                                    <tr key={c.ID || i}>
                                      <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                                        #{i + 1}
                                      </td>
                                      <td>
                                        <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13.5px" }}>
                                          {c.classname}
                                        </div>
                                        <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "3px" }}>
                                          {c.topic}
                                        </div>
                                      </td>
                                      <td>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" }}>
                                          <div
                                            style={{
                                              width: "28px",
                                              height: "28px",
                                              borderRadius: "7px",
                                              background: "#e0e7ff",
                                              color: "#4338ca",
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                              fontSize: "12px",
                                              fontWeight: 700,
                                              flexShrink: 0,
                                            }}
                                          >
                                            {c.faculty?.charAt(0) || "F"}
                                          </div>
                                          <span style={{ fontSize: "13px", fontWeight: 600, color: "#334155" }}>
                                            {c.faculty || "Faculty Mentor"}
                                          </span>
                                        </div>
                                      </td>
                                      <td>
                                        <div className="student-date-box">
                                          <Calendar size={13} style={{ color: "#2563eb", flexShrink: 0 }} />
                                          <span>{formatDateDisplay(c.class_date) || c.class_date}</span>
                                        </div>
                                        <div className="student-slot-badge">
                                          <Clock size={11} style={{ color: "#64748b", flexShrink: 0 }} />
                                          <span>{c.sessiontime || "Regular Slot"}</span>
                                        </div>
                                      </td>
                                      <td style={{ textAlign: "center" }}>
                                        {isPresent ? (
                                          <span
                                            className="cv-status-pill cv-status-pill-active"
                                            style={{
                                              padding: "4px 10px",
                                              fontSize: "11.5px",
                                              fontWeight: 700,
                                            }}
                                          >
                                            <span className="cv-status-dot-active" /> Present
                                          </span>
                                        ) : isAbsent ? (
                                          <span
                                            className="cv-status-pill cv-status-pill-inactive"
                                            style={{
                                              padding: "4px 10px",
                                              fontSize: "11.5px",
                                              fontWeight: 700,
                                            }}
                                          >
                                            <span className="cv-status-dot-inactive" /> Absent
                                          </span>
                                        ) : isLate ? (
                                          <span
                                            className="cv-status-pill"
                                            style={{
                                              background: "#fffbeb",
                                              color: "#d97706",
                                              borderColor: "#fde68a",
                                              padding: "4px 10px",
                                              fontSize: "11.5px",
                                              fontWeight: 700,
                                            }}
                                          >
                                            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#d97706", marginRight: "4px" }} /> Late
                                          </span>
                                        ) : isPending ? (
                                          <span
                                            className="cv-status-pill"
                                            style={{
                                              background: "#fff7ed",
                                              color: "#c2410c",
                                              borderColor: "#fed7aa",
                                              padding: "4px 10px",
                                              fontSize: "11.5px",
                                              fontWeight: 700,
                                            }}
                                            title="Attendance pending verification"
                                          >
                                            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ea580c", marginRight: "4px" }} /> Pending
                                          </span>
                                        ) : isPreAdmission ? (
                                          <span
                                            className="cv-status-pill"
                                            style={{
                                              background: "#f1f5f9",
                                              color: "#64748b",
                                              borderColor: "#cbd5e1",
                                              padding: "4px 10px",
                                              fontSize: "11.5px",
                                              fontWeight: 600,
                                            }}
                                            title="Conducted prior to student enrollment date"
                                          >
                                            Pre-Admission
                                          </span>
                                        ) : (
                                          <span
                                            className="cv-status-pill"
                                            style={{
                                              background: "#eff6ff",
                                              color: "#2563eb",
                                              borderColor: "#bfdbfe",
                                              padding: "4px 10px",
                                              fontSize: "11.5px",
                                              fontWeight: 600,
                                            }}
                                          >
                                            Upcoming
                                          </span>
                                        )}
                                      </td>
                                      <td style={{ textAlign: "center" }}>
                                        <span
                                          style={{
                                            fontSize: "11.5px",
                                            fontWeight: 600,
                                            padding: "3px 9px",
                                            borderRadius: "5px",
                                            background: isPreAdmission ? "#f8fafc" : (c.isConducted ? "#f8fafc" : "#eff6ff"),
                                            color: isPreAdmission ? "#64748b" : (c.isConducted ? "#475569" : "#2563eb"),
                                            border: "1px solid",
                                            borderColor: isPreAdmission ? "#e2e8f0" : (c.isConducted ? "#e2e8f0" : "#bfdbfe"),
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          {isPreAdmission ? "Pre-Admission" : (c.classstatus || (c.isConducted ? "Completed" : "Scheduled"))}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* TAB 2: ENROLLED BATCHES */}
                    {reportTab === "batches" && (
                      <div className="batch-report-tab-pane">
                        <div className="batch-table-wrap">
                          <table className="batch-inner-table batch-report-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                                <th style={{ minWidth: "220px" }}>Batch Name &amp; ID</th>
                                <th style={{ minWidth: "160px" }}>Course / Stream</th>
                                <th style={{ minWidth: "140px" }}>Campus / Center</th>
                                <th style={{ minWidth: "160px" }}>Faculty Mentor</th>
                                <th style={{ width: "140px" }}>Session / Timings</th>
                                <th style={{ width: "160px", textAlign: "right" }}>Fee &amp; Dues</th>
                                <th style={{ width: "110px", textAlign: "center" }}>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {modalFilteredBatches.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="batch-empty-table-cell">
                                    No batches found matching your search.
                                  </td>
                                </tr>
                              ) : (
                                modalFilteredBatches.map((b, i) => (
                                  <tr key={b.ID || i}>
                                    <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                                      #{i + 1}
                                    </td>
                                    <td>
                                      <div style={{ fontWeight: 700, color: "#1e293b", fontSize: "13px" }}>
                                        {isRealBatchName(b.batchname) ? b.batchname : `Batch #${b.ID || i + 1}`}
                                      </div>
                                      {isRealBatchId(b.ID) && (
                                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                                          Batch ID #{b.ID}
                                        </div>
                                      )}
                                    </td>
                                    <td>
                                      <span
                                        style={{
                                          background: "#eff6ff",
                                          color: "#1d4ed8",
                                          padding: "3px 8px",
                                          borderRadius: "6px",
                                          fontSize: "12px",
                                          fontWeight: 600,
                                        }}
                                      >
                                        {isRealCourseName(b.coursename) ? b.coursename : (isRealCourseName(reportStudent?.course) ? reportStudent.course : "Design Program")}
                                      </span>
                                    </td>
                                    <td>
                                      <span style={{ fontSize: "12.5px", color: "#334155", fontWeight: 500 }}>
                                        {b.center_name || reportStudent?.branchname || "Main Campus"}
                                      </span>
                                    </td>
                                    <td>
                                      <span style={{ fontSize: "12.5px", color: "#334155", fontWeight: 600 }}>
                                        {b.faculty || "Faculty Mentor"}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ fontSize: "12px", fontWeight: 600, color: "#1e293b" }}>
                                        {b.year || "2026-27"}
                                      </div>
                                      <div style={{ fontSize: "11px", color: "#64748b" }}>
                                        {b.timings || "Regular Slot"}
                                      </div>
                                    </td>
                                    <td style={{ textAlign: "right" }}>
                                      <div style={{ fontWeight: 700, fontSize: "12.5px", color: "#1e293b" }}>
                                        {formatCurrency(b.net_fee ?? b.total_fee ?? 0)}
                                      </div>
                                      <div style={{ fontSize: "11px", color: Number(b.outstanding ?? 0) > 0 ? "#dc2626" : "#059669", fontWeight: 600 }}>
                                        {Number(b.outstanding ?? 0) > 0 ? `Due: ${formatCurrency(b.outstanding)}` : "Fully Paid"}
                                      </div>
                                    </td>
                                    <td style={{ textAlign: "center" }}>
                                      {Number(b.status) === 1 ? (
                                        <span className="cv-status-pill cv-status-pill-active">
                                          <span className="cv-status-dot-active" /> Active
                                        </span>
                                      ) : (
                                        <span className="cv-status-pill cv-status-pill-inactive">
                                          <span className="cv-status-dot-inactive" /> Completed
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* TAB 3: FEE & INSTALLMENT LEDGER */}
                    {reportTab === "fees" && (
                      <div className="batch-report-tab-pane">
                        {/* 5 Financial Highlight Boxes */}
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                            gap: "12px",
                            marginBottom: "18px",
                          }}
                        >
                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "14px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                            }}
                          >
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                              Total Course Fee
                            </span>
                            <div style={{ fontSize: "20px", fontWeight: 800, color: "#1e293b", marginTop: "4px" }}>
                              {formatCurrency(reportData?.stats?.totalFee ?? reportStudent?.total_fee)}
                            </div>
                            <span style={{ fontSize: "11px", color: "#94a3b8" }}>Standard tuition fee</span>
                          </div>

                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "14px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                            }}
                          >
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                              Scholarship / Discount
                            </span>
                            <div style={{ fontSize: "20px", fontWeight: 800, color: "#7c3aed", marginTop: "4px" }}>
                              {formatCurrency(reportData?.stats?.discount ?? reportStudent?.discount ?? 0)}
                            </div>
                            <span style={{ fontSize: "11px", color: "#94a3b8" }}>Approved concession</span>
                          </div>

                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "14px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                            }}
                          >
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                              Net Payable Amount
                            </span>
                            <div style={{ fontSize: "20px", fontWeight: 800, color: "#2563eb", marginTop: "4px" }}>
                              {formatCurrency(reportData?.stats?.netFee ?? reportStudent?.net_fee ?? reportStudent?.total_fee)}
                            </div>
                            <span style={{ fontSize: "11px", color: "#94a3b8" }}>Total net billing</span>
                          </div>

                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "14px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                            }}
                          >
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#047857", textTransform: "uppercase" }}>
                              Fees Received (Paid)
                            </span>
                            <div style={{ fontSize: "20px", fontWeight: 800, color: "#059669", marginTop: "4px" }}>
                              {formatCurrency(reportData?.stats?.paidAmount ?? reportStudent?.paid_amount ?? 0)}
                            </div>
                            <span style={{ fontSize: "11px", color: "#059669", fontWeight: 600 }}>
                              {reportData?.stats?.collectionRate ?? 0}% Cleared
                            </span>
                          </div>

                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "14px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                            }}
                          >
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#b91c1c", textTransform: "uppercase" }}>
                              Outstanding Fees
                            </span>
                            <div
                              style={{
                                fontSize: "20px",
                                fontWeight: 800,
                                color: (reportData?.stats?.outstanding ?? 0) > 0 ? "#dc2626" : "#059669",
                                marginTop: "4px",
                              }}
                            >
                              {formatCurrency(reportData?.stats?.outstanding ?? 0)}
                            </div>
                            <span style={{ fontSize: "11px", color: "#94a3b8" }}>
                              Status: {reportData?.stats?.computedPaymentStatus || "Pending"}
                            </span>
                          </div>
                        </div>

                        {/* Multi-Course Reassurance Banner */}
                        <div className="student-fee-banner">
                          <BookOpen size={16} style={{ flexShrink: 0 }} />
                          <span>
                            <b>Clear Financial Ledger:</b> Fees received and outstanding dues are fully aggregated across all enrolled courses ({breakdownList.length}) for {reportStudent?.name}. See course-by-course breakdown below to avoid any misunderstanding.
                          </span>
                        </div>

                        {/* Course-wise & Batch-wise Fee Ledger Breakdown Card */}
                        <div className="student-fee-breakdown-card">
                          <div className="student-fee-breakdown-header">
                            <div className="student-fee-breakdown-title">
                              <BookOpen size={16} color="#4f46e5" />
                              <span>Course-wise &amp; Batch-wise Fee Breakdown</span>
                              <span className="student-fee-breakdown-badge">
                                {breakdownList.length} {breakdownList.length === 1 ? "Course Record" : "Enrolled Courses"}
                              </span>
                            </div>
                            <div className="student-fee-breakdown-summary-pills">
                              <span className="student-fee-pill-received">
                                Fees Received: <b>{formatCurrency(breakdownList.reduce((acc, it) => acc + (parseFloat(it.paid_amount) || 0), 0))}</b>
                              </span>
                              <span className="student-fee-pill-due">
                                Outstanding Fees: <b>{formatCurrency(Math.max(0, breakdownList.reduce((acc, it) => acc + Math.max(0, (parseFloat(it.total_fee) || 0) - (parseFloat(it.discount) || 0)), 0) - breakdownList.reduce((acc, it) => acc + (parseFloat(it.paid_amount) || 0), 0)))}</b>
                              </span>
                            </div>
                          </div>

                          <div className="batch-table-wrap">
                            <table className="batch-inner-table batch-report-table student-fee-ledger-table">
                              <thead>
                                <tr>
                                  <th style={{ width: "45px", textAlign: "center" }}>#</th>
                                  <th style={{ minWidth: "170px" }}>Course / Stream</th>
                                  <th style={{ minWidth: "200px" }}>Assigned Batch</th>
                                  <th style={{ width: "115px", textAlign: "right" }}>Course Fee</th>
                                  <th style={{ width: "95px", textAlign: "right" }}>Discount</th>
                                  <th style={{ width: "115px", textAlign: "right" }}>Net Fee</th>
                                  <th style={{ width: "135px", textAlign: "right", color: "#047857" }}>Fees Received</th>
                                  <th style={{ width: "135px", textAlign: "right", color: "#b91c1c" }}>Outstanding Fees</th>
                                  <th style={{ width: "115px", textAlign: "center" }}>Payment Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {breakdownList.length === 0 ? (
                                  <tr>
                                    <td colSpan={9} className="batch-empty-table-cell">
                                      No enrolled courses or fee records found.
                                    </td>
                                  </tr>
                                ) : (
                                  breakdownList.map((item, idx) => {
                                    const fee = parseFloat(item.total_fee) || 0;
                                    const disc = parseFloat(item.discount) || 0;
                                    const net = Math.max(0, fee - disc);
                                    const paid = parseFloat(item.paid_amount) || 0;
                                    const due = Math.max(0, net - paid);
                                    const ps = item.paymentstatus || (due === 0 && paid > 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid");

                                    return (
                                      <tr key={item.id || idx}>
                                        <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                                          #{idx + 1}
                                        </td>
                                        <td>
                                          <div style={{ fontWeight: 700, color: "#1e293b", fontSize: "13px" }}>
                                            {item.course}
                                          </div>
                                          {item.admission_date && (
                                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                              Enrolled: {formatDateDisplay(item.admission_date)}
                                            </div>
                                          )}
                                        </td>
                                        <td>
                                          <span className="student-batch-pill" style={{ whiteSpace: "normal" }}>
                                            <Users size={10} style={{ flexShrink: 0 }} /> {item.batchname || "Main Batch"}
                                          </span>
                                        </td>
                                        <td style={{ textAlign: "right", fontWeight: 600 }}>{formatCurrency(fee)}</td>
                                        <td style={{ textAlign: "right", color: "#64748b" }}>{formatCurrency(disc)}</td>
                                        <td style={{ textAlign: "right", fontWeight: 700, color: "#2563eb" }}>{formatCurrency(net)}</td>
                                        <td style={{ textAlign: "right", fontWeight: 700, color: "#059669", background: "rgba(236, 253, 245, 0.6)" }}>
                                          {formatCurrency(paid)}
                                        </td>
                                        <td
                                          style={{
                                            textAlign: "right",
                                            fontWeight: 700,
                                            color: due > 0 ? "#dc2626" : "#059669",
                                            background: due > 0 ? "rgba(254, 242, 242, 0.6)" : "transparent",
                                          }}
                                        >
                                          {formatCurrency(due)}
                                        </td>
                                        <td style={{ textAlign: "center" }}>
                                          <span className={`student-status-badge student-status-${ps.toLowerCase()}`}>
                                            {ps === "Paid" ? "● Paid" : ps === "Partial" ? "● Partial" : "● Unpaid"}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })
                                )}
                              </tbody>
                              <tfoot>
                                {(() => {
                                  const totalFeeSum = breakdownList.reduce((acc, it) => acc + (parseFloat(it.total_fee) || 0), 0);
                                  const discountSum = breakdownList.reduce((acc, it) => acc + (parseFloat(it.discount) || 0), 0);
                                  const netFeeSum = Math.max(0, totalFeeSum - discountSum);
                                  const paidAmountSum = breakdownList.reduce((acc, it) => acc + (parseFloat(it.paid_amount) || 0), 0);
                                  const outstandingSum = Math.max(0, netFeeSum - paidAmountSum);

                                  return (
                                    <tr style={{ background: "#f8fafc", fontWeight: 800, borderTop: "2px solid #cbd5e1" }}>
                                      <td colSpan={3} style={{ textAlign: "right", color: "#1e293b", fontSize: "13px" }}>
                                        TOTAL FOR ALL ENROLLED COURSES:
                                      </td>
                                      <td style={{ textAlign: "right", fontSize: "13px" }}>
                                        {formatCurrency(totalFeeSum)}
                                      </td>
                                      <td style={{ textAlign: "right", color: "#64748b", fontSize: "13px" }}>
                                        {formatCurrency(discountSum)}
                                      </td>
                                      <td style={{ textAlign: "right", color: "#2563eb", fontSize: "13.5px" }}>
                                        {formatCurrency(netFeeSum)}
                                      </td>
                                      <td style={{ textAlign: "right", color: "#059669", fontSize: "13.5px", background: "rgba(236, 253, 245, 0.9)" }}>
                                        {formatCurrency(paidAmountSum)}
                                      </td>
                                      <td
                                        style={{
                                          textAlign: "right",
                                          color: outstandingSum > 0 ? "#dc2626" : "#059669",
                                          fontSize: "13.5px",
                                          background: outstandingSum > 0 ? "rgba(254, 242, 242, 0.9)" : "transparent",
                                        }}
                                      >
                                        {formatCurrency(outstandingSum)}
                                      </td>
                                      <td style={{ textAlign: "center" }}>
                                        <span
                                          className={`student-status-badge student-status-${(
                                            (paidAmountSum >= netFeeSum && netFeeSum > 0 ? "Paid" : paidAmountSum > 0 ? "Partial" : netFeeSum === 0 ? "Complimentary" : "Unpaid")
                                          ).toLowerCase()}`}
                                        >
                                          {paidAmountSum >= netFeeSum && netFeeSum > 0 ? "Paid" : paidAmountSum > 0 ? "Partial" : netFeeSum === 0 ? "Complimentary" : "Unpaid"}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })()}
                              </tfoot>
                            </table>
                          </div>
                        </div>

                        {/* Direct Record Payment Action Banner */}
                        <div
                          style={{
                            background: "#ffffff",
                            borderRadius: "10px",
                            padding: "16px 20px",
                            border: "1px solid #e2e8f0",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "12px",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: "14px", color: "#1e293b" }}>
                              Collect or Record Installment Payment
                            </div>
                            <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "2px" }}>
                              Instantly generate an official fee receipt and update the student ledger.
                            </div>
                          </div>
                          <button
                            type="button"
                            className="cv-btn-primary"
                            onClick={() => {
                              if (reportStudent) openFeeModal(reportStudent);
                            }}
                            style={{ height: "38px" }}
                          >
                            <CreditCard size={15} />
                            <span>Record Fee Payment</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* TAB 4: PAYMENT RECEIPTS */}
                    {reportTab === "payments" && (
                      <div className="batch-report-tab-pane">
                        <div className="batch-table-wrap">
                          <table className="batch-inner-table batch-report-table">
                            <thead>
                              <tr>
                                <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                                <th style={{ minWidth: "220px" }}>Transaction / Receipt ID</th>
                                <th style={{ minWidth: "150px" }}>Payment Date</th>
                                <th style={{ minWidth: "140px" }}>Payment Mode</th>
                                <th style={{ width: "150px" }}>Amount Paid</th>
                                <th style={{ width: "120px", textAlign: "center" }}>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {modalFilteredPayments.length === 0 ? (
                                <tr>
                                  <td colSpan={6} className="batch-empty-table-cell">
                                    No payment receipts recorded for this student yet.
                                  </td>
                                </tr>
                              ) : (
                                modalFilteredPayments.map((p, i) => (
                                  <tr key={p.id || i}>
                                    <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                                      #{i + 1}
                                    </td>
                                    <td>
                                      <div style={{ fontWeight: 700, color: "#1e293b", fontSize: "13px" }}>
                                        {p.transaction_id || `REC-${p.id}`}
                                      </div>
                                      <div style={{ fontSize: "11px", color: "#64748b" }}>
                                        Ref: {p.student_code || reportStudent?.student_id || `ID #${reportStudent?.ID}`}
                                      </div>
                                      {p.remarks && (
                                        <div style={{ fontSize: "11px", color: "#2563eb", marginTop: "2px", fontWeight: 500 }}>
                                          Note: {p.remarks}
                                        </div>
                                      )}
                                    </td>
                                    <td>
                                      <span style={{ fontSize: "12.5px", color: "#334155", fontWeight: 600 }}>
                                        {formatDateDisplay(p.payment_date)}
                                      </span>
                                    </td>
                                    <td>
                                      <span
                                        style={{
                                          background: "#f1f5f9",
                                          color: "#334155",
                                          padding: "3px 8px",
                                          borderRadius: "6px",
                                          fontSize: "12px",
                                          fontWeight: 600,
                                        }}
                                      >
                                        {p.payment_mode || "Cash / Online"}
                                      </span>
                                    </td>
                                    <td>
                                      <span style={{ fontSize: "14px", fontWeight: 800, color: "#059669" }}>
                                        {formatCurrency(p.payment_amount)}
                                      </span>
                                    </td>
                                    <td style={{ textAlign: "center" }}>
                                      <span
                                        className="cv-status-pill cv-status-pill-active"
                                        style={{ padding: "3px 8px", fontSize: "11.5px" }}
                                      >
                                        <Check size={11} /> {p.status || "Verified"}
                                      </span>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* TAB 5: PROFILE & BIO */}
                    {reportTab === "profile" && (
                      <div className="batch-report-tab-pane">
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                            gap: "14px",
                          }}
                        >
                          {/* Card 1: Personal & Family */}
                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "18px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                            }}
                          >
                            <h4
                              style={{
                                margin: "0 0 14px 0",
                                fontSize: "14px",
                                fontWeight: 700,
                                color: "#1e293b",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <User size={15} color="#2563eb" />
                              Personal &amp; Family Info
                            </h4>
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12.5px" }}>
                              <div>
                                <span style={{ color: "#64748b" }}>Full Name:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.name || "—"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Father's Name:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.father_name || "—"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Mother's Name:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.mother_name || "—"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Mobile Contact:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.contact || "—"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Alternate Contact:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.acontact || "—"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Email Address:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.email || "—"}</b>
                              </div>
                            </div>
                          </div>

                          {/* Card 2: Academic & Center Enrollment */}
                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "18px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                            }}
                          >
                            <h4
                              style={{
                                margin: "0 0 14px 0",
                                fontSize: "14px",
                                fontWeight: 700,
                                color: "#1e293b",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <GraduationCap size={15} color="#7c3aed" />
                              Enrollment &amp; Center Details
                            </h4>
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12.5px" }}>
                              <div>
                                <span style={{ color: "#64748b" }}>Student Login ID:</span>{" "}
                                <b style={{ color: "#2563eb" }}>
                                  {getCanonicalStudentId(reportStudent) || reportStudent?.student_id || `ID #${reportStudent?.ID}`}
                                </b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Assigned Campus:</span>{" "}
                                <b style={{ color: "#0f172a" }}>
                                  {reportStudent?.branchname || branches.find((b) => String(b.ID) === String(reportStudent?.branchid))?.branchname || "Main Center"}
                                </b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Registered Date:</span>{" "}
                                <b style={{ color: "#0f172a" }}>
                                  {formatDateDisplay(reportStudent?.register_date || reportStudent?.date || reportStudent?.createdon)}
                                </b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Admission Date:</span>{" "}
                                <b style={{ color: "#0f172a" }}>
                                  {formatDateDisplay(reportStudent?.admission_date)}
                                </b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Counselor In-Charge:</span>{" "}
                                <b style={{ color: "#0f172a" }}>ID #{reportStudent?.counselor_id || "1"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Category / Source:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.category || "Direct Walk-In"}</b>
                              </div>
                            </div>
                          </div>

                          {/* Card 3: Address & Location */}
                          <div
                            style={{
                              background: "#ffffff",
                              borderRadius: "10px",
                              padding: "18px",
                              border: "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                            }}
                          >
                            <h4
                              style={{
                                margin: "0 0 14px 0",
                                fontSize: "14px",
                                fontWeight: 700,
                                color: "#1e293b",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <Building2 size={15} color="#059669" />
                              Address &amp; Location Details
                            </h4>
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12.5px" }}>
                              <div>
                                <span style={{ color: "#64748b" }}>City:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.city || "—"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>State:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.state || "—"}</b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Address 1 / 2:</span>{" "}
                                <b style={{ color: "#0f172a" }}>
                                  {[reportStudent?.address1, reportStudent?.address2].filter(Boolean).join(", ") || "Address not provided"}
                                </b>
                              </div>
                              <div>
                                <span style={{ color: "#64748b" }}>Remarks / Notes:</span>{" "}
                                <b style={{ color: "#0f172a" }}>{reportStudent?.remarks || "No special remarks"}</b>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StudentsPage;
