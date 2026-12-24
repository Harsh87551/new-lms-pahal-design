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
  Archive,
  ArchiveRestore,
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
  GripVertical,
  ArrowUp,
  ArrowDown,
  Copy,
} from "lucide-react";
import { lmsAPI, crmAPI } from "../services/api";
import tsQbankIcon from "../assets/ts-qbank-icon.png";
import tsResultsIcon from "../assets/ts-results-icon.png";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import {
  toolbarFilterSelectStyles,
  modalFormSelectStyles,
  standard38SelectStyles,
  paginationSelectStyles,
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
    courses: [],
    testTypes: [
      { value: 0, label: "Non-Creative" },
      { value: 1, label: "Creative" },
      { value: 2, label: "Creative, Non-Creative" },
    ],
    faculties: [],
  });
  const [stats, setStats] = useState({
    total: 0,
    published: 0,
    draft: 0,
    hidden: 0,
    archived: 0,
    coursesCount: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter state
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'Published' | 'Draft'
  const [courseFilter, setCourseFilter] = useState("all");
  const [testTypeFilter, setTestTypeFilter] = useState("all");
  const [priceFilter, setPriceFilter] = useState("all"); // 'all' | 'free' | 'paid'
  const [verificationFilter, setVerificationFilter] = useState("all"); // 'all' | 'Verified' | 'Pending Verification' | 'Incomplete' | 'Unverified'
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'title-asc' | 'marks-desc'
  const [verifyModalTest, setVerifyModalTest] = useState(null);
  const [verifyingTest, setVerifyingTest] = useState(false);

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
  const [createMode, setCreateMode] = useState("single"); // 'single' | 'copy'
  const [selectedCopyTestId, setSelectedCopyTestId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Form Fields for Add / Edit Test
  const [formCourseId, setFormCourseId] = useState("");
  const [formCourseName, setFormCourseName] = useState("");
  const [formNonCreative, setFormNonCreative] = useState(false);
  const [formCreative, setFormCreative] = useState(false);
  const [formCreativeFacultyId, setFormCreativeFacultyId] = useState("");
  const [formCreativeFacultyName, setFormCreativeFacultyName] = useState("");
  const [formTestName, setFormTestName] = useState("");
  const [formSections, setFormSections] = useState([]);
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [formEndDate, setFormEndDate] = useState("");
  const [formStartTime, setFormStartTime] = useState("");
  const [formEndTime, setFormEndTime] = useState("");
  const [formDuration, setFormDuration] = useState(15);
  const [formForceTime, setFormForceTime] = useState("");
  const [formAllowReattempt, setFormAllowReattempt] = useState(false);
  const [formIsPaid, setFormIsPaid] = useState(false);
  const [formPrice, setFormPrice] = useState("0");
  const [formInstructions, setFormInstructions] = useState("");

  const formatTestPrice = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return "0";
    return Number.isInteger(num) ? String(num) : num.toFixed(2);
  };
  const [formStatus, setFormStatus] = useState("Published");

  // Live Auto Calculations for Total Q and Total Marks
  const calcTotalQ = useMemo(() => {
    return formSections.reduce((acc, s) => acc + (Number(s.total_q) || 0), 0);
  }, [formSections]);

  const calcTotalMarks = useMemo(() => {
    if (showEditModal && Number(editingItem?.actual_total_marks || 0) > 0) {
      return Number(editingItem.actual_total_marks);
    }
    return formSections.reduce((acc, s) => {
      const q = Number(s.total_q) || 0;
      const m = Number(s.marks_per_q) || 0;
      return acc + q * m;
    }, 0);
  }, [formSections, showEditModal, editingItem]);

  const resolvedFormTestType = useMemo(() => {
    if (formCreative && formNonCreative) return 2;
    if (formCreative) return 1;
    return 0;
  }, [formCreative, formNonCreative]);

  const makeStarterSection = (secType) =>
    secType === "Creative"
      ? { id: null, section_name: "Creative Drawing", section_type: "Creative", marks_per_q: 10, total_q: 1, negative_marks_per_q: 0 }
      : { id: null, section_name: "GAT", section_type: "Non-Creative", marks_per_q: 2, total_q: 25, negative_marks_per_q: 0.5 };

  const handleToggleFormTestType = (kind) => {
    const nextNon = kind === "non-creative" ? !formNonCreative : formNonCreative;
    const nextCreative = kind === "creative" ? !formCreative : formCreative;

    setFormNonCreative(nextNon);
    setFormCreative(nextCreative);

    if (!nextCreative) {
      setFormCreativeFacultyId("");
      setFormCreativeFacultyName("");
    }

    if (!nextNon && !nextCreative) {
      setFormSections((prev) => (showEditModal ? prev.filter((s) => Boolean(s.id)) : []));
      return;
    }

    if (nextNon && nextCreative) {
      setFormSections((prev) => {
        let updated = [...prev];
        if (!updated.some((s) => s.section_type !== "Creative")) {
          updated = [makeStarterSection("Non-Creative"), ...updated];
        }
        if (!updated.some((s) => s.section_type === "Creative")) {
          updated = [...updated, makeStarterSection("Creative")];
        }
        return updated;
      });
      return;
    }

    const activeType = nextCreative ? "Creative" : "Non-Creative";
    setFormSections((prev) => {
      const kept = prev
        .filter((s) => Boolean(s.id) || s.section_type === activeType)
        .map((s) => ({ ...s, section_type: activeType }));
      return kept.length > 0 ? kept : [makeStarterSection(activeType)];
    });
  };

  const handleAddSection = (secType = null) => {
    const targetType = secType || (formCreative && !formNonCreative ? "Creative" : "Non-Creative");
    setFormSections((prev) => [
      ...prev,
      { id: null, section_name: "", section_type: targetType, marks_per_q: targetType === "Creative" ? 10 : 1, total_q: targetType === "Creative" ? 1 : 0, negative_marks_per_q: 0 },
    ]);
  };

  const handleRemoveSection = (idx) => {
    if (formSections.length <= 1) return;
    setFormSections((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSectionChange = (idx, field, value) => {
    setFormSections((prev) =>
      prev.map((sec, i) => (i === idx ? { ...sec, [field]: value } : sec))
    );
  };

  // Drag and Drop & Reorder Handlers for Test Sections
  const [draggedSectionIndex, setDraggedSectionIndex] = useState(null);
  const [dragOverSectionIndex, setDragOverSectionIndex] = useState(null);

  const handleSectionDragStart = (e, index) => {
    setDraggedSectionIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", index.toString());
  };

  const handleSectionDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverSectionIndex !== index) {
      setDragOverSectionIndex(index);
    }
  };

  const handleSectionDragLeave = (e, index) => {
    if (dragOverSectionIndex === index) {
      setDragOverSectionIndex(null);
    }
  };

  const handleSectionDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedSectionIndex === null || draggedSectionIndex === targetIndex) {
      setDraggedSectionIndex(null);
      setDragOverSectionIndex(null);
      return;
    }

    setFormSections((prev) => {
      const updated = [...prev];
      const [draggedItem] = updated.splice(draggedSectionIndex, 1);
      updated.splice(targetIndex, 0, draggedItem);
      return updated;
    });

    setDraggedSectionIndex(null);
    setDragOverSectionIndex(null);
  };

  const handleSectionDragEnd = () => {
    setDraggedSectionIndex(null);
    setDragOverSectionIndex(null);
  };

  const handleMoveSectionUp = (index) => {
    if (index <= 0) return;
    setFormSections((prev) => {
      const updated = [...prev];
      const temp = updated[index - 1];
      updated[index - 1] = updated[index];
      updated[index] = temp;
      return updated;
    });
  };

  const handleMoveSectionDown = (index) => {
    if (index >= formSections.length - 1) return;
    setFormSections((prev) => {
      const updated = [...prev];
      const temp = updated[index + 1];
      updated[index + 1] = updated[index];
      updated[index] = temp;
      return updated;
    });
  };

  // React-Select Options for Course in Modal
  const courseSelectOptions = useMemo(() => {
    return (options.courses || []).map((c) => ({
      value: c.id,
      label: c.name,
    }));
  }, [options.courses]);

  const selectedCourseOption = useMemo(() => {
    return (
      courseSelectOptions.find((opt) => String(opt.value) === String(formCourseId)) ||
      courseSelectOptions[0] ||
      null
    );
  }, [courseSelectOptions, formCourseId]);

  const facultySelectOptions = useMemo(() => {
    return (options.faculties || []).map((f) => ({
      value: String(f.id),
      name: f.name,
      label: f.designation ? `${f.name} — ${f.designation}` : f.name,
    }));
  }, [options.faculties]);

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
          faculties: Array.isArray(res.data.faculties) ? res.data.faculties : [],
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
  const archiveCount = Number(
    stats.archived ?? stats.hidden ?? tests.filter((t) => t.status === "Archived").length
  );
  const coursesCount = useMemo(() => {
    if (stats.coursesCount) return stats.coursesCount;
    const set = new Set(tests.map((t) => t.course_id || t.course_name));
    return set.size;
  }, [stats.coursesCount, tests]);

  // Filtered & Sorted list
  const filteredTests = useMemo(() => {
    return tests
      .filter((item) => {
        // Status filter
        if (statusFilter === "Published" && item.status !== "Published") return false;
        if (statusFilter === "Draft" && item.status !== "Draft") return false;
        if (statusFilter === "Archived" && item.status !== "Archived") return false;

        // Course filter
        if (courseFilter !== "all") {
          const matchCourseId = String(item.course_id) === String(courseFilter);
          const matchCourseName = item.course_name === courseFilter;
          if (!matchCourseId && !matchCourseName) return false;
        }

        // Test Type filter (0: Non-Creative, 1: Creative, 2: Creative, Non-Creative)
        if (testTypeFilter !== "all") {
          const itemType = Number(item.test_type);
          const filterNum = Number(testTypeFilter);
          if (filterNum === 2 && itemType !== 2) return false;
          if (filterNum === 1 && itemType !== 1 && itemType !== 2) return false;
          if (filterNum === 0 && itemType !== 0 && itemType !== 2) return false;
        }

        // Price status filter
        if (priceFilter !== "all") {
          const isItemPaid = Number(item.is_paid) === 1 || Number(item.price || 0) > 0;
          if (priceFilter === "paid" && !isItemPaid) return false;
          if (priceFilter === "free" && isItemPaid) return false;
        }

        // Question Bank verification filter
        if (verificationFilter !== "all") {
          const vStatus = item.verification_status || (item.is_verified ? "Validated" : "Not Validated");
          if (verificationFilter !== vStatus) return false;
        }

        // Debounced search
        if (debouncedSearch.trim() !== "") {
          const q = debouncedSearch.toLowerCase().trim();
          const matchTitle = (item.test_name || item.title || "").toLowerCase().includes(q);
          const matchCourse = (item.course_name || "").toLowerCase().includes(q);
          const matchFaculty = (item.creative_faculty_name || "").toLowerCase().includes(q);
          const matchId = String(item.id).includes(q);
          if (!matchTitle && !matchCourse && !matchFaculty && !matchId) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "id-desc") return b.id - a.id;
        if (sortBy === "title-asc") return (a.test_name || a.title || "").localeCompare(b.test_name || b.title || "");
        if (sortBy === "marks-desc") return (b.total_marks || 0) - (a.total_marks || 0);
        return 0;
      });
  }, [tests, statusFilter, courseFilter, testTypeFilter, priceFilter, verificationFilter, debouncedSearch, sortBy]);

  // Paginated records
  const totalPages = Math.ceil(filteredTests.length / pageSize) || 1;
  const paginatedTests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTests.slice(start, start + pageSize);
  }, [filteredTests, currentPage, pageSize]);

  // Reset to page 1 on filter/search change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, courseFilter, testTypeFilter, priceFilter, verificationFilter, sortBy]);

  const handleResetFilters = async () => {
    setSearch("");
    setStatusFilter("all");
    setCourseFilter("all");
    setTestTypeFilter("all");
    setPriceFilter("all");
    setVerificationFilter("all");
    setSortBy("id-desc");
    setSelectedIds([]);
    setCurrentPage(1);
    await fetchTests(true);
  };

  // Card filter click handlers
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setCourseFilter("all");
      setTestTypeFilter("all");
      setSearch("");
    } else if (filterType === "Published") {
      setStatusFilter((prev) => (prev === "Published" ? "all" : "Published"));
    } else if (filterType === "Draft") {
      setStatusFilter((prev) => (prev === "Draft" ? "all" : "Draft"));
    } else if (filterType === "Archived") {
      setStatusFilter((prev) => (prev === "Archived" ? "all" : "Archived"));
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

  // Archive / Restore Single Test Paper
  const handleToggleArchive = async (item) => {
    const isArchived = item.status === "Archived";
    const nextStatus = isArchived ? "Published" : "Archived";
    const actionLabel = isArchived ? "Restore / Publish" : "Archive";
    const confirmed = await showConfirm(
      `Are you sure you want to ${actionLabel.toLowerCase()} test "${item.title || item.test_name}"?`,
      {
        title: `${actionLabel} Test Paper`,
        confirmButtonText: `Yes, ${actionLabel}`,
      }
    );
    if (!confirmed) return;

    try {
      const res = await lmsAPI.toggleTestPaperStatus(item.id, nextStatus);
      if (res.data?.success) {
        showSuccess(
          `Test "${item.title || item.test_name}" ${isArchived ? "restored to Published" : "moved to Archive"}.`
        );
        await fetchTests();
      }
    } catch (err) {
      console.error("Archive test error:", err);
      showError("Failed to update test paper archive status");
    }
  };

  // Delete Single Test Paper (Safe Hide -> Archive Tests)
  const handleDeleteSingle = async (item) => {
    const confirmed = await showConfirm(
      `Hide test "${item.title}"? You can restore or permanently delete it later from Archive Tests.`,
      {
        title: "Hide Test Paper",
        confirmButtonText: "Yes, Hide Test",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteTestPaper(item.id);
      showSuccess(`Moved "${item.title}" to Archive Tests`);
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
      await fetchTests();
    } catch (err) {
      console.error("Delete test error:", err);
      showError("Failed to hide test paper record");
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

  // Bulk Hide
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Hide ${selectedIds.length} selected test paper(s)? They will be moved to Archive Tests.`,
      {
        title: "Hide Selected Tests",
        confirmButtonText: "Yes, Hide All",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.batchTestPaperActions("delete", selectedIds);
      showSuccess(`Moved ${selectedIds.length} test paper(s) to Archive Tests`);
      setSelectedIds([]);
      await fetchTests();
    } catch (err) {
      console.error("Bulk delete error:", err);
      showError("Failed to hide selected tests");
    }
  };

  const populateFormFromTest = (item) => {
    if (!item) return;
    const today = new Date().toISOString().slice(0, 10);
    setFormCourseId(item.course_id || "");
    setFormCourseName(item.course_name || "");
    const rawType = Number(item.test_type);
    const hasBoth = rawType === 2;
    const hasCreative = rawType === 1 || hasBoth;
    const hasNonCreative = rawType === 0 || hasBoth || !hasCreative;
    setFormNonCreative(hasNonCreative);
    setFormCreative(hasCreative);
    setFormCreativeFacultyId(hasCreative && item.creative_faculty_id ? String(item.creative_faculty_id) : "");
    setFormCreativeFacultyName(hasCreative ? (item.creative_faculty_name || "") : "");
    setFormTestName(`${item.test_name || item.title || "Test"} (Copy)`);
    const defaultSecType = hasCreative && !hasNonCreative ? "Creative" : "Non-Creative";
    const loadedSections =
      Array.isArray(item.sections) && item.sections.length > 0
        ? item.sections.map((s) => ({
          id: null,
          source_section_id: s.id || null,
          section_name: s.section_name || "",
          section_type: s.section_type || defaultSecType,
          marks_per_q: Number(s.marks_per_q) || 1,
          total_q: Number(s.total_q) || 0,
          negative_marks_per_q: Number(s.negative_marks_per_q) || 0,
        }))
        : [makeStarterSection(defaultSecType)];
    setFormSections(loadedSections);
    setFormStartDate(today);
    if (item.start_date && item.end_date) {
      const s = new Date(item.start_date);
      const e = new Date(item.end_date);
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
    setFormStartTime(item.start_time || "");
    setFormEndTime(item.end_time || "");
    setFormDuration(item.duration_minutes !== undefined ? item.duration_minutes : 15);
    setFormForceTime(item.force_time || "");
    setFormAllowReattempt(Boolean(Number(item.allow_reattempt)));
    setFormIsPaid(Boolean(Number(item.is_paid)) || Number(item.price || 0) > 0);
    setFormPrice(item.price !== undefined && item.price !== null ? formatTestPrice(item.price) : "0");
    setFormInstructions(item.instructions || item.description || "");
    setFormStatus(item.status || "Published");
  };

  const handleCopyTestSelect = (testId) => {
    setSelectedCopyTestId(testId);
    if (!testId) return;
    const found = tests.find((t) => String(t.id) === String(testId));
    if (found) populateFormFromTest(found);
  };

  const handleQuickCopyTest = (item) => {
    setShowEditModal(false);
    setEditingItem(null);
    setCreateMode("copy");
    setSelectedCopyTestId(item.id);
    populateFormFromTest(item);
    setShowCreateModal(true);
  };

  // Open Create Modal
  const openCreateModal = (mode = "single") => {
    const resolvedMode = typeof mode === "string" ? mode : "single";
    setShowEditModal(false);
    setEditingItem(null);
    setCreateMode(resolvedMode);
    setSelectedCopyTestId("");
    if (resolvedMode === "copy" && tests.length > 0) {
      handleCopyTestSelect(tests[0].id);
      setShowCreateModal(true);
      return;
    }
    const firstCourse = options.courses?.[0];
    setFormCourseId(firstCourse?.id || "");
    setFormCourseName(firstCourse?.name || "");
    setFormNonCreative(false);
    setFormCreative(false);
    setFormCreativeFacultyId("");
    setFormCreativeFacultyName("");
    setFormTestName("");
    setFormSections([]);
    setFormStartDate(new Date().toISOString().slice(0, 10));
    setFormEndDate("");
    setFormStartTime("");
    setFormEndTime("");
    setFormDuration(15);
    setFormForceTime("");
    setFormAllowReattempt(false);
    setFormIsPaid(false);
    setFormPrice("0");
    setFormInstructions("");
    setFormStatus("Published");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setEditingItem(item);
    setFormCourseId(item.course_id || "");
    setFormCourseName(item.course_name || "");
    const rawType = Number(item.test_type);
    const hasBoth = rawType === 2;
    const hasCreative = rawType === 1 || hasBoth;
    const hasNonCreative = rawType === 0 || hasBoth || (!hasCreative);
    setFormNonCreative(hasNonCreative);
    setFormCreative(hasCreative);
    setFormCreativeFacultyId(hasCreative && item.creative_faculty_id ? String(item.creative_faculty_id) : "");
    setFormCreativeFacultyName(hasCreative ? (item.creative_faculty_name || "") : "");
    setFormTestName(item.test_name || item.title || "");
    const defaultSecType = hasCreative && !hasNonCreative ? "Creative" : "Non-Creative";
    const loadedSections =
      Array.isArray(item.sections) && item.sections.length > 0
        ? item.sections.map((s) => ({
          id: s.id || null,
          section_name: s.section_name || "",
          section_type: s.section_type || defaultSecType,
          marks_per_q: Number(s.marks_per_q) || 1,
          total_q: Number(s.total_q) || 0,
          negative_marks_per_q: Number(s.negative_marks_per_q) || 0,
        }))
        : [makeStarterSection(defaultSecType)];
    setFormSections(loadedSections);
    setFormStartDate(
      item.start_date || (item.created_at ? item.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10))
    );
    setFormEndDate(item.end_date || "");
    setFormStartTime(item.start_time || "");
    setFormEndTime(item.end_time || "");
    setFormDuration(item.duration_minutes !== undefined ? item.duration_minutes : 15);
    setFormForceTime(item.force_time || "");
    setFormAllowReattempt(Boolean(Number(item.allow_reattempt)));
    setFormIsPaid(Boolean(Number(item.is_paid)) || Number(item.price || 0) > 0);
    setFormPrice(item.price !== undefined && item.price !== null ? formatTestPrice(item.price) : "0");
    setFormInstructions(item.instructions || item.description || "");
    setFormStatus(item.status || "Published");
    setShowEditModal(true);
  };

  // Handle Create Submit
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formTestName.trim()) {
      showToast("error", "Test Name is required");
      return;
    }
    if (!formCourseId) {
      showToast("error", "Course selection is required");
      return;
    }
    if (!formNonCreative && !formCreative) {
      showToast("error", "Please select at least one Test Type (Non-Creative or Creative)");
      return;
    }
    if (formCreative && !formCreativeFacultyName.trim()) {
      showToast("error", "Please select a Faculty to evaluate this Creative test");
      return;
    }
    if (formSections.length === 0) {
      showToast("error", "Please add at least one section");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        course_id: Number(formCourseId),
        course_name: formCourseName,
        test_type: resolvedFormTestType,
        test_types: [
          ...(formCreative ? ["Creative"] : []),
          ...(formNonCreative ? ["Non-Creative"] : []),
        ],
        creative_faculty_id: formCreative ? (formCreativeFacultyId || null) : null,
        creative_faculty_name: formCreative ? (formCreativeFacultyName.trim() || null) : null,
        test_name: formTestName.trim(),
        sections: formSections,
        start_date: formStartDate,
        end_date: formEndDate,
        start_time: formStartTime,
        end_time: formEndTime,
        duration_minutes: Number(formDuration) || 15,
        total_marks: calcTotalMarks,
        total_questions: calcTotalQ,
        force_time: formForceTime,
        allow_reattempt: formAllowReattempt ? 1 : 0,
        is_paid: formIsPaid || Number(formPrice || 0) > 0 ? 1 : 0,
        price: Math.max(0, Number(formPrice) || 0),
        source_test_id: createMode === "copy" && selectedCopyTestId ? Number(selectedCopyTestId) : null,
        instructions: formInstructions.trim() || null,
        status: formStatus,
      };

      const res = await lmsAPI.createTestPaper(payload);
      if (res.data?.success) {
        setShowCreateModal(false);
        showSuccess(
          res.data?.message ||
          `Test "${formTestName.trim()}" ${createMode === "copy" ? "copied" : "created"} successfully!`
        );
        await fetchTests();
      } else {
        showToast("error", res.data?.message || "Failed to create test");
      }
    } catch (err) {
      console.error("Create test error:", err);
      showToast("error", err.response?.data?.message || "Error creating test");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Submit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formTestName.trim()) {
      showToast("error", "Test Name is required");
      return;
    }
    if (!formNonCreative && !formCreative) {
      showToast("error", "Please select at least one Test Type (Non-Creative or Creative)");
      return;
    }
    if (formCreative && !formCreativeFacultyName.trim()) {
      showToast("error", "Please select a Faculty to evaluate this Creative test");
      return;
    }
    if (formSections.length === 0) {
      showToast("error", "Please add at least one section");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        course_id: Number(formCourseId) || editingItem.course_id,
        course_name: formCourseName || editingItem.course_name,
        test_type: resolvedFormTestType,
        test_types: [
          ...(formCreative ? ["Creative"] : []),
          ...(formNonCreative ? ["Non-Creative"] : []),
        ],
        creative_faculty_id: formCreative ? (formCreativeFacultyId || null) : null,
        creative_faculty_name: formCreative ? (formCreativeFacultyName.trim() || null) : null,
        test_name: formTestName.trim(),
        sections: formSections,
        start_date: formStartDate,
        end_date: formEndDate,
        start_time: formStartTime,
        end_time: formEndTime,
        duration_minutes: Number(formDuration) || 15,
        total_marks: calcTotalMarks,
        total_questions: calcTotalQ,
        force_time: formForceTime,
        allow_reattempt: formAllowReattempt ? 1 : 0,
        is_paid: formIsPaid || Number(formPrice || 0) > 0 ? 1 : 0,
        price: Math.max(0, Number(formPrice) || 0),
        instructions: formInstructions.trim(),
        status: formStatus,
      };

      const res = await lmsAPI.updateTestPaper(editingItem.id, payload);
      if (res.data?.success) {
        showSuccess(`Test "${formTestName.trim()}" updated successfully!`);
        setShowEditModal(false);
        await fetchTests();
      } else {
        showToast("error", res.data?.message || "Failed to update test");
      }
    } catch (err) {
      console.error("Edit test error:", err);
      showToast("error", err.response?.data?.message || "Error updating test");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Manual Test Series Verification
  const handleManualVerifyTest = async (testItem, shouldVerify = true) => {
    if (!testItem?.id) return;
    setVerifyingTest(true);
    try {
      const res = await lmsAPI.verifyTestPaper(testItem.id, shouldVerify);
      if (res.data?.success) {
        const updatedV = res.data?.verification || {};
        setTests((prev) =>
          prev.map((t) =>
            t.id === testItem.id
              ? {
                  ...t,
                  ...updatedV,
                  is_verified: Boolean(updatedV.is_verified ?? shouldVerify),
                  is_manually_verified: Boolean(updatedV.is_manually_verified ?? shouldVerify),
                  verification_status:
                    updatedV.verification_status || (shouldVerify ? "Validated" : "Pending Validation"),
                }
              : t
          )
        );
        setVerifyModalTest(null);
        showSuccess(
          shouldVerify
            ? `Test "${testItem.test_name || testItem.title}" validated successfully!`
            : `Validation revoked for "${testItem.test_name || testItem.title}".`
        );
        await fetchTests();
      } else {
        showError(res.data?.message || "Verification update failed");
      }
    } catch (err) {
      console.error("Manual verify test error:", err);
      showError(err.response?.data?.message || "Error updating verification status");
    } finally {
      setVerifyingTest(false);
    }
  };

  // Quick toggle Re-attempt flag directly from table
  const handleToggleReattempt = async (item) => {
    const nextVal = Number(item.allow_reattempt) === 1 ? 0 : 1;
    try {
      const res = await lmsAPI.updateTestPaper(item.id, { allow_reattempt: nextVal });
      if (res.data?.success) {
        setTests((prev) =>
          prev.map((t) => (t.id === item.id ? { ...t, allow_reattempt: nextVal } : t))
        );
        showToast(
          "success",
          `Re-attempt ${nextVal === 1 ? "enabled" : "disabled"} for "${item.test_name || item.title}"`
        );
      } else {
        showToast("error", res.data?.message || "Failed to update re-attempt setting");
      }
    } catch (err) {
      console.error("Toggle re-attempt error:", err);
      showToast("error", "Failed to update re-attempt setting");
    }
  };

  // Header Actions - Structured two-sided layout: View Switcher (Left) & Action Buttons (Right)
  const headerActions = (
    <div className="ts-header-action-bar">


      {/* Right: Quick Action Buttons */}
      <div className="ts-header-right-btns">
        <button
          type="button"
          className="cv-btn-secondary"
          onClick={() => navigate("/test-series/questions?import=1")}
          title="Import questions (MCQ, MSQ, Integer, One Word) from Excel/CSV"
        >
          <Plus size={15} strokeWidth={2.5} />
          <span>Import Questions</span>
        </button>

        <button
          type="button"
          className="cv-btn-primary"
          onClick={() => openCreateModal("single")}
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
      <div className="cv-modern-container ts-page-container">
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

              {/* Card 3: ARCHIVE TESTS (Filter Archived) */}
              <div
                className={`cv-kpi-card cv-card-red ${statusFilter === "Archived" ? "cv-card-selected-red" : ""}`}
                onClick={() => handleCardFilterClick("Archived")}
                role="button"
                tabIndex={0}
                title="Click to filter archived tests"
              >
                <div className="cv-kpi-title-row">
                  <span className="cv-kpi-label">ARCHIVE TESTS</span>
                  <span className="cv-kpi-chip cv-chip-red">
                    <Archive size={11} /> {archiveCount} Archived
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-red">{archiveCount}</div>
                  <div className="cv-kpi-icon-box cv-box-red">
                    <Archive size={20} />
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
                  <span className="cv-kpi-label">COURSES COVERED</span>
                  <span className="cv-kpi-chip cv-chip-purple">
                    <BookOpen size={11} /> Active
                  </span>
                </div>
                <div className="cv-kpi-bottom-row">
                  <div className="cv-kpi-value cv-val-purple">
                    {coursesCount} <span style={{ fontSize: "14px", fontWeight: 500, color: "#64748b" }}>Courses</span>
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
                      { value: "Archived", label: "Archived" },
                    ]}
                    value={{
                      value: statusFilter,
                      label:
                        statusFilter === "Published"
                          ? "Published (Live on Web)"
                          : statusFilter === "Draft"
                            ? "Draft"
                            : statusFilter === "Archived"
                              ? "Archived"
                              : "All Status",
                    }}
                    onChange={(opt) => setStatusFilter(opt ? opt.value : "all")}
                  />
                </div>

                {/* Course Dropdown */}
                <div className="cv-select-wrap">
                  <BookOpen size={13} className="cv-select-lead-icon cv-lead-blue" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={true}
                    options={[
                      { value: "all", label: "All Courses" },
                      ...(options.courses || []).map((c) => ({
                        value: c.id,
                        label: c.name,
                      })),
                    ]}
                    value={{
                      value: courseFilter,
                      label:
                        courseFilter === "all"
                          ? "All Courses"
                          : (options.courses || []).find((c) => String(c.id) === String(courseFilter))?.name || courseFilter,
                    }}
                    onChange={(opt) => setCourseFilter(opt ? opt.value : "all")}
                  />
                </div>

                {/* Test Type Dropdown (Non-Creative, Creative & Both) */}
                <div className="cv-select-wrap">
                  <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={false}
                    options={[
                      { value: "all", label: "All Test Types" },
                      { value: "0", label: "Non-Creative" },
                      { value: "1", label: "Creative" },
                      { value: "2", label: "Creative, Non-Creative" },
                    ]}
                    value={{
                      value: testTypeFilter,
                      label:
                        testTypeFilter === "2" || testTypeFilter === 2
                          ? "Creative, Non-Creative"
                          : testTypeFilter === "1" || testTypeFilter === 1
                            ? "Creative"
                            : testTypeFilter === "0" || testTypeFilter === 0
                              ? "Non-Creative"
                              : "All Test Types",
                    }}
                    onChange={(opt) => setTestTypeFilter(opt ? opt.value : "all")}
                  />
                </div>


                {/* Pricing Filter Dropdown (All Pricing, Free, Paid) */}
                <div className="cv-select-wrap">
                  <Tag size={13} className="cv-select-lead-icon cv-lead-orange" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={false}
                    options={[
                      { value: "all", label: "All Pricing" },
                      { value: "free", label: "Free" },
                      { value: "paid", label: "Paid" },
                    ]}
                    value={{
                      value: priceFilter,
                      label:
                        priceFilter === "free"
                          ? "Free"
                          : priceFilter === "paid"
                            ? "Paid"
                            : "All Pricing",
                    }}
                    onChange={(opt) => setPriceFilter(opt ? opt.value : "all")}
                  />
                </div>

                {/* Verification Filter Dropdown (All, Verified, Incomplete, Unverified) */}
                <div className="cv-select-wrap">
                  <CheckCircle2 size={13} className="cv-select-lead-icon cv-lead-green" />
                  <Select
                    styles={toolbarFilterSelectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : undefined
                    }
                    isSearchable={false}
                    options={[
                      { value: "all", label: "All Validation" },
                      { value: "Validated", label: "Validated" },
                      { value: "Pending Validation", label: "Pending Validation" },
                      { value: "Incomplete", label: "Incomplete" },
                      { value: "Not Validated", label: "Not Validated" },
                    ]}
                    value={{
                      value: verificationFilter,
                      label:
                        verificationFilter === "all"
                          ? "All Validation"
                          : verificationFilter,
                    }}
                    onChange={(opt) => setVerificationFilter(opt ? opt.value : "all")}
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
                    style={{ background: "#fffbeb", color: "#d97706", borderColor: "#fde68a" }}
                    onClick={() => handleBulkStatus("Archived")}
                    title="Archive selected tests"
                  >
                    <Archive size={14} /> Archive
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-delete"
                    onClick={handleBulkDelete}
                    title="Hide selected tests (move to Archive Tests)"
                  >
                    <Trash2 size={14} /> Hide Selected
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
              <div className="student-table-topbar">
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ fontSize: "13.5px", fontWeight: 700, color: "#1e293b", marginLeft: "4px" }}>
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
                      <th className="cv-th-select">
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

                      {/* Test Series */}
                      <th className="cv-th-course-info">
                        <span className="cv-th-content">
                          TEST SERIES
                        </span>
                      </th>

                      {/* Course Name */}
                      <th className="cv-th-package">
                        <span className="cv-th-content">
                          COURSE NAME
                        </span>
                      </th>

                      {/* TQ (Total Questions) */}
                      <th className="ts-col-tq">
                        <span className="cv-th-content">
                          TQ
                        </span>
                      </th>

                      {/* Type */}
                      <th className="ts-col-type" style={{ textAlign: "center" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center", textAlign: "center" }}>
                          TYPE
                        </span>
                      </th>

                      {/* Re-attempt */}
                      <th className="ts-col-reattempt" style={{ textAlign: "center", width: "110px" }}>
                        <span className="cv-th-content">
                          RE-ATTEMPT
                        </span>
                      </th>

                      {/* Price & Status */}
                      <th className="ts-col-price" style={{ textAlign: "center", width: "120px" }}>
                        <span className="cv-th-content" style={{ justifyContent: "center" }}>
                          PRICE
                        </span>
                      </th>

                      {/* QBank */}
                      <th className="ts-col-qbank">
                        <span className="cv-th-content">
                          QBANK
                        </span>
                      </th>

                      {/* Test Results */}
                      <th className="ts-col-results">
                        <span className="cv-th-content">
                          RESULTS
                        </span>
                      </th>

                      {/* Actions */}
                      <th className="cv-th-actions">
                        <span className="cv-th-content">
                          ACTIONS
                        </span>
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={10} className="cv-loading-cell">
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
                        <td colSpan={10} className="cv-empty-cell">
                          <div className="cv-empty-state">
                            <div className="cv-empty-icon-wrapper">
                              <Award size={36} className="cv-empty-icon" />
                            </div>
                            <h4>No Test Series Found</h4>
                            <p>
                              Try adjusting your course or test type filters, or upload a new test.
                            </p>
                            {(search ||
                              statusFilter !== "all" ||
                              courseFilter !== "all" ||
                              testTypeFilter !== "all" ||
                              priceFilter !== "all" ||
                              verificationFilter !== "all") && (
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
                        const testTypeCode = Number(item.test_type);
                        const isCreative = testTypeCode === 1;
                        const isBothTypes = testTypeCode === 2;
                        const typeDisplayLabel = item.test_type_label || (isBothTypes ? "Creative, Non-Creative" : isCreative ? "Creative" : "Non-Creative");
                        const avatarStyle = getAvatarStyle(item.test_name || item.title, item.id);

                        return (
                          <tr
                            key={item.id}
                            className={`cv-table-row compact-ts-row ${isSelected ? "cv-row-selected" : ""}`}
                          >
                            {/* Checkbox with Status Strip */}
                            <td className="cv-td-select" style={{ position: "relative" }}>
                              <span
                                className="cv-row-status-strip"
                                style={{
                                  backgroundColor: isPublished ? "#10b981" : item.status === "Archived" ? "#f59e0b" : "#ef4444",
                                }}
                                title={`Status: ${item.status || "Draft"}`}
                              />
                              <input
                                type="checkbox"
                                className="cv-checkbox"
                                checked={isSelected}
                                onChange={() => handleSelectOne(item.id)}
                                aria-label={`Select ${item.test_name || item.title}`}
                              />
                            </td>

                            {/* 1. Test Series */}
                            <td className="cv-td-course-info">
                              <div className="ts-course-details-compact">
                                <span className="ts-test-title">
                                  {item.test_name || item.title}
                                  <sup
                                    className={`cv-status-sup ${isPublished ? "cv-sup-active" : "cv-sup-inactive"}`}
                                  >
                                    {item.status || "Draft"}
                                  </sup>
                                </span>
                                {/* <div className="ts-meta-row-compact">
                                  {item.start_date && (
                                    <span style={{ fontSize: "12.5px", color: "#64748b" }}>
                                      {item.start_date}{item.end_date ? ` ~ ${item.end_date}` : ""}
                                    </span>
                                  )}
                                  <span className="cv-meta-separator">•</span>
                                  <span style={{ fontSize: "12.5px", color: "#64748b" }}>
                                    {item.time_min || item.duration_minutes || 0}m • Total: {item.total_marks || 0} Marks
                                  </span>
                                  {Array.isArray(item.sections) && item.sections.length > 0 && (
                                    <>
                                      <span className="cv-meta-separator">•</span>
                                      <span style={{ fontSize: "12.5px", color: "#2563eb", fontWeight: "500" }}>
                                        {item.sections.length} Section{item.sections.length > 1 ? "s" : ""}
                                        <span style={{ color: "#64748b", marginLeft: "4px" }}>
                                          ({item.sections.map((s) => s.section_name).filter(Boolean).join(", ")})
                                        </span>
                                      </span>
                                    </>
                                  )}
                                </div> */}
                              </div>
                            </td>

                            {/* 2. Course Name */}
                            <td className="cv-td-package">
                              <span
                                style={{
                                  fontWeight: "600",
                                  fontSize: "15px",
                                  color: "#0369a1",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {item.course_name || "General Course"}
                              </span>
                            </td>

                            {/* 3. TQ (Total Questions & Section Verification Status) */}
                            <td className="ts-col-tq">
                              {(() => {
                                const actualQ = Number(
                                  item.actual_question_count !== undefined
                                    ? item.actual_question_count
                                    : item.total_q || item.total_questions || 0
                                );
                                const expectedQ =
                                  item.expected_questions !== undefined
                                    ? Number(item.expected_questions || 0)
                                    : Array.isArray(item.sections)
                                      ? item.sections.reduce((acc, s) => acc + (Number(s.total_q) || 0), 0)
                                      : 0;
                                const vStatus =
                                  item.verification_status ||
                                  (item.is_verified ? "Validated" : actualQ === 0 ? "Not Validated" : "Incomplete");
                                const isVerified = vStatus === "Validated";
                                const isPendingVerify = vStatus === "Pending Validation";
                                const isIncomplete = vStatus === "Incomplete";

                                const sectionTooltipLines = Array.isArray(item.section_details) && item.section_details.length > 0
                                  ? item.section_details.map(
                                    (s) =>
                                      `${s.section_name}: ${s.actual_q}/${s.expected_q}${s.is_matched ? " (OK)" : s.actual_q < s.expected_q ? ` (Missing ${s.expected_q - s.actual_q})` : ` (Extra ${s.actual_q - s.expected_q})`
                                      }`
                                  )
                                  : Array.isArray(item.sections) && item.sections.length > 0
                                    ? item.sections.map((s) => `${s.section_name}: ${s.actual_q ?? 0}/${s.total_q ?? 0}`)
                                    : ["No sections configured"];

                                const mismatchNote =
                                  Array.isArray(item.section_mismatches) && item.section_mismatches.length > 0
                                    ? `\nMismatches: ${item.section_mismatches.map((m) => `${m.section_name} (${m.reason})`).join(", ")}`
                                    : "";

                                const tooltipText = `Question Bank: ${actualQ}/${expectedQ} (${vStatus})\n${sectionTooltipLines.join("\n")}${mismatchNote}\nClick to view validation checklist`;

                                return (
                                  <div
                                    title={tooltipText}
                                    onClick={() => setVerifyModalTest(item)}
                                    style={{
                                      display: "inline-flex",
                                      flexDirection: "column",
                                      alignItems: "center",
                                      gap: "4px",
                                      cursor: "pointer",
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontWeight: "700",
                                        fontSize: "13.5px",
                                        color: "#1e293b",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {actualQ}/{expectedQ}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setVerifyModalTest(item);
                                      }}
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        padding: "2px 8px",
                                        borderRadius: "999px",
                                        fontSize: "10.5px",
                                        fontWeight: 700,
                                        whiteSpace: "nowrap",
                                        cursor: "pointer",
                                        background: isVerified
                                          ? "#ecfdf5"
                                          : isPendingVerify
                                            ? "#eff6ff"
                                            : isIncomplete
                                              ? "#fffbeb"
                                              : "#fef2f2",
                                        color: isVerified
                                          ? "#047857"
                                          : isPendingVerify
                                            ? "#1d4ed8"
                                            : isIncomplete
                                              ? "#b45309"
                                              : "#b91c1c",
                                        border: `1px solid ${
                                          isVerified
                                            ? "#a7f3d0"
                                            : isPendingVerify
                                              ? "#93c5fd"
                                              : isIncomplete
                                                ? "#fde68a"
                                                : "#fecaca"
                                        }`,
                                      }}
                                    >
                                      {isVerified ? (
                                        <CheckCircle2 size={11} />
                                      ) : isPendingVerify ? (
                                        <Check size={11} />
                                      ) : (
                                        <XCircle size={11} />
                                      )}
                                      <span>{isPendingVerify ? "Validate" : vStatus}</span>
                                    </button>
                                  </div>
                                );
                              })()}
                            </td>

                            {/* 4. Type */}
                            <td className="ts-col-type">
                              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                                <span
                                  style={{
                                    fontSize: "15px",
                                    fontWeight: "500",
                                    color: isBothTypes ? "#0f766e" : isCreative ? "#7e22ce" : "#475569",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {typeDisplayLabel}
                                </span>
                                {(isCreative || isBothTypes) && item.creative_faculty_name && (
                                  <span
                                    title={`Creative Test Evaluator: ${item.creative_faculty_name}`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      fontSize: "11.5px",
                                      fontWeight: "600",
                                      color: "#6b21a8",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <UserCheck size={11} />
                                    <span>{item.creative_faculty_name}</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* 4.5. Re-attempt Toggle */}
                            <td className="ts-col-reattempt" style={{ textAlign: "center" }}>
                              <button
                                type="button"
                                onClick={() => handleToggleReattempt(item)}
                                title={
                                  Number(item.allow_reattempt) === 1
                                    ? "Re-attempt is enabled (Click to disable)"
                                    : "Re-attempt is disabled (Click to enable)"
                                }
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "4px 10px",
                                  borderRadius: "999px",
                                  fontSize: "11.5px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  border: `1px solid ${Number(item.allow_reattempt) === 1 ? "#86efac" : "#cbd5e1"}`,
                                  background: Number(item.allow_reattempt) === 1 ? "#dcfce7" : "#f8fafc",
                                  color: Number(item.allow_reattempt) === 1 ? "#15803d" : "#64748b",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                <RotateCw size={11} />
                                <span>{Number(item.allow_reattempt) === 1 ? "Allowed" : "No"}</span>
                              </button>
                            </td>

                            {/* 4.6. Price & Price Status */}
                            <td className="ts-col-price" style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                              {Number(item.price || 0) > 0 ? (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    padding: "3px 9px",
                                    borderRadius: "999px",
                                    fontSize: "11.5px",
                                    fontWeight: 700,
                                    background: "#fff7ed",
                                    color: "#c2410c",
                                    border: "1px solid #fed7aa",
                                  }}
                                  title={`Paid Test Series (₹${formatTestPrice(item.price)})`}
                                >
                                  Paid · ₹{formatTestPrice(item.price)}
                                </span>
                              ) : Number(item.is_paid) === 1 ? (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    padding: "3px 9px",
                                    borderRadius: "999px",
                                    fontSize: "11.5px",
                                    fontWeight: 700,
                                    background: "#fffbeb",
                                    color: "#b45309",
                                    border: "1px solid #fde68a",
                                  }}
                                  title="Paid Exam (Price not set)"
                                >
                                  Paid · Not Set
                                </span>
                              ) : (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    padding: "3px 9px",
                                    borderRadius: "999px",
                                    fontSize: "11.5px",
                                    fontWeight: 700,
                                    background: "#ecfdf5",
                                    color: "#047857",
                                    border: "1px solid #a7f3d0",
                                  }}
                                  title="Free Test Series"
                                >
                                  Free
                                </span>
                              )}
                            </td>

                            {/* 5. QBank Icon */}
                            <td className="ts-col-qbank">
                              <button
                                type="button"
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  padding: "2px 0",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                  textAlign: "center",
                                  transition: "transform 0.15s ease",
                                }}
                                title={`Open Question Bank for ${item.test_name}`}
                                onClick={() => navigate(`/test-series/questions/${item.id}`)}
                              >
                                <img
                                  src={tsQbankIcon}
                                  alt="QBank"
                                  style={{ height: "25px", width: "auto", objectFit: "contain", display: "block" }}
                                />
                              </button>
                            </td>

                            {/* Test Results */}
                            <td className="ts-col-results">
                              <button
                                type="button"
                                style={{
                                  padding: "2px 0",
                                  background: "transparent",
                                  border: "none",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "flex-start",
                                  transition: "transform 0.15s ease",
                                }}
                                title={`View test results & rankings for ${item.title}`}
                                onClick={() => handleOpenResults(item)}
                              >
                                <img
                                  src={tsResultsIcon}
                                  alt="Results"
                                  style={{ height: "24px", width: "auto", objectFit: "contain", display: "block" }}
                                />
                              </button>
                            </td>

                            {/* 7. Actions: Edit, Archive & Delete */}
                            <td className="cv-td-actions">
                              <div className="cv-actions-row">
                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-edit"
                                  onClick={() => openEditModal(item)}
                                  title="Edit test configuration"
                                >
                                  <Pencil size={15} />
                                </button>

                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-copy"
                                  onClick={() => handleQuickCopyTest(item)}
                                  title="Copy / Clone this test series immediately"
                                >
                                  <Copy size={14} />
                                </button>

                                <button
                                  type="button"
                                  className="cv-action-btn"
                                  style={{
                                    background: item.status === "Archived" ? "#f0fdf4" : "#fffbeb",
                                    color: item.status === "Archived" ? "#16a34a" : "#d97706",
                                    borderColor: item.status === "Archived" ? "#bbf7d0" : "#fde68a",
                                  }}
                                  onClick={() => handleToggleArchive(item)}
                                  title={item.status === "Archived" ? "Restore test from Archive" : "Archive test paper"}
                                >
                                  {item.status === "Archived" ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                                </button>

                                <button
                                  type="button"
                                  className="cv-action-btn cv-action-delete"
                                  onClick={() => handleDeleteSingle(item)}
                                  title="Hide test paper (move to Archive Tests)"
                                >
                                  <Trash2 size={14} />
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
                      <span style={{ whiteSpace: "nowrap" }}>Per page:</span>
                      <Select
                        styles={paginationSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        options={[
                          { value: 10, label: "10" },
                          { value: 15, label: "15" },
                          { value: 25, label: "25" },
                          { value: 50, label: "50" },
                        ]}
                        value={{ value: pageSize, label: String(pageSize) }}
                        onChange={(opt) => {
                          setPageSize(Number(opt?.value || 10));
                          setCurrentPage(1);
                        }}
                        isSearchable={false}
                        menuPlacement="top"
                      />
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
            ADD / EDIT TEST MODAL (Matching Course & Dynamic Sections Layout)
            ========================================================================= */}
        {(showCreateModal || (showEditModal && editingItem)) && (
          <div
            className="cv-modal-backdrop"
            onClick={() => {
              setShowCreateModal(false);
              setShowEditModal(false);
              setEditingItem(null);
            }}
          >
            <div
              className="cv-modal-dialog"
              style={{
                maxWidth: "760px",
                width: "95%",
                borderRadius: "12px",
                overflow: "hidden",
                border: "1px solid #cbd5e1",
                boxShadow: "0 20px 40px rgba(0, 0, 0, 0.2)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Blue Header Banner */}
              <div
                style={{
                  background: "#005b96",
                  color: "#ffffff",
                  padding: "16px 24px",
                  textAlign: "left",
                  position: "relative",
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: "18px",
                    fontWeight: "700",
                    letterSpacing: "0.5px",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  {showEditModal ? (
                    "EDIT TEST"
                  ) : createMode === "copy" ? (
                    <>
                      <Copy size={18} />
                      <span>COPY &amp; CREATE TEST SERIES</span>
                    </>
                  ) : (
                    "ADD/EDIT TEST"
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setShowEditModal(false);
                    setEditingItem(null);
                  }}
                  style={{
                    position: "absolute",
                    right: "16px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    color: "#ffffff",
                    cursor: "pointer",
                    padding: "4px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Mode Tabs for Create Modal (Single Test vs Copy Test) */}
              {!showEditModal && (
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    padding: "10px 28px 0 28px",
                    background: "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => openCreateModal("single")}
                    style={{
                      padding: "8px 14px",
                      fontSize: "13px",
                      fontWeight: 700,
                      border: "none",
                      borderBottom: createMode === "single" ? "2.5px solid #005b96" : "2.5px solid transparent",
                      background: "transparent",
                      color: createMode === "single" ? "#005b96" : "#64748b",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Plus size={14} />
                    <span>New Test</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateModal("copy")}
                    disabled={tests.length === 0}
                    style={{
                      padding: "8px 14px",
                      fontSize: "13px",
                      fontWeight: 700,
                      border: "none",
                      borderBottom: createMode === "copy" ? "2.5px solid #2563eb" : "2.5px solid transparent",
                      background: "transparent",
                      color: createMode === "copy" ? "#2563eb" : "#64748b",
                      cursor: tests.length === 0 ? "not-allowed" : "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Copy size={14} />
                    <span>Copy Existing Test</span>
                  </button>
                </div>
              )}

              <form
                onSubmit={showEditModal ? handleEditSubmit : handleCreateSubmit}
                style={{ background: "#ffffff" }}
              >
                <div
                  className="cv-modal-body-scroll"
                  style={{
                    padding: "24px 28px",
                    maxHeight: "75vh",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "18px",
                  }}
                >
                  {/* Copy Test Callout Selector */}
                  {!showEditModal && createMode === "copy" && (
                    <div className="ts-copy-callout">
                      <div className="ts-copy-callout-header">
                        <Copy size={12} /> Select Test Series to Copy <span style={{ color: "#ef4444" }}>*</span>
                      </div>
                      <Select
                        options={tests.map((t) => ({
                          value: t.id,
                          label: `${t.test_name || t.title} (${t.course_name || "General"} • ${t.test_type_label || "Non-Creative"} • ${t.total_questions || 0} Qs)`,
                        }))}
                        value={
                          selectedCopyTestId
                            ? tests
                              .filter((t) => String(t.id) === String(selectedCopyTestId))
                              .map((t) => ({
                                value: t.id,
                                label: `${t.test_name || t.title} (${t.course_name || "General"} • ${t.test_type_label || "Non-Creative"} • ${t.total_questions || 0} Qs)`,
                              }))[0] || null
                            : null
                        }
                        onChange={(opt) => handleCopyTestSelect(opt ? opt.value : "")}
                        isSearchable
                        placeholder="Search or choose test series to clone..."
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                      <div className="ts-copy-callout-hint">
                        All fields, sections, and question bank items are auto-populated from the chosen test. Just customize the Test Name!
                      </div>
                    </div>
                  )}
                  {/* Row 1: Course */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "130px 1fr",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <label style={{ fontWeight: "700", fontSize: "14px", color: "#1e293b" }}>
                      Course :
                    </label>
                    <Select
                      options={[
                        { value: "", label: "-- Select Course --" },
                        ...(options.courses || []).map((c) => ({
                          value: String(c.id),
                          label: c.name,
                        })),
                      ]}
                      value={
                        formCourseId
                          ? {
                            value: String(formCourseId),
                            label:
                              (options.courses || []).find((c) => String(c.id) === String(formCourseId))
                                ?.name || formCourseName || String(formCourseId),
                          }
                          : { value: "", label: "-- Select Course --" }
                      }
                      onChange={(opt) => {
                        const val = opt?.value || "";
                        setFormCourseId(val);
                        const c = (options.courses || []).find((x) => String(x.id) === String(val));
                        if (c) setFormCourseName(c.name);
                      }}
                      isSearchable
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>

                  {/* Row 2: Test Name */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "130px 1fr",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <label style={{ fontWeight: "700", fontSize: "14px", color: "#1e293b" }}>
                      Test Name :
                    </label>
                    <input
                      type="text"
                      className="cv-form-input"
                      style={{
                        borderRadius: "4px",
                        borderColor: "#94a3b8",
                        padding: "7px 12px",
                        fontSize: "14px",
                      }}
                      placeholder="e.g. Design Diagnostic Test"
                      value={formTestName}
                      onChange={(e) => setFormTestName(e.target.value)}
                      required
                    />
                  </div>

                  {/* Row 3: Test Type Checkboxes (Non-Creative & Creative — supports single or both) */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "130px 1fr",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <label style={{ fontWeight: "700", fontSize: "14px", color: "#1e293b" }}>
                      Test Type :
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "7px 14px",
                          borderRadius: "6px",
                          border: `1.5px solid ${formNonCreative ? "#2563eb" : "#cbd5e1"}`,
                          background: formNonCreative ? "#eff6ff" : "#ffffff",
                          color: formNonCreative ? "#1d4ed8" : "#475569",
                          fontSize: "13.5px",
                          fontWeight: 600,
                          cursor: "pointer",
                          userSelect: "none",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={formNonCreative}
                          onChange={() => handleToggleFormTestType("non-creative")}
                          style={{ width: "15px", height: "15px", accentColor: "#2563eb", cursor: "pointer" }}
                        />
                        <span>Non-Creative</span>
                      </label>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "7px 14px",
                          borderRadius: "6px",
                          border: `1.5px solid ${formCreative ? "#7e22ce" : "#cbd5e1"}`,
                          background: formCreative ? "#faf5ff" : "#ffffff",
                          color: formCreative ? "#7e22ce" : "#475569",
                          fontSize: "13.5px",
                          fontWeight: 600,
                          cursor: "pointer",
                          userSelect: "none",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={formCreative}
                          onChange={() => handleToggleFormTestType("creative")}
                          style={{ width: "15px", height: "15px", accentColor: "#7e22ce", cursor: "pointer" }}
                        />
                        <span>Creative</span>
                      </label>

                      {formCreative && formNonCreative && (
                        <span style={{ fontSize: "12px", fontWeight: 600, color: "#0f766e", background: "#f0fdfa", border: "1px solid #99f6e4", padding: "4px 10px", borderRadius: "999px" }}>
                          Creative, Non-Creative (Tag sections below)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Row 4 (Conditional): Creative Faculty Selector when Creative is checked */}
                  {formCreative && (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "130px 1fr",
                        alignItems: "center",
                        gap: "12px",
                        background: "#faf5ff",
                        border: "1px solid #e9d5ff",
                        borderRadius: "8px",
                        padding: "10px 12px",
                      }}
                    >
                      <label style={{ fontWeight: "700", fontSize: "13.5px", color: "#6b21a8", display: "flex", alignItems: "center", gap: "6px" }}>
                        <UserCheck size={15} />
                        <span>Faculty :</span>
                      </label>
                      <div>
                        <Select
                          options={[
                            { value: "", name: "", label: "-- Select Faculty to Check Creative Test --" },
                            ...facultySelectOptions,
                          ]}
                          value={
                            formCreativeFacultyName
                              ? facultySelectOptions.find(
                                (opt) =>
                                  (formCreativeFacultyId && opt.value === String(formCreativeFacultyId)) ||
                                  opt.name.toLowerCase() === formCreativeFacultyName.toLowerCase()
                              ) || {
                                value: formCreativeFacultyId || formCreativeFacultyName,
                                name: formCreativeFacultyName,
                                label: formCreativeFacultyName,
                              }
                              : { value: "", name: "", label: "-- Select Faculty to Check Creative Test --" }
                          }
                          onChange={(opt) => {
                            setFormCreativeFacultyId(opt?.value || "");
                            setFormCreativeFacultyName(opt?.name || "");
                          }}
                          isSearchable
                          menuPortalTarget={document.body}
                          styles={{
                            ...standard38SelectStyles,
                            menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                          }}
                        />
                        <span style={{ display: "block", fontSize: "11.5px", color: "#7e22ce", marginTop: "4px", fontWeight: 500 }}>
                          Select the faculty member who will evaluate students&apos; Creative responses.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Dynamic Sections Table (Only shown AFTER user selects Non-Creative and/or Creative) */}
                  {!(formNonCreative || formCreative) ? (
                    <div
                      style={{
                        marginTop: "4px",
                        padding: "16px 18px",
                        background: "#f8fafc",
                        border: "1.5px dashed #cbd5e1",
                        borderRadius: "8px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        color: "#475569",
                        fontSize: "13px",
                        fontWeight: 500,
                      }}
                    >
                      <Layers size={17} style={{ color: "#3b82f6", flexShrink: 0 }} />
                      <span>
                        Please select <strong>Non-Creative</strong> or <strong>Creative</strong> Test Type above to configure sections.
                      </span>
                    </div>
                  ) : (
                    <div style={{ marginTop: "6px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: "6px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: "600",
                            color: "#64748b",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <GripVertical size={14} style={{ color: "#3b82f6" }} />
                          Drag rows using handle or use ↑ ↓ to rearrange section order
                        </span>
                        {formSections.length > 1 && (
                          <span
                            style={{
                              fontSize: "11px",
                              background: "#eff6ff",
                              color: "#2563eb",
                              padding: "2px 8px",
                              borderRadius: "12px",
                              fontWeight: "600",
                            }}
                          >
                            {formSections.length} Sections
                          </span>
                        )}
                      </div>

                      {/* Header Columns */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            formCreative && formNonCreative
                              ? "32px 95px 1.3fr 125px 0.85fr 0.85fr 0.85fr 70px"
                              : "32px 105px 1.5fr 1fr 1fr 1fr 70px",
                          gap: "8px",
                          marginBottom: "6px",
                          paddingRight: "4px",
                        }}
                      >
                        <div />
                        <div />
                        <div
                          style={{
                            background: "#f1f5f9",
                            border: "1px solid #cbd5e1",
                            borderRadius: "4px",
                            padding: "6px 8px",
                            textAlign: "center",
                            fontSize: "12.5px",
                            fontWeight: "700",
                            color: "#334155",
                          }}
                        >
                          Section Name
                        </div>
                        {formCreative && formNonCreative && (
                          <div
                            style={{
                              background: "#faf5ff",
                              border: "1px solid #d8b4fe",
                              borderRadius: "4px",
                              padding: "6px 8px",
                              textAlign: "center",
                              fontSize: "12.5px",
                              fontWeight: "700",
                              color: "#6b21a8",
                            }}
                          >
                            Section Type
                          </div>
                        )}
                        <div
                          style={{
                            background: "#f1f5f9",
                            border: "1px solid #cbd5e1",
                            borderRadius: "4px",
                            padding: "6px 8px",
                            textAlign: "center",
                            fontSize: "12.5px",
                            fontWeight: "700",
                            color: "#334155",
                          }}
                        >
                          Marks/Q
                        </div>
                        <div
                          style={{
                            background: "#f1f5f9",
                            border: "1px solid #cbd5e1",
                            borderRadius: "4px",
                            padding: "6px 8px",
                            textAlign: "center",
                            fontSize: "12.5px",
                            fontWeight: "700",
                            color: "#334155",
                          }}
                        >
                          Total Q
                        </div>
                        <div
                          style={{
                            background: "#f1f5f9",
                            border: "1px solid #cbd5e1",
                            borderRadius: "4px",
                            padding: "6px 8px",
                            textAlign: "center",
                            fontSize: "12.5px",
                            fontWeight: "700",
                            color: "#334155",
                          }}
                        >
                          NMarks/Q
                        </div>
                        <div />
                      </div>

                      {/* Section Rows (Draggable) */}
                      {formSections.map((sec, idx) => {
                        const isDragging = draggedSectionIndex === idx;
                        const isOver = dragOverSectionIndex === idx && !isDragging;

                        return (
                          <div
                            key={sec.id ? `sec-${sec.id}` : `sec-idx-${idx}`}
                            onDragOver={(e) => handleSectionDragOver(e, idx)}
                            onDragLeave={(e) => handleSectionDragLeave(e, idx)}
                            onDrop={(e) => handleSectionDrop(e, idx)}
                            style={{
                              display: "grid",
                              gridTemplateColumns:
                                formCreative && formNonCreative
                                  ? "32px 95px 1.3fr 125px 0.85fr 0.85fr 0.85fr 70px"
                                  : "32px 105px 1.5fr 1fr 1fr 1fr 70px",
                              gap: "8px",
                              alignItems: "center",
                              marginBottom: "8px",
                              padding: "4px 6px",
                              borderRadius: "6px",
                              background: isDragging
                                ? "#eff6ff"
                                : isOver
                                  ? "#e0f2fe"
                                  : "transparent",
                              border: isDragging
                                ? "1.5px dashed #3b82f6"
                                : isOver
                                  ? "1.5px solid #0284c7"
                                  : "1.5px solid transparent",
                              boxShadow: isOver ? "0 2px 8px rgba(2, 132, 199, 0.15)" : "none",
                              opacity: isDragging ? 0.45 : 1,
                              transition: "all 0.15s ease",
                            }}
                          >
                            {/* Drag Handle */}
                            <div
                              draggable={true}
                              onDragStart={(e) => handleSectionDragStart(e, idx)}
                              onDragEnd={handleSectionDragEnd}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "grab",
                                color: "#64748b",
                                padding: "4px 2px",
                                borderRadius: "4px",
                                userSelect: "none",
                              }}
                              title="Drag to rearrange section"
                              onMouseDown={(e) => (e.currentTarget.style.cursor = "grabbing")}
                              onMouseUp={(e) => (e.currentTarget.style.cursor = "grab")}
                            >
                              <GripVertical size={18} />
                            </div>

                            {/* Section Number Label */}
                            <label
                              style={{
                                fontWeight: "700",
                                fontSize: "13.5px",
                                color: "#1e293b",
                                whiteSpace: "nowrap",
                              }}
                            >
                              Section {idx + 1} :
                            </label>

                            {/* Section Name Input */}
                            <input
                              type="text"
                              className="cv-form-input"
                              style={{
                                borderRadius: "4px",
                                borderColor: "#94a3b8",
                                padding: "6px 8px",
                                fontSize: "13px",
                              }}
                              placeholder={sec.section_type === "Creative" ? "e.g. Creative Drawing" : "e.g. GAT"}
                              value={sec.section_name}
                              onChange={(e) =>
                                handleSectionChange(idx, "section_name", e.target.value)
                              }
                              required={idx === 0}
                            />

                            {/* Section Type Selector (visible when BOTH Creative & Non-Creative are checked) */}
                            {formCreative && formNonCreative && (
                              <select
                                className="cv-form-input"
                                style={{
                                  borderRadius: "4px",
                                  borderColor: sec.section_type === "Creative" ? "#c084fc" : "#93c5fd",
                                  background: sec.section_type === "Creative" ? "#faf5ff" : "#eff6ff",
                                  color: sec.section_type === "Creative" ? "#7e22ce" : "#1d4ed8",
                                  padding: "6px 6px",
                                  fontSize: "12.5px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                                value={sec.section_type || "Non-Creative"}
                                onChange={(e) => handleSectionChange(idx, "section_type", e.target.value)}
                              >
                                <option value="Non-Creative">Non-Creative</option>
                                <option value="Creative">Creative</option>
                              </select>
                            )}

                            {/* Marks/Q Input */}
                            <input
                              type="number"
                              step="any"
                              className="cv-form-input"
                              style={{
                                borderRadius: "4px",
                                borderColor: "#94a3b8",
                                padding: "6px 8px",
                                fontSize: "13px",
                                textAlign: "center",
                              }}
                              value={sec.marks_per_q}
                              onChange={(e) =>
                                handleSectionChange(idx, "marks_per_q", Number(e.target.value) || 0)
                              }
                            />

                            {/* Total Q Input */}
                            <input
                              type="number"
                              min="0"
                              className="cv-form-input"
                              style={{
                                borderRadius: "4px",
                                borderColor: "#94a3b8",
                                padding: "6px 8px",
                                fontSize: "13px",
                                textAlign: "center",
                              }}
                              value={sec.total_q}
                              onChange={(e) =>
                                handleSectionChange(idx, "total_q", Number(e.target.value) || 0)
                              }
                            />

                            {/* Negative Marks/Q Input */}
                            <input
                              type="number"
                              step="any"
                              className="cv-form-input"
                              style={{
                                borderRadius: "4px",
                                borderColor: "#94a3b8",
                                padding: "6px 8px",
                                fontSize: "13px",
                                textAlign: "center",
                              }}
                              value={sec.negative_marks_per_q}
                              onChange={(e) =>
                                handleSectionChange(
                                  idx,
                                  "negative_marks_per_q",
                                  Number(e.target.value) || 0
                                )
                              }
                            />

                            {/* Action Buttons: Up/Down Arrows + Delete */}
                            <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                              {/* Up Arrow */}
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveSectionUp(idx)}
                                style={{
                                  background: idx === 0 ? "#f8fafc" : "#f1f5f9",
                                  border: "1px solid #cbd5e1",
                                  color: idx === 0 ? "#cbd5e1" : "#475569",
                                  borderRadius: "4px",
                                  width: "20px",
                                  height: "28px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: idx === 0 ? "not-allowed" : "pointer",
                                  padding: 0,
                                }}
                                title="Move section up"
                              >
                                <ArrowUp size={11} />
                              </button>

                              {/* Down Arrow */}
                              <button
                                type="button"
                                disabled={idx === formSections.length - 1}
                                onClick={() => handleMoveSectionDown(idx)}
                                style={{
                                  background: idx === formSections.length - 1 ? "#f8fafc" : "#f1f5f9",
                                  border: "1px solid #cbd5e1",
                                  color: idx === formSections.length - 1 ? "#cbd5e1" : "#475569",
                                  borderRadius: "4px",
                                  width: "20px",
                                  height: "28px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: idx === formSections.length - 1 ? "not-allowed" : "pointer",
                                  padding: 0,
                                }}
                                title="Move section down"
                              >
                                <ArrowDown size={11} />
                              </button>

                              {/* Delete Button */}
                              {formSections.length > 1 ? (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSection(idx)}
                                  style={{
                                    background: "#fee2e2",
                                    border: "1px solid #fca5a5",
                                    color: "#ef4444",
                                    borderRadius: "4px",
                                    width: "24px",
                                    height: "28px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    cursor: "pointer",
                                    padding: 0,
                                  }}
                                  title="Delete this section"
                                >
                                  <Trash2 size={12} />
                                </button>
                              ) : (
                                <div style={{ width: "24px" }} />
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Add Section Buttons */}
                      <div style={{ marginLeft: "135px", marginTop: "4px", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => handleAddSection(formCreative && !formNonCreative ? "Creative" : "Non-Creative")}
                          style={{
                            background: "#f0fdf4",
                            border: "1px dashed #86efac",
                            color: "#16a34a",
                            padding: "6px 14px",
                            borderRadius: "4px",
                            fontSize: "13px",
                            fontWeight: "600",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: "pointer",
                          }}
                        >
                          <Plus size={14} />
                          <span>{formCreative && formNonCreative ? "Add Non-Creative Section" : "Add Section"}</span>
                        </button>

                        {formCreative && formNonCreative && (
                          <button
                            type="button"
                            onClick={() => handleAddSection("Creative")}
                            style={{
                              background: "#faf5ff",
                              border: "1px dashed #c084fc",
                              color: "#7e22ce",
                              padding: "6px 14px",
                              borderRadius: "4px",
                              fontSize: "13px",
                              fontWeight: "600",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              cursor: "pointer",
                            }}
                          >
                            <Plus size={14} />
                            <span>Add Creative Section</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Schedule & Specs Card (2 Column Layout) */}
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "6px",
                      padding: "16px 20px",
                      marginTop: "10px",
                    }}
                  >
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        columnGap: "32px",
                        rowGap: "12px",
                      }}
                    >
                      {/* Left: Start Date */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          Start Date :
                        </label>
                        <input
                          type="date"
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#94a3b8",
                            padding: "6px 10px",
                            fontSize: "13px",
                          }}
                          value={formStartDate}
                          onChange={(e) => setFormStartDate(e.target.value)}
                        />
                      </div>

                      {/* Right: End Date */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          End Date :
                        </label>
                        <input
                          type="date"
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#94a3b8",
                            padding: "6px 10px",
                            fontSize: "13px",
                          }}
                          value={formEndDate}
                          onChange={(e) => setFormEndDate(e.target.value)}
                        />
                      </div>

                      {/* Left: Start Time */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          Start Time :
                        </label>
                        <input
                          type="time"
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#94a3b8",
                            padding: "6px 10px",
                            fontSize: "13px",
                          }}
                          value={formStartTime}
                          onChange={(e) => setFormStartTime(e.target.value)}
                        />
                      </div>

                      {/* Right: End Time */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          End Time :
                        </label>
                        <input
                          type="time"
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#94a3b8",
                            padding: "6px 10px",
                            fontSize: "13px",
                          }}
                          value={formEndTime}
                          onChange={(e) => setFormEndTime(e.target.value)}
                        />
                      </div>

                      {/* Left: Time (Min) */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          Time (Min) :
                        </label>
                        <input
                          type="number"
                          min="1"
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#94a3b8",
                            padding: "6px 10px",
                            fontSize: "13px",
                          }}
                          value={formDuration}
                          onChange={(e) => setFormDuration(Number(e.target.value) || 15)}
                        />
                      </div>

                      {/* Right: Total Marks (Auto Calculated) */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          Total Marks :
                        </label>
                        <input
                          type="number"
                          readOnly
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#cbd5e1",
                            background: "#f1f5f9",
                            padding: "6px 10px",
                            fontSize: "13px",
                            fontWeight: "700",
                            color: "#0f172a",
                          }}
                          value={calcTotalMarks}
                          title={
                            showEditModal && Number(editingItem?.actual_total_marks || 0) > 0
                              ? "Calculated directly from active questions in the Question Bank"
                              : "Calculated automatically from sections (Total Q × Marks/Q)"
                          }
                        />
                      </div>

                      {/* Left: Total Q (Auto Calculated) */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          Total Q :
                        </label>
                        <input
                          type="number"
                          readOnly
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#cbd5e1",
                            background: "#f1f5f9",
                            padding: "6px 10px",
                            fontSize: "13px",
                            fontWeight: "700",
                            color: "#0f172a",
                          }}
                          value={calcTotalQ}
                          title="Calculated automatically from sections sum of Total Q"
                        />
                      </div>

                      {/* Right: Force Time */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "100px 1fr",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <label style={{ fontWeight: "600", fontSize: "13px", color: "#334155" }}>
                          Force Time :
                        </label>
                        <input
                          type="time"
                          className="cv-form-input"
                          style={{
                            borderRadius: "4px",
                            borderColor: "#94a3b8",
                            padding: "6px 10px",
                            fontSize: "13px",
                          }}
                          value={formForceTime}
                          onChange={(e) => setFormForceTime(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Allow Re-attempt Toggle */}
                    <div
                      style={{
                        marginTop: "12px",
                        paddingTop: "12px",
                        borderTop: "1px dashed #cbd5e1",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "10px",
                      }}
                    >
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "9px",
                          cursor: "pointer",
                          userSelect: "none",
                          fontWeight: 700,
                          fontSize: "13.5px",
                          color: formAllowReattempt ? "#15803d" : "#334155",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={formAllowReattempt}
                          onChange={(e) => setFormAllowReattempt(e.target.checked)}
                          style={{ width: "16px", height: "16px", accentColor: "#16a34a", cursor: "pointer" }}
                        />
                        <span>Allow Re-attempt</span>
                      </label>
                      <span style={{ fontSize: "12px", color: "#64748b" }}>
                        {formAllowReattempt
                          ? "Students can re-attempt this test after completing it."
                          : "Students can attempt only once (only Details & Result will show)."}
                      </span>
                    </div>

                    {/* Free / Paid Pricing & Visibility for Test Series */}
                    {(() => {
                      const numericPrice = Math.max(0, Number(formPrice) || 0);
                      const isPaidEffective = formIsPaid || numericPrice > 0;
                      return (
                        <div
                          style={{
                            marginTop: "10px",
                            padding: "12px 14px",
                            borderRadius: "8px",
                            background: isPaidEffective ? "#fffbeb" : "#f0fdf4",
                            border: `1px solid ${isPaidEffective ? "#fde68a" : "#bbf7d0"}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "12px",
                          }}
                        >
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px", flex: "1 1 240px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <label
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "9px",
                                  cursor: "pointer",
                                  userSelect: "none",
                                  fontWeight: 700,
                                  fontSize: "13.5px",
                                  color: isPaidEffective ? "#b45309" : "#15803d",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isPaidEffective}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setFormIsPaid(checked);
                                    if (!checked) {
                                      setFormPrice("0");
                                    }
                                  }}
                                  style={{ width: "16px", height: "16px", accentColor: "#d97706", cursor: "pointer" }}
                                />
                                <span>Paid Exam (Hide from Public Test Website)</span>
                              </label>
                              <span
                                style={{
                                  padding: "2px 8px",
                                  borderRadius: "999px",
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  background: isPaidEffective ? "#fef3c7" : "#dcfce7",
                                  color: isPaidEffective ? "#b45309" : "#15803d",
                                  border: `1px solid ${isPaidEffective ? "#fcd34d" : "#86efac"}`,
                                }}
                              >
                                {numericPrice > 0
                                  ? `Status: Paid (₹${formatTestPrice(numericPrice)})`
                                  : isPaidEffective
                                    ? "Status: Paid (Price Not Set)"
                                    : "Status: Free"}
                              </span>
                            </div>
                            <span style={{ fontSize: "12px", color: "#64748b" }}>
                              {isPaidEffective
                                ? "Paid: Only enrolled students in Student Panel can see this test."
                                : "Free: Shown publicly on the Test Series Website."}
                            </span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <label
                              style={{
                                fontSize: "12.5px",
                                fontWeight: 700,
                                color: "#334155",
                                whiteSpace: "nowrap",
                              }}
                            >
                              Price (₹):
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              value={formPrice}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormPrice(val);
                                const num = Number(val) || 0;
                                if (num > 0) {
                                  setFormIsPaid(true);
                                } else {
                                  setFormIsPaid(false);
                                }
                              }}
                              style={{
                                width: "120px",
                                height: "36px",
                                padding: "0 10px",
                                borderRadius: "6px",
                                border: "1px solid #cbd5e1",
                                background: "#ffffff",
                                fontSize: "13px",
                                fontWeight: 700,
                                color: "#0f172a",
                                boxSizing: "border-box",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Test Instructions */}
                    <div style={{ marginTop: "14px" }}>
                      <label
                        style={{
                          display: "block",
                          fontSize: "13px",
                          fontWeight: "600",
                          color: "#1e293b",
                          marginBottom: "6px",
                        }}
                      >
                        Test Instructions (Shown to Students Before Starting)
                      </label>
                      <textarea
                        className="cv-form-input"
                        rows={4}
                        placeholder="Enter exam instructions, allowed materials, marking guidelines, sub-part notes..."
                        value={formInstructions}
                        onChange={(e) => setFormInstructions(e.target.value)}
                        style={{
                          width: "100%",
                          borderRadius: "4px",
                          borderColor: "#94a3b8",
                          padding: "8px 10px",
                          fontSize: "13px",
                          resize: "vertical",
                        }}
                      />
                    </div>
                  </div>

                  {/* Centered Submit Action Button */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      marginTop: "12px",
                      marginBottom: "6px",
                    }}
                  >
                    <button
                      type="submit"
                      disabled={submitting}
                      style={{
                        background: "#004085",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "4px",
                        padding: "10px 42px",
                        fontSize: "15px",
                        fontWeight: "600",
                        cursor: submitting ? "not-allowed" : "pointer",
                        boxShadow: "0 2px 6px rgba(0, 64, 133, 0.3)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        opacity: submitting ? 0.7 : 1,
                      }}
                    >
                      <Save size={16} />
                      <span>
                        {submitting
                          ? createMode === "copy"
                            ? "Copying..."
                            : "Saving..."
                          : showEditModal
                            ? "Update Test"
                            : createMode === "copy"
                              ? "Copy & Create Test"
                              : "Create Test"}
                      </span>
                    </button>
                  </div>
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
                        <></>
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
                {(reportTest.instructions || reportTest.description) && (
                  <div style={{ marginBottom: "16px" }}>
                    <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "6px" }}>
                      Syllabus &amp; Test Instructions:
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "10px 14px", borderRadius: "8px", fontSize: "12.5px", color: "#334155", lineHeight: 1.5, whiteSpace: "pre-line" }}>
                      {reportTest.instructions || reportTest.description}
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
        {/* ============================================================
            MANUAL TEST VALIDATION CHECKLIST MODAL
        ============================================================ */}
        {verifyModalTest && (() => {
          const sectionRows =
            Array.isArray(verifyModalTest.section_details) && verifyModalTest.section_details.length > 0
              ? verifyModalTest.section_details
              : Array.isArray(verifyModalTest.sections)
                ? verifyModalTest.sections.map((s) => {
                    const reqQ = Math.max(0, Number(s.total_q || 0));
                    const availQ = Math.max(0, Number(s.actual_q || 0));
                    return {
                      section_id: s.id,
                      section_name: s.section_name || "Section",
                      expected_q: reqQ,
                      actual_q: availQ,
                      is_matched: reqQ > 0 && availQ === reqQ,
                    };
                  })
                : [];

          const unassignedQ = Number(verifyModalTest.unassigned_questions || 0);
          const actualMarks = Number(
            verifyModalTest.actual_total_marks !== undefined
              ? verifyModalTest.actual_total_marks
              : 0
          );
          const configuredTestMarks = Number(
            verifyModalTest.max_allowed_marks !== undefined && Number(verifyModalTest.max_allowed_marks) > 0
              ? verifyModalTest.max_allowed_marks
              : verifyModalTest.configured_total_marks || verifyModalTest.total_marks || 0
          );
          const marksWithinLimit = verifyModalTest.marks_within_limit !== false;
          const marksValid = actualMarks > 0 && marksWithinLimit;
          const allConditionsMet = Boolean(verifyModalTest.conditions_met) && marksWithinLimit;
          const isAlreadyVerified = Boolean(verifyModalTest.is_verified);

          return (
            <div className="cv-modal-backdrop" onClick={() => !verifyingTest && setVerifyModalTest(null)}>
              <div
                className="cv-modal-box"
                style={{
                  maxWidth: "600px",
                  width: "95%",
                  padding: 0,
                  overflow: "hidden",
                  background: "#ffffff",
                  borderRadius: "14px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 24px 56px rgba(15, 23, 42, 0.28)",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  className="cv-modal-header"
                  style={{
                    background: isAlreadyVerified
                      ? "linear-gradient(135deg, #047857, #059669)"
                      : allConditionsMet
                        ? "linear-gradient(135deg, #1d4ed8, #2563eb)"
                        : "linear-gradient(135deg, #b45309, #d97706)",
                    color: "#ffffff",
                    padding: "18px 22px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    {isAlreadyVerified ? <CheckCircle2 size={20} /> : <FileQuestion size={20} />}
                    <div>
                      <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#ffffff" }}>
                        Test Series Validation Checklist
                      </h3>
                      <div style={{ fontSize: "12px", opacity: 0.9, marginTop: "2px" }}>
                        {verifyModalTest.test_name || verifyModalTest.title}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => !verifyingTest && setVerifyModalTest(null)}
                    style={{
                      background: "rgba(255,255,255,0.18)",
                      border: "none",
                      borderRadius: "6px",
                      color: "#ffffff",
                      width: "28px",
                      height: "28px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>

                <div style={{ padding: "20px 22px", maxHeight: "68vh", overflowY: "auto", background: "#ffffff" }}>
                  {/* Section Table: Section | Required | Available | Status */}
                  <div
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      overflow: "hidden",
                      background: "#ffffff",
                    }}
                  >
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                      <thead>
                        <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                          <th style={{ padding: "11px 14px", textAlign: "left", fontWeight: 700, color: "#334155" }}>
                            Section
                          </th>
                          <th style={{ padding: "11px 14px", textAlign: "center", fontWeight: 700, color: "#334155" }}>
                            Required
                          </th>
                          <th style={{ padding: "11px 14px", textAlign: "center", fontWeight: 700, color: "#334155" }}>
                            Available
                          </th>
                          <th style={{ padding: "11px 14px", textAlign: "center", fontWeight: 700, color: "#334155" }}>
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {sectionRows.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ padding: "18px 14px", textAlign: "center", color: "#b91c1c", fontWeight: 600 }}>
                              No sections configured. Please add sections in Edit Test first.
                            </td>
                          </tr>
                        ) : (
                          sectionRows.map((s) => (
                            <tr
                              key={s.section_id || s.section_name}
                              style={{ borderBottom: "1px solid #f1f5f9", background: "#ffffff" }}
                            >
                              <td style={{ padding: "11px 14px", fontWeight: 600, color: "#0f172a" }}>
                                {s.section_name}
                              </td>
                              <td style={{ padding: "11px 14px", textAlign: "center", fontWeight: 700, color: "#475569" }}>
                                {s.expected_q}
                              </td>
                              <td
                                style={{
                                  padding: "11px 14px",
                                  textAlign: "center",
                                  fontWeight: 700,
                                  color: s.is_matched ? "#047857" : "#dc2626",
                                }}
                              >
                                {s.actual_q}
                              </td>
                              <td style={{ padding: "11px 14px", textAlign: "center" }}>
                                {s.is_matched ? (
                                  <CheckCircle2 size={18} style={{ color: "#16a34a", display: "inline-block", verticalAlign: "middle" }} />
                                ) : (
                                  <XCircle size={18} style={{ color: "#dc2626", display: "inline-block", verticalAlign: "middle" }} />
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {unassignedQ > 0 && (
                    <div
                      style={{
                        marginTop: "10px",
                        padding: "9px 12px",
                        borderRadius: "8px",
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        color: "#b91c1c",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <XCircle size={16} />
                      <span>{unassignedQ} active question(s) are not linked to any valid section.</span>
                    </div>
                  )}

                  {/* Total Marks Summary Box */}
                  <div
                    style={{
                      marginTop: "14px",
                      padding: "14px 16px",
                      borderRadius: "10px",
                      border: `1px solid ${marksValid ? "#bbf7d0" : "#fecaca"}`,
                      background: marksValid ? "#f0fdf4" : "#fef2f2",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a" }}>
                        Total Marks
                      </div>
                      <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#475569", marginTop: "2px" }}>
                        All Questions Marks / Test Marks
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span
                        style={{
                          fontSize: "15px",
                          fontWeight: 800,
                          color: marksValid ? "#047857" : "#dc2626",
                        }}
                      >
                        {actualMarks} / {configuredTestMarks}
                      </span>
                      {marksValid ? (
                        <CheckCircle2 size={19} style={{ color: "#16a34a" }} />
                      ) : (
                        <XCircle size={19} style={{ color: "#dc2626" }} />
                      )}
                    </div>
                  </div>

                  {/* Status Note */}
                  <div
                    style={{
                      marginTop: "12px",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      color: isAlreadyVerified ? "#047857" : allConditionsMet ? "#1d4ed8" : "#b45309",
                    }}
                  >
                    {isAlreadyVerified
                      ? `Validated${verifyModalTest.verified_by ? ` by ${verifyModalTest.verified_by}` : ""}. Visible to students when Published.`
                      : allConditionsMet
                        ? 'All requirements are met. Click "Validate" below to approve this test series.'
                        : "Please complete all required section questions and ensure marks are within the Test Marks limit before validating."}
                  </div>
                </div>

                <div
                  style={{
                    padding: "14px 22px",
                    borderTop: "1px solid #e2e8f0",
                    background: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  <button
                    type="button"
                    className="cv-btn-secondary"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#334155",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                    onClick={() => {
                      const target = verifyModalTest;
                      setVerifyModalTest(null);
                      handleOpenQuestionBank(target);
                    }}
                  >
                    <FileQuestion size={14} />
                    <span>Open Question Bank</span>
                  </button>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <button
                      type="button"
                      disabled={verifyingTest}
                      onClick={() => setVerifyModalTest(null)}
                      style={{
                        padding: "8px 16px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        background: "#f8fafc",
                        color: "#475569",
                        fontSize: "13px",
                        fontWeight: 600,
                        cursor: verifyingTest ? "not-allowed" : "pointer",
                      }}
                    >
                      Close
                    </button>

                    {isAlreadyVerified ? (
                      <button
                        type="button"
                        disabled={verifyingTest}
                        onClick={() => handleManualVerifyTest(verifyModalTest, false)}
                        style={{
                          padding: "8px 14px",
                          borderRadius: "8px",
                          border: "1px solid #fecaca",
                          background: "#fef2f2",
                          color: "#dc2626",
                          fontSize: "13px",
                          fontWeight: 700,
                          cursor: verifyingTest ? "not-allowed" : "pointer",
                        }}
                      >
                        {verifyingTest ? "Updating..." : "Revoke Validation"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!allConditionsMet || verifyingTest}
                        onClick={() => handleManualVerifyTest(verifyModalTest, true)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 18px",
                          borderRadius: "8px",
                          border: "none",
                          background: allConditionsMet ? "#059669" : "#cbd5e1",
                          color: "#ffffff",
                          fontSize: "13px",
                          fontWeight: 700,
                          cursor: !allConditionsMet || verifyingTest ? "not-allowed" : "pointer",
                        }}
                      >
                        <CheckCircle2 size={15} />
                        <span>{verifyingTest ? "Validating..." : "Validate"}</span>
                      </button>
                    )}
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

export default TestSeriesPage;
