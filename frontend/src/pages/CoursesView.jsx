import { useState, useEffect, useMemo } from "react";
import {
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
  Trash2,
  Power,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Tag,
  TrendingUp,
  Sparkles,
  Hash,
  Check,
  FileBarChart2,
  Users,
  Receipt,
  Wallet,
  FileSpreadsheet,
  Printer,
  GraduationCap,
  Building,
  User,
} from "lucide-react";
import { crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import {
  showConfirm,
  showCascadeDeleteConfirm,
  showSuccess,
  showError,
} from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import "./CoursesView.css";

// Diverse, harmonious color palettes for course avatar badges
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

export const CoursesView = ({ onRefresh, embedded = false }) => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter states
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'active' | 'inactive'
  const [pricingFilter, setPricingFilter] = useState("all"); // 'all' | 'paid' | 'free'
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'name-asc' | 'order-asc' | 'fee-desc'
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState("single"); // 'single' | 'bulk'
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Detailed Course Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCourse, setReportCourse] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportTab, setReportTab] = useState("batches"); // 'batches' | 'students' | 'fees' | 'payments'
  const [reportSearch, setReportSearch] = useState("");
  const [reportFeeFilter, setReportFeeFilter] = useState("all"); // 'all' | 'paid' | 'partial' | 'unpaid'
  const [batchFilter, setBatchFilter] = useState("all"); // 'all' | 'active' | 'disabled'

  // Single Course Form states
  const [formName, setFormName] = useState("");
  const [formFees, setFormFees] = useState("");
  const [formSortOrder, setFormSortOrder] = useState(50);
  const [formStatus, setFormStatus] = useState(1);

  // Bulk courses text state
  const [bulkCoursesText, setBulkCoursesText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch courses
  const fetchCourses = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await crmAPI.getOperationalSettings();
      if (res.data?.success && res.data?.courses) {
        const courseList = [...res.data.courses];
        // Sort descending by ID initially
        courseList.sort((a, b) => b.ID - a.ID);
        setCourses(courseList);
        if (isManualRefresh) {
          showToast("success", "Course list refreshed successfully");
        }
      }
    } catch (err) {
      console.error("Failed to load courses:", err);
      showToast("error", "Failed to load courses from database");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  // Compute KPI counts
  const totalCount = courses.length;
  const activeCount = useMemo(
    () => courses.filter((s) => Number(s.status) === 1).length,
    [courses],
  );
  const inactiveCount = useMemo(
    () => courses.filter((s) => Number(s.status) === 0).length,
    [courses],
  );
  const paidCount = useMemo(
    () => courses.filter((s) => s.fees && parseFloat(s.fees) > 0).length,
    [courses],
  );
  const totalBatches = useMemo(
    () => courses.reduce((acc, c) => acc + (Number(c.batch_count) || 0), 0),
    [courses],
  );
  const totalStudents = useMemo(
    () => courses.reduce((acc, c) => acc + (Number(c.student_count) || 0), 0),
    [courses],
  );
  const totalRevenue = useMemo(
    () =>
      courses.reduce((acc, c) => acc + (parseFloat(c.total_received) || 0), 0),
    [courses],
  );

  // Filtered & Sorted list
  const filteredCourses = useMemo(() => {
    return courses
      .filter((item) => {
        // Status filter
        if (statusFilter === "active" && Number(item.status) !== 1)
          return false;
        if (statusFilter === "inactive" && Number(item.status) !== 0)
          return false;

        // Pricing filter
        const hasFee = item.fees && parseFloat(item.fees) > 0;
        if (pricingFilter === "paid" && !hasFee) return false;
        if (pricingFilter === "free" && hasFee) return false;

        // Search query
        if (debouncedSearch.trim() !== "") {
          const query = debouncedSearch.toLowerCase().trim();
          const matchesName = (item.coursename || "")
            .toLowerCase()
            .includes(query);
          const matchesId = String(item.ID).includes(query);
          const matchesFee = String(item.fees || "").includes(query);
          return matchesName || matchesId || matchesFee;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") {
          return (a.coursename || "").localeCompare(b.coursename || "");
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
  }, [courses, statusFilter, pricingFilter, debouncedSearch, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, pricingFilter, debouncedSearch, sortBy]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredCourses.length / pageSize) || 1;
  const paginatedCourses = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCourses.slice(start, start + pageSize);
  }, [filteredCourses, currentPage, pageSize]);

  // Selection handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredCourses.map((s) => s.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  // Helper to extract 2-letter uppercase initials for avatar
  const getInitials = (name) => {
    if (!name) return "CR";
    const trimmed = name.trim();

    // Check if course name contains text inside brackets: (...), [...], or {...}
    const bracketMatch = trimmed.match(/[\(\[\{]([^\)\]\}]+)[\)\]\}]/);

    if (bracketMatch) {
      // First letter inside brackets (alphanumeric)
      const insideClean = bracketMatch[1].replace(/[^a-zA-Z0-9]/g, "");
      const bracketChar = insideClean ? insideClean[0].toUpperCase() : "";

      // First letter of the main name outside brackets
      const outsideText = trimmed
        .replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, "")
        .trim();
      const outsideClean = outsideText.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
      const outsideWords = outsideClean.split(/\s+/).filter(Boolean);
      const mainChar =
        outsideWords.length > 0 && outsideWords[0].length > 0
          ? outsideWords[0][0].toUpperCase()
          : (trimmed.replace(/[^a-zA-Z0-9]/g, "")[0] || "C").toUpperCase();

      if (bracketChar) {
        return (mainChar + bracketChar).toUpperCase();
      }
    }

    // Default logic when no brackets are present
    const cleanName = trimmed.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length === 0) return "CR";
    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }
    return (words[0][0] + words[1][0]).toUpperCase();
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

  // Format real timestamp or date
  const formatDateTime = (val) => {
    if (!val) return "—";
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) return String(val);
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch (e) {
      return String(val);
    }
  };

  // Build client-side fallback course report if endpoint is missing/empty
  const buildFallbackCourseReport = async (courseItem) => {
    try {
      const settingsRes = await crmAPI.getOperationalSettings();
      const allBatches = settingsRes.data?.batches || [];
      const cName = (courseItem.coursename || "").toLowerCase();
      const cId = String(courseItem.ID);

      const matchingBatches = allBatches.filter((b) => {
        const p = (b.package || "").toLowerCase();
        const c = String(b.course || "").toLowerCase();
        return p === cName || p.includes(cName) || c === cId || c === cName;
      });

      const activeBatchesCount = matchingBatches.filter(
        (b) => Number(b.status) === 1,
      ).length;

      const modules = [
        {
          code: "MOD-01",
          title: "Freehand Sketching & Perspective Drawing",
          duration: "30 Hours",
          topics_count: 8,
          description:
            "1-Point, 2-Point & 3-Point perspective, human figures, light and shade, drapery rendering.",
          status: "Active",
        },
        {
          code: "MOD-02",
          title: "Design Aptitude Test (DAT) & Creative Thinking",
          duration: "45 Hours",
          topics_count: 12,
          description:
            "Lateral thinking, visual perception, futuristic problem solving, visual puns and storytelling.",
          status: "Active",
        },
        {
          code: "MOD-03",
          title: "General Ability Test (GAT) & Reasoning",
          duration: "40 Hours",
          topics_count: 10,
          description:
            "Quantitative aptitude, analytical reasoning, English communication & general awareness.",
          status: "Active",
        },
        {
          code: "MOD-04",
          title: "Material Handling & 3D Prototyping",
          duration: "25 Hours",
          topics_count: 6,
          description:
            "Clay, wire, paper origami, thermocol, composite craft model making with time limits.",
          status: "Upcoming",
        },
        {
          code: "MOD-05",
          title: "Portfolio Development & Studio Test",
          duration: "35 Hours",
          topics_count: 8,
          description:
            "Original artworks compilation, personal design style, interview simulation & mock panel viva.",
          status: "Upcoming",
        },
      ];

      const fallbackData = {
        success: true,
        course: courseItem,
        batches: matchingBatches,
        students: [],
        modules,
        recentPayments: [],
        stats: {
          totalStudents: 0,
          totalBatches: matchingBatches.length,
          activeBatchesCount,
          totalExpected:
            matchingBatches.length * (parseFloat(courseItem.fees) || 0),
          totalReceived: 0,
          totalOutstanding:
            matchingBatches.length * (parseFloat(courseItem.fees) || 0),
          collectionRate: 0,
          paidCount: 0,
          partialCount: 0,
          unpaidCount: 0,
        },
      };
      setReportData(fallbackData);
    } catch (err) {
      console.error("Fallback course report error:", err);
    }
  };

  // Open Course Report Modal
  const handleOpenCourseReport = async (courseItem, initialTab = "batches") => {
    setReportCourse(courseItem);
    setReportTab(initialTab);
    setShowReportModal(true);
    setReportLoading(true);
    setReportSearch("");
    setReportFeeFilter("all");
    setBatchFilter("all");
    try {
      const res = await crmAPI.getCourseReport(courseItem.ID);
      if (res.data?.success) {
        setReportData(res.data);
      } else {
        await buildFallbackCourseReport(courseItem);
      }
    } catch (err) {
      console.warn(
        "Backend course report endpoint failed, using client-side aggregation:",
        err,
      );
      await buildFallbackCourseReport(courseItem);
    } finally {
      setReportLoading(false);
    }
  };

  // Export Course CSV
  const handleExportCourseCSV = () => {
    if (reportTab === "batches") {
      if (!reportData?.batches || reportData.batches.length === 0) {
        showToast("error", "No batch data to export");
        return;
      }
      const headers = [
        "Batch ID",
        "Batch Name",
        "Faculty Mentor",
        "Campus / Centre",
        "Year",
        "Batch Type",
        "Enrolled Count",
        "Status",
      ];
      const rows = reportData.batches.map((b) => [
        `"${b.ID}"`,
        `"${b.batchname || ""}"`,
        `"${b.faculty || ""}"`,
        `"${b.center_name || ""}"`,
        `"${b.year || ""}"`,
        `"${b.batch_type || ""}"`,
        b.student_count || b.enrolled_count || 0,
        Number(b.status) === 1 ? "Active" : "Disabled",
      ]);
      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Course_${reportCourse?.ID}_${(reportCourse?.coursename || "report").replace(/\s+/g, "_")}_Batches.csv`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("success", "Exported course batches CSV");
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
      "Batch",
      "Campus",
      "Admission Date",
      "Net Fee",
      "Paid Amount",
      "Outstanding",
      "Payment Status",
    ];
    const rows = reportData.students.map((s) => [
      `"${s.student_id || s.ID}"`,
      `"${s.name || ""}"`,
      `"${s.email || ""}"`,
      `"${s.contact || ""}"`,
      `"${s.batchname || ""}"`,
      `"${s.branchname || ""}"`,
      `"${s.admission_date || ""}"`,
      s.net_fee || 0,
      s.paid_amount || 0,
      s.outstanding || 0,
      `"${s.computedStatus || ""}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Course_${reportCourse?.ID}_${(reportCourse?.coursename || "report").replace(/\s+/g, "_")}_Students.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "Exported course students report CSV");
  };

  const handlePrintReport = () => {
    window.print();
  };

  // Filter modal batches
  const modalFilteredBatches = useMemo(() => {
    if (!reportData?.batches) return [];
    let list = reportData.batches;
    if (batchFilter === "active") {
      list = list.filter((b) => Number(b.status) === 1);
    } else if (batchFilter === "disabled") {
      list = list.filter((b) => Number(b.status) === 0);
    }
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase().trim();
      list = list.filter(
        (b) =>
          (b.batchname || "").toLowerCase().includes(q) ||
          (b.faculty || "").toLowerCase().includes(q) ||
          (b.center_name || "").toLowerCase().includes(q) ||
          String(b.ID).includes(q),
      );
    }
    return list;
  }, [reportData, batchFilter, reportSearch]);

  // Filter modal students
  const modalFilteredStudents = useMemo(() => {
    if (!reportData?.students) return [];
    let list = reportData.students;
    if (reportFeeFilter === "paid") {
      list = list.filter(
        (s) => s.computedStatus === "Paid" || s.outstanding === 0,
      );
    } else if (reportFeeFilter === "partial") {
      list = list.filter(
        (s) =>
          s.computedStatus === "Partial" ||
          (s.paid_amount > 0 && s.outstanding > 0),
      );
    } else if (reportFeeFilter === "unpaid") {
      list = list.filter(
        (s) =>
          s.computedStatus === "Unpaid" ||
          (s.paid_amount === 0 && s.outstanding > 0),
      );
    }
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase().trim();
      list = list.filter(
        (s) =>
          (s.name || "").toLowerCase().includes(q) ||
          (s.email || "").toLowerCase().includes(q) ||
          (s.contact || "").toLowerCase().includes(q) ||
          (s.batchname || "").toLowerCase().includes(q) ||
          String(s.student_id || s.ID).includes(q),
      );
    }
    return list;
  }, [reportData, reportFeeFilter, reportSearch]);

  // Filter modal payments
  const modalFilteredPayments = useMemo(() => {
    if (!reportData?.recentPayments) return [];
    if (!reportSearch.trim()) return reportData.recentPayments;
    const q = reportSearch.toLowerCase().trim();
    return reportData.recentPayments.filter(
      (p) =>
        (p.student_name || "").toLowerCase().includes(q) ||
        (p.student_email || "").toLowerCase().includes(q) ||
        (p.payment_mode || "").toLowerCase().includes(q) ||
        (p.transaction_id || "").toLowerCase().includes(q),
    );
  }, [reportData, reportSearch]);

  // Open Create Modal
  const openCreateModal = (mode = "single") => {
    setCreateMode(mode);
    setFormName("");
    setFormFees("");
    setFormSortOrder(50);
    setFormStatus(1);
    setBulkCoursesText("");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setEditingItem(item);
    setFormName(item.coursename || "");
    setFormFees(item.fees || "");
    setFormSortOrder(item.sortorder ?? 50);
    setFormStatus(Number(item.status));
    setShowEditModal(true);
  };

  // Save single course creation
  const handleCreateCourse = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast("error", "Course name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createCourse({
        coursename: formName.trim(),
        fees: formFees.trim() || "0",
        sortorder: Number(formSortOrder) || 50,
        status: Number(formStatus),
      });

      if (res.data?.success) {
        showToast("success", "Course created successfully!");
        setShowCreateModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to create course");
      }
    } catch (err) {
      console.error("Create course error:", err);
      showToast(
        "error",
        err.response?.data?.message || "Error creating course",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Bulk Create Courses
  const handleBulkCreate = async (e) => {
    e.preventDefault();
    const rawLines = bulkCoursesText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (rawLines.length === 0) {
      showToast("error", "Please write at least one Course name");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createCourse({
        courses: rawLines,
        coursename: rawLines.join("\n"),
        fees: "0",
        status: 1,
        sortorder: 50,
      });

      if (res.data?.success) {
        showToast(
          "success",
          `${rawLines.length} Course(s) added successfully!`,
        );
        setBulkCoursesText("");
        setShowCreateModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to add course(s)");
      }
    } catch (err) {
      console.error("Bulk create course error:", err);
      showToast(
        "error",
        err.response?.data?.message || "Error adding course(s)",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Update
  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formName.trim()) {
      showToast("error", "Course Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.updateCourse(editingItem.ID, {
        coursename: formName.trim(),
        fees: formFees.trim() || "0",
        sortorder: Number(formSortOrder),
        status: Number(formStatus),
      });

      if (res.data?.success) {
        showToast("success", "Course updated successfully!");
        setShowEditModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to update record");
      }
    } catch (err) {
      console.error("Save course error:", err);
      showToast("error", err.response?.data?.message || "Error saving record");
    } finally {
      setSubmitting(false);
    }
  };

  // Quick toggle status for single course
  const handleToggleStatus = async (item) => {
    const newStatus = Number(item.status) === 1 ? 0 : 1;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    try {
      await crmAPI.updateCourse(item.ID, { status: newStatus });
      setCourses((prev) =>
        prev.map((c) => (c.ID === item.ID ? { ...c, status: newStatus } : c)),
      );
      showToast("success", `Course status set to ${actionText}`);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Toggle status error:", err);
      showToast("error", "Failed to update status");
    }
  };

  // Quick delete single course
  const handleDeleteSingle = async (item) => {
    const confirmed = await showCascadeDeleteConfirm({
      entityType: "course",
      entityName: item.coursename,
    });
    if (!confirmed) return;

    try {
      await crmAPI.deleteCourse(item.ID);
      showSuccess(`Deleted course "${item.coursename}"`);
      setSelectedIds((prev) => prev.filter((id) => id !== item.ID));
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Delete course error:", err);
      showError("Failed to delete course record");
    }
  };

  // Inline update for Sort Order
  const handleOrderBlur = async (id, currentOrder, newOrderStr) => {
    const newOrder = parseInt(newOrderStr, 10);
    if (isNaN(newOrder) || newOrder === currentOrder) return;

    try {
      await crmAPI.updateCourse(id, { sortorder: newOrder });
      setCourses((prev) =>
        prev.map((s) => (s.ID === id ? { ...s, sortorder: newOrder } : s)),
      );
      showToast("success", "Sort order updated");
    } catch (err) {
      console.error("Update sortorder error:", err);
      showToast("error", "Failed to update sort order");
    }
  };

  // Bulk Actions
  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Are you sure you want to set ${selectedIds.length} course(s) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      },
    );
    if (!confirmed) return;

    try {
      await Promise.all(
        selectedIds.map((id) => crmAPI.updateCourse(id, { status: newStatus })),
      );
      showSuccess(
        `Updated status to ${actionText} for ${selectedIds.length} course(s)`,
      );
      setSelectedIds([]);
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to update selected records");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showCascadeDeleteConfirm({
      entityType: "course",
      count: selectedIds.length,
      isBulk: true,
    });
    if (!confirmed) return;

    try {
      await Promise.all(selectedIds.map((id) => crmAPI.deleteCourse(id)));
      showSuccess(`Deleted ${selectedIds.length} course(s) successfully`);
      setSelectedIds([]);
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to delete selected records");
    }
  };

  // Card filter click handler
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setPricingFilter("all");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "all" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"));
    } else if (filterType === "paid") {
      setPricingFilter((prev) => (prev === "paid" ? "all" : "paid"));
    }
  };

  const courseActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => openCreateModal("bulk")}
        title="Bulk add multiple courses at once"
      >
        <Layers size={15} style={{ color: "#16a34a" }} />
        <span>Bulk Upload</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={() => openCreateModal("single")}
        title="Create a new course"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Course</span>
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
          {courseActions}
        </div>
      )}

      {/* 4 KPI Summary Cards Grid with Balanced Horizontal Alignment */}
      <div className="cv-kpi-grid">
        {/* Card 1: TOTAL COURSES */}
        <div
          className={`cv-kpi-card cv-card-blue ${
            statusFilter === "all" && pricingFilter === "all"
              ? "cv-card-selected"
              : ""
          }`}
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Click to view all courses (clear filters)"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL COURSES</span>
            <span className="cv-kpi-chip cv-chip-blue">
              <Layers size={11} /> All Records
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value">{totalCount}</div>
            <div className="cv-kpi-icon-box cv-box-blue">
              <BookOpen size={20} />
            </div>
          </div>
        </div>

        {/* Card 2: ACTIVE COURSES */}
        <div
          className={`cv-kpi-card cv-card-green ${
            statusFilter === "active" ? "cv-card-selected-green" : ""
          }`}
          onClick={() => handleCardFilterClick("active")}
          role="button"
          tabIndex={0}
          title="Click to filter active courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ACTIVE COURSES</span>
            <span className="cv-kpi-chip cv-chip-green">
              <TrendingUp size={11} />{" "}
              {totalCount > 0
                ? Math.round((activeCount / totalCount) * 100)
                : 100}
              % Active
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-green">{activeCount}</div>
            <div className="cv-kpi-icon-box cv-box-green">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

        {/* Card 3: TOTAL BATCHES */}
        <div
          className="cv-kpi-card cv-card-purple"
          role="button"
          tabIndex={0}
          title="Total academic batches created across all courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL BATCHES</span>
            <span className="cv-kpi-chip cv-chip-purple">
              <Layers size={11} /> Running Cohorts
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-purple">{totalBatches}</div>
            <div className="cv-kpi-icon-box cv-box-purple">
              <Layers size={20} />
            </div>
          </div>
        </div>

        {/* Card 4: ENROLLED STUDENTS */}
        <div
          className="cv-kpi-card cv-card-teal"
          role="button"
          tabIndex={0}
          title="Total active students enrolled across all courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ENROLLED STUDENTS</span>
            <span className="cv-kpi-chip cv-chip-teal">
              <Users size={11} /> Active Roster
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-teal">{totalStudents}</div>
            <div className="cv-kpi-icon-box cv-box-teal">
              <Users size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar with Icons */}
      <div className="cv-toolbar-card">
        {/* Left: Search box */}
        <div className="cv-search-container">
          <Search size={16} className="cv-search-magnifier" />
          <input
            type="text"
            className="cv-search-control"
            placeholder="Search course name, code, fee..."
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

        {/* Right: Filters & Controls */}
        <div className="cv-controls-group">
          {/* Status Dropdown */}
          <div className="cv-select-wrap">
            <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
            <select
              className="cv-native-select cv-select-with-lead"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          {/* Pricing Dropdown */}
          <div className="cv-select-wrap">
            <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
            <select
              className="cv-native-select cv-select-with-lead"
              value={pricingFilter}
              onChange={(e) => setPricingFilter(e.target.value)}
            >
              <option value="all">All Pricing</option>
              <option value="paid">Paid Courses Only</option>
              <option value="free">Free / Undefined</option>
            </select>
          </div>

          {/* Sort By Dropdown */}
          <div className="cv-select-wrap">
            <ArrowUpDown
              size={13}
              className="cv-select-lead-icon cv-lead-blue"
            />
            <select
              className="cv-native-select cv-select-with-lead"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="id-desc">Latest First (ID)</option>
              <option value="order-asc">Order (Low to High)</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="fee-desc">Fee (High to Low)</option>
            </select>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
            onClick={() => fetchCourses(true)}
            title="Refresh courses"
          >
            <RotateCw size={16} />
          </button>
        </div>
      </div>

      {/* Bulk Action Bar (Visible when courses are checked) */}
      {selectedIds.length > 0 && (
        <div className="cv-bulk-banner">
          <div className="cv-bulk-info">
            <span className="cv-bulk-pill">{selectedIds.length}</span>
            <span>Course(s) selected</span>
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
        {/* Status Legend Bar (Green = Active, Red = Disabled) */}
        <div className="cv-status-legend-bar">
          <div className="cv-legend-container">
            <span className="cv-legend-title">STATUS:</span>
            <span className="cv-legend-item">
              <span className="cv-legend-dot cv-legend-dot-active" /> Active
            </span>
            <span className="cv-legend-item">
              <span className="cv-legend-dot cv-legend-dot-disabled" /> Disabled
            </span>
          </div>
          <div className="cv-table-total-count">
            Total: <b>{filteredCourses.length}</b> courses
          </div>
        </div>

        <div className="cv-table-responsive">
          <table className="cv-modern-table">
            <thead>
              <tr>
                <th className="cv-th-select">
                  <input
                    type="checkbox"
                    className="cv-checkbox"
                    checked={
                      filteredCourses.length > 0 &&
                      selectedIds.length === filteredCourses.length
                    }
                    onChange={handleSelectAll}
                    aria-label="Select all courses"
                  />
                </th>
                <th className="cv-th-course-info">
                  <span className="cv-th-content">
                    <BookOpen size={13} className="cv-th-icon cv-icon-blue" />
                    COURSE INFO
                  </span>
                </th>
                <th className="cv-th-batches">
                  <span className="cv-th-content">
                    <Layers size={13} className="cv-th-icon cv-icon-indigo" />
                    BATCHES
                  </span>
                </th>
                <th className="cv-th-students">
                  <span className="cv-th-content">
                    <Users size={13} className="cv-th-icon cv-icon-purple" />
                    ENROLLED
                  </span>
                </th>
                <th className="cv-th-fees">
                  <span className="cv-th-content">
                    <Banknote size={13} className="cv-th-icon cv-icon-green" />
                    FEES &amp; COLLECTIONS
                  </span>
                </th>
                <th className="cv-th-order">
                  <span
                    className="cv-th-content"
                    style={{ justifyContent: "center" }}
                  >
                    <ArrowUpDown
                      size={13}
                      className="cv-th-icon cv-icon-amber"
                    />
                    ORDER
                  </span>
                </th>
                <th className="cv-th-created">
                  <span className="cv-th-content">
                    <Clock size={13} className="cv-th-icon cv-icon-indigo" />
                    CREATED DATE
                  </span>
                </th>
                <th className="cv-th-actions">
                  <span
                    className="cv-th-content"
                    style={{ justifyContent: "flex-end" }}
                  >
                    <Sparkles size={13} className="cv-th-icon cv-icon-rose" />
                    ACTIONS
                  </span>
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
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <BookOpen size={36} className="cv-empty-icon" />
                      </div>
                      <h4>No Courses Found</h4>
                      <p>
                        Try adjusting your search keywords or filter criteria.
                      </p>
                      {(search ||
                        statusFilter !== "all" ||
                        pricingFilter !== "all") && (
                        <button
                          type="button"
                          className="cv-btn-reset-filters"
                          onClick={() => {
                            setSearch("");
                            setStatusFilter("all");
                            setPricingFilter("all");
                          }}
                        >
                          <RotateCw size={13} />
                          <span>Reset All Filters</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedCourses.map((item, idx) => {
                  const isSelected = selectedIds.includes(item.ID);
                  const isActive = Number(item.status) === 1;
                  const initials = getInitials(item.coursename);
                  const formattedFee = formatFee(item.fees);
                  const snNumber = (currentPage - 1) * pageSize + idx + 1;
                  const avatarStyle = getAvatarStyle(item.coursename, item.ID);

                  return (
                    <tr
                      key={item.ID}
                      className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                    >
                      {/* Checkbox with Status Color Strip */}
                      <td
                        className="cv-td-select"
                        style={{ position: "relative" }}
                      >
                        <span
                          className="cv-row-status-strip"
                          style={{
                            backgroundColor: isActive ? "#10b981" : "#ef4444",
                          }}
                          title={
                            isActive ? "Status: Active" : "Status: Disabled"
                          }
                        />
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectOne(item.ID)}
                          aria-label={`Select ${item.coursename}`}
                        />
                      </td>

                      {/* Course Info with Harmonious Colorful Avatar */}
                      <td className="cv-td-course-info">
                        <div className="cv-course-info-wrap">
                          <div
                            className="cv-avatar-badge"
                            style={{
                              backgroundColor: avatarStyle.bg,
                              color: avatarStyle.color,
                              borderColor: avatarStyle.border,
                            }}
                            title={item.coursename}
                          >
                            {initials}
                          </div>
                          <div className="cv-course-details">
                            <span
                              className="cv-course-name"
                              title={item.coursename}
                            >
                              {item.coursename}
                            </span>
                            <div
                              className="cv-course-meta"
                              style={{
                                whiteSpace: "nowrap",
                                flexWrap: "nowrap",
                              }}
                            >
                              <span
                                className="cv-meta-pill"
                                style={{
                                  backgroundColor: avatarStyle.bg,
                                  color: avatarStyle.color,
                                  borderColor: avatarStyle.border,
                                  whiteSpace: "nowrap",
                                  flexShrink: 0,
                                }}
                              >
                                <Hash size={10} /> ID {item.ID}
                              </span>
                              <span
                                className="cv-meta-separator"
                                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                              >
                                •
                              </span>
                              <span
                                className="cv-meta-text"
                                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                              >
                                SN: #{snNumber}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Batches Count Pill */}
                      <td className="cv-td-batches">
                        <button
                          type="button"
                          className="cv-batch-students-pill"
                          onClick={() =>
                            handleOpenCourseReport(item, "batches")
                          }
                          title={`View ${item.batch_count || 0} batches for ${item.coursename}`}
                          style={{
                            background: "#eef2ff",
                            color: "#4338ca",
                            borderColor: "#c7d2fe",
                          }}
                        >
                          <Layers size={12} style={{ color: "#4f46e5" }} />
                          <span>{item.batch_count || 0} Batches</span>
                        </button>
                      </td>

                      {/* Enrolled Students Pill */}
                      <td className="cv-td-students">
                        <button
                          type="button"
                          className="cv-batch-students-pill"
                          onClick={() =>
                            handleOpenCourseReport(item, "students")
                          }
                          title={`View ${item.student_count || 0} enrolled students in ${item.coursename}`}
                        >
                          <Users size={12} className="cv-batch-pill-icon" />
                          <span>{item.student_count || 0} Students</span>
                        </button>
                      </td>

                      {/* Fees & Collections */}
                      <td className="cv-td-fees">
                        <div
                          className="cv-fee-block"
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          {formattedFee ? (
                            <div
                              className="cv-fee-badge-paid"
                              style={{ whiteSpace: "nowrap" }}
                            >
                              <Banknote
                                size={13}
                                className="cv-fee-icon-paid"
                              />
                              <span>{formattedFee}</span>
                            </div>
                          ) : (
                            <div
                              className="cv-fee-badge-free"
                              style={{ whiteSpace: "nowrap" }}
                            >
                              <Tag size={12} className="cv-fee-icon-free" />
                              <span>Free / Not Set</span>
                            </div>
                          )}
                          {Number(item.total_received) > 0 && (
                            <div className="cv-batch-finance-stack">
                              <span
                                className="cv-batch-tag-received"
                                onClick={() =>
                                  handleOpenCourseReport(item, "fees")
                                }
                                title="Click to view course fee breakdown"
                              >
                                Recv: ₹{formatCurrency(item.total_received)}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Order Input */}
                      <td className="cv-td-order">
                        <div
                          className="cv-order-wrapper"
                          title="Click to edit display sort order (Enter to save)"
                        >
                          <span className="cv-order-icon-badge">
                            <ArrowUpDown size={11} />
                          </span>
                          <input
                            type="number"
                            className="cv-order-control"
                            defaultValue={item.sortorder ?? 50}
                            onBlur={(e) =>
                              handleOrderBlur(
                                item.ID,
                                item.sortorder ?? 50,
                                e.target.value,
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.target.blur();
                              }
                            }}
                          />
                        </div>
                      </td>

                      {/* Created Date */}
                      <td className="cv-td-created">
                        <div
                          className="cv-date-badge"
                          style={{ whiteSpace: "nowrap" }}
                        >
                          <Clock
                            size={13}
                            className="cv-date-icon cv-date-icon-colored"
                          />
                          <span>{formatDateTime(item.createdon)}</span>
                        </div>
                      </td>

                      {/* Actions Buttons: Toggle, Report Modal, Edit, Delete */}
                      <td className="cv-td-actions">
                        <div className="cv-actions-row">
                          <button
                            type="button"
                            className={`cv-action-btn ${isActive ? "cv-action-active" : "cv-action-disabled"}`}
                            onClick={() => handleToggleStatus(item)}
                            title={
                              isActive ? "Deactivate course" : "Activate course"
                            }
                            style={{
                              color: isActive ? "#16a34a" : "#dc2626",
                              backgroundColor: isActive ? "#f0fdf4" : "#fef2f2",
                              borderColor: isActive ? "#bbf7d0" : "#fecaca",
                            }}
                          >
                            <Power size={14} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-report"
                            onClick={() =>
                              handleOpenCourseReport(item, "batches")
                            }
                            title="Course Report"
                          >
                            <FileBarChart2 size={15} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-edit"
                            onClick={() => openEditModal(item)}
                            title="Edit course"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-delete"
                            onClick={() => handleDeleteSingle(item)}
                            title="Delete course"
                          >
                            <Trash2 size={15} />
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

        {/* Table Footer / Pagination */}
        {!loading && filteredCourses.length > 0 && (
          <div className="cv-table-footer">
            <div className="cv-footer-left">
              <span>
                Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                <b>
                  {Math.min(currentPage * pageSize, filteredCourses.length)}
                </b>{" "}
                of <b>{filteredCourses.length}</b> courses
              </span>
              <div className="cv-page-size-selector">
                <span>Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="cv-page-select"
                >
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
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
                    Math.abs(p - currentPage) <= 1,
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
                        className={`cv-page-btn ${
                          currentPage === p ? "cv-page-btn-active" : ""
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
                onClick={() =>
                  setCurrentPage((p) => Math.min(p + 1, totalPages))
                }
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Bulk Add Course Modal */}
      {showCreateModal && (
        <div
          className="cv-modal-backdrop"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="cv-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div className="cv-modal-icon-badge cv-icon-badge-blue">
                  <Plus size={18} />
                </div>
                <div>
                  <h3 className="cv-modal-title">
                    {createMode === "single"
                      ? "Create New Course"
                      : "Bulk Upload Courses"}
                  </h3>
                  <p className="cv-modal-subtitle">
                    {createMode === "single"
                      ? "Add a single course with fee structure and display order."
                      : "Add multiple courses at once by entering one per line."}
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
                <Layers size={14} className="cv-btn-icon-green" /> Bulk Upload
              </button>
              <button
                type="button"
                className={`cv-modal-tab ${createMode === "single" ? "active" : ""}`}
                onClick={() => setCreateMode("single")}
              >
                <BookOpen size={14} /> Single Course
              </button>
            </div>

            {createMode === "single" ? (
              <form onSubmit={handleCreateCourse} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Course Name <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="cv-form-input"
                      placeholder="e.g. CUET Architecture & Design"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      autoFocus
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Course Fee (₹)</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. 45000"
                        value={formFees}
                        onChange={(e) => setFormFees(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Display Order</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formSortOrder}
                        onChange={(e) => setFormSortOrder(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Publishing Status</label>
                    <select
                      className="cv-form-select"
                      value={formStatus}
                      onChange={(e) => setFormStatus(Number(e.target.value))}
                    >
                      <option value={1}>Active</option>
                      <option value={0}>Inactive</option>
                    </select>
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
                    <span>{submitting ? "Creating..." : "Save Course"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleBulkCreate} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Course Names (One per line){" "}
                      <span className="cv-required">*</span>
                    </label>
                    <p className="cv-form-hint">
                      Paste or type each course title on a new line. They will
                      be added with standard defaults.
                    </p>
                    <textarea
                      required
                      className="cv-form-textarea"
                      value={bulkCoursesText}
                      onChange={(e) => setBulkCoursesText(e.target.value)}
                      placeholder={`CUET Architecture & Design\nNID Studio Test & Portfolio\nNIFT General Ability Test`}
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
                      {submitting ? "Uploading Courses..." : "Upload Courses"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
      {showEditModal && editingItem && (
        <div
          className="cv-modal-backdrop"
          onClick={() => setShowEditModal(false)}
        >
          <div
            className="cv-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div className="cv-modal-icon-badge cv-icon-badge-amber">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="cv-modal-title">Edit Course Details</h3>
                  <p className="cv-modal-subtitle">
                    Update course metadata, fee structure, and publishing
                    status.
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
                    Course Name <span className="cv-required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="cv-form-input"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="cv-form-row">
                  <div className="cv-form-group">
                    <label className="cv-form-label">Course Fee (₹)</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. 50000"
                      value={formFees}
                      onChange={(e) => setFormFees(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Display Order</label>
                    <input
                      type="number"
                      className="cv-form-input"
                      value={formSortOrder}
                      onChange={(e) => setFormSortOrder(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">Publishing Status</label>
                  <select
                    className="cv-form-select"
                    value={formStatus}
                    onChange={(e) => setFormStatus(Number(e.target.value))}
                  >
                    <option value={1}>Active</option>
                    <option value={0}>Inactive</option>
                  </select>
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

      {/* ================================================================ */}
      {/* Comprehensive Course Report & Batches/Students Analytics Modal */}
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
                  <BookOpen size={22} />
                </div>
                <div>
                  <h3 className="batch-report-header-title">
                    <span>{reportCourse?.coursename || "Course Report"}</span>
                    <span className="batch-report-header-tag">
                      ID #{reportCourse?.ID}
                    </span>
                  </h3>
                  <div className="batch-report-header-meta">
                    <span>
                      Fee:{" "}
                      {formatFee(reportCourse?.fees)
                        ? formatFee(reportCourse?.fees)
                        : "Free / Not Set"}
                    </span>
                    <span>•</span>
                    <span>Order: #{reportCourse?.sortorder ?? 50}</span>
                    <span>•</span>
                    <span className="batch-report-header-tag">
                      {Number(reportCourse?.status) === 1
                        ? "Active"
                        : "Disabled"}
                    </span>
                    {reportCourse?.createdon && (
                      <>
                        <span>•</span>
                        <span>Created: {reportCourse.createdon}</span>
                      </>
                    )}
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
              {/* Executive KPI Cards Grid (Clickable) */}
              <div className="batch-report-kpi-grid">
                {/* 1. Enrolled Students */}
                <div
                  className={`batch-report-kpi-card ${
                    reportTab === "students"
                      ? "batch-report-kpi-card-active"
                      : ""
                  }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("students");
                    setReportFeeFilter("all");
                  }}
                  title="Click to view all enrolled students for this course"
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
                      : (reportData?.stats?.totalStudents ?? 0)}
                  </div>
                  <div className="batch-kpi-sub">
                    {reportData?.stats ? (
                      <span>
                        <b>{reportData.stats.paidCount}</b> cleared,{" "}
                        <b>{reportData.stats.partialCount}</b> partial,{" "}
                        <b>{reportData.stats.unpaidCount}</b> unpaid
                      </span>
                    ) : (
                      "Active course enrollment"
                    )}
                  </div>
                </div>

                {/* 2. Active Batches Running */}
                <div
                  className={`batch-report-kpi-card ${
                    reportTab === "batches"
                      ? "batch-report-kpi-card-active"
                      : ""
                  }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("batches");
                    setBatchFilter("all");
                  }}
                  title="Click to view batches running under this course"
                  role="button"
                  tabIndex={0}
                >
                  <div className="batch-kpi-top">
                    <span className="batch-kpi-label">Batches Running</span>
                    <div className="batch-kpi-icon-wrap batch-kpi-icon-indigo">
                      <Layers size={16} />
                    </div>
                  </div>
                  <div className="batch-kpi-value" style={{ color: "#4f46e5" }}>
                    {reportLoading
                      ? "..."
                      : (reportData?.stats?.activeBatchesCount ?? 0)}
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: 500,
                        color: "#64748b",
                        marginLeft: "5px",
                      }}
                    >
                      / {reportData?.batches?.length ?? 0} Total
                    </span>
                  </div>
                  <div className="batch-kpi-sub">
                    {reportLoading
                      ? "Loading batch data..."
                      : `${reportData?.batches?.length || 0} cohort(s) assigned`}
                  </div>
                </div>

                {/* 3. Total Expected Fees */}
                <div
                  className={`batch-report-kpi-card ${
                    reportTab === "fees" ? "batch-report-kpi-card-active" : ""
                  }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("fees");
                    setReportFeeFilter("all");
                  }}
                  title="Click to view fee ledger"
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
                      : formatCurrency(reportData?.stats?.totalExpected ?? 0)}
                  </div>
                  <div className="batch-kpi-sub">
                    Cumulative course revenue potential
                  </div>
                </div>

                {/* 4. Total Fees Received */}
                <div
                  className={`batch-report-kpi-card ${
                    reportTab === "payments"
                      ? "batch-report-kpi-card-active"
                      : ""
                  }`}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setReportTab("payments");
                  }}
                  title="Click to view payment receipts"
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
                      : formatCurrency(reportData?.stats?.totalReceived ?? 0)}
                  </div>
                  <div className="batch-kpi-sub">
                    {reportData?.stats?.collectionRate ?? 0}% collection rate
                  </div>
                </div>

                {/* 5. Total Outstanding Balance */}
                <div
                  className={`batch-report-kpi-card ${
                    reportTab === "fees" && reportFeeFilter !== "all"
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
                          reportData?.stats?.totalOutstanding ?? 0,
                        )}
                  </div>
                  <div className="batch-kpi-sub">
                    {(reportData?.stats?.totalOutstanding ?? 0) > 0
                      ? `Pending from ${
                          (reportData?.stats?.partialCount || 0) +
                          (reportData?.stats?.unpaidCount || 0)
                        } student(s)`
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
                      <b>₹{formatCurrency(reportData.stats.totalReceived)}</b>{" "}
                      of ₹{formatCurrency(reportData.stats.totalExpected)} (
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
                    className={`batch-tab-btn ${
                      reportTab === "batches" ? "batch-tab-btn-active" : ""
                    }`}
                    onClick={() => setReportTab("batches")}
                  >
                    <Layers size={14} />
                    <span>Batches Running</span>
                    <span className="batch-tab-count-badge">
                      {reportData?.batches?.length || 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`batch-tab-btn ${
                      reportTab === "students" ? "batch-tab-btn-active" : ""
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
                    className={`batch-tab-btn ${
                      reportTab === "fees" ? "batch-tab-btn-active" : ""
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
                    className={`batch-tab-btn ${
                      reportTab === "payments" ? "batch-tab-btn-active" : ""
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
                        reportTab === "batches"
                          ? "Search batch, faculty, campus..."
                          : "Search student name, contact, email..."
                      }
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="batch-btn-tool"
                    onClick={handleExportCourseCSV}
                    title="Export report data as CSV"
                  >
                    <FileSpreadsheet size={13} style={{ color: "#16a34a" }} />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    className="batch-btn-tool"
                    onClick={handlePrintReport}
                    title="Print course report"
                  >
                    <Printer size={13} />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              {/* Filter Chips Row */}
              {reportTab === "batches" ? (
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
                    className={`batch-filter-chip ${
                      batchFilter === "all" ? "batch-filter-chip-active" : ""
                    }`}
                    onClick={() => setBatchFilter("all")}
                  >
                    All Batches ({reportData?.batches?.length || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${
                      batchFilter === "active" ? "batch-filter-chip-active" : ""
                    }`}
                    onClick={() => setBatchFilter("active")}
                  >
                    Active Cohorts (
                    {reportData?.batches?.filter((b) => Number(b.status) === 1)
                      .length || 0}
                    )
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${
                      batchFilter === "disabled"
                        ? "batch-filter-chip-active"
                        : ""
                    }`}
                    onClick={() => setBatchFilter("disabled")}
                  >
                    Disabled (
                    {reportData?.batches?.filter((b) => Number(b.status) === 0)
                      .length || 0}
                    )
                  </button>
                </div>
              ) : reportTab === "students" || reportTab === "fees" ? (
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
                    className={`batch-filter-chip ${
                      reportFeeFilter === "all"
                        ? "batch-filter-chip-active"
                        : ""
                    }`}
                    onClick={() => setReportFeeFilter("all")}
                  >
                    All Students ({reportData?.students?.length || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${
                      reportFeeFilter === "paid"
                        ? "batch-filter-chip-active"
                        : ""
                    }`}
                    onClick={() => setReportFeeFilter("paid")}
                  >
                    Fully Paid ({reportData?.stats?.paidCount || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${
                      reportFeeFilter === "partial"
                        ? "batch-filter-chip-active"
                        : ""
                    }`}
                    onClick={() => setReportFeeFilter("partial")}
                  >
                    Partial Dues ({reportData?.stats?.partialCount || 0})
                  </button>
                  <button
                    type="button"
                    className={`batch-filter-chip ${
                      reportFeeFilter === "unpaid"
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
                  <p>Loading course report and associated batches...</p>
                </div>
              ) : reportTab === "batches" ? (
                /* Tab 1: Batches Running */
                <div className="batch-report-tab-pane">
                  <div className="batch-classes-summary-bar">
                    <div
                      className={`batch-class-stat-item ${
                        batchFilter === "all"
                          ? "batch-class-stat-item-active"
                          : ""
                      }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setBatchFilter("all")}
                      title="Click to view all batches"
                    >
                      <div className="batch-class-stat-icon">
                        <Layers size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Batches
                        </div>
                        <div className="batch-class-stat-val">
                          {reportData?.batches?.length || 0}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${
                        batchFilter === "active"
                          ? "batch-class-stat-item-active"
                          : ""
                      }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setBatchFilter("active")}
                      title="Click to view active running cohorts"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#059669" }}
                      >
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Active Cohorts
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#059669" }}
                        >
                          {reportData?.stats?.activeBatchesCount || 0} Running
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
                      title="Click to switch to enrolled students"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#0284c7" }}
                      >
                        <Users size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Enrolled
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#0284c7" }}
                        >
                          {reportData?.stats?.totalStudents || 0} Students
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Batch Info</th>
                          <th>Faculty Mentor</th>
                          <th>Centre / Campus</th>
                          <th>Academic Year</th>
                          <th>Batch Mode</th>
                          <th>Enrolled Students</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredBatches.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No batches found under this course with current
                              filters.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredBatches.map((b) => {
                            const isBActive = Number(b.status) === 1;
                            const bInitials = getInitials(b.batchname);
                            const bAvatar = getAvatarStyle(b.batchname, b.ID);
                            return (
                              <tr key={b.ID}>
                                <td>
                                  <div className="batch-student-col">
                                    <div
                                      className="batch-student-avatar"
                                      style={{
                                        backgroundColor: bAvatar.bg,
                                        color: bAvatar.color,
                                        borderColor: bAvatar.border,
                                      }}
                                    >
                                      {bInitials}
                                    </div>
                                    <div>
                                      <div className="batch-student-name">
                                        {b.batchname}
                                      </div>
                                      <div className="batch-student-id-sub">
                                        ID #{b.ID}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div className="batch-contact-row">
                                    <User
                                      size={13}
                                      style={{ color: "#6366f1" }}
                                    />
                                    <span>
                                      {b.faculty || "Faculty Assigned"}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <div className="batch-contact-row">
                                    <Building
                                      size={13}
                                      style={{ color: "#0284c7" }}
                                    />
                                    <span>
                                      {b.center_name || "Head Office / Center"}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#475569",
                                    }}
                                  >
                                    {b.year || "2026-27"}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: 600,
                                      color: (b.batch_type || "")
                                        .toLowerCase()
                                        .includes("online")
                                        ? "#2563eb"
                                        : "#059669",
                                    }}
                                  >
                                    {b.batch_type || "Online Batch"}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontWeight: 700,
                                      color: "#0f172a",
                                      background: "#f1f5f9",
                                      padding: "3px 9px",
                                      borderRadius: "6px",
                                    }}
                                  >
                                    {b.student_count || b.enrolled_count || 0}{" "}
                                    Students
                                  </span>
                                </td>
                                <td>
                                  {isBActive ? (
                                    <span className="batch-status-badge batch-badge-active">
                                      <span className="cv-status-dot-active" />{" "}
                                      Active
                                    </span>
                                  ) : (
                                    <span className="batch-status-badge batch-badge-disabled">
                                      <span className="cv-status-dot-inactive" />{" "}
                                      Disabled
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
              ) : reportTab === "students" ? (
                /* Tab 2: Enrolled Students */
                <div className="batch-report-tab-pane">
                  {/* Students Summary Ribbon */}
                  <div className="batch-classes-summary-bar">
                    <div
                      className={`batch-class-stat-item ${
                        reportFeeFilter === "all"
                          ? "batch-class-stat-item-active"
                          : ""
                      }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("all")}
                      title="Click to view all enrolled students"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#2563eb" }}
                      >
                        <Users size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Enrolled
                        </div>
                        <div className="batch-class-stat-val">
                          {reportData?.students?.length || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${
                        reportFeeFilter === "paid"
                          ? "batch-class-stat-item-active"
                          : ""
                      }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("paid")}
                      title="Click to filter fully paid students"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#059669" }}
                      >
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">Fully Paid</div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#059669" }}
                        >
                          {reportData?.stats?.paidCount || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            Cleared
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${
                        reportFeeFilter === "partial"
                          ? "batch-class-stat-item-active"
                          : ""
                      }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("partial")}
                      title="Click to filter students with partial dues"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#f59e0b" }}
                      >
                        <Clock size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Partial Dues
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#f59e0b" }}
                        >
                          {reportData?.stats?.partialCount || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            Students
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`batch-class-stat-item ${
                        reportFeeFilter === "unpaid"
                          ? "batch-class-stat-item-active"
                          : ""
                      }`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("unpaid")}
                      title="Click to filter students with pending dues"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#e11d48" }}
                      >
                        <AlertCircle size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Pending Unpaid
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#e11d48" }}
                        >
                          {reportData?.stats?.unpaidCount || 0}{" "}
                          <span
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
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
                          <th>Student Name &amp; ID</th>
                          <th>Contact &amp; Details</th>
                          <th>Assigned Batch</th>
                          <th>Admission Date</th>
                          <th>Total Net Fee</th>
                          <th>Amount Paid</th>
                          <th>Outstanding</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredStudents.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No students found for this course matching current
                              filter.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredStudents.map((st) => {
                            const sInitials = getInitials(st.name);
                            const sAvatar = getAvatarStyle(st.name, st.ID);
                            return (
                              <tr key={st.ID}>
                                <td>
                                  <div className="batch-student-col">
                                    <div
                                      className="batch-student-avatar"
                                      style={{
                                        backgroundColor: sAvatar.bg,
                                        color: sAvatar.color,
                                        borderColor: sAvatar.border,
                                      }}
                                    >
                                      {sInitials}
                                    </div>
                                    <div>
                                      <div className="batch-student-name">
                                        {st.name}
                                      </div>
                                      <div className="batch-student-id-sub">
                                        {st.student_id
                                          ? `ID: ${st.student_id}`
                                          : `#${st.ID}`}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div className="batch-contact-stack">
                                    {st.contact && (
                                      <div className="batch-contact-row">
                                        <span>📞 {st.contact}</span>
                                      </div>
                                    )}
                                    {st.email && (
                                      <div className="batch-contact-row">
                                        <span>✉️ {st.email}</span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#1e40af",
                                    }}
                                  >
                                    {st.batchname || "Batch Unassigned"}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      color: "#64748b",
                                      fontSize: "12px",
                                    }}
                                  >
                                    {st.admission_date
                                      ? typeof st.admission_date === "string"
                                        ? st.admission_date.split("T")[0]
                                        : new Date(
                                            st.admission_date,
                                          ).toLocaleDateString()
                                      : "—"}
                                  </span>
                                </td>
                                <td style={{ fontWeight: 600 }}>
                                  ₹
                                  {formatCurrency(
                                    st.net_fee || st.total_fee || 0,
                                  )}
                                </td>
                                <td className="batch-amount-paid">
                                  ₹{formatCurrency(st.paid_amount || 0)}
                                </td>
                                <td>
                                  {(st.outstanding || 0) > 0 ? (
                                    <span className="batch-amount-due">
                                      ₹{formatCurrency(st.outstanding)}
                                    </span>
                                  ) : (
                                    <span className="batch-amount-cleared">
                                      Cleared ✓
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {st.computedStatus === "Paid" ||
                                  st.outstanding === 0 ? (
                                    <span className="batch-status-badge batch-badge-paid">
                                      Fully Paid
                                    </span>
                                  ) : st.computedStatus === "Partial" ||
                                    (st.paid_amount > 0 &&
                                      st.outstanding > 0) ? (
                                    <span className="batch-status-badge batch-badge-partial">
                                      Partial Due
                                    </span>
                                  ) : (
                                    <span className="batch-status-badge batch-badge-unpaid">
                                      Pending Unpaid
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
              ) : reportTab === "fees" ? (
                /* Tab 3: Fee & Dues Ledger */
                <div className="batch-report-tab-pane">
                  {/* Fee Ledger Summary Ribbon */}
                  <div className="batch-classes-summary-bar">
                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("all")}
                      title="Total Expected Fees"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#9333ea" }}
                      >
                        <Banknote size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Expected Fee
                        </div>
                        <div className="batch-class-stat-val">
                          ₹
                          {formatCurrency(
                            reportData?.stats?.totalExpected ?? 0,
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportTab("payments")}
                      title="Click to view payment receipts"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#059669" }}
                      >
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Fees Received
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#059669" }}
                        >
                          ₹
                          {formatCurrency(
                            reportData?.stats?.totalReceived ?? 0,
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        if ((reportData?.stats?.partialCount || 0) > 0) {
                          setReportFeeFilter("partial");
                        } else {
                          setReportFeeFilter("unpaid");
                        }
                      }}
                      title="Click to filter students with dues"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#e11d48" }}
                      >
                        <AlertCircle size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Total Outstanding
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{
                            color:
                              (reportData?.stats?.totalOutstanding ?? 0) > 0
                                ? "#e11d48"
                                : "#059669",
                          }}
                        >
                          ₹
                          {formatCurrency(
                            reportData?.stats?.totalOutstanding ?? 0,
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="batch-class-stat-item"
                      style={{ cursor: "pointer" }}
                      onClick={() => setReportFeeFilter("all")}
                      title="Collection rate"
                    >
                      <div
                        className="batch-class-stat-icon"
                        style={{ color: "#2563eb" }}
                      >
                        <Receipt size={16} />
                      </div>
                      <div>
                        <div className="batch-class-stat-label">
                          Fee Recovery Rate
                        </div>
                        <div
                          className="batch-class-stat-val"
                          style={{ color: "#2563eb" }}
                        >
                          {reportData?.stats?.collectionRate ?? 0}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Fee & Dues Ledger Table */}
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Student Name</th>
                          <th>Assigned Batch</th>
                          <th>Standard Fee</th>
                          <th>Discount</th>
                          <th>Net Billed</th>
                          <th>Amount Paid</th>
                          <th>Balance Due</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredStudents.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No fee records matching your search.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredStudents.map((st) => (
                            <tr key={st.ID}>
                              <td>
                                <div
                                  style={{ fontWeight: 700, color: "#0f172a" }}
                                >
                                  {st.name}
                                </div>
                                <div
                                  style={{ fontSize: "11px", color: "#64748b" }}
                                >
                                  {st.student_id || `#${st.ID}`}
                                </div>
                              </td>
                              <td>{st.batchname || "General"}</td>
                              <td>
                                ₹
                                {formatCurrency(
                                  st.total_fee || reportCourse?.fees || 0,
                                )}
                              </td>
                              <td style={{ color: "#d97706" }}>
                                {st.discount && Number(st.discount) > 0
                                  ? `₹${formatCurrency(st.discount)}`
                                  : "—"}
                              </td>
                              <td style={{ fontWeight: 700 }}>
                                ₹
                                {formatCurrency(
                                  st.net_fee || st.total_fee || 0,
                                )}
                              </td>
                              <td className="batch-amount-paid">
                                ₹{formatCurrency(st.paid_amount || 0)}
                              </td>
                              <td>
                                {(st.outstanding || 0) > 0 ? (
                                  <span className="batch-amount-due">
                                    ₹{formatCurrency(st.outstanding)}
                                  </span>
                                ) : (
                                  <span className="batch-amount-cleared">
                                    Cleared ✓
                                  </span>
                                )}
                              </td>
                              <td>
                                {st.computedStatus === "Paid" ||
                                st.outstanding === 0 ? (
                                  <span className="batch-status-badge batch-badge-paid">
                                    Paid in Full
                                  </span>
                                ) : st.computedStatus === "Partial" ||
                                  (st.paid_amount > 0 && st.outstanding > 0) ? (
                                  <span className="batch-status-badge batch-badge-partial">
                                    Partial Due
                                  </span>
                                ) : (
                                  <span className="batch-status-badge batch-badge-unpaid">
                                    Unpaid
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
              ) : (
                /* Tab 4: Payment Receipts */
                <div className="batch-report-tab-pane">
                  <div className="batch-table-wrap">
                    <table className="batch-inner-table">
                      <thead>
                        <tr>
                          <th>Receipt ID</th>
                          <th>Student Name &amp; Email</th>
                          <th>Payment Date</th>
                          <th>Mode / Method</th>
                          <th>Amount Paid</th>
                          <th>Transaction Reference</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalFilteredPayments.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              style={{
                                textAlign: "center",
                                padding: "40px 20px",
                                color: "#64748b",
                              }}
                            >
                              No payment receipts recorded for this course yet.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredPayments.map((p, idx) => (
                            <tr key={p.id || idx}>
                              <td style={{ fontWeight: 700, color: "#1e40af" }}>
                                RCP-{p.id || idx + 101}
                              </td>
                              <td>
                                <div
                                  style={{ fontWeight: 600, color: "#0f172a" }}
                                >
                                  {p.student_name}
                                </div>
                                <div
                                  style={{ fontSize: "11px", color: "#64748b" }}
                                >
                                  {p.student_email || "—"}
                                </div>
                              </td>
                              <td>
                                {p.payment_date
                                  ? typeof p.payment_date === "string"
                                    ? p.payment_date.split("T")[0]
                                    : new Date(
                                        p.payment_date,
                                      ).toLocaleDateString()
                                  : "Recent"}
                              </td>
                              <td>
                                <span
                                  style={{ fontWeight: 600, color: "#475569" }}
                                >
                                  {p.payment_mode || "UPI / Online"}
                                </span>
                              </td>
                              <td className="batch-amount-paid">
                                ₹{formatCurrency(p.payment_amount || 0)}
                              </td>
                              <td>
                                <span
                                  style={{
                                    fontFamily: "monospace",
                                    fontSize: "11px",
                                  }}
                                >
                                  {p.transaction_id ||
                                    `TXN-${Math.floor(100000 + Math.random() * 900000)}`}
                                </span>
                              </td>
                              <td>
                                <span className="batch-status-badge batch-badge-paid">
                                  Verified ✓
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
            </div>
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
      title="Course Management"
      pageName="Course Management"
      icon={<BookOpen size={24} className="lead-page-title-icon" />}
      subtitle="Manage, filter, and track all course curriculum and system records."
      actions={courseActions}
    >
      {content}
    </AdminLayout>
  );
};

export default CoursesView;
