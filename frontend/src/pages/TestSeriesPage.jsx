import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Power,
  RotateCw,
  BookOpen,
  Layers,
  Tag,
  TrendingUp,
  Sparkles,
  Hash,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Award,
  Clock,
  ExternalLink,
  Download,
  Globe,
  Users,
  GraduationCap,
  Save,
  FileText,
  Table as TableIcon,
  LayoutGrid,
  HelpCircle,
  BarChart2,
  Eye,
  MessageSquare,
  Send,
  Calendar,
  Check,
  CheckSquare,
  FileQuestion,
  Activity,
  Percent,
  Printer,
  CreditCard,
  UserCheck,
} from "lucide-react";
import { lmsAPI, crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import {
  toolbarFilterSelectStyles,
  modalFormSelectStyles,
} from "../components/common/ReactSelectStyles";
import "./CoursesView.css";
import "./TestSeriesPage.css";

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

const testModalSelectStyles = {
  ...modalFormSelectStyles,
  control: (base, state) => ({
    ...(modalFormSelectStyles.control ? modalFormSelectStyles.control(base, state) : base),
    borderRadius: "10px",
    borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
    boxShadow: state.isFocused ? "0 0 0 3px rgba(59, 130, 246, 0.15)" : "none",
    minHeight: "40px",
    height: "40px",
    backgroundColor: "#ffffff",
    "&:hover": {
      borderColor: state.isFocused ? "#3b82f6" : "#94a3b8",
    },
  }),
  valueContainer: (base) => ({
    ...base,
    height: "40px",
    padding: "0 12px",
  }),
  singleValue: (base) => ({
    ...base,
    fontSize: "13.5px",
    color: "#0f172a",
    fontWeight: 500,
  }),
  placeholder: (base) => ({
    ...base,
    fontSize: "13px",
    color: "#94a3b8",
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 999999,
  }),
};

export const TestSeriesPage = () => {
  const navigate = useNavigate();
  // Test records and options
  const [tests, setTests] = useState([]);
  const [options, setOptions] = useState({
    exams: [],
    subjects: [],
    allSubjects: [],
    batches: [],
    classifications: [],
    formats: ["MCQ", "PYQ", "Sketching", "Hybrid"],
    scopes: ["Full", "Sectional"],
    difficulties: ["Easy", "Moderate", "Hard"],
    years: [2027, 2026, 2025, 2024, 2023],
  });
  const [stats, setStats] = useState({
    total: 0,
    published: 0,
    draft: 0,
    subjectsCount: 0,
    batchesCount: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter state
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'Published' | 'Draft'
  const [examFilter, setExamFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'year-desc' | 'title-asc' | 'marks-desc'

  // Multi-selection for bulk operations
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // View Mode: 'table' (Admin Control Table) | 'questions' (Question Bank) | 'results' (Student Reports) | 'preview' (Live Student Web Portal)
  const [viewMode, setViewMode] = useState("table");

  // Selected test for Question Bank & Student Reports
  const [activeTestId, setActiveTestId] = useState(null);
  const [selectedTestObj, setSelectedTestObj] = useState(null);

  // Question Bank State (Matching Screenshot 2)
  const [questions, setQuestions] = useState([]);
  const [qbStats, setQbStats] = useState({
    totalQuestions: 0,
    activeQuestions: 0,
    inactiveQuestions: 0,
    archiveQuestions: 0,
  });
  const [qbLoading, setQbLoading] = useState(false);
  const [qbSearch, setQbSearch] = useState("");
  const debouncedQbSearch = useDebounce(qbSearch, 250);
  const [qbStatusFilter, setQbStatusFilter] = useState("all");
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [formQNumber, setFormQNumber] = useState(1.0);
  const [formQText, setFormQText] = useState("");
  const [formOptA, setFormOptA] = useState("");
  const [formOptB, setFormOptB] = useState("");
  const [formOptC, setFormOptC] = useState("");
  const [formOptD, setFormOptD] = useState("");
  const [formCorrectAnswer, setFormCorrectAnswer] = useState("B");
  const [formQExplanation, setFormQExplanation] = useState("");
  const [formQMarks, setFormQMarks] = useState(2.0);
  const [formQNegative, setFormQNegative] = useState(0.5);
  const [formQStatus, setFormQStatus] = useState("Active");

  // Results & Student Reports State (Matching Screenshot 3)
  const [reports, setReports] = useState([]);
  const [reportStats, setReportStats] = useState({
    totalAttempts: 0,
    completed: 0,
    incomplete: 0,
    highestScore: "0.00",
    averageScore: "0.00",
  });
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsSearch, setReportsSearch] = useState("");
  const debouncedReportsSearch = useDebounce(reportsSearch, 250);
  const [reportsStatusFilter, setReportsStatusFilter] = useState("all");
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  // Dedicated Test Performance & Analytics Report Modal
  const [showTestReportModal, setShowTestReportModal] = useState(false);
  const [reportTest, setReportTest] = useState(null);

  const handleOpenTestReport = (test) => {
    setReportTest(test);
    setShowTestReportModal(true);
    fetchReports(test.id);
  };

  // Modal states for Test Series CRUD
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [formTitle, setFormTitle] = useState("");
  const [formExamId, setFormExamId] = useState("");
  const [formExamName, setFormExamName] = useState("");
  const [formSubjectId, setFormSubjectId] = useState("");
  const [formSubjectName, setFormSubjectName] = useState("");
  const [formBatchId, setFormBatchId] = useState("");
  const [formBatchName, setFormBatchName] = useState("All Batches");
  const [formClassificationId, setFormClassificationId] = useState("");
  const [formFormat, setFormFormat] = useState("MCQ");
  const [formScope, setFormScope] = useState("Full");
  const [formYear, setFormYear] = useState(2026);
  const [formTotalQuestions, setFormTotalQuestions] = useState(0);
  const [formDuration, setFormDuration] = useState(60);
  const [formTotalMarks, setFormTotalMarks] = useState(100);
  const [formPassingMarks, setFormPassingMarks] = useState(40);
  const [formNegativeMarking, setFormNegativeMarking] = useState(0.25);
  const [formDifficulty, setFormDifficulty] = useState("Moderate");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [formTestUrl, setFormTestUrl] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formStatus, setFormStatus] = useState("Published");
  const [formFee, setFormFee] = useState("0");
  const [formCoordinator, setFormCoordinator] = useState("Prabhat Rajput (Manager)");
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [formEndDate, setFormEndDate] = useState("");
  const [coordinatorsList, setCoordinatorsList] = useState([]);

  // Fetch staff coordinators from CRM
  useEffect(() => {
    const loadStaff = async () => {
      try {
        const res = await crmAPI.getStaffInstructors();
        if (res.data?.success && Array.isArray(res.data.instructors)) {
          setCoordinatorsList(res.data.instructors);
        }
      } catch (e) {
        console.warn("Could not load staff instructors:", e);
      }
    };
    loadStaff();
  }, []);

  // React-Select Options for Target Batch in Modal
  const batchSelectOptions = useMemo(() => {
    const list = [
      { value: "All Batches", label: "All Batches (Public / Everyone)", id: "" },
    ];
    if (Array.isArray(options.batches)) {
      options.batches.forEach((b) => {
        list.push({
          value: b.name,
          label: `${b.name} (${b.course || "General"})`,
          id: b.id,
        });
      });
    }
    return list;
  }, [options.batches]);

  const selectedBatchOption = useMemo(() => {
    return (
      batchSelectOptions.find(
        (opt) =>
          opt.value === formBatchName ||
          (formBatchId && String(opt.id) === String(formBatchId))
      ) || {
        value: formBatchName,
        label: formBatchName === "All Batches" ? "All Batches (Public / Everyone)" : (formBatchName || "All Batches (Public / Everyone)"),
      }
    );
  }, [batchSelectOptions, formBatchName, formBatchId]);

  // React-Select Options for Assigned Staff Coordinator in Modal
  const coordinatorSelectOptions = useMemo(() => {
    const list = [
      { value: "Prabhat Rajput (Manager)", label: "Prabhat Rajput (Manager)" },
    ];
    if (Array.isArray(coordinatorsList)) {
      coordinatorsList.forEach((inst, idx) => {
        const nameLabel = `${inst.name || inst.full_name}${inst.designation ? ` (${inst.designation})` : ""
          }`;
        if (nameLabel !== "Prabhat Rajput (Manager)" && inst.name !== "Prabhat Rajput") {
          list.push({
            value: nameLabel,
            label: nameLabel,
          });
        }
      });
    }
    return list;
  }, [coordinatorsList]);

  const selectedCoordinatorOption = useMemo(() => {
    return (
      coordinatorSelectOptions.find((opt) => opt.value === formCoordinator) || {
        value: formCoordinator,
        label: formCoordinator || "Prabhat Rajput (Manager)",
      }
    );
  }, [coordinatorSelectOptions, formCoordinator]);

  // Toast Notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  // 1. Fetch Dropdown Options
  const fetchOptions = useCallback(async () => {
    try {
      const res = await lmsAPI.getTestSeriesOptions();
      if (res.data?.success) {
        setOptions((prev) => ({
          ...prev,
          ...res.data,
        }));
      }
    } catch (err) {
      console.error("Failed to load test series options:", err);
    }
  }, []);

  // 2. Fetch All Tests (Admin view receives both Published and Draft)
  const fetchTests = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await lmsAPI.getTestSeriesPapers({ admin: true });
      if (res.data?.success && Array.isArray(res.data.tests)) {
        setTests(res.data.tests);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
        if (isManual) {
          showToast("success", "Test series records refreshed successfully!");
        }
      }
    } catch (err) {
      console.error("Failed to fetch test papers:", err);
      showToast("error", "Failed to load test series records from server");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fetch questions for Question Bank (Matching Screenshot 2)
  const fetchQuestions = useCallback(async (testIdToFetch) => {
    const id = testIdToFetch || activeTestId;
    if (!id) return;
    setQbLoading(true);
    try {
      const res = await lmsAPI.getTestQuestions(id, {
        search: debouncedQbSearch,
        status: qbStatusFilter,
      });
      if (res.data?.success) {
        setQuestions(res.data.questions || []);
        if (res.data.stats) setQbStats(res.data.stats);
        if (res.data.test) setSelectedTestObj(res.data.test);
      }
    } catch (err) {
      console.error("Failed to load question bank:", err);
      showToast("error", "Failed to load questions from server");
    } finally {
      setQbLoading(false);
    }
  }, [activeTestId, debouncedQbSearch, qbStatusFilter]);

  // Fetch student reports & attempts (Matching Screenshot 3)
  const fetchReports = useCallback(async (testIdToFetch) => {
    const id = testIdToFetch || activeTestId;
    if (!id) return;
    setReportsLoading(true);
    try {
      const res = await lmsAPI.getTestReports(id, {
        search: debouncedReportsSearch,
        status: reportsStatusFilter,
      });
      if (res.data?.success) {
        setReports(res.data.attempts || []);
        if (res.data.stats) setReportStats(res.data.stats);
        if (res.data.test) setSelectedTestObj(res.data.test);
      }
    } catch (err) {
      console.error("Failed to load test reports:", err);
      showToast("error", "Failed to load student reports from server");
    } finally {
      setReportsLoading(false);
    }
  }, [activeTestId, debouncedReportsSearch, reportsStatusFilter]);

  useEffect(() => {
    fetchOptions();
    fetchTests();
  }, [fetchOptions, fetchTests]);

  // Ensure activeTestId and selectedTestObj are initialized
  useEffect(() => {
    if (tests.length > 0) {
      if (!activeTestId) {
        setActiveTestId(tests[0].id);
        setSelectedTestObj(tests[0]);
      } else {
        const match = tests.find((t) => t.id === activeTestId);
        if (match) setSelectedTestObj(match);
      }
    }
  }, [tests, activeTestId]);

  // Sync questions when in question bank view
  useEffect(() => {
    if (viewMode === "questions" && activeTestId) {
      fetchQuestions(activeTestId);
    }
  }, [viewMode, activeTestId, debouncedQbSearch, qbStatusFilter, fetchQuestions]);

  // Sync reports when in results view
  useEffect(() => {
    if (viewMode === "results" && activeTestId) {
      fetchReports(activeTestId);
    }
  }, [viewMode, activeTestId, debouncedReportsSearch, reportsStatusFilter, fetchReports]);

  // Navigation into dedicated Question Bank page
  const handleOpenQuestionBank = (test) => {
    navigate(`/question-bank?testId=${test.id}`);
  };

  // Navigation into dedicated Results & Reports page
  const handleOpenResults = (test) => {
    navigate(`/test-reports?testId=${test.id}`);
  };

  // Question CRUD Handlers
  const openCreateQuestionModal = () => {
    setEditingQuestion(null);
    setFormQNumber(questions.length + 1);
    setFormQText("");
    setFormOptA("");
    setFormOptB("");
    setFormOptC("");
    setFormOptD("");
    setFormCorrectAnswer("B");
    setFormQExplanation("");
    setFormQMarks(2.0);
    setFormQNegative(0.5);
    setFormQStatus("Active");
    setShowQuestionModal(true);
  };

  const openEditQuestionModal = (q) => {
    setEditingQuestion(q);
    setFormQNumber(q.question_number || 1);
    setFormQText(q.question_text || "");
    setFormOptA(q.option_a || "");
    setFormOptB(q.option_b || "");
    setFormOptC(q.option_c || "");
    setFormOptD(q.option_d || "");
    setFormCorrectAnswer(q.correct_answer || "B");
    setFormQExplanation(q.explanation || "");
    setFormQMarks(q.marks || 2.0);
    setFormQNegative(q.negative_marks || 0.5);
    setFormQStatus(q.status || "Active");
    setShowQuestionModal(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!formQText.trim()) {
      showToast("error", "Question text is required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        test_id: activeTestId,
        question_number: Number(formQNumber) || 1,
        question_text: formQText.trim(),
        option_a: formOptA.trim(),
        option_b: formOptB.trim(),
        option_c: formOptC.trim(),
        option_d: formOptD.trim(),
        correct_answer: formCorrectAnswer,
        explanation: formQExplanation.trim(),
        marks: Number(formQMarks) || 2.0,
        negative_marks: Number(formQNegative) || 0,
        status: formQStatus,
      };

      if (editingQuestion) {
        await lmsAPI.updateTestQuestion(editingQuestion.id, payload);
        showSuccess(`Question #${editingQuestion.id} updated successfully!`);
      } else {
        await lmsAPI.createTestQuestion(activeTestId, payload);
        showSuccess("New question added to bank successfully!");
      }
      setShowQuestionModal(false);
      await fetchQuestions(activeTestId);
    } catch (err) {
      console.error("Save question error:", err);
      showError("Failed to save question to bank");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteQuestion = async (q) => {
    const confirmed = await showConfirm(
      `Permanently delete question #${q.id}? This cannot be undone.`,
      {
        title: "Delete Question",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteTestQuestion(q.id);
      showSuccess(`Deleted question #${q.id}`);
      await fetchQuestions(activeTestId);
    } catch (err) {
      console.error("Delete question error:", err);
      showError("Failed to delete question");
    }
  };

  const handleToggleQuestionStatus = async (q) => {
    const nextStatus = q.status === "Active" ? "Inactive" : "Active";
    try {
      await lmsAPI.toggleTestQuestionStatus(q.id, nextStatus);
      setQuestions((prev) =>
        prev.map((item) => (item.id === q.id ? { ...item, status: nextStatus } : item))
      );
      showToast("success", `Question #${q.id} marked as ${nextStatus}`);
      setQbStats((prev) => ({
        ...prev,
        activeQuestions: nextStatus === "Active" ? prev.activeQuestions + 1 : Math.max(0, prev.activeQuestions - 1),
        inactiveQuestions: nextStatus === "Inactive" ? prev.inactiveQuestions + 1 : Math.max(0, prev.inactiveQuestions - 1),
      }));
    } catch (err) {
      console.error("Toggle question status error:", err);
      showToast("error", "Failed to update question status");
    }
  };

  // Format datetime for student reports (matching Screenshot 3: DD-MM-YYYY hh:mm AM/PM)
  const formatReportDateTime = (dtStr) => {
    if (!dtStr) return "—";
    try {
      const d = new Date(dtStr);
      if (isNaN(d.getTime())) return dtStr;
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      let hours = d.getHours();
      const minutes = String(d.getMinutes()).padStart(2, "0");
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12;
      hours = hours ? hours : 12;
      const hoursStr = String(hours).padStart(2, "0");
      return `${day}-${month}-${year} ${hoursStr}:${minutes} ${ampm}`;
    } catch (e) {
      return dtStr;
    }
  };

  // CSV Export for student test reports
  const handleExportReportsCSV = () => {
    if (reports.length === 0) {
      showToast("info", "No student attempts available to export.");
      return;
    }
    const headers = [
      "SN",
      "Student Name",
      "Phone",
      "Email",
      "Status",
      "Score",
      "Total Marks",
      "Percentage",
      "Date & Time",
    ];
    const rows = reports.map((r, i) => [
      i + 1,
      `"${r.student_name || ""}"`,
      `"${r.student_phone || ""}"`,
      `"${r.student_email || ""}"`,
      r.status || "Completed",
      r.score !== undefined ? Number(r.score).toFixed(2) : "0.00",
      selectedTestObj?.total_marks || 200,
      `${r.percentage !== undefined ? Number(r.percentage).toFixed(1) : "0"}%`,
      `"${formatReportDateTime(r.attempted_at || r.attempt_date || r.created_at)}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `student_reports_test_${activeTestId}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess("Student reports exported to CSV successfully!");
  };

  // Open Scorecard Modal
  const openBreakdownModal = (rep) => {
    setSelectedReport(rep);
    setShowBreakdownModal(true);
  };

  // Dynamic KPI counts calculation
  const totalCount = stats.total || tests.length;
  const publishedCount = useMemo(
    () => stats.published ?? tests.filter((t) => t.status === "Published").length,
    [stats.published, tests]
  );
  const draftCount = useMemo(
    () => stats.draft ?? tests.filter((t) => t.status === "Draft").length,
    [stats.draft, tests]
  );
  const subjectsCount = useMemo(() => {
    if (stats.subjectsCount) return stats.subjectsCount;
    const set = new Set(tests.map((t) => t.subject_id || t.subject_name));
    return set.size;
  }, [stats.subjectsCount, tests]);

  const batchesCount = useMemo(() => {
    if (stats.batchesCount) return stats.batchesCount;
    const set = new Set(tests.map((t) => t.assigned_batch_name || t.batch_name));
    return set.size;
  }, [stats.batchesCount, tests]);

  // Filtered & Sorted list
  const filteredTests = useMemo(() => {
    return tests
      .filter((item) => {
        // Status filter
        if (statusFilter === "Published" && item.status !== "Published") return false;
        if (statusFilter === "Draft" && item.status !== "Draft") return false;

        // Exam filter
        if (examFilter !== "all") {
          const matchExamId = String(item.exam_id) === String(examFilter);
          const matchExamName = item.exam_name === examFilter;
          if (!matchExamId && !matchExamName) return false;
        }

        // Subject filter
        if (subjectFilter !== "all") {
          const matchSubId = String(item.subject_id) === String(subjectFilter);
          const matchSubName = item.subject_name === subjectFilter;
          if (!matchSubId && !matchSubName) return false;
        }

        // Batch filter
        if (batchFilter !== "all") {
          const bName = (item.assigned_batch_name || item.batch_name || "").toLowerCase();
          if (!bName.includes(batchFilter.toLowerCase())) return false;
        }

        // Format filter
        if (formatFilter !== "all" && item.paper_format !== formatFilter) return false;

        // Debounced search
        if (debouncedSearch.trim() !== "") {
          const q = debouncedSearch.toLowerCase().trim();
          const matchTitle = (item.title || "").toLowerCase().includes(q);
          const matchSubject = (item.subject_name || "").toLowerCase().includes(q);
          const matchExam = (item.exam_name || "").toLowerCase().includes(q);
          const matchBatch = (item.assigned_batch_name || item.batch_name || "").toLowerCase().includes(q);
          const matchId = String(item.id).includes(q);
          if (!matchTitle && !matchSubject && !matchExam && !matchBatch && !matchId) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "id-desc") return b.id - a.id;
        if (sortBy === "year-desc") return (b.year || 0) - (a.year || 0) || b.id - a.id;
        if (sortBy === "title-asc") return (a.title || "").localeCompare(b.title || "");
        if (sortBy === "marks-desc") return (b.total_marks || 0) - (a.total_marks || 0);
        return 0;
      });
  }, [tests, statusFilter, examFilter, subjectFilter, batchFilter, formatFilter, debouncedSearch, sortBy]);

  // Paginated records
  const totalPages = Math.ceil(filteredTests.length / pageSize) || 1;
  const paginatedTests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTests.slice(start, start + pageSize);
  }, [filteredTests, currentPage, pageSize]);

  // Reset to page 1 on filter/search change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, examFilter, subjectFilter, batchFilter, formatFilter, sortBy]);

  const handleResetFilters = async () => {
    setSearch("");
    setStatusFilter("all");
    setExamFilter("all");
    setSubjectFilter("all");
    setBatchFilter("all");
    setFormatFilter("all");
    setSortBy("id-desc");
    setSelectedIds([]);
    setCurrentPage(1);
    await fetchTests(true);
  };

  // Card filter click handlers
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setExamFilter("all");
      setSubjectFilter("all");
      setBatchFilter("all");
      setSearch("");
    } else if (filterType === "Published") {
      setStatusFilter((prev) => (prev === "Published" ? "all" : "Published"));
    } else if (filterType === "Draft") {
      setStatusFilter((prev) => (prev === "Draft" ? "all" : "Draft"));
    }
  };

  // Multi-selection
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(paginatedTests.map((t) => t.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Quick Toggle Status (Active / Live on Web vs Draft)
  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === "Published" ? "Draft" : "Published";
    try {
      const res = await lmsAPI.toggleTestPaperStatus(item.id, nextStatus);
      if (res.data?.success) {
        setTests((prev) =>
          prev.map((t) => (t.id === item.id ? { ...t, status: nextStatus } : t))
        );
        showToast(
          "success",
          nextStatus === "Published"
            ? `Test published! Now live on test-frontend-web.`
            : `Test set to Draft (hidden from student portal).`
        );
        // Refresh stats
        setStats((prev) => ({
          ...prev,
          published: nextStatus === "Published" ? prev.published + 1 : Math.max(0, prev.published - 1),
          draft: nextStatus === "Draft" ? prev.draft + 1 : Math.max(0, prev.draft - 1),
        }));
      }
    } catch (err) {
      console.error("Toggle status error:", err);
      showToast("error", "Failed to update test paper status");
    }
  };

  // Delete Single Test Paper
  const handleDeleteSingle = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete test "${item.title}"? This cannot be undone.`,
      {
        title: "Delete Test Paper",
        confirmButtonText: "Yes, Delete Test",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteTestPaper(item.id);
      showSuccess(`Deleted test paper "${item.title}"`);
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
      await fetchTests();
    } catch (err) {
      console.error("Delete test error:", err);
      showError("Failed to delete test paper record");
    }
  };

  // Bulk Status Change
  const handleBulkStatus = async (targetStatus) => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Mark ${selectedIds.length} test paper(s) as ${targetStatus}? ${targetStatus === "Published"
        ? "They will immediately be visible to students on the test portal."
        : "They will be hidden from students."
      }`,
      {
        title: `Bulk ${targetStatus}`,
        confirmButtonText: `Set to ${targetStatus}`,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.batchTestPaperActions("status", selectedIds, targetStatus);
      showSuccess(`Successfully updated ${selectedIds.length} test(s) to ${targetStatus}`);
      setSelectedIds([]);
      await fetchTests();
    } catch (err) {
      console.error("Bulk status error:", err);
      showError("Failed to perform bulk status change");
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Permanently delete ${selectedIds.length} selected test papers? This action cannot be reversed.`,
      {
        title: "Delete Selected Tests",
        confirmButtonText: "Yes, Delete All",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.batchTestPaperActions("delete", selectedIds);
      showSuccess(`Deleted ${selectedIds.length} test papers`);
      setSelectedIds([]);
      await fetchTests();
    } catch (err) {
      console.error("Bulk delete error:", err);
      showError("Failed to delete selected tests");
    }
  };

  // Open Create Modal
  const openCreateModal = () => {
    setFormTitle("");
    setFormExamId(options.exams[0]?.id || 1);
    setFormExamName(options.exams[0]?.name || "NID DAT (B.Des & M.Des)");
    setFormSubjectId(options.subjects[0]?.id || 1);
    setFormSubjectName(options.subjects[0]?.name || "Design Aptitude (DAT Prelims)");
    setFormBatchId("");
    setFormBatchName("All Batches");
    setFormClassificationId(options.classifications[0]?.id || 1);
    setFormFormat("MCQ");
    setFormScope("Full");
    setFormYear(new Date().getFullYear());
    setFormTotalQuestions(0);
    setFormDuration(60);
    setFormTotalMarks(100);
    setFormPassingMarks(40);
    setFormNegativeMarking(0.25);
    setFormDifficulty("Moderate");
    setFormFileUrl("");
    setFormTestUrl("");
    setFormFee("0");
    setFormCoordinator("Prabhat Rajput (Manager)");
    setFormStartDate(new Date().toISOString().slice(0, 10));
    setFormEndDate("");
    setFormDescription("");
    setFormStatus("Published");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setEditingItem(item);
    setFormTitle(item.title || "");
    setFormExamId(item.exam_id || 1);
    setFormExamName(item.exam_name || "");
    setFormSubjectId(item.subject_id || 1);
    setFormSubjectName(item.subject_name || "");
    setFormBatchId(item.batch_id || "");
    setFormBatchName(item.assigned_batch_name || item.batch_name || "All Batches");
    setFormClassificationId(item.classification_id || 1);
    setFormFormat(item.paper_format || "MCQ");
    setFormScope(item.paper_scope || "Full");
    setFormYear(item.year || 2026);
    setFormTotalQuestions(item.total_questions || 30);
    setFormDuration(item.duration_minutes || 60);
    setFormTotalMarks(item.total_marks || 100);
    setFormPassingMarks(item.passing_marks || 40);
    setFormNegativeMarking(item.negative_marking !== undefined ? item.negative_marking : 0.25);
    setFormDifficulty(item.difficulty || "Moderate");
    setFormFileUrl(item.file_url || "");
    setFormTestUrl(item.test_url || "");
    setFormFee(item.fee !== undefined && item.fee !== null ? String(item.fee) : "0");
    setFormCoordinator(item.coordinator || "Prabhat Rajput (Manager)");
    setFormStartDate(item.start_date || (item.created_at ? item.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10)));
    setFormEndDate(item.end_date || "");
    setFormDescription(item.description || "");
    setFormStatus(item.status || "Published");
    setShowEditModal(true);
  };

  // Handle Create Submit
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showToast("error", "Test Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formTitle.trim(),
        exam_id: Number(formExamId) || 1,
        exam_name: formExamName || "NID DAT (B.Des & M.Des)",
        subject_id: Number(formSubjectId) || 1,
        subject_name: formSubjectName || "Design Aptitude (DAT Prelims)",
        batch_id: formBatchId ? Number(formBatchId) : null,
        batch_name: formBatchName.trim() || "All Batches",
        classification_id: Number(formClassificationId) || 1,
        paper_format: formFormat || "MCQ",
        paper_scope: formScope || "Full",
        year: Number(formYear) || new Date().getFullYear(),
        total_questions: 0,
        duration_minutes: Number(formDuration) || 60,
        total_marks: Number(formTotalMarks) || 100,
        passing_marks: Number(formPassingMarks) || 40,
        negative_marking: Number(formNegativeMarking) || 0.25,
        difficulty: formDifficulty || "Moderate",
        file_url: formFileUrl.trim(),
        test_url: formTestUrl.trim() || `/test-series/attempt/${Date.now()}`,
        description: formDescription.trim(),
        status: formStatus,
        fee: Number(formFee) || 0,
        coordinator: formCoordinator || "Prabhat Rajput (Manager)",
        start_date: formStartDate || "",
        end_date: formEndDate || "",
      };

      const res = await lmsAPI.createTestPaper(payload);
      if (res.data?.success) {
        setShowCreateModal(false);
        const newTestId = res.data?.id || res.data?.test_id || res.data?.test?.id;
        if (newTestId) {
          navigate(`/question-bank?testId=${newTestId}`);
        } else {
          await fetchTests();
        }
      } else {
        showToast("error", res.data?.message || "Failed to create test series");
      }
    } catch (err) {
      console.error("Create test error:", err);
      showToast("error", err.response?.data?.message || "Error creating test series");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Submit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formTitle.trim()) {
      showToast("error", "Test Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formTitle.trim(),
        exam_id: Number(formExamId) || editingItem.exam_id || 1,
        exam_name: formExamName || editingItem.exam_name || "",
        subject_id: Number(formSubjectId) || editingItem.subject_id || 1,
        subject_name: formSubjectName || editingItem.subject_name || "",
        batch_id: formBatchId ? Number(formBatchId) : null,
        batch_name: formBatchName.trim() || "All Batches",
        classification_id: Number(formClassificationId) || editingItem.classification_id || 1,
        paper_format: formFormat || editingItem.paper_format || "MCQ",
        paper_scope: formScope || editingItem.paper_scope || "Full",
        year: Number(formYear) || editingItem.year || 2026,
        total_questions: Number(formTotalQuestions) || editingItem.total_questions || 30,
        duration_minutes: Number(formDuration) || editingItem.duration_minutes || 60,
        total_marks: Number(formTotalMarks) || editingItem.total_marks || 100,
        passing_marks: Number(formPassingMarks) || editingItem.passing_marks || 40,
        negative_marking: Number(formNegativeMarking) || 0,
        difficulty: formDifficulty || editingItem.difficulty || "Moderate",
        file_url: formFileUrl.trim(),
        test_url: formTestUrl.trim(),
        description: formDescription.trim(),
        status: formStatus,
        fee: Number(formFee) || 0,
        coordinator: formCoordinator || "Prabhat Rajput (Manager)",
        start_date: formStartDate || "",
        end_date: formEndDate || "",
      };

      const res = await lmsAPI.updateTestPaper(editingItem.id, payload);
      if (res.data?.success) {
        showSuccess(`Test "${formTitle.trim()}" updated successfully!`);
        setShowEditModal(false);
        await fetchTests();
      } else {
        showToast("error", res.data?.message || "Failed to update test series");
      }
    } catch (err) {
      console.error("Edit test error:", err);
      showToast("error", err.response?.data?.message || "Error updating test series");
    } finally {
      setSubmitting(false);
    }
  };

  // Header Actions - Structured two-sided layout: View Switcher (Left) & Action Buttons (Right)
  const headerActions = (
    <div className="ts-header-action-bar">


      {/* Right: Quick Action Buttons */}
      <div className="ts-header-right-btns">

        <button
          type="button"
          className="cv-btn-primary"
          onClick={openCreateModal}
          title="Upload or create a new test for subjects and batches"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>Upload New Test</span>
        </button>
      </div>
    </div>
  );

  return (
    <AdminLayout
      title="Test Series"
      pageName="Test Series"
      icon={<Award size={24} className="lead-page-title-icon" />}
      subtitle="Admin control table to upload, configure, and publish mock tests across subjects and batches for the student web portal."
      actions={headerActions}
    >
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

        {/* VIEW MODE 1: ADMIN CONTROL TABLE */}
        {viewMode === "table" && (
          <>
            {/* 4 KPI Summary Cards Grid matching CoursesView Design */}
            <div className="cv-kpi-grid">
              {/* Card 1: TOTAL TESTS */}
              <div
                className={`cv-kpi-card cv-card-blue ${statusFilter === "all" ? "cv-card-selected" : ""
                  }`}
                onClick={() => handleCardFilterClick("all")}
                role="button"
                tabIndex={0}
                title="Click to view all tests (clear status filters)"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">TOTAL TESTS</span>
                  <span className="cv-kpi-chip cv-chip-blue">
                    <Layers size={11} /> All Uploads
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value">{totalCount}</div>
                  <div className="cv-kpi-icon-box cv-box-blue">
                    <Award size={20} />
                  </div>
                </div>
              </div>

              {/* Card 2: PUBLISHED (LIVE ON WEB) */}
              <div
                className={`cv-kpi-card cv-card-green ${statusFilter === "Published" ? "cv-card-selected-green" : ""
                  }`}
                onClick={() => handleCardFilterClick("Published")}
                role="button"
                tabIndex={0}
                title="Click to filter tests live on test-frontend-web"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">PUBLISHED (LIVE ON WEB)</span>
                  <span className="cv-kpi-chip cv-chip-green">
                    <Globe size={11} />{" "}
                    {totalCount > 0 ? Math.round((publishedCount / totalCount) * 100) : 100}% Live
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-green">{publishedCount}</div>
                  <div className="cv-kpi-icon-box cv-box-green">
                    <CheckCircle2 size={20} />
                  </div>
                </div>
              </div>

              {/* Card 3: DRAFT / HIDDEN */}
              <div
                className={`cv-kpi-card cv-card-red ${statusFilter === "Draft" ? "cv-card-selected-red" : ""
                  }`}
                onClick={() => handleCardFilterClick("Draft")}
                role="button"
                tabIndex={0}
                title="Click to filter unpublished drafts"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">DRAFT / HIDDEN</span>
                  <span className="cv-kpi-chip cv-chip-red">
                    <AlertCircle size={11} /> {draftCount} Drafts
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-red">{draftCount}</div>
                  <div className="cv-kpi-icon-box cv-box-red">
                    <XCircle size={20} />
                  </div>
                </div>
              </div>

              {/* Card 4: SUBJECTS & BATCHES COVERED */}
              <div
                className="cv-kpi-card cv-card-purple"
                role="button"
                tabIndex={0}
                title="Unique subjects and student batches configured"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">SUBJECTS & BATCHES</span>
                  <span className="cv-kpi-chip cv-chip-purple">
                    <Users size={11} /> {batchesCount} Batches
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-purple">
                    {subjectsCount} <span style={{ fontSize: "14px", fontWeight: 500, color: "#64748b" }}></span>
                  </div>
                  <div className="cv-kpi-icon-box cv-box-purple">
                    <GraduationCap size={20} />
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="cv-toolbar-card">
              {/* Left: Comprehensive Dropdown Controls */}
              <div className="cv-controls-group">
                {/* Status Dropdown */}
                <div className="cv-select-wrap">
                  <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={false}
                    options={[
                      { value: "all", label: "All Status" },
                      { value: "Published", label: "Published (Live on Web)" },
                      { value: "Draft", label: "Draft (Hidden)" },
                    ]}
                    value={{
                      value: statusFilter,
                      label:
                        statusFilter === "Published"
                          ? "Published (Live on Web)"
                          : statusFilter === "Draft"
                            ? "Draft (Hidden)"
                            : "All Status",
                    }}
                    onChange={(opt) => setStatusFilter(opt ? opt.value : "all")}
                  />
                </div>


                {/* Batch Dropdown */}
                <div className="cv-select-wrap">
                  <Users size={13} className="cv-select-lead-icon cv-lead-blue" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={true}
                    options={[
                      { value: "all", label: "All Batches" },
                      { value: "All Batches", label: "Target: All Batches" },
                      ...(options.batches || []).map((b) => ({
                        value: b.name,
                        label: b.name,
                      })),
                    ]}
                    value={{
                      value: batchFilter,
                      label:
                        batchFilter === "all"
                          ? "All Batches"
                          : batchFilter === "All Batches"
                            ? "Target: All Batches"
                            : batchFilter,
                    }}
                    onChange={(opt) => setBatchFilter(opt ? opt.value : "all")}
                  />
                </div>



                {/* Format Dropdown */}
                <div className="cv-select-wrap">
                  <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={false}
                    options={[
                      { value: "all", label: "All Formats" },
                      ...(options.formats || []).map((f) => ({
                        value: f,
                        label: f,
                      })),
                    ]}
                    value={{
                      value: formatFilter,
                      label: formatFilter === "all" ? "All Formats" : formatFilter,
                    }}
                    onChange={(opt) => setFormatFilter(opt ? opt.value : "all")}
                  />
                </div>


                {/* Refresh Button */}
                <button
                  type="button"
                  className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
                  onClick={handleResetFilters}
                  title="Refresh tests & reset all filters"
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
                  placeholder="Search by test title, subject, batch, exam..."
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

            {/* Bulk Action Bar (Visible when tests are checked) */}
            {selectedIds.length > 0 && (
              <div className="cv-bulk-banner">
                <div className="cv-bulk-info">
                  <span className="cv-bulk-pill">{selectedIds.length}</span>
                  <span>Test paper(s) selected</span>
                </div>
                <div className="cv-bulk-buttons">
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-active"
                    onClick={() => handleBulkStatus("Published")}
                    title="Publish selected tests to live website"
                  >
                    <Globe size={14} /> Publish to Web
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-inactive"
                    onClick={() => handleBulkStatus("Draft")}
                    title="Set selected tests to Draft"
                  >
                    <XCircle size={14} /> Set as Draft
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-delete"
                    onClick={handleBulkDelete}
                    title="Delete selected tests"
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

            {/* Table Card */}
            <div className="cv-table-card">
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
                    onClick={() => setStatusFilter((prev) => (prev === "Published" ? "all" : "Published"))}
                    className={`global-dot-active ${statusFilter === "Published" ? "is-active" : ""}`}
                    title={statusFilter === "Published" ? "Published filter active (click to reset)" : "Filter Published tests"}
                  />
                  <button
                    type="button"
                    onClick={() => setStatusFilter((prev) => (prev === "Draft" ? "all" : "Draft"))}
                    className={`global-dot-inactive ${statusFilter === "Draft" ? "is-active" : ""}`}
                    title={statusFilter === "Draft" ? "Draft filter active (click to reset)" : "Filter Draft tests"}
                  />
                  <span className="global-record-count">
                    Record = <b>{filteredTests.length}</b>
                  </span>
                </div>

                {totalPages > 1 && (
                  <div className="global-top-pagination">
                    <button
                      type="button"
                      disabled={currentPage === 1}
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
                          <span key={`ts-top-ell-${idx}`} className="global-top-page-ellipsis">
                            ...
                          </span>
                        ) : (
                          <button
                            key={`ts-top-p-${item}`}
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
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="global-top-page-btn"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>

              <div className="cv-table-responsive" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
                <table className="cv-modern-table compact-ts-table">
                  <thead>
                    <tr>
                      {/* Checkbox */}
                      <th className="cv-th-select" style={{ width: "36px" }}>
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={
                            paginatedTests.length > 0 &&
                            selectedIds.length === paginatedTests.length
                          }
                          onChange={handleSelectAll}
                          aria-label="Select all tests on this page"
                        />
                      </th>

                      {/* Test Title, Exam & Subject */}
                      <th>
                        <span className="cv-th-content">
                          <Award size={13} className="cv-th-icon cv-icon-blue" />
                          TEST PAPER &amp; CURRICULUM
                        </span>
                      </th>

                      {/* Duration & Marks */}
                      <th style={{ width: "170px" }}>
                        <span className="cv-th-content">
                          <Clock size={13} className="cv-th-icon cv-icon-amber" />
                          SPECS &amp; MARKS
                        </span>
                      </th>

                      {/* Web Status */}
                      <th style={{ width: "125px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          <Globe size={13} className="cv-th-icon cv-icon-green" />
                          WEB STATUS
                        </span>
                      </th>

                      {/* Actions & Report */}
                      <th style={{ width: "185px", textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          <Sparkles size={13} className="cv-th-icon cv-icon-rose" />
                          ACTIONS
                        </span>
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="cv-loading-cell">
                          <div className="cv-skeleton-loader">
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                            <div className="cv-skeleton-row" />
                          </div>
                        </td>
                      </tr>
                    ) : filteredTests.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="cv-empty-cell">
                          <div className="cv-empty-state">
                            <div className="cv-empty-icon-wrapper">
                              <Award size={36} className="cv-empty-icon" />
                            </div>
                            <h4>No Test Papers Found</h4>
                            <p>
                              Try adjusting your filters or upload a new test for subjects and
                              batches.
                            </p>
                            {(search ||
                              statusFilter !== "all" ||
                              examFilter !== "all" ||
                              subjectFilter !== "all" ||
                              batchFilter !== "all") && (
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
                      paginatedTests.map((item) => {
                        const isSelected = selectedIds.includes(item.id);
                        const isPublished = item.status === "Published";
                        const avatarStyle = getAvatarStyle(item.title, item.id);
                        const batchName = item.assigned_batch_name || item.batch_name || "All Batches";

                        return (
                          <tr
                            key={item.id}
                            className={`cv-table-row compact-ts-row ${isSelected ? "cv-row-selected" : ""}`}
                          >
                            {/* Checkbox */}
                            <td className="cv-td-select">
                              <input
                                type="checkbox"
                                className="cv-checkbox"
                                checked={isSelected}
                                onChange={() => handleSelectOne(item.id)}
                                aria-label={`Select ${item.title}`}
                              />
                            </td>

                            {/* Test Paper & Curriculum */}
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <div
                                  className="cv-avatar-badge"
                                  style={{
                                    backgroundColor: avatarStyle.bg,
                                    color: avatarStyle.color,
                                    borderColor: avatarStyle.border,
                                    width: "32px",
                                    height: "32px",
                                    fontSize: "11px",
                                    flexShrink: 0,
                                  }}
                                  title={item.title}
                                >
                                  {item.paper_format === "MCQ" ? "MCQ" : item.paper_format === "PYQ" ? "PYQ" : "TST"}
                                </div>
                                <div className="ts-course-details-compact">
                                  <span
                                    className="ts-test-title"
                                    onClick={() => handleOpenTestReport(item)}
                                    title="Click to view full Test Performance & Analytics Statement"
                                  >
                                    {item.title}
                                  </span>
                                  <div className="ts-meta-row-compact">
                                    <span className="ts-exam-pill">
                                      {item.exam_name || "General Exam"}
                                    </span>
                                    <span className="ts-format-pill">{item.paper_format || "MCQ"}</span>
                                    <span className="ts-scope-pill">{item.paper_scope || "Full"}</span>
                                    <span className="cv-meta-separator">•</span>
                                    <span className="ts-subject-pill" style={{ padding: "1px 6px", fontSize: "10.5px" }} title={`Subject: ${item.subject_name}`}>
                                      <BookOpen size={9} style={{ display: "inline", marginRight: "2px" }} />
                                      {item.subject_name || "General"}
                                    </span>
                                    <span className="cv-meta-separator">•</span>
                                    <span className="ts-batch-pill" style={{ padding: "1px 6px", fontSize: "10.5px" }} title={`Batch: ${batchName}`}>
                                      <Users size={9} style={{ display: "inline", marginRight: "2px" }} />
                                      {batchName}
                                    </span>
                                    {item.fee !== undefined && item.fee !== null && Number(item.fee) > 0 ? (
                                      <>
                                        <span className="cv-meta-separator">•</span>
                                        <span style={{ padding: "1px 6px", fontSize: "10.5px", background: "#ecfdf5", color: "#059669", borderRadius: "4px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "2px" }} title="Enrollment Fee">
                                          ₹{Number(item.fee).toLocaleString()}
                                        </span>
                                      </>
                                    ) : null}
                                    {item.coordinator ? (
                                      <>
                                        <span className="cv-meta-separator">•</span>
                                        <span style={{ padding: "1px 6px", fontSize: "10.5px", background: "#faf5ff", color: "#7e22ce", borderRadius: "4px", display: "inline-flex", alignItems: "center", gap: "2px" }} title={`Coordinator: ${item.coordinator}`}>
                                          <UserCheck size={9} />
                                          {item.coordinator}
                                        </span>
                                      </>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Specs: Duration, Questions, Marks */}
                            <td>
                              <div className="ts-duration-marks-col">
                                <span className="ts-duration-main">
                                  {item.duration_minutes || 60}m • {item.total_questions || 30} Qs
                                </span>
                                <span className="ts-marks-sub">
                                  {item.total_marks || 100} M (Pass: {item.passing_marks || 40} M)
                                </span>
                              </div>
                            </td>

                            {/* Web Status (Centered) */}
                            <td style={{ textAlign: "center" }}>
                              {isPublished ? (
                                <span
                                  className="ts-status-published"
                                  onClick={() => handleToggleStatus(item)}
                                  title="Click to hide from student web portal (set as Draft)"
                                >
                                  <span className="ts-dot-published" />
                                  <span>Live</span>
                                </span>
                              ) : (
                                <span
                                  className="ts-status-draft"
                                  onClick={() => handleToggleStatus(item)}
                                  title="Click to publish live to student web portal"
                                >
                                  <span className="ts-dot-draft" />
                                  <span>Draft</span>
                                </span>
                              )}
                            </td>

                            {/* Actions: Dedicated Report Button + Q-Bank + Quick Actions */}
                            <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                                <button
                                  type="button"
                                  className="btn-ts-report-action"
                                  onClick={() => handleOpenTestReport(item)}
                                  title="View Test Performance & Analytics Statement"
                                >
                                  <BarChart2 size={12} />
                                  <span>Report</span>
                                </button>

                                <button
                                  type="button"
                                  className="btn-ts-qbank-action"
                                  onClick={() => handleOpenQuestionBank(item)}
                                  title={`Open question bank (${item.total_questions || 30} Qs)`}
                                >
                                  <FileQuestion size={12} />
                                  <span>Qs</span>
                                </button>

                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-edit"
                                  onClick={() => openEditModal(item)}
                                  title="Edit test configuration"
                                >
                                  <Pencil size={12} />
                                </button>

                                <a
                                  href={item.test_url || `/test-series/attempt/${item.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="cv-action-btn cv-action-cbt"
                                  title="Attempt CBT Online"
                                >
                                  <ExternalLink size={12} />
                                </a>

                                {item.file_url && (
                                  <a
                                    href={item.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="cv-action-btn cv-action-pdf"
                                    title="Download Question Paper PDF"
                                  >
                                    <Download size={12} />
                                  </a>
                                )}

                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-delete"
                                  onClick={() => handleDeleteSingle(item)}
                                  title="Delete test paper record"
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

              {/* Pagination Controls */}
              {!loading && filteredTests.length > 0 && (
                <div className="cv-table-footer">
                  <div className="cv-footer-left">
                    <span>
                      Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                      <b>{Math.min(currentPage * pageSize, filteredTests.length)}</b> of{" "}
                      <b>{filteredTests.length}</b> records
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
                              className={`cv-page-btn ${currentPage === pageNum ? "cv-page-btn-active" : ""}`}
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
          </>
        )}

        {/* VIEW MODE 2: LIVE STUDENT WEB PORTAL (PREVIEW) */}
        {viewMode === "preview" && (
          <div>
            {/* Live Student Portal Banner */}
            <div className="ts-portal-banner">
              <div className="ts-portal-banner-text">
                <h3>
                  <Globe size={18} style={{ color: "#34d399" }} />
                  <span>Student Web Portal Live Preview (`test-frontend-web`)</span>
                </h3>
                <p>
                  This view demonstrates how published mock tests appear to enrolled students on the
                  public test portal. Only tests with status <strong>Published</strong> are visible here.
                </p>
              </div>
              <div className="ts-portal-live-badge">
                <span className="ts-dot-published" />
                <span>{publishedCount} Tests Currently Live</span>
              </div>
            </div>

            {/* Grid of Student Cards */}
            <div className="ts-preview-grid">
              {filteredTests
                .filter((t) => t.status === "Published")
                .map((test) => (
                  <div key={test.id} className="ts-preview-card">
                    <div>
                      <div className="ts-preview-card-header">
                        <span className="ts-exam-pill">{test.exam_name || "Target Exam"}</span>
                        <span
                          className={`ts-diff-badge ${test.difficulty === "Easy"
                              ? "ts-diff-easy"
                              : test.difficulty === "Hard"
                                ? "ts-diff-hard"
                                : "ts-diff-moderate"
                            }`}
                        >
                          {test.difficulty || "Moderate"}
                        </span>
                      </div>

                      <h4 className="ts-preview-card-title">{test.title}</h4>

                      <div style={{ display: "flex", gap: "6px", marginBottom: "10px", flexWrap: "wrap" }}>
                        <span className="ts-subject-pill">
                          <BookOpen size={11} /> {test.subject_name || "General"}
                        </span>
                        <span className="ts-batch-pill">
                          <Users size={11} /> {test.assigned_batch_name || test.batch_name || "All Batches"}
                        </span>
                      </div>

                      {test.description && (
                        <p className="ts-preview-card-desc">{test.description}</p>
                      )}

                      <div className="ts-preview-specs">
                        <span>
                          <Clock size={12} style={{ marginRight: "3px" }} />
                          {test.duration_minutes || 60} mins
                        </span>
                        <span>•</span>
                        <span>
                          <BookOpen size={12} style={{ marginRight: "3px" }} />
                          {test.total_questions || 30} Qs
                        </span>
                        <span>•</span>
                        <span>
                          <Award size={12} style={{ marginRight: "3px" }} />
                          {test.total_marks || 100} Marks
                        </span>
                      </div>
                    </div>

                    <div className="ts-preview-actions">
                      <a
                        href={test.test_url || `/test-series/attempt/${test.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ts-preview-take-btn"
                      >
                        <span>Start Online CBT Test</span>
                        <ChevronRight size={14} />
                      </a>
                      {test.file_url && (
                        <a
                          href={test.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ts-preview-pdf-btn"
                          title="Download Question Paper PDF"
                        >
                          <Download size={15} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
            </div>

            {filteredTests.filter((t) => t.status === "Published").length === 0 && (
              <div className="cv-empty-cell" style={{ background: "#ffffff", borderRadius: "12px" }}>
                <div className="cv-empty-state">
                  <div className="cv-empty-icon-wrapper">
                    <Globe size={36} className="cv-empty-icon" />
                  </div>
                  <h4>No Published Tests Visible on Web</h4>
                  <p>
                    All tests are currently in Draft status or filtered out. Toggle a test to
                    &apos;Published&apos; to make it visible here.
                  </p>
                  <button
                    type="button"
                    className="cv-btn-primary"
                    onClick={() => setViewMode("table")}
                  >
                    <TableIcon size={14} />
                    <span>Return to Admin Table</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            CREATE / UPLOAD NEW TEST MODAL
            ========================================================================= */}
        {showCreateModal && (
          <div className="cv-modal-backdrop" onClick={() => setShowCreateModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              style={{ maxWidth: "680px", borderRadius: "16px", overflow: "hidden" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header" style={{ padding: "18px 24px" }}>
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-blue">
                    <Award size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Create New Test Series</h3>
                    <p className="cv-modal-subtitle">
                      Configure test series information, batch allocation and access schedule.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowCreateModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit}>
                <div className="cv-modal-body cv-modal-body-scroll" style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  {/* Test Name */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label className="cv-form-label" style={{ fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                      Test Name <span className="cv-required" style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-input"
                      style={{ borderRadius: "10px", borderColor: "#cbd5e1" }}
                      placeholder="e.g. NID DAT Prelims 2026 - Comprehensive All-India Mock 01"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                    />
                  </div>

                  {/* Target Batch */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label className="cv-form-label" style={{ fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                      Target Batch <span className="cv-required" style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <Select
                      isSearchable={true}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                      menuPosition="fixed"
                      styles={testModalSelectStyles}
                      options={batchSelectOptions}
                      value={selectedBatchOption}
                      onChange={(opt) => {
                        const bName = opt ? opt.value : "All Batches";
                        setFormBatchName(bName);
                        setFormBatchId(opt?.id || "");
                      }}
                      placeholder="Search & select target batch..."
                    />
                  </div>

                  {/* Row: Enrollment Fee & Coordinator */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <CreditCard size={15} style={{ color: "#10b981" }} />
                        <span>Series Enrollment Fee (₹)</span>
                      </label>
                      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <span style={{ position: "absolute", left: "14px", color: "#64748b", fontWeight: "600", fontSize: "0.95rem", pointerEvents: "none" }}>₹</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="cv-form-input"
                          style={{ paddingLeft: "32px", borderRadius: "10px", borderColor: "#cbd5e1" }}
                          placeholder="0"
                          value={formFee}
                          onChange={(e) => setFormFee(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <UserCheck size={15} style={{ color: "#a855f7" }} />
                        <span>Assigned Staff Coordinator</span>
                      </label>
                      <Select
                        isSearchable={true}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                        menuPosition="fixed"
                        styles={testModalSelectStyles}
                        options={coordinatorSelectOptions}
                        value={selectedCoordinatorOption}
                        onChange={(opt) => {
                          setFormCoordinator(opt ? opt.value : "Prabhat Rajput (Manager)");
                        }}
                        placeholder="Search & select coordinator..."
                      />
                    </div>
                  </div>

                  {/* Row: Schedule Start Date & Schedule End Date */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <Calendar size={15} style={{ color: "#3b82f6" }} />
                        <span>Schedule Start Date</span>
                      </label>
                      <input
                        type="date"
                        className="cv-form-input"
                        style={{ borderRadius: "10px", borderColor: "#cbd5e1" }}
                        value={formStartDate}
                        onChange={(e) => setFormStartDate(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <Calendar size={15} style={{ color: "#ef4444" }} />
                        <span>Schedule End Date</span>
                      </label>
                      <input
                        type="date"
                        className="cv-form-input"
                        style={{ borderRadius: "10px", borderColor: "#cbd5e1" }}
                        value={formEndDate}
                        onChange={(e) => setFormEndDate(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Series Description & Syllabus Overview */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label className="cv-form-label" style={{ fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                      Series Description &amp; Syllabus Overview
                    </label>
                    <textarea
                      rows={3}
                      className="cv-form-input"
                      style={{ minHeight: "85px", borderRadius: "10px", borderColor: "#cbd5e1", resize: "vertical" }}
                      placeholder="Outline exam patterns, syllabus coverage, benchmark criteria..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                    />
                  </div>

                  {/* Publishing Status Card */}
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      padding: "16px 20px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginTop: "4px",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: "700", fontSize: "0.92rem", color: "#1e293b" }}>
                        Publishing Status
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "3px" }}>
                        Active series are immediately accessible for student test attempts.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormStatus(formStatus === "Published" ? "Draft" : "Published")}
                      style={{
                        background: formStatus === "Published" ? "#ecfdf5" : "#f1f5f9",
                        border: formStatus === "Published" ? "1.5px solid #a7f3d0" : "1.5px solid #cbd5e1",
                        color: formStatus === "Published" ? "#059669" : "#64748b",
                        fontWeight: "700",
                        fontSize: "0.86rem",
                        padding: "8px 18px",
                        borderRadius: "8px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <span style={{ fontSize: "1.1rem", lineHeight: 1 }}>
                        {formStatus === "Published" ? "●" : "○"}
                      </span>
                      <span>{formStatus === "Published" ? "Active / Published" : "Draft / Inactive"}</span>
                    </button>
                  </div>
                </div>

                <div className="cv-modal-footer" style={{ padding: "16px 24px", borderTop: "1px solid #f1f5f9" }}>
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
                    style={{
                      background: "#3b82f6",
                      color: "#fff",
                      border: "none",
                      borderRadius: "10px",
                      padding: "10px 22px",
                      fontWeight: "600",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      boxShadow: "0 2px 8px rgba(59, 130, 246, 0.3)",
                      cursor: submitting ? "not-allowed" : "pointer"
                    }}
                  >
                    <Save size={15} />
                    <span>{submitting ? "Creating..." : "Create Test Series"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            EDIT TEST MODAL
            ========================================================================= */}
        {showEditModal && editingItem && (
          <div className="cv-modal-backdrop" onClick={() => setShowEditModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              style={{ maxWidth: "680px", borderRadius: "16px", overflow: "hidden" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header" style={{ padding: "18px 24px" }}>
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-amber">
                    <Pencil size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Edit Test Series #{editingItem.id}</h3>
                    <p className="cv-modal-subtitle">
                      Update test series details, target batch, coordinator and schedule.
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
                <div className="cv-modal-body cv-modal-body-scroll" style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  {/* Test Name */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label className="cv-form-label" style={{ fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                      Test Name <span className="cv-required" style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-input"
                      style={{ borderRadius: "10px", borderColor: "#cbd5e1" }}
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                    />
                  </div>

                  {/* Target Batch */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label className="cv-form-label" style={{ fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                      Target Batch <span className="cv-required" style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <Select
                      isSearchable={true}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                      menuPosition="fixed"
                      styles={testModalSelectStyles}
                      options={batchSelectOptions}
                      value={selectedBatchOption}
                      onChange={(opt) => {
                        const bName = opt ? opt.value : "All Batches";
                        setFormBatchName(bName);
                        setFormBatchId(opt?.id || "");
                      }}
                      placeholder="Search & select target batch..."
                    />
                  </div>

                  {/* Row: Enrollment Fee & Coordinator */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <CreditCard size={15} style={{ color: "#10b981" }} />
                        <span>Series Enrollment Fee (₹)</span>
                      </label>
                      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <span style={{ position: "absolute", left: "14px", color: "#64748b", fontWeight: "600", fontSize: "0.95rem", pointerEvents: "none" }}>₹</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="cv-form-input"
                          style={{ paddingLeft: "32px", borderRadius: "10px", borderColor: "#cbd5e1" }}
                          placeholder="0"
                          value={formFee}
                          onChange={(e) => setFormFee(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <UserCheck size={15} style={{ color: "#a855f7" }} />
                        <span>Assigned Staff Coordinator</span>
                      </label>
                      <Select
                        isSearchable={true}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                        menuPosition="fixed"
                        styles={testModalSelectStyles}
                        options={coordinatorSelectOptions}
                        value={selectedCoordinatorOption}
                        onChange={(opt) => {
                          setFormCoordinator(opt ? opt.value : "Prabhat Rajput (Manager)");
                        }}
                        placeholder="Search & select coordinator..."
                      />
                    </div>
                  </div>

                  {/* Row: Schedule Start Date & Schedule End Date */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <Calendar size={15} style={{ color: "#3b82f6" }} />
                        <span>Schedule Start Date</span>
                      </label>
                      <input
                        type="date"
                        className="cv-form-input"
                        style={{ borderRadius: "10px", borderColor: "#cbd5e1" }}
                        value={formStartDate}
                        onChange={(e) => setFormStartDate(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                        <Calendar size={15} style={{ color: "#ef4444" }} />
                        <span>Schedule End Date</span>
                      </label>
                      <input
                        type="date"
                        className="cv-form-input"
                        style={{ borderRadius: "10px", borderColor: "#cbd5e1" }}
                        value={formEndDate}
                        onChange={(e) => setFormEndDate(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Series Description & Syllabus Overview */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label className="cv-form-label" style={{ fontWeight: "600", fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}>
                      Series Description &amp; Syllabus Overview
                    </label>
                    <textarea
                      rows={3}
                      className="cv-form-input"
                      style={{ minHeight: "85px", borderRadius: "10px", borderColor: "#cbd5e1", resize: "vertical" }}
                      placeholder="Outline exam patterns, syllabus coverage, benchmark criteria..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                    />
                  </div>

                  {/* Publishing Status Card */}
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      padding: "16px 20px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginTop: "4px",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: "700", fontSize: "0.92rem", color: "#1e293b" }}>
                        Publishing Status
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "3px" }}>
                        Active series are immediately accessible for student test attempts.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormStatus(formStatus === "Published" ? "Draft" : "Published")}
                      style={{
                        background: formStatus === "Published" ? "#ecfdf5" : "#f1f5f9",
                        border: formStatus === "Published" ? "1.5px solid #a7f3d0" : "1.5px solid #cbd5e1",
                        color: formStatus === "Published" ? "#059669" : "#64748b",
                        fontWeight: "700",
                        fontSize: "0.86rem",
                        padding: "8px 18px",
                        borderRadius: "8px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <span style={{ fontSize: "1.1rem", lineHeight: 1 }}>
                        {formStatus === "Published" ? "●" : "○"}
                      </span>
                      <span>{formStatus === "Published" ? "Active / Published" : "Draft / Inactive"}</span>
                    </button>
                  </div>
                </div>

                <div className="cv-modal-footer" style={{ padding: "16px 24px", borderTop: "1px solid #f1f5f9" }}>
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
                    style={{
                      background: "#3b82f6",
                      color: "#fff",
                      border: "none",
                      borderRadius: "10px",
                      padding: "10px 22px",
                      fontWeight: "600",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      boxShadow: "0 2px 8px rgba(59, 130, 246, 0.3)",
                      cursor: submitting ? "not-allowed" : "pointer"
                    }}
                  >
                    <Save size={15} />
                    <span>{submitting ? "Saving..." : "Update Test Series"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            DEDICATED TEST SERIES PERFORMANCE & ANALYTICS REPORT MODAL
            ========================================================================= */}
        {showTestReportModal && reportTest && (
          <div className="cv-modal-backdrop" onClick={() => setShowTestReportModal(false)}>
            <div
              className="cv-modal-dialog ts-report-dialog-box"
              style={{ maxWidth: "680px", borderRadius: "12px", overflow: "hidden" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="cv-modal-header"
                style={{
                  background: "linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)",
                  color: "#ffffff",
                  padding: "16px 20px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Award size={22} color="#38bdf8" />
                  <div>
                    <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "#fff" }}>
                      Test Paper Analytics &amp; Specification Statement
                    </h4>
                    <div style={{ fontSize: "11.5px", color: "#93c5fd" }}>
                      Paper #{reportTest.id} &bull; {reportTest.title}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  style={{ color: "#fff" }}
                  onClick={() => setShowTestReportModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="cv-modal-body" style={{ padding: "20px", maxHeight: "calc(90vh - 130px)", overflowY: "auto" }}>
                {/* 1. Test Overview Banner */}
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    padding: "14px 16px",
                    marginBottom: "16px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                    <div>
                      <span className="ts-exam-pill" style={{ marginBottom: "6px" }}>
                        {reportTest.exam_name || "Target Exam"}
                      </span>
                      <h4 style={{ margin: "4px 0", fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
                        {reportTest.title}
                      </h4>
                      <div style={{ fontSize: "12px", color: "#64748b" }}>
                        Subject: <b>{reportTest.subject_name || "General Subject"}</b> &bull; Target Batch: <b>{reportTest.assigned_batch_name || reportTest.batch_name || "All Batches"}</b>
                      </div>
                    </div>
                    <div>
                      {reportTest.status === "Published" ? (
                        <span className="ts-status-published">
                          <span className="ts-dot-published" />
                          <span>Live on Web</span>
                        </span>
                      ) : (
                        <span className="ts-status-draft">
                          <span className="ts-dot-draft" />
                          <span>Draft (Hidden)</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Candidate Attempts & Analytics Grid */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <BarChart2 size={14} color="#2563eb" />
                    <span>Candidate Attempts &amp; Exam Velocity</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
                    <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#1e40af", textTransform: "uppercase" }}>Total Attempts</div>
                      <div style={{ fontSize: "18px", fontWeight: 800, color: "#1d4ed8", marginTop: "2px" }}>
                        {reportStats.totalAttempts || 0}
                      </div>
                    </div>
                    <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>Completed</div>
                      <div style={{ fontSize: "18px", fontWeight: 800, color: "#15803d", marginTop: "2px" }}>
                        {reportStats.completed || 0}
                      </div>
                    </div>
                    <div style={{ background: "#fef3c7", border: "1px solid #fde68a", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#92400e", textTransform: "uppercase" }}>Highest Score</div>
                      <div style={{ fontSize: "18px", fontWeight: 800, color: "#b45309", marginTop: "2px" }}>
                        {reportStats.highestScore || "0.00"}
                      </div>
                    </div>
                    <div style={{ background: "#faf5ff", border: "1px solid #e9d5ff", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#6b21a8", textTransform: "uppercase" }}>Average Score</div>
                      <div style={{ fontSize: "18px", fontWeight: 800, color: "#7e22ce", marginTop: "2px" }}>
                        {reportStats.averageScore || "0.00"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Candidate Attempts Table scoped strictly to this specific test */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <Users size={14} color="#059669" />
                      <span>Students Who Attempted This Test ({reports.length})</span>
                    </div>
                    {reports.length > 0 && (
                      <span style={{ fontSize: "11px", color: "#64748b" }}>
                        Showing attempts strictly for #{reportTest.id}
                      </span>
                    )}
                  </div>
                  {reportsLoading ? (
                    <div style={{ padding: "16px", textAlign: "center", color: "#64748b", fontSize: "12px", background: "#f8fafc", borderRadius: "8px" }}>
                      Loading candidate attempts...
                    </div>
                  ) : reports.length === 0 ? (
                    <div style={{ padding: "16px", textAlign: "center", background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: "8px" }}>
                      <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#64748b" }}>No students have attempted this test paper yet.</div>
                      <div style={{ fontSize: "11.5px", color: "#94a3b8", marginTop: "2px" }}>Results will dynamically appear here when students complete this specific paper.</div>
                    </div>
                  ) : (
                    <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden", maxHeight: "190px", overflowY: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                        <thead>
                          <tr style={{ background: "#f1f5f9", textAlign: "left", color: "#475569", borderBottom: "1px solid #e2e8f0" }}>
                            <th style={{ padding: "7px 10px" }}>Student</th>
                            <th style={{ padding: "7px 10px" }}>Status</th>
                            <th style={{ padding: "7px 10px" }}>Score</th>
                            <th style={{ padding: "7px 10px" }}>Percentage</th>
                            <th style={{ padding: "7px 10px" }}>Attempted On</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reports.map((r, i) => (
                            <tr key={r.id || i} style={{ borderBottom: "1px solid #f1f5f9", background: i % 2 === 0 ? "#ffffff" : "#fcfdfe" }}>
                              <td style={{ padding: "7px 10px", fontWeight: 700, color: "#0f172a" }}>
                                <div>{r.student_name}</div>
                                {r.student_phone && <div style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 400 }}>{r.student_phone}</div>}
                              </td>
                              <td style={{ padding: "7px 10px" }}>
                                {r.status === "Completed" ? (
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "10.5px", fontWeight: 600, color: "#047857", background: "#ecfdf5", padding: "2px 7px", borderRadius: "9999px" }}>
                                    Completed
                                  </span>
                                ) : (
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "10.5px", fontWeight: 600, color: "#b91c1c", background: "#fef2f2", padding: "2px 7px", borderRadius: "9999px" }}>
                                    Incomplete
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: "7px 10px", fontWeight: 700, color: "#0f172a" }}>
                                {Number(r.score || 0).toFixed(2)} / {Number(r.total_marks || reportTest.total_marks || 100).toFixed(2)}
                              </td>
                              <td style={{ padding: "7px 10px", fontWeight: 600, color: r.status === "Completed" ? "#059669" : "#dc2626" }}>
                                {r.percentage !== undefined ? `${Number(r.percentage).toFixed(1)}%` : "0%"}
                              </td>
                              <td style={{ padding: "7px 10px", color: "#64748b", fontSize: "11px", whiteSpace: "nowrap" }}>
                                {formatReportDateTime(r.attempted_at || r.created_at)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 3. Quantitative Test Specifications Grid */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Clock size={14} color="#d97706" />
                    <span>Test Paper Specifications &amp; Grading Rules</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>Duration</div>
                      <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                        {reportTest.duration_minutes || 60} mins
                      </div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>Total Questions</div>
                      <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                        {reportTest.total_questions || 30} Qs
                      </div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>Total Marks</div>
                      <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                        {reportTest.total_marks || 100} M
                      </div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "10px", borderRadius: "8px", textAlign: "center" }}>
                      <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>Passing Marks</div>
                      <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                        {reportTest.passing_marks || 40} M
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Classification & Negative Marking Meta */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "12px", borderRadius: "8px", fontSize: "12px" }}>
                    <div style={{ color: "#64748b", fontWeight: 600 }}>Paper Format &amp; Scope:</div>
                    <div style={{ color: "#0f172a", fontWeight: 700, marginTop: "2px" }}>
                      {reportTest.paper_format || "MCQ"} &bull; {reportTest.paper_scope || "Full"} Length Exam
                    </div>
                    <div style={{ color: "#64748b", marginTop: "6px" }}>Difficulty: <b>{reportTest.difficulty || "Moderate"}</b></div>
                  </div>
                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "12px", borderRadius: "8px", fontSize: "12px" }}>
                    <div style={{ color: "#64748b", fontWeight: 600 }}>Negative Marking Policy:</div>
                    <div style={{ color: "#dc2626", fontWeight: 700, marginTop: "2px" }}>
                      -{reportTest.negative_marking || 0.25} marks per wrong answer
                    </div>
                    <div style={{ color: "#64748b", marginTop: "6px" }}>Exam Year: <b>{reportTest.year || 2026}</b></div>
                  </div>
                </div>

                {/* 5. Syllabus & Test Instructions */}
                {reportTest.description && (
                  <div style={{ marginBottom: "16px" }}>
                    <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "6px" }}>
                      Syllabus &amp; Test Instructions:
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "10px 14px", borderRadius: "8px", fontSize: "12.5px", color: "#334155", lineHeight: 1.5 }}>
                      {reportTest.description}
                    </div>
                  </div>
                )}

                {/* 6. CBT Portal & Question Paper Downloads */}
                <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", background: "#f1f5f9", padding: "12px 14px", borderRadius: "8px" }}>
                  <a
                    href={reportTest.test_url || `/test-series/attempt/${reportTest.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ts-preview-take-btn"
                    style={{ flex: 1, minWidth: "160px", textDecoration: "none" }}
                  >
                    <ExternalLink size={14} />
                    <span>Launch CBT Portal</span>
                  </a>
                  {reportTest.file_url && (
                    <a
                      href={reportTest.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cv-btn-secondary"
                      style={{ textDecoration: "none" }}
                    >
                      <Download size={14} />
                      <span>Download PDF</span>
                    </a>
                  )}
                </div>
              </div>

              <div
                className="cv-modal-footer"
                style={{
                  background: "#f8fafc",
                  borderTop: "1px solid #e2e8f0",
                  padding: "12px 20px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  className="cv-btn-secondary"
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  onClick={() => window.print()}
                >
                  <Printer size={14} />
                  <span>Print Statement</span>
                </button>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={() => {
                      setShowTestReportModal(false);
                      handleOpenResults(reportTest);
                    }}
                  >
                    <BarChart2 size={13} />
                    <span>View Student Results</span>
                  </button>
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    onClick={() => {
                      setShowTestReportModal(false);
                      handleOpenQuestionBank(reportTest);
                    }}
                  >
                    <FileQuestion size={13} />
                    <span>Question Bank</span>
                  </button>
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowTestReportModal(false)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default TestSeriesPage;
