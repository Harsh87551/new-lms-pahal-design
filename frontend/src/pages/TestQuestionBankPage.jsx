import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCw,
  BookOpen,
  Layers,
  ChevronLeft,
  Download,
  CheckCircle2,
  AlertCircle,
  X,
  FileQuestion,
  BarChart2,
  Check,
  Save,
  Award,
  ArrowUp,
  ArrowDown,
  Filter,
  CheckSquare,
  Square,
} from "lucide-react";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import "./TestSeriesPage.css";

export const TestQuestionBankPage = () => {
  const navigate = useNavigate();
  const routeParams = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // Test ID from route or query params (e.g. ?testId=110 or ?uniqueid=162)
  const initialTestId =
    Number(routeParams.testId) ||
    Number(searchParams.get("testId")) ||
    Number(searchParams.get("uniqueid")) ||
    Number(searchParams.get("id")) ||
    null;

  const [activeTestId, setActiveTestId] = useState(initialTestId);
  const [tests, setTests] = useState([]);
  const [selectedTestObj, setSelectedTestObj] = useState(null);

  // Sync activeTestId when searchParams or routeParams change
  useEffect(() => {
    const qId =
      Number(routeParams.testId) ||
      Number(searchParams.get("testId")) ||
      Number(searchParams.get("uniqueid")) ||
      Number(searchParams.get("id")) ||
      null;
    if (qId && qId !== activeTestId) {
      setActiveTestId(qId);
      setQuestions([]);
      setQbStats({
        totalQuestions: 0,
        activeQuestions: 0,
        inactiveQuestions: 0,
        archiveQuestions: 0,
      });
      const match = tests.find((t) => t.id === Number(qId));
      if (match) setSelectedTestObj(match);
    }
  }, [searchParams, routeParams.testId, tests, activeTestId]);

  // Question Bank State
  const [questions, setQuestions] = useState([]);
  const [qbStats, setQbStats] = useState({
    totalQuestions: 0,
    activeQuestions: 0,
    inactiveQuestions: 0,
    archiveQuestions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal State for Add / Edit Question
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Question Form Fields (Matching User Screenshot)
  const [formQType, setFormQType] = useState("single"); // 'single' | 'multiple' | 'true_false'
  const [formQDifficulty, setFormQDifficulty] = useState("Medium"); // 'Easy' | 'Medium' | 'Hard'
  const [formQNumber, setFormQNumber] = useState(1.0);
  const [formQText, setFormQText] = useState("");
  const [formOptA, setFormOptA] = useState("");
  const [formOptB, setFormOptB] = useState("");
  const [formOptC, setFormOptC] = useState("");
  const [formOptD, setFormOptD] = useState("");
  const [formCorrectAnswer, setFormCorrectAnswer] = useState("A"); // For single & true_false
  const [formMultiCorrectAnswer, setFormMultiCorrectAnswer] = useState(["A"]); // For multiple
  const [formQExplanation, setFormQExplanation] = useState("");
  const [formQMarks, setFormQMarks] = useState(2.0);
  const [formQNegative, setFormQNegative] = useState(0.5);
  const [formQStatus, setFormQStatus] = useState("Active");

  // Question Bank Selection Modal State
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankQuestions, setBankQuestions] = useState([]);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState("");
  const debouncedBankSearch = useDebounce(bankSearch, 250);
  const [bankTypeFilter, setBankTypeFilter] = useState("all");
  const [bankDiffFilter, setBankDiffFilter] = useState("all");
  const [selectedBankIds, setSelectedBankIds] = useState([]);
  const [importing, setImporting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  // 1. Fetch available test papers for dropdown selector
  const fetchTestsList = useCallback(async () => {
    try {
      const res = await lmsAPI.getTestSeriesPapers({ admin: true });
      if (res.data?.success && Array.isArray(res.data.tests)) {
        setTests(res.data.tests);
        // Default to first test if no testId was provided
        if (!activeTestId && res.data.tests.length > 0) {
          setActiveTestId(res.data.tests[0].id);
          setSelectedTestObj(res.data.tests[0]);
        } else if (activeTestId) {
          const match = res.data.tests.find((t) => t.id === Number(activeTestId));
          if (match) setSelectedTestObj(match);
        }
      }
    } catch (err) {
      console.error("Failed to fetch tests list:", err);
    }
  }, [activeTestId]);

  // 2. Fetch questions for current active test
  const fetchQuestions = useCallback(
    async (isManual = false) => {
      if (!activeTestId) return;
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await lmsAPI.getTestQuestions(activeTestId, {
          search: debouncedSearch,
          status: statusFilter,
        });
        if (res.data?.success) {
          setQuestions(res.data.questions || []);
          if (res.data.stats) setQbStats(res.data.stats);
          if (res.data.test) setSelectedTestObj(res.data.test);
          if (isManual) {
            showToast("success", "Questions refreshed successfully!");
          }
        }
      } catch (err) {
        console.error("Failed to load questions:", err);
        showToast("error", "Failed to load questions from server");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTestId, debouncedSearch, statusFilter]
  );

  useEffect(() => {
    fetchTestsList();
  }, [fetchTestsList]);

  useEffect(() => {
    if (activeTestId) {
      fetchQuestions();
    }
  }, [activeTestId, fetchQuestions]);

  // Handle Switch Test
  const handleSwitchTest = (newId) => {
    const numId = Number(newId);
    setActiveTestId(numId);
    setQuestions([]);
    setQbStats({
      totalQuestions: 0,
      activeQuestions: 0,
      inactiveQuestions: 0,
      archiveQuestions: 0,
    });
    setSearchParams({ testId: newId });
    const match = tests.find((t) => t.id === numId);
    if (match) setSelectedTestObj(match);
  };

  // Open Create Question Modal
  const openCreateQuestionModal = () => {
    setEditingQuestion(null);
    setFormQType("single");
    setFormQDifficulty("Medium");
    setFormQNumber(questions.length + 1);
    setFormQText("");
    setFormOptA("");
    setFormOptB("");
    setFormOptC("");
    setFormOptD("");
    setFormCorrectAnswer("A");
    setFormMultiCorrectAnswer(["A"]);
    setFormQExplanation("");
    setFormQMarks(2.0);
    setFormQNegative(0.5);
    setFormQStatus("Active");
    setShowQuestionModal(true);
  };

  // Open Edit Question Modal
  const openEditQuestionModal = (q) => {
    setEditingQuestion(q);
    const qType =
      q.question_type ||
      (q.option_a === "True" || q.correct_answer === "True" || q.correct_answer === "False"
        ? "true_false"
        : String(q.correct_answer).includes(",")
        ? "multiple"
        : "single");

    setFormQType(qType);
    setFormQDifficulty(q.difficulty || "Medium");
    setFormQNumber(q.question_number || 1);
    setFormQText(q.question_text || "");
    setFormOptA(q.option_a || "");
    setFormOptB(q.option_b || "");
    setFormOptC(q.option_c || "");
    setFormOptD(q.option_d || "");

    if (qType === "multiple") {
      const arr = String(q.correct_answer || "A")
        .split(",")
        .map((s) => s.trim().toUpperCase());
      setFormMultiCorrectAnswer(arr.length > 0 ? arr : ["A"]);
      setFormCorrectAnswer(arr[0] || "A");
    } else if (qType === "true_false") {
      const isTrue =
        String(q.correct_answer).toUpperCase() === "TRUE" || q.correct_answer === "A";
      setFormCorrectAnswer(isTrue ? "True" : "False");
      setFormOptA("True");
      setFormOptB("False");
    } else {
      setFormCorrectAnswer(String(q.correct_answer || "A").toUpperCase());
      setFormMultiCorrectAnswer([String(q.correct_answer || "A").toUpperCase()]);
    }

    setFormQExplanation(q.explanation || "");
    setFormQMarks(q.marks || 2.0);
    setFormQNegative(q.negative_marks || 0.5);
    setFormQStatus(q.status || "Active");
    setShowQuestionModal(true);
  };

  // Toggle multiple correct answers
  const toggleMultiAnswer = (key) => {
    setFormMultiCorrectAnswer((prev) => {
      if (prev.includes(key)) {
        return prev.filter((k) => k !== key);
      } else {
        return [...prev, key].sort();
      }
    });
  };

  // Save Question (Create / Update)
  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!formQText.trim()) {
      showToast("error", "Question statement cannot be empty");
      return;
    }

    let finalCorrectAnswer = formCorrectAnswer;
    let optA = formOptA.trim();
    let optB = formOptB.trim();
    let optC = formOptC.trim();
    let optD = formOptD.trim();

    if (formQType === "multiple") {
      if (formMultiCorrectAnswer.length === 0) {
        showToast("error", "Please select at least one correct option key");
        return;
      }
      finalCorrectAnswer = [...formMultiCorrectAnswer].sort().join(",");
    } else if (formQType === "true_false") {
      optA = "True";
      optB = "False";
      optC = "";
      optD = "";
      finalCorrectAnswer = formCorrectAnswer === "True" ? "True" : "False";
    }

    setSubmitting(true);
    try {
      const payload = {
        test_id: activeTestId,
        question_number: Number(formQNumber) || 1,
        question_text: formQText.trim(),
        option_a: optA,
        option_b: optB,
        option_c: optC,
        option_d: optD,
        correct_answer: finalCorrectAnswer,
        explanation: formQExplanation.trim(),
        marks: Number(formQMarks) || 2.0,
        negative_marks: Number(formQNegative) || 0,
        status: formQStatus,
        question_type: formQType,
        difficulty: formQDifficulty,
      };

      if (editingQuestion) {
        await lmsAPI.updateTestQuestion(editingQuestion.id, payload);
        showSuccess(`Question #${editingQuestion.id} updated successfully!`);
      } else {
        await lmsAPI.createTestQuestion(activeTestId, payload);
        showSuccess("New question added to this test series!");
      }
      setShowQuestionModal(false);
      await fetchQuestions();
    } catch (err) {
      console.error("Save question error:", err);
      showError("Failed to save question");
    } finally {
      setSubmitting(false);
    }
  };

  // Reorder Questions (Move Up / Move Down)
  const handleMoveQuestion = async (index, direction) => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= questions.length) return;

    const newQuestions = [...questions];
    const temp = newQuestions[index];
    newQuestions[index] = newQuestions[targetIndex];
    newQuestions[targetIndex] = temp;

    // Sequential question numbers
    const updatedWithNumbers = newQuestions.map((q, idx) => ({
      ...q,
      question_number: idx + 1.0,
    }));

    // Optimistic UI update
    setQuestions(updatedWithNumbers);

    try {
      const orderedIds = updatedWithNumbers.map((q) => q.id);
      await lmsAPI.reorderTestQuestions(activeTestId, { ordered_ids: orderedIds });
      showToast("success", "Question order updated successfully!");
    } catch (err) {
      console.error("Reorder error:", err);
      showToast("error", "Failed to persist new order on server");
      fetchQuestions();
    }
  };

  // Delete Question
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
      await fetchQuestions();
    } catch (err) {
      console.error("Delete question error:", err);
      showError("Failed to delete question");
    }
  };

  // Toggle Question Active / Inactive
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
        activeQuestions:
          nextStatus === "Active" ? prev.activeQuestions + 1 : Math.max(0, prev.activeQuestions - 1),
        inactiveQuestions:
          nextStatus === "Inactive" ? prev.inactiveQuestions + 1 : Math.max(0, prev.inactiveQuestions - 1),
      }));
    } catch (err) {
      console.error("Toggle question status error:", err);
      showToast("error", "Failed to update question status");
    }
  };

  // Fetch available questions from Question Bank
  const fetchBankQuestions = useCallback(async () => {
    if (!showBankModal) return;
    setBankLoading(true);
    try {
      const res = await lmsAPI.getAvailableQuestionBank({
        current_test_id: activeTestId,
        search: debouncedBankSearch,
        question_type: bankTypeFilter,
        difficulty: bankDiffFilter,
      });
      if (res.data?.success && Array.isArray(res.data.questions)) {
        setBankQuestions(res.data.questions);
      }
    } catch (err) {
      console.error("Failed to fetch question bank:", err);
      showToast("error", "Failed to load question bank");
    } finally {
      setBankLoading(false);
    }
  }, [showBankModal, activeTestId, debouncedBankSearch, bankTypeFilter, bankDiffFilter]);

  useEffect(() => {
    if (showBankModal) {
      fetchBankQuestions();
    }
  }, [showBankModal, fetchBankQuestions]);

  // Handle select / deselect in Bank Modal
  const handleToggleBankSelect = (id) => {
    setSelectedBankIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAllBank = () => {
    const selectable = bankQuestions
      .filter((q) => !q.already_in_test && (!activeTestId || Number(q.test_id) !== Number(activeTestId)))
      .map((q) => q.id);
    if (selectedBankIds.length === selectable.length) {
      setSelectedBankIds([]);
    } else {
      setSelectedBankIds(selectable);
    }
  };

  // Import Selected Questions into Test
  const handleImportFromBank = async () => {
    if (selectedBankIds.length === 0) {
      showToast("info", "Please select at least one question to import.");
      return;
    }
    setImporting(true);
    try {
      const res = await lmsAPI.importTestQuestions(activeTestId, {
        question_ids: selectedBankIds,
      });
      if (res.data?.success) {
        showSuccess(res.data.message || `Successfully added ${res.data.count} question(s)!`);
        setShowBankModal(false);
        setSelectedBankIds([]);
        await fetchQuestions();
      } else {
        showToast("error", res.data?.message || "Failed to import questions");
      }
    } catch (err) {
      console.error("Import questions error:", err);
      showToast("error", err.response?.data?.message || "Error importing questions");
    } finally {
      setImporting(false);
    }
  };

  // Header Actions
  const headerActions = (
    <div className="cv-header-actions" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
      <button
        type="button"
        className="cv-btn-secondary"
        onClick={() => {
          setSelectedBankIds([]);
          setShowBankModal(true);
        }}
        title="Browse and select questions from existing Question Bank"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          background: "#f8fafc",
          border: "1.5px solid #cbd5e1",
          color: "#334155",
          fontWeight: 600,
          borderRadius: "10px",
          padding: "8px 14px",
        }}
      >
        <Layers size={15} style={{ color: "#6366f1" }} />
        <span>Select from Question Bank</span>
      </button>

      <button
        type="button"
        className="cv-btn-primary"
        onClick={openCreateQuestionModal}
        title="Add new question to this test series"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          background: "#3b82f6",
          color: "#ffffff",
          fontWeight: 600,
          borderRadius: "10px",
          padding: "8px 16px",
          border: "none",
        }}
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>+ Add New Question</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Test Series Question Bank"
      pageName="Question Bank"
      icon={<FileQuestion size={24} className="lead-page-title-icon" />}
      subtitle="Manage, edit, reorder, and import mock exam questions for this test series."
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
            <button type="button" className="cv-toast-close" onClick={() => setToast(null)}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* Subnav & Test Switcher Bar */}
        <div className="ts-subnav-bar">
          <div className="ts-subnav-left">
            <button
              type="button"
              className="cv-btn-secondary"
              style={{ padding: "4px 10px", fontSize: "12px", height: "30px", borderRadius: "8px" }}
              onClick={() => navigate("/test-series")}
            >
              <ChevronLeft size={14} /> Back to Test Series
            </button>
            <span className="cv-meta-separator">/</span>
            <span
              className="ts-subnav-title"
              title={selectedTestObj?.title || "Question Bank"}
            >
              {selectedTestObj?.title || "Question Bank"}
            </span>
            <span className="ts-qb-qid" title="Selected Test ID">
              TEST ID: #{activeTestId}
            </span>
            {selectedTestObj?.subject_name && (
              <span className="ts-subject-pill">
                <BookOpen size={11} /> {selectedTestObj.subject_name}
              </span>
            )}
          </div>

          <div className="ts-test-select-wrap">
            <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>
              Switch Test:
            </label>
            <select
              className="ts-test-selector"
              value={activeTestId || ""}
              onChange={(e) => handleSwitchTest(e.target.value)}
              style={{ borderRadius: "8px" }}
            >
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.id} - {t.title} ({t.subject_name || "General"})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 4 KPI Summary Cards for Question Bank */}
        <div className="cv-kpi-grid">
          {/* Card 1: Total Question */}
          <div
            className={`cv-kpi-card cv-card-blue ${statusFilter === "all" ? "cv-card-selected" : ""}`}
            onClick={() => setStatusFilter("all")}
            role="button"
            tabIndex={0}
            title="Click to view all questions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL QUESTIONS</span>
              <span className="cv-kpi-chip cv-chip-blue">All Questions</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{qbStats.totalQuestions}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <FileQuestion size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Active Question */}
          <div
            className={`cv-kpi-card cv-card-green ${statusFilter === "Active" ? "cv-card-selected-green" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Active" ? "all" : "Active"))}
            role="button"
            tabIndex={0}
            title="Filter active questions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE QUESTIONS</span>
              <span className="cv-kpi-chip cv-chip-green">Live in Test</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{qbStats.activeQuestions}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: Inactive Question */}
          <div
            className={`cv-kpi-card cv-card-purple ${statusFilter === "Inactive" ? "cv-card-selected-purple" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Inactive" ? "all" : "Inactive"))}
            role="button"
            tabIndex={0}
            title="Filter inactive questions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE QUESTIONS</span>
              <span className="cv-kpi-chip cv-chip-purple">Draft / Review</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">{qbStats.inactiveQuestions}</div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <AlertCircle size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Archive Question */}
          <div
            className={`cv-kpi-card cv-card-red ${statusFilter === "Archive" ? "cv-card-selected-red" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Archive" ? "all" : "Archive"))}
            role="button"
            tabIndex={0}
            title="Filter archive questions"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ARCHIVE QUESTIONS</span>
              <span className="cv-kpi-chip cv-chip-red">Past Papers</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">{qbStats.archiveQuestions}</div>
              <div className="cv-kpi-icon-box cv-box-red">
                <Layers size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Question Bank Action & Search Toolbar */}
        <div className="cv-toolbar-card" style={{ marginBottom: "14px" }}>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              className="cv-btn-primary"
              onClick={openCreateQuestionModal}
              title="Add new question"
              style={{
                borderRadius: "10px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Plus size={15} />
              <span>+ ADD NEW QUESTION</span>
            </button>
            <button
              type="button"
              className="cv-btn-secondary"
              onClick={() => {
                setSelectedBankIds([]);
                setShowBankModal(true);
              }}
              title="Select questions from existing Question Bank"
              style={{
                borderRadius: "10px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "#f0fdf4",
                borderColor: "#bbf7d0",
                color: "#15803d",
                fontWeight: 600,
              }}
            >
              <Layers size={15} />
              <span>SELECT FROM QUESTION BANK</span>
            </button>
            <button
              type="button"
              className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
              onClick={() => fetchQuestions(true)}
              title="Refresh questions"
              style={{ borderRadius: "8px", height: "36px", width: "36px" }}
            >
              <RotateCw size={15} />
            </button>
          </div>

          <div className="cv-search-container" style={{ maxWidth: "340px", marginLeft: "auto" }}>
            <Search size={15} className="cv-search-magnifier" />
            <input
              type="text"
              className="cv-search-control"
              placeholder="Search questions or explanations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ borderRadius: "10px" }}
            />
            {search && (
              <button type="button" className="cv-search-clear" onClick={() => setSearch("")}>
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Record Count Indicator */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "12px",
            padding: "0 4px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              fontWeight: 700,
              color: "#334155",
            }}
          >
            <span className="ts-qb-dot-active" />
            <span>Total Questions in Test = {questions.length}</span>
          </div>
        </div>

        {/* Question Cards List */}
        {loading ? (
          <div className="cv-table-card" style={{ padding: "40px", textAlign: "center" }}>
            <div className="cv-skeleton-loader">
              <div className="cv-skeleton-row" style={{ height: "60px", marginBottom: "12px" }} />
              <div className="cv-skeleton-row" style={{ height: "60px", marginBottom: "12px" }} />
              <div className="cv-skeleton-row" style={{ height: "60px" }} />
            </div>
          </div>
        ) : questions.length === 0 ? (
          <div
            className="cv-table-card"
            style={{ padding: "48px 24px", textAlign: "center", borderRadius: "16px" }}
          >
            <div className="cv-empty-icon-wrapper" style={{ margin: "0 auto 12px auto" }}>
              <FileQuestion size={40} className="cv-empty-icon" style={{ color: "#94a3b8" }} />
            </div>
            <h4 style={{ fontSize: "16px", fontWeight: 700, color: "#1e293b", marginBottom: "6px" }}>
              No questions added yet.
            </h4>
            <p style={{ fontSize: "13px", color: "#64748b", maxWidth: "460px", margin: "0 auto 20px auto" }}>
              Add Questions or Select from Question Bank.
            </p>
            <div style={{ display: "inline-flex", gap: "12px", justifyContent: "center" }}>
              <button
                type="button"
                className="cv-btn-primary"
                onClick={openCreateQuestionModal}
                style={{ borderRadius: "10px", padding: "10px 20px" }}
              >
                <Plus size={15} />
                <span>+ Add First Question</span>
              </button>
              <button
                type="button"
                className="cv-btn-secondary"
                onClick={() => {
                  setSelectedBankIds([]);
                  setShowBankModal(true);
                }}
                style={{
                  borderRadius: "10px",
                  padding: "10px 20px",
                  background: "#f0fdf4",
                  borderColor: "#bbf7d0",
                  color: "#15803d",
                  fontWeight: 600,
                }}
              >
                <Layers size={15} />
                <span>Select from Question Bank</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="ts-qb-list" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {questions.map((q, idx) => {
              const qType =
                q.question_type ||
                (q.option_a === "True" || q.correct_answer === "True" || q.correct_answer === "False"
                  ? "true_false"
                  : String(q.correct_answer).includes(",")
                  ? "multiple"
                  : "single");

              const isMulti = qType === "multiple";
              const isTF = qType === "true_false";
              const correctAnswers = isMulti
                ? String(q.correct_answer || "").split(",").map((s) => s.trim().toUpperCase())
                : [String(q.correct_answer || "").trim()];

              return (
                <div
                  className="ts-qb-card"
                  key={q.id}
                  style={{
                    borderRadius: "14px",
                    border: "1px solid #e2e8f0",
                    background: "#ffffff",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                  }}
                >
                  <div className="ts-qb-top-row" style={{ alignItems: "center" }}>
                    <div className="ts-qb-meta-left" style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span
                        className="ts-qb-qid"
                        style={{ fontWeight: 700 }}
                        title={`Database Record ID: #${q.id} (Primary Key)`}
                      >
                        SN {q.serial_number || idx + 1}
                      </span>
                      <span
                        className={q.status === "Active" ? "ts-qb-dot-active" : "ts-qb-dot-inactive"}
                        title={`Status: ${q.status}. Click to toggle.`}
                        onClick={() => handleToggleQuestionStatus(q)}
                        style={{ cursor: "pointer" }}
                      />

                      {/* Type Badge */}
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: "6px",
                          background: isTF ? "#fef3c7" : isMulti ? "#ede9fe" : "#e0f2fe",
                          color: isTF ? "#b45309" : isMulti ? "#6d28d9" : "#0369a1",
                        }}
                      >
                        {isTF ? "True / False" : isMulti ? "Multiple Choice MCQ" : "Single Choice MCQ"}
                      </span>

                      {/* Difficulty Badge */}
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: "6px",
                          background:
                            q.difficulty === "Easy"
                              ? "#ecfdf5"
                              : q.difficulty === "Hard"
                              ? "#fee2e2"
                              : "#f1f5f9",
                          color:
                            q.difficulty === "Easy"
                              ? "#047857"
                              : q.difficulty === "Hard"
                              ? "#b91c1c"
                              : "#475569",
                        }}
                      >
                        {q.difficulty || "Medium"}
                      </span>

                      <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                        Marks: <b>{q.marks || 2.0}</b> | Neg: <b>{q.negative_marks || 0}</b>
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      {/* Sequence Badge */}
                      <span
                        className="ts-qb-qn-badge"
                        title="Question Sequence"
                        style={{ background: "#f8fafc", border: "1px solid #e2e8f0", color: "#1e293b", fontWeight: 700 }}
                      >
                        QN {Number(q.question_number || idx + 1).toFixed(0)}
                      </span>

                      {/* Reorder Buttons (Move Up / Move Down) */}
                      <button
                        type="button"
                        className="cv-action-btn"
                        disabled={idx === 0}
                        onClick={() => handleMoveQuestion(idx, "up")}
                        title="Move question up"
                        style={{
                          opacity: idx === 0 ? 0.3 : 1,
                          cursor: idx === 0 ? "not-allowed" : "pointer",
                          borderRadius: "6px",
                          padding: "5px",
                        }}
                      >
                        <ArrowUp size={13} />
                      </button>

                      <button
                        type="button"
                        className="cv-action-btn"
                        disabled={idx === questions.length - 1}
                        onClick={() => handleMoveQuestion(idx, "down")}
                        title="Move question down"
                        style={{
                          opacity: idx === questions.length - 1 ? 0.3 : 1,
                          cursor: idx === questions.length - 1 ? "not-allowed" : "pointer",
                          borderRadius: "6px",
                          padding: "5px",
                        }}
                      >
                        <ArrowDown size={13} />
                      </button>

                      {/* Edit Button */}
                      <button
                        type="button"
                        className="cv-action-btn cv-action-edit"
                        onClick={() => openEditQuestionModal(q)}
                        title="Edit question"
                        style={{ borderRadius: "6px", padding: "5px" }}
                      >
                        <Pencil size={13} />
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        className="cv-action-btn cv-action-delete"
                        onClick={() => handleDeleteQuestion(q)}
                        title="Delete question from test"
                        style={{ borderRadius: "6px", padding: "5px" }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Question Statement */}
                  <div
                    className="ts-qb-body"
                    style={{
                      fontSize: "0.95rem",
                      fontWeight: 600,
                      color: "#1e293b",
                      marginTop: "10px",
                      whiteSpace: "pre-wrap",
                      lineHeight: 1.5,
                    }}
                  >
                    {q.question_text}
                  </div>

                  {/* Options Display */}
                  {isTF ? (
                    <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                      <div
                        style={{
                          padding: "8px 18px",
                          borderRadius: "8px",
                          border:
                            String(q.correct_answer).toUpperCase() === "TRUE" || q.correct_answer === "A"
                              ? "2px solid #10b981"
                              : "1px solid #e2e8f0",
                          background:
                            String(q.correct_answer).toUpperCase() === "TRUE" || q.correct_answer === "A"
                              ? "#ecfdf5"
                              : "#f8fafc",
                          color:
                            String(q.correct_answer).toUpperCase() === "TRUE" || q.correct_answer === "A"
                              ? "#047857"
                              : "#64748b",
                          fontWeight: 700,
                          fontSize: "0.9rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        {(String(q.correct_answer).toUpperCase() === "TRUE" || q.correct_answer === "A") && (
                          <Check size={16} strokeWidth={3} />
                        )}
                        <span>True</span>
                      </div>

                      <div
                        style={{
                          padding: "8px 18px",
                          borderRadius: "8px",
                          border:
                            String(q.correct_answer).toUpperCase() === "FALSE" || q.correct_answer === "B"
                              ? "2px solid #10b981"
                              : "1px solid #e2e8f0",
                          background:
                            String(q.correct_answer).toUpperCase() === "FALSE" || q.correct_answer === "B"
                              ? "#ecfdf5"
                              : "#f8fafc",
                          color:
                            String(q.correct_answer).toUpperCase() === "FALSE" || q.correct_answer === "B"
                              ? "#047857"
                              : "#64748b",
                          fontWeight: 700,
                          fontSize: "0.9rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        {(String(q.correct_answer).toUpperCase() === "FALSE" || q.correct_answer === "B") && (
                          <Check size={16} strokeWidth={3} />
                        )}
                        <span>False</span>
                      </div>
                    </div>
                  ) : (
                    <div className="ts-qb-options-grid" style={{ marginTop: "12px" }}>
                      {[
                        { key: "A", val: q.option_a },
                        { key: "B", val: q.option_b },
                        { key: "C", val: q.option_c },
                        { key: "D", val: q.option_d },
                      ].map((opt) => {
                        const isCorrect = correctAnswers.includes(opt.key);
                        return (
                          <div
                            key={opt.key}
                            className={`ts-qb-opt-item ${isCorrect ? "ts-qb-opt-correct" : ""}`}
                            style={{
                              borderRadius: "8px",
                              border: isCorrect ? "1.5px solid #10b981" : "1px solid #e2e8f0",
                              background: isCorrect ? "#f0fdf4" : "#ffffff",
                              padding: "8px 12px",
                            }}
                          >
                            <span
                              className="ts-qb-opt-key"
                              style={{
                                color: isCorrect ? "#047857" : "#475569",
                                fontWeight: isCorrect ? 800 : 600,
                              }}
                            >
                              {opt.key.toLowerCase()})
                            </span>
                            <span style={{ color: isCorrect ? "#047857" : "#1e293b", fontWeight: isCorrect ? 600 : 400 }}>
                              {opt.val || `Option ${opt.key}`}
                            </span>
                            {isCorrect && (
                              <Check
                                size={14}
                                strokeWidth={3}
                                style={{ color: "#059669", marginLeft: "auto" }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Highlighted Correct Answer Banner */}
                  <div
                    className="ts-qb-correct-banner"
                    style={{
                      borderRadius: "8px",
                      marginTop: "12px",
                      background: "#ecfdf5",
                      border: "1px solid #a7f3d0",
                      color: "#065f46",
                      padding: "8px 14px",
                    }}
                  >
                    <Check size={15} strokeWidth={2.5} />
                    <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>
                      CORRECT ANSWER : {String(q.correct_answer || "A").toLowerCase()}
                    </span>
                    <button
                      type="button"
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "inherit",
                        padding: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        marginLeft: "6px",
                      }}
                      onClick={() => openEditQuestionModal(q)}
                      title="Edit answer key"
                    >
                      <Pencil size={12} />
                    </button>
                  </div>

                  {/* Explanation Box */}
                  {q.explanation && (
                    <div
                      className="ts-qb-explanation-box"
                      style={{
                        marginTop: "10px",
                        borderRadius: "8px",
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        padding: "10px 14px",
                      }}
                    >
                      <div className="ts-qb-explanation-title" style={{ fontWeight: 700, color: "#334155" }}>
                        EXPLANATION :
                      </div>
                      <div style={{ color: "#475569", whiteSpace: "pre-wrap", fontSize: "0.85rem" }}>
                        {q.explanation}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* =========================================================================
            ADD / EDIT QUESTION MODAL (Matching Screenshot)
            ========================================================================= */}
        {showQuestionModal && (
          <div className="cv-modal-backdrop" onClick={() => setShowQuestionModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              style={{ maxWidth: "680px", borderRadius: "16px", overflow: "hidden" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header" style={{ padding: "18px 24px" }}>
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-teal">
                    <FileQuestion size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">
                      {editingQuestion
                        ? `Edit Question #${editingQuestion.id}`
                        : "Add Question to Test Series"}
                    </h3>
                    <p className="cv-modal-subtitle">
                      Test: {selectedTestObj?.title || "Mock Test"} • Target:{" "}
                      {selectedTestObj?.subject_name || "General"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowQuestionModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveQuestion}>
                <div
                  className="cv-modal-body cv-modal-body-scroll"
                  style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}
                >
                  {/* 1. Question Format & Type Segment Tabs (Matching Screenshot) */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label
                      className="cv-form-label"
                      style={{ fontWeight: 700, fontSize: "0.88rem", color: "#1e293b", marginBottom: "8px" }}
                    >
                      Question Format &amp; Type
                    </label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                      {[
                        { id: "single", label: "Single Choice MCQ" },
                        { id: "multiple", label: "Multiple Choice MCQ" },
                        { id: "true_false", label: "True / False" },
                      ].map((tab) => {
                        const active = formQType === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setFormQType(tab.id);
                              if (tab.id === "true_false") {
                                setFormOptA("True");
                                setFormOptB("False");
                                if (formCorrectAnswer !== "True" && formCorrectAnswer !== "False") {
                                  setFormCorrectAnswer("True");
                                }
                              }
                            }}
                            style={{
                              padding: "10px 14px",
                              borderRadius: "10px",
                              border: active ? "1.5px solid #6366f1" : "1px solid #cbd5e1",
                              background: active ? "#6366f1" : "#ffffff",
                              color: active ? "#ffffff" : "#475569",
                              fontWeight: 700,
                              fontSize: "0.86rem",
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              boxShadow: active ? "0 2px 6px rgba(99, 102, 241, 0.3)" : "none",
                            }}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Question Level (Matching Screenshot) */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label
                      className="cv-form-label"
                      style={{ fontWeight: 700, fontSize: "0.88rem", color: "#1e293b", marginBottom: "6px" }}
                    >
                      Question Level <span className="cv-required" style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <select
                      className="cv-form-select"
                      style={{ borderRadius: "10px", borderColor: "#cbd5e1", height: "40px" }}
                      value={formQDifficulty}
                      onChange={(e) => setFormQDifficulty(e.target.value)}
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>

                  {/* 3. Question Statement / Problem (Matching Screenshot) */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "6px",
                      }}
                    >
                      <label
                        className="cv-form-label"
                        style={{ fontWeight: 700, fontSize: "0.88rem", color: "#1e293b", margin: 0 }}
                      >
                        Question Statement / Problem{" "}
                        <span className="cv-required" style={{ color: "#ef4444" }}>*</span>
                      </label>
                      <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                        Supports mathematical notation &amp; text
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      className="cv-form-textarea"
                      style={{ borderRadius: "10px", borderColor: "#cbd5e1", resize: "vertical" }}
                      placeholder="Type your question statement here..."
                      value={formQText}
                      onChange={(e) => setFormQText(e.target.value)}
                      required
                    />
                  </div>

                  {/* 4. Options & Correct Answer Keys (Matching Screenshot) */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "10px",
                      }}
                    >
                      <label style={{ fontWeight: 700, fontSize: "0.88rem", color: "#1e293b", margin: 0 }}>
                        Options &amp; Correct Answer Keys
                      </label>
                      <span
                        style={{
                          fontSize: "0.78rem",
                          color: "#059669",
                          background: "#ecfdf5",
                          border: "1px solid #a7f3d0",
                          padding: "2px 10px",
                          borderRadius: "6px",
                          fontWeight: 600,
                        }}
                      >
                        {formQType === "single"
                          ? "Click radio to mark correct option"
                          : formQType === "multiple"
                          ? "Click checkbox to mark correct options"
                          : "Click button to select True or False"}
                      </span>
                    </div>

                    {/* Single Choice Options */}
                    {formQType === "single" && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        {[
                          { key: "A", val: formOptA, set: setFormOptA },
                          { key: "B", val: formOptB, set: setFormOptB },
                          { key: "C", val: formOptC, set: setFormOptC },
                          { key: "D", val: formOptD, set: setFormOptD },
                        ].map((opt) => {
                          const isSelected = formCorrectAnswer === opt.key;
                          return (
                            <div
                              key={opt.key}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                padding: "6px 10px",
                                borderRadius: "10px",
                                border: isSelected ? "1.5px solid #10b981" : "1px solid #cbd5e1",
                                background: isSelected ? "#f0fdf4" : "#ffffff",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setFormCorrectAnswer(opt.key)}
                                style={{
                                  width: "34px",
                                  height: "34px",
                                  borderRadius: "8px",
                                  border: isSelected ? "none" : "1.5px solid #cbd5e1",
                                  background: isSelected ? "#059669" : "#ffffff",
                                  color: isSelected ? "#ffffff" : "#475569",
                                  fontWeight: 700,
                                  fontSize: "0.88rem",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                  flexShrink: 0,
                                }}
                              >
                                {isSelected ? <Check size={18} strokeWidth={3} /> : opt.key}
                              </button>
                              <input
                                type="text"
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  outline: "none",
                                  width: "100%",
                                  fontSize: "0.9rem",
                                  color: "#1e293b",
                                }}
                                placeholder={`Option ${opt.key} content...`}
                                value={opt.val}
                                onChange={(e) => opt.set(e.target.value)}
                                required
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Multiple Choice Options */}
                    {formQType === "multiple" && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        {[
                          { key: "A", val: formOptA, set: setFormOptA },
                          { key: "B", val: formOptB, set: setFormOptB },
                          { key: "C", val: formOptC, set: setFormOptC },
                          { key: "D", val: formOptD, set: setFormOptD },
                        ].map((opt) => {
                          const isSelected = formMultiCorrectAnswer.includes(opt.key);
                          return (
                            <div
                              key={opt.key}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                padding: "6px 10px",
                                borderRadius: "10px",
                                border: isSelected ? "1.5px solid #10b981" : "1px solid #cbd5e1",
                                background: isSelected ? "#f0fdf4" : "#ffffff",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => toggleMultiAnswer(opt.key)}
                                style={{
                                  width: "34px",
                                  height: "34px",
                                  borderRadius: "8px",
                                  border: isSelected ? "none" : "1.5px solid #cbd5e1",
                                  background: isSelected ? "#059669" : "#ffffff",
                                  color: isSelected ? "#ffffff" : "#475569",
                                  fontWeight: 700,
                                  fontSize: "0.88rem",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                  flexShrink: 0,
                                }}
                              >
                                {isSelected ? <Check size={18} strokeWidth={3} /> : opt.key}
                              </button>
                              <input
                                type="text"
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  outline: "none",
                                  width: "100%",
                                  fontSize: "0.9rem",
                                  color: "#1e293b",
                                }}
                                placeholder={`Option ${opt.key} content...`}
                                value={opt.val}
                                onChange={(e) => opt.set(e.target.value)}
                                required
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* True / False Options */}
                    {formQType === "true_false" && (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                        <button
                          type="button"
                          onClick={() => setFormCorrectAnswer("True")}
                          style={{
                            padding: "16px",
                            borderRadius: "12px",
                            border: formCorrectAnswer === "True" ? "2px solid #10b981" : "1.5px solid #cbd5e1",
                            background: formCorrectAnswer === "True" ? "#ecfdf5" : "#ffffff",
                            color: formCorrectAnswer === "True" ? "#047857" : "#334155",
                            fontWeight: 700,
                            fontSize: "1rem",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            transition: "all 0.15s ease",
                          }}
                        >
                          {formCorrectAnswer === "True" && <Check size={20} strokeWidth={3} />}
                          <span>True</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setFormCorrectAnswer("False")}
                          style={{
                            padding: "16px",
                            borderRadius: "12px",
                            border: formCorrectAnswer === "False" ? "2px solid #10b981" : "1.5px solid #cbd5e1",
                            background: formCorrectAnswer === "False" ? "#ecfdf5" : "#ffffff",
                            color: formCorrectAnswer === "False" ? "#047857" : "#334155",
                            fontWeight: 700,
                            fontSize: "1rem",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            transition: "all 0.15s ease",
                          }}
                        >
                          {formCorrectAnswer === "False" && <Check size={20} strokeWidth={3} />}
                          <span>False</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 5. Sequence, Marks, Negative, Status */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "12px" }}>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ fontWeight: 600, fontSize: "0.8rem", color: "#334155" }}>
                        Question #
                      </label>
                      <input
                        type="number"
                        step="1"
                        className="cv-form-input"
                        style={{ borderRadius: "8px" }}
                        value={formQNumber}
                        onChange={(e) => setFormQNumber(e.target.value)}
                        required
                      />
                    </div>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ fontWeight: 600, fontSize: "0.8rem", color: "#334155" }}>
                        Marks
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        className="cv-form-input"
                        style={{ borderRadius: "8px" }}
                        value={formQMarks}
                        onChange={(e) => setFormQMarks(e.target.value)}
                        required
                      />
                    </div>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ fontWeight: 600, fontSize: "0.8rem", color: "#334155" }}>
                        Negative
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        className="cv-form-input"
                        style={{ borderRadius: "8px" }}
                        value={formQNegative}
                        onChange={(e) => setFormQNegative(e.target.value)}
                      />
                    </div>
                    <div className="cv-form-group" style={{ marginBottom: 0 }}>
                      <label className="cv-form-label" style={{ fontWeight: 600, fontSize: "0.8rem", color: "#334155" }}>
                        Status
                      </label>
                      <select
                        className="cv-form-select"
                        style={{ borderRadius: "8px" }}
                        value={formQStatus}
                        onChange={(e) => setFormQStatus(e.target.value)}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Archive">Archive</option>
                      </select>
                    </div>
                  </div>

                  {/* 6. Solution & Explanation */}
                  <div className="cv-form-group" style={{ marginBottom: 0 }}>
                    <label
                      className="cv-form-label"
                      style={{ fontWeight: 600, fontSize: "0.85rem", color: "#1e293b", marginBottom: "6px" }}
                    >
                      Detailed Solution &amp; Explanation (Bullet points supported)
                    </label>
                    <textarea
                      rows={2}
                      className="cv-form-textarea"
                      style={{ borderRadius: "10px", borderColor: "#cbd5e1" }}
                      placeholder="• Statement 1 is correct: ...&#10;• Statement 2 is incorrect because: ..."
                      value={formQExplanation}
                      onChange={(e) => setFormQExplanation(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-modal-footer" style={{ padding: "16px 24px", borderTop: "1px solid #f1f5f9" }}>
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowQuestionModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                    style={{
                      background: "#3b82f6",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "10px",
                      padding: "10px 22px",
                      fontWeight: 600,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <Save size={15} />
                    <span>
                      {submitting
                        ? "Saving..."
                        : editingQuestion
                        ? "Update Question"
                        : "Save Question"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            SELECT QUESTIONS FROM QUESTION BANK MODAL
            ========================================================================= */}
        {showBankModal && (
          <div className="cv-modal-backdrop" onClick={() => setShowBankModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              style={{ maxWidth: "780px", borderRadius: "16px", overflow: "hidden" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header" style={{ padding: "18px 24px" }}>
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-blue">
                    <Layers size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Select Questions from Question Bank</h3>
                    <p className="cv-modal-subtitle">
                      Browse questions across all exams and add them to this test series without re-entering.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowBankModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div
                className="cv-modal-body cv-modal-body-scroll"
                style={{ padding: "20px 24px", maxHeight: "60vh" }}
              >
                {/* Search & Filter Controls */}
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "10px", marginBottom: "14px" }}>
                  <div className="cv-search-container">
                    <Search size={15} className="cv-search-magnifier" />
                    <input
                      type="text"
                      className="cv-search-control"
                      placeholder="Search question bank by keyword..."
                      value={bankSearch}
                      onChange={(e) => setBankSearch(e.target.value)}
                      style={{ borderRadius: "8px" }}
                    />
                    {bankSearch && (
                      <button
                        type="button"
                        className="cv-search-clear"
                        onClick={() => setBankSearch("")}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <select
                    className="cv-form-select"
                    style={{ borderRadius: "8px", height: "36px", fontSize: "12.5px" }}
                    value={bankTypeFilter}
                    onChange={(e) => setBankTypeFilter(e.target.value)}
                  >
                    <option value="all">All Formats</option>
                    <option value="single">Single Choice MCQ</option>
                    <option value="multiple">Multiple Choice MCQ</option>
                    <option value="true_false">True / False</option>
                  </select>

                  <select
                    className="cv-form-select"
                    style={{ borderRadius: "8px", height: "36px", fontSize: "12.5px" }}
                    value={bankDiffFilter}
                    onChange={(e) => setBankDiffFilter(e.target.value)}
                  >
                    <option value="all">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                {/* Selection Toolbar */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "12px",
                    padding: "8px 12px",
                    background: "#f8fafc",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <button
                    type="button"
                    onClick={handleSelectAllBank}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#3b82f6",
                      fontWeight: 600,
                      fontSize: "0.85rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    {(() => {
                      const selectableCount = bankQuestions.filter(
                        (q) => !q.already_in_test && (!activeTestId || Number(q.test_id) !== Number(activeTestId))
                      ).length;
                      const allSelected = selectableCount > 0 && selectedBankIds.length === selectableCount;
                      return (
                        <>
                          {allSelected ? <CheckSquare size={16} /> : <Square size={16} />}
                          <span>{allSelected ? "Deselect All" : "Select All Available"}</span>
                        </>
                      );
                    })()}
                  </button>

                  <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#1e293b" }}>
                    <span style={{ color: "#3b82f6" }}>{selectedBankIds.length}</span> question(s) selected
                  </div>
                </div>

                {/* Bank Questions List */}
                {bankLoading ? (
                  <div style={{ textAlign: "center", padding: "40px" }}>
                    <div className="cv-skeleton-loader">
                      <div className="cv-skeleton-row" style={{ height: "50px", marginBottom: "8px" }} />
                      <div className="cv-skeleton-row" style={{ height: "50px", marginBottom: "8px" }} />
                      <div className="cv-skeleton-row" style={{ height: "50px" }} />
                    </div>
                  </div>
                ) : bankQuestions.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "36px 12px", color: "#64748b" }}>
                    <FileQuestion size={36} style={{ margin: "0 auto 8px auto", color: "#cbd5e1" }} />
                    <p style={{ fontWeight: 600, margin: 0 }}>No questions matched your search criteria.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {bankQuestions.map((bq) => {
                      const isSelected = selectedBankIds.includes(bq.id);
                      const isAlreadyIn = Boolean(
                        bq.already_in_test ||
                        (activeTestId && Number(bq.test_id) === Number(activeTestId))
                      );

                      return (
                        <div
                          key={bq.id}
                          onClick={() => {
                            if (!isAlreadyIn) handleToggleBankSelect(bq.id);
                          }}
                          style={{
                            padding: "12px 14px",
                            borderRadius: "10px",
                            border: isSelected
                              ? "2px solid #3b82f6"
                              : isAlreadyIn
                              ? "1px solid #e2e8f0"
                              : "1px solid #cbd5e1",
                            background: isSelected
                              ? "#eff6ff"
                              : isAlreadyIn
                              ? "#f8fafc"
                              : "#ffffff",
                            cursor: isAlreadyIn ? "not-allowed" : "pointer",
                            opacity: isAlreadyIn ? 0.75 : 1,
                            transition: "all 0.15s ease",
                            display: "flex",
                            gap: "12px",
                            alignItems: "flex-start",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={isAlreadyIn}
                            onChange={() => {}}
                            style={{
                              marginTop: "4px",
                              width: "16px",
                              height: "16px",
                              accentColor: "#3b82f6",
                              cursor: isAlreadyIn ? "not-allowed" : "pointer",
                            }}
                          />
                          <div style={{ flex: 1 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
                              <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "#1e293b" }}>
                                #{bq.id}
                              </span>
                              {bq.source_test_title && (
                                <span
                                  style={{
                                    fontSize: "11px",
                                    color: "#475569",
                                    background: "#f1f5f9",
                                    padding: "2px 6px",
                                    borderRadius: "4px",
                                  }}
                                >
                                  [{bq.source_test_title}]
                                </span>
                              )}
                              <span
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 600,
                                  color: "#4338ca",
                                  background: "#eef2ff",
                                  padding: "2px 6px",
                                  borderRadius: "4px",
                                }}
                              >
                                {bq.question_type === "true_false"
                                  ? "True/False"
                                  : bq.question_type === "multiple"
                                  ? "Multiple MCQ"
                                  : "Single MCQ"}
                              </span>
                              <span
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 600,
                                  color: "#0f766e",
                                  background: "#f0fdfa",
                                  padding: "2px 6px",
                                  borderRadius: "4px",
                                }}
                              >
                                {bq.difficulty || "Medium"}
                              </span>
                              {isAlreadyIn && (
                                <span
                                  style={{
                                    marginLeft: "auto",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    color: "#b45309",
                                    background: "#fef3c7",
                                    padding: "2px 8px",
                                    borderRadius: "4px",
                                  }}
                                >
                                  Already in this Test
                                </span>
                              )}
                            </div>
                            <div
                              style={{
                                fontSize: "0.9rem",
                                color: "#1e293b",
                                fontWeight: 500,
                                lineHeight: 1.4,
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                overflow: "hidden",
                              }}
                            >
                              {bq.question_text}
                            </div>
                            <div
                              style={{
                                fontSize: "0.8rem",
                                color: "#64748b",
                                marginTop: "6px",
                                display: "flex",
                                gap: "10px",
                              }}
                            >
                              <span>Key: <b>{bq.correct_answer}</b></span>
                              <span>Marks: <b>{bq.marks || 2}</b></span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div
                className="cv-modal-footer"
                style={{ padding: "16px 24px", borderTop: "1px solid #f1f5f9" }}
              >
                <button
                  type="button"
                  className="cv-btn-modal-cancel"
                  onClick={() => setShowBankModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedBankIds.length === 0 || importing}
                  onClick={handleImportFromBank}
                  className="cv-btn-modal-submit"
                  style={{
                    background: selectedBankIds.length === 0 ? "#94a3b8" : "#3b82f6",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "10px",
                    padding: "10px 22px",
                    fontWeight: 600,
                    cursor: selectedBankIds.length === 0 || importing ? "not-allowed" : "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <Layers size={15} />
                  <span>
                    {importing
                      ? "Adding Questions..."
                      : `+ Add Selected Questions (${selectedBankIds.length})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default TestQuestionBankPage;
