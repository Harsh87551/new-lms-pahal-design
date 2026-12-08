import React, { useState, useEffect, useMemo, useCallback } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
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
  Trash2,
  ClipboardCheck,
  FileText,
  ExternalLink,
} from "lucide-react";
import { lmsAPI, getBackendOrigin } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm } from "../utils/sweetalert";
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
  const [sortBy, setSortBy] = useState("rank-asc");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const pageSize = 10;

  // Breakdown Scorecard Modal
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  // Creative Evaluation Modal
  const [showEvalModal, setShowEvalModal] = useState(false);
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalSaving, setEvalSaving] = useState(false);
  const [evalSubmission, setEvalSubmission] = useState(null);
  const [evalInputs, setEvalInputs] = useState({});
  const [evaluatorName, setEvaluatorName] = useState("");

  const resolveUploadUrl = (url) => {
    if (!url || typeof url !== "string") return "";
    if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) return url;
    const cleanPath = url.startsWith("/") ? url : `/${url}`;
    return `${getBackendOrigin()}${cleanPath}`;
  };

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
        const ra = a.rank && Number(a.score) > 0 ? Number(a.rank) : 999999;
        const rb = b.rank && Number(b.score) > 0 ? Number(b.rank) : 999999;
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

  const totalPages = Math.max(1, Math.ceil(sortedReports.length / pageSize));
  const paginatedReports = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedReports.slice(start, start + pageSize);
  }, [sortedReports, page]);

  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [activeTestId, debouncedSearch, statusFilter, sortBy]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    const visibleIds = paginatedReports.map((r) => r.id);
    if (visibleIds.length === 0) return;
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to delete ${selectedIds.length} selected attempt report(s)? Ranks will be recalculated automatically.`,
      {
        title: "Confirm Delete",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    setBulkDeleting(true);
    try {
      try {
        await lmsAPI.bulkDeleteTestReports(selectedIds);
      } catch (bulkErr) {
        if (bulkErr?.response?.status === 404) {
          await Promise.all(selectedIds.map((id) => lmsAPI.deleteTestReport(id)));
        } else {
          throw bulkErr;
        }
      }
      showToast("success", `Deleted ${selectedIds.length} attempt report(s) and updated ranks.`);
      setSelectedIds([]);
      fetchReports();
    } catch (err) {
      console.error("Bulk delete test reports error:", err);
      showToast("error", err?.response?.data?.message || "Failed to delete selected reports.");
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDeleteSingle = async (rep) => {
    const confirmed = await showConfirm(
      `Delete attempt report for "${rep.student_name || "Student"}"? Ranks will be recalculated automatically.`,
      {
        title: "Confirm Delete",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await lmsAPI.deleteTestReport(rep.id);
      showToast("success", `Deleted attempt report for ${rep.student_name || "student"}.`);
      setSelectedIds((prev) => prev.filter((id) => id !== rep.id));
      fetchReports();
    } catch (err) {
      console.error("Delete test report error:", err);
      showToast("error", err?.response?.data?.message || "Failed to delete attempt report.");
    }
  };

  const topPerformers = useMemo(() => {
    return [...reports]
      .filter((r) => r.status === "Completed" && r.rank && Number(r.score) > 0)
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

  // Open Creative Evaluation Modal
  const openEvalModal = async (rep) => {
    setShowEvalModal(true);
    setEvalLoading(true);
    setEvalSubmission(null);
    setEvalInputs({});
    try {
      const res = await lmsAPI.getAttemptSubmission(rep.id);
      if (res.data?.success && res.data.submission) {
        const sub = res.data.submission;
        setEvalSubmission(sub);
        const initInputs = {};
        (sub.questions || []).forEach((q) => {
          if (q.is_creative) {
            initInputs[q.id] = {
              marks: q.awarded_marks !== "" && q.awarded_marks !== undefined ? String(q.awarded_marks) : "",
              feedback: q.faculty_feedback || "",
            };
          }
        });
        setEvalInputs(initInputs);
        setEvaluatorName(sub.evaluated_by || sub.creative_faculty_name || "");
      } else {
        showToast("error", "Could not load student submission.");
        setShowEvalModal(false);
      }
    } catch (err) {
      console.error("Failed to load submission for evaluation:", err);
      showToast("error", err.response?.data?.message || "Failed to load student submission.");
      setShowEvalModal(false);
    } finally {
      setEvalLoading(false);
    }
  };

  const handleEvalSubmit = async (e) => {
    e.preventDefault();
    if (!evalSubmission) return;
    setEvalSaving(true);
    try {
      const res = await lmsAPI.evaluateAttemptSubmission(evalSubmission.id, {
        marks_by_question: evalInputs,
        evaluated_by: evaluatorName,
      });
      if (res.data?.success) {
        showToast("success", res.data.message || "Creative evaluation submitted!");
        setShowEvalModal(false);
        fetchReports(false);
      } else {
        showToast("error", res.data?.message || "Failed to save evaluation.");
      }
    } catch (err) {
      console.error("Evaluation submit error:", err);
      showToast("error", err.response?.data?.message || "Failed to submit marks.");
    } finally {
      setEvalSaving(false);
    }
  };

  // Header Actions (Clean: Refresh + Single Export CSV; no duplicate Back/CSV/Question Bank)
  const headerActions = (
    <div className="cv-header-actions">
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
        className="cv-btn-primary"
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
      title="Test Results"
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
            <Select
              options={tests.map((t) => ({
                value: String(t.id),
                label: `#${t.id} - ${t.title} (${t.subject_name || "General"})`,
              }))}
              value={(() => {
                const match = tests.find((t) => String(t.id) === String(activeTestId));
                return match
                  ? {
                      value: String(match.id),
                      label: `#${match.id} - ${match.title} (${match.subject_name || "General"})`,
                    }
                  : null;
              })()}
              onChange={(opt) => opt && handleSwitchTest(opt.value)}
              isSearchable
              styles={{
                ...standard38SelectStyles,
                control: (base, state) => ({
                  ...standard38SelectStyles.control(base, state),
                  minWidth: "260px",
                }),
              }}
            />
          </div>
        </div>


        {/* Top 3 Leaderboard Podium */}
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
                    padding: "12px 16px",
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
                  Showing <strong>{sortedReports.length}</strong> attempts • 1224 Competition Ranking
                </div>
              </div>

            </div>

            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "0 8px", height: "32px" }}>
                <ArrowUpDown size={13} color="#64748b" />
                <Select
                  options={[
                    { value: "rank-asc", label: "Sort: Rank (Top First)" },
                    { value: "score-desc", label: "Sort: Score (High to Low)" },
                    { value: "fastest", label: "Sort: Fastest Time" },
                    { value: "latest", label: "Sort: Latest Attempt" },
                  ]}
                  value={{
                    value: sortBy,
                    label:
                      sortBy === "score-desc"
                        ? "Sort: Score (High to Low)"
                        : sortBy === "fastest"
                          ? "Sort: Fastest Time"
                          : sortBy === "latest"
                            ? "Sort: Latest Attempt"
                            : "Sort: Rank (Top First)",
                  }}
                  onChange={(opt) => setSortBy(opt?.value || "rank-asc")}
                  isSearchable={false}
                  styles={{
                    ...standard38SelectStyles,
                    control: (base, state) => ({
                      ...standard38SelectStyles.control(base, state),
                      minHeight: "32px",
                      height: "32px",
                      minWidth: "185px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                    }),
                  }}
                />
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
            </div>
          </div>

          {/* Bulk Action Bar */}
          {selectedIds.length > 0 && (
            <div className="cv-bulk-banner" style={{ margin: "12px 18px 12px" }}>
              <div className="cv-bulk-info">
                <span className="cv-bulk-pill">{selectedIds.length}</span>
                <span>Attempt(s) selected</span>
              </div>
              <div className="cv-bulk-buttons">
                <button
                  type="button"
                  className="cv-btn-bulk cv-btn-bulk-delete"
                  onClick={handleBulkDelete}
                  disabled={bulkDeleting}
                >
                  <Trash2 size={14} /> {bulkDeleting ? "Deleting..." : "Delete Selected"}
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

          <div className="cv-table-responsive">
            <table className="cv-modern-table">
              <thead>
                <tr>
                  <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                  <th style={{ width: "38px", textAlign: "center" }}>
                    <input
                      type="checkbox"
                      className="cv-checkbox"
                      checked={
                        paginatedReports.length > 0 &&
                        paginatedReports.every((r) => selectedIds.includes(r.id))
                      }
                      onChange={toggleSelectAll}
                      title="Select all visible attempts"
                    />
                  </th>
                  <th style={{ width: "80px", textAlign: "center" }}>RANK</th>
                  <th style={{ width: "30%", textAlign: "left" }}>STUDENT DETAILS</th>
                  <th style={{ width: "14%", textAlign: "center" }}>STATUS</th>
                  <th style={{ width: "18%", textAlign: "left" }}>SCORE</th>
                  <th style={{ width: "18%", textAlign: "left" }}>DATE &amp; TIME</th>
                  <th style={{ width: "12%", textAlign: "center" }}>ACTION</th>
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
                ) : paginatedReports.length === 0 ? (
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
                  paginatedReports.map((rep, idx) => {
                    const isCompleted = rep.status === "Completed";
                    const maxM = Number(rep.total_marks || selectedTestObj?.total_marks || 100);
                    const pct = rep.percentage !== undefined
                      ? Number(rep.percentage)
                      : maxM > 0 ? (Number(rep.score || 0) / maxM) * 100 : 0;
                    const barColor = pct >= 75 ? "#10b981" : pct >= 50 ? "#3b82f6" : pct > 0 ? "#f59e0b" : "#ef4444";
                    const rowSn = (page - 1) * pageSize + idx + 1;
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
                          {rowSn}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="checkbox"
                            className="cv-checkbox"
                            checked={selectedIds.includes(rep.id)}
                            onChange={() => toggleSelect(rep.id)}
                          />
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {rep.rank && Number(rep.score) > 0 ? (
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
                        <td style={{ textAlign: "center" }}>
                          {rep.status === "Pending Evaluation" ? (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 9px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: 700,
                                background: "#fef3c7",
                                color: "#b45309",
                                border: "1px solid #fde68a",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <Clock size={11} /> Pending Evaluation
                            </span>
                          ) : isCompleted ? (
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
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            {(rep.status === "Pending Evaluation" ||
                              Number(selectedTestObj?.test_type) === 1 ||
                              Number(selectedTestObj?.test_type) === 2 ||
                              rep.evaluated_by) && (
                              <button
                                type="button"
                                className="cv-btn-primary"
                                style={{
                                  padding: "4px 10px",
                                  fontSize: "11.5px",
                                  height: "28px",
                                  background: rep.status === "Pending Evaluation" ? "#d97706" : "#2563eb",
                                }}
                                onClick={() => openEvalModal(rep)}
                                title="Check uploaded sheets & assign Creative marks"
                              >
                                <ClipboardCheck size={12} />
                                <span>{rep.status === "Pending Evaluation" ? "Evaluate" : "Re-check"}</span>
                              </button>
                            )}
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
                            <button
                              type="button"
                              className="cv-action-btn cv-action-delete"
                              onClick={() => handleDeleteSingle(rep)}
                              title="Delete attempt report"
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

          {!loading && sortedReports.length > pageSize && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 18px",
                borderTop: "1px solid #f1f5f9",
                fontSize: "12px",
                color: "#64748b",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <span>
                Showing <strong>{(page - 1) * pageSize + 1}</strong>–
                <strong>{Math.min(page * pageSize, sortedReports.length)}</strong> of{" "}
                <strong>{sortedReports.length}</strong> attempts
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <button
                  type="button"
                  className="cv-btn-secondary"
                  style={{ padding: "4px 10px", height: "28px", fontSize: "12px" }}
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    style={{
                      minWidth: "28px",
                      height: "28px",
                      borderRadius: "6px",
                      border: p === page ? "1px solid #2563eb" : "1px solid #e2e8f0",
                      background: p === page ? "#2563eb" : "#ffffff",
                      color: p === page ? "#ffffff" : "#334155",
                      fontWeight: 600,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  className="cv-btn-secondary"
                  style={{ padding: "4px 10px", height: "28px", fontSize: "12px" }}
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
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
                    border: `1px solid ${selectedReport.status === "Completed" ? "#a7f3d0" : "#fecaca"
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
                      `Hello ${selectedReport.student_name}, your score for ${selectedTestObj?.title || "Test"
                      } is ${Number(selectedReport.score || 0).toFixed(2)} / ${selectedReport.total_marks || selectedTestObj?.total_marks || 100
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

        {/* Creative Evaluation Modal */}
        {showEvalModal && (
          <div className="cv-modal-overlay" style={{ zIndex: 1100 }}>
            <div className="cv-modal-content" style={{ maxWidth: "860px", width: "95%", maxHeight: "90vh", display: "flex", flexDirection: "column" }}>
              <div className="cv-modal-header">
                <div>
                  <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>
                    Faculty Creative Evaluation
                  </h3>
                  {evalSubmission && (
                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                      Student: <strong>{evalSubmission.student_name}</strong> · Test: <strong>{evalSubmission.test_title}</strong>
                      {evalSubmission.creative_faculty_name && (
                        <> · Assigned Faculty: <strong>{evalSubmission.creative_faculty_name}</strong></>
                      )}
                    </div>
                  )}
                </div>
                <button type="button" className="cv-modal-close" onClick={() => setShowEvalModal(false)}>
                  <X size={18} />
                </button>
              </div>

              {evalLoading ? (
                <div style={{ padding: "40px", textAlign: "center", color: "#64748b", fontSize: "13.5px" }}>
                  Loading student sheets and responses...
                </div>
              ) : evalSubmission ? (
                <form onSubmit={handleEvalSubmit} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
                  <div className="cv-modal-body" style={{ overflowY: "auto", flex: 1, padding: "16px 20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                    {/* Score Summary Strip */}
                    {(() => {
                      const creativeSum = Object.values(evalInputs).reduce(
                        (sum, item) => sum + (Number(item?.marks) || 0),
                        0
                      );
                      const nonCreative = Number(evalSubmission.non_creative_score || 0);
                      const projectedTotal = Number((nonCreative + creativeSum).toFixed(2));
                      return (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                            gap: "10px",
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            padding: "12px 14px",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>NON-CREATIVE (AUTO)</div>
                            <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>{nonCreative.toFixed(2)}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>CREATIVE MARKS</div>
                            <div style={{ fontSize: "16px", fontWeight: 800, color: "#d97706" }}>{creativeSum.toFixed(2)}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>PROJECTED TOTAL</div>
                            <div style={{ fontSize: "16px", fontWeight: 800, color: "#059669" }}>
                              {projectedTotal} / {evalSubmission.total_marks}
                            </div>
                          </div>
                          <div>
                            <label style={{ display: "block", fontSize: "11px", fontWeight: 600, color: "#64748b", marginBottom: "3px" }}>
                              EVALUATOR / FACULTY NAME
                            </label>
                            <input
                              type="text"
                              className="cv-input"
                              style={{ height: "30px", fontSize: "12px", padding: "4px 8px" }}
                              placeholder="Faculty Name"
                              value={evaluatorName}
                              onChange={(e) => setEvaluatorName(e.target.value)}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Creative Questions List */}
                    {(evalSubmission.questions || []).filter((q) => q.is_creative).length === 0 ? (
                      <div style={{ padding: "24px", textAlign: "center", color: "#64748b", background: "#f8fafc", borderRadius: "8px" }}>
                        No Creative questions found in this test.
                      </div>
                    ) : (
                      (evalSubmission.questions || [])
                        .filter((q) => q.is_creative)
                        .map((q) => {
                          const ans = q.student_answer && typeof q.student_answer === "object" ? q.student_answer : null;
                          const subpartsObj = ans?.subparts && typeof ans.subparts === "object" ? ans.subparts : {};
                          const subpartKeys = Object.keys(subpartsObj).sort((a, b) => Number(a) - Number(b));
                          const currentInput = evalInputs[q.id] || { marks: "", feedback: "" };

                          return (
                            <div
                              key={q.id}
                              style={{
                                border: "1px solid #e2e8f0",
                                borderRadius: "10px",
                                padding: "14px 16px",
                                background: "#ffffff",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "10px" }}>
                                <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#1e293b" }}>
                                  Question #{q.number} · <span style={{ color: "#2563eb" }}>{q.section_name}</span>
                                </div>
                                <span
                                  style={{
                                    fontSize: "11.5px",
                                    fontWeight: 700,
                                    padding: "2px 8px",
                                    borderRadius: "6px",
                                    background: "#eff6ff",
                                    color: "#1d4ed8",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  Max Marks: {q.max_marks}
                                </span>
                              </div>

                              <div
                                style={{
                                  fontSize: "13px",
                                  color: "#334155",
                                  background: "#f8fafc",
                                  padding: "10px 12px",
                                  borderRadius: "8px",
                                  marginBottom: "12px",
                                  lineHeight: 1.5,
                                }}
                                dangerouslySetInnerHTML={{ __html: q.question_text || "" }}
                              />

                              {/* Student Text / Rationale */}
                              {ans?.text && (
                                <div style={{ marginBottom: "10px", padding: "10px 12px", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px" }}>
                                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#166534", marginBottom: "4px" }}>
                                    Student Design Notes / Rationale:
                                  </div>
                                  <div style={{ fontSize: "12.5px", color: "#14532d", whiteSpace: "pre-wrap" }}>{ans.text}</div>
                                </div>
                              )}

                              {/* Student Sub-part Uploads */}
                              {subpartKeys.length > 0 ? (
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "10px", marginBottom: "12px" }}>
                                  {subpartKeys.map((spIdx) => {
                                    const sp = subpartsObj[spIdx] || {};
                                    const fileUrl = resolveUploadUrl(sp.fileData);
                                    const isPdf =
                                      String(sp.fileType || "").includes("pdf") ||
                                      String(sp.fileName || "").toLowerCase().endsWith(".pdf") ||
                                      fileUrl.toLowerCase().endsWith(".pdf");

                                    return (
                                      <div
                                        key={spIdx}
                                        style={{
                                          border: "1px solid #cbd5e1",
                                          borderRadius: "8px",
                                          padding: "10px",
                                          background: "#f8fafc",
                                          display: "flex",
                                          flexDirection: "column",
                                          gap: "6px",
                                        }}
                                      >
                                        <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#334155" }}>
                                          Sub-part {Number(spIdx) + 1}
                                        </div>
                                        {fileUrl ? (
                                          isPdf ? (
                                            <a
                                              href={fileUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "6px",
                                                padding: "8px 10px",
                                                background: "#eff6ff",
                                                border: "1px solid #bfdbfe",
                                                borderRadius: "6px",
                                                color: "#1d4ed8",
                                                fontSize: "12px",
                                                fontWeight: 600,
                                                textDecoration: "none",
                                              }}
                                            >
                                              <FileText size={14} />
                                              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                {sp.fileName || "View Uploaded PDF"}
                                              </span>
                                              <ExternalLink size={12} />
                                            </a>
                                          ) : (
                                            <div>
                                              <a href={fileUrl} target="_blank" rel="noopener noreferrer" title="Click to view full size">
                                                <img
                                                  src={fileUrl}
                                                  alt={sp.fileName || `Sub-part ${Number(spIdx) + 1}`}
                                                  style={{
                                                    width: "100%",
                                                    maxHeight: "150px",
                                                    objectFit: "contain",
                                                    borderRadius: "6px",
                                                    border: "1px solid #e2e8f0",
                                                    background: "#fff",
                                                  }}
                                                />
                                              </a>
                                            </div>
                                          )
                                        ) : (
                                          <div style={{ fontSize: "11.5px", color: "#94a3b8", fontStyle: "italic" }}>No file uploaded</div>
                                        )}
                                        {sp.note && (
                                          <div style={{ fontSize: "11.5px", color: "#475569", background: "#fff", padding: "6px 8px", borderRadius: "5px", border: "1px solid #e2e8f0" }}>
                                            <strong>Note:</strong> {sp.note}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : ans?.image ? (
                                <div style={{ marginBottom: "12px" }}>
                                  <a href={resolveUploadUrl(ans.image)} target="_blank" rel="noopener noreferrer">
                                    <img
                                      src={resolveUploadUrl(ans.image)}
                                      alt="Student Answer"
                                      style={{ maxWidth: "280px", maxHeight: "180px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                                    />
                                  </a>
                                </div>
                              ) : !ans?.text ? (
                                <div style={{ fontSize: "12px", color: "#94a3b8", fontStyle: "italic", marginBottom: "10px" }}>
                                  Student did not submit an answer for this question.
                                </div>
                              ) : null}

                              {/* Faculty Marks & Feedback Inputs */}
                              <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: "12px", alignItems: "end", paddingTop: "10px", borderTop: "1px dashed #e2e8f0" }}>
                                <div>
                                  <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                                    Marks Awarded (0 - {q.max_marks})
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    max={q.max_marks}
                                    step="0.5"
                                    required
                                    className="cv-input"
                                    style={{ height: "36px", fontWeight: 700 }}
                                    placeholder={`0 - ${q.max_marks}`}
                                    value={currentInput.marks}
                                    onChange={(e) =>
                                      setEvalInputs((prev) => ({
                                        ...prev,
                                        [q.id]: { ...currentInput, marks: e.target.value },
                                      }))
                                    }
                                  />
                                </div>
                                <div>
                                  <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                                    Faculty Feedback / Remarks (Optional)
                                  </label>
                                  <input
                                    type="text"
                                    className="cv-input"
                                    style={{ height: "36px" }}
                                    placeholder="e.g., Good perspective & proportion; work on shading"
                                    value={currentInput.feedback}
                                    onChange={(e) =>
                                      setEvalInputs((prev) => ({
                                        ...prev,
                                        [q.id]: { ...currentInput, feedback: e.target.value },
                                      }))
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })
                    )}
                  </div>

                  <div className="cv-modal-footer">
                    <button type="button" className="cv-btn-modal-cancel" onClick={() => setShowEvalModal(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="cv-btn-primary" disabled={evalSaving}>
                      <ClipboardCheck size={14} />
                      <span>{evalSaving ? "Publishing..." : "Submit Marks & Publish Result"}</span>
                    </button>
                  </div>
                </form>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default TestReportsPage;
