import React, { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Layers,
  Copy,
  Search,
  Plus,
  Pencil,
  Clock,
  X,
  CheckCircle2,
  AlertCircle,
  Save,
  RotateCw,
  BookOpen,
  XCircle,
  Banknote,
  Trash,
  Trash2,
  Power,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Tag,
  TrendingUp,
  Sparkles,
  Hash,
  User,
  Users,
  Building,
  Calendar,
  Receipt,
  Printer,
  Download,
  Phone,
  Mail,
  FileSpreadsheet,
  Wallet,
  Percent,
  ArrowUpRight,
  Check,
  Video,
  CalendarCheck,
  Eye,
  UserCheck,
  UserX,
  ExternalLink,
  FileBarChart2,
  Globe,
  Trash2Icon,
  Archive,
} from "lucide-react";
import { crmAPI, lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showCascadeDeleteConfirm, showHideConfirm, showUnhideConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import {
  modalFormSelectStyles,
  toolbarFilterSelectStyles,
  paginationSelectStyles,
} from "../components/common/ReactSelectStyles";
import { formatDateTime, formatDateDisplay } from "../utils/dateUtils";
import "./CoursesView.css";
import "./BatchDetailsView.css";

// Compact select styles for batch modals
const compactModalSelectStyles = {
  ...modalFormSelectStyles,
  control: (base, state) => ({
    ...base,
    minHeight: "33px",
    height: "33px",
    borderRadius: "6px",
    borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
    boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.18)" : "none",
    fontSize: "12px",
    backgroundColor: "#ffffff",
    "&:hover": {
      borderColor: state.isFocused ? "#3b82f6" : "#94a3b8",
    },
  }),
  valueContainer: (base) => ({
    ...base,
    height: "33px",
    padding: "0 8px",
  }),
  singleValue: (base) => ({
    ...base,
    fontSize: "12px",
    color: "#0f172a",
  }),
  input: (base) => ({
    ...base,
    margin: "0",
    padding: "0",
    fontSize: "12px",
  }),
  placeholder: (base) => ({
    ...base,
    fontSize: "12px",
    color: "#94a3b8",
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: "33px",
  }),
  dropdownIndicator: (base) => ({
    ...base,
    padding: "2px 6px",
  }),
  option: (base, state) => ({
    ...base,
    fontSize: "12px",
    padding: "6px 10px",
  }),
};

// Diverse, harmonious color palettes for avatar badges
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

export const BatchDetailsView = ({ onRefresh, embedded = false }) => {
  const navigate = useNavigate();
  const [batches, setBatches] = useState([]);
  const [deletedCount, setDeletedCount] = useState(0);
  const [coursesRawList, setCoursesRawList] = useState([]);
  const [courseOptions, setCourseOptions] = useState([]);
  const [branchOptions, setBranchOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter states
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'active' | 'inactive'
  const [typeFilter, setTypeFilter] = useState("all"); // 'all' | 'online' | 'offline'
  const [courseFilter, setCourseFilter] = useState("all"); // 'all' | string
  const [webFilter, setWebFilter] = useState("all"); // 'all' | 'published' | 'unpublished'
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'order-asc' | 'name-asc' | 'fee-desc'
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState("single"); // 'single' | 'bulk' | 'copy'
  const [selectedCopyBatchId, setSelectedCopyBatchId] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Detailed Batch Student, Classes & Financial Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportBatch, setReportBatch] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportTab, setReportTab] = useState("students"); // 'students' | 'classes' | 'fees' | 'payments'
  const [reportSearch, setReportSearch] = useState("");
  const [reportFeeFilter, setReportFeeFilter] = useState("all"); // 'all' | 'paid' | 'partial' | 'unpaid'
  const [classFilter, setClassFilter] = useState("all"); // 'all' | 'taken' | 'upcoming'

  // Class Attendance Roster View / Edit Modal inside Report
  const [selectedClassAttendance, setSelectedClassAttendance] = useState(null);
  const [classAttendanceRoster, setClassAttendanceRoster] = useState([]);
  const [isEditingClassAttendance, setIsEditingClassAttendance] = useState(false);
  const [savingClassAttendance, setSavingClassAttendance] = useState(false);
  const [rosterSearch, setRosterSearch] = useState("");

  // Single Batch Form states
  const [formName, setFormName] = useState("");
  const [formPackage, setFormPackage] = useState("");
  const [formFees, setFormFees] = useState("");
  const [formFaculty, setFormFaculty] = useState("");
  const [formCenter, setFormCenter] = useState("");
  const [formYear, setFormYear] = useState("2026-27");
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [formEndDate, setFormEndDate] = useState("");
  const [formBatchType, setFormBatchType] = useState("Online Batch");
  const [formSortOrder, setFormSortOrder] = useState(1);
  const [formStatus, setFormStatus] = useState(1);
  const [formPublishedWeb, setFormPublishedWeb] = useState("Published"); // 'Published' | 'Unpublished'
  const [formDescription, setFormDescription] = useState("");

  // Bulk Batches text states
  const [bulkPackage, setBulkPackage] = useState("");
  const [bulkBatchType, setBulkBatchType] = useState("Online Batch");
  const [bulkYear, setBulkYear] = useState("2026-27");
  const [bulkStartDate, setBulkStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [bulkEndDate, setBulkEndDate] = useState("");
  const [bulkFees, setBulkFees] = useState("");
  const [bulkCenter, setBulkCenter] = useState("");
  const [bulkPublishedWeb, setBulkPublishedWeb] = useState("Published"); // 'Published' | 'Unpublished'
  const [bulkDescription, setBulkDescription] = useState("");
  const [bulkBatchesText, setBulkBatchesText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const verifiedBatchesRef = useRef(new Set());

  // Fetch batches & operational dependencies
  const fetchBatches = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [res, lmsCoursesRes, stuRes] = await Promise.all([
        crmAPI.getOperationalSettings(),
        lmsAPI.getCourses().catch(() => null),
        crmAPI.getStudents({ limit: 500, is_hidden: 0 }).catch(() => null),
      ]);

      if (res.data?.success) {
        let loadedCourses = [];
        const lmsCourses = lmsCoursesRes?.data?.courses;
        if (Array.isArray(lmsCourses) && lmsCourses.length > 0) {
          loadedCourses = lmsCourses;
        } else if (res.data.courses) {
          loadedCourses = res.data.courses;
        }
        if (loadedCourses.length > 0) {
          setCoursesRawList(loadedCourses);
          const cNames = loadedCourses
            .map((c) => c.coursename?.trim())
            .filter(Boolean);
          setCourseOptions(Array.from(new Set(cNames)));
        }
        if (res.data.branches) {
          const bNames = res.data.branches
            .map((b) => (b.branchname || b.name || "").trim())
            .filter(Boolean);
          setBranchOptions(Array.from(new Set(bNames)));
        }

        // Build student enrollment map from students API as fallback/enrichment
        const studentEnrollMap = new Map();
        let allStudents = Array.isArray(stuRes?.data?.students) ? [...stuRes.data.students] : [];
        if (stuRes?.data?.totalPages > 1 && stuRes.data.totalPages <= 5) {
          try {
            const pagePromises = [];
            for (let p = 2; p <= stuRes.data.totalPages; p++) {
              pagePromises.push(crmAPI.getStudents({ page: p, limit: 500, is_hidden: 0 }).catch(() => null));
            }
            const extraPages = await Promise.all(pagePromises);
            extraPages.forEach((ep) => {
              if (Array.isArray(ep?.data?.students)) {
                allStudents.push(...ep.data.students);
              }
            });
          } catch (_) { }
        }

        allStudents.forEach((st) => {
          if (st.is_hidden == 1) return;
          if (st.status !== undefined && st.status !== null && Number(st.status) === 0) return;
          const sId = st.ID || st.student_id;
          const bId = st.batchid ? String(st.batchid).trim() : "";
          const bName = st.batchname ? String(st.batchname).trim().toLowerCase() : "";
          if (bId) {
            if (!studentEnrollMap.has(`id_${bId}`)) studentEnrollMap.set(`id_${bId}`, new Set());
            studentEnrollMap.get(`id_${bId}`).add(sId);
          }
          if (bName) {
            if (!studentEnrollMap.has(`name_${bName}`)) studentEnrollMap.set(`name_${bName}`, new Set());
            studentEnrollMap.get(`name_${bName}`).add(sId);
          }
        });

        const rawBatchesList =
          Array.isArray(lmsCoursesRes?.data?.batches) && lmsCoursesRes.data.batches.length > 0
            ? lmsCoursesRes.data.batches
            : res.data.batches;
        if (rawBatchesList) {
          const list = rawBatchesList.map((b) => {
            let cName = "";
            if (b.course) {
              const matchedC = loadedCourses.find((c) => String(c.ID) === String(b.course));
              if (matchedC && matchedC.coursename) {
                cName = String(matchedC.coursename).trim();
              }
            }
            if (!cName && b.package && String(b.package).trim()) {
              cName = String(b.package).trim();
            }
            if (!cName && b.coursename) {
              cName = String(b.coursename).trim();
            }

            const bIdStr = String(b.ID).trim();
            const bNameStr = String(b.batchname || "").trim().toLowerCase();
            const computedCount = new Set([
              ...(studentEnrollMap.get(`id_${bIdStr}`) || []),
              ...(studentEnrollMap.get(`name_${bNameStr}`) || []),
            ]).size;

            const backendCount = b.student_count !== undefined && b.student_count !== null
              ? Number(b.student_count)
              : Number(b.enrolled_students || b.students_count || 0);

            const studentCount = backendCount > 0 ? Math.max(backendCount, computedCount) : computedCount;

            return {
              ...b,
              coursename: cName,
              package: b.package || cName,
              student_count: studentCount,
            };
          });
          // Sort descending by ID initially
          list.sort((a, b) => b.ID - a.ID);
          setBatches(list);
          if (res.data?.hiddenBatchesCount !== undefined) {
            setDeletedCount(Number(res.data.hiddenBatchesCount) || 0);
          }
          // Ensure accurate real-time count of hidden batches only
          crmAPI.getHiddenItems().then((hRes) => {
            const count = hRes.data?.stats?.hiddenBatches ?? hRes.data?.hiddenBatches?.length;
            if (count !== undefined) {
              setDeletedCount(Number(count) || 0);
            }
          }).catch(() => { });
          if (isManualRefresh) {
            showToast("success", "Batches list refreshed successfully");
          }
        }
        if (res.data?.hiddenStats?.deletedBatches !== undefined) {
          setDeletedCount(Number(res.data.hiddenStats.deletedBatches || 0));
        } else {
          crmAPI.getHiddenItems().then((hRes) => {
            if (hRes.data?.stats?.hiddenBatches !== undefined) {
              setDeletedCount(Number(hRes.data.stats.hiddenBatches || 0));
            }
          }).catch(() => { });
        }
      }
    } catch (err) {
      console.error("Failed to load batches:", err);
      showToast("error", "Failed to load batches from database");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Full refresh: resets search, status, filters, sort, selection & fetches latest data
  const handleRefreshBatches = async () => {
    if (verifiedBatchesRef.current) verifiedBatchesRef.current.clear();
    setSearch("");
    setStatusFilter("all");
    setWebFilter("all");
    setTypeFilter("all");
    setCourseFilter("all");
    setSortBy("id-desc");
    setSelectedIds([]);
    setCurrentPage(1);
    await fetchBatches(true);
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  // Compute KPI counts
  const totalCount = batches.length;
  const activeCount = useMemo(
    () => batches.filter((s) => Number(s.status) === 1).length,
    [batches]
  );
  const inactiveCount = useMemo(
    () => batches.filter((s) => Number(s.status) === 0).length,
    [batches]
  );
  const publishedWebCount = useMemo(
    () =>
      batches.filter(
        (s) => (s.published_web || "Published").toLowerCase() === "published"
      ).length,
    [batches]
  );
  const unpublishedWebCount = useMemo(
    () =>
      batches.filter(
        (s) => (s.published_web || "").toLowerCase() === "unpublished"
      ).length,
    [batches]
  );
  const onlineCount = useMemo(
    () =>
      batches.filter((s) =>
        (s.batch_type || "").toLowerCase().includes("online")
      ).length,
    [batches]
  );
  const totalStudents = useMemo(
    () => batches.reduce((acc, b) => acc + (Number(b.student_count) || 0), 0),
    [batches]
  );
  const totalRevenue = useMemo(
    () => batches.reduce((acc, b) => acc + (parseFloat(b.total_received) || 0), 0),
    [batches]
  );

  // Filtered & Sorted list
  const filteredBatches = useMemo(() => {
    return batches
      .filter((item) => {
        // Status filter
        if (statusFilter === "active" && Number(item.status) !== 1) return false;
        if (statusFilter === "inactive" && Number(item.status) !== 0) return false;

        // Web Publishing filter
        if (
          webFilter === "published" &&
          (item.published_web || "Published").toLowerCase() !== "published"
        ) {
          return false;
        }
        if (
          webFilter === "unpublished" &&
          (item.published_web || "").toLowerCase() !== "unpublished"
        ) {
          return false;
        }

        // Delivery Mode filter
        if (
          typeFilter === "online" &&
          !(item.batch_type || "").toLowerCase().includes("online")
        ) {
          return false;
        }
        if (
          typeFilter === "offline" &&
          (item.batch_type || "").toLowerCase().includes("online")
        ) {
          return false;
        }

        // Associated Course filter
        if (courseFilter !== "all") {
          const bCourse = (item.coursename || item.package || "").trim().toLowerCase();
          if (bCourse !== courseFilter.toLowerCase()) {
            return false;
          }
        }

        // Search query
        if (debouncedSearch.trim() !== "") {
          const query = debouncedSearch.toLowerCase().trim();
          const matchesName = (item.batchname || "").toLowerCase().includes(query);
          const matchesCourse = (item.coursename || "").toLowerCase().includes(query);
          const matchesPackage = (item.package || "").toLowerCase().includes(query);
          const matchesFaculty = (item.faculty || "").toLowerCase().includes(query);
          const matchesCenter = (item.center_name || "").toLowerCase().includes(query);
          const matchesId = String(item.ID).includes(query);
          const matchesFee = String(item.fees || "").includes(query);
          return (
            matchesName ||
            matchesCourse ||
            matchesPackage ||
            matchesFaculty ||
            matchesCenter ||
            matchesId ||
            matchesFee
          );
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") {
          return (a.batchname || "").localeCompare(b.batchname || "");
        }
        if (sortBy === "order-asc") {
          return (a.sortorder ?? 50) - (b.sortorder ?? 50);
        }
        if (sortBy === "fee-desc") {
          return (parseFloat(b.fees) || 0) - (parseFloat(a.fees) || 0);
        }
        // Default: ID desc
        return b.ID - a.ID;
      });
  }, [batches, statusFilter, webFilter, typeFilter, courseFilter, debouncedSearch, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, webFilter, typeFilter, courseFilter, debouncedSearch, sortBy]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredBatches.length / pageSize) || 1;
  const paginatedBatches = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBatches.slice(start, start + pageSize);
  }, [filteredBatches, currentPage, pageSize]);

  // Dynamic Academic Year options for batch modals
  const academicYearOptions = useMemo(() => {
    const yearsSet = new Set([
      "2023-24",
      "2024-25",
      "2025-26",
      "2026-27",
      "2027-28",
      "2028-29",
      "2029-30",
    ]);
    const curY = new Date().getFullYear();
    for (let y = curY - 2; y <= curY + 4; y++) {
      const nextYY = String((y + 1) % 100).padStart(2, "0");
      yearsSet.add(`${y}-${nextYY}`);
    }
    (batches || []).forEach((b) => {
      const y = (b.year || b.academic_year || "").trim();
      if (y) yearsSet.add(y);
    });
    return Array.from(yearsSet).sort();
  }, [batches]);

  const yearSelectOptions = useMemo(() => {
    const opts = academicYearOptions.map((yr) => ({ value: yr, label: yr }));
    if (formYear && !academicYearOptions.includes(formYear)) {
      opts.push({ value: formYear, label: formYear });
      opts.sort((a, b) => a.value.localeCompare(b.value));
    }
    return opts;
  }, [academicYearOptions, formYear]);

  // Background verification: for any batch in paginatedBatches where student_count === 0,
  // query getBatchReport in the background to ensure no enrolled student (e.g. from course_enrollments) is missed
  useEffect(() => {
    if (!paginatedBatches || paginatedBatches.length === 0) return;
    const zeroStudentBatches = paginatedBatches.filter(
      (b) => Number(b.student_count || 0) === 0 && !verifiedBatchesRef.current.has(b.ID)
    );
    if (zeroStudentBatches.length === 0) return;

    zeroStudentBatches.forEach((b) => {
      verifiedBatchesRef.current.add(b.ID);
      crmAPI
        .getBatchReport(b.ID)
        .then((rRes) => {
          if (rRes.data?.success) {
            const count = rRes.data?.stats?.totalStudents ?? rRes.data?.students?.length ?? 0;
            if (count > 0) {
              setBatches((prev) =>
                prev.map((item) => (item.ID === b.ID ? { ...item, student_count: count } : item))
              );
            }
          }
        })
        .catch(() => { });
    });
  }, [paginatedBatches]);

  // Selection handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredBatches.map((s) => s.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Helper to extract 2-letter uppercase initials for avatar
  const getInitials = (name) => {
    if (!name) return "BT";
    const trimmed = name.trim();

    // Check if batch name contains text inside brackets: (...), [...], or {...}
    const bracketMatch = trimmed.match(/[\(\[\{]([^\)\]\}]+)[\)\]\}]/);

    if (bracketMatch) {
      const insideClean = bracketMatch[1].replace(/[^a-zA-Z0-9]/g, "");
      const bracketChar = insideClean ? insideClean[0].toUpperCase() : "";

      const outsideText = trimmed.replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, "").trim();
      const outsideClean = outsideText.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
      const outsideWords = outsideClean.split(/\s+/).filter(Boolean);
      const mainChar =
        outsideWords.length > 0 && outsideWords[0].length > 0
          ? outsideWords[0][0].toUpperCase()
          : (trimmed.replace(/[^a-zA-Z0-9]/g, "")[0] || "B").toUpperCase();

      if (bracketChar) {
        return (mainChar + bracketChar).toUpperCase();
      }
    }

    const cleanName = trimmed.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length === 0) return "BT";
    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }
    return (words[0][0] + words[1][0]).toUpperCase();
  };

  // Calculate human-readable duration between batch start date and end date
  const calculateDuration = (startStr, endStr) => {
    if (!startStr || !endStr) return null;
    const s = new Date(startStr);
    const e = new Date(endStr);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return null;
    const diffMs = e.getTime() - s.getTime();
    if (diffMs < 0) {
      return { isEnded: true, text: "End date precedes start date", days: 0 };
    }
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return { text: "1 Day (Masterclass)", days: 1, months: 0 };
    if (diffDays < 30) return { text: `${diffDays} Days`, days: diffDays, months: 0 };
    const roundedMonths = Math.round(diffDays / 30.44);
    const monthText =
      roundedMonths >= 12
        ? `${(diffDays / 365).toFixed(1)} Years (${roundedMonths} Mos)`
        : `${roundedMonths} Months (~${diffDays} Days)`;
    return { text: monthText, days: diffDays, months: roundedMonths };
  };

  // Quick preset helper to add months to start date
  const applyDurationPreset = (months, isBulk = false) => {
    const baseDateStr = isBulk ? bulkStartDate : formStartDate;
    const base = baseDateStr ? new Date(baseDateStr) : new Date();
    if (isNaN(base.getTime())) return;
    const target = new Date(base);
    target.setMonth(target.getMonth() + months);
    const targetStr = target.toISOString().slice(0, 10);
    const todayStr = new Date().toISOString().slice(0, 10);
    if (isBulk) {
      setBulkEndDate(targetStr);
      if (targetStr < todayStr) {
        setBulkPublishedWeb("Unpublished");
      }
    } else {
      setFormEndDate(targetStr);
      if (targetStr < todayStr) {
        setFormStatus(0);
        setFormPublishedWeb("Unpublished");
      }
    }
  };

  // Format currency
  const formatFee = (fees) => {
    if (!fees || fees === "0" || fees === 0) return null;
    const cleanStr = String(fees).replace(/,/g, "").trim();
    const num = parseFloat(cleanStr);
    if (isNaN(num)) return fees;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  // Format currency numbers without INR symbol for concise display
  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return num.toLocaleString("en-IN");
  };

  // Open Batch Report & Students Modal
  const handleOpenBatchReport = async (batchItem, initialTab = "students") => {
    setReportBatch(batchItem);
    setReportTab(initialTab);
    setShowReportModal(true);
    setReportLoading(true);
    setReportSearch("");
    setReportFeeFilter("all");
    setClassFilter("all");
    setSelectedClassAttendance(null);
    setIsEditingClassAttendance(false);
    try {
      const res = await crmAPI.getBatchReport(batchItem.ID);
      if (res.data?.success) {
        setReportData(res.data);
        const reportCount = res.data?.stats?.totalStudents ?? res.data?.students?.length ?? 0;
        setBatches((prev) =>
          prev.map((b) => (b.ID === batchItem.ID ? { ...b, student_count: reportCount } : b))
        );
      } else {
        showToast("error", res.data?.message || "Failed to load batch report");
      }
    } catch (err) {
      console.error("Failed to load batch report:", err);
      showToast("error", "Error loading batch report details");
    } finally {
      setReportLoading(false);
    }
  };

  // Export batch data as CSV (Supports students fee ledger or classes attendance)
  const handleExportCSV = () => {
    if (reportTab === "classes") {
      if (!reportData?.classes || reportData.classes.length === 0) {
        showToast("error", "No class data to export");
        return;
      }
      const headers = [
        "Class ID",
        "Class Topic / Title",
        "Conducted Status",
        "Class Date",
        "Timings",
        "Delivery Status",
        "Total Enrolled",
        "Students Present",
        "Students Absent",
        "Attendance Rate %",
      ];
      const rows = reportData.classes.map((c) => [
        `"${c.ID}"`,
        `"${c.classname || ""}"`,
        c.is_taken ? "Conducted / Taken" : "Upcoming Scheduled",
        `"${c.class_date || c.startdate || ""}"`,
        `"${c.starttime || ""} - ${c.endtime || ""}"`,
        `"${c.faculty || ""}"`,
        `"${c.classstatus || ""}"`,
        c.total_enrolled || reportData?.stats?.totalStudents || 0,
        c.present_count || 0,
        c.absent_count || 0,
        `"${c.attendance_rate || 0}%"`,
      ]);
      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Batch_${reportBatch?.ID}_${(reportBatch?.batchname || "report").replace(/\s+/g, "_")}_Classes_Attendance.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("success", "Exported batch classes & attendance report CSV");
      return;
    }

    if (!reportData?.students || reportData.students.length === 0) {
      showToast("error", "No student data to export");
      return;
    }
    const headers = [
      "Student ID",
      "Student Name",
      "Email",
      "Phone",
      "Classes Attended",
      "Total Classes Taken",
      "Attendance Rate %",
      "Admission Date",
      "Total Fee",
      "Discount",
      "Paid Amount",
      "Outstanding Balance",
      "Payment Status",
    ];
    const rows = reportData.students.map((s) => [
      `"${s.student_id || s.ID}"`,
      `"${s.name || ""}"`,
      `"${s.email || ""}"`,
      `"${s.contact || ""}"`,
      s.classes_attended ?? 0,
      s.total_classes_taken ?? (reportData?.classesStats?.classesTaken || 0),
      `"${s.attendance_rate ?? 0}%"`,
      `"${s.admission_date || ""}"`,
      s.total_fee || 0,
      s.discount || 0,
      s.paid_amount || 0,
      s.outstanding || 0,
      `"${s.computedStatus || s.paymentstatus || "Unpaid"}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Batch_${reportBatch?.ID}_${(reportBatch?.batchname || "report").replace(/\s+/g, "_")}_Students_Fees.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "Exported batch fee & attendance report CSV");
  };

  // Print Report Handler
  const handlePrintReport = () => {
    window.print();
  };

  // Filter students within the report modal
  const modalFilteredStudents = useMemo(() => {
    if (!reportData?.students) return [];
    return reportData.students.filter((st) => {
      // Fee Status Filter
      if (reportFeeFilter === "paid" && st.computedStatus !== "Paid") return false;
      if (reportFeeFilter === "partial" && st.computedStatus !== "Partial")
        return false;
      if (reportFeeFilter === "unpaid" && st.computedStatus !== "Unpaid")
        return false;

      // Search Query
      if (reportSearch.trim()) {
        const q = reportSearch.toLowerCase();
        const matchName = (st.name || "").toLowerCase().includes(q);
        const matchEmail = (st.email || "").toLowerCase().includes(q);
        const matchPhone = (st.contact || "").toLowerCase().includes(q);
        const matchId = (st.student_id || String(st.ID)).toLowerCase().includes(q);
        const matchCity = (st.city || "").toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchPhone && !matchId && !matchCity) {
          return false;
        }
      }
      return true;
    });
  }, [reportData, reportFeeFilter, reportSearch]);

  // Filter classes within the report modal
  const modalFilteredClasses = useMemo(() => {
    if (!reportData?.classes) return [];
    return reportData.classes.filter((c) => {
      if (classFilter === "taken" && !c.is_taken) return false;
      if (classFilter === "upcoming" && c.is_taken) return false;

      if (reportSearch.trim()) {
        const q = reportSearch.toLowerCase().trim();
        const matchTitle = (c.classname || "").toLowerCase().includes(q);
        const matchFaculty = (c.faculty || "").toLowerCase().includes(q);
        const matchDate = (c.class_date || c.startdate || "").toLowerCase().includes(q);
        const matchStatus = (c.classstatus || "").toLowerCase().includes(q);
        return matchTitle || matchFaculty || matchDate || matchStatus;
      }
      return true;
    });
  }, [reportData?.classes, classFilter, reportSearch]);

  // Open class attendance roster modal
  const handleOpenClassAttendance = (classItem) => {
    setSelectedClassAttendance(classItem);
    const initialRoster =
      classItem.roster && classItem.roster.length > 0
        ? classItem.roster.map((r) => ({ ...r }))
        : (reportData?.students || []).map((st) => ({
          student_id: st.ID,
          student_code: st.student_id || `#${st.ID}`,
          name: st.name,
          email: st.email,
          contact: st.contact,
          status: classItem.is_taken ? "Present" : "Unmarked",
          remarks: "",
          marked_by: classItem.faculty || reportBatch?.faculty || "Faculty Lead",
        }));
    setClassAttendanceRoster(initialRoster);
    setIsEditingClassAttendance(false);
    setRosterSearch("");
  };

  const handleUpdateStudentStatus = (studentId, status) => {
    setClassAttendanceRoster((prev) =>
      prev.map((st) => (st.student_id === studentId ? { ...st, status } : st))
    );
  };

  const handleUpdateStudentRemarks = (studentId, remarks) => {
    setClassAttendanceRoster((prev) =>
      prev.map((st) => (st.student_id === studentId ? { ...st, remarks } : st))
    );
  };

  const handleMarkAllClassStatus = (status) => {
    setClassAttendanceRoster((prev) =>
      prev.map((st) => ({ ...st, status }))
    );
  };

  const handleSaveClassAttendance = async () => {
    if (!selectedClassAttendance || !reportBatch) return;
    setSavingClassAttendance(true);
    try {
      const payload = {
        class_id: selectedClassAttendance.ID,
        class_date: selectedClassAttendance.class_date || selectedClassAttendance.startdate,
        records: classAttendanceRoster.map((r) => ({
          student_id: r.student_id,
          name: r.name,
          status: r.status,
          remarks: r.remarks,
        })),
        marked_by: reportBatch.faculty || "Faculty Lead",
      };
      const res = await crmAPI.saveBatchAttendance(reportBatch.ID, payload);
      if (res.data?.success) {
        showToast("success", "Class attendance recorded successfully!");
        setIsEditingClassAttendance(false);
        // Refresh batch report to recompute stats
        const refreshRes = await crmAPI.getBatchReport(reportBatch.ID);
        if (refreshRes.data?.success) {
          setReportData(refreshRes.data);
          const updatedClass = refreshRes.data.classes?.find(
            (c) => String(c.ID) === String(selectedClassAttendance.ID)
          );
          if (updatedClass) {
            setSelectedClassAttendance(updatedClass);
            setClassAttendanceRoster(updatedClass.roster || []);
          }
        }
      } else {
        showToast("error", res.data?.message || "Failed to save attendance");
      }
    } catch (err) {
      console.error("Save class attendance error:", err);
      showToast("error", "Error saving attendance");
    } finally {
      setSavingClassAttendance(false);
    }
  };

  const modalFilteredRoster = useMemo(() => {
    if (!classAttendanceRoster) return [];
    if (!rosterSearch.trim()) return classAttendanceRoster;
    const q = rosterSearch.toLowerCase().trim();
    return classAttendanceRoster.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.student_code || String(r.student_id)).toLowerCase().includes(q) ||
        (r.status || "").toLowerCase().includes(q)
    );
  }, [classAttendanceRoster, rosterSearch]);

  // Helper to resolve the course name of a batch item (prioritizing LMS course_new)
  const resolveBatchCourseName = (b) => {
    if (!b) return "";
    if (b.course) {
      const match = coursesRawList.find(
        (c) => String(c.ID) === String(b.course) || (c.coursename || "").trim().toLowerCase() === String(b.course).trim().toLowerCase()
      );
      if (match && match.coursename) return match.coursename.trim();
    }
    if (b.package && String(b.package).trim()) return String(b.package).trim();
    if (b.coursename && String(b.coursename).trim()) return String(b.coursename).trim();
    return "";
  };

  // Handle selecting a batch to clone/copy
  const handleCopyBatchSelect = (batchId) => {
    setSelectedCopyBatchId(batchId);
    if (!batchId) return;
    const found = batches.find((b) => String(b.ID) === String(batchId));
    if (found) {
      const today = new Date().toISOString().slice(0, 10);
      const copiedCourse = resolveBatchCourseName(found);
      setFormName(`${found.batchname} (Copy)`);
      setFormPackage(copiedCourse);
      setFormFees(found.fees ? String(found.fees) : "");
      setFormFaculty(found.faculty || "");
      setFormCenter(found.center_name || found.center || "");
      setFormYear(found.academic_year || found.year || "2026-27");
      setFormStartDate(today); // Current date as default for copied batch
      if (found.start_date && found.end_date) {
        const s = new Date(found.start_date);
        const e = new Date(found.end_date);
        if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && e > s) {
          const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
          const newEnd = new Date();
          newEnd.setDate(newEnd.getDate() + diffDays);
          setFormEndDate(newEnd.toISOString().slice(0, 10));
        } else {
          setFormEndDate("");
        }
      } else {
        setFormEndDate("");
      }
      setFormBatchType(found.batch_type || "Online Batch");
      setFormSortOrder(Number(found.sortorder ?? 1));
      setFormStatus(Number(found.status ?? 1));
      setFormPublishedWeb(found.published_web || "Published");
      setFormDescription(found.description || "");
    }
  };

  // Quick Copy batch from table row action
  const handleQuickCopyBatch = (batchItem) => {
    const today = new Date().toISOString().slice(0, 10);
    const copiedCourse = resolveBatchCourseName(batchItem);
    setCreateMode("copy");
    setSelectedCopyBatchId(batchItem.ID);
    setFormName(`${batchItem.batchname} (Copy)`);
    setFormPackage(copiedCourse);
    setFormFees(batchItem.fees ? String(batchItem.fees) : "");
    setFormFaculty(batchItem.faculty || "");
    setFormCenter(batchItem.center_name || batchItem.center || "");
    setFormYear(batchItem.academic_year || batchItem.year || "2026-27");
    setFormStartDate(today); // Current date as default
    if (batchItem.start_date && batchItem.end_date) {
      const s = new Date(batchItem.start_date);
      const e = new Date(batchItem.end_date);
      if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && e > s) {
        const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
        const newEnd = new Date();
        newEnd.setDate(newEnd.getDate() + diffDays);
        setFormEndDate(newEnd.toISOString().slice(0, 10));
      } else {
        setFormEndDate("");
      }
    } else {
      setFormEndDate("");
    }
    setFormBatchType(batchItem.batch_type || "Online Batch");
    setFormSortOrder(Number(batchItem.sortorder ?? 1));
    setFormStatus(Number(batchItem.status ?? 1));
    setFormPublishedWeb(batchItem.published_web || "Published");
    setFormDescription(batchItem.description || "");
    setShowCreateModal(true);
  };

  // Open Create Modal
  const openCreateModal = (mode = "single") => {
    const today = new Date().toISOString().slice(0, 10);
    setCreateMode(mode);
    setSelectedCopyBatchId("");
    if (mode === "copy" && batches.length > 0) {
      handleCopyBatchSelect(batches[0].ID);
    } else {
      setFormName("");
      setFormPackage("");
      setFormFees("");
      setFormFaculty("");
      setFormCenter(branchOptions[0] || "Head Office");
      setFormYear("2026-27");
      setFormStartDate(today);
      setFormEndDate("");
      setFormBatchType("Online Batch");
      setFormSortOrder(1);
      setFormStatus(1);
      setFormPublishedWeb("Published");
      setFormDescription("");
    }
    setBulkPackage("");
    setBulkBatchType("Online Batch");
    setBulkYear("2026-27");
    setBulkStartDate(today);
    setBulkEndDate("");
    setBulkFees("");
    setBulkCenter(branchOptions[0] || "Head Office");
    setBulkPublishedWeb("Published");
    setBulkDescription("");
    setBulkBatchesText("");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    const today = new Date().toISOString().slice(0, 10);
    const courseName = resolveBatchCourseName(item);
    setEditingItem(item);
    setFormName(item.batchname || "");
    setFormPackage(courseName);
    setFormFees(item.fees || "");
    setFormFaculty(item.faculty || "");
    setFormCenter(item.center_name || "");
    setFormYear(item.year || "2026-27");
    setFormStartDate(item.start_date || today);
    setFormEndDate(item.end_date || "");
    setFormBatchType(item.batch_type || "Online Batch");
    setFormSortOrder(item.sortorder ?? 1);
    setFormStatus(Number(item.status));
    setFormPublishedWeb(item.published_web || "Published");
    setFormDescription(item.description || "");
    setShowEditModal(true);
  };

  // Save single batch creation
  const handleCreateBatch = async (e) => {
    e.preventDefault();
    const trimmedName = formName.trim();
    if (!trimmedName) {
      showToast("error", "Batch name is required");
      return;
    }
    const capitalizedName = trimmedName.charAt(0).toUpperCase() + trimmedName.slice(1);

    setSubmitting(true);
    try {
      const matchedCourse = coursesRawList.find(
        (c) => c.coursename?.toLowerCase() === formPackage.trim().toLowerCase()
      );
      const courseId = matchedCourse ? matchedCourse.ID : 0;

      const res = await crmAPI.createBatch({
        batchname: capitalizedName,
        package: formPackage.trim(),
        course: courseId,
        fees: formFees.trim() || "0",
        faculty: formFaculty.trim(),
        center_name: formCenter.trim(),
        year: formYear.trim(),
        start_date: formStartDate,
        end_date: formEndDate || null,
        batch_type: formBatchType.trim(),
        sortorder: Number(formSortOrder) || 1,
        status: Number(formStatus),
        published_web: formPublishedWeb || "Published",
        description: formDescription.trim() || "",
      });

      if (res.data?.success) {
        showToast("success", "Batch created successfully!");
        setShowCreateModal(false);
        await fetchBatches();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to create batch");
      }
    } catch (err) {
      console.error("Create batch error:", err);
      showToast("error", err.response?.data?.message || "Error creating batch");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Bulk Create Batches
  const handleBulkCreate = async (e) => {
    e.preventDefault();
    const rawLines = bulkBatchesText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => l.charAt(0).toUpperCase() + l.slice(1));

    if (rawLines.length === 0) {
      showToast("error", "Please write at least one batch name");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createBatch({
        batches: rawLines,
      });

      if (res.data?.success) {
        showToast("success", `${rawLines.length} Batch(es) created successfully!`);
        setBulkBatchesText("");
        setShowCreateModal(false);
        await fetchBatches();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to create batches");
      }
    } catch (err) {
      console.error("Bulk create batch error:", err);
      showToast("error", err.response?.data?.message || "Error creating batches");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Update
  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    const trimmedName = formName.trim();
    if (!trimmedName) {
      showToast("error", "Batch Name is required");
      return;
    }
    const capitalizedName = trimmedName.charAt(0).toUpperCase() + trimmedName.slice(1);

    setSubmitting(true);
    try {
      const matchedCourse = coursesRawList.find(
        (c) => c.coursename?.toLowerCase() === formPackage.trim().toLowerCase()
      );
      const courseId = matchedCourse ? matchedCourse.ID : (editingItem.course || 0);

      const res = await crmAPI.updateBatch(editingItem.ID, {
        batchname: capitalizedName,
        package: formPackage.trim(),
        course: courseId,
        fees: formFees.trim() || "0",
        faculty: formFaculty.trim(),
        center_name: formCenter.trim(),
        year: formYear.trim(),
        start_date: formStartDate,
        end_date: formEndDate || null,
        batch_type: formBatchType.trim(),
        sortorder: Number(formSortOrder),
        status: Number(formStatus),
        published_web: formPublishedWeb || "Published",
        description: formDescription.trim() || "",
      });

      if (res.data?.success) {
        showToast("success", "Batch updated successfully!");
        setShowEditModal(false);
        setEditingItem(null);
        await fetchBatches();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to update batch");
      }
    } catch (err) {
      console.error("Save batch error:", err);
      showToast("error", err.response?.data?.message || "Error saving record");
    } finally {
      setSubmitting(false);
    }
  };

  // Quick toggle website publishing status for single batch
  const handleToggleWebPublish = async (item) => {
    const isCurrentlyPub = (item.published_web || "Published").toLowerCase() === "published";
    const newWebStatus = isCurrentlyPub ? "Unpublished" : "Published";
    const updates = { published_web: newWebStatus };
    if (newWebStatus === "Published" && Number(item.status) === 0) {
      updates.status = 1;
    }

    try {
      await crmAPI.updateBatch(item.ID, updates);
      setBatches((prev) =>
        prev.map((b) => (b.ID === item.ID ? { ...b, ...updates } : b))
      );
      showToast(
        "success",
        newWebStatus === "Published"
          ? (Number(item.status) === 0 ? `Batch Activated & Published on Website` : `Batch Published on Website`)
          : `Batch Unpublished from Website`
      );
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Toggle batch web publishing error:", err);
      showToast("error", "Failed to update web publishing status");
    }
  };

  // Quick toggle status for single batch
  const handleToggleStatus = async (item) => {
    const newStatus = Number(item.status) === 1 ? 0 : 1;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const newPublishedWeb = newStatus === 0 ? "Unpublished" : item.published_web || "Published";
    try {
      await crmAPI.updateBatch(item.ID, { status: newStatus, published_web: newPublishedWeb });
      setBatches((prev) =>
        prev.map((c) => (c.ID === item.ID ? { ...c, status: newStatus, published_web: newPublishedWeb } : c))
      );
      showToast(
        "success",
        newStatus === 1
          ? `Batch status set to Active`
          : `Batch set to Inactive and automatically Unpublished`
      );
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Toggle batch status error:", err);
      showToast("error", "Failed to update status");
    }
  };

  // Hide single batch (cascades safely to enrolled students, zero data loss)
  const handleHideSingleBatch = async (item) => {
    const confirmed = await showHideConfirm({
      entityType: "batch",
      entityName: item.batchname,
    });
    if (!confirmed) return;

    try {
      await crmAPI.hideBatch(item.ID);
      showSuccess("Batch hidden successfully.");
      setSelectedIds((prev) => prev.filter((id) => id !== item.ID));
      setDeletedCount((prev) => prev + 1);
      await fetchBatches();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Hide batch error:", err);
      showError("Failed to hide batch record");
    }
  };

  const handleDeleteSingle = handleHideSingleBatch;



  // Bulk Actions
  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Are you sure you want to set ${selectedIds.length} batch(es) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      }
    );
    if (!confirmed) return;

    try {
      const newPublishedWeb = newStatus === 1 ? "Published" : "Unpublished";
      await Promise.all(
        selectedIds.map((id) =>
          crmAPI.updateBatch(id, { status: newStatus, published_web: newPublishedWeb })
        )
      );
      showSuccess(`Updated status to ${actionText} for ${selectedIds.length} batch(es)`);
      setSelectedIds([]);
      await fetchBatches();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Bulk batch status update error:", err);
      showError("Failed to update selected records");
    }
  };

  const handleBulkHide = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showHideConfirm({
      entityType: "batch",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.bulkHideBatches(selectedIds);
      showSuccess("Batch hidden successfully.");
      setDeletedCount((prev) => prev + selectedIds.length);
      setSelectedIds([]);
      await fetchBatches();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to hide selected records");
    }
  };

  const handleBulkDelete = handleBulkHide;

  // Card filter click handler
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setTypeFilter("all");
      setCourseFilter("all");
      setWebFilter("all");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "all" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"));
    } else if (filterType === "online") {
      setTypeFilter((prev) => (prev === "online" ? "all" : "online"));
    }
  };

  const batchActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => openCreateModal("bulk")}
        title="Bulk add multiple batches at once"
      >
        <Layers size={15} style={{ color: "#16a34a" }} />
        <span>Create Bulk Batches</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={() => openCreateModal("single")}
        title="Create a new batch"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Batch</span>
      </button>
    </div>
  );

  const content = (
    <div className="cv-modern-container">
      {/* Toast Notification */}
      {toast && (
        <div className={`cv-toast cv-toast-${toast.type}`}>
          {toast.type === "success" ? (
            <CheckCircle2 size={18} className="cv-toast-icon" />
          ) : (
            <AlertCircle size={18} className="cv-toast-icon" />
          )}
          <span className="cv-toast-msg">{toast.message}</span>
          <button
            type="button"
            className="cv-toast-close"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Embedded inline action bar when inside settings tab */}
      {embedded && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginBottom: "16px",
          }}
        >
          {batchActions}
        </div>
      )}

      {/* 4 KPI Summary Cards Grid matching CoursesView */}
      <div className="cv-kpi-grid">
        {/* Card 1: TOTAL BATCHES */}
        <div
          className={`cv-kpi-card cv-card-blue ${statusFilter === "all" && typeFilter === "all" && courseFilter === "all" && webFilter === "all"
            ? "cv-card-selected"
            : ""
            }`}
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Click to view all batches (clear filters)"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL BATCHES</span>

          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value">{totalCount}</div>
            <div className="cv-kpi-icon-box cv-box-blue">
              <Layers size={20} />
            </div>
          </div>
        </div>

        {/* Card 2: ACTIVE BATCHES */}
        <div
          className={`cv-kpi-card cv-card-green ${statusFilter === "active" ? "cv-card-selected-green" : ""
            }`}
          onClick={() => handleCardFilterClick("active")}
          role="button"
          tabIndex={0}
          title="Click to filter active batches"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ACTIVE BATCHES</span>

          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-green">{activeCount}</div>
            <div className="cv-kpi-icon-box cv-box-green">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

        {/* Card 3: INACTIVE BATCHES */}
        <div
          className={`cv-kpi-card cv-card-inactive cv-card-purple ${statusFilter === "inactive" ? "cv-card-selected-red" : ""
            }`}
          onClick={() => handleCardFilterClick("inactive")}
          role="button"
          tabIndex={0}
          title="Click to filter inactive batches"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">INACTIVE BATCHES</span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-red">{inactiveCount}</div>
            <div className="cv-kpi-icon-box cv-box-red">
              <XCircle size={20} />
            </div>
          </div>
        </div>

        {/* Card 4: ARCHIVE BATCHES */}
        <div
          className="cv-kpi-card cv-card-deleted cv-card-red"
          onClick={() => navigate("/hidden-items?tab=batches")}
          role="button"
          tabIndex={0}
          title="Click to view and restore deleted batches in Trash Console"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ARCHIVE BATCHES</span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-deleted">{deletedCount}</div>
            <div className="cv-kpi-icon-box cv-box-deleted">
              <Archive size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar matching CoursesView */}
      <div className="cv-toolbar-card">


        {/* Left: Filters & Controls */}
        <div className="cv-controls-group">
          {/* Status Dropdown */}
          <div className="cv-select-wrap">
            <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={false}
              options={[
                { value: "all", label: "All Status" },
                { value: "active", label: "Active Only" },
                { value: "inactive", label: "Inactive Only" },
              ]}
              value={{
                value: statusFilter,
                label:
                  statusFilter === "active"
                    ? "Active Only"
                    : statusFilter === "inactive"
                      ? "Inactive Only"
                      : "All Status",
              }}
              onChange={(opt) => setStatusFilter(opt ? opt.value : "all")}
            />
          </div>

          {/* Delivery Mode Dropdown */}
          <div className="cv-select-wrap">
            <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={false}
              options={[
                { value: "all", label: "All Delivery Modes" },
                { value: "online", label: "Online Batches" },
                { value: "offline", label: "Classroom Regular" },
              ]}
              value={{
                value: typeFilter,
                label:
                  typeFilter === "online"
                    ? "Online Batches"
                    : typeFilter === "offline"
                      ? "Classroom Regular"
                      : "All Delivery Modes",
              }}
              onChange={(opt) => setTypeFilter(opt ? opt.value : "all")}
            />
          </div>

          {/* Associated Course Filter Dropdown */}
          <div className="cv-select-wrap">
            <BookOpen size={13} className="cv-select-lead-icon cv-lead-teal" />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={true}
              options={[
                { value: "all", label: "All Courses" },
                ...courseOptions.map((cName) => ({ value: cName, label: cName })),
              ]}
              value={{
                value: courseFilter,
                label: courseFilter === "all" ? "All Courses" : courseFilter,
              }}
              onChange={(opt) => setCourseFilter(opt ? opt.value : "all")}
            />
          </div>

          {/* Website Publishing Filter Dropdown */}
          <div className="cv-select-wrap">
            <Globe size={13} className="cv-select-lead-icon cv-lead-blue" />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={false}
              options={[
                { value: "all", label: "All Web Status" },
                { value: "published", label: "Published on Web" },
                { value: "unpublished", label: "Unpublished Only" },
              ]}
              value={{
                value: webFilter,
                label:
                  webFilter === "published"
                    ? "Published on Web"
                    : webFilter === "unpublished"
                      ? "Unpublished Only"
                      : "All Web Status",
              }}
              onChange={(opt) => setWebFilter(opt ? opt.value : "all")}
            />
          </div>

          {/* Sort By Dropdown */}
          <div className="cv-select-wrap">
            <ArrowUpDown size={13} className="cv-select-lead-icon cv-lead-blue" />
            <Select
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              isSearchable={false}
              options={[
                { value: "id-desc", label: "Latest First (ID)" },
                { value: "order-asc", label: "Order (Low to High)" },
                { value: "name-asc", label: "Name (A-Z)" },
                { value: "fee-desc", label: "Fee (High to Low)" },
              ]}
              value={{
                value: sortBy,
                label:
                  sortBy === "order-asc"
                    ? "Order (Low to High)"
                    : sortBy === "name-asc"
                      ? "Name (A-Z)"
                      : sortBy === "fee-desc"
                        ? "Fee (High to Low)"
                        : "Latest First (ID)",
              }}
              onChange={(opt) => setSortBy(opt ? opt.value : "id-desc")}
            />
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
            onClick={handleRefreshBatches}
            title="Refresh batches & clear all searches and filters"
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
            placeholder="Search batch name, course, faculty, campus..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              className="cv-search-clear"
              onClick={() => setSearch("")}
              title="Clear search"
            >
              <X size={14} />
            </button>
          ) : (
            <span className="cv-search-badge">Search</span>
          )}
        </div>
      </div>

      {/* Bulk Action Bar (Visible when batches are checked) */}
      {selectedIds.length > 0 && (
        <div className="cv-bulk-banner">
          <div className="cv-bulk-info">
            <span className="cv-bulk-pill">{selectedIds.length}</span>
            <span>Batch(es) selected</span>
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
              className="cv-btn-bulk"
              onClick={handleBulkHide}
              style={{ background: "#475569", color: "#fff", borderColor: "#334155" }}
              title="Archive selected batches (safely hides associated students)"
            >
              <Archive size={14} /> Archive Selected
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

      {/* Main Table Card matching Master Student Table Design */}
      <div className="cv-table-card">
        {/* Master Top Control Bar (Red X, Green Dot, Red Dot, Record Count, Top Pagination) */}
        <div className="student-table-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>


            <span style={{ fontSize: "13.5px", fontWeight: 700, color: "#1e293b", marginLeft: "4px" }}>
              Record = <b>{filteredBatches.length}</b>
            </span>
          </div>

          {totalPages > 1 && pageSize !== "all" && (
            <div className="student-top-pagination" style={{ display: "flex", alignItems: "center", gap: "3px", flexWrap: "wrap" }}>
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

        <div className="cv-table-responsive">
          <table className="cv-modern-table cv-batches-table">
            <thead>
              <tr>
                <th className="cv-th-select">
                  <input
                    type="checkbox"
                    className="cv-checkbox"
                    checked={
                      filteredBatches.length > 0 &&
                      selectedIds.length === filteredBatches.length
                    }
                    onChange={handleSelectAll}
                    aria-label="Select all batches"
                  />
                </th>
                <th className="cv-th-sn">
                  <span className="cv-th-content" style={{ justifyContent: "center" }}>
                    SN
                  </span>
                </th>
                <th className="cv-th-package">
                  <span className="cv-th-content">
                    COURSE
                  </span>
                </th>
                <th className="cv-th-course-info">
                  <span className="cv-th-content">
                    BATCH NAME
                  </span>
                </th>
                <th className="cv-th-actions">
                  <span className="cv-th-content">
                    ACTIONS
                  </span>
                </th>

                <th className="cv-th-mode">
                  <span className="cv-th-content">
                    MODE
                  </span>
                </th>
                <th className="cv-th-year">
                  <span className="cv-th-content">
                    ACADEMIC YEAR
                  </span>
                </th>
                <th className="cv-th-students">
                  <span className="cv-th-content">
                    STUDENTS
                  </span>
                </th>
                <th className="cv-th-campus">
                  <span className="cv-th-content">
                    CENTER
                  </span>
                </th>
                <th className="cv-th-fees">
                  <span className="cv-th-content">
                    BATCH FEE
                  </span>
                </th>

                <th className="cv-th-web">
                  <span className="cv-th-content">
                    WEB STATUS
                  </span>
                </th>
                <th className="cv-th-created">
                  <span className="cv-th-content">
                    DATE & TIME
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={16} className="cv-loading-cell">
                    <div className="cv-skeleton-loader">
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                    </div>
                  </td>
                </tr>
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={16} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <Layers size={36} className="cv-empty-icon" />
                      </div>
                      <h4>No Batches Found</h4>
                      <p>Try adjusting your search keywords or filter criteria.</p>
                      {(search ||
                        statusFilter !== "all" ||
                        webFilter !== "all" ||
                        typeFilter !== "all" ||
                        courseFilter !== "all") && (
                          <button
                            type="button"
                            className="cv-btn-reset-filters"
                            onClick={handleRefreshBatches}
                          >
                            <RotateCw size={13} />
                            <span>Reset All Filters</span>
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedBatches.map((item, idx) => {
                  const isSelected = selectedIds.includes(item.ID);
                  const isActive = Number(item.status) === 1;
                  const formattedFee = formatFee(item.fees);
                  const snNumber =
                    filteredBatches.length - ((currentPage - 1) * pageSize + idx);

                  return (
                    <tr
                      key={item.ID}
                      className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                    >
                      {/* 1. Checkbox with Status Color Strip */}
                      <td className="cv-td-select" style={{ position: "relative" }}>
                        <span
                          className="cv-row-status-strip"
                          style={{
                            backgroundColor: isActive ? "#10b981" : "#ef4444",
                          }}
                          title={isActive ? "Status: Active" : "Status: Inactive"}
                        />
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectOne(item.ID)}
                          aria-label={`Select ${item.batchname}`}
                        />
                      </td>

                      {/* 2. SN Column */}
                      <td className="cv-td-sn">
                        <span className="cv-serial-no">{snNumber}</span>
                      </td>
                      {/* 5. Course */}
                      <td className="cv-td-package">
                        {resolveBatchCourseName(item) ? (
                          <span
                            className="cv-batch-name"
                            title={`Filter batches for ${resolveBatchCourseName(item)}`}
                            style={{ cursor: "pointer", whiteSpace: "nowrap" }}
                            onClick={() => setCourseFilter(resolveBatchCourseName(item))}
                          >
                            <span>{resolveBatchCourseName(item)}</span>
                          </span>
                        ) : (
                          <span className="cv-course-name" style={{ whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 6 }}>
                          </span>
                        )}
                      </td>

                      {/* 3. Batch Name & Active Sup */}
                      <td className="cv-td-course-info">
                        <span className="cv-course-name" style={{ whiteSpace: "nowrap", display: "inline-flex", alignItems: "baseline", gap: 2 }} title={item.batchname}>
                          {item.batchname}<sup
                            className={`cv-status-sup ${isActive ? "cv-sup-active" : "cv-sup-inactive"}`}
                          >
                            {isActive ? "Active" : "Inactive"}
                          </sup>
                        </span>
                      </td>

                      {/* 4. Actions Buttons - All actions preserved without changes */}
                      <td className="cv-td-actions">
                        <div className="cv-actions-row">
                          <button
                            type="button"
                            className="cv-action-btn cv-action-edit"
                            onClick={() => openEditModal(item)}
                            title="Edit batch"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-copy"
                            onClick={() => handleQuickCopyBatch(item)}
                            title="Copy / Clone this batch immediately"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-report"
                            onClick={() => handleOpenBatchReport(item, "students")}
                            title="Batch Report"
                          >
                            <FileBarChart2 size={15} />
                          </button>
                          <button
                            type="button"
                            className={`cv-action-btn ${(item.published_web || "Published").toLowerCase() === "published" ? "cv-action-web-pub" : "cv-action-web-unpub"}`}
                            onClick={() => handleToggleWebPublish(item)}
                            title={(item.published_web || "Published").toLowerCase() === "published" ? "Published on Web (Click to Unpublish)" : "Unpublished (Click to Publish on Web)"}
                          >
                            <Globe size={14} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-hide"
                            onClick={() => handleHideSingleBatch(item)}
                            title="Archive batch (safely hides enrolled students)"
                          >
                            <Archive size={14} />
                          </button>
                        </div>
                      </td>



                      {/* 6. Delivery Mode */}
                      <td className="cv-td-mode">
                        <span style={{ whiteSpace: "nowrap", fontWeight: 600, color: "#475569", fontSize: "12px" }}>
                          {item.batch_type || "Classroom"}
                        </span>
                      </td>

                      {/* 7. Session / Year */}
                      <td className="cv-td-year">
                        <span style={{ whiteSpace: "nowrap", fontWeight: 600, color: "#475569", fontSize: "12px" }}>
                          {item.year || "—"}
                        </span>
                      </td>

                      {/* 8. Students Enrolled */}
                      <td className="cv-td-students">
                        <span
                          className="cv-meta-classes-pill"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenBatchReport(item, "students");
                          }}
                          title="Click to view enrolled students"
                          style={{ whiteSpace: "nowrap", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, fontSize: "12px" }}
                        >
                          <Users size={13} />
                          <span>{item.student_count || 0}</span>
                        </span>
                      </td>





                      {/* 11. Centre Campus */}
                      <td className="cv-td-campus">
                        <div className="cv-campus-row" style={{ whiteSpace: "nowrap", fontSize: "12.5px", display: "flex", justifyContent: "flex-start", alignItems: "center" }} title="Centre Campus">
                          <Building size={13} className="cv-campus-icon" />
                          <span>{item.center_name || "Head Office"}</span>
                        </div>
                      </td>

                      {/* 12. Batch Fee */}
                      <td className="cv-td-fees">
                        <div style={{ display: "flex", justifyContent: "flex-start", alignItems: "center" }}>
                          {formattedFee ? (
                            <div className="cv-fee-badge-paid" style={{ whiteSpace: "nowrap", fontSize: "12.5px" }}>
                              <Tag size={13} className="cv-fee-icon-paid" />
                              <span>{formattedFee}</span>
                            </div>
                          ) : (
                            <div className="cv-fee-badge-free" style={{ whiteSpace: "nowrap", fontSize: "12.5px" }}>
                              <Tag size={13} className="cv-fee-icon-free" />
                              <span>Free / Not Set</span>
                            </div>
                          )}
                        </div>
                      </td>



                      {/* 14. Web Status Toggle */}
                      <td className="cv-td-web">
                        <button
                          type="button"
                          className={`cv-web-publish-badge ${(item.published_web || "Published").toLowerCase() === "published" ? "published" : "unpublished"}`}
                          onClick={() => handleToggleWebPublish(item)}
                          title={`Click to ${(item.published_web || "Published").toLowerCase() === "published" ? "Unpublish from" : "Publish on"} Website`}
                          style={{ whiteSpace: "nowrap" }}
                        >
                          <span className="cv-web-dot" />
                          <Globe size={11.5} className="cv-web-globe-icon" />
                          <span>{(item.published_web || "Published").toLowerCase() === "published" ? "Published" : "Unpublished"}</span>
                        </button>
                      </td>

                      {/* 15. Date & Time */}
                      <td className="cv-td-created">
                        <div className="cv-date-badge" style={{ whiteSpace: "nowrap", justifyContent: "flex-start" }}>
                          <Clock size={12} className="cv-date-icon cv-date-icon-colored" />
                          <span>{formatDateTime(item.createdon || item.created_at || item.start_date)}</span>
                        </div>
                      </td>


                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer / Pagination */}
        {!loading && filteredBatches.length > 0 && (
          <div className="cv-table-footer">
            <div className="cv-footer-left">
              <span>
                Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                <b>
                  {Math.min(currentPage * pageSize, filteredBatches.length)}
                </b>{" "}
                of <b>{filteredBatches.length}</b> batches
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
                  value={{ value: pageSize, label: String(pageSize) }}
                  onChange={(opt) => {
                    if (opt) {
                      setPageSize(Number(opt.value));
                      setCurrentPage(1);
                    }
                  }}
                />
              </div>
            </div>

            <div className="cv-pagination-nav">
              <button
                type="button"
                className="cv-page-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft size={16} />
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
                    <div key={p} style={{ display: "inline-flex", alignItems: "center" }}>
                      {prev && p - prev > 1 && (
                        <span className="cv-page-ellipsis">...</span>
                      )}
                      <button
                        type="button"
                        className={`cv-page-btn ${currentPage === p ? "cv-page-btn-active" : ""
                          }`}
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
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* Batch Students Details& Financial Audit Modal                 */}
      {/* ================================================================ */}
      {showReportModal && (
        <div
          className="batch-report-overlay"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="batch-report-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="batch-report-header">
              <div className="batch-report-header-left">
                <div className="batch-report-header-icon">
                  <Layers size={22} />
                </div>
                <div>
                  <h3 className="batch-report-header-title">
                    <span>{reportBatch?.batchname || "Batch Report"}</span>
                    <span className="batch-report-header-tag">
                      ID #{reportBatch?.ID}
                    </span>
                  </h3>
                  <div className="batch-report-header-meta">
                    <span>
                      {reportBatch?.package ||
                        reportData?.batch?.coursename ||
                        "Design Foundation"}
                    </span>
                    <span>•</span>
                    <span>{reportBatch?.center_name || "All Campuses"}</span>
                    <span>•</span>
                    <span>Mentor: {reportBatch?.faculty || "Faculty Assigned"}</span>
                    <span>•</span>
                    <span className="batch-report-header-tag">
                      {reportBatch?.year || "2026-27"}
                    </span>
                  </div>
                  {Boolean(reportBatch?.description || reportData?.batch?.description) && (
                    <p style={{ margin: "5px 0 0 0", fontSize: "12.5px", color: "#475569", lineHeight: 1.4, maxWidth: "600px" }}>
                      {reportBatch?.description || reportData?.batch?.description}
                    </p>
                  )}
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
              {/* Executive KPI Cards Grid */}
              <div className="batch-report-kpi-grid">
                {/* 1. Enrolled Students */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "students" ? "batch-report-kpi-card-active" : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("students");
                    setReportFeeFilter("all");
                  }}
                  title="Click to view enrolled students list"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Enrolled Students</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-blue">
                      <Users size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value">
                    {reportLoading
                      ? "..."
                      : reportData?.stats?.totalStudents ??
                      (reportBatch?.student_count || 0)}
                  </div>
                  <div className="batch-kpi-sub">
                    {reportData?.stats ? (
                      <span>
                        <b>{reportData.stats.paidCount}</b> cleared,{" "}
                        <b>{reportData.stats.partialCount}</b> partial,{" "}
                        <b>{reportData.stats.unpaidCount}</b> unpaid
                      </span>
                    ) : (
                      "Active batch enrollment"
                    )}
                  </div>
                </div>

                {/* 2. Classes Conducted & Student Attendance */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "classes" ? "batch-report-kpi-card-active" : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("classes");
                    setClassFilter("all");
                  }}
                  title="Click to view classes conducted and student attendance"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Classes Conducted</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-indigo">
                      <Video size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value" style={{ color: "#4f46e5" }}>
                    {reportLoading
                      ? "..."
                      : (reportData?.classesStats?.classesTaken ?? 0)}
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: 500,
                        color: "#64748b",
                        marginLeft: "5px",
                      }}
                    >
                      / {reportData?.classesStats?.totalClasses ?? 0}
                    </span>
                  </div>
                  <div className="batch-kpi-sub">
                    {reportLoading ? (
                      "Loading class data..."
                    ) : (
                      <span>
                        Avg. <b>{reportData?.classesStats?.avgAttendancePerClass ?? 0}</b> present (
                        <b>{reportData?.classesStats?.overallAttendanceRate ?? 0}%</b> rate)
                      </span>
                    )}
                  </div>
                </div>

                {/* 3. Total Expected Fees */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "fees" ? "batch-report-kpi-card-active" : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("fees");
                    setReportFeeFilter("all");
                  }}
                  title="Click to view fee & dues ledger"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Total Expected Fee</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-purple">
                      <Banknote size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value">
                    ₹
                    {reportLoading
                      ? "..."
                      : formatCurrency(
                        reportData?.stats?.totalExpected ??
                        reportBatch?.total_expected ??
                        0
                      )}
                  </div>
                  <div className="batch-kpi-sub">Cumulative fees billed</div>
                </div>

                {/* 4. Total Fees Received */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "payments" ? "batch-report-kpi-card-active" : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("payments");
                  }}
                  title="Click to view payment receipts & transactions"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Fees Received</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-green">
                      <CheckCircle2 size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value" style={{ color: "#059669" }}>
                    ₹
                    {reportLoading
                      ? "..."
                      : formatCurrency(
                        reportData?.stats?.totalReceived ??
                        reportBatch?.total_received ??
                        0
                      )}
                  </div>
                  <div className="batch-kpi-sub">
                    {reportData?.stats?.collectionRate ?? 0}% collection rate
                  </div>
                </div>

                {/* 5. Total Outstanding Balance */}
                <div
                  className={`batch-report-kpi-card ${reportTab === "fees" && reportFeeFilter !== "all"
                    ? "batch-report-kpi-card-active"
                    : ""
                    }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("fees");
                    if ((reportData?.stats?.partialCount || 0) > 0) {
                      setReportFeeFilter("partial");
                    } else if ((reportData?.stats?.unpaidCount || 0) > 0) {
                      setReportFeeFilter("unpaid");
                    } else {
                      setReportFeeFilter("all");
                    }
                  }}
                  title="Click to filter students with outstanding dues"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Outstanding Dues</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-red">
                      <AlertCircle size={16} />
                    </div>
                  </div>
                  <div
                    className="batch-kpi-value"
                    style={{
                      color:
                        (reportData?.stats?.totalOutstanding ?? 0) > 0
                          ? "#e11d48"
                          : "#059669",
                    }}
                  >
                    ₹
                    {reportLoading
                      ? "..."
                      : formatCurrency(
                        reportData?.stats?.totalOutstanding ?? 0
                      )}
                  </div>
                  <div className="batch-kpi-sub">
                    {(reportData?.stats?.totalOutstanding ?? 0) > 0
                      ? `Pending from ${(reportData?.stats?.partialCount || 0) +
                      (reportData?.stats?.unpaidCount || 0)
                      } student(s) (${reportData?.stats?.partialCount || 0} Partial, ${reportData?.stats?.unpaidCount || 0} Unpaid)`
                      : "All dues fully cleared ✓"}
                  </div>
                </div>
              </div>

              {/* Collection Progress Card */}
              {reportData?.stats && (
                <div
                  className="batch-report-progress-card"
                  style={{ cursor: "pointer" }}
                  onClick={() => setReportTab("payments")}
                  title="Click to view payment receipts"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-progress-header">
                    <span>Fee Recovery &amp; Collection Progress</span>
                    <span>
                      <b>₹{formatCurrency(reportData.stats.totalReceived)}</b> of
                      ₹{formatCurrency(reportData.stats.totalExpected)} (
                      {reportData.stats.collectionRate}%)
                    </span>
                  </div>
                  <div className="batch-progress-track">
                    <div
                      className="batch-progress-fill"
                      style={{
                        width: `${Math.min(100, reportData.stats.collectionRate)}%`,
                        background:
                          reportData.stats.collectionRate >= 75
                            ? "linear-gradient(90deg, #10b981 0%, #059669 100%)"
                            : reportData.stats.collectionRate >= 40
                              ? "linear-gradient(90deg, #f59e0b 0%, #d97706 100%)"
                              : "linear-gradient(90deg, #ef4444 0%, #dc2626 100%)",
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Tabs & Search Toolbar */}
              <div className="batch-report-controls">
                <div className="batch-report-tabs">
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "students" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("students")}
                  >
                    <Users size={14} />
                    <span>Enrolled Students</span>
                    <span className="batch-tab-count-badge">
                      {reportData?.students?.length || 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "classes" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("classes")}
                  >
                    <Video size={14} />
                    <span>Classes &amp; Attendance</span>
                    <span
                      className="batch-tab-count-badge"
                      style={{ background: "#e0e7ff", color: "#3730a3" }}
                    >
                      {reportData?.classesStats?.classesTaken ??
                        (reportData?.classes?.length || 0)}{" "}
                      Taken
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "fees" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("fees")}
                  >
                    <Receipt size={14} />
                    <span>Fee &amp; Dues Ledger</span>
                    {(reportData?.stats?.totalOutstanding || 0) > 0 && (
                      <span
                        className="batch-tab-count-badge"
                        style={{ background: "#fee2e2", color: "#b91c1c" }}
                      >
                        {(reportData?.stats?.partialCount || 0) +
                          (reportData?.stats?.unpaidCount || 0)}{" "}
                        Dues
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className={`batch-tab-btn ${reportTab === "payments" ? "batch-tab-btn-active" : ""
                      }`}
                    onClick={() => setReportTab("payments")}
                  >
                    <Wallet size={14} />
                    <span>Payment Receipts</span>
                    <span className="batch-tab-count-badge">
                      {reportData?.recentPayments?.length || 0}
                    </span>
                  </button>
                </div>

                <div className="batch-report-actions-right">
                  <div className="batch-search-box">
                    <Search size={14} className="batch-search-icon" />
                    <input
                      type="text"
                      className="batch-search-input"
                      placeholder={
                        reportTab === "classes"
                          ? "Search class topic, mentor, date, status..."
                          : "Search student, email, phone..."
                      }
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="batch-btn-tool"
                    onClick={handleExportCSV}
                    title={
                      reportTab === "classes"
                        ? "Export classes & attendance list as CSV"
                        : "Export student fee ledger as CSV"
                    }
                  >
                    <FileSpreadsheet size={13} style={{ color: "#16a34a" }} />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    className="batch-btn-tool"
                    onClick={handlePrintReport}
                    title="Print report"
                  >
                    <Printer size={13} />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              {/* Status Filter Chips */}
              {reportTab === "classes" ? (
                <div className="batch-status-filters">
                  <span
                    style={{
                      fontSize: "12px",
                      color: "#64748b",
                      fontWeight: 600,
                    }}
                  >
                    Filter:
                  </span>
                  <button
                    type="button"
                    className={`batch-filter-chip ${classFilter === "all" ? "batch-filter-chip-active" : ""
                      }`}
                    onClick={() => setClassFilter("all")}
                  >
                    All Classes ({reportData?.classes?.length || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${classFilter === "taken" ? "batch-filter-chip-active" : ""
                      }`}
                    onClick={() => setClassFilter("taken")}
                  >
                    Classes Taken / Conducted (
                    {reportData?.classesStats?.classesTaken ??
                      (reportData?.classes?.filter((c) => c.is_taken).length || 0)}
                    )
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${classFilter === "upcoming" ? "batch-filter-chip-active" : ""
                      }`}
                    onClick={() => setClassFilter("upcoming")}
                  >
                    Upcoming Scheduled (
                    {reportData?.classes?.filter((c) => !c.is_taken).length || 0}
                    )
                  </button>
                </div>
              ) : reportTab !== "payments" ? (
                <div className="batch-status-filters">
                  <span
                    style={{
                      fontSize: "12px",
                      color: "#64748b",
                      fontWeight: 600,
                    }}
                  >
                    Filter:
                  </span>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "all" ? "batch-filter-chip-active" : ""
                      }`}
                    onClick={() => setReportFeeFilter("all")}
                  >
                    All Students ({reportData?.students?.length || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "paid" ? "batch-filter-chip-active" : ""
                      }`}
                    onClick={() => setReportFeeFilter("paid")}
                  >
                    Fully Paid ({reportData?.stats?.paidCount || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "partial"
                      ? "batch-filter-chip-active"
                      : ""
                      }`}
                    onClick={() => setReportFeeFilter("partial")}
                  >
                    Partial Dues ({reportData?.stats?.partialCount || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${reportFeeFilter === "unpaid"
                      ? "batch-filter-chip-active"
                      : ""
                      }`}
                    onClick={() => setReportFeeFilter("unpaid")}
                  >
                    Pending / Unpaid ({reportData?.stats?.unpaidCount || 0})
                  </button>
                </div>
              ) : null}

              {/* Main Content Area */}
              {reportLoading ? (
                <div
                  style={{
                    padding: "40px 20px",
                    textAlign: "center",
                    color: "#64748b",
                  }}
                >
                  <RotateCw
                    size={24}
                    className="cv-spinning"
                    style={{ margin: "0 auto 10px" }}
                  />
                  <p>Loading batch report and student fee ledger...</p>
                </div>
              ) : reportTab === "classes" ? (
                /* Tab: Classes & Student Attendance */
                <div>
                  {/* Classes Summary Ribbon */}
                  <div className="batch-classes-summary-bar">
                    <div
                      className={`batch-class-stat-item ${classFilter === "all" ? "batch-class-stat-item-active" : ""}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setClassFilter("all")}
                      title="Click to view all classes"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon">
                        <Video size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Classes Conducted</div>
                        <div className="batch-class-stat-val">
                          {reportData?.classesStats?.classesTaken || 0}{" "}
                          <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
                            of {reportData?.classesStats?.totalClasses || reportData?.classes?.length || 0} Total
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${classFilter === "taken" ? "batch-class-stat-item-active" : ""}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setClassFilter("taken")}
                      title="Click to filter conducted classes with attendance"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon" style={{ color: "#059669" }}>
                        <UserCheck size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Avg. Present Per Class</div>
                        <div className="batch-class-stat-val" style={{ color: "#059669" }}>
                          {reportData?.classesStats?.avgAttendancePerClass ?? 0}{" "}
                          <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
                            / {reportData?.classesStats?.totalEnrolledStudents || reportData?.students?.length || 0} Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${classFilter === "taken" ? "batch-class-stat-item-active" : ""}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setClassFilter("taken")}
                      title="Click to view overall attendance rate"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon" style={{ color: "#7c3aed" }}>
                        <CalendarCheck size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Overall Attendance Rate</div>
                        <div className="batch-class-stat-val" style={{ color: "#7c3aed" }}>
                          {reportData?.classesStats?.overallAttendanceRate ?? 0}%
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setReportTab("students");
                        setReportFeeFilter("all");
                      }}
                      title="Click to switch to enrolled students list"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon" style={{ color: "#0284c7" }}>
                        <Users size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Total Enrolled in Batch</div>
                        <div className="batch-class-stat-val" style={{ color: "#0284c7" }}>
                          {reportData?.classesStats?.totalEnrolledStudents || reportData?.students?.length || 0} Students
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Classes & Attendance Table */}
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Class / Topic</th>
                          <th>Schedule &amp; Date</th>
                          <th>Faculty / Mentor</th>
                          <th>Status</th>
                          <th style={{ minWidth: "170px" }}>Students Present</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredClasses.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              style={{
                                textAlign: "center",
                                padding: "35px",
                                color: "#94a3b8",
                              }}
                            >
                              <Video
                                size={32}
                                style={{ margin: "0 auto 10px", opacity: 0.4 }}
                              />
                              <p style={{ margin: 0, fontWeight: 600 }}>
                                No classes found for this batch under current filter.
                              </p>
                            </td>
                          </tr>
                        ) : (
                          modalFilteredClasses.map((c) => {
                            const isLive = String(c.classstatus || "").toLowerCase() === "live";
                            const isCompleted = c.is_taken || String(c.classstatus || "").toLowerCase() === "completed";
                            const totalEnrolled = c.total_enrolled || reportData?.students?.length || 0;
                            const presentCount = c.present_count || 0;
                            const rate = c.attendance_rate ?? (totalEnrolled > 0 ? Math.round((presentCount / totalEnrolled) * 100) : 0);

                            const badgeClass =
                              rate >= 75
                                ? "batch-present-high"
                                : rate >= 50
                                  ? "batch-present-mid"
                                  : rate > 0
                                    ? "batch-present-low"
                                    : "batch-present-zero";

                            return (
                              <tr key={c.ID}>
                                <td>
                                  <div className="batch-class-title-col">
                                    <div className="batch-class-name">
                                      {c.classname || `Class #${c.ID}`}
                                    </div>
                                    <div className="batch-class-meta-sub">
                                      <span style={{ fontFamily: "monospace", color: "#64748b" }}>
                                        ID: {c.ID}
                                      </span>
                                      {c.topic && <span>• Topic: {c.topic}</span>}
                                    </div>
                                  </div>
                                </td>

                                <td>
                                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                                    <span style={{ fontSize: "12.5px", fontWeight: 600, color: "#1e293b" }}>
                                      {c.class_date || (c.startdate ? String(c.startdate).split("T")[0] : "—")}
                                    </span>
                                    {(c.sessiontime || c.time) && (
                                      <span style={{ fontSize: "11px", color: "#64748b" }}>
                                        {c.sessiontime || c.time}
                                      </span>
                                    )}
                                  </div>
                                </td>

                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                    <div
                                      style={{
                                        width: "24px",
                                        height: "24px",
                                        borderRadius: "50%",
                                        background: "#f1f5f9",
                                        color: "#475569",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        fontSize: "10.5px",
                                        fontWeight: 700,
                                      }}
                                    >
                                      {getInitials(c.faculty || "Faculty")}
                                    </div>
                                    <span style={{ fontSize: "12.5px", fontWeight: 500, color: "#334155" }}>
                                      {c.faculty || "Not Assigned"}
                                    </span>
                                  </div>
                                </td>

                                <td>
                                  {isLive ? (
                                    <span className="batch-class-status-pill batch-class-live">
                                      <span
                                        style={{
                                          width: "6px",
                                          height: "6px",
                                          borderRadius: "50%",
                                          backgroundColor: "#e11d48",
                                          display: "inline-block",
                                        }}
                                      />
                                      Live Now
                                    </span>
                                  ) : isCompleted ? (
                                    <span className="batch-class-status-pill batch-class-completed">
                                      <Check size={11} /> Conducted / Taken
                                    </span>
                                  ) : (
                                    <span className="batch-class-status-pill batch-class-upcoming">
                                      <Clock size={11} /> Scheduled
                                    </span>
                                  )}
                                </td>

                                <td>
                                  {isCompleted ? (
                                    <div className="batch-present-chip">
                                      <div className={`batch-present-pill-badge ${badgeClass}`}>
                                        <UserCheck size={12} />
                                        <span>
                                          <strong>{presentCount}</strong> / {totalEnrolled} Present
                                        </span>
                                      </div>
                                      <div className="batch-present-subtext">
                                        <span>{rate}% attendance</span>
                                        {c.absent_count > 0 && (
                                          <span style={{ color: "#ef4444" }}>
                                            {" "}• {c.absent_count} absent
                                          </span>
                                        )}
                                      </div>
                                      <div className="batch-att-bar-track" style={{ width: "100%", maxWidth: "140px" }}>
                                        <div
                                          className="batch-att-bar-fill"
                                          style={{
                                            width: `${rate}%`,
                                            backgroundColor:
                                              rate >= 75
                                                ? "#10b981"
                                                : rate >= 50
                                                  ? "#f59e0b"
                                                  : "#ef4444",
                                          }}
                                        />
                                      </div>
                                    </div>
                                  ) : (
                                    <span style={{ color: "#94a3b8", fontSize: "12px", fontStyle: "italic" }}>
                                      Not conducted yet
                                    </span>
                                  )}
                                </td>

                                <td>
                                  <button
                                    type="button"
                                    className="batch-btn-roster"
                                    onClick={() => handleOpenClassAttendance(c)}
                                    title="View student attendance list for this class"
                                  >
                                    <Trash2Icon size={12} />
                                    <span>
                                      Attendance Roster ({presentCount})
                                    </span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : reportTab === "payments" ? (
                /* Tab 3: Payment Receipts Table */
                <div>
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th style={{ minWidth: "140px" }}>Receipt ID</th>
                          <th style={{ minWidth: "200px" }}>Student Name</th>
                          <th style={{ minWidth: "120px" }}>Payment Date</th>
                          <th style={{ minWidth: "110px" }}>Mode</th>
                          <th style={{ minWidth: "120px" }}>Amount Paid</th>
                          <th style={{ minWidth: "110px" }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {!reportData?.recentPayments ||
                          reportData.recentPayments.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              style={{
                                textAlign: "center",
                                padding: "30px",
                                color: "#94a3b8",
                              }}
                            >
                              No individual payment transactions logged for this batch yet.
                            </td>
                          </tr>
                        ) : (
                          reportData.recentPayments.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <span
                                  style={{
                                    fontWeight: 700,
                                    color: "#2563eb",
                                    fontFamily: "monospace",
                                  }}
                                >
                                  {p.transaction_id || `REC-${p.id}`}
                                </span>
                              </td>
                              <td>
                                <div
                                  style={{ fontWeight: 600, color: "#1e293b" }}
                                >
                                  {p.student_name}
                                </div>
                                <div
                                  style={{ fontSize: "11px", color: "#64748b" }}
                                >
                                  {p.student_email}
                                </div>
                              </td>
                              <td>
                                {p.payment_date
                                  ? String(p.payment_date).split("T")[0]
                                  : "—"}
                              </td>
                              <td>
                                <span
                                  className="cv-meta-pill"
                                  style={{
                                    background: "#f1f5f9",
                                    color: "#475569",
                                  }}
                                >
                                  {p.payment_mode || "Online"}
                                </span>
                              </td>
                              <td>
                                <span className="batch-amount-paid">
                                  ₹{formatCurrency(p.payment_amount)}
                                </span>
                              </td>
                              <td>
                                <span className="batch-status-badge batch-status-paid">
                                  <Check size={11} /> {p.status || "Success"}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* Tab 1 & 2: Students & Fee Breakdown Table */
                <div>
                  {/* Students Summary Ribbon (matching Classes Summary Ribbon) */}
                  <div className="batch-classes-summary-bar">
                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "all" ? "batch-class-stat-item-active" : ""}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("all")}
                      title="Click to view all enrolled students"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon" style={{ color: "#2563eb" }}>
                        <Users size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Total Enrolled</div>
                        <div className="batch-class-stat-val">
                          {reportData?.students?.length || 0}{" "}
                          <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
                            Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "paid" ? "batch-class-stat-item-active" : ""}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("paid")}
                      title="Click to filter fully paid students"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon" style={{ color: "#059669" }}>
                        <UserCheck size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Fully Paid</div>
                        <div className="batch-class-stat-val" style={{ color: "#059669" }}>
                          {reportData?.stats?.paidCount || 0}{" "}
                          <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
                            Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "partial" ? "batch-class-stat-item-active" : ""}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("partial")}
                      title="Click to filter students with partial dues"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon" style={{ color: "#f59e0b" }}>
                        <Clock size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Partial Dues</div>
                        <div className="batch-class-stat-val" style={{ color: "#f59e0b" }}>
                          {reportData?.stats?.partialCount || 0}{" "}
                          <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
                            Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${reportFeeFilter === "unpaid" ? "batch-class-stat-item-active" : ""}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("unpaid")}
                      title="Click to filter students with pending/unpaid dues"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="batch-class-stat-icon" style={{ color: "#e11d48" }}>
                        <AlertCircle size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Pending / Unpaid</div>
                        <div className="batch-class-stat-val" style={{ color: "#e11d48" }}>
                          {reportData?.stats?.unpaidCount || 0}{" "}
                          <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
                            Students
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Enrolled Students Table */}
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th style={{ minWidth: "210px" }}>Student Information</th>
                          <th style={{ minWidth: "170px" }}>Contact &amp; Location</th>
                          <th style={{ minWidth: "160px" }}>Classes Attended</th>
                          <th style={{ minWidth: "120px" }}>Admission Date</th>
                          <th style={{ minWidth: "120px" }}>Total Net Fee</th>
                          <th style={{ minWidth: "120px" }}>Fees Paid</th>
                          <th style={{ minWidth: "130px" }}>Outstanding Due</th>
                          <th style={{ minWidth: "110px" }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredStudents.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              style={{
                                textAlign: "center",
                                padding: "35px",
                                color: "#94a3b8",
                              }}
                            >
                              <Users
                                size={32}
                                style={{ margin: "0 auto 10px", opacity: 0.4 }}
                              />
                              <p style={{ margin: 0, fontWeight: 600 }}>
                                No students found matching your filter criteria.
                              </p>
                            </td>
                          </tr>
                        ) : (
                          modalFilteredStudents.map((st) => {
                            const initials = getInitials(st.name);
                            const avStyle = getAvatarStyle(st.name, st.ID);
                            const isPaid = st.computedStatus === "Paid";
                            const isPartial = st.computedStatus === "Partial";

                            return (
                              <tr key={st.ID}>
                                <td>
                                  <div className="batch-student-col">
                                    <div
                                      className="batch-student-avatar"
                                      style={{
                                        backgroundColor: avStyle.bg,
                                        color: avStyle.color,
                                        borderColor: avStyle.border,
                                      }}
                                    >
                                      {initials}
                                    </div>
                                    <div>
                                      <div className="batch-student-name">
                                        {st.name}
                                      </div>
                                      <div className="batch-student-id-sub">
                                        ID: {st.student_id || `#${st.ID}`}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                <td>
                                  <div className="batch-contact-stack">
                                    {st.contact && (
                                      <div
                                        className="batch-contact-row"
                                        title="Phone number"
                                      >
                                        <Phone
                                          size={11}
                                          style={{ color: "#3b82f6" }}
                                        />
                                        <span>{st.contact}</span>
                                      </div>
                                    )}
                                    {st.email && (
                                      <div
                                        className="batch-contact-row"
                                        title="Email address"
                                      >
                                        <Mail
                                          size={11}
                                          style={{ color: "#8b5cf6" }}
                                        />
                                        <span>{st.email}</span>
                                      </div>
                                    )}
                                    {(st.city || st.branchname) && (
                                      <div
                                        className="batch-contact-row"
                                        title="Campus / City"
                                        style={{
                                          fontSize: "11px",
                                          color: "#94a3b8",
                                        }}
                                      >
                                        <span>
                                          {st.branchname
                                            ? `${st.branchname} Campus`
                                            : st.city}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </td>

                                <td>
                                  <div className="batch-attendance-cell">
                                    <div className="batch-att-numbers">
                                      <span className="batch-att-count">
                                        <strong>{st.classes_attended ?? 0}</strong> /{" "}
                                        {st.total_classes_taken ??
                                          (reportData?.classesStats?.classesTaken || 0)}
                                      </span>
                                      <span
                                        className={`batch-att-rate-badge ${(st.attendance_rate ?? 0) >= 75
                                          ? "batch-att-green"
                                          : (st.attendance_rate ?? 0) >= 50
                                            ? "batch-att-amber"
                                            : "batch-att-red"
                                          }`}
                                      >
                                        {st.attendance_rate ?? 0}%
                                      </span>
                                    </div>
                                    <div className="batch-att-bar-track">
                                      <div
                                        className="batch-att-bar-fill"
                                        style={{
                                          width: `${st.attendance_rate ?? 0}%`,
                                          backgroundColor:
                                            (st.attendance_rate ?? 0) >= 75
                                              ? "#10b981"
                                              : (st.attendance_rate ?? 0) >= 50
                                                ? "#f59e0b"
                                                : "#ef4444",
                                        }}
                                      />
                                    </div>
                                  </div>
                                </td>

                                <td>
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      color: "#64748b",
                                    }}
                                  >
                                    {st.admission_date
                                      ? String(st.admission_date).split("T")[0]
                                      : "—"}
                                  </span>
                                </td>

                                <td>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#1e293b",
                                    }}
                                  >
                                    ₹{formatCurrency(st.net_fee || st.total_fee)}
                                  </span>
                                </td>

                                <td>
                                  <span className="batch-amount-paid">
                                    ₹{formatCurrency(st.paid_amount)}
                                  </span>
                                </td>

                                <td>
                                  {st.outstanding > 0 ? (
                                    <span className="batch-amount-due">
                                      ₹{formatCurrency(st.outstanding)}
                                    </span>
                                  ) : (
                                    <span className="batch-amount-cleared">
                                      ₹0 (Nil)
                                    </span>
                                  )}
                                </td>

                                <td>
                                  {isPaid ? (
                                    <span className="batch-status-badge batch-status-paid">
                                      <Check size={11} /> Fully Paid
                                    </span>
                                  ) : isPartial ? (
                                    <span className="batch-status-badge batch-status-partial">
                                      <Clock size={11} /> Partial
                                    </span>
                                  ) : (
                                    <span className="batch-status-badge batch-status-unpaid">
                                      <AlertCircle size={11} /> Pending
                                    </span>
                                  )}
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
            </div>

            {/* Modal Footer */}
            <div className="batch-report-footer">
              <div className="batch-report-footer-info">
                {reportTab === "classes" ? (
                  <>
                    Showing {modalFilteredClasses.length} of {reportData?.classes?.length || 0} classes •{" "}
                    <strong>{reportData?.classesStats?.classesTaken || 0}</strong> classes conducted/taken with{" "}
                    <strong>{reportData?.classesStats?.avgAttendancePerClass || 0}</strong> avg. students present per class
                  </>
                ) : (
                  <>
                    Showing {modalFilteredStudents.length} of{" "}
                    {reportData?.students?.length || 0} students enrolled in this batch
                  </>
                )}
              </div>
              <div className="batch-report-footer-actions">
                <button
                  type="button"
                  className="cv-btn-modal-cancel"
                  onClick={() => setShowReportModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Class Attendance Roster Modal */}
      {selectedClassAttendance && (
        <div
          className="batch-roster-backdrop"
          onClick={() => {
            if (!savingClassAttendance) setSelectedClassAttendance(null);
          }}
        >
          <div
            className="batch-roster-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="batch-roster-header">
              <div>
                <h4 className="batch-roster-header-title">
                  <Video size={16} style={{ color: "#4f46e5" }} />
                  <span>
                    Class Attendance: {selectedClassAttendance.classname || `Class #${selectedClassAttendance.ID}`}
                  </span>
                </h4>
                <div className="batch-roster-header-meta">
                  <span>
                    <strong>Date:</strong>{" "}
                    {selectedClassAttendance.class_date ||
                      (selectedClassAttendance.startdate
                        ? String(selectedClassAttendance.startdate).split("T")[0]
                        : "—")}
                  </span>
                  <span>•</span>
                  <span>
                    <strong>Faculty:</strong>{" "}
                    {selectedClassAttendance.faculty || reportBatch?.faculty || "Faculty Lead"}
                  </span>
                  <span>•</span>
                  <span>
                    <strong>Batch:</strong> {reportBatch?.batchname}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setSelectedClassAttendance(null)}
                title="Close roster"
                disabled={savingClassAttendance}
              >
                <X size={18} />
              </button>
            </div>

            <div className="batch-roster-body">
              {/* Toolbar */}
              <div className="batch-roster-toolbar">
                <div className="batch-search-box" style={{ maxWidth: "260px" }}>
                  <Search size={13} className="batch-search-icon" />
                  <input
                    type="text"
                    className="batch-search-input"
                    placeholder="Search enrolled student..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                  />
                </div>

                <div className="batch-roster-btn-group">
                  {isEditingClassAttendance ? (
                    <>
                      <button
                        type="button"
                        className="batch-roster-btn-toggle"
                        onClick={() => handleMarkAllClassStatus("Present")}
                        title="Mark all students as Present"
                      >
                        <UserCheck size={12} style={{ color: "#16a34a" }} />
                        <span>All Present</span>
                      </button>
                      <button
                        type="button"
                        className="batch-roster-btn-toggle"
                        onClick={() => handleMarkAllClassStatus("Absent")}
                        title="Mark all students as Absent"
                      >
                        <UserX size={12} style={{ color: "#dc2626" }} />
                        <span>All Absent</span>
                      </button>
                      <button
                        type="button"
                        className="batch-roster-btn-toggle batch-roster-btn-save"
                        onClick={handleSaveClassAttendance}
                        disabled={savingClassAttendance}
                      >
                        {savingClassAttendance ? (
                          <>
                            <RotateCw size={12} className="cv-spinning" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <Check size={12} />
                            <span>Save Attendance</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="cv-btn-modal-cancel"
                        style={{ padding: "6px 10px", fontSize: "12px" }}
                        onClick={() => setIsEditingClassAttendance(false)}
                        disabled={savingClassAttendance}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="batch-roster-btn-toggle batch-roster-btn-edit"
                      onClick={() => setIsEditingClassAttendance(true)}
                    >
                      <Pencil size={12} />
                      <span>Edit Attendance</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Roster Table */}
              <div className="batch-table-wrap">
                <table className="batch-inner-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Contact</th>
                      <th style={{ width: "180px" }}>Attendance Status</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalFilteredRoster.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          style={{
                            textAlign: "center",
                            padding: "25px",
                            color: "#94a3b8",
                          }}
                        >
                          No students in roster match query.
                        </td>
                      </tr>
                    ) : (
                      modalFilteredRoster.map((r, idx) => {
                        const statusLower = (r.status || "unmarked").toLowerCase();
                        const isPresent = statusLower === "present";
                        const isLate = statusLower === "late";
                        const isAbsent = statusLower === "absent";

                        return (
                          <tr key={r.student_id || idx}>
                            <td style={{ color: "#94a3b8", fontSize: "12px" }}>
                              {idx + 1}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "13px" }}>
                                {r.name}
                              </div>
                              <div style={{ fontSize: "11px", color: "#64748b" }}>
                                {r.student_code || `#${r.student_id}`}
                              </div>
                            </td>
                            <td>
                              <div style={{ fontSize: "12px", color: "#475569" }}>
                                {r.contact || "—"}
                              </div>
                              <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                                {r.email || ""}
                              </div>
                            </td>
                            <td>
                              {isEditingClassAttendance ? (
                                <div className="batch-roster-status-selector">
                                  <button
                                    type="button"
                                    className={`batch-roster-choice-btn batch-roster-choice-present ${isPresent ? "active" : ""
                                      }`}
                                    onClick={() => handleUpdateStudentStatus(r.student_id, "Present")}
                                  >
                                    Present
                                  </button>
                                  <button
                                    type="button"
                                    className={`batch-roster-choice-btn batch-roster-choice-late ${isLate ? "active" : ""
                                      }`}
                                    onClick={() => handleUpdateStudentStatus(r.student_id, "Late")}
                                  >
                                    Late
                                  </button>
                                  <button
                                    type="button"
                                    className={`batch-roster-choice-btn batch-roster-choice-absent ${isAbsent ? "active" : ""
                                      }`}
                                    onClick={() => handleUpdateStudentStatus(r.student_id, "Absent")}
                                  >
                                    Absent
                                  </button>
                                </div>
                              ) : isPresent ? (
                                <span className="batch-status-badge batch-status-paid">
                                  <Check size={11} /> Present
                                </span>
                              ) : isLate ? (
                                <span className="batch-status-badge batch-status-partial">
                                  <Clock size={11} /> Late
                                </span>
                              ) : isAbsent ? (
                                <span className="batch-status-badge batch-status-unpaid">
                                  <AlertCircle size={11} /> Absent
                                </span>
                              ) : (
                                <span
                                  className="batch-status-badge"
                                  style={{ background: "#f1f5f9", color: "#64748b" }}
                                >
                                  Unmarked
                                </span>
                              )}
                            </td>
                            <td>
                              {isEditingClassAttendance ? (
                                <input
                                  type="text"
                                  className="batch-roster-remarks-input"
                                  placeholder="Add notes..."
                                  value={r.remarks || ""}
                                  onChange={(e) =>
                                    handleUpdateStudentRemarks(r.student_id, e.target.value)
                                  }
                                />
                              ) : (
                                <span style={{ fontSize: "12px", color: "#64748b" }}>
                                  {r.remarks || "—"}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Bulk Add Batch Modal */}
      {showCreateModal && (
        <div className="cv-modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div
            className="cv-modal-dialog cv-batch-modal-compact"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div
                  className={`cv-modal-icon-badge ${createMode === "copy"
                    ? "cv-icon-badge-blue"
                    : createMode === "bulk"
                      ? "cv-icon-badge-green"
                      : "cv-icon-badge-blue"
                    }`}
                >
                  {createMode === "copy" ? (
                    <Copy size={16} />
                  ) : createMode === "bulk" ? (
                    <Layers size={16} />
                  ) : (
                    <Plus size={16} />
                  )}
                </div>
                <div>
                  <h3 className="cv-modal-title">
                    {createMode === "single"
                      ? "Create New Academic Batch"
                      : createMode === "copy"
                        ? "Copy & Create Academic Batch"
                        : "Bulk Upload Batches"}
                  </h3>
                  <p className="cv-modal-subtitle">
                    {createMode === "single"
                      ? "Configure batch details, mentor, campus, and schedule."
                      : createMode === "copy"
                        ? "Select an existing batch to duplicate its parameters."
                        : "Add multiple batches quickly by writing one per line."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setShowCreateModal(false)}
                title="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="cv-modal-tabs">
              <button
                type="button"
                className={`cv-modal-tab ${createMode === "bulk" ? "active" : ""}`}
                onClick={() => setCreateMode("bulk")}
              >
                <Layers size={14} className="cv-btn-icon-green" /> Create Bulk Batches
              </button>
              <button
                type="button"
                className={`cv-modal-tab ${createMode === "single" ? "active" : ""}`}
                onClick={() => setCreateMode("single")}
              >
                <BookOpen size={14} /> Single Batch
              </button>
            </div>

            {createMode === "single" || createMode === "copy" ? (
              <form onSubmit={handleCreateBatch} className="cv-modal-form">
                <div className="cv-modal-body">
                  {createMode === "copy" && (
                    <div className="cv-copy-batch-callout">
                      <div className="cv-copy-callout-header">
                        <Copy size={12} /> Select Batch to Copy <span style={{ color: "#ef4444" }}>*</span>
                      </div>
                      <Select
                        styles={compactModalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={true}
                        placeholder="Search or choose batch to clone..."
                        options={batches.map((b) => {
                          const cName = resolveBatchCourseName(b);
                          return {
                            value: b.ID,
                            label: `${b.batchname} (${cName || "General"} • ${b.center_name || "Campus"} • ₹${b.fees || 0})`,
                          };
                        })}
                        value={
                          selectedCopyBatchId
                            ? batches
                              .filter((b) => String(b.ID) === String(selectedCopyBatchId))
                              .map((b) => {
                                const cName = resolveBatchCourseName(b);
                                return {
                                  value: b.ID,
                                  label: `${b.batchname} (${cName || "General"} • ${b.center_name || "Campus"} • ₹${b.fees || 0})`,
                                };
                              })[0] || null
                            : null
                        }
                        onChange={(opt) => handleCopyBatchSelect(opt ? opt.value : "")}
                      />
                      <div className="cv-copy-callout-hint">
                        💡 All fields are auto-populated from the chosen batch. Just customize the Batch Name!
                      </div>
                    </div>
                  )}

                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      {createMode === "copy" ? "New Batch Name" : "Batch Name"} <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="cv-form-input"
                      placeholder="e.g. NID DAT Weekend Masterclass 2026"
                      value={formName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormName(val ? val.charAt(0).toUpperCase() + val.slice(1) : "");
                      }}
                      autoFocus
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Associated Course / Package</label>
                      <Select
                        styles={compactModalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={true}
                        isClearable={true}
                        placeholder="Select Course"
                        options={courseOptions.map((c) => ({ value: c, label: c }))}
                        value={formPackage ? { value: formPackage, label: formPackage } : null}
                        onChange={(opt) => {
                          const val = opt ? opt.value : "";
                          setFormPackage(val);
                          const found = coursesRawList.find(
                            (c) => (c.coursename || "").trim().toLowerCase() === val.trim().toLowerCase()
                          );
                          if (found) {
                            const feeVal = found.fees !== undefined && found.fees !== null ? String(found.fees) : "";
                            setFormFees(feeVal);
                          } else if (!val) {
                            setFormFees("");
                          }
                        }}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Batch Fee (₹)</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. 45000"
                        value={formFees}
                        onChange={(e) => setFormFees(e.target.value)}
                      />
                    </div>
                  </div>



                  {/* Batch Timeline & Duration Row */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                        <label className="cv-form-label" style={{ margin: 0 }}>
                          Start Date <span className="cv-required">*</span>
                        </label>
                        <span style={{ fontSize: "10.5px", color: "#64748b" }}>Default: Today</span>
                      </div>
                      <input
                        type="date"
                        required
                        className="cv-form-input"
                        value={formStartDate}
                        onChange={(e) => setFormStartDate(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                        <label className="cv-form-label" style={{ margin: 0 }}>
                          End Date <span style={{ fontSize: "11px", fontWeight: "normal", color: "#64748b" }}>(Optional)</span>
                        </label>
                        <div className="cv-date-presets">
                          <button
                            type="button"
                            className="cv-preset-chip"
                            onClick={() => applyDurationPreset(3, false)}
                            title="Set duration to 3 months"
                          >
                            +3M
                          </button>
                          <button
                            type="button"
                            className="cv-preset-chip"
                            onClick={() => applyDurationPreset(6, false)}
                            title="Set duration to 6 months"
                          >
                            +6M
                          </button>
                          <button
                            type="button"
                            className="cv-preset-chip"
                            onClick={() => applyDurationPreset(12, false)}
                            title="Set duration to 1 year"
                          >
                            +1Y
                          </button>
                          {formEndDate && (
                            <button
                              type="button"
                              className="cv-preset-clear"
                              onClick={() => setFormEndDate("")}
                              title="Clear end date"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="date"
                        className={`cv-form-input ${!formEndDate ? "cv-date-empty" : ""}`}
                        value={formEndDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormEndDate(val);
                          const todayStr = new Date().toISOString().slice(0, 10);
                          if (val && val < todayStr) {
                            setFormStatus(0);
                            setFormPublishedWeb("Unpublished");
                          }
                        }}
                      />
                    </div>
                  </div>

                  {/* Dynamic Duration / Ended Status Indicator */}
                  {formStartDate && formEndDate && (
                    <div style={{ marginTop: "-6px", marginBottom: "8px" }}>
                      {(() => {
                        const dur = calculateDuration(formStartDate, formEndDate);
                        const isPast = formEndDate < new Date().toISOString().slice(0, 10);
                        return isPast ? (
                          <div className="cv-duration-badge ended">
                            <Clock size={11} /> ⚠️ Batch Ended ({formEndDate}) — Status set to Inactive &amp; Unpublished
                          </div>
                        ) : (
                          <div className="cv-duration-badge">
                            <Calendar size={11} /> 📅 Duration: {dur?.text || "Scheduled"} (Active until {formEndDate})
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Academic Year</label>
                      <Select
                        styles={compactModalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={true}
                        placeholder="Select Academic Year"
                        options={yearSelectOptions}
                        value={formYear ? { value: formYear, label: formYear } : null}
                        onChange={(opt) => setFormYear(opt ? opt.value : "2026-27")}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Delivery Mode</label>
                      <Select
                        styles={compactModalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={false}
                        options={[
                          { value: "Online Batch", label: "Online Batch (Live Video)" },
                          { value: "Classroom Regular", label: "Classroom Regular (Offline)" },
                          { value: "Weekend Masterclass", label: "Weekend Masterclass" },
                          { value: "Hybrid (Online + Studio)", label: "Hybrid (Online + Studio)" },
                        ]}
                        value={{
                          value: formBatchType,
                          label:
                            formBatchType === "Online Batch"
                              ? "Online Batch (Live Video)"
                              : formBatchType === "Classroom Regular"
                                ? "Classroom Regular (Offline)"
                                : formBatchType === "Weekend Masterclass"
                                  ? "Weekend Masterclass"
                                  : formBatchType === "Hybrid (Online + Studio)"
                                    ? "Hybrid (Online + Studio)"
                                    : formBatchType || "Online Batch (Live Video)",
                        }}
                        onChange={(opt) => setFormBatchType(opt ? opt.value : "Online Batch")}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Centre / Branch</label>
                      <Select
                        styles={compactModalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={true}
                        isClearable={true}
                        placeholder="Select Centre / Branch"
                        options={branchOptions.map((b) => ({ value: b, label: b }))}
                        value={formCenter ? { value: formCenter, label: formCenter } : null}
                        onChange={(opt) => setFormCenter(opt ? opt.value : "")}
                      />
                    </div>

                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">LMS Status</label>
                      <Select
                        styles={compactModalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={false}
                        options={[
                          { value: 1, label: "Active" },
                          { value: 0, label: "Inactive" },
                        ]}
                        value={{
                          value: formStatus,
                          label: Number(formStatus) === 1 ? "Active" : "Inactive",
                        }}
                        onChange={(opt) => {
                          const val = opt ? Number(opt.value) : 1;
                          setFormStatus(val);
                          if (val === 0) {
                            setFormPublishedWeb("Unpublished");
                          }
                        }}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Centre / Branch</label>
                      <Select
                        styles={compactModalSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        isSearchable={true}
                        isClearable={true}
                        placeholder="Select Centre / Branch"
                        options={branchOptions.map((b) => ({ value: b, label: b }))}
                        value={formCenter ? { value: formCenter, label: formCenter } : null}
                        onChange={(opt) => setFormCenter(opt ? opt.value : "")}
                      />
                    </div>

                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Batch Description</label>
                    <textarea
                      className="cv-form-textarea"
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      placeholder="Enter batch schedule notes, special curriculum guidelines, batch-specific instructions..."
                      rows={2}
                    />
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                  >
                    <Save size={15} />
                    <span>{submitting ? "Creating..." : createMode === "copy" ? "Copy & Create Batch" : "Save Batch"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleBulkCreate} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <label className="cv-form-label" style={{ margin: 0 }}>
                        Batch Names (One per line) <span className="cv-required">*</span>
                      </label>
                      <span style={{ fontSize: "11px", fontWeight: "600", color: "#64748b" }}>
                        {bulkBatchesText.split("\n").filter((l) => l.trim().length > 0).length} batches detected
                      </span>
                    </div>
                    <p className="cv-form-hint" style={{ marginBottom: "8px" }}>
                      Paste or enter each batch name on a separate line. All other parameters will be assigned default settings automatically in the database.
                    </p>
                    <textarea
                      required
                      className="cv-form-textarea"
                      value={bulkBatchesText}
                      onChange={(e) => setBulkBatchesText(e.target.value)}
                      placeholder={`NID DAT Masterclass 2026 - Batch A\nNID DAT Masterclass 2026 - Batch B\nUCEED Fastrack Evening 2026`}
                      rows={8}
                      autoFocus
                    />
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                  >
                    <Save size={15} />
                    <span>
                      {submitting ? "Uploading Batches..." : "Upload Batches"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Batch Modal */}
      {showEditModal && editingItem && (
        <div className="cv-modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div
            className="cv-modal-dialog cv-batch-modal-compact"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div className="cv-modal-icon-badge cv-icon-badge-amber">
                  <Pencil size={16} />
                </div>
                <div>
                  <h3 className="cv-modal-title">Edit Batch Details</h3>
                  <p className="cv-modal-subtitle">
                    Update batch curriculum, faculty assignment, campus, and fee.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setShowEditModal(false)}
                title="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSave} className="cv-modal-form">
              <div className="cv-modal-body">
                <div className="cv-form-group">
                  <label className="cv-form-label">
                    Batch Name <span className="cv-required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="cv-form-input"
                    value={formName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormName(val ? val.charAt(0).toUpperCase() + val.slice(1) : "");
                    }}
                    autoFocus
                  />
                </div>

                <div className="cv-form-row">
                  <div className="cv-form-group">
                    <label className="cv-form-label">Associated Course / Package</label>
                    <Select
                      styles={compactModalSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={true}
                      isClearable={true}
                      placeholder="Select Course"
                      options={courseOptions.map((c) => ({ value: c, label: c }))}
                      value={formPackage ? { value: formPackage, label: formPackage } : null}
                      onChange={(opt) => {
                        const val = opt ? opt.value : "";
                        setFormPackage(val);
                        const found = coursesRawList.find(
                          (c) => (c.coursename || "").trim().toLowerCase() === val.trim().toLowerCase()
                        );
                        if (found) {
                          const feeVal = found.fees !== undefined && found.fees !== null ? String(found.fees) : "";
                          setFormFees(feeVal);
                        } else if (!val) {
                          setFormFees("");
                        }
                      }}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Batch Fee (₹)</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. 50000"
                      value={formFees}
                      onChange={(e) => setFormFees(e.target.value)}
                    />
                  </div>
                </div>



                {/* Batch Timeline & Duration Row */}
                <div className="cv-form-row">
                  <div className="cv-form-group">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                      <label className="cv-form-label" style={{ margin: 0 }}>
                        Start Date <span className="cv-required">*</span>
                      </label>
                      <span style={{ fontSize: "10.5px", color: "#64748b" }}>Default: Today</span>
                    </div>
                    <input
                      type="date"
                      required
                      className="cv-form-input"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                      <label className="cv-form-label" style={{ margin: 0 }}>
                        End Date <span style={{ fontSize: "11px", fontWeight: "normal", color: "#64748b" }}>(Optional)</span>
                      </label>
                      <div className="cv-date-presets">
                        <button
                          type="button"
                          className="cv-preset-chip"
                          onClick={() => applyDurationPreset(3, false)}
                          title="Set duration to 3 months"
                        >
                          +3M
                        </button>
                        <button
                          type="button"
                          className="cv-preset-chip"
                          onClick={() => applyDurationPreset(6, false)}
                          title="Set duration to 6 months"
                        >
                          +6M
                        </button>
                        <button
                          type="button"
                          className="cv-preset-chip"
                          onClick={() => applyDurationPreset(12, false)}
                          title="Set duration to 1 year"
                        >
                          +1Y
                        </button>
                        {formEndDate && (
                          <button
                            type="button"
                            className="cv-preset-clear"
                            onClick={() => setFormEndDate("")}
                            title="Clear end date"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="date"
                      className={`cv-form-input ${!formEndDate ? "cv-date-empty" : ""}`}
                      value={formEndDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormEndDate(val);
                        const todayStr = new Date().toISOString().slice(0, 10);
                        if (val && val < todayStr) {
                          setFormStatus(0);
                          setFormPublishedWeb("Unpublished");
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Dynamic Duration / Ended Status Indicator */}
                {formStartDate && formEndDate && (
                  <div style={{ marginTop: "-6px", marginBottom: "8px" }}>
                    {(() => {
                      const dur = calculateDuration(formStartDate, formEndDate);
                      const isPast = formEndDate < new Date().toISOString().slice(0, 10);
                      return isPast ? (
                        <div className="cv-duration-badge ended">
                          <Clock size={11} /> ⚠️ Batch Ended ({formEndDate}) — Status set to Inactive &amp; Unpublished
                        </div>
                      ) : (
                        <div className="cv-duration-badge">
                          <Calendar size={11} /> 📅 Duration: {dur?.text || "Scheduled"} (Active until {formEndDate})
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div className="cv-form-row">
                  <div className="cv-form-group">
                    <label className="cv-form-label">Academic Year</label>
                    <Select
                      styles={compactModalSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={true}
                      placeholder="Select Academic Year"
                      options={yearSelectOptions}
                      value={formYear ? { value: formYear, label: formYear } : null}
                      onChange={(opt) => setFormYear(opt ? opt.value : "2026-27")}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Delivery Mode</label>
                    <Select
                      styles={compactModalSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={false}
                      options={[
                        { value: "Online Batch", label: "Online Batch (Live Video)" },
                        { value: "Classroom Regular", label: "Classroom Regular (Offline)" },
                        { value: "Weekend Masterclass", label: "Weekend Masterclass" },
                        { value: "Hybrid (Online + Studio)", label: "Hybrid (Online + Studio)" },
                      ]}
                      value={{
                        value: formBatchType,
                        label:
                          formBatchType === "Online Batch"
                            ? "Online Batch (Live Video)"
                            : formBatchType === "Classroom Regular"
                              ? "Classroom Regular (Offline)"
                              : formBatchType === "Weekend Masterclass"
                                ? "Weekend Masterclass"
                                : formBatchType === "Hybrid (Online + Studio)"
                                  ? "Hybrid (Online + Studio)"
                                  : formBatchType || "Online Batch (Live Video)",
                      }}
                      onChange={(opt) => setFormBatchType(opt ? opt.value : "Online Batch")}
                    />
                  </div>


                </div>

                <div className="cv-form-row">
                  <div className="cv-form-group">
                    <label className="cv-form-label">LMS Status</label>
                    <Select
                      styles={compactModalSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={false}
                      options={[
                        { value: 1, label: "Active & Open for Enrolment" },
                        { value: 0, label: "Disabled / Inactive" },
                      ]}
                      value={{
                        value: formStatus,
                        label: Number(formStatus) === 1 ? "Active & Open for Enrolment" : "Disabled / Inactive",
                      }}
                      onChange={(opt) => {
                        const val = opt ? Number(opt.value) : 1;
                        setFormStatus(val);
                        if (val === 0) {
                          setFormPublishedWeb("Unpublished");
                        }
                      }}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Website Publishing</label>
                    <Select
                      styles={compactModalSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      isSearchable={false}
                      options={[
                        { value: "Published", label: "🌐 Published on Website" },
                        { value: "Unpublished", label: "🔒 Unpublished (Hidden from Web)" },
                      ]}
                      value={{
                        value: formPublishedWeb,
                        label:
                          formPublishedWeb === "Unpublished"
                            ? "🔒 Unpublished (Hidden from Web)"
                            : "🌐 Published on Website",
                      }}
                      onChange={(opt) => {
                        const val = opt ? opt.value : "Published";
                        setFormPublishedWeb(val);
                        if (val === "Published" && Number(formStatus) === 0) {
                          setFormStatus(1);
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">Centre / Branch</label>
                  <Select
                    styles={compactModalSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    isSearchable={true}
                    isClearable={true}
                    placeholder="Select Centre / Branch"
                    options={branchOptions.map((b) => ({ value: b, label: b }))}
                    value={formCenter ? { value: formCenter, label: formCenter } : null}
                    onChange={(opt) => setFormCenter(opt ? opt.value : "")}
                  />
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">Batch Description</label>
                  <textarea
                    className="cv-form-textarea"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Enter batch schedule notes, special curriculum guidelines, batch-specific instructions..."
                    rows={2}
                  />
                </div>
              </div>

              <div className="cv-modal-footer">
                <button
                  type="button"
                  className="cv-btn-modal-cancel"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cv-btn-modal-submit"
                >
                  <Save size={15} />
                  <span>{submitting ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <AdminLayout
      title="Batches"
      pageName="Batches"
      icon={<Layers size={24} className="lead-page-title-icon" />}
      subtitle="Organize academic batches and configure classroom schedules."
      actions={batchActions}
      hideBreadcrumbTrail={true}
    >
      {content}
    </AdminLayout>
  );
};

export default BatchDetailsView;
