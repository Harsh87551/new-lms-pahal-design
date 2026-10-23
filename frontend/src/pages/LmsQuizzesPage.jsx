import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Plus,
  RotateCw,
  HelpCircle,
  Clock,
  Award,
  CheckCircle2,
  X,
  Trophy,
  BarChart2,
  FileQuestion,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";

export default function LmsQuizzesPage() {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  // Drawer / Form state
  const [showDrawer, setShowDrawer] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formDuration, setFormDuration] = useState(60);
  const [formTotalMarks, setFormTotalMarks] = useState(100);
  const [formPassingMarks, setFormPassingMarks] = useState(40);
  const [formInstructions, setFormInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchQuizzes = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await lmsAPI.getQuizzes();
      if (res.data?.success) {
        setQuizzes(res.data.quizzes || []);
        if (isManual) showSuccess("Mock test series refreshed.");
      }
    } catch (err) {
      console.error("Failed to fetch quizzes:", err);
      showError("Failed to load test series.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      return (
        debouncedSearch === "" ||
        (q.title && q.title.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (q.subject_name && q.subject_name.toLowerCase().includes(debouncedSearch.toLowerCase()))
      );
    });
  }, [quizzes, debouncedSearch]);

  const stats = useMemo(() => {
    const total = quizzes.length;
    const published = quizzes.filter((q) => q.status === "Published" || !q.status).length;
    const totalQuestions = quizzes.reduce((acc, q) => acc + (q.questions_count || 30), 0);
    return { total, published, totalQuestions, avgPassing: "40%" };
  }, [quizzes]);

  const handleOpenCreate = () => {
    setFormTitle("");
    setFormDuration(60);
    setFormTotalMarks(100);
    setFormPassingMarks(40);
    setFormInstructions("Read all questions carefully. Each question carries equal marks. No negative marking.");
    setShowDrawer(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Quiz title is required.");
      return;
    }
    setSubmitting(true);
    try {
      await lmsAPI.createQuiz({
        title: formTitle,
        duration_minutes: formDuration,
        total_marks: formTotalMarks,
        passing_marks: formPassingMarks,
        instructions: formInstructions,
      });
      showSuccess(`Mock Test "${formTitle}" created successfully.`);
      setShowDrawer(false);
      fetchQuizzes();
    } catch (err) {
      console.error("Save quiz error:", err);
      showError("Failed to create test series.");
    } finally {
      setSubmitting(false);
    }
  };

  const quizActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchQuizzes(true)}
        disabled={refreshing}
      >
        <RotateCw size={13} className={refreshing ? "fa-spin" : ""} />
        <span>Refresh</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={handleOpenCreate}
      >
        <Plus size={14} />
        <span>Create Mock Test</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={quizActions}>
      <div className="content-wrapper">
        <div className="cv-modern-container">
          {/* 4 KPI Cards */}
          <div className="cv-kpi-grid">
            <div className="cv-kpi-card cv-card-blue">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">MOCK TEST SERIES</span>
                <span className="cv-kpi-chip cv-chip-blue">Total</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#1e3a8a" }}>
                {stats.total}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-green">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">ACTIVE / PUBLISHED</span>
                <span className="cv-kpi-chip cv-chip-green">Available</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.published}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-purple">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL QUESTION BANK</span>
                <span className="cv-kpi-chip cv-chip-purple">Items</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#581c87" }}>
                {stats.totalQuestions}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-red">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">PASSING CRITERIA</span>
                <span className="cv-kpi-chip cv-chip-red">Standard</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.avgPassing}
              </div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="cv-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
            <div style={{ position: "relative", flex: 1, maxWidth: "360px" }}>
              <input
                type="text"
                placeholder="Search mock test by title or exam..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: "100%", padding: "7px 32px 7px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
              />
              <Search size={14} style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
            </div>

            <div style={{ fontSize: "13px", color: "#64748b", fontWeight: "500" }}>
              Showing <b>{filteredQuizzes.length}</b> test series
            </div>
          </div>

          {/* Table */}
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", height: "40px", color: "#475569", fontWeight: "700" }}>
                  <th style={{ padding: "8px 16px", width: "40px" }}>#</th>
                  <th style={{ padding: "8px 16px" }}>Mock Test Title</th>
                  <th style={{ padding: "8px 16px" }}>Subject</th>
                  <th style={{ padding: "8px 16px" }}>Duration</th>
                  <th style={{ padding: "8px 16px" }}>Max Marks</th>
                  <th style={{ padding: "8px 16px" }}>Passing Marks</th>
                  <th style={{ padding: "8px 16px", width: "110px" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading test series...
                    </td>
                  </tr>
                ) : filteredQuizzes.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      No mock tests found.
                    </td>
                  </tr>
                ) : (
                  filteredQuizzes.map((q, idx) => (
                    <tr key={q.id} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                      <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>{idx + 1}</td>
                      <td style={{ padding: "8px 16px" }}>
                        <div style={{ fontWeight: "600", color: "#0f172a" }}>{q.title}</div>
                        {q.instructions && (
                          <div style={{ fontSize: "11.5px", color: "#64748b", maxWidth: "340px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {q.instructions}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "8px 16px" }}>
                        <span style={{ background: "#f1f5f9", color: "#334155", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "500" }}>
                          {q.subject_name || "NID / UCEED Simulation"}
                        </span>
                      </td>
                      <td style={{ padding: "8px 16px", color: "#64748b" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <Clock size={12} />
                          {q.duration_minutes || 60} mins
                        </div>
                      </td>
                      <td style={{ padding: "8px 16px", fontWeight: "700", color: "#1e3a8a" }}>
                        {q.total_marks || 100} pts
                      </td>
                      <td style={{ padding: "8px 16px", color: "#059669", fontWeight: "600" }}>
                        {q.passing_marks || 40} pts
                      </td>
                      <td style={{ padding: "8px 16px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "600", color: "#15803d", background: "#dcfce7", padding: "3px 10px", borderRadius: "12px" }}>
                          <CheckCircle2 size={12} />
                          Published
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Create Drawer */}
        {showDrawer && (
          <div
            style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.45)", zIndex: 1050, display: "flex", justifyContent: "flex-end" }}
            onClick={() => setShowDrawer(false)}
          >
            <div
              style={{ width: "420px", height: "100%", background: "#fff", boxShadow: "-4px 0 24px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: "#0f172a" }}>
                  Create Mock Test Series
                </h3>
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSave} style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div style={{ flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Test Series Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. UCEED 2026 Full-Length Mock Exam #1"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      value={formDuration}
                      onChange={(e) => setFormDuration(Number(e.target.value))}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                        Total Marks
                      </label>
                      <input
                        type="number"
                        value={formTotalMarks}
                        onChange={(e) => setFormTotalMarks(Number(e.target.value))}
                        style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                        Passing Marks
                      </label>
                      <input
                        type="number"
                        value={formPassingMarks}
                        onChange={(e) => setFormPassingMarks(Number(e.target.value))}
                        style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Examination Rules & Instructions
                    </label>
                    <textarea
                      rows={4}
                      value={formInstructions}
                      onChange={(e) => setFormInstructions(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px", resize: "vertical" }}
                    />
                  </div>
                </div>

                <div style={{ padding: "16px 20px", borderTop: "1px solid #e2e8f0", background: "#f8fafc", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setShowDrawer(false)}
                    style={{ padding: "8px 16px", fontSize: "13px", fontWeight: "600", color: "#475569", background: "#fff", border: "1px solid #cbd5e1", borderRadius: "6px", cursor: "pointer" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ padding: "8px 18px", fontSize: "13px", fontWeight: "600", color: "#fff", background: "#d97706", border: "none", borderRadius: "6px", cursor: "pointer" }}
                  >
                    {submitting ? "Creating..." : "Publish Test Series"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
