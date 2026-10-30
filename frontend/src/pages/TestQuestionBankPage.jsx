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

  // Form Fields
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
            showToast("success", "Question bank refreshed successfully!");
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
    setActiveTestId(Number(newId));
    setSearchParams({ testId: newId });
    const match = tests.find((t) => t.id === Number(newId));
    if (match) setSelectedTestObj(match);
  };

  // Open Create Question Modal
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

  // Open Edit Question Modal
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

  // Save Question (Create / Update)
  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!formQText.trim()) {
      showToast("error", "Question statement cannot be empty");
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
      await fetchQuestions();
    } catch (err) {
      console.error("Save question error:", err);
      showError("Failed to save question to bank");
    } finally {
      setSubmitting(false);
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

  // Header Actions
  const headerActions = (
    <div className="cv-header-actions">
      <button
        type="button"
        className="cv-btn-secondary"
        onClick={() => navigate("/test-series")}
        title="Return to Test Series Master Table"
      >
        <ChevronLeft size={14} />
        <span>Back to Test Series</span>
      </button>

      <button
        type="button"
        className="cv-btn-secondary"
        onClick={() => navigate(`/test-reports?testId=${activeTestId}`)}
        title="View Student Reports for this test"
      >
        <BarChart2 size={14} />
        <span>View Results</span>
      </button>

      <button
        type="button"
        className={`cv-btn-secondary ${refreshing ? "cv-spinning" : ""}`}
        onClick={() => fetchQuestions(true)}
        title="Refresh questions"
      >
        <RotateCw size={14} className="cv-btn-icon-green" />
        <span>Refresh</span>
      </button>

      <button
        type="button"
        className="cv-btn-secondary"
        onClick={() => showToast("info", "Import tool: Upload CSV/Excel questions.")}
        title="Import questions from CSV / Excel"
      >
        <Download size={14} style={{ transform: "rotate(180deg)" }} />
        <span>Import</span>
      </button>

      <button
        type="button"
        className="cv-btn-primary"
        onClick={openCreateQuestionModal}
        title="Add new question to this bank"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>+ Add Question</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Test Series Question Bank"
      pageName="Question Bank"
      icon={<FileQuestion size={24} className="lead-page-title-icon" />}
      subtitle="Manage, edit, and organize multiple-choice and analytical mock exam questions."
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

        {/* Subnav & Test Switcher Bar (Matching Screenshot 2) */}
        <div className="ts-subnav-bar">
          <div className="ts-subnav-left">
            <button
              type="button"
              className="cv-btn-secondary"
              style={{ padding: "4px 10px", fontSize: "12px", height: "30px" }}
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
              PAGE ID: {activeTestId}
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
            >
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.id} - {t.title} ({t.subject_name || "General"})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 4 KPI Summary Cards for Question Bank (Matching Screenshot 2) */}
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
              <span className="cv-kpi-label">TOTAL QUESTION</span>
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
              <span className="cv-kpi-label">ACTIVE QUESTION</span>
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
              <span className="cv-kpi-label">INACTIVE QUESTION</span>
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
              <span className="cv-kpi-label">ARCHIVE QUESTION</span>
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
            >
              <Plus size={15} />
              <span>+ ADD NEW QUESTION</span>
            </button>
            <button
              type="button"
              className="cv-btn-secondary"
              onClick={() => showToast("info", "Question Import Tool: Upload CSV / Excel format.")}
              title="Import questions"
            >
              <Download size={15} style={{ transform: "rotate(180deg)" }} />
              <span>IMPORT QUESTIONS</span>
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
            <span style={{ color: "#ef4444", fontSize: "14px", fontWeight: 900 }}>✕</span>
            <span className="ts-qb-dot-active" />
            <span className="ts-qb-dot-inactive" />
            <span>Record = {questions.length}</span>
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
          <div className="cv-table-card" style={{ padding: "48px 24px", textAlign: "center" }}>
            <div className="cv-empty-icon-wrapper" style={{ margin: "0 auto 12px auto" }}>
              <FileQuestion size={36} className="cv-empty-icon" />
            </div>
            <h4 style={{ fontSize: "15px", fontWeight: 700, color: "#1e293b", marginBottom: "6px" }}>
              No Questions in this Bank Yet
            </h4>
            <p style={{ fontSize: "13px", color: "#64748b", maxWidth: "420px", margin: "0 auto 16px auto" }}>
              Start by adding multiple-choice or analytical questions with explanations to build the
              comprehensive mock paper.
            </p>
            <button
              type="button"
              className="cv-btn-primary"
              onClick={openCreateQuestionModal}
              style={{ margin: "0 auto" }}
            >
              <Plus size={15} />
              <span>Add First Question</span>
            </button>
          </div>
        ) : (
          <div className="ts-qb-list">
            {questions.map((q, idx) => (
              <div className="ts-qb-card" key={q.id}>
                <div className="ts-qb-top-row">
                  <div className="ts-qb-meta-left">
                    <span className="ts-qb-qid">Qid {q.id}</span>
                    <span
                      className={q.status === "Active" ? "ts-qb-dot-active" : "ts-qb-dot-inactive"}
                      title={`Status: ${q.status}. Click to toggle.`}
                      onClick={() => handleToggleQuestionStatus(q)}
                      style={{ cursor: "pointer" }}
                    />
                    <span className="ts-qb-test-tag">
                      [{selectedTestObj?.title || "Test Question"}]
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span className="ts-qb-qn-badge" title="Question Number">
                      QN {Number(q.question_number || idx + 1).toFixed(1)}
                    </span>
                    <button
                      type="button"
                      className="cv-action-btn cv-action-edit"
                      onClick={() => openEditQuestionModal(q)}
                      title="Edit question"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="cv-action-btn cv-action-delete"
                      onClick={() => handleDeleteQuestion(q)}
                      title="Delete question"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Question Statement */}
                <div className="ts-qb-body">{q.question_text}</div>

                {/* Options Grid (a, b, c, d) */}
                <div className="ts-qb-options-grid">
                  <div className={`ts-qb-opt-item ${q.correct_answer === "A" ? "ts-qb-opt-correct" : ""}`}>
                    <span className="ts-qb-opt-key">a)</span>
                    <span>{q.option_a || "Option A"}</span>
                  </div>
                  <div className={`ts-qb-opt-item ${q.correct_answer === "B" ? "ts-qb-opt-correct" : ""}`}>
                    <span className="ts-qb-opt-key">b)</span>
                    <span>{q.option_b || "Option B"}</span>
                  </div>
                  <div className={`ts-qb-opt-item ${q.correct_answer === "C" ? "ts-qb-opt-correct" : ""}`}>
                    <span className="ts-qb-opt-key">c)</span>
                    <span>{q.option_c || "Option C"}</span>
                  </div>
                  <div className={`ts-qb-opt-item ${q.correct_answer === "D" ? "ts-qb-opt-correct" : ""}`}>
                    <span className="ts-qb-opt-key">d)</span>
                    <span>{q.option_d || "Option D"}</span>
                  </div>
                </div>

                {/* Highlighted Correct Answer Banner */}
                <div className="ts-qb-correct-banner">
                  <Check size={14} />
                  <span>CORRECT ANSWER : {String(q.correct_answer || "A").toLowerCase()})</span>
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
                      marginLeft: "4px",
                    }}
                    onClick={() => openEditQuestionModal(q)}
                    title="Edit answer key"
                  >
                    <Pencil size={11} />
                  </button>
                </div>

                {/* Explanation Box */}
                {q.explanation && (
                  <div className="ts-qb-explanation-box">
                    <div className="ts-qb-explanation-title">EXPLANATION :</div>
                    <div>{q.explanation}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Add / Edit Question Modal */}
        {showQuestionModal && (
          <div className="cv-modal-backdrop" onClick={() => setShowQuestionModal(false)}>
            <div
              className="cv-modal-dialog cv-modal-dialog-large"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-teal">
                    <FileQuestion size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">
                      {editingQuestion
                        ? `Edit Question #${editingQuestion.id}`
                        : "Add New Question to Bank"}
                    </h3>
                    <p className="cv-modal-subtitle">
                      Test: {selectedTestObj?.title || "Mock Test"} • Subject:{" "}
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
                <div className="cv-modal-body cv-modal-body-scroll">
                  {/* Sequence Number, Marks, Negative, Status */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Question Number (Sequence)</label>
                      <input
                        type="number"
                        step="0.5"
                        className="cv-form-input"
                        value={formQNumber}
                        onChange={(e) => setFormQNumber(e.target.value)}
                        required
                      />
                    </div>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Marks Weightage</label>
                      <input
                        type="number"
                        step="0.5"
                        className="cv-form-input"
                        value={formQMarks}
                        onChange={(e) => setFormQMarks(e.target.value)}
                        required
                      />
                    </div>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Negative Marking</label>
                      <input
                        type="number"
                        step="0.25"
                        className="cv-form-input"
                        value={formQNegative}
                        onChange={(e) => setFormQNegative(e.target.value)}
                      />
                    </div>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Question Status</label>
                      <select
                        className="cv-form-select"
                        value={formQStatus}
                        onChange={(e) => setFormQStatus(e.target.value)}
                      >
                        <option value="Active">Active (Live in Test)</option>
                        <option value="Inactive">Inactive (Draft / Hidden)</option>
                        <option value="Archive">Archive (Past Years)</option>
                      </select>
                    </div>
                  </div>

                  {/* Question Text / Statements */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Question Statements &amp; Prompt <span className="cv-required">*</span>
                    </label>
                    <textarea
                      rows={4}
                      className="cv-form-textarea"
                      placeholder="e.g. Consider the following statements regarding the LiDAR heritage documentation..."
                      value={formQText}
                      onChange={(e) => setFormQText(e.target.value)}
                      required
                    />
                  </div>

                  {/* 4 Options: a, b, c, d */}
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Option A</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="Option A text"
                        value={formOptA}
                        onChange={(e) => setFormOptA(e.target.value)}
                        required
                      />
                    </div>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Option B</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="Option B text"
                        value={formOptB}
                        onChange={(e) => setFormOptB(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Option C</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="Option C text"
                        value={formOptC}
                        onChange={(e) => setFormOptC(e.target.value)}
                        required
                      />
                    </div>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Option D</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="Option D text"
                        value={formOptD}
                        onChange={(e) => setFormOptD(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {/* Correct Answer Selection */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Correct Answer Key <span className="cv-required">*</span>
                    </label>
                    <div style={{ display: "flex", gap: "14px", marginTop: "4px" }}>
                      {["A", "B", "C", "D"].map((opt) => (
                        <label
                          key={opt}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: "pointer",
                            padding: "6px 14px",
                            borderRadius: "6px",
                            border: `1px solid ${formCorrectAnswer === opt ? "#10b981" : "#cbd5e1"}`,
                            background: formCorrectAnswer === opt ? "#ecfdf5" : "#ffffff",
                            fontWeight: 700,
                            color: formCorrectAnswer === opt ? "#047857" : "#334155",
                          }}
                        >
                          <input
                            type="radio"
                            name="correctAnswer"
                            value={opt}
                            checked={formCorrectAnswer === opt}
                            onChange={(e) => setFormCorrectAnswer(e.target.value)}
                          />
                          <span>Option {opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Explanation Section */}
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Detailed Solution &amp; Explanation (Bullet points supported)
                    </label>
                    <textarea
                      rows={3}
                      className="cv-form-textarea"
                      placeholder="• Statement 1 is correct: ...&#10;• Statement 2 is incorrect because: ..."
                      value={formQExplanation}
                      onChange={(e) => setFormQExplanation(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowQuestionModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="cv-btn-modal-submit">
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
      </div>
    </AdminLayout>
  );
};

export default TestQuestionBankPage;
