import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Search,
  RotateCw,
  BookOpen,
  ChevronLeft,
  Download,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  FileQuestion,
  BarChart2,
  Users,
  Award,
  TrendingUp,
  Eye,
  MessageSquare,
  Send,
  Trophy,
  Clock,
  ArrowUpDown,
} from "lucide-react";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import AdminLayout from "../components/layout/AdminLayout";
import "./TestSeriesPage.css";

export const TestReportsPage = () => {
  const navigate = useNavigate();
  const routeParams = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // Test ID from route params or query string (e.g. ?testId=110 or ?test=162 or ?id=110)
  const initialTestId =
    Number(routeParams.testId) ||
    Number(searchParams.get("testId")) ||
    Number(searchParams.get("test")) ||
    Number(searchParams.get("id")) ||
    null;

  const [activeTestId, setActiveTestId] = useState(initialTestId);
  const [tests, setTests] = useState([]);
  const [selectedTestObj, setSelectedTestObj] = useState(null);

  // Student Reports & Attempts State (Matching Screenshot 3)
  const [reports, setReports] = useState([]);
  const [reportStats, setReportStats] = useState({
    totalAttempts: 0,
    completed: 0,
    incomplete: 0,
    highestScore: "0.00",
    averageScore: "0.00",
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);
  const [statusFilter, setStatusFilter] = useState("all");

  // Breakdown Scorecard Modal & Sorting
  const [sortBy, setSortBy] = useState("rank-asc");
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  const formatDuration = (secs) => {
    const s = Math.max(0, Number(secs || 0));
    if (!s) return "—";
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  };

  const sortedReports = useMemo(() => {
    const list = [...reports];
    list.sort((a, b) => {
      if (sortBy === "rank-asc") {
        const ra = Number(a.rank || 999999);
        const rb = Number(b.rank || 999999);
        if (ra !== rb) return ra - rb;
        return Number(b.score || 0) - Number(a.score || 0);
      }
      if (sortBy === "score-desc") {
        return Number(b.score || 0) - Number(a.score || 0);
      }
      if (sortBy === "fastest") {
        const ta = Number(a.time_taken_seconds || 999999);
        const tb = Number(b.time_taken_seconds || 999999);
        return ta - tb;
      }
      const da = new Date(a.attempted_at || a.created_at || 0).getTime();
      const db = new Date(b.attempted_at || b.created_at || 0).getTime();
      return db - da;
    });
    return list;
  }, [reports, sortBy]);

  const topPerformers = useMemo(() => {
    return [...reports]
      .filter((r) => r.status === "Completed" && r.rank)
      .sort((a, b) => Number(a.rank) - Number(b.rank) || Number(b.score || 0) - Number(a.score || 0))
      .slice(0, 3);
  }, [reports]);

  // Toast notifications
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

  // 2. Fetch student reports for current active test
  const fetchReports = useCallback(
    async (isManual = false) => {
      if (!activeTestId) return;
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await lmsAPI.getTestReports(activeTestId, {
          search: debouncedSearch,
          status: statusFilter,
        });
        if (res.data?.success) {
          setReports(res.data.attempts || []);
          if (res.data.stats) setReportStats(res.data.stats);
          if (res.data.test) setSelectedTestObj(res.data.test);
          if (isManual) {
            showToast("success", "Student reports refreshed successfully!");
          }
        }
      } catch (err) {
        console.error("Failed to load test reports:", err);
        showToast("error", "Failed to load student reports from server");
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
      fetchReports();
    }
  }, [activeTestId, fetchReports]);

  // Handle Switch Test
  const handleSwitchTest = (newId) => {
    setActiveTestId(Number(newId));
    setSearchParams({ testId: newId });
    const match = tests.find((t) => t.id === Number(newId));
    if (match) setSelectedTestObj(match);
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
      "Rank",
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
      r.rank ? `#${r.rank}` : "—",
      `"${r.student_name || ""}"`,
      `"${r.student_phone || ""}"`,
      `"${r.student_email || ""}"`,
      r.status || "Completed",
      r.score !== undefined ? Number(r.score).toFixed(2) : "0.00",
      r.total_marks || selectedTestObj?.total_marks || 100,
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
    showToast("success", "Student reports exported to CSV successfully!");
  };

  // Open Scorecard Modal
  const openBreakdownModal = (rep) => {
    setSelectedReport(rep);
    setShowBreakdownModal(true);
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
        onClick={() => navigate(`/question-bank?testId=${activeTestId}`)}
        title="Open Question Bank for this test"
      >
        <FileQuestion size={14} />
        <span>Question Bank</span>
      </button>

      <button
        type="button"
        className={`cv-btn-secondary ${refreshing ? "cv-spinning" : ""}`}
        onClick={() => fetchReports(true)}
        title="Refresh student reports"
      >
        <RotateCw size={14} className="cv-btn-icon-green" />
        <span>Refresh</span>
      </button>

      <button
        type="button"
        className="cv-btn-secondary"
        onClick={handleExportReportsCSV}
        title="Export student scores to CSV spreadsheet"
      >
        <Download size={14} />
        <span>Export CSV</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Test Results & Student Reports"
      pageName="Test Reports"
      icon={<BarChart2 size={24} className="lead-page-title-icon" />}
      subtitle="Analyze student performance, overall completion rates, rankings, and scorecards across mock tests."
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

        {/* Subnav & Test Switcher Bar (Matching Screenshot 3) */}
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
              title={`Reports: ${selectedTestObj?.title || "Test"}`}
            >
              Reports: {selectedTestObj?.title || "Test"}
            </span>
            <span className="ts-qb-qid">PAGE ID: {activeTestId}</span>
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

        {/* 5 KPI Stat Cards for Results & Reports (Matching Screenshot 3) */}
        <div className="ts-reports-kpi-grid">
          {/* Card 1: Total Attempts */}
          <div
            className={`cv-kpi-card cv-card-green ${statusFilter === "all" ? "cv-card-selected-green" : ""}`}
            onClick={() => setStatusFilter("all")}
            role="button"
            tabIndex={0}
            title="All student attempts"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL ATTEMPTS</span>
              <span className="cv-kpi-chip cv-chip-green">All Records</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{reportStats.totalAttempts}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <Users size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Completed */}
          <div
            className={`cv-kpi-card cv-card-blue ${statusFilter === "Completed" ? "cv-card-selected" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Completed" ? "all" : "Completed"))}
            role="button"
            tabIndex={0}
            title="Filter completed attempts"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">COMPLETED</span>
              <span className="cv-kpi-chip cv-chip-blue">
                {reportStats.totalAttempts > 0
                  ? `${Math.round((Number(reportStats.completed || 0) / Number(reportStats.totalAttempts)) * 100)}% Rate`
                  : "Submitted"}
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{reportStats.completed}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: Incomplete */}
          <div
            className={`cv-kpi-card cv-card-red ${statusFilter === "Incomplete" ? "cv-card-selected-red" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Incomplete" ? "all" : "Incomplete"))}
            role="button"
            tabIndex={0}
            title="Filter incomplete / abandoned attempts"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INCOMPLETE</span>
              <span className="cv-kpi-chip cv-chip-red">Abandoned</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">{reportStats.incomplete}</div>
              <div className="cv-kpi-icon-box cv-box-red">
                <XCircle size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Highest Score */}
          <div className="cv-kpi-card ts-card-amber">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">HIGHEST SCORE</span>
              <span
                className="cv-kpi-chip"
                style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a" }}
              >
                Top Score
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value" style={{ color: "#d97706" }}>
                {Number(reportStats.highestScore).toFixed(2)}
              </div>
              <div className="cv-kpi-icon-box" style={{ background: "#fef3c7", color: "#d97706" }}>
                <Award size={20} />
              </div>
            </div>
          </div>

          {/* Card 5: Average Score */}
          <div className="cv-kpi-card cv-card-purple">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">AVERAGE SCORE</span>
              <span className="cv-kpi-chip cv-chip-purple">Batch Mean</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">
                {Number(reportStats.averageScore).toFixed(2)}
              </div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <TrendingUp size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Top 3 Leaderboard Podium Strip */}
        {!loading && topPerformers.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "12px",
              marginBottom: "16px",
            }}
          >
            {topPerformers.map((top) => {
              const r = Number(top.rank);
              const theme =
                r === 1
                  ? { bg: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)", border: "#fcd34d", badgeBg: "#f59e0b", text: "#92400e", label: "1st Place" }
                  : r === 2
                  ? { bg: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)", border: "#cbd5e1", badgeBg: "#64748b", text: "#1e293b", label: "2nd Place" }
                  : { bg: "linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)", border: "#fdba74", badgeBg: "#ea580c", text: "#9a3412", label: "3rd Place" };
              return (
                <div
                  key={`podium-${top.id}`}
                  onClick={() => openBreakdownModal(top)}
                  role="button"
                  tabIndex={0}
                  title="Click to view scorecard breakdown"
                  style={{
                    background: theme.bg,
                    border: `1px solid ${theme.border}`,
                    borderRadius: "10px",
                    padding: "12px 14px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    cursor: "pointer",
                    boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                    <div
                      style={{
                        width: "34px",
                        height: "34px",
                        borderRadius: "9px",
                        background: theme.badgeBg,
                        color: "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 800,
                        fontSize: "13px",
                        flexShrink: 0,
                      }}
                    >
                      #{r}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: theme.text, display: "flex", alignItems: "center", gap: "4px" }}>
                        <Trophy size={11} /> {theme.label}
                      </div>
                      <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {top.student_name}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontSize: "14px", fontWeight: 800, color: "#0f172a" }}>
                      {Number(top.score || 0).toFixed(2)}
                    </div>
                    <div style={{ fontSize: "11px", fontWeight: 600, color: "#475569" }}>
                      {Number(top.percentage || 0).toFixed(1)}% · {formatDuration(top.time_taken_seconds)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Student Reports Table Card */}
        <div className="cv-table-card">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 18px",
              borderBottom: "1px solid #f1f5f9",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
              <div>
                <h4 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                  Student Rankings &amp; Reports
                </h4>
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                  Showing <strong>{sortedReports.length}</strong> attempts (ties share rank, next uses count rank)
                </div>
              </div>

              <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "3px", borderRadius: "8px", gap: "2px" }}>
                {[
                  { key: "all", label: "All" },
                  { key: "Completed", label: "Completed" },
                  { key: "Incomplete", label: "Incomplete" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    style={{
                      border: "none",
                      borderRadius: "6px",
                      padding: "4px 10px",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      background: statusFilter === tab.key ? "#ffffff" : "transparent",
                      color: statusFilter === tab.key ? "#0f172a" : "#64748b",
                      boxShadow: statusFilter === tab.key ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "0 8px", height: "32px" }}>
                <ArrowUpDown size={13} color="#64748b" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  style={{ border: "none", background: "transparent", fontSize: "12px", fontWeight: 600, color: "#334155", outline: "none", cursor: "pointer" }}
                >
                  <option value="rank-asc">Sort: Rank (Top First)</option>
                  <option value="score-desc">Sort: Score (High to Low)</option>
                  <option value="fastest">Sort: Fastest Time</option>
                  <option value="latest">Sort: Latest Attempt</option>
                </select>
              </div>

              <div className="cv-search-container" style={{ maxWidth: "240px" }}>
                <Search size={14} className="cv-search-magnifier" />
                <input
                  type="text"
                  className="cv-search-control"
                  placeholder="Search student or phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="cv-search-clear"
                    onClick={() => setSearch("")}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <button
                type="button"
                className="cv-btn-secondary"
                onClick={handleExportReportsCSV}
                title="Export to CSV"
              >
                <Download size={13} />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="cv-table-responsive">
            <table className="cv-modern-table">
              <thead>
                <tr>
                  <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                  <th style={{ width: "38px" }}>
                    <input type="checkbox" className="cv-checkbox" />
                  </th>
                  <th style={{ width: "80px", textAlign: "center" }}>RANK</th>
                  <th style={{ width: "30%" }}>STUDENT DETAILS</th>
                  <th style={{ width: "14%" }}>STATUS</th>
                  <th style={{ width: "18%" }}>SCORE</th>
                  <th style={{ width: "18%" }}>DATE &amp; TIME</th>
                  <th style={{ width: "12%", textAlign: "right" }}>ACTION</th>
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
                      </div>
                    </td>
                  </tr>
                ) : sortedReports.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <Users size={32} className="cv-empty-icon" />
                        <h4>No Student Attempts Found</h4>
                        <p>No students have taken or completed this test paper yet.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  sortedReports.map((rep, idx) => {
                    const isCompleted = rep.status === "Completed";
                    const maxM = Number(rep.total_marks || selectedTestObj?.total_marks || 100);
                    const pct = rep.percentage !== undefined
                      ? Number(rep.percentage)
                      : maxM > 0 ? (Number(rep.score || 0) / maxM) * 100 : 0;
                    const barColor = pct >= 75 ? "#10b981" : pct >= 50 ? "#3b82f6" : pct > 0 ? "#f59e0b" : "#ef4444";
                    return (
                      <tr key={rep.id} className="cv-table-row">
                        <td
                          style={{
                            textAlign: "center",
                            fontWeight: 700,
                            color: "#64748b",
                            fontSize: "12px",
                          }}
                        >
                          {idx + 1}
                        </td>
                        <td>
                          <input type="checkbox" className="cv-checkbox" />
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {rep.rank ? (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                minWidth: "34px",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                fontSize: "12px",
                                fontWeight: 700,
                                backgroundColor:
                                  rep.rank === 1
                                    ? "#fef3c7"
                                    : rep.rank === 2
                                    ? "#e2e8f0"
                                    : rep.rank === 3
                                    ? "#ffedd5"
                                    : "#f1f5f9",
                                color:
                                  rep.rank === 1
                                    ? "#b45309"
                                    : rep.rank === 2
                                    ? "#334155"
                                    : rep.rank === 3
                                    ? "#c2410c"
                                    : "#475569",
                                border:
                                  rep.rank === 1
                                    ? "1px solid #fcd34d"
                                    : rep.rank === 2
                                    ? "1px solid #cbd5e1"
                                    : rep.rank === 3
                                    ? "1px solid #fdba74"
                                    : "1px solid #e2e8f0",
                              }}
                            >
                              #{rep.rank}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div
                              className="cv-avatar-badge"
                              style={{
                                backgroundColor: isCompleted ? "#ecfdf5" : "#fef2f2",
                                color: isCompleted ? "#047857" : "#b91c1c",
                                borderColor: isCompleted ? "#a7f3d0" : "#fecaca",
                                width: "30px",
                                height: "30px",
                                fontSize: "11px",
                                flexShrink: 0,
                              }}
                            >
                              {(rep.student_name || "S").charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>
                                {rep.student_name}
                              </div>
                              <div
                                style={{
                                  fontSize: "11.5px",
                                  color: "#64748b",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                }}
                              >
                                <span>{rep.student_phone || "—"}</span>
                                {rep.student_phone && (
                                  <a
                                    href={`https://wa.me/91${rep.student_phone.replace(/[^0-9]/g, "")}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ color: "#16a34a", display: "inline-flex" }}
                                    title="WhatsApp student"
                                  >
                                    <MessageSquare size={11} />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {isCompleted ? (
                            <span className="ts-report-status-completed">
                              <CheckCircle2 size={11} /> Completed
                            </span>
                          ) : (
                            <span className="ts-report-status-incomplete">
                              <XCircle size={11} /> Incomplete
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="ts-report-score-box" style={{ minWidth: "130px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
                              <span className="ts-report-score-val">
                                {Number(rep.score || 0).toFixed(2)} / {maxM.toFixed(0)}
                              </span>
                              <span
                                style={{
                                  fontSize: "11px",
                                  color: barColor,
                                  fontWeight: 700,
                                }}
                              >
                                {pct.toFixed(1)}%
                              </span>
                            </div>
                            <div style={{ width: "100%", height: "5px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden", marginTop: "4px" }}>
                              <div style={{ width: `${Math.min(100, Math.max(0, pct))}%`, height: "100%", background: barColor, borderRadius: "999px" }} />
                            </div>
                            {(rep.correct_count !== undefined || rep.incorrect_count !== undefined) && (
                              <div style={{ fontSize: "10.5px", color: "#64748b", marginTop: "3px", display: "flex", gap: "8px" }}>
                                <span style={{ color: "#059669", fontWeight: 600 }}>✓ {rep.correct_count || 0}</span>
                                <span style={{ color: "#dc2626", fontWeight: 600 }}>✗ {rep.incorrect_count || 0}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ fontSize: "12px", color: "#475569", whiteSpace: "nowrap" }}>
                          <div>
                            {formatReportDateTime(
                              rep.attempted_at || rep.attempt_date || rep.created_at
                            )}
                          </div>
                          {rep.time_taken_seconds > 0 && (
                            <div style={{ fontSize: "11px", color: "#64748b", display: "inline-flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                              <Clock size={11} /> {formatDuration(rep.time_taken_seconds)}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="cv-btn-secondary"
                            style={{ padding: "4px 8px", fontSize: "11.5px", height: "28px" }}
                            onClick={() => openBreakdownModal(rep)}
                            title="View performance breakdown"
                          >
                            <Eye size={12} />
                            <span>Breakdown</span>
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

        {/* Breakdown Scorecard Modal */}
        {showBreakdownModal && selectedReport && (
          <div className="cv-modal-backdrop" onClick={() => setShowBreakdownModal(false)}>
            <div
              className="cv-modal-dialog"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: "560px" }}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge cv-icon-badge-blue">
                    <BarChart2 size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">Student Scorecard Breakdown</h3>
                    <p className="cv-modal-subtitle">
                      {selectedReport.student_name} • {selectedReport.student_phone || "No phone"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowBreakdownModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="cv-modal-body">
                {/* Score Banner */}
                <div
                  style={{
                    background: selectedReport.status === "Completed" ? "#ecfdf5" : "#fef2f2",
                    border: `1px solid ${
                      selectedReport.status === "Completed" ? "#a7f3d0" : "#fecaca"
                    }`,
                    borderRadius: "10px",
                    padding: "16px",
                    textAlign: "center",
                    marginBottom: "16px",
                  }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      color: selectedReport.status === "Completed" ? "#047857" : "#b91c1c",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    Final Examination Result ({selectedReport.status})
                  </div>
                  <div
                    style={{
                      fontSize: "32px",
                      fontWeight: 800,
                      color: selectedReport.status === "Completed" ? "#065f46" : "#991b1b",
                      margin: "4px 0",
                    }}
                  >
                    {Number(selectedReport.score || 0).toFixed(2)}{" "}
                    <span style={{ fontSize: "16px", color: "#64748b", fontWeight: 500 }}>
                      / {Number(selectedReport.total_marks || selectedTestObj?.total_marks || 100).toFixed(2)}
                    </span>
                  </div>
                  <div
                    style={{
                      display: "inline-block",
                      background: "#ffffff",
                      padding: "3px 12px",
                      borderRadius: "9999px",
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#0f172a",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    Aggregate Score:{" "}
                    {selectedReport.percentage !== undefined
                      ? Number(selectedReport.percentage).toFixed(1)
                      : "0.0"}
                    %
                  </div>
                </div>

                {/* Detailed Metrics Grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "10px",
                    marginBottom: "14px",
                  }}
                >
                  <div
                    style={{
                      background: "#f8fafc",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                      Test Paper
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>
                      {selectedTestObj?.title || "Mock Test"}
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#f8fafc",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                      Attempt Date
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>
                      {formatReportDateTime(
                        selectedReport.attempted_at ||
                          selectedReport.attempt_date ||
                          selectedReport.created_at
                      )}
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#f8fafc",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                      Time Taken
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>
                      {selectedReport.time_taken_seconds
                        ? `${Math.floor(selectedReport.time_taken_seconds / 60)} mins ${selectedReport.time_taken_seconds % 60}s`
                        : `${selectedReport.time_taken_minutes || 0} mins`} / {selectedTestObj?.duration_minutes || 60} mins
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#f8fafc",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                      Student Contact
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>
                      {selectedReport.student_phone || "No phone registered"}
                    </div>
                  </div>
                </div>

                {/* Accuracy & Question Breakdown Grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "8px",
                    marginBottom: "14px",
                  }}
                >
                  <div
                    style={{
                      background: "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      padding: "10px",
                      borderRadius: "8px",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#166534" }}>CORRECT</div>
                    <div style={{ fontSize: "16px", fontWeight: 800, color: "#15803d", marginTop: "2px" }}>
                      {selectedReport.correct_count ?? 0}
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      padding: "10px",
                      borderRadius: "8px",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#991b1b" }}>INCORRECT</div>
                    <div style={{ fontSize: "16px", fontWeight: 800, color: "#b91c1c", marginTop: "2px" }}>
                      {selectedReport.incorrect_count ?? 0}
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      padding: "10px",
                      borderRadius: "8px",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748b" }}>UNATTEMPTED</div>
                    <div style={{ fontSize: "16px", fontWeight: 800, color: "#475569", marginTop: "2px" }}>
                      {selectedReport.unattempted_count ?? 0}
                    </div>
                  </div>
                </div>

                {selectedReport.student_phone && (
                  <a
                    href={`https://wa.me/91${selectedReport.student_phone.replace(
                      /[^0-9]/g,
                      ""
                    )}?text=${encodeURIComponent(
                      `Hello ${selectedReport.student_name}, your score for ${
                        selectedTestObj?.title || "Test"
                      } is ${Number(selectedReport.score || 0).toFixed(2)} / ${
                        selectedReport.total_marks || selectedTestObj?.total_marks || 100
                      }.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cv-btn-secondary"
                    style={{
                      width: "100%",
                      justifyContent: "center",
                      textDecoration: "none",
                      color: "#047857",
                      borderColor: "#a7f3d0",
                      background: "#f0fdf4",
                    }}
                  >
                    <Send size={14} /> Send Result via WhatsApp
                  </a>
                )}
              </div>

              <div className="cv-modal-footer">
                <button
                  type="button"
                  className="cv-btn-modal-cancel"
                  onClick={() => setShowBreakdownModal(false)}
                >
                  Close Scorecard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default TestReportsPage;
