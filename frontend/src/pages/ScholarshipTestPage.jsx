import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  GraduationCap,
  Award,
  Search,
  Plus,
  RotateCw,
  Calendar,
  Clock,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Sparkles,
  Users,
  Save,
  Download,
  Phone,
  MapPin,
  TrendingUp,
  Layers,
  Pencil,
  Trash2,
  Star,
  Percent,
  BookOpen,
  Send,
  Check,
  FileText,
  BadgePercent,
  Compass,
} from "lucide-react";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import "./ScholarshipTestPage.css";

// Diverse, harmonious color palettes for candidate avatar badges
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
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const ScholarshipTestPage = () => {
  // Navigation View Tabs: 'applicants' | 'exams' | 'slabs'
  const [activeTab, setActiveTab] = useState("applicants");

  // Data state
  const [applicants, setApplicants] = useState([]);
  const [exams, setExams] = useState([]);
  const [slabs, setSlabs] = useState([]);
  const [stats, setStats] = useState({
    totalApplicants: 0,
    testsCompleted: 0,
    scholarshipsAwarded: 0,
    enrolledCount: 0,
    avgDiscount: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter state
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [slabFilter, setSlabFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");
  const [sortBy, setSortBy] = useState("rank-asc"); // 'rank-asc' | 'score-desc' | 'name-asc' | 'id-desc'

  // Multi-selection
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modals state
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showScorecardModal, setShowScorecardModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [activeApplicant, setActiveApplicant] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form: Register Applicant
  const [formName, setFormName] = useState("");
  const [formContact, setFormContact] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formState, setFormState] = useState("");
  const [formTargetCourse, setFormTargetCourse] = useState("NID DAT (B.Des & M.Des)");
  const [formCentre, setFormCentre] = useState("Delhi (Hauz Khas)");
  const [formExamId, setFormExamId] = useState(1);
  const [formRemarks, setFormRemarks] = useState("");

  // Form: Scorecard & Discount Evaluation
  const [scoreMarks, setScoreMarks] = useState("");
  const [scoreTotalMarks, setScoreTotalMarks] = useState(100);
  const [scorePercentage, setScorePercentage] = useState("");
  const [scoreRank, setScoreRank] = useState("");
  const [scoreSlab, setScoreSlab] = useState("");
  const [scoreDiscount, setScoreDiscount] = useState(0);
  const [scoreApprovalStatus, setScoreApprovalStatus] = useState("Scholarship Approved");
  const [scoreRemarks, setScoreRemarks] = useState("");

  // Form: Create Exam
  const [examTitle, setExamTitle] = useState("");
  const [examCode, setExamCode] = useState("");
  const [examDate, setExamDate] = useState("");
  const [examTime, setExamTime] = useState("11:00 AM - 12:30 PM");
  const [examMode, setExamMode] = useState("Online CBT");
  const [examTargetCourses, setExamTargetCourses] = useState("NID, NIFT, UCEED, NATA, Fine Arts");
  const [examMaxScholarship, setExamMaxScholarship] = useState(100);
  const [examQuestions, setExamQuestions] = useState(50);
  const [examDuration, setExamDuration] = useState(90);
  const [examTotalMarks, setExamTotalMarks] = useState(100);
  const [examDescription, setExamDescription] = useState("");

  // Toast Notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  // 1. Fetch Applicants
  const fetchApplicants = useCallback(async (isManual = false, overrideFilters = null) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const searchVal = overrideFilters && overrideFilters.search !== undefined
        ? overrideFilters.search
        : (debouncedSearch.trim() || undefined);
      const statusVal = overrideFilters && overrideFilters.status !== undefined
        ? overrideFilters.status
        : (statusFilter !== "all" ? statusFilter : undefined);
      const slabVal = overrideFilters && overrideFilters.slab !== undefined
        ? overrideFilters.slab
        : (slabFilter !== "all" ? slabFilter : undefined);
      const courseVal = overrideFilters && overrideFilters.course !== undefined
        ? overrideFilters.course
        : (courseFilter !== "all" ? courseFilter : undefined);
      const examVal = overrideFilters && overrideFilters.exam_id !== undefined
        ? overrideFilters.exam_id
        : (examFilter !== "all" ? examFilter : undefined);

      const res = await lmsAPI.getScholarshipApplicants({
        search: searchVal,
        status: statusVal,
        slab: slabVal,
        course: courseVal,
        exam_id: examVal,
      });

      if (res.data?.success && Array.isArray(res.data.applicants)) {
        setApplicants(res.data.applicants);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
        if (isManual) {
          showToast("success", "Scholarship applicant records refreshed!");
        }
      }
    } catch (err) {
      console.error("Failed to fetch scholarship applicants:", err);
      showToast("error", "Error loading scholarship records");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, statusFilter, slabFilter, courseFilter, examFilter]);

  const handleResetFilters = async () => {
    setSearch("");
    setStatusFilter("all");
    setSlabFilter("all");
    setCourseFilter("all");
    setExamFilter("all");
    setSortBy("id-desc");
    setSelectedIds([]);
    setCurrentPage(1);
    await fetchApplicants(true, {
      search: undefined,
      status: undefined,
      slab: undefined,
      course: undefined,
      exam_id: undefined,
    });
  };

  // 2. Fetch Exams & Slabs
  const fetchMetadata = useCallback(async () => {
    try {
      const [exRes, slabRes] = await Promise.all([
        lmsAPI.getScholarshipExams(),
        lmsAPI.getScholarshipSlabs(),
      ]);
      if (exRes.data?.success) setExams(exRes.data.exams || []);
      if (slabRes.data?.success) setSlabs(slabRes.data.slabs || []);
    } catch (err) {
      console.error("Error fetching scholarship metadata:", err);
    }
  }, []);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  // Distinct courses for filter dropdown
  const distinctCourses = useMemo(() => {
    const set = new Set();
    applicants.forEach((a) => {
      if (a.target_course) set.add(a.target_course);
    });
    return Array.from(set);
  }, [applicants]);

  // Filtered & Sorted Applicants
  const filteredApplicants = useMemo(() => {
    return [...applicants].sort((a, b) => {
      if (sortBy === "rank-asc") {
        return (a.rank_num || 9999) - (b.rank_num || 9999);
      }
      if (sortBy === "score-desc") {
        return (b.marks_obtained || 0) - (a.marks_obtained || 0);
      }
      if (sortBy === "name-asc") {
        return (a.name || "").localeCompare(b.name || "");
      }
      if (sortBy === "id-desc") {
        return b.id - a.id;
      }
      return 0;
    });
  }, [applicants, sortBy]);

  // Paginated Applicants
  const totalPages = Math.ceil(filteredApplicants.length / pageSize) || 1;
  const paginatedApplicants = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredApplicants.slice(start, start + pageSize);
  }, [filteredApplicants, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, slabFilter, courseFilter, examFilter, sortBy]);

  // Quick Card Filter Handlers
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setSlabFilter("all");
      setCourseFilter("all");
      setExamFilter("all");
      setSearch("");
    } else if (filterType === "awarded") {
      setStatusFilter("Scholarship Approved");
    } else if (filterType === "enrolled") {
      setStatusFilter("Enrolled");
    }
  };

  // Multi-selection
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(paginatedApplicants.map((a) => a.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Bulk Actions
  const handleBulkStatus = async (targetStatus) => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Mark ${selectedIds.length} candidate(s) as "${targetStatus}"?`,
      {
        title: "Bulk Status Update",
        confirmButtonText: `Yes, Mark as ${targetStatus}`,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.batchScholarshipApplicants("status", selectedIds, targetStatus);
      showSuccess(`Updated ${selectedIds.length} applicants to ${targetStatus}`);
      setSelectedIds([]);
      await fetchApplicants();
    } catch (err) {
      console.error("Bulk status error:", err);
      showError("Failed to update status");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Permanently delete ${selectedIds.length} selected candidate(s)? This cannot be undone.`,
      {
        title: "Delete Applicants",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.batchScholarshipApplicants("delete", selectedIds);
      showSuccess(`Deleted ${selectedIds.length} applicants`);
      setSelectedIds([]);
      await fetchApplicants();
    } catch (err) {
      console.error("Bulk delete error:", err);
      showError("Failed to delete selected applicants");
    }
  };

  // Single Delete
  const handleDeleteSingle = async (applicant) => {
    const confirmed = await showConfirm(
      `Delete scholarship applicant "${applicant.name}" (Roll No. ${applicant.roll_no || applicant.id})?`,
      {
        title: "Delete Applicant",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteScholarshipApplicant(applicant.id);
      showSuccess(`Deleted applicant "${applicant.name}"`);
      setSelectedIds((prev) => prev.filter((id) => id !== applicant.id));
      await fetchApplicants();
    } catch (err) {
      console.error("Delete applicant error:", err);
      showError("Failed to delete applicant record");
    }
  };

  // Open Scorecard Modal
  const openScorecardModal = (applicant) => {
    setActiveApplicant(applicant);
    setScoreMarks(applicant.marks_obtained !== null && applicant.marks_obtained !== undefined ? applicant.marks_obtained : "");
    setScoreTotalMarks(applicant.total_marks || 100);
    setScorePercentage(applicant.percentage || "");
    setScoreRank(applicant.rank_num || "");
    setScoreSlab(applicant.scholarship_slab || "100% Tuition Fee Waiver (Platinum)");
    setScoreDiscount(applicant.discount_percentage !== undefined ? applicant.discount_percentage : 100);
    setScoreApprovalStatus(applicant.approval_status || "Scholarship Approved");
    setScoreRemarks(applicant.remarks || "");
    setShowScorecardModal(true);
  };

  // Dynamic Score Calculation
  const handleMarksChange = (val) => {
    setScoreMarks(val);
    const marks = parseFloat(val);
    const total = parseFloat(scoreTotalMarks) || 100;
    if (!isNaN(marks) && total > 0) {
      const pct = Number(((marks / total) * 100).toFixed(2));
      setScorePercentage(pct);

      // Auto-suggest slab & discount
      if (pct >= 90) {
        setScoreSlab("100% Tuition Fee Waiver (Platinum)");
        setScoreDiscount(100);
      } else if (pct >= 80) {
        setScoreSlab("50% Tuition Fee Waiver (Gold)");
        setScoreDiscount(50);
      } else if (pct >= 70) {
        setScoreSlab("30% Tuition Fee Waiver (Silver)");
        setScoreDiscount(30);
      } else if (pct >= 60) {
        setScoreSlab("15% Tuition Fee Waiver (Bronze)");
        setScoreDiscount(15);
      } else {
        setScoreSlab("Direct Entry / Merit Consideration");
        setScoreDiscount(0);
      }
    }
  };

  // Save Scorecard & Discount
  const handleScorecardSubmit = async (e) => {
    e.preventDefault();
    if (!activeApplicant) return;

    setSubmitting(true);
    try {
      const payload = {
        marks_obtained: scoreMarks !== "" ? Number(scoreMarks) : null,
        total_marks: Number(scoreTotalMarks) || 100,
        percentage: scorePercentage !== "" ? Number(scorePercentage) : null,
        rank_num: scoreRank ? Number(scoreRank) : null,
        scholarship_slab: scoreSlab,
        discount_percentage: Number(scoreDiscount) || 0,
        approval_status: scoreApprovalStatus,
        remarks: scoreRemarks.trim(),
      };

      const res = await lmsAPI.updateScholarshipScorecard(activeApplicant.id, payload);
      if (res.data?.success) {
        showSuccess(
          `Scholarship score updated: ${scoreDiscount}% tuition waiver authorized for ${activeApplicant.name}!`
        );
        setShowScorecardModal(false);
        await fetchApplicants();
      } else {
        showToast("error", res.data?.message || "Failed to save scorecard");
      }
    } catch (err) {
      console.error("Scorecard error:", err);
      showToast("error", "Error saving scholarship scorecard");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Register Modal
  const openRegisterModal = () => {
    setFormName("");
    setFormContact("");
    setFormEmail("");
    setFormCity("");
    setFormState("");
    setFormTargetCourse("NID DAT (B.Des & M.Des)");
    setFormCentre("Delhi (Hauz Khas)");
    setFormExamId(exams[0]?.id || 1);
    setFormRemarks("");
    setShowRegisterModal(true);
  };

  // Save New Applicant
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast("error", "Candidate name is required");
      return;
    }
    if (!formContact.trim()) {
      showToast("error", "Contact number is required");
      return;
    }

    setSubmitting(true);
    try {
      const selectedExam = exams.find((x) => Number(x.id) === Number(formExamId));
      const payload = {
        exam_id: Number(formExamId) || 1,
        exam_name: selectedExam?.title || "PNDST 2026 - Pahal National Design Scholarship Test",
        name: formName.trim(),
        contact: formContact.trim(),
        email: formEmail.trim(),
        city: formCity.trim(),
        state: formState.trim(),
        target_course: formTargetCourse,
        centre: formCentre,
        test_status: "Test Scheduled",
        approval_status: "Pending Review",
        remarks: formRemarks.trim(),
      };

      const res = await lmsAPI.createScholarshipApplicant(payload);
      if (res.data?.success) {
        showSuccess(`Candidate "${formName.trim()}" registered for the scholarship entrance exam!`);
        setShowRegisterModal(false);
        await fetchApplicants();
      } else {
        showToast("error", res.data?.message || "Failed to register candidate");
      }
    } catch (err) {
      console.error("Register applicant error:", err);
      showToast("error", "Error registering applicant");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit Modal
  const openEditModal = (applicant) => {
    setActiveApplicant(applicant);
    setFormName(applicant.name || "");
    setFormContact(applicant.contact || "");
    setFormEmail(applicant.email || "");
    setFormCity(applicant.city || "");
    setFormState(applicant.state || "");
    setFormTargetCourse(applicant.target_course || "NID DAT (B.Des & M.Des)");
    setFormCentre(applicant.centre || "Delhi (Hauz Khas)");
    setFormRemarks(applicant.remarks || "");
    setShowEditModal(true);
  };

  // Save Edit Details
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!activeApplicant) return;

    setSubmitting(true);
    try {
      const payload = {
        name: formName.trim(),
        contact: formContact.trim(),
        email: formEmail.trim(),
        city: formCity.trim(),
        state: formState.trim(),
        target_course: formTargetCourse,
        centre: formCentre,
        remarks: formRemarks.trim(),
      };

      const res = await lmsAPI.updateScholarshipApplicant(activeApplicant.id, payload);
      if (res.data?.success) {
        showSuccess(`Applicant details updated for "${formName.trim()}"`);
        setShowEditModal(false);
        await fetchApplicants();
      } else {
        showToast("error", res.data?.message || "Failed to update details");
      }
    } catch (err) {
      console.error("Edit applicant error:", err);
      showToast("error", "Error updating applicant details");
    } finally {
      setSubmitting(false);
    }
  };

  // Save New Exam Drive
  const handleCreateExamSubmit = async (e) => {
    e.preventDefault();
    if (!examTitle.trim()) {
      showToast("error", "Exam title is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: examTitle.trim(),
        code: examCode.trim() || `PNDST-${new Date().getFullYear()}`,
        exam_date: examDate || null,
        exam_time: examTime.trim(),
        mode: examMode,
        target_courses: examTargetCourses.trim(),
        max_scholarship: Number(examMaxScholarship) || 100,
        total_questions: Number(examQuestions) || 50,
        duration_minutes: Number(examDuration) || 90,
        total_marks: Number(examTotalMarks) || 100,
        description: examDescription.trim(),
      };

      const res = await lmsAPI.createScholarshipExam(payload);
      if (res.data?.success) {
        showSuccess(`Scholarship Exam Drive "${examTitle.trim()}" created successfully!`);
        setShowCreateExamModal(false);
        await fetchMetadata();
      } else {
        showToast("error", res.data?.message || "Failed to create exam drive");
      }
    } catch (err) {
      console.error("Create exam error:", err);
      showToast("error", "Error creating exam drive");
    } finally {
      setSubmitting(false);
    }
  };

  // Export Data to CSV
  const handleExportCSV = () => {
    if (filteredApplicants.length === 0) {
      showToast("error", "No records available to export");
      return;
    }

    const headers = [
      "Roll No",
      "Candidate Name",
      "Contact",
      "Email",
      "City",
      "State",
      "Target Course",
      "Centre",
      "Marks",
      "Total Marks",
      "Percentage",
      "Rank",
      "Scholarship Slab",
      "Discount %",
      "Status",
      "Exam Name",
      "Date",
    ];

    const rows = filteredApplicants.map((a) => [
      a.roll_no || `ID-${a.id}`,
      `"${(a.name || "").replace(/"/g, '""')}"`,
      `"${a.contact || ""}"`,
      `"${a.email || ""}"`,
      `"${a.city || ""}"`,
      `"${a.state || ""}"`,
      `"${(a.target_course || "").replace(/"/g, '""')}"`,
      `"${a.centre || ""}"`,
      a.marks_obtained !== null ? a.marks_obtained : "N/A",
      a.total_marks || 100,
      a.percentage !== null ? `${a.percentage}%` : "N/A",
      a.rank_num || "N/A",
      `"${a.scholarship_slab || "Direct Entry"}"`,
      `${a.discount_percentage || 0}%`,
      `"${a.approval_status || "Pending"}"`,
      `"${(a.exam_name || "").replace(/"/g, '""')}"`,
      `"${a.created_at ? new Date(a.created_at).toLocaleDateString() : ""}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `pahal_scholarship_applicants_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast("success", "Exported scholarship applicants CSV!");
  };

  // Header Actions
  const headerActions = (
    <div className="cv-header-actions">
      {/* View Switcher Tabs */}
      <div className="sc-nav-tabs">
        <button
          type="button"
          className={`sc-nav-tab ${activeTab === "applicants" ? "active" : ""}`}
          onClick={() => setActiveTab("applicants")}
        >
          <GraduationCap size={15} />
          <span>Applicants &amp; Scorecards</span>
        </button>
        <button
          type="button"
          className={`sc-nav-tab ${activeTab === "exams" ? "active" : ""}`}
          onClick={() => setActiveTab("exams")}
        >
          <Award size={15} />
          <span>Scholarship Exam Drives</span>
        </button>
        <button
          type="button"
          className={`sc-nav-tab ${activeTab === "slabs" ? "active" : ""}`}
          onClick={() => setActiveTab("slabs")}
        >
          <BadgePercent size={15} />
          <span>Criteria Slabs Matrix</span>
        </button>
      </div>

      {/* Export CSV */}
      <button
        type="button"
        className="cv-btn-secondary"
        onClick={handleExportCSV}
        title="Download CSV report of scholarship applicants"
      >
        <Download size={14} className="cv-btn-icon-green" />
        <span>Export CSV</span>
      </button>

      {/* Refresh */}
      <button
        type="button"
        className={`cv-btn-secondary ${refreshing ? "cv-spinning" : ""}`}
        onClick={() => fetchApplicants(true)}
        title="Refresh records from database"
      >
        <RotateCw size={14} />
      </button>

      {/* Register Applicant Button */}
      <button
        type="button"
        className="cv-btn-primary"
        onClick={openRegisterModal}
        title="Register new student for the scholarship entrance exam"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Register Applicant</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Scholarship Test"
      pageName="Scholarship Test"
      icon={<GraduationCap size={24} className="lead-page-title-icon" />}
      subtitle="Manage Scholarship Test"
      actions={headerActions}
    >
      <div className="sc-modern-container">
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

        {/* 4 KPI Summary Cards Grid matching CoursesView & TestSeriesPage Design */}
        <div className="cv-kpi-grid">
          {/* Card 1: TOTAL APPLICANTS */}
          <div
            className={`cv-kpi-card cv-card-blue ${
              statusFilter === "all" ? "cv-card-selected" : ""
            }`}
            onClick={() => handleCardFilterClick("all")}
            role="button"
            tabIndex={0}
            title="Click to view all applicants (clear filters)"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL APPLICANTS</span>
              <span className="cv-kpi-chip cv-chip-blue">
                <Users size={11} /> All Registrations
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{stats.totalApplicants || applicants.length}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <GraduationCap size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: TESTS EVALUATED */}
          <div
            className="cv-kpi-card cv-card-purple"
            role="button"
            tabIndex={0}
            title="Applicants who completed the entrance test"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TESTS EVALUATED</span>
              <span className="cv-kpi-chip cv-chip-purple">
                <CheckCircle2 size={11} /> Scorecards Ready
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">
                {stats.testsCompleted || applicants.filter((a) => a.test_status === "Test Completed").length}
              </div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <Award size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: SCHOLARSHIPS AWARDED */}
          <div
            className={`cv-kpi-card cv-card-green ${
              statusFilter === "Scholarship Approved" ? "cv-card-selected-green" : ""
            }`}
            onClick={() => handleCardFilterClick("awarded")}
            role="button"
            tabIndex={0}
            title="Applicants granted fee concessions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">SCHOLARSHIPS AWARDED</span>
              <span className="cv-kpi-chip cv-chip-green">
                <BadgePercent size={11} /> Avg {stats.avgDiscount || 45}% Off
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">
                {stats.scholarshipsAwarded || applicants.filter((a) => a.discount_percentage > 0).length}
              </div>
              <div className="cv-kpi-icon-box cv-box-green">
                <Star size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: ENROLLED SCHOLARS */}
          <div
            className={`cv-kpi-card cv-card-red ${
              statusFilter === "Enrolled" ? "cv-card-selected-red" : ""
            }`}
            onClick={() => handleCardFilterClick("enrolled")}
            role="button"
            tabIndex={0}
            title="Scholars enrolled into regular coaching batches"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ENROLLED SCHOLARS</span>
              <span className="cv-kpi-chip cv-chip-red">
                <TrendingUp size={11} /> Converted
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">
                {stats.enrolledCount || applicants.filter((a) => a.approval_status === "Enrolled").length}
              </div>
              <div className="cv-kpi-icon-box cv-box-red">
                <Users size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            TAB 1: APPLICANTS & SCORECARDS (CONTROL TABLE)
            ========================================================================= */}
        {activeTab === "applicants" && (
          <div>
            {/* Search & Filter Toolbar */}
            <div className="cv-toolbar-card">
              {/* Left: Search box */}
              <div className="cv-search-container">
                <Search size={16} className="cv-search-magnifier" />
                <input
                  type="text"
                  className="cv-search-control"
                  placeholder="Search by name, roll no, mobile, email, course, city..."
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

              {/* Right: Dropdowns */}
              <div className="cv-controls-group" style={{ flexWrap: "wrap" }}>
                {/* Approval Status Filter */}
                <div className="cv-select-wrap">
                  <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Approval Statuses</option>
                    <option value="Scholarship Approved">Scholarship Approved</option>
                    <option value="Enrolled">Enrolled in Batch</option>
                    <option value="Pending Review">Pending Review</option>
                    <option value="Rejected">Rejected / Not Qualified</option>
                  </select>
                </div>

                {/* Scholarship Slab Filter */}
                <div className="cv-select-wrap">
                  <BadgePercent size={13} className="cv-select-lead-icon cv-lead-purple" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={slabFilter}
                    onChange={(e) => setSlabFilter(e.target.value)}
                  >
                    <option value="all">All Scholarship Slabs</option>
                    <option value="Platinum">100% Waiver (Platinum)</option>
                    <option value="Gold">50% Waiver (Gold)</option>
                    <option value="Silver">30% Waiver (Silver)</option>
                    <option value="Bronze">15% Waiver (Bronze)</option>
                    <option value="Direct Entry">Direct Entry (0%)</option>
                  </select>
                </div>

                {/* Target Course Filter */}
                <div className="cv-select-wrap">
                  <BookOpen size={13} className="cv-select-lead-icon cv-lead-blue" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                  >
                    <option value="all">All Target Courses</option>
                    {distinctCourses.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort By Filter */}
                <div className="cv-select-wrap">
                  <ArrowUpDown size={13} className="cv-select-lead-icon cv-lead-amber" />
                  <select
                    className="cv-native-select cv-select-with-lead"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="rank-asc">National Rank (High to Low)</option>
                    <option value="score-desc">Test Score (High to Low)</option>
                    <option value="name-asc">Candidate Name (A-Z)</option>
                    <option value="id-desc">Latest Registered (ID)</option>
                  </select>
                </div>

                {/* Refresh */}
                <button
                  type="button"
                  className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
                  onClick={handleResetFilters}
                  title="Refresh applicants & reset all filters"
                >
                  <RotateCw size={16} />
                </button>
              </div>
            </div>

            {/* Bulk Action Bar */}
            {selectedIds.length > 0 && (
              <div className="cv-bulk-banner">
                <div className="cv-bulk-info">
                  <span className="cv-bulk-pill">{selectedIds.length}</span>
                  <span>Candidate(s) selected</span>
                </div>
                <div className="cv-bulk-buttons">
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-active"
                    onClick={() => handleBulkStatus("Scholarship Approved")}
                  >
                    <CheckCircle2 size={14} /> Approve Scholarship
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-active"
                    style={{ background: "#4338ca", borderColor: "#3730a3" }}
                    onClick={() => handleBulkStatus("Enrolled")}
                  >
                    <GraduationCap size={14} /> Mark as Enrolled
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-delete"
                    onClick={handleBulkDelete}
                  >
                    <Trash2 size={14} /> Delete Selected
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

            {/* Main Applicants Table Card */}
            <div className="cv-table-card">
              <div className="cv-table-responsive">
                <table className="cv-modern-table">
                  <thead>
                    <tr>
                      <th className="cv-th-select" style={{ width: "38px" }}>
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={
                            paginatedApplicants.length > 0 &&
                            selectedIds.length === paginatedApplicants.length
                          }
                          onChange={handleSelectAll}
                          aria-label="Select all applicants"
                        />
                      </th>
                      <th style={{ width: "32%" }}>
                        <span className="cv-th-content">
                          <GraduationCap size={13} className="cv-th-icon cv-icon-blue" />
                          CANDIDATE &amp; CONTACT
                        </span>
                      </th>
                      <th style={{ width: "18%" }}>
                        <span className="cv-th-content">
                          <BookOpen size={13} className="cv-th-icon cv-icon-purple" />
                          TARGET COURSE &amp; CENTRE
                        </span>
                      </th>
                      <th style={{ width: "16%" }}>
                        <span className="cv-th-content">
                          <Award size={13} className="cv-th-icon cv-icon-amber" />
                          TEST PERFORMANCE
                        </span>
                      </th>
                      <th style={{ width: "24%" }}>
                        <span className="cv-th-content">
                          <BadgePercent size={13} className="cv-th-icon cv-icon-teal" />
                          SCHOLARSHIP &amp; STATUS
                        </span>
                      </th>
                      <th className="cv-th-actions" style={{ width: "10%", textAlign: "right" }}>
                        <span className="cv-th-content" style={{ justifyContent: "flex-end" }}>
                          <Sparkles size={13} className="cv-th-icon cv-icon-rose" />
                          ACTIONS
                        </span>
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="cv-loading-cell">
                          <div className="cv-skeleton-loader">
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                          </div>
                        </td>
                      </tr>
                    ) : filteredApplicants.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="cv-empty-cell">
                          <div className="cv-empty-state">
                            <div className="cv-empty-icon-wrapper">
                              <GraduationCap size={36} className="cv-empty-icon" />
                            </div>
                            <h4>No Scholarship Applicants Found</h4>
                            <p>Try resetting your search query or filter parameters.</p>
                            {(search ||
                              statusFilter !== "all" ||
                              slabFilter !== "all" ||
                              courseFilter !== "all") && (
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
                      paginatedApplicants.map((item) => {
                        const isSelected = selectedIds.includes(item.id);
                        const avatarStyle = getAvatarStyle(item.name, item.id);
                        const initials = getInitials(item.name);
                        const cleanPhone = (item.contact || "").replace(/\D/g, "");

                        // Slab style determination
                        const slabStr = (item.scholarship_slab || "").toLowerCase();
                        let slabClass = "sc-slab-none";
                        if (slabStr.includes("100") || slabStr.includes("platinum")) {
                          slabClass = "sc-slab-platinum";
                        } else if (slabStr.includes("50") || slabStr.includes("gold")) {
                          slabClass = "sc-slab-gold";
                        } else if (slabStr.includes("30") || slabStr.includes("silver")) {
                          slabClass = "sc-slab-silver";
                        } else if (slabStr.includes("15") || slabStr.includes("bronze")) {
                          slabClass = "sc-slab-bronze";
                        }

                        // Approval status determination
                        const stStr = (item.approval_status || "Pending Review").toLowerCase();
                        let statusClass = "sc-status-pending";
                        let dotClass = "sc-dot-pending";
                        if (stStr.includes("approved")) {
                          statusClass = "sc-status-approved";
                          dotClass = "sc-dot-approved";
                        } else if (stStr.includes("enrolled")) {
                          statusClass = "sc-status-enrolled";
                          dotClass = "sc-dot-enrolled";
                        } else if (stStr.includes("reject")) {
                          statusClass = "sc-status-rejected";
                          dotClass = "sc-dot-rejected";
                        }

                        return (
                          <tr
                            key={item.id}
                            className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                          >
                            {/* Checkbox */}
                            <td className="cv-td-select">
                              <input
                                type="checkbox"
                                className="cv-checkbox"
                                checked={isSelected}
                                onChange={() => handleSelectOne(item.id)}
                                aria-label={`Select ${item.name}`}
                              />
                            </td>

                            {/* Candidate & Contact (Integrated Column) */}
                            <td>
                              <div className="sc-candidate-integrated">
                                <div
                                  className="sc-avatar-compact"
                                  style={{
                                    backgroundColor: avatarStyle.bg,
                                    color: avatarStyle.color,
                                    borderColor: avatarStyle.border,
                                  }}
                                  title={item.name}
                                >
                                  {initials}
                                </div>
                                <div className="sc-candidate-block">
                                  <span
                                    className="sc-candidate-name-link"
                                    onClick={() => openScorecardModal(item)}
                                    title="Click to view/update scorecard"
                                  >
                                    {item.name}
                                  </span>
                                  <div className="sc-sub-contact-row">
                                    <span className="sc-roll-pill">
                                      {item.roll_no || `#${item.id}`}
                                    </span>
                                    {cleanPhone ? (
                                      <a
                                        href={`https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(
                                          `Hello ${item.name}, regarding your Pahal Design Scholarship Entrance Test results...`
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="sc-whatsapp-btn-micro"
                                        title={`Chat with ${item.name} on WhatsApp`}
                                      >
                                        <Send size={9} />
                                      </a>
                                    ) : null}
                                    <span className="sc-phone-text">{item.contact || "N/A"}</span>
                                    <span className="cv-meta-separator">•</span>
                                    <span className="sc-city-text">
                                      {item.city ? `${item.city}` : "Candidate"}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Target Course & Centre (Stacked) */}
                            <td>
                              <div className="sc-course-centre-col">
                                <span className="sc-course-badge" title={item.target_course}>
                                  <BookOpen size={10} />
                                  <span>{item.target_course || "Design Aptitude"}</span>
                                </span>
                                <span className="sc-centre-text">
                                  <MapPin size={10} style={{ display: "inline", marginRight: "3px" }} />
                                  {item.centre || "Delhi (Hauz Khas)"}
                                </span>
                              </div>
                            </td>

                            {/* Test Performance (Marks, %, Rank Stacked) */}
                            <td>
                              <div className="sc-perf-col">
                                {item.marks_obtained !== null && item.marks_obtained !== undefined ? (
                                  <>
                                    <span className="sc-perf-score">
                                      {item.marks_obtained} / {item.total_marks || 100} M{" "}
                                      <span style={{ color: "#2563eb", fontWeight: 700 }}>
                                        ({item.percentage || Math.round(item.marks_obtained)}%)
                                      </span>
                                    </span>
                                    {item.rank_num ? (
                                      <span className="sc-rank-chip">
                                        <Award size={10} /> Rank #{item.rank_num}
                                      </span>
                                    ) : (
                                      <span style={{ fontSize: "10.5px", color: "#64748b" }}>
                                        Scorecard Ready
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <span style={{ fontSize: "11.5px", color: "#f59e0b", fontWeight: 600 }}>
                                    <Clock size={10} style={{ display: "inline", marginRight: "3px" }} />
                                    {item.test_status || "Test Scheduled"}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Scholarship Awarded Slab & Status (Stacked) */}
                            <td>
                              <div className="sc-slab-status-col">
                                <span className={`sc-slab-badge ${slabClass}`} title={item.scholarship_slab}>
                                  <Star size={10} />
                                  <span>
                                    {item.discount_percentage
                                      ? `${item.discount_percentage}% Tuition Waiver`
                                      : item.scholarship_slab || "Direct Entry"}
                                  </span>
                                </span>
                                <span
                                  className={`sc-status-pill ${statusClass}`}
                                  onClick={() => openScorecardModal(item)}
                                  title="Click to update authorization"
                                >
                                  <span className={`sc-dot ${dotClass}`} />
                                  <span>{item.approval_status || "Pending"}</span>
                                </span>
                              </div>
                            </td>

                            {/* Actions: Scorecard, Edit, Delete */}
                            <td className="cv-td-actions" style={{ textAlign: "right" }}>
                              <div className="cv-actions-row" style={{ justifyContent: "flex-end" }}>
                                <button
                                  type="button"
                                  className="sc-action-score-btn"
                                  onClick={() => openScorecardModal(item)}
                                  title="Evaluate test marks & grant scholarship waiver"
                                >
                                  <Award size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-edit"
                                  onClick={() => openEditModal(item)}
                                  title="Edit candidate personal details"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-delete"
                                  onClick={() => handleDeleteSingle(item)}
                                  title="Delete applicant record"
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

              {/* Pagination Controls */}
              {!loading && filteredApplicants.length > 0 && (
                <div className="cv-table-footer">
                  <div className="cv-footer-left">
                    <span>
                      Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                      <b>{Math.min(currentPage * pageSize, filteredApplicants.length)}</b> of{" "}
                      <b>{filteredApplicants.length}</b> records
                    </span>
                    <div className="cv-page-size-selector">
                      <span>Per page:</span>
                      <select
                        className="cv-page-select"
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                        }}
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
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      title="Previous page"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                      .map((pageNum, idx, arr) => {
                        const showEllipsis = idx > 0 && pageNum - arr[idx - 1] > 1;
                        return (
                          <React.Fragment key={pageNum}>
                            {showEllipsis && <span className="cv-page-ellipsis">...</span>}
                            <button
                              type="button"
                              className={`cv-page-btn ${
                                currentPage === pageNum ? "cv-page-btn-active" : ""
                              }`}
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </button>
                          </React.Fragment>
                        );
                      })}

                    <button
                      type="button"
                      className="cv-page-btn"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      title="Next page"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 2: SCHOLARSHIP EXAM DRIVES
            ========================================================================= */}
        {activeTab === "exams" && (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div>
                <h3 style={{ fontSize: "16px", fontWeight: 750, color: "#0f172a", margin: "0 0 4px 0" }}>
                  Active National Scholarship Drives
                </h3>
                <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                  Entrance exam assessments open for applicant registrations and computer-based test (CBT) attempts.
                </p>
              </div>

              <button
                type="button"
                className="cv-btn-primary"
                onClick={() => setShowCreateExamModal(true)}
              >
                <Plus size={15} />
                <span>Schedule New Scholarship Drive</span>
              </button>
            </div>

            <div className="sc-exam-grid">
              {exams.map((exam) => (
                <div key={exam.id} className="sc-exam-card">
                  <div>
                    <div className="sc-exam-header">
                      <span className="sc-exam-code-pill">{exam.code || `SCH-${exam.id}`}</span>
                      <span className="sc-exam-status-active">
                        <span className="sc-dot sc-dot-approved" />
                        <span>{exam.status || "Active"}</span>
                      </span>
                    </div>

                    <h4 className="sc-exam-title">{exam.title}</h4>

                    {exam.description && <p className="sc-exam-desc">{exam.description}</p>}

                    <div className="sc-exam-specs-row">
                      <div className="sc-spec-item">
                        <Calendar size={13} style={{ color: "#2563eb" }} />
                        <span>{exam.exam_date ? new Date(exam.exam_date).toLocaleDateString() : "Next Sunday"}</span>
                      </div>
                      <div className="sc-spec-item">
                        <Clock size={13} style={{ color: "#64748b" }} />
                        <span>{exam.duration_minutes || 90} Mins</span>
                      </div>
                      <div className="sc-spec-item">
                        <Award size={13} style={{ color: "#d97706" }} />
                        <span>Max {exam.max_scholarship || 100}% Waiver</span>
                      </div>
                    </div>

                    <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "16px" }}>
                      <strong>Target Courses:</strong> {exam.target_courses || "NID, NIFT, UCEED, NATA"}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "auto" }}>
                    <button
                      type="button"
                      className="cv-btn-primary"
                      style={{ flex: 1, justifyContent: "center" }}
                      onClick={() => {
                        setFormExamId(exam.id);
                        openRegisterModal();
                      }}
                    >
                      <Plus size={14} />
                      <span>Register Candidate</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 3: SCHOLARSHIP SLABS & CRITERIA MATRIX
            ========================================================================= */}
        {activeTab === "slabs" && (
          <div>
            <div style={{ marginBottom: "20px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 750, color: "#0f172a", margin: "0 0 4px 0" }}>
                National Merit Scholarship Criteria &amp; Discount Slabs
              </h3>
              <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                Transparent scoring cutoffs, tuition fee concession rules, and eligibility matrix for Pahal Design scholars.
              </p>
            </div>

            <div className="sc-slabs-grid">
              {slabs.map((slab) => {
                const color = slab.badge_color || "#2563eb";
                return (
                  <div key={slab.id} className="sc-slab-card">
                    <div className="sc-slab-card-accent" style={{ backgroundColor: color }} />
                    <div className="sc-slab-card-header">
                      <span className="sc-slab-discount-badge" style={{ color }}>
                        {slab.discount_percent}% Fee Waiver
                      </span>
                      <span className="sc-slab-range">
                        {slab.min_percent}% - {slab.max_percent}% Score
                      </span>
                    </div>

                    <h4 className="sc-slab-name">{slab.slab_name}</h4>
                    <p className="sc-slab-desc">{slab.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================================
            MODAL 1: REGISTER CANDIDATE MODAL
            ========================================================================= */}
        {showRegisterModal && (
          <div className="cv-modal-backdrop" onClick={() => setShowRegisterModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-blue">
                    <GraduationCap size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Register Candidate for Scholarship Exam</h3>
                    <p className="cv-modal-subtitle">
                      Enrolls student for national design scholarship assessment and generates official roll number.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowRegisterModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleRegisterSubmit}>
                <div className="cv-modal-body cv-modal-body-scroll">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Candidate Full Name <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. Sneha Mariam Mani"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">
                        Mobile Number <span className="cv-required">*</span>
                      </label>
                      <input
                        type="tel"
                        className="cv-form-input"
                        placeholder="e.g. 9899429740"
                        value={formContact}
                        onChange={(e) => setFormContact(e.target.value)}
                        required
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Email Address</label>
                      <input
                        type="email"
                        className="cv-form-input"
                        placeholder="e.g. candidate@gmail.com"
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">City</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. Korba / New Delhi"
                        value={formCity}
                        onChange={(e) => setFormCity(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">State</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. Chhattisgarh / Delhi (NCR)"
                        value={formState}
                        onChange={(e) => setFormState(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Target Course / Coaching</label>
                      <select
                        className="cv-form-select"
                        value={formTargetCourse}
                        onChange={(e) => setFormTargetCourse(e.target.value)}
                      >
                        <option value="NID DAT (B.Des & M.Des)">NID DAT (B.Des & M.Des)</option>
                        <option value="NIFT CAT & GAT">NIFT CAT & GAT (Design & Fashion)</option>
                        <option value="UCEED / CEED (IIT)">UCEED / CEED (IIT Bombay Cohort)</option>
                        <option value="NATA & JEE B.Arch">NATA & JEE B.Arch (Paper 2)</option>
                        <option value="Fine Arts (BFA)">Fine Arts (BFA Entrance)</option>
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Nearest Study Centre</label>
                      <select
                        className="cv-form-select"
                        value={formCentre}
                        onChange={(e) => setFormCentre(e.target.value)}
                      >
                        <option value="Delhi (Hauz Khas)">Delhi (Hauz Khas - Corporate)</option>
                        <option value="Delhi (South Ext)">Delhi (South Extension)</option>
                        <option value="Bengaluru">Bengaluru (Indiranagar)</option>
                        <option value="Mumbai">Mumbai (Andheri)</option>
                        <option value="Kolkata">Kolkata</option>
                        <option value="Patna">Patna</option>
                        <option value="Ahmedabad">Ahmedabad</option>
                        <option value="Online / Hybrid">Online / Hybrid Campus</option>
                      </select>
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Scholarship Exam Drive</label>
                    <select
                      className="cv-form-select"
                      value={formExamId}
                      onChange={(e) => setFormExamId(e.target.value)}
                    >
                      {exams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.title} ({ex.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Internal Counselor Remarks</label>
                    <textarea
                      rows={2}
                      className="cv-form-textarea"
                      placeholder="Add candidate notes, academic background, or remarks..."
                      value={formRemarks}
                      onChange={(e) => setFormRemarks(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowRegisterModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                  >
                    <Save size={15} />
                    <span>{submitting ? "Registering..." : "Register Candidate"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            MODAL 2: SCORECARD & DISCOUNT AUTHORIZATION MODAL
            ========================================================================= */}
        {showScorecardModal && activeApplicant && (
          <div className="cv-modal-backdrop" onClick={() => setShowScorecardModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-amber">
                    <Award size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">
                      Scholarship Scorecard &amp; Fee Waiver Authorization
                    </h3>
                    <p className="cv-modal-subtitle">
                      Candidate: <strong>{activeApplicant.name}</strong> • Roll No:{" "}
                      <strong>{activeApplicant.roll_no || activeApplicant.id}</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowScorecardModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleScorecardSubmit}>
                <div className="cv-modal-body cv-modal-body-scroll">
                  {/* Dynamic Calculation Row */}
                  <div className="cv-form-row-3">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Marks Obtained</label>
                      <input
                        type="number"
                        step="0.5"
                        className="cv-form-input"
                        placeholder="e.g. 94"
                        value={scoreMarks}
                        onChange={(e) => handleMarksChange(e.target.value)}
                        min={0}
                        max={scoreTotalMarks}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Total Exam Marks</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={scoreTotalMarks}
                        onChange={(e) => setScoreTotalMarks(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Calculated Score %</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        style={{ fontWeight: 700, color: "#1d4ed8" }}
                        value={scorePercentage ? `${scorePercentage}%` : "Enter marks"}
                        readOnly
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">All-India National Rank</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        placeholder="e.g. 1"
                        value={scoreRank}
                        onChange={(e) => setScoreRank(e.target.value)}
                        min={1}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Authorized Tuition Discount %</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        style={{ fontWeight: 700, color: "#047857" }}
                        value={scoreDiscount}
                        onChange={(e) => setScoreDiscount(e.target.value)}
                        min={0}
                        max={100}
                      />
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Assigned Scholarship Slab</label>
                    <select
                      className="cv-form-select"
                      value={scoreSlab}
                      onChange={(e) => setScoreSlab(e.target.value)}
                    >
                      <option value="100% Tuition Fee Waiver (Platinum)">
                        100% Tuition Fee Waiver (Platinum Scholar - 90%+ Score)
                      </option>
                      <option value="50% Tuition Fee Waiver (Gold)">
                        50% Tuition Fee Waiver (Gold Scholar - 80-89% Score)
                      </option>
                      <option value="30% Tuition Fee Waiver (Silver)">
                        30% Tuition Fee Waiver (Silver Scholar - 70-79% Score)
                      </option>
                      <option value="15% Tuition Fee Waiver (Bronze)">
                        15% Tuition Fee Waiver (Bronze Scholar - 60-69% Score)
                      </option>
                      <option value="Direct Entry / Merit Consideration">
                        Direct Entry / Merit Consideration (Below 60%)
                      </option>
                    </select>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Scholarship Approval Status</label>
                    <select
                      className="cv-form-select"
                      value={scoreApprovalStatus}
                      onChange={(e) => setScoreApprovalStatus(e.target.value)}
                    >
                      <option value="Scholarship Approved">
                        Scholarship Approved (Authorized by Academic Dean)
                      </option>
                      <option value="Enrolled">
                        Enrolled in Regular Coaching Batch (Concession Applied)
                      </option>
                      <option value="Pending Review">Pending Interview / Review</option>
                      <option value="Rejected">Rejected / Cutoff Not Met</option>
                    </select>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Evaluation Remarks &amp; Feedback</label>
                    <textarea
                      rows={2}
                      className="cv-form-textarea"
                      placeholder="Outline evaluator remarks on drawing, perception, and authorized scholarship justification..."
                      value={scoreRemarks}
                      onChange={(e) => setScoreRemarks(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowScorecardModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                  >
                    <Save size={15} />
                    <span>{submitting ? "Saving..." : "Authorize Scholarship"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            MODAL 3: EDIT APPLICANT DETAILS
            ========================================================================= */}
        {showEditModal && activeApplicant && (
          <div className="cv-modal-backdrop" onClick={() => setShowEditModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-blue">
                    <Pencil size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Edit Candidate Information</h3>
                    <p className="cv-modal-subtitle">
                      Update contact numbers, location, and target course.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowEditModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleEditSubmit}>
                <div className="cv-modal-body cv-modal-body-scroll">
                  <div className="cv-form-group">
                    <label className="cv-form-label">Candidate Name</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Mobile Number</label>
                      <input
                        type="tel"
                        className="cv-form-input"
                        value={formContact}
                        onChange={(e) => setFormContact(e.target.value)}
                        required
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Email</label>
                      <input
                        type="email"
                        className="cv-form-input"
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">City</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        value={formCity}
                        onChange={(e) => setFormCity(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">State</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        value={formState}
                        onChange={(e) => setFormState(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Target Course</label>
                      <select
                        className="cv-form-select"
                        value={formTargetCourse}
                        onChange={(e) => setFormTargetCourse(e.target.value)}
                      >
                        <option value="NID DAT (B.Des & M.Des)">NID DAT (B.Des & M.Des)</option>
                        <option value="NIFT CAT & GAT">NIFT CAT & GAT (Design & Fashion)</option>
                        <option value="UCEED / CEED (IIT)">UCEED / CEED (IIT Bombay Cohort)</option>
                        <option value="NATA & JEE B.Arch">NATA & JEE B.Arch (Paper 2)</option>
                        <option value="Fine Arts (BFA)">Fine Arts (BFA Entrance)</option>
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Study Centre</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        value={formCentre}
                        onChange={(e) => setFormCentre(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Remarks</label>
                    <textarea
                      rows={2}
                      className="cv-form-textarea"
                      value={formRemarks}
                      onChange={(e) => setFormRemarks(e.target.value)}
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

        {/* =========================================================================
            MODAL 4: CREATE SCHOLARSHIP EXAM DRIVE
            ========================================================================= */}
        {showCreateExamModal && (
          <div className="cv-modal-backdrop" onClick={() => setShowCreateExamModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-blue">
                    <Award size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Schedule New Scholarship Exam Drive</h3>
                    <p className="cv-modal-subtitle">
                      Create a national assessment with test dates, eligibility, and scholarship cutoffs.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowCreateExamModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateExamSubmit}>
                <div className="cv-modal-body cv-modal-body-scroll">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Exam Drive Title <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. PNDST Phase 2 - All India Design Talent Hunt 2026"
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Exam Code</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. PNDST-P2-2026"
                        value={examCode}
                        onChange={(e) => setExamCode(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Exam Mode</label>
                      <select
                        className="cv-form-select"
                        value={examMode}
                        onChange={(e) => setExamMode(e.target.value)}
                      >
                        <option value="Online CBT">Online CBT (Computer-Based Test)</option>
                        <option value="Hybrid">Hybrid (Online Objective + Studio Sketching)</option>
                        <option value="Offline Pen-Paper">Offline Centre Examination</option>
                      </select>
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Exam Date</label>
                      <input
                        type="date"
                        className="cv-form-input"
                        value={examDate}
                        onChange={(e) => setExamDate(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Exam Time Slot</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        value={examTime}
                        onChange={(e) => setExamTime(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-row-3">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Duration (Mins)</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={examDuration}
                        onChange={(e) => setExamDuration(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Total Questions</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={examQuestions}
                        onChange={(e) => setExamQuestions(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Total Marks</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={examTotalMarks}
                        onChange={(e) => setExamTotalMarks(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Target Courses</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      value={examTargetCourses}
                      onChange={(e) => setExamTargetCourses(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Description &amp; Guidelines</label>
                    <textarea
                      rows={2}
                      className="cv-form-textarea"
                      placeholder="Outline test instructions and eligibility criteria..."
                      value={examDescription}
                      onChange={(e) => setExamDescription(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowCreateExamModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                  >
                    <Save size={15} />
                    <span>{submitting ? "Scheduling..." : "Schedule Exam Drive"}</span>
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

export default ScholarshipTestPage;
