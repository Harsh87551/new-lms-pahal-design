import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  GraduationCap,
  Users,
  PlusCircle,
  Calendar,
  Building2,
  BookOpen,
  Layers,
  Search,
  RotateCw,
  CheckCircle2,
  XCircle,
  Clock,
  Printer,
  CreditCard,
  Banknote,
  Pencil,
  Trash2,
  X,
  Filter,
  ArrowUpDown,
  Phone,
  Mail,
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Hash,
  AlertCircle,
  User,
  Tag,
  Receipt,
  FileText,
  IndianRupee,
  Save,
  Activity,
  Wallet,
  Play,
  CalendarCheck,
  FileSpreadsheet,
  Check,
  Upload,
  Download,
  UserPlus,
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
import AddStudentModal from "../components/modals/AddStudentModal";
import {
  showConfirm,
  showSuccess,
  showError,
  showWarning,
  showHideConfirm,
} from "../utils/sweetalert";
import { formatDateDisplay, formatDateTime } from "../utils/dateUtils";
import "./CoursesView.css";
import "./StudentsPage.css";
import "./AdmissionsPage.css";

// Diverse, harmonious palette for student avatars (matching StudentsPage & CoursesView)
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" }, // Royal Blue
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" }, // Emerald Green
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" }, // Purple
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
  if (!name) return "AD";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const formatCurrency = (val) => {
  const num = parseFloat(val) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
};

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

const formatAcademicYear = (sessionid, dateStr) => {
  if (sessionid && /^\d{4}-\d{2,4}$/.test(String(sessionid).trim())) {
    return sessionid.trim();
  }
  if (
    sessionid &&
    String(sessionid).length <= 9 &&
    !/^[0-9a-f]{10,}$/i.test(String(sessionid))
  ) {
    return String(sessionid);
  }
  try {
    const d = dateStr ? new Date(dateStr) : new Date();
    const y = !isNaN(d.getFullYear()) ? d.getFullYear() : 2025;
    const nextY = String(y + 1).slice(-2);
    return `${y}-${nextY}`;
  } catch (_) {
    return "2025-26";
  }
};

const isNewAdmission = (adm) => {
  if (!adm) return false;
  const rawDate = adm.admission_date || adm.date || adm.createdon;
  if (!rawDate) return false;
  try {
    const d = new Date(rawDate);
    const now = new Date();
    const diffDays = (now - d) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 45;
  } catch (_) {
    return false;
  }
};

// Global Academic Validation Helpers
export const isRealBatchName = (name) => {
  if (!name) return false;
  const s = String(name).trim().toLowerCase();
  return s !== "" && s !== "0" && s !== "none" && s !== "null" && s !== "undefined" && s !== "general";
};

export const isRealCourseName = (name) => {
  if (!name) return false;
  const s = String(name).trim().toLowerCase();
  return s !== "" && s !== "0" && s !== "none" && s !== "null" && s !== "undefined" && s !== "general design";
};

const AdmissionsPage = () => {
  const navigate = useNavigate();

  // Admissions list & statistics
  const [admissions, setAdmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    total_fees: 0,
    total_collected: 0,
  });

  // Operational Lists for Filters and Modals
  const [branches, setBranches] = useState([]);
  const [coursesList, setCoursesList] = useState([]);
  const [batchesList, setBatchesList] = useState([]);

  // Filters
  const [searchKeyword, setSearchKeyword] = useState("");
  const debouncedSearch = useDebounce(searchKeyword, 350);
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("");
  const [startDate, setStartDate] = useState("11-11-2026");
  const [endDate, setEndDate] = useState(getTodayFormatted);
  const [sortBy, setSortBy] = useState("id-desc");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Row Selection for Bulk Actions
  const [selectedIds, setSelectedIds] = useState([]);

  // All Students list for Student Course Admission modal
  const [allStudentsList, setAllStudentsList] = useState([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [newCourseName, setNewCourseName] = useState("");
  const [newBatchName, setNewBatchName] = useState("");
  const [newCourseFee, setNewCourseFee] = useState("0");
  const [newAdditionalCharges, setNewAdditionalCharges] = useState("0");
  const [newDiscount, setNewDiscount] = useState("0");
  const [newDiscountReason, setNewDiscountReason] = useState("");
  const [newPaidAmount, setNewPaidAmount] = useState("0");
  const [newPaymentMode, setNewPaymentMode] = useState("Cash");
  const [newRemarks, setNewRemarks] = useState("");
  const [isSubmittingNewAdmission, setIsSubmittingNewAdmission] = useState(false);

  // Modals & Drawers
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);

  // Edit Admission Drawer / Modal
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    student_id: "",
    contact: "",
    email: "",
    branchid: "",
    course: "",
    batchname: "",
    sessionid: "",
    admission_date: "",
    total_fee: "",
    discount: "",
    status: 1,
  });

  // Comprehensive Fee Ledger Drawer / Modal (Matching StudentsPage)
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

  // Student 360° Academic & Attendance Report Modal (Matching StudentsPage)
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportStudent, setReportStudent] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportTab, setReportTab] = useState("attendance"); // "attendance" | "batches" | "fees" | "payments" | "profile"
  const [reportSearch, setReportSearch] = useState("");
  const [reportAttFilter, setReportAttFilter] = useState("all");
  const [reportBatchFilter, setReportBatchFilter] = useState("all");

  // Modal: Print Slip
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [printStudent, setPrintStudent] = useState(null);

  // Payment Mode Options
  const paymentModeOptions = useMemo(
    () => [
      { value: "Cash", label: "Cash" },
      { value: "UPI / QR", label: "UPI / QR" },
      { value: "Net Banking", label: "Net Banking" },
      { value: "Credit / Debit Card", label: "Credit / Debit Card" },
      { value: "Cheque", label: "Cheque" },
    ],
    []
  );

  // Load Operational Settings
  useEffect(() => {
    const fetchSettings = async () => {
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
                fees: b.fees !== undefined && b.fees !== null ? b.fees : 0,
                fee: b.fees !== undefined && b.fees !== null ? b.fees : 0,
              };
            })
          );
        }
      } catch (err) {
        console.error("Failed to load operational settings:", err);
      }
    };
    fetchSettings();
    loadAllStudents();
  }, []);

  const loadAllStudents = async () => {
    setIsLoadingStudents(true);
    try {
      const res = await crmAPI.getStudents({ limit: 500 });
      if (res?.data?.success && Array.isArray(res.data.students)) {
        setAllStudentsList(res.data.students);
      }
    } catch (err) {
      console.error("Failed to load all students for admission modal:", err);
    } finally {
      setIsLoadingStudents(false);
    }
  };

  // Group students so each distinct student has their full profile and enrolled courses
  const groupedStudents = useMemo(() => {
    const map = new Map();
    (allStudentsList || []).forEach((s) => {
      const key = s.student_id ? String(s.student_id).trim() : `id-${s.ID}`;
      if (!map.has(key)) {
        map.set(key, {
          ...s,
          enrolledCourses: [],
        });
      }
      const entry = map.get(key);
      if (
        s.course &&
        s.course.trim() &&
        s.course.trim() !== "0" &&
        s.course.trim().toLowerCase() !== "general design"
      ) {
        const exists = entry.enrolledCourses.some(
          (ec) =>
            ec.course.trim().toLowerCase() === s.course.trim().toLowerCase() &&
            (ec.batchname || "").trim().toLowerCase() === (s.batchname || "").trim().toLowerCase()
        );
        if (!exists) {
          entry.enrolledCourses.push({
            course: s.course,
            batchname: s.batchname && s.batchname !== "General" ? s.batchname : "0",
            net_fee: s.net_fee || s.total_fee || "0",
            total_fee: s.total_fee || "0",
            paid_amount: s.paid_amount || "0",
            status: s.status,
          });
        }
      }
    });
    return Array.from(map.values());
  }, [allStudentsList]);

  const studentSelectOptions = useMemo(() => {
    return groupedStudents.map((st) => ({
      value: st.student_id || String(st.ID),
      label: `${st.student_id || "#" + st.ID} – ${st.name}${st.contact ? ` (${st.contact})` : ""}`,
      student: st,
    }));
  }, [groupedStudents]);

  // Strict helper to match batches belonging to a specific course
  const getBatchesForSelectedCourse = useCallback(
    (courseName) => {
      if (!courseName || !String(courseName).trim()) return [];
      const q = String(courseName).trim().toLowerCase();
      const courseObj = (coursesList || []).find(
        (c) => (c.name || "").trim().toLowerCase() === q
      );
      const courseIdStr = courseObj?.id ? String(courseObj.id) : null;

      return (batchesList || []).filter((b) => {
        if (
          courseIdStr &&
          b.course !== undefined &&
          b.course !== null &&
          String(b.course) !== "0" &&
          String(b.course) === courseIdStr
        ) {
          return true;
        }
        const bCourse = (b.coursename || "").trim().toLowerCase();
        if (bCourse && bCourse === q) return true;
        const bPkg = (b.package || "").trim().toLowerCase();
        if (bPkg && bPkg === q) return true;
        return false;
      });
    },
    [coursesList, batchesList]
  );

  const availableBatches = useMemo(() => {
    if (!newCourseName) return [];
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

  const handleStudentSelect = (opt) => {
    if (!opt || !opt.student) {
      setSelectedStudent(null);
      setNewCourseName("");
      setNewBatchName("");
      setNewCourseFee("0");
      setNewAdditionalCharges("0");
      setNewDiscount("0");
      setNewDiscountReason("");
      setNewPaidAmount("0");
      return;
    }
    const st = opt.student;
    setSelectedStudent(st);
    setNewCourseName("");
    setNewBatchName("");
    setNewCourseFee("0");
    setNewAdditionalCharges("0");
    setNewDiscount("0");
    setNewDiscountReason("");
    setNewPaidAmount("0");
  };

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

  const handleCompleteNewCourseAdmission = async (e) => {
    e.preventDefault();
    if (!selectedStudent) {
      showWarning("Please select a Student ID first");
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

      const payload = {
        student_id: selectedStudent.student_id || String(selectedStudent.ID),
        student_pk_id: selectedStudent.ID,
        name: selectedStudent.name,
        contact: selectedStudent.contact || "",
        email: selectedStudent.email || "",
        branchid: selectedStudent.branchid || undefined,
        course: newCourseName,
        batchname: newBatchName || undefined,
        batchid: chosenBatch?.id || chosenBatch?.ID || undefined,
        total_fee: newCourseFee || "0",
        additional_charges: newAdditionalCharges || "0",
        discount: newDiscount || "0",
        discount_reason: newDiscountReason.trim(),
        paid_amount: newPaidAmount || "0",
        net_fee: String(netCalc),
        sessionid: selectedStudent.sessionid || "2025-26",
        admission_date: new Date().toISOString().split("T")[0],
        admission_type: "Regular",
        payment_mode: newPaymentMode || "Cash",
        remarks: newRemarks ? newRemarks.trim() : "",
        status: 1,
      };

      const res = await crmAPI.createAdmission(payload);
      if (res?.data?.success) {
        showSuccess(
          `Student ${selectedStudent.name} (#${selectedStudent.student_id || selectedStudent.ID
          }) enrolled in ${newCourseName} successfully!`
        );
        setIsAddOpen(false);
        setNewCourseName("");
        setNewBatchName("");
        setNewCourseFee("0");
        setNewAdditionalCharges("0");
        setNewDiscount("0");
        setNewDiscountReason("");
        setNewPaidAmount("0");
        setNewPaymentMode("Cash");
        setNewRemarks("");
        fetchAdmissions();
        loadAllStudents();
      }
    } catch (err) {
      showError(err.response?.data?.message || "Failed to complete course admission");
    } finally {
      setIsSubmittingNewAdmission(false);
    }
  };

  // Fetch Admissions
  const fetchAdmissions = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        limit: pageSize,
        search: debouncedSearch,
        status: selectedStatus,
        branch: selectedBranch,
        course: selectedCourse,
        batch: selectedBatch,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortBy: sortBy,
      };

      const res = await crmAPI.getAdmissions(params);
      if (res?.data?.success) {
        setAdmissions(res.data.admissions || []);
        setTotalCount(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      } else {
        setAdmissions([]);
      }
    } catch (err) {
      console.error("fetchAdmissions error:", err);
      setAdmissions([]);
    } finally {
      setLoading(false);
    }
  }, [
    currentPage,
    pageSize,
    debouncedSearch,
    selectedStatus,
    selectedBranch,
    selectedCourse,
    selectedBatch,
    startDate,
    endDate,
    sortBy,
  ]);

  useEffect(() => {
    fetchAdmissions();
  }, [fetchAdmissions]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    debouncedSearch,
    selectedStatus,
    selectedBranch,
    selectedCourse,
    selectedBatch,
    startDate,
    endDate,
    sortBy,
    pageSize,
  ]);

  // Robust KPI Stats
  const totalAdmissionsCount = useMemo(() => {
    return Number(stats.total) || totalCount || admissions.length;
  }, [stats.total, totalCount, admissions.length]);

  const activeCount = useMemo(() => {
    if (stats.active !== undefined && Number(stats.active) > 0) {
      return Number(stats.active);
    }
    return admissions.filter(
      (a) => Number(a.status) === 1 || a.status === "1" || a.status === null || a.status === undefined
    ).length;
  }, [stats.active, admissions]);

  const inactiveCount = useMemo(() => {
    if (stats.inactive !== undefined && Number(stats.inactive) > 0) {
      return Number(stats.inactive);
    }
    return admissions.filter((a) => Number(a.status) === 0 || a.status === "0").length;
  }, [stats.inactive, admissions]);

  const totalFeesAmount = useMemo(() => {
    if (stats.total_fees !== undefined && Number(stats.total_fees) > 0) {
      return Number(stats.total_fees);
    }
    return admissions.reduce((sum, a) => sum + (parseFloat(a.total_fee) || 0), 0);
  }, [stats.total_fees, admissions]);

  // Select All Handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(admissions.map((a) => a.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Bulk Actions
  const handleBulkStatus = async (statusVal) => {
    if (selectedIds.length === 0) return;
    const actionText = statusVal === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Set ${actionText}`,
      `Change status of ${selectedIds.length} admission(s) to ${actionText}?`
    );
    if (!confirmed) return;

    try {
      await crmAPI.bulkAdmissions(
        selectedIds,
        statusVal === 1 ? "active" : "inactive"
      );
      showSuccess(`Status updated to ${actionText} successfully`);
      setSelectedIds([]);
      fetchAdmissions();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to update bulk status");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showHideConfirm({
      entityType: "admission",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.bulkHideAdmissions(selectedIds);
      showSuccess(`${selectedIds.length} admission(s) hidden successfully.`);
      setSelectedIds([]);
      fetchAdmissions();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to hide admissions");
    }
  };

  // Single Action: Toggle Status
  const handleToggleStatus = async (adm) => {
    const nextStatus = Number(adm.status) === 1 ? 0 : 1;
    try {
      await crmAPI.updateAdmission(adm.ID, { status: nextStatus });
      setAdmissions((prev) =>
        prev.map((item) => (item.ID === adm.ID ? { ...item, status: nextStatus } : item))
      );
      setStats((prev) => ({
        ...prev,
        active: nextStatus === 1 ? prev.active + 1 : Math.max(0, prev.active - 1),
        inactive: nextStatus === 0 ? prev.inactive + 1 : Math.max(0, prev.inactive - 1),
      }));
    } catch (err) {
      showError("Failed to update status");
    }
  };

  // Single Action: Delete (Safe Hide)
  const handleDeleteAdmission = async (adm) => {
    const admissionId = adm.ID || adm.id;
    const confirmed = await showHideConfirm({
      entityType: "admission",
      entityName: adm.admission_no || adm.course || `Admission #${admissionId}`,
      count: 1,
      isBulk: false,
    });
    if (!confirmed) return;

    try {
      await crmAPI.hideAdmission(admissionId);
      showSuccess("Admission hidden successfully. You can restore it anytime from Hidden Items.");
      fetchAdmissions();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to hide admission");
    }
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSearchKeyword("");
    setSelectedStatus("");
    setSelectedBranch("");
    setSelectedCourse("");
    setSelectedBatch("");
    setStartDate("11-11-2026");
    setEndDate(getTodayFormatted());
    setSortBy("id-desc");
  };

  // Open Edit Modal
  const handleOpenEdit = (adm) => {
    setEditingItem(adm);
    setEditForm({
      name: adm.name || "",
      student_id: adm.student_id || "",
      contact: adm.contact || "",
      email: adm.email || "",
      branchid: adm.branchid ? String(adm.branchid) : "",
      course: adm.course || "",
      batchname: adm.batchname || "",
      sessionid: adm.sessionid || "2025-26",
      admission_date: adm.admission_date
        ? new Date(adm.admission_date).toISOString().split("T")[0]
        : adm.date
          ? new Date(adm.date).toISOString().split("T")[0]
          : "",
      total_fee: adm.total_fee ? String(adm.total_fee) : "0",
      discount: adm.discount ? String(adm.discount) : "0",
      status: adm.status !== undefined && adm.status !== null ? Number(adm.status) : 1,
    });
    setIsEditOpen(true);
  };

  const handleSubmitEdit = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      showWarning("Student Name is required");
      return;
    }

    setIsSubmittingEdit(true);
    try {
      await crmAPI.updateAdmission(editingItem.ID, {
        name: editForm.name.trim(),
        student_id: editForm.student_id.trim() || undefined,
        contact: editForm.contact.trim() || undefined,
        email: editForm.email.trim() || undefined,
        branchid: editForm.branchid || undefined,
        course: editForm.course || undefined,
        batchname: editForm.batchname || undefined,
        sessionid: editForm.sessionid || undefined,
        admission_date: editForm.admission_date || undefined,
        total_fee: editForm.total_fee || "0",
        discount: editForm.discount || "0",
        status: editForm.status,
      });

      showSuccess("Admission details updated successfully");
      setIsEditOpen(false);
      fetchAdmissions();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to update admission");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  // Open Print Modal
  const handleOpenPrint = (adm) => {
    setPrintStudent(adm);
    setIsPrintOpen(true);
  };

  // =========================================================================
  // FEE LEDGER DRAWER LOGIC (Matching StudentsPage Batch-Wise Auto-Calc)
  // =========================================================================
  const feeStudentCourses = useMemo(() => {
    if (!feeStudent) return [];
    if (feeStudentReportBreakdown && feeStudentReportBreakdown.length > 0) {
      return feeStudentReportBreakdown.map((cb) => ({
        ...cb,
        ID: cb.id,
        id: cb.id,
      }));
    }
    const sid = feeStudent.student_id ? String(feeStudent.student_id).trim() : "";
    const sCode = feeStudent.student_code ? String(feeStudent.student_code).trim() : "";
    const contactKey = (feeStudent.contact || feeStudent.phone) ? String(feeStudent.contact || feeStudent.phone).trim() : "";
    const nameKey = (feeStudent.student_name || feeStudent.name) ? String(feeStudent.student_name || feeStudent.name).trim().toLowerCase() : "";

    const matchingAdmissions = admissions.filter(
      (a) =>
        (sid && a.student_id && String(a.student_id).trim() === sid) ||
        (sCode && a.student_code && String(a.student_code).trim() === sCode) ||
        (contactKey && (a.contact || a.phone) && String(a.contact || a.phone).trim() === contactKey) ||
        (nameKey && (a.student_name || a.name) && String(a.student_name || a.name).trim().toLowerCase() === nameKey)
    );

    if (matchingAdmissions.length > 0) return matchingAdmissions;
    return [feeStudent];
  }, [feeStudent, feeStudentReportBreakdown, admissions]);

  const availableFeeCourses = useMemo(() => {
    if (feeStudentCourses && feeStudentCourses.length > 0) return feeStudentCourses;
    return feeStudent ? [feeStudent] : [];
  }, [feeStudentCourses, feeStudent]);

  const selectedFeeCourseRecord = useMemo(() => {
    if (!feeStudent) return null;
    const found = availableFeeCourses.find((c) => String(c.id || c.ID) === String(selectedFeeCourseId));
    return found || availableFeeCourses[0] || feeStudent;
  }, [feeStudent, availableFeeCourses, selectedFeeCourseId]);

  const selectedCourseTotalFee = useMemo(() => {
    if (!selectedFeeCourseRecord) return 0;
    return Number(selectedFeeCourseRecord.net_fee || selectedFeeCourseRecord.total_fee || 0);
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

  const isCourseFullyPaid = useMemo(() => {
    return selectedCourseRemainingFee <= 0;
  }, [selectedCourseRemainingFee]);

  const selectedBatchPaymentHistory = useMemo(() => {
    if (!studentPaymentHistory || studentPaymentHistory.length === 0) return [];
    if (!selectedFeeCourseRecord) return [];

    const admId = String(selectedFeeCourseRecord.id || selectedFeeCourseRecord.ID || "");
    const courseFilter = (selectedFeeCourseRecord.course || "").trim().toLowerCase();

    return studentPaymentHistory.filter((p) => {
      if (p.admission_id && admId && String(p.admission_id) === admId) return true;
      if (!p.admission_id && courseFilter) {
        const pCourse = (p.course || p.coursename || "").trim().toLowerCase();
        if (pCourse && pCourse === courseFilter) return true;
      }
      return false;
    });
  }, [studentPaymentHistory, selectedFeeCourseRecord]);

  const openFeeModal = async (adm) => {
    setFeeStudent(adm);
    const initialId = String(adm.id || adm.ID || "");
    setSelectedFeeCourseId(initialId);
    setPaymentAmount("");
    setPaymentModeInput("Cash");
    setPaymentRemarksInput("");
    setFeeModalOpen(true);
    setFeeLoadingHistory(true);
    setFeeStudentReportBreakdown([]);
    try {
      const res = await crmAPI.getStudentReport(adm.student_id || adm.student_code || adm.id || adm.ID);
      if (res?.data?.courseBreakdown && res.data.courseBreakdown.length > 0) {
        setFeeStudentReportBreakdown(res.data.courseBreakdown);
        const hasAdm = res.data.courseBreakdown.some((cb) => String(cb.id) === initialId);
        if (!hasAdm && res.data.courseBreakdown[0]?.id) {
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

    const targetAdmissionId = selectedFeeCourseRecord.id || selectedFeeCourseRecord.ID;
    const targetStudentId = selectedFeeCourseRecord.student_id || feeStudent.student_id;
    const targetStudentCode = selectedFeeCourseRecord.student_code || feeStudent.student_code;
    const studentName = selectedFeeCourseRecord.student_name || selectedFeeCourseRecord.name || feeStudent.student_name || feeStudent.name;

    setIsSubmittingFeePayment(true);
    try {
      const finalRemarks = paymentRemarksInput.trim()
        ? paymentRemarksInput.trim()
        : `Fee payment for ${selectedFeeCourseRecord.course || "Course"}${
            isRealBatchName(selectedFeeCourseRecord.batch_name || selectedFeeCourseRecord.batchname)
              ? ` (${selectedFeeCourseRecord.batch_name || selectedFeeCourseRecord.batchname})`
              : ""
          }`;

      const payload = {
        student_id: targetStudentCode || targetStudentId,
        student_pk_id: targetStudentId,
        admission_id: targetAdmissionId,
        amount: payAmount,
        payment_mode: paymentModeInput,
        remarks: finalRemarks,
        transaction_date: new Date().toISOString().split("T")[0],
        course: selectedFeeCourseRecord.course || "",
        batchname: selectedFeeCourseRecord.batch_name || selectedFeeCourseRecord.batchname || "",
        name: studentName,
      };

      await crmAPI.recordFeeReceipt(payload);

      showSuccess(
        `Payment of ₹${payAmount.toLocaleString()} recorded successfully for ${
          selectedFeeCourseRecord.course || "admission"
        }.`
      );
      setPaymentAmount("");
      setPaymentRemarksInput("");
      await fetchAdmissions();

      try {
        const repRes = await crmAPI.getStudentReport(targetStudentId || targetAdmissionId || feeStudent.ID);
        if (repRes?.data?.courseBreakdown) {
          setFeeStudentReportBreakdown(repRes.data.courseBreakdown);
        }
        if (repRes?.data?.payments) {
          setStudentPaymentHistory(repRes.data.payments);
        }
      } catch (_) {}
    } catch (err) {
      console.error("Payment submission failed:", err);
      showError(err.response?.data?.message || err.message || "Failed to record fee payment.");
    } finally {
      setIsSubmittingFeePayment(false);
    }
  };

  // =========================================================================
  // STUDENT 360° REPORT MODAL LOGIC (Matching StudentsPage)
  // =========================================================================
  const buildStudentReport = (student) => {
    if (!student) return null;
    const studentDbId = student.ID;
    const studentCode = student.student_id || `#${studentDbId}`;
    const studentName = student.name || "Student Details";

    const isRealBatch = (bName, bId) => {
      if (!bName && !bId) return false;
      const nameStr = String(bName || "").trim().toLowerCase();
      const idStr = String(bId || "").trim();
      return (
        nameStr !== "" &&
        nameStr !== "0" &&
        nameStr !== "none" &&
        nameStr !== "null" &&
        nameStr !== "undefined" &&
        nameStr !== "general" &&
        idStr !== "" &&
        idStr !== "0"
      );
    };

    const isRealCourse = (cName) => {
      if (!cName) return false;
      const nameStr = String(cName || "").trim().toLowerCase();
      return (
        nameStr !== "" &&
        nameStr !== "0" &&
        nameStr !== "none" &&
        nameStr !== "null" &&
        nameStr !== "undefined" &&
        nameStr !== "general design"
      );
    };

    const courseTitle = isRealCourse(student.course) ? student.course : "";
    const batchTitle = isRealBatch(student.batchname, student.batchid) ? student.batchname : "";
    const branchTitle =
      branches.find((b) => String(b.ID) === String(student.branchid))?.branchname || "Main Campus";

    let totalFee = parseFloat(student.total_fee) || 0;
    let discount = parseFloat(student.discount) || 0;
    let netFee = Math.max(0, totalFee - discount);
    let paidAmount = parseFloat(student.paid_amount) || 0;
    let outstanding = Math.max(0, netFee - paidAmount);

    let enrolledBatches = [];
    let courseBreakdown = [];

    if (batchTitle) {
      enrolledBatches = [
        {
          ID: student.batchid && String(student.batchid) !== "0" ? student.batchid : 101,
          batchname: batchTitle,
          coursename: courseTitle || "Design Program",
          faculty: "Faculty Mentor",
          center_name: branchTitle,
          batch_type: "Regular Weekday Batch",
          year: formatAcademicYear(student.sessionid, student.admission_date),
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
    }
    if (courseTitle) {
      courseBreakdown = [
        {
          id: studentDbId,
          course: courseTitle,
          batchname: batchTitle || "Main Batch",
          total_fee: totalFee,
          discount: discount,
          net_fee: netFee,
          paid_amount: paidAmount,
          outstanding: outstanding,
          status: 1,
          admission_date: student.admission_date || student.date || student.createdon || "",
          paymentstatus: paidAmount >= netFee && netFee > 0 ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid",
        },
      ];
    }

    const collectionRate = netFee > 0 ? Math.min(100, Math.round((paidAmount / netFee) * 100)) : 100;
    const computedPaymentStatus =
      paidAmount >= netFee && netFee > 0
        ? "Paid"
        : paidAmount > 0 && outstanding > 0
          ? "Partial"
          : "Unpaid";

    const recentPayments = [];
    if (paidAmount > 0) {
      recentPayments.push({
        id: `adm-${studentDbId}`,
        student_id: studentDbId,
        student_code: studentCode,
        student_name: studentName,
        payment_date: student.admission_date || student.date || "2026-11-14",
        payment_amount: paidAmount,
        payment_mode: student.payment_mode || "Cash",
        transaction_id: student.transaction_id || `TXN-${studentDbId}-01`,
        remarks: student.remarks || "Admission Payment",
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

  const handleOpenStudentReport = async (adm, initialTab = "attendance") => {
    setReportStudent(adm);
    setReportTab(initialTab);
    setReportSearch("");
    setReportAttFilter("all");
    setShowReportModal(true);

    const baselineData = buildStudentReport(adm);
    setReportData(baselineData);
    setReportLoading(true);

    try {
      const repRes = await crmAPI.getStudentReport(adm.student_id || adm.ID);
      if (repRes.data?.success) {
        setReportData((prev) => ({
          ...prev,
          ...repRes.data,
          student: {
            ...prev?.student,
            ...repRes.data.student,
          },
          batches:
            Array.isArray(repRes.data.batches) && repRes.data.batches.length > 0
              ? repRes.data.batches
              : prev?.batches || [],
          payments:
            Array.isArray(repRes.data.payments) && repRes.data.payments.length > 0
              ? repRes.data.payments
              : prev?.payments || [],
          classes: Array.isArray(repRes.data.classes) ? repRes.data.classes : prev?.classes || [],
          stats: {
            ...prev?.stats,
            ...repRes.data.stats,
          },
        }));
      }
    } catch (err) {
      console.warn("Could not load backend report, using synthesized record:", err);
    } finally {
      setReportLoading(false);
    }
  };

  // Filtered views inside Report Modal
  const validBatches = useMemo(() => {
    return (reportData?.batches || []).filter((b) => isRealBatchName(b.batchname));
  }, [reportData?.batches]);

  const modalFilteredClasses = useMemo(() => {
    if (!reportData?.classes) return [];
    return reportData.classes.filter((c) => {
      const search = reportSearch.toLowerCase().trim();
      const matchSearch =
        !search ||
        (c.subject || "").toLowerCase().includes(search) ||
        (c.faculty || "").toLowerCase().includes(search) ||
        (c.batchname || "").toLowerCase().includes(search);

      let matchFilter = true;
      if (reportAttFilter === "present") matchFilter = c.attendanceStatus === "Present";
      else if (reportAttFilter === "absent") matchFilter = c.attendanceStatus === "Absent";
      else if (reportAttFilter === "late") matchFilter = c.attendanceStatus === "Late";
      else if (reportAttFilter === "pending") matchFilter = c.attendanceStatus === "Pending";
      else if (reportAttFilter === "upcoming")
        matchFilter = c.attendanceStatus === "Upcoming" || !c.isConducted;

      return matchSearch && matchFilter;
    });
  }, [reportData?.classes, reportSearch, reportAttFilter]);

  const modalFilteredBatches = useMemo(() => {
    return validBatches.filter((b) => {
      const search = reportSearch.toLowerCase().trim();
      return (
        !search ||
        (b.batchname || "").toLowerCase().includes(search) ||
        (b.coursename || "").toLowerCase().includes(search) ||
        (b.faculty || "").toLowerCase().includes(search)
      );
    });
  }, [validBatches, reportSearch]);

  const modalFilteredPayments = useMemo(() => {
    if (!reportData?.payments) return [];
    return reportData.payments.filter((p) => {
      const search = reportSearch.toLowerCase().trim();
      return (
        !search ||
        (p.transaction_id || "").toLowerCase().includes(search) ||
        (p.remarks || "").toLowerCase().includes(search) ||
        (p.payment_mode || "").toLowerCase().includes(search)
      );
    });
  }, [reportData?.payments, reportSearch]);

  const handleExportStudentCSV = () => {
    if (!reportStudent) return;
    const sid = reportStudent.student_id || reportStudent.ID;
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        ["Student ID", "Name", "Course", "Batch", "Total Fee", "Paid", "Balance"],
        [
          sid,
          `"${reportStudent.name || ""}"`,
          `"${reportStudent.course || ""}"`,
          `"${reportStudent.batchname || ""}"`,
          reportStudent.total_fee || "0",
          reportStudent.paid_amount || "0",
          Math.max(0, (parseFloat(reportStudent.total_fee) || 0) - (parseFloat(reportStudent.paid_amount) || 0)),
        ],
      ]
        .map((e) => e.join(","))
        .join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Admission_${sid}_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintReport = () => {
    window.print();
  };

  // Export Table Data as CSV
  const handleExportAdmissions = () => {
    if (!admissions || admissions.length === 0) {
      showWarning("No admissions data to export.");
      return;
    }
    const dataToExport = admissions.map((a, i) => ({
      "SN": i + 1,
      "Student ID": a.student_id || a.ID,
      "Name": a.name || "",
      "Contact": a.contact || "",
      "Email": a.email || "",
      "Course": a.course || "",
      "Batch": a.batchname || "",
      "Academic Year": formatAcademicYear(a.sessionid, a.admission_date),
      "Admission Date": formatDateDMY(a.admission_date || a.date),
      "Total Fee (INR)": parseFloat(a.total_fee) || 0,
      "Paid Amount (INR)": parseFloat(a.paid_amount) || 0,
      "Balance Due (INR)": Math.max(0, (parseFloat(a.total_fee) || 0) - (parseFloat(a.paid_amount) || 0)),
      "Status": Number(a.status) === 1 ? "Active" : "Inactive",
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Admissions");
    XLSX.writeFile(wb, `Admissions_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Select Options
  const statusOptions = useMemo(
    () => [
      { value: "", label: "All Status" },
      { value: "1", label: "Active Admissions" },
      { value: "0", label: "Inactive Admissions" },
    ],
    []
  );

  const branchOptions = useMemo(
    () => [
      { value: "", label: "All Branches" },
      ...branches.map((b) => ({ value: String(b.ID), label: b.branchname })),
    ],
    [branches]
  );

  const courseOptions = useMemo(() => {
    const set = new Set();
    const opts = [{ value: "", label: "All Courses" }];

    (coursesList || []).forEach((c) => {
      const name = (c.name || c.coursename || "").trim();
      if (name && !set.has(name.toLowerCase())) {
        set.add(name.toLowerCase());
        opts.push({ value: name, label: name });
      }
    });

    (admissions || []).forEach((a) => {
      const name = (a.course || "").trim();
      if (name && !set.has(name.toLowerCase())) {
        set.add(name.toLowerCase());
        opts.push({ value: name, label: name });
      }
    });

    return opts;
  }, [coursesList, admissions]);

  const batchOptions = useMemo(() => {
    const set = new Set();
    const opts = [{ value: "", label: "All Batches" }];

    (batchesList || []).forEach((b) => {
      const name = (b.name || b.batchname || "").trim();
      if (isRealBatchName(name) && !set.has(name.toLowerCase())) {
        set.add(name.toLowerCase());
        opts.push({ value: name, label: name });
      }
    });

    (admissions || []).forEach((a) => {
      const name = (a.batchname || "").trim();
      if (isRealBatchName(name) && !set.has(name.toLowerCase())) {
        set.add(name.toLowerCase());
        opts.push({ value: name, label: name });
      }
    });

    return opts;
  }, [batchesList, admissions]);

  const sortOptions = [
    { value: "id-desc", label: "Latest First (ID)" },
    { value: "date-desc", label: "Admission Date (Newest)" },
    { value: "date-asc", label: "Admission Date (Oldest)" },
    { value: "name-asc", label: "Student Name (A-Z)" },
    { value: "fee-desc", label: "Total Fee (High to Low)" },
  ];

  // Top header actions mapped directly to AdminLayout (matches StudentsPage exactly)
  const admissionActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={handleExportAdmissions}
        title="Export Admissions to Excel (.xlsx)"
      >
        <Download size={14} style={{ color: "#059669" }} />
        <span>Export</span>
      </button>

      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => setIsAddStudentModalOpen(true)}
        title="Register New Student Profile"
      >
        <UserPlus size={14} style={{ color: "#059669" }} />
        <span>+ Add Student</span>
      </button>

      <button
        type="button"
        className="btn-dash-create"
        onClick={() => setIsAddOpen(true)}
        title="Register & Enrol New Admission"
      >
        <PlusCircle size={15} strokeWidth={2.5} />
        <span>+ New Admission</span>
      </button>

      {/* Refresh Button */}
      <button
        type="button"
        className={`cv-btn-icon-refresh ${loading ? "cv-spinning" : ""}`}
        onClick={() => {
          handleResetFilters();
          fetchAdmissions();
        }}
        title="Refresh admissions & reset all filters"
      >
        <RotateCw size={16} />
      </button>
    </div>
  );

  return (
    <AdminLayout title="Admission Details" actions={admissionActions} hideBreadcrumbTrail={true}>
      <div className="cv-modern-container students-page-container admissions-page-container">
        {/* 4 KPI Summary Cards Grid with Vibrant Gradients */}
        <div className="cv-kpi-grid">
          {/* Card 1: TOTAL ADMISSIONS */}
          <div
            className={`cv-kpi-card cv-card-blue ${selectedStatus === "" ? "cv-card-selected" : ""}`}
            style={{
              background:
                "linear-gradient(135deg, #ffffff 0%, rgba(239, 246, 255, 0.7) 50%, rgba(224, 231, 255, 0.65) 100%)",
            }}
            onClick={() => setSelectedStatus("")}
            role="button"
            tabIndex={0}
            title="Click to view all admissions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL ADMISSIONS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{totalAdmissionsCount}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <GraduationCap size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: ACTIVE ADMISSIONS */}
          <div
            className={`cv-kpi-card cv-card-green ${selectedStatus === "1" ? "cv-card-selected-green" : ""}`}
            style={{
              background:
                "linear-gradient(135deg, #ffffff 0%, rgba(236, 253, 245, 0.7) 50%, rgba(204, 251, 241, 0.65) 100%)",
            }}
            onClick={() => setSelectedStatus((prev) => (prev === "1" ? "" : "1"))}
            role="button"
            tabIndex={0}
            title="Click to filter active admissions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE ADMISSIONS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{activeCount}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: INACTIVE ADMISSIONS */}
          <div
            className={`cv-kpi-card cv-card-inactive cv-card-purple ${selectedStatus === "0" ? "cv-card-selected-red" : ""
              }`}
            style={{
              background:
                "linear-gradient(135deg, #ffffff 0%, rgba(255, 241, 242, 0.7) 50%, rgba(252, 231, 243, 0.65) 100%)",
            }}
            onClick={() => setSelectedStatus((prev) => (prev === "0" ? "" : "0"))}
            role="button"
            tabIndex={0}
            title="Click to filter inactive admissions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE ADMISSIONS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">{inactiveCount}</div>
              <div className="cv-kpi-icon-box cv-box-red">
                <XCircle size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: TOTAL ADMISSION FEES */}
          <div
            className="cv-kpi-card cv-card-amber"
            style={{
              background:
                "linear-gradient(135deg, #ffffff 0%, rgba(255, 251, 235, 0.75) 50%, rgba(254, 243, 199, 0.7) 100%)",
            }}
            role="button"
            tabIndex={0}
            title="Gross admission fees across registered students"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL ADMISSION FEES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-amber">{formatCurrency(totalFeesAmount)}</div>
              <div className="cv-kpi-icon-box cv-box-amber">
                <Banknote size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar matching StudentsPage */}
        <div className="cv-toolbar-card">
          <div className="cv-controls-group">
             {/* Start Date */}
            <div className="cv-select-wrap cv-date-wrap" title="Filter by Admission Start Date">
              <Calendar size={13} className="cv-select-lead-icon cv-lead-teal" />
              <CustomDatePicker
                value={startDate}
                onChange={(val) => setStartDate(val)}
                placeholder="Start Date"
              />
            </div>

            {/* End Date */}
            <div className="cv-select-wrap cv-date-wrap" title="Filter by Admission End Date">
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

               {/* Branch Dropdown */}
            <div className="cv-select-wrap">
              <Building2 size={13} className="cv-select-lead-icon cv-lead-purple" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={true}
                options={branchOptions}
                value={branchOptions.find((opt) => opt.value === String(selectedBranch)) || branchOptions[0]}
                onChange={(opt) => setSelectedBranch(opt ? opt.value : "")}
              />
            </div>
                 {/* Course Dropdown */}
            <div className="cv-select-wrap">
              <BookOpen size={13} className="cv-select-lead-icon cv-lead-amber" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={true}
                options={courseOptions}
                value={courseOptions.find((opt) => opt.value === selectedCourse) || courseOptions[0]}
                onChange={(opt) => setSelectedCourse(opt ? opt.value : "")}
              />
            </div>
            {/* Batch Dropdown */}
            <div className="cv-select-wrap">
              <Layers size={13} className="cv-select-lead-icon cv-lead-blue" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={true}
                options={batchOptions}
                value={batchOptions.find((opt) => opt.value === selectedBatch) || batchOptions[0]}
                onChange={(opt) => setSelectedBatch(opt ? opt.value : "")}
              />
            </div>

    
           

           
          </div>

          {/* Right: Search box */}
          <div className="cv-search-container">
            <Search size={16} className="cv-search-magnifier" />
            <input
              type="text"
              className="cv-search-control"
              placeholder="Search by student, ID, contact, course, batch..."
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
              <span>Admission(s) selected</span>
            </div>
            <div className="cv-bulk-buttons">
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-active"
                onClick={() => handleBulkStatus(1)}
              >
                <CheckCircle2 size={14} /> Set Active
              </button>
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-inactive"
                onClick={() => handleBulkStatus(0)}
              >
                <XCircle size={14} /> Set Inactive
              </button>
              <button
                type="button"
                className="cv-btn-bulk cv-btn-bulk-delete"
                onClick={handleBulkDelete}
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

        {/* Main Table Card */}
        <div className="cv-table-card">
          {/* Master Global Table Top Control Bar */}
          <div className="global-table-topbar">
            <div className="global-topbar-left">
              <button
                type="button"
                className="global-topbar-close"
                onClick={handleResetFilters}
                title="Reset all filters & selections"
              >
                ✕
              </button>
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === "1" ? "" : "1"))}
                className={`global-dot-active ${selectedStatus === "1" ? "is-active" : ""}`}
                title={selectedStatus === "1" ? "Active filter active (click to reset)" : "Filter Active admissions"}
              />
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === "0" ? "" : "0"))}
                className={`global-dot-inactive ${selectedStatus === "0" ? "is-active" : ""}`}
                title={selectedStatus === "0" ? "Inactive filter active (click to reset)" : "Filter Inactive admissions"}
              />
              <span className="global-record-count">
                Record = <b>{totalCount}</b>
              </span>
            </div>

            {totalPages > 1 && (
              <div className="global-top-pagination">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="global-top-page-btn"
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
                      <span key={`adm-top-ell-${idx}`} className="global-top-page-ellipsis">
                        ...
                      </span>
                    ) : (
                      <button
                        key={`adm-top-p-${item}`}
                        type="button"
                        onClick={() => setCurrentPage(item)}
                        className={`global-top-page-btn ${currentPage === item ? "is-active" : ""}`}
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
                  className="global-top-page-btn"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div
            className="cv-table-responsive"
            style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}
          >
            <table className="cv-modern-table">
              <thead>
                <tr>
                  <th className="cv-th-select" style={{ width: "42px" }}>
                    <input
                      type="checkbox"
                      className="cv-checkbox"
                      checked={
                        admissions.length > 0 && selectedIds.length === admissions.length
                      }
                      onChange={handleSelectAll}
                      title="Select all on this page"
                    />
                  </th>
                  <th style={{ width: "55px", textAlign: "center" }}>SN</th>
                  <th style={{ width: "100px", textAlign: "center" }}>STATUS</th>
                  <th>STUDENT DETAILS</th>
                  <th style={{ width: "260px" }}>BATCH &amp; COURSE</th>
                  <th style={{ width: "210px" }}>FEE STATUS</th>
                  <th style={{ width: "100px", textAlign: "center" }}>ACADEMIC YEAR</th>
                  <th style={{ width: "115px" }}>DATE</th>
                  <th style={{ width: "75px", textAlign: "center" }}>#</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="cv-loading-cell">
                      <div className="cv-skeleton-loader">
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                      </div>
                    </td>
                  </tr>
                ) : admissions.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <GraduationCap size={36} className="cv-empty-icon" />
                        </div>
                        <h4>No Admissions Found</h4>
                        <p>
                          No admission records match your current search, date range, or filters.
                        </p>
                        {(searchKeyword ||
                          selectedStatus ||
                          selectedCourse ||
                          selectedBranch ||
                          selectedBatch ||
                          startDate ||
                          endDate) && (
                            <button
                              type="button"
                              className="cv-btn-reset-filters"
                              onClick={handleResetFilters}
                            >
                              <RotateCw size={13} />
                              <span>Reset All Filters</span>
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  admissions.map((adm, idx) => {
                    const isActive =
                      Number(adm.status) === 1 || adm.status === "1" || adm.status === null;
                    const avatarStyle = getAvatarStyle(adm.name, adm.ID);
                    const isNew = isNewAdmission(adm);
                    const serialNumber = totalCount - ((currentPage - 1) * pageSize + idx);

                    const totalFeeNum = parseFloat(adm.total_fee) || 0;
                    const paidNum = parseFloat(adm.paid_amount) || 0;
                    const dueNum = Math.max(0, totalFeeNum - paidNum);
                    const isSelected = selectedIds.includes(adm.ID);

                    return (
                      <tr
                        key={adm.ID}
                        className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                      >
                        {/* Checkbox with status indicator strip */}
                        <td className="cv-td-select">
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
                            onChange={() => handleSelectRow(adm.ID)}
                          />
                        </td>

                        {/* SN (Serial Number) */}
                        <td style={{ fontWeight: 700, color: "#475569", textAlign: "center" }}>
                          {serialNumber}
                        </td>

                        {/* Status Column */}
                        <td style={{ textAlign: "center" }}>
                          <span
                            style={{
                              color: isActive ? "rgb(22, 163, 74)" : "rgb(220, 38, 38)",
                              fontWeight: 400,
                              fontSize: "12.5px",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              cursor: "pointer",
                            }}
                            onClick={() => handleToggleStatus(adm)}
                            title="Click to toggle status"
                          >
                            <span style={{ fontSize: "14px", lineHeight: 1 }}>●</span>{" "}
                            {isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        {/* Student Details */}
                        <td>
                          <div className="cv-student-info-wrap" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            
                            <div className="cv-student-details">
                              <div
                                className="cv-student-name-row"
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <span className="cv-student-name">
                                  {adm.name || "Unnamed Student"}
                                  <sup
                                    onClick={() => handleOpenEdit(adm)}
                                    title="Edit Admission Profile"
                                    style={{
                                      cursor: "pointer",
                                      marginLeft: "5px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      color: "#0284c7",
                                      verticalAlign: "super",
                                    }}
                                  >
                                    <Pencil size={11} style={{ display: "inline" }} />
                                  </sup>
                                </span>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "10px",
                                  marginTop: "3px",
                                  fontSize: "11.5px",
                                }}
                              >
                                {adm.student_id && (
                                  <span style={{ color: "#64748b", fontWeight: 600 }}>
                                    #{adm.student_id}
                                  </span>
                                )}
                                {adm.contact && (
                                  <a
                                    href={`https://wa.me/${String(adm.contact).replace(/\D/g, "")}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="student-mobile-text"
                                    style={{
                                      color: "#16a34a",
                                      textDecoration: "none",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                      fontWeight: 600,
                                    }}
                                    title={`Chat with ${adm.name} on WhatsApp`}
                                  >
                                    <Phone size={11} className="student-mobile-icon" />
                                    {adm.contact}
                                  </a>
                                )}
                                {adm.email && (
                                  <span
                                    className="student-email-sub"
                                    title={adm.email}
                                    style={{
                                      color: "#64748b",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                    }}
                                  >
                                    <Mail size={11} />
                                    {adm.email}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Batch & Course Column */}
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "10px",
                              width: "100%",
                            }}
                          >
                            {/* Left: Batch */}
                            <div style={{ display: "flex", alignItems: "center", minWidth: 0, flexShrink: 1 }}>
                              {isRealBatchName(adm.batchname) ? (
                                <span
                                  className="student-batch-pill"
                                  title={`Batch: ${adm.batchname}`}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  <Layers size={11} style={{ flexShrink: 0 }} />
                                  <span>{adm.batchname}</span>
                                </span>
                              ) : (
                                <span
                                  style={{
                                    color: "#94a3b8",
                                    fontStyle: "italic",
                                    fontSize: "11px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "3px",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  <Layers size={11} /> No Batch
                                </span>
                              )}
                            </div>

                            {/* Right: Course */}
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", minWidth: 0, flexShrink: 0 }}>
                              {adm.course ? (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    fontSize: "12.5px",
                                    fontWeight: 600,
                                    color: "#1e293b",
                                    whiteSpace: "nowrap",
                                  }}
                                  title={`Course: ${adm.course}`}
                                >
                                  <BookOpen size={12} color="#4f46e5" style={{ flexShrink: 0 }} />
                                  <span>{adm.course}</span>
                                </span>
                              ) : (
                                <span style={{ color: "#94a3b8", fontSize: "11px", fontStyle: "italic" }}>—</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Fee Status Column */}
                        <td style={{ whiteSpace: "nowrap" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "5px" }}>
                            <div>
                              <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b", letterSpacing: "-0.01em" }}>
                                ₹{totalFeeNum.toLocaleString("en-IN")}
                              </div>
                              {dueNum > 0 ? (
                                <div style={{ fontSize: "11px", fontWeight: 600, color: "#dc2626", marginTop: "2px" }}>
                                  Unpaid: ₹{dueNum.toLocaleString("en-IN")}
                                </div>
                              ) : (
                                <div style={{ fontSize: "11px", fontWeight: 600, color: "#16a34a", marginTop: "2px" }}>
                                  Fully Paid
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              className="btn-pill-fee"
                              onClick={() => openFeeModal(adm)}
                              title="Course-wise & Batch-wise Fee Ledger Breakdown Card"
                              style={{
                                backgroundColor: "#0284c7",
                                color: "#ffffff",
                                border: "none",
                                borderRadius: "4px",
                                padding: "4px 12px",
                                fontSize: "12px",
                                fontWeight: 700,
                                cursor: "pointer",
                                flexShrink: 0,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                boxShadow: "0 1px 2px rgba(2, 132, 199, 0.25)",
                              }}
                            >
                              Fee
                            </button>
                          </div>
                        </td>

                        {/* Academic Year */}
                        <td style={{ textAlign: "center" }}>
                          <span className="ay-badge">
                            {formatAcademicYear(
                              adm.sessionid,
                              adm.admission_date || adm.date || adm.createdon
                            )}
                          </span>
                        </td>

                        {/* Admission Date */}
                        <td>
                          <div className="admission-date-wrap">
                            <Calendar size={13} className="admission-date-icon" />
                            <span>
                              {formatDateDMY(
                                adm.admission_date || adm.date || adm.createdon
                              )}
                            </span>
                          </div>
                        </td>

                        {/* # Actions (Play ▶, Print slip, Delete) */}
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                            <button
                              type="button"
                              className="btn-student-play"
                              onClick={() => handleOpenStudentReport(adm)}
                              title="Comprehensive Student 360° Academic & Attendance Report"
                            >
                              <Play size={11} fill="#0f172a" color="#0f172a" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPrint(adm)}
                              title="Print Admission Slip"
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                padding: "4px",
                                color: "#475569",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Printer size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAdmission(adm)}
                              title="Delete admission record (safely preserved in database)"
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                padding: "4px",
                                color: "#dc2626",
                                opacity: 0.6,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                              className="student-row-delete-icon"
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

          {/* Universal Table Pagination Footer matching CoursesView & StudentsPage */}
          {!loading && admissions.length > 0 && (
            <div className="cv-table-footer">
              <div className="cv-footer-left">
                <span>
                  Showing{" "}
                  <b>
                    {totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1}
                  </b>{" "}
                  to{" "}
                  <b>{Math.min(currentPage * pageSize, totalCount)}</b> of{" "}
                  <b>{totalCount}</b> admissions
                </span>
                <div className="cv-page-size-selector">
                  <span>Per page:</span>
                  <Select
                    styles={paginationSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={false}
                    value={{ value: pageSize, label: String(pageSize) }}
                    options={[
                      { value: 15, label: "15" },
                      { value: 25, label: "25" },
                      { value: 50, label: "50" },
                      { value: 100, label: "100" },
                    ]}
                    onChange={(opt) => setPageSize(Number(opt.value))}
                  />
                </div>
              </div>

              <div className="cv-pagination-nav">
                <button
                  type="button"
                  className="cv-page-btn"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  title="Previous Page"
                >
                  <ChevronLeft size={15} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - currentPage) <= 1
                  )
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    return (
                      <div
                        key={p}
                        style={{ display: "inline-flex", alignItems: "center" }}
                      >
                        {prev && p - prev > 1 && (
                          <span className="cv-page-ellipsis">...</span>
                        )}
                        <button
                          type="button"
                          className={`cv-page-btn ${currentPage === p ? "cv-page-btn-active" : ""}`}
                          onClick={() => setCurrentPage(p)}
                        >
                          {p}
                        </button>
                      </div>
                    );
                  })}

                <button
                  type="button"
                  className="cv-page-btn"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  title="Next Page"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          MODAL: FEE DETAILS & RECORD PAYMENT (Matching StudentsPage)
          ========================================================================= */}
      {feeModalOpen && feeStudent && (
        <div className="students-drawer-overlay" onClick={() => setFeeModalOpen(false)}>
          <div className="students-drawer-panel" style={{ maxWidth: "560px" }} onClick={(e) => e.stopPropagation()}>
            <div className="students-drawer-header students-drawer-header-fee">
              <span className="students-drawer-title">
                <CreditCard size={18} /> Fee Records - {feeStudent.student_name || feeStudent.name}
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
                    ₹{feeStudentCourses.reduce((sum, c) => sum + Number(c.net_fee || c.total_fee || 0), 0).toLocaleString()}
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
                      feeStudentCourses.reduce((sum, c) => sum + Number(c.net_fee || c.total_fee || 0), 0) -
                      feeStudentCourses.reduce((sum, c) => sum + Number(c.paid_amount || 0), 0)
                    ).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Fee Breakdown as per Admission */}
              <div className="drawer-section-card">
                <div className="drawer-section-title">
                  <BookOpen size={13} /> Fee Breakdown as per Admission ({feeStudentCourses.length})
                </div>
                {feeStudentCourses.map((c, idx) => {
                  const cNet = Number(c.net_fee || c.total_fee || 0);
                  const cPaid = Number(c.paid_amount || 0);
                  const cDue = Math.max(0, cNet - cPaid);
                  const isSelected = String(c.id || c.ID) === String(selectedFeeCourseRecord?.id || selectedFeeCourseRecord?.ID);
                  return (
                    <div
                      key={c.id || c.ID || idx}
                      onClick={() => {
                        setSelectedFeeCourseId(String(c.id || c.ID));
                        setPaymentAmount("");
                      }}
                      style={{
                        background: isSelected ? "#eff6ff" : "#f8fafc",
                        border: isSelected ? "1.5px solid #2563eb" : "1px solid #e2e8f0",
                        borderRadius: "8px",
                        padding: "12px",
                        marginBottom: "10px",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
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
                        Batch: <b>{isRealBatchName(c.batch_name || c.batchname) ? (c.batch_name || c.batchname) : "Unassigned"}</b> | Total Fee: ₹{cNet.toLocaleString()} | Paid: ₹{cPaid.toLocaleString()}
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  className="cv-btn-secondary"
                  style={{ width: "100%", justifyContent: "center", marginTop: "10px" }}
                  onClick={() => {
                    const q = feeStudent.contact || feeStudent.student_code || feeStudent.student_id || feeStudent.student_name || feeStudent.name;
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
                        const cTotal = Number(c.net_fee || c.total_fee || 0);
                        const cPaid = Number(c.paid_amount || 0);
                        const cRem = Math.max(0, cTotal - cPaid);
                        const bName = isRealBatchName(c.batch_name || c.batchname) ? (c.batch_name || c.batchname) : "Unassigned Batch";
                        const cName = c.course || "Course Record";
                        return {
                          value: String(c.id || c.ID),
                          label: `${cName} (${bName}) — Due: ₹${cRem.toLocaleString()}`,
                        };
                      })}
                      value={{
                        value: String(selectedFeeCourseRecord?.id || selectedFeeCourseRecord?.ID || ""),
                        label: `${selectedFeeCourseRecord?.course || "Course Record"} (${
                          isRealBatchName(selectedFeeCourseRecord?.batch_name || selectedFeeCourseRecord?.batchname)
                            ? (selectedFeeCourseRecord.batch_name || selectedFeeCourseRecord.batchname)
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

                  {/* 3. Batch Payment History Display */}
                  <div style={{ marginBottom: "14px" }}>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px", display: "flex", alignItems: "center", gap: "5px" }}>
                      <Clock size={13} style={{ color: "#2563eb" }} />
                      Payment History for Selected Course/Batch ({selectedBatchPaymentHistory.length})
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
                                <td
                                  style={{
                                    padding: "5px 8px",
                                    color: "#475569",
                                    maxWidth: "150px",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                  title={p.remarks || ""}
                                >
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
                        }}
                      >
                        ✓ ₹{selectedCourseAlreadyPaid.toLocaleString()} recorded upon initial course registration.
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
                        No prior payment transactions recorded for this batch yet.
                      </div>
                    )}
                  </div>

                  {/* 4. Paying Now Input */}
                  <div className="drawer-form-group">
                    <label className="drawer-form-label">
                      Paying Now (₹) <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      type="number"
                      className="drawer-form-control"
                      placeholder={isCourseFullyPaid ? "Course is fully paid" : "Enter payment amount in ₹"}
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      disabled={isCourseFullyPaid}
                      max={selectedCourseRemainingFee}
                      required
                    />
                    {isCourseFullyPaid && (
                      <div style={{ fontSize: "11.5px", color: "#16a34a", marginTop: "4px", fontWeight: 600 }}>
                        ✓ This course/batch is fully paid. No additional collection required.
                      </div>
                    )}
                    {!isCourseFullyPaid && payingNowAmount > selectedCourseRemainingFee && (
                      <div style={{ fontSize: "11.5px", color: "#dc2626", marginTop: "4px", fontWeight: 600 }}>
                        ⚠ Payment cannot exceed the remaining fee of ₹{selectedCourseRemainingFee.toLocaleString()}.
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
                      Payment Remarks / Cheque Details <span style={{ fontSize: "11px", fontWeight: 400, color: "#64748b" }}>(Optional)</span>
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
                    <span>{isSubmittingFeePayment ? "Recording Payment..." : "Record Fee Payment"}</span>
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

      {/* =========================================================================
          MODAL: STUDENT COURSE ADMISSION (Select student, view enrolled, take admission)
          ========================================================================= */}
      {isAddOpen && (
        <div className="adm-modal-backdrop" onClick={() => setIsAddOpen(false)}>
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
                onClick={() => setIsAddOpen(false)}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form className="adm-modal-form" onSubmit={handleCompleteNewCourseAdmission}>
              <div className="adm-modal-body">
                {/* 1. Select Student ID */}
                <div className="adm-form-field">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: "6px",
                    }}
                  >
                    <label className="adm-field-label" style={{ margin: 0 }}>
                      <User size={14} style={{ color: "#475569" }} />
                      Select Student ID <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsAddStudentModalOpen(true)}
                      style={{
                        background: "none",
                        border: "none",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#2563eb",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "2px 4px",
                      }}
                    >
                      <PlusCircle size={13} /> + Add New Student
                    </button>
                  </div>
                  <Select
                    styles={{
                      control: (base, state) => ({
                        ...base,
                        minHeight: "44px",
                        height: "44px",
                        borderRadius: "8px",
                        borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
                        boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.2)" : "none",
                        fontSize: "13.5px",
                        fontWeight: 600,
                        backgroundColor: "#ffffff",
                        "&:hover": { borderColor: state.isFocused ? "#3b82f6" : "#94a3b8" },
                      }),
                      menuPortal: (base) => ({ ...base, zIndex: 999999 }),
                    }}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    isSearchable={true}
                    isLoading={isLoadingStudents}
                    placeholder="Search by Student ID, Name, or Mobile..."
                    options={studentSelectOptions}
                    value={
                      selectedStudent
                        ? studentSelectOptions.find(
                          (opt) =>
                            opt.value ===
                            (selectedStudent.student_id || String(selectedStudent.ID))
                        ) || null
                        : null
                    }
                    onChange={handleStudentSelect}
                  />
                </div>

                {/* 2. Student Profile Card (Shown when a student is selected) */}
                {selectedStudent && (
                  <>
                    <div className="adm-profile-card">
                      <div className="adm-profile-top">
                        <div className="adm-profile-user-left">
                       
                          <div>
                            <div className="adm-profile-name">{selectedStudent.name}</div>
                            <div className="adm-profile-id">
                              Student ID: {selectedStudent.student_id || selectedStudent.ID}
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
                          <span>{selectedStudent.contact || "No Contact"}</span>
                        </div>
                        <div className="adm-profile-info-item">
                          <Mail size={13} style={{ color: "#2563eb" }} />
                          <span>{selectedStudent.email || "No Email"}</span>
                        </div>
                        <div className="adm-profile-info-item">
                          <Calendar size={13} style={{ color: "#2563eb" }} />
                          <div>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Admission Date</div>
                            <div style={{ fontWeight: 600 }}>
                              {formatDateDMY(
                                selectedStudent.admission_date ||
                                selectedStudent.date ||
                                selectedStudent.createdon
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. Already Taken Courses Section */}
                    <div className="adm-section-header">
                      <Layers size={16} style={{ color: "#7c3aed" }} />
                      <span>
                        Already Taken Courses ({selectedStudent.enrolledCourses?.length || 0})
                      </span>
                    </div>

                    {selectedStudent.enrolledCourses && selectedStudent.enrolledCourses.length > 0 ? (
                      selectedStudent.enrolledCourses.map((ec, cIdx) => (
                        <div key={cIdx} className="adm-taken-card">
                          <div className="adm-taken-left">
                            <div className="adm-taken-icon-box">
                              <GraduationCap size={18} />
                            </div>
                            <div>
                              <div className="adm-taken-title">{ec.course}</div>
                              <div className="adm-taken-batch">
                                Batch: {ec.batchname && ec.batchname !== "General" ? ec.batchname : "0"}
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
                    ) : null}

                    {/* 4. Take Admission in New Course Section */}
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
                  </>
                )}

                {!selectedStudent && (
                  <div
                    style={{
                      marginTop: "16px",
                      background: "#f8fafc",
                      border: "1px dashed #cbd5e1",
                      borderRadius: "12px",
                      padding: "24px",
                      textAlign: "center",
                    }}
                  >
                    <Users size={32} style={{ color: "#94a3b8", marginBottom: "8px" }} />
                    <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#334155" }}>
                      Select a Student ID to proceed
                    </div>
                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                      Choose an enrolled student to view their current courses and admit them into a new course.
                    </div>
                    <div style={{ marginTop: "12px" }}>
                      <button
                        type="button"
                        onClick={() => setIsAddStudentModalOpen(true)}
                        style={{
                          background: "none",
                          border: "none",
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "#2563eb",
                          cursor: "pointer",
                          padding: 0,
                          textDecoration: "underline",
                        }}
                      >
                        Register a Brand New Student Profile →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="adm-modal-footer">
                <button type="button" className="btn-adm-cancel" onClick={() => setIsAddOpen(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Register Brand New Student Profile */}
      <AddStudentModal
        isOpen={isAddStudentModalOpen}
        onClose={() => setIsAddStudentModalOpen(false)}
        onStudentCreated={async (newStudent) => {
          setIsAddStudentModalOpen(false);
          await loadAllStudents();
          const freshStudent = {
            ...newStudent,
            enrolledCourses: [],
          };
          setSelectedStudent(freshStudent);
          setNewCourseName("");
          setNewBatchName("");
          setNewCourseFee("0");
          setNewAdditionalCharges("0");
          setNewDiscount("0");
          setNewDiscountReason("");
          setNewPaidAmount("0");
        }}
      />

      {/* =========================================================================
          DRAWER / MODAL: EDIT ADMISSION
          ========================================================================= */}
      {isEditOpen && (
        <div className="adm-modal-backdrop" onClick={() => setIsEditOpen(false)}>
          <div
            className="adm-modal-card"
            style={{ maxWidth: "660px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-modal-header">
              <div className="adm-modal-header-left">
                <div
                  className="adm-modal-icon-box"
                  style={{ background: "#fef3c7", color: "#d97706" }}
                >
                  <Pencil size={20} />
                </div>
                <div>
                  <h3 className="adm-modal-title">Edit Admission #{editingItem?.ID}</h3>
                  <p className="adm-modal-subtitle">
                    Update student profile, course assignment, batch, and fees
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="adm-modal-close-btn"
                onClick={() => setIsEditOpen(false)}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitEdit}
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                minHeight: 0,
              }}
            >
              <div className="adm-modal-body">
                <div className="adm-edit-grid">
                  {/* Student Name */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <User size={13} style={{ color: "#2563eb" }} />
                      Student Name <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="adm-form-control"
                      required
                      placeholder="Student full name"
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  </div>

                  {/* Student ID */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Hash size={13} style={{ color: "#2563eb" }} />
                      Student ID
                    </label>
                    <input
                      type="text"
                      className="adm-form-control"
                      placeholder="e.g. STU1024"
                      value={editForm.student_id}
                      onChange={(e) => setEditForm({ ...editForm, student_id: e.target.value })}
                    />
                  </div>

                  {/* Contact Number */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Phone size={13} style={{ color: "#2563eb" }} />
                      Mobile / WhatsApp
                    </label>
                    <input
                      type="text"
                      className="adm-form-control"
                      placeholder="10-digit mobile"
                      value={editForm.contact}
                      onChange={(e) => setEditForm({ ...editForm, contact: e.target.value })}
                    />
                  </div>

                  {/* Email Address */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Mail size={13} style={{ color: "#2563eb" }} />
                      Email Address
                    </label>
                    <input
                      type="email"
                      className="adm-form-control"
                      placeholder="student@example.com"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    />
                  </div>

                  {/* Branch / Centre */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Building2 size={13} style={{ color: "#2563eb" }} />
                      Branch / Centre
                    </label>
                    <Select
                      options={[
                        { value: "", label: "Select Branch" },
                        ...branches.map((b) => ({
                          value: String(b.ID),
                          label: b.branchname,
                        })),
                      ]}
                      value={
                        editForm.branchid
                          ? {
                              value: String(editForm.branchid),
                              label:
                                branches.find((b) => String(b.ID) === String(editForm.branchid))
                                  ?.branchname || String(editForm.branchid),
                            }
                          : { value: "", label: "Select Branch" }
                      }
                      onChange={(opt) =>
                        setEditForm({ ...editForm, branchid: opt?.value || "" })
                      }
                      isSearchable
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>

                  {/* Course Name */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <BookOpen size={13} style={{ color: "#2563eb" }} />
                      Course Program
                    </label>
                    <input
                      type="text"
                      className="adm-form-control"
                      placeholder="Course name"
                      value={editForm.course}
                      onChange={(e) => setEditForm({ ...editForm, course: e.target.value })}
                    />
                  </div>

                  {/* Batch Name */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Layers size={13} style={{ color: "#2563eb" }} />
                      Batch Name
                    </label>
                    <input
                      type="text"
                      className="adm-form-control"
                      placeholder="Assigned batch"
                      value={editForm.batchname}
                      onChange={(e) => setEditForm({ ...editForm, batchname: e.target.value })}
                    />
                  </div>

                  {/* Academic Session */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Calendar size={13} style={{ color: "#2563eb" }} />
                      Academic Session
                    </label>
                    <input
                      type="text"
                      className="adm-form-control"
                      placeholder="e.g. 2025-26"
                      value={editForm.sessionid}
                      onChange={(e) => setEditForm({ ...editForm, sessionid: e.target.value })}
                    />
                  </div>

                  {/* Admission Date */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Calendar size={13} style={{ color: "#2563eb" }} />
                      Admission Date
                    </label>
                    <input
                      type="date"
                      className="adm-form-control"
                      value={editForm.admission_date}
                      onChange={(e) => setEditForm({ ...editForm, admission_date: e.target.value })}
                    />
                  </div>

                  {/* Total Fee */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <IndianRupee size={13} style={{ color: "#2563eb" }} />
                      Total Fee (₹)
                    </label>
                    <input
                      type="number"
                      className="adm-form-control"
                      value={editForm.total_fee}
                      onChange={(e) => setEditForm({ ...editForm, total_fee: e.target.value })}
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
                      value={editForm.discount}
                      onChange={(e) => setEditForm({ ...editForm, discount: e.target.value })}
                    />
                  </div>

                  {/* Status */}
                  <div className="adm-form-field">
                    <label className="adm-field-label">
                      <Activity size={13} style={{ color: "#2563eb" }} />
                      Admission Status
                    </label>
                    <Select
                      options={[
                        { value: 1, label: "Active" },
                        { value: 0, label: "Inactive" },
                      ]}
                      value={
                        Number(editForm.status) === 0
                          ? { value: 0, label: "Inactive" }
                          : { value: 1, label: "Active" }
                      }
                      onChange={(opt) =>
                        setEditForm({ ...editForm, status: Number(opt?.value ?? 1) })
                      }
                      isSearchable={false}
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>
                </div>
              </div>

              <div
                className="adm-modal-footer"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <button
                  type="button"
                  className="btn-adm-cancel"
                  onClick={() => setIsEditOpen(false)}
                  disabled={isSubmittingEdit}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-adm-save-edit"
                  disabled={isSubmittingEdit}
                >
                  <Save size={15} />
                  {isSubmittingEdit ? "Updating..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: STUDENT 360° ACADEMIC & ATTENDANCE REPORT (Matching StudentsPage)
          ========================================================================= */}
      {showReportModal && reportStudent && (
        <div className="batch-report-backdrop" onClick={() => setShowReportModal(false)}>
          <div className="batch-report-card" onClick={(e) => e.stopPropagation()}>
            <div className="batch-report-header">
              <div className="batch-report-header-left">
                <div
                  className="batch-report-avatar"
                  style={{
                    backgroundColor: getAvatarStyle(reportStudent.name, reportStudent.ID).bg,
                    color: getAvatarStyle(reportStudent.name, reportStudent.ID).color,
                    border: `1.5px solid ${getAvatarStyle(reportStudent.name, reportStudent.ID).border}`,
                  }}
                >
                  {getInitials(reportStudent.name)}
                </div>
                <div>
                  <div className="batch-report-name-row">
                    <h3 className="batch-report-title">{reportStudent.name}</h3>
                    <span className="cv-status-pill cv-status-pill-active">
                      <CheckCircle2 size={12} /> Active Student
                    </span>
                    {(() => {
                      const netF = Number(reportData?.stats?.netFee || 0);
                      const paidA = Number(reportData?.stats?.paidAmount || 0);
                      const ps = reportData?.stats?.computedPaymentStatus;
                      const isComp = netF === 0 && paidA === 0;
                      const label = isComp
                        ? "Complimentary / Cleared"
                        : ps === "Paid"
                          ? "Fee Cleared"
                          : ps === "Partial"
                            ? "Partially Paid"
                            : "Fee Unpaid";
                      const bg = isComp || ps === "Paid" ? "#dcfce7" : ps === "Partial" ? "#fef3c7" : "#fee2e2";
                      const fg = isComp || ps === "Paid" ? "#15803d" : ps === "Partial" ? "#b45309" : "#b91c1c";
                      return (
                        <span
                          style={{
                            fontSize: "11.5px",
                            fontWeight: 700,
                            padding: "3px 9px",
                            borderRadius: "12px",
                            background: bg,
                            color: fg,
                          }}
                        >
                          {label}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="batch-report-meta-sub">
                    <span>
                      <b>ID:</b> #{reportStudent.student_id || reportStudent.ID}
                    </span>
                    <span>•</span>
                    <span>
                      <b>Course:</b> {reportStudent.course || "Open Enrolment"}
                    </span>
                    <span>•</span>
                    <span>
                      <b>Batch:</b> {isRealBatchName(reportStudent.batchname) ? reportStudent.batchname : "Unassigned"}
                    </span>
                    <span>•</span>
                    <span>
                      <b>Contact:</b> {reportStudent.contact || "—"}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="batch-report-close-btn"
                onClick={() => setShowReportModal(false)}
                title="Close Report Modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="batch-report-body">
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
                      {Number(reportData?.stats?.netFee || 0) === 0 &&
                        Number(reportData?.stats?.paidAmount || 0) === 0
                        ? "100% Cleared (No Active Dues)"
                        : `${reportData?.stats?.collectionRate ?? 0}% Cleared`}
                    </b>
                  </span>
                  <span>
                    {Number(reportData?.stats?.netFee || 0) === 0 &&
                      Number(reportData?.stats?.paidAmount || 0) === 0 ? (
                      <span style={{ color: "#059669", fontWeight: 700 }}>Complimentary / Settled</span>
                    ) : (
                      `${formatCurrency(reportData?.stats?.paidAmount ?? 0)} of ${formatCurrency(
                        reportData?.stats?.netFee ?? 0
                      )}`
                    )}
                  </span>
                </div>
                <div className="batch-progress-track">
                  <div
                    className="batch-progress-fill"
                    style={{
                      width: `${Number(reportData?.stats?.netFee || 0) === 0 &&
                        Number(reportData?.stats?.paidAmount || 0) === 0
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
                    className={`batch-tab-btn ${reportTab === "attendance" ? "batch-tab-btn-active" : ""}`}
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
                    className={`batch-tab-btn ${reportTab === "batches" ? "batch-tab-btn-active" : ""}`}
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
                    className={`batch-tab-btn ${reportTab === "fees" ? "batch-tab-btn-active" : ""}`}
                    onClick={() => setReportTab("fees")}
                  >
                    <Wallet size={14} />
                    <span>Fee &amp; Installment Ledger</span>
                  </button>

                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "payments" ? "batch-tab-btn-active" : ""}`}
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
                    className={`batch-tab-btn ${reportTab === "profile" ? "batch-tab-btn-active" : ""}`}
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
                    className="btn-dash-refresh"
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
                    className={`batch-filter-chip ${reportAttFilter === "all" ? "batch-filter-chip-active" : ""}`}
                    onClick={() => setReportAttFilter("all")}
                  >
                    All Sessions ({reportData?.classes?.length ?? 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportAttFilter === "present" ? "batch-filter-chip-active" : ""}`}
                    onClick={() => setReportAttFilter("present")}
                  >
                    ● Present (
                    {reportData?.classes?.filter((c) => c.attendanceStatus === "Present").length ?? 0}
                    )
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportAttFilter === "absent" ? "batch-filter-chip-active" : ""}`}
                    onClick={() => setReportAttFilter("absent")}
                  >
                    ● Absent (
                    {reportData?.classes?.filter((c) => c.attendanceStatus === "Absent").length ?? 0}
                    )
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportAttFilter === "late" ? "batch-filter-chip-active" : ""}`}
                    onClick={() => setReportAttFilter("late")}
                  >
                    ● Late (
                    {reportData?.classes?.filter((c) => c.attendanceStatus === "Late").length ?? 0}
                    )
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportAttFilter === "upcoming" ? "batch-filter-chip-active" : ""}`}
                    onClick={() => setReportAttFilter("upcoming")}
                  >
                    ● Upcoming (
                    {reportData?.classes?.filter((c) => c.attendanceStatus === "Upcoming" || !c.isConducted).length ?? 0}
                    )
                  </button>
                </div>
              )}

              {/* TAB 1: ATTENDANCE & CLASSES */}
              {reportTab === "attendance" && (
                <div className="batch-report-tab-pane">
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table batch-report-table">
                      <thead>
                        <tr>
                          <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                          <th style={{ minWidth: "160px" }}>Session / Topic</th>
                          <th style={{ minWidth: "140px" }}>Faculty</th>
                          <th style={{ minWidth: "130px" }}>Date &amp; Slot</th>
                          <th style={{ width: "120px", textAlign: "center" }}>Attendance</th>
                          <th style={{ width: "110px", textAlign: "center" }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredClasses.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="batch-empty-table-cell">
                              {reportLoading
                                ? "Loading attendance records from live database..."
                                : "No live class records logged for this student yet."}
                            </td>
                          </tr>
                        ) : (
                          modalFilteredClasses.map((c, i) => (
                            <tr key={c.id || i}>
                              <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                                #{i + 1}
                              </td>
                              <td>
                                <div style={{ fontWeight: 700, color: "#1e293b" }}>
                                  {c.subject || c.classname || c.topic || `Live Session #${i + 1}`}
                                </div>
                                {isRealBatchName(c.batchname) && (
                                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                                    Batch: {c.batchname}
                                  </div>
                                )}
                              </td>
                              <td>{c.faculty || "Faculty Mentor"}</td>
                              <td>
                                <div>{formatDateDisplay(c.class_date) || c.class_date}</div>
                                <div style={{ fontSize: "11px", color: "#64748b" }}>{c.sessiontime || "10:00 AM"}</div>
                              </td>
                              <td style={{ textAlign: "center" }}>
                                <span className={`cv-status-pill ${c.attendanceStatus === "Present" ? "cv-status-pill-active" : "cv-status-pill-inactive"}`}>
                                  {c.attendanceStatus || "Scheduled"}
                                </span>
                              </td>
                              <td style={{ textAlign: "center" }}>
                                <span style={{ fontSize: "11.5px", fontWeight: 600 }}>
                                  {c.isConducted ? "Completed" : "Scheduled"}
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
                          <th style={{ width: "160px", textAlign: "right" }}>Fee &amp; Dues</th>
                          <th style={{ width: "110px", textAlign: "center" }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredBatches.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="batch-empty-table-cell">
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
                                <div style={{ fontWeight: 700, color: "#1e293b", fontSize: "13.5px" }}>
                                  {b.batchname}
                                </div>
                                <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>
                                  Batch Code: #{b.ID}
                                </div>
                              </td>
                              <td>
                                <span style={{ fontWeight: 600, color: "#1e293b" }}>{b.coursename}</span>
                              </td>
                              <td>{b.center_name || "Main Campus"}</td>
                              <td>{b.faculty || "Faculty Mentor"}</td>
                              <td style={{ textAlign: "right" }}>
                                <div style={{ fontWeight: 700, color: "#0f172a" }}>
                                  {formatCurrency(b.net_fee || b.total_fee || 0)}
                                </div>
                                {Number(b.outstanding || 0) > 0 ? (
                                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#dc2626" }}>
                                    Due: {formatCurrency(b.outstanding)}
                                  </div>
                                ) : (
                                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#16a34a" }}>
                                    ✓ Fully Paid
                                  </div>
                                )}
                              </td>
                              <td style={{ textAlign: "center" }}>
                                <span className="cv-status-pill cv-status-pill-active">
                                  <Check size={11} /> Active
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

              {/* TAB 3: FEE & INSTALLMENT LEDGER */}
              {reportTab === "fees" && (
                <div className="batch-report-tab-pane">
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                      gap: "12px",
                      marginBottom: "16px",
                    }}
                  >
                    <div style={{ background: "#f8fafc", padding: "14px", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 700 }}>GROSS TOTAL FEE</div>
                      <div style={{ fontSize: "20px", fontWeight: 900, color: "#0f172a", marginTop: "4px" }}>
                        {formatCurrency(reportData?.stats?.totalFee ?? 0)}
                      </div>
                    </div>
                    <div style={{ background: "#f0fdf4", padding: "14px", borderRadius: "10px", border: "1px solid #bbf7d0" }}>
                      <div style={{ fontSize: "11px", color: "#166534", fontWeight: 700 }}>TOTAL RECEIVED</div>
                      <div style={{ fontSize: "20px", fontWeight: 900, color: "#16a34a", marginTop: "4px" }}>
                        {formatCurrency(reportData?.stats?.paidAmount ?? 0)}
                      </div>
                    </div>
                    <div style={{ background: "#fef2f2", padding: "14px", borderRadius: "10px", border: "1px solid #fecaca" }}>
                      <div style={{ fontSize: "11px", color: "#991b1b", fontWeight: 700 }}>OUTSTANDING DUES</div>
                      <div style={{ fontSize: "20px", fontWeight: 900, color: "#dc2626", marginTop: "4px" }}>
                        {formatCurrency(reportData?.stats?.outstanding ?? 0)}
                      </div>
                    </div>
                  </div>

                  <div className="batch-table-wrap">
                    <table className="batch-inner-table batch-report-table">
                      <thead>
                        <tr>
                          <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                          <th>Course Program</th>
                          <th>Assigned Batch</th>
                          <th style={{ textAlign: "right" }}>Total Fee</th>
                          <th style={{ textAlign: "right" }}>Paid</th>
                          <th style={{ textAlign: "right" }}>Outstanding</th>
                          <th style={{ width: "120px", textAlign: "center" }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(reportData?.courseBreakdown || []).map((cb, idx) => (
                          <tr key={cb.id || idx}>
                            <td style={{ textAlign: "center", fontWeight: 700 }}>#{idx + 1}</td>
                            <td style={{ fontWeight: 700, color: "#1e293b" }}>{cb.course}</td>
                            <td>{cb.batchname || "Main Batch"}</td>
                            <td style={{ textAlign: "right", fontWeight: 700 }}>{formatCurrency(cb.total_fee)}</td>
                            <td style={{ textAlign: "right", fontWeight: 700, color: "#16a34a" }}>
                              {formatCurrency(cb.paid_amount)}
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 700, color: cb.outstanding > 0 ? "#dc2626" : "#16a34a" }}>
                              {formatCurrency(cb.outstanding)}
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <span className={`cv-status-pill ${cb.outstanding === 0 ? "cv-status-pill-active" : "cv-status-pill-inactive"}`}>
                                {cb.outstanding === 0 ? "Fully Paid" : "Balance Due"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
                              <td>{formatDateDisplay(p.payment_date)}</td>
                              <td>
                                <span style={{ background: "#f1f5f9", padding: "3px 8px", borderRadius: "6px", fontSize: "12px", fontWeight: 600 }}>
                                  {p.payment_mode || "Cash / Online"}
                                </span>
                              </td>
                              <td>
                                <span style={{ fontSize: "14px", fontWeight: 800, color: "#059669" }}>
                                  {formatCurrency(p.payment_amount)}
                                </span>
                              </td>
                              <td style={{ textAlign: "center" }}>
                                <span className="cv-status-pill cv-status-pill-active">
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
                    <div style={{ background: "#ffffff", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "8px" }}>
                        STUDENT IDENTITY &amp; CONTACT
                      </div>
                      <div style={{ fontSize: "12.5px", color: "#475569", lineHeight: 1.8 }}>
                        <div><b>Full Name:</b> {reportStudent.name}</div>
                        <div><b>Student ID:</b> #{reportStudent.student_id || reportStudent.ID}</div>
                        <div><b>Mobile Contact:</b> {reportStudent.contact || "—"}</div>
                        <div><b>Email Address:</b> {reportStudent.email || "—"}</div>
                      </div>
                    </div>
                    <div style={{ background: "#ffffff", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "8px" }}>
                        ACADEMIC ENROLLMENT DETAILS
                      </div>
                      <div style={{ fontSize: "12.5px", color: "#475569", lineHeight: 1.8 }}>
                        <div><b>Course Program:</b> {reportStudent.course || "Open Enrolment"}</div>
                        <div><b>Batch Name:</b> {reportStudent.batchname || "General"}</div>
                        <div><b>Academic Year:</b> {formatAcademicYear(reportStudent.sessionid, reportStudent.admission_date)}</div>
                        <div><b>Admission Date:</b> {formatDateDMY(reportStudent.admission_date || reportStudent.date)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="batch-report-footer">
              <button type="button" className="cv-btn-secondary" onClick={() => setShowReportModal(false)}>
                Close Report
              </button>
              <button
                type="button"
                className="cv-btn-primary"
                onClick={() => {
                  setShowReportModal(false);
                  openFeeModal(reportStudent);
                }}
              >
                <CreditCard size={14} />
                <span>Open Fee Ledger Drawer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: PRINT ADMISSION SLIP (Matching printer icon in table)
          ========================================================================= */}
      {isPrintOpen && printStudent && (
        <div className="adm-modal-backdrop" onClick={() => setIsPrintOpen(false)}>
          <div className="adm-modal-card" style={{ maxWidth: "680px" }} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <div className="adm-modal-header-left">
                <div className="adm-modal-icon-box" style={{ background: "#eff6ff", color: "#2563eb" }}>
                  <Printer size={20} />
                </div>
                <div>
                  <h3 className="adm-modal-title">Admission Slip / Confirmation</h3>
                  <p className="adm-modal-subtitle">
                    Official admission confirmation and fee slip for <strong>{printStudent.name}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="adm-modal-close-btn"
                onClick={() => setIsPrintOpen(false)}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="adm-modal-body" style={{ padding: "24px" }} id="printableAdmissionSlip">
              {/* Slip Header */}
              <div
                style={{
                  textAlign: "center",
                  borderBottom: "2px solid #0f172a",
                  paddingBottom: "14px",
                  marginBottom: "16px",
                }}
              >
                <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 900, color: "#0f172a" }}>
                  PAHAL DESIGN ACADEMY
                </h2>
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                  Official Admission &amp; Enrolment Slip
                </div>
                <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                  Academic Session:{" "}
                  {formatAcademicYear(
                    printStudent.sessionid,
                    printStudent.admission_date || printStudent.date || printStudent.createdon
                  )}{" "}
                  | Date:{" "}
                  {formatDateDMY(
                    printStudent.admission_date || printStudent.date || printStudent.createdon
                  )}
                </div>
              </div>

              {/* Student Details Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                  fontSize: "12.5px",
                  marginBottom: "18px",
                }}
              >
                <div>
                  <span style={{ color: "#64748b" }}>Student ID: </span>
                  <strong>#{printStudent.student_id || printStudent.ID}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>Student Name: </span>
                  <strong>{printStudent.name}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>Contact: </span>
                  <strong>{printStudent.contact || "-"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>Email: </span>
                  <strong>{printStudent.email || "-"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>Course: </span>
                  <strong>{printStudent.course || "Open Enrolment"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>Batch: </span>
                  <strong>{printStudent.batchname || "General"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>Branch / Centre: </span>
                  <strong>{printStudent.branchname || "Head Office"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>Status: </span>
                  <strong style={{ color: Number(printStudent.status) === 1 ? "#059669" : "#dc2626" }}>
                    {Number(printStudent.status) === 1 ? "ACTIVE" : "INACTIVE"}
                  </strong>
                </div>
              </div>

              {/* Fee Breakdown Table */}
              <div
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                  overflow: "hidden",
                  marginBottom: "16px",
                }}
              >
                <table style={{ width: "100%", fontSize: "12.5px", borderCollapse: "collapse" }}>
                  <thead style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                    <tr>
                      <th style={{ padding: "8px 12px", textAlign: "left" }}>Description</th>
                      <th style={{ padding: "8px 12px", textAlign: "right" }}>Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ padding: "8px 12px", borderBottom: "1px solid #f1f5f9" }}>
                        Total Course Fee
                      </td>
                      <td style={{ padding: "8px 12px", textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>
                        {formatCurrency(printStudent.total_fee)}
                      </td>
                    </tr>
                    {parseFloat(printStudent.discount) > 0 && (
                      <tr>
                        <td style={{ padding: "8px 12px", borderBottom: "1px solid #f1f5f9", color: "#059669" }}>
                          Discount Granted
                        </td>
                        <td style={{ padding: "8px 12px", textAlign: "right", borderBottom: "1px solid #f1f5f9", color: "#059669" }}>
                          - {formatCurrency(printStudent.discount)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td style={{ padding: "8px 12px", borderBottom: "1px solid #f1f5f9", fontWeight: 700 }}>
                        Total Paid / Received
                      </td>
                      <td style={{ padding: "8px 12px", textAlign: "right", borderBottom: "1px solid #f1f5f9", fontWeight: 700, color: "#059669" }}>
                        {formatCurrency(printStudent.paid_amount)}
                      </td>
                    </tr>
                    <tr style={{ background: "#fff1f2" }}>
                      <td style={{ padding: "8px 12px", fontWeight: 800, color: "#991b1b" }}>
                        Balance Due
                      </td>
                      <td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 800, color: "#991b1b" }}>
                        {formatCurrency(
                          Math.max(
                            0,
                            (parseFloat(printStudent.net_fee || printStudent.total_fee) || 0) -
                            (parseFloat(printStudent.paid_amount) || 0)
                          )
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Authorized Signatory */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginTop: "30px",
                  paddingTop: "20px",
                  borderTop: "1px dashed #cbd5e1",
                  fontSize: "11px",
                  color: "#64748b",
                }}
              >
                <div>Student Signature</div>
                <div>Authorized Signatory / Office Seal</div>
              </div>
            </div>

            <div
              className="adm-modal-footer"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <button type="button" className="btn-adm-cancel" onClick={() => setIsPrintOpen(false)}>
                Close
              </button>
              <button type="button" className="btn-adm-save-edit" onClick={() => window.print()}>
                <Printer size={15} />
                Print Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdmissionsPage;
