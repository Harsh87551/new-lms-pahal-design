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
} from "lucide-react";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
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
  const [formTotalQuestions, setFormTotalQuestions] = useState(30);
  const [formDuration, setFormDuration] = useState(60);
  const [formTotalMarks, setFormTotalMarks] = useState(100);
  const [formPassingMarks, setFormPassingMarks] = useState(40);
  const [formNegativeMarking, setFormNegativeMarking] = useState(0.25);
  const [formDifficulty, setFormDifficulty] = useState("Moderate");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [formTestUrl, setFormTestUrl] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formStatus, setFormStatus] = useState("Published");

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
      `Mark ${selectedIds.length} test paper(s) as ${targetStatus}? ${
        targetStatus === "Published"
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
    setFormTotalQuestions(30);
    setFormDuration(60);
    setFormTotalMarks(100);
    setFormPassingMarks(40);
    setFormNegativeMarking(0.25);
    setFormDifficulty("Moderate");
    setFormFileUrl("");
    setFormTestUrl("");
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
    setFormDescription(item.description || "");
    setFormStatus(item.status || "Published");
    setShowEditModal(true);
  };

  // Handle Create Submit
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showToast("error", "Test Title is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formTitle.trim(),
        exam_id: Number(formExamId) || null,
        exam_name: formExamName,
        subject_id: Number(formSubjectId) || null,
        subject_name: formSubjectName,
        batch_id: formBatchId ? Number(formBatchId) : null,
        batch_name: formBatchName.trim() || "All Batches",
        classification_id: Number(formClassificationId) || 1,
        paper_format: formFormat,
        paper_scope: formScope,
        year: Number(formYear) || 2026,
        total_questions: Number(formTotalQuestions) || 30,
        duration_minutes: Number(formDuration) || 60,
        total_marks: Number(formTotalMarks) || 100,
        passing_marks: Number(formPassingMarks) || 40,
        negative_marking: Number(formNegativeMarking) || 0,
        difficulty: formDifficulty,
        file_url: formFileUrl.trim(),
        test_url: formTestUrl.trim() || `/test-series/attempt/${Date.now()}`,
        description: formDescription.trim(),
        status: formStatus,
      };

      const res = await lmsAPI.createTestPaper(payload);
      if (res.data?.success) {
        showSuccess(
          `Test "${formTitle.trim()}" created successfully and ${
            formStatus === "Published" ? "is now visible on student portal" : "saved as draft"
          }.`
        );
        setShowCreateModal(false);
        await fetchTests();
      } else {
        showToast("error", res.data?.message || "Failed to create test paper");
      }
    } catch (err) {
      console.error("Create test error:", err);
      showToast("error", err.response?.data?.message || "Error creating test paper");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Submit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formTitle.trim()) {
      showToast("error", "Test Title is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formTitle.trim(),
        exam_id: Number(formExamId) || null,
        exam_name: formExamName,
        subject_id: Number(formSubjectId) || null,
        subject_name: formSubjectName,
        batch_id: formBatchId ? Number(formBatchId) : null,
        batch_name: formBatchName.trim() || "All Batches",
        classification_id: Number(formClassificationId) || 1,
        paper_format: formFormat,
        paper_scope: formScope,
        year: Number(formYear) || 2026,
        total_questions: Number(formTotalQuestions) || 30,
        duration_minutes: Number(formDuration) || 60,
        total_marks: Number(formTotalMarks) || 100,
        passing_marks: Number(formPassingMarks) || 40,
        negative_marking: Number(formNegativeMarking) || 0,
        difficulty: formDifficulty,
        file_url: formFileUrl.trim(),
        test_url: formTestUrl.trim(),
        description: formDescription.trim(),
        status: formStatus,
      };

      const res = await lmsAPI.updateTestPaper(editingItem.id, payload);
      if (res.data?.success) {
        showSuccess(`Test "${formTitle.trim()}" updated successfully!`);
        setShowEditModal(false);
        await fetchTests();
      } else {
        showToast("error", res.data?.message || "Failed to update test paper");
      }
    } catch (err) {
      console.error("Edit test error:", err);
      showToast("error", err.response?.data?.message || "Error updating test paper");
    } finally {
      setSubmitting(false);
    }
  };

  // Header Actions - Structured two-sided layout: View Switcher (Left) & Action Buttons (Right)
  const headerActions = (
    <div className="ts-header-action-bar">
      {/* Left: View Switcher (Admin Control Table vs Student Web Preview) */}
      <div className="ts-view-switcher" title="Toggle between Admin Control Table and Live Student Portal preview">
        <button
          type="button"
          className={`ts-view-tab ${viewMode === "table" ? "active" : ""}`}
          onClick={() => setViewMode("table")}
        >
          <TableIcon size={14} />
          <span>Admin Table</span>
        </button>
        <button
          type="button"
          className={`ts-view-tab ${viewMode === "preview" ? "active" : ""}`}
          onClick={() => setViewMode("preview")}
        >
          <Globe size={14} />
          <span>Student Web Portal</span>
        </button>
      </div>

      {/* Right: Quick Action Buttons */}
      <div className="ts-header-right-btns">
        <button
          type="button"
          className="cv-btn-secondary"
          onClick={() => navigate("/question-bank")}
          title="Open dedicated Question Bank page"
        >
          <FileQuestion size={14} />
          <span>Question Bank</span>
        </button>

        <button
          type="button"
          className="cv-btn-secondary"
          onClick={() => navigate("/test-reports")}
          title="Open dedicated Student Results & Reports page"
        >
          <BarChart2 size={14} />
          <span>Test Reports</span>
        </button>

        <button
          type="button"
          className={`cv-btn-secondary ${refreshing ? "cv-spinning" : ""}`}
          onClick={() => fetchTests(true)}
          title="Refresh test series data"
        >
          <RotateCw size={15} className="cv-btn-icon-green" />
          <span>Refresh</span>
        </button>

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
            className={`cv-kpi-card cv-card-blue ${
              statusFilter === "all" ? "cv-card-selected" : ""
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
            className={`cv-kpi-card cv-card-green ${
              statusFilter === "Published" ? "cv-card-selected-green" : ""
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
            className={`cv-kpi-card cv-card-red ${
              statusFilter === "Draft" ? "cv-card-selected-red" : ""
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
                {subjectsCount} <span style={{ fontSize: "14px", fontWeight: 500, color: "#64748b" }}>Subs</span>
              </div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <GraduationCap size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="cv-toolbar-card">
          {/* Left: Search box */}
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

          {/* Right: Comprehensive Dropdown Controls */}
          <div className="cv-controls-group" style={{ flexWrap: "wrap" }}>
            {/* Status Dropdown */}
            <div className="cv-select-wrap">
              <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
              <select
                className="cv-native-select cv-select-with-lead"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="Published">Published (Live on Web)</option>
                <option value="Draft">Draft (Hidden)</option>
              </select>
            </div>

            {/* Subject Dropdown */}
            <div className="cv-select-wrap">
              <BookOpen size={13} className="cv-select-lead-icon cv-lead-purple" />
              <select
                className="cv-native-select cv-select-with-lead"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="all">All Subjects</option>
                {(options.subjects || []).map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Batch Dropdown */}
            <div className="cv-select-wrap">
              <Users size={13} className="cv-select-lead-icon cv-lead-blue" />
              <select
                className="cv-native-select cv-select-with-lead"
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
              >
                <option value="all">All Batches</option>
                <option value="All Batches">Target: All Batches</option>
                {(options.batches || []).map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Exam Dropdown */}
            <div className="cv-select-wrap">
              <GraduationCap size={13} className="cv-select-lead-icon cv-lead-amber" />
              <select
                className="cv-native-select cv-select-with-lead"
                value={examFilter}
                onChange={(e) => setExamFilter(e.target.value)}
              >
                <option value="all">All Target Exams</option>
                {(options.exams || []).map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Format Dropdown */}
            <div className="cv-select-wrap">
              <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
              <select
                className="cv-native-select cv-select-with-lead"
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value)}
              >
                <option value="all">All Formats</option>
                {(options.formats || []).map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort By Dropdown */}
            <div className="cv-select-wrap">
              <ArrowUpDown size={13} className="cv-select-lead-icon cv-lead-blue" />
              <select
                className="cv-native-select cv-select-with-lead"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="id-desc">Latest First (ID)</option>
                <option value="year-desc">Year (Newest)</option>
                <option value="title-asc">Title (A-Z)</option>
                <option value="marks-desc">Marks (High to Low)</option>
              </select>
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
              onClick={() => fetchTests(true)}
              title="Refresh test papers"
            >
              <RotateCw size={16} />
            </button>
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
            <div className="cv-table-responsive">
              <table className="cv-modern-table">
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

                    {/* Test Title & Exam */}
                    <th style={{ width: "26%" }}>
                      <span className="cv-th-content">
                        <Award size={13} className="cv-th-icon cv-icon-blue" />
                        TEST TITLE &amp; EXAM
                      </span>
                    </th>

                    {/* Subject & Target Batch */}
                    <th style={{ width: "16%" }}>
                      <span className="cv-th-content">
                        <BookOpen size={13} className="cv-th-icon cv-icon-teal" />
                        SUBJECT &amp; BATCH
                      </span>
                    </th>

                    {/* Duration & Questions */}
                    <th style={{ width: "13%" }}>
                      <span className="cv-th-content">
                        <Clock size={13} className="cv-th-icon cv-icon-amber" />
                        DURATION &amp; MARKS
                      </span>
                    </th>

                    {/* Student Results Action Column (Matching Screenshot 1) */}
                    <th style={{ width: "11%" }}>
                      <span className="cv-th-content">
                        <BarChart2 size={13} className="cv-th-icon cv-icon-purple" />
                        RESULT
                      </span>
                    </th>

                    {/* Question Bank Action Column (Matching Screenshot 1) */}
                    <th style={{ width: "12%" }}>
                      <span className="cv-th-content">
                        <FileQuestion size={13} className="cv-th-icon cv-icon-teal" />
                        QUESTION BANK
                      </span>
                    </th>

                    {/* Web Status & Actions */}
                    <th style={{ width: "22%" }}>
                      <span className="cv-th-content">
                        <Globe size={13} className="cv-th-icon cv-icon-green" />
                        WEB STATUS &amp; ACTIONS
                      </span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="cv-loading-cell">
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
                      <td colSpan={7} className="cv-empty-cell">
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
                              onClick={() => {
                                setSearch("");
                                setStatusFilter("all");
                                setExamFilter("all");
                                setSubjectFilter("all");
                                setBatchFilter("all");
                                setFormatFilter("all");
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
                    paginatedTests.map((item) => {
                      const isSelected = selectedIds.includes(item.id);
                      const isPublished = item.status === "Published";
                      const avatarStyle = getAvatarStyle(item.title, item.id);
                      const batchName = item.assigned_batch_name || item.batch_name || "All Batches";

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
                              aria-label={`Select ${item.title}`}
                            />
                          </td>

                          {/* Test Title with Exam Badge, Format, and Scope */}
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
                                  onClick={() => openEditModal(item)}
                                  title="Click to edit test"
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
                                  <span className="cv-meta-text">#{item.id}</span>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Subject & Target Batch (Stacked Compactly) */}
                          <td>
                            <div className="ts-sub-batch-col">
                              <span className="ts-subject-pill" title={item.subject_name}>
                                <BookOpen size={11} />
                                <span>{item.subject_name || "General Subject"}</span>
                              </span>
                              <span
                                className={`ts-batch-pill ${batchName === "All Batches" ? "ts-batch-all" : ""}`}
                                title={`Assigned to ${batchName}`}
                              >
                                <Users size={11} />
                                <span>{batchName}</span>
                              </span>
                            </div>
                          </td>

                          {/* Specs: Duration, Questions, Marks (Stacked Compactly) */}
                          <td>
                            <div className="ts-duration-marks-col">
                              <span className="ts-duration-main">
                                {item.duration_minutes || 60} mins • {item.total_questions || 30} Qs
                              </span>
                              <span className="ts-marks-sub">
                                {item.total_marks || 100} M (Pass: {item.passing_marks || 40} M)
                              </span>
                            </div>
                          </td>

                          {/* Student Results Action Button (Matching Screenshot 1) */}
                          <td>
                            <button
                              type="button"
                              className="ts-table-btn ts-table-btn-result"
                              onClick={() => handleOpenResults(item)}
                              title={`View student reports & scores for "${item.title}"`}
                            >
                              <BarChart2 size={12} />
                              <span>View Result</span>
                            </button>
                          </td>

                          {/* Question Bank Action Button (Matching Screenshot 1) */}
                          <td>
                            <button
                              type="button"
                              className="ts-table-btn ts-table-btn-qbank"
                              onClick={() => handleOpenQuestionBank(item)}
                              title={`Open question bank for "${item.title}"`}
                            >
                              <FileQuestion size={12} />
                              <span>Q-Bank ({item.total_questions || 30})</span>
                            </button>
                          </td>

                          {/* Web Status & Links (Stacked Compactly with Edit/Delete Actions) */}
                          <td>
                            <div className="ts-status-links-col">
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                                {/* Clickable Status Toggle Pill */}
                                {isPublished ? (
                                  <span
                                    className="ts-status-published"
                                    onClick={() => handleToggleStatus(item)}
                                    title="Click to hide from student web portal (set as Draft)"
                                  >
                                    <span className="ts-dot-published" />
                                    <span>Live on Web</span>
                                  </span>
                                ) : (
                                  <span
                                    className="ts-status-draft"
                                    onClick={() => handleToggleStatus(item)}
                                    title="Click to publish live to student web portal"
                                  >
                                    <span className="ts-dot-draft" />
                                    <span>Draft (Hidden)</span>
                                  </span>
                                )}

                                {/* Row Edit & Delete Actions */}
                                <div className="cv-actions-row">
                                  <button
                                    type="button"
                                    className="cv-action-btn cv-action-edit"
                                    onClick={() => openEditModal(item)}
                                    title="Edit test details, batch, or subject"
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className="cv-action-btn cv-action-delete"
                                    onClick={() => handleDeleteSingle(item)}
                                    title="Delete test paper record"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>

                              {/* Quick Action Links: Take CBT & PDF */}
                              <div className="ts-links-row">
                                <a
                                  href={item.test_url || `/test-series/attempt/${item.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ts-link-btn ts-link-cbt ts-link-btn-compact"
                                  title="Attempt CBT online or test URL"
                                >
                                  <ExternalLink size={10} />
                                  <span>Take Test</span>
                                </a>
                                {item.file_url ? (
                                  <a
                                    href={item.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ts-link-btn ts-link-pdf ts-link-btn-compact"
                                    title="Download question paper PDF"
                                  >
                                    <Download size={10} />
                                    <span>PDF</span>
                                  </a>
                                ) : null}
                              </div>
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
                          className={`ts-diff-badge ${
                            test.difficulty === "Easy"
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
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-blue">
                    <Award size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Upload &amp; Configure New Test Paper</h3>
                    <p className="cv-modal-subtitle">
                      Assign to specific subjects and student batches to publish onto the test portal.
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
                <div className="cv-modal-body cv-modal-body-scroll">
                  {/* Test Title */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Test Paper Title <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. NID DAT Prelims 2026 - Comprehensive All-India Mock 01"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                    />
                  </div>

                  {/* Exam & Subject Selection */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Target Examination</label>
                      <select
                        className="cv-form-select"
                        value={formExamId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setFormExamId(id);
                          const matched = (options.exams || []).find((x) => String(x.id) === String(id));
                          if (matched) setFormExamName(matched.name);
                        }}
                      >
                        {(options.exams || []).map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Subject Assignment</label>
                      <select
                        className="cv-form-select"
                        value={formSubjectId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setFormSubjectId(id);
                          const matched = (options.subjects || []).find((s) => String(s.id) === String(id));
                          if (matched) setFormSubjectName(matched.name);
                        }}
                      >
                        {(options.subjects || []).map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Batch Assignment & Classification */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Target Batch</label>
                      <select
                        className="cv-form-select"
                        value={formBatchName}
                        onChange={(e) => {
                          const bName = e.target.value;
                          setFormBatchName(bName);
                          const matched = (options.batches || []).find((b) => b.name === bName);
                          setFormBatchId(matched ? matched.id : "");
                        }}
                      >
                        <option value="All Batches">All Batches (Public / Everyone)</option>
                        {(options.batches || []).map((b) => (
                          <option key={b.id} value={b.name}>
                            {b.name} ({b.course || "General"})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Paper Classification</label>
                      <select
                        className="cv-form-select"
                        value={formClassificationId}
                        onChange={(e) => setFormClassificationId(e.target.value)}
                      >
                        {(options.classifications || []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Format, Scope, Year & Difficulty */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Paper Format</label>
                      <select
                        className="cv-form-select"
                        value={formFormat}
                        onChange={(e) => setFormFormat(e.target.value)}
                      >
                        {(options.formats || []).map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Scope</label>
                      <select
                        className="cv-form-select"
                        value={formScope}
                        onChange={(e) => setFormScope(e.target.value)}
                      >
                        {(options.scopes || []).map((s) => (
                          <option key={s} value={s}>
                            {s} Length
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quantitative Specs: Duration, Questions, Marks */}
                  <div className="cv-form-row-3">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Duration (Minutes)</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formDuration}
                        onChange={(e) => setFormDuration(e.target.value)}
                        min={5}
                        max={360}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Total Questions</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formTotalQuestions}
                        onChange={(e) => setFormTotalQuestions(e.target.value)}
                        min={1}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Total Marks</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formTotalMarks}
                        onChange={(e) => setFormTotalMarks(e.target.value)}
                        min={1}
                      />
                    </div>
                  </div>

                  {/* Passing Marks, Negative Marking, Difficulty */}
                  <div className="cv-form-row-3">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Passing Marks</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formPassingMarks}
                        onChange={(e) => setFormPassingMarks(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Negative Marking (e.g. 0.25)</label>
                      <input
                        type="number"
                        step="0.05"
                        className="cv-form-input"
                        value={formNegativeMarking}
                        onChange={(e) => setFormNegativeMarking(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Difficulty</label>
                      <select
                        className="cv-form-select"
                        value={formDifficulty}
                        onChange={(e) => setFormDifficulty(e.target.value)}
                      >
                        {(options.difficulties || []).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Online Test Taking URL & Downloadable PDF URL */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">
                        Online CBT Test Link (Students &apos;Take Test&apos; URL)
                      </label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. https://test-frontend-web.com/attempt/nid-dat-01"
                        value={formTestUrl}
                        onChange={(e) => setFormTestUrl(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Question Paper PDF Link</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. https://cdn.example.com/papers/nid-2026-mock1.pdf"
                        value={formFileUrl}
                        onChange={(e) => setFormFileUrl(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Description / Instructions */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">Syllabus &amp; Test Instructions</label>
                    <textarea
                      rows={2}
                      className="cv-form-textarea"
                      placeholder="Outline test instructions, topics tested, marking rules, and guidelines for students..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                    />
                  </div>

                  {/* Publishing Status */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Publishing Status <span className="cv-required">*</span>
                    </label>
                    <select
                      className="cv-form-select"
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value)}
                    >
                      <option value="Published">
                        Published (Make Live on test-frontend-web immediately)
                      </option>
                      <option value="Draft">Draft (Save privately in admin panel only)</option>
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
                    <span>{submitting ? "Uploading..." : "Save & Publish Test"}</span>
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
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-amber">
                    <Pencil size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Edit Test Paper #{editingItem.id}</h3>
                    <p className="cv-modal-subtitle">
                      Update test configuration, subject assignment, target batch, and visibility status.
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
                  {/* Test Title */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Test Paper Title <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      className="cv-form-input"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                    />
                  </div>

                  {/* Exam & Subject Selection */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Target Examination</label>
                      <select
                        className="cv-form-select"
                        value={formExamId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setFormExamId(id);
                          const matched = (options.exams || []).find((x) => String(x.id) === String(id));
                          if (matched) setFormExamName(matched.name);
                        }}
                      >
                        {(options.exams || []).map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Subject Assignment</label>
                      <select
                        className="cv-form-select"
                        value={formSubjectId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setFormSubjectId(id);
                          const matched = (options.subjects || []).find((s) => String(s.id) === String(id));
                          if (matched) setFormSubjectName(matched.name);
                        }}
                      >
                        {(options.subjects || []).map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Batch Assignment & Classification */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Target Batch</label>
                      <select
                        className="cv-form-select"
                        value={formBatchName}
                        onChange={(e) => {
                          const bName = e.target.value;
                          setFormBatchName(bName);
                          const matched = (options.batches || []).find((b) => b.name === bName);
                          setFormBatchId(matched ? matched.id : "");
                        }}
                      >
                        <option value="All Batches">All Batches (Public / Everyone)</option>
                        {(options.batches || []).map((b) => (
                          <option key={b.id} value={b.name}>
                            {b.name} ({b.course || "General"})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Paper Classification</label>
                      <select
                        className="cv-form-select"
                        value={formClassificationId}
                        onChange={(e) => setFormClassificationId(e.target.value)}
                      >
                        {(options.classifications || []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Format, Scope, Year & Difficulty */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Paper Format</label>
                      <select
                        className="cv-form-select"
                        value={formFormat}
                        onChange={(e) => setFormFormat(e.target.value)}
                      >
                        {(options.formats || []).map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Scope</label>
                      <select
                        className="cv-form-select"
                        value={formScope}
                        onChange={(e) => setFormScope(e.target.value)}
                      >
                        {(options.scopes || []).map((s) => (
                          <option key={s} value={s}>
                            {s} Length
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quantitative Specs */}
                  <div className="cv-form-row-3">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Duration (Mins)</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formDuration}
                        onChange={(e) => setFormDuration(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Total Questions</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formTotalQuestions}
                        onChange={(e) => setFormTotalQuestions(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Total Marks</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formTotalMarks}
                        onChange={(e) => setFormTotalMarks(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Passing Marks, Negative, Difficulty */}
                  <div className="cv-form-row-3">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Passing Marks</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formPassingMarks}
                        onChange={(e) => setFormPassingMarks(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Negative Marking</label>
                      <input
                        type="number"
                        step="0.05"
                        className="cv-form-input"
                        value={formNegativeMarking}
                        onChange={(e) => setFormNegativeMarking(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Difficulty</label>
                      <select
                        className="cv-form-select"
                        value={formDifficulty}
                        onChange={(e) => setFormDifficulty(e.target.value)}
                      >
                        {(options.difficulties || []).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Online Test Taking URL & Downloadable PDF URL */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Online CBT Test URL</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        value={formTestUrl}
                        onChange={(e) => setFormTestUrl(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Question Paper PDF Link</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        value={formFileUrl}
                        onChange={(e) => setFormFileUrl(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">Syllabus &amp; Instructions</label>
                    <textarea
                      rows={2}
                      className="cv-form-textarea"
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                    />
                  </div>

                  {/* Publishing Status */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Web Visibility Status <span className="cv-required">*</span>
                    </label>
                    <select
                      className="cv-form-select"
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value)}
                    >
                      <option value="Published">
                        Published (Live on test-frontend-web website)
                      </option>
                      <option value="Draft">Draft (Hidden from student website)</option>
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
      </div>
    </AdminLayout>
  );
};

export default TestSeriesPage;
