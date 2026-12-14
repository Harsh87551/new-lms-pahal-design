import React, { useEffect, useMemo, useState } from "react";
import Header from "../components/Header";
import API, { getBackendOrigin, resolveRichMediaUrls } from "../services/api";

const resolveAttachmentUrl = (url) => {
  if (!url || typeof url !== "string") return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) return url;
  const clean = url.startsWith("/") ? url : `/${url}`;
  return `${getBackendOrigin()}${clean}`;
};
import {
  FileCheck,
  Award,
  CheckCircle2,
  XCircle,
  Trophy,
  Search,
  Eye,
  Clock,
  X,
  BarChart3,
  RefreshCw,
  Sparkles,
  TrendingUp,
  LayoutGrid,
  List,
  Calendar,
  Layers,
  Check,
  MinusCircle,
  HelpCircle,
  ArrowUpDown,
  BookOpen,
} from "lucide-react";
import "./ResultsPage.css";

const ResultsPage = () => {
  const [attempts, setAttempts] = useState([]);
  const [summary, setSummary] = useState({
    totalAttempted: 0,
    completedCount: 0,
    incompleteCount: 0,
    bestRank: null,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'Completed' | 'Incomplete'
  const [testFilter, setTestFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest"); // 'newest' | 'oldest' | 'score-high' | 'score-low' | 'rank'
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("table"); // 'table' | 'grid'
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Scorecard breakdown modal
  const [selectedReport, setSelectedReport] = useState(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);

  const fetchMyReports = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await API.get("/tests/my-reports");
      if (res.data?.success) {
        const list = Array.isArray(res.data.attempts) ? res.data.attempts : [];
        setAttempts(list);
        if (res.data.myReportsSummary) {
          setSummary(res.data.myReportsSummary);
        } else {
          const completed = list.filter((a) => a.status === "Completed");
          const ranks = completed
            .map((a) => Number(a.rank))
            .filter((r) => Number.isFinite(r) && r > 0);
          setSummary({
            totalAttempted: list.length,
            completedCount: completed.length,
            incompleteCount: list.length - completed.length,
            bestRank: ranks.length > 0 ? Math.min(...ranks) : null,
          });
        }
      }
    } catch (err) {
      console.error("My Reports fetch error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMyReports();
  }, []);

  // Distinct tests for dropdown filter
  const distinctTests = useMemo(() => {
    const map = new Map();
    attempts.forEach((a) => {
      if (a.test_id && !map.has(String(a.test_id))) {
        map.set(String(a.test_id), a.test_title || `Test #${a.test_id}`);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [attempts]);

  // Overall performance metrics
  const performanceInsights = useMemo(() => {
    const completed = attempts.filter((a) => a.status === "Completed");
    if (completed.length === 0) {
      return { avgScore: 0, avgPct: 0, totalMarksScored: 0, totalMaxMarks: 0 };
    }
    let totalScored = 0;
    let totalMax = 0;
    let totalPct = 0;

    completed.forEach((a) => {
      const s = Number(a.score || 0);
      const m = Number(a.total_marks || 100);
      const p = a.percentage !== null && a.percentage !== undefined ? Number(a.percentage) : m > 0 ? (s / m) * 100 : 0;
      totalScored += s;
      totalMax += m;
      totalPct += p;
    });

    return {
      avgScore: (totalScored / completed.length).toFixed(1),
      avgPct: (totalPct / completed.length).toFixed(1),
      totalMarksScored: totalScored.toFixed(1),
      totalMaxMarks: totalMax.toFixed(0),
    };
  }, [attempts]);

  // Filter & sort attempts
  const filteredAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = attempts.filter((a) => {
      if (statusFilter === "Completed" && a.status !== "Completed") return false;
      if (statusFilter === "Incomplete" && a.status === "Completed") return false;
      if (testFilter !== "all" && String(a.test_id) !== String(testFilter)) return false;
      if (q) {
        const title = (a.test_title || "").toLowerCase();
        const course = (a.course_name || "").toLowerCase();
        const batch = (a.batch_name || "").toLowerCase();
        if (!title.includes(q) && !course.includes(q) && !batch.includes(q)) return false;
      }
      return true;
    });

    // Sorting
    return result.sort((a, b) => {
      if (sortOrder === "newest") {
        return new Date(b.attempted_at || 0) - new Date(a.attempted_at || 0);
      }
      if (sortOrder === "oldest") {
        return new Date(a.attempted_at || 0) - new Date(b.attempted_at || 0);
      }
      if (sortOrder === "score-high") {
        return Number(b.score || 0) - Number(a.score || 0);
      }
      if (sortOrder === "score-low") {
        return Number(a.score || 0) - Number(b.score || 0);
      }
      if (sortOrder === "rank") {
        const rankA = a.rank ? Number(a.rank) : 999999;
        const rankB = b.rank ? Number(b.rank) : 999999;
        return rankA - rankB;
      }
      return 0;
    });
  }, [attempts, statusFilter, testFilter, search, sortOrder]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, testFilter, search, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredAttempts.length / pageSize));
  const paginatedAttempts = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredAttempts.slice(start, start + pageSize);
  }, [filteredAttempts, page]);

  const handleViewBreakdown = async (attempt) => {
    if (attempt?.status === "Pending Evaluation" || attempt?.is_pending_evaluation) {
      return;
    }
    setBreakdownLoading(true);
    try {
      const res = await API.get(`/tests/attempt/${attempt.id}`);
      if (res.data?.success && res.data.report) {
        if (res.data.report.is_pending_evaluation || res.data.report.status === "Pending Evaluation") {
          return;
        }
        setSelectedReport({
          ...res.data.report,
          rank: attempt.rank,
          total_candidates: attempt.total_candidates,
        });
      }
    } catch (err) {
      console.error("Failed to load attempt breakdown:", err);
    } finally {
      setBreakdownLoading(false);
    }
  };

  const formatDuration = (secs) => {
    const s = Math.max(0, Number(secs || 0));
    if (!s) return "—";
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  };

  const getProgressColor = (pct) => {
    if (pct >= 75) return "var(--success, #059669)";
    if (pct >= 50) return "var(--primary, #4338ca)";
    if (pct >= 35) return "var(--warning, #d97706)";
    return "var(--danger, #dc2626)";
  };

  return (
    <>
      <Header
        title="My Reports & My Rankings"
        subtitle="Track your attempted tests, completion status, scores, and competition rank per test"
      />

      <div className="page-body">
        {/* ================= 1. PAGE HERO / SCOPE BANNER ================= */}
        <div className="results-hero-banner">
          <div className="results-hero-left">
            <div className="results-hero-icon-box">
              <Trophy size={24} />
            </div>
            <div>
              <h2 className="results-hero-title">Performance &amp; Competition Rankings</h2>
              <p className="results-hero-desc">
                Evaluate your test scores, completion metrics, and competitive standing across peers
              </p>
            </div>
          </div>
          <div className="results-hero-right">
            <button
              type="button"
              className={`results-refresh-btn ${refreshing ? "spinning" : ""}`}
              onClick={() => fetchMyReports(true)}
              disabled={refreshing}
              title="Refresh results and ranks"
            >
              <RefreshCw size={15} />
              <span>{refreshing ? "Updating..." : "Refresh Rankings"}</span>
            </button>
          </div>
        </div>

        {/* ================= 2. KPI METRIC CARDS ================= */}
        <div className="results-kpi-grid">
          {/* Card 1: Total Attempted */}
          <div
            className={`results-kpi-card ${statusFilter === "all" ? "active-filter" : ""}`}
            onClick={() => setStatusFilter("all")}
            role="button"
            tabIndex={0}
          >
            <div className="results-kpi-header">
              <span className="results-kpi-label">Total Attempted</span>
              <div className="results-kpi-icon-wrap results-kpi-icon-blue">
                <BarChart3 size={19} />
              </div>
            </div>
            <div className="results-kpi-val">
              {summary.totalAttempted}
              <span className="results-kpi-badge" style={{ background: "#eff6ff", color: "#2563eb" }}>
                Tests
              </span>
            </div>
            <div className="results-kpi-sub">All test attempts logged</div>
          </div>

          {/* Card 2: Completed Attempts */}
          <div
            className={`results-kpi-card ${statusFilter === "Completed" ? "active-filter" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Completed" ? "all" : "Completed"))}
            role="button"
            tabIndex={0}
          >
            <div className="results-kpi-header">
              <span className="results-kpi-label">Completed Attempts</span>
              <div className="results-kpi-icon-wrap results-kpi-icon-green">
                <CheckCircle2 size={19} />
              </div>
            </div>
            <div className="results-kpi-val" style={{ color: "var(--success, #059669)" }}>
              {summary.completedCount}
              <span className="results-kpi-badge" style={{ background: "#ecfdf5", color: "#059669" }}>
                Evaluated
              </span>
            </div>
            <div className="results-kpi-sub">Submitted &amp; scored</div>
          </div>

          {/* Card 3: Incomplete Attempts */}
          <div
            className={`results-kpi-card ${statusFilter === "Incomplete" ? "active-filter" : ""}`}
            onClick={() => setStatusFilter((prev) => (prev === "Incomplete" ? "all" : "Incomplete"))}
            role="button"
            tabIndex={0}
          >
            <div className="results-kpi-header">
              <span className="results-kpi-label">Incomplete Attempts</span>
              <div className="results-kpi-icon-wrap results-kpi-icon-amber">
                <Clock size={19} />
              </div>
            </div>
            <div className="results-kpi-val" style={{ color: summary.incompleteCount > 0 ? "var(--warning, #d97706)" : "var(--text-main)" }}>
              {summary.incompleteCount}
              <span className="results-kpi-badge" style={{ background: "#fffbeb", color: "#d97706" }}>
                Unfinished
              </span>
            </div>
            <div className="results-kpi-sub">Left mid-way or timed out</div>
          </div>

          {/* Card 4: Best Competition Rank */}
          <div className="results-kpi-card" style={{ cursor: "default" }}>
            <div className="results-kpi-header">
              <span className="results-kpi-label">Best Rank Achieved</span>
              <div className="results-kpi-icon-wrap results-kpi-icon-gold">
                <Trophy size={19} />
              </div>
            </div>
            <div className="results-kpi-val" style={{ color: "var(--warning, #d97706)" }}>
              {summary.bestRank ? (
                <>
                  #{summary.bestRank}
                  <span className="results-kpi-badge" style={{ background: "#fef3c7", color: "#b45309" }}>
                    Top Standing
                  </span>
                </>
              ) : (
                "—"
              )}
            </div>
            <div className="results-kpi-sub">
              {summary.bestRank ? "Best batch ranking attained" : "Awaiting first graded attempt"}
            </div>
          </div>
        </div>

        {/* ================= 3. PERFORMANCE SUMMARY STRIP ================= */}
        {summary.completedCount > 0 && (
          <div className="results-summary-strip">
            <div className="results-strip-item">
              <div className="results-strip-icon">
                <TrendingUp size={16} />
              </div>
              <div>
                <div className="results-strip-label">Average Score</div>
                <div className="results-strip-val">{performanceInsights.avgPct}%</div>
              </div>
            </div>

            <div className="results-strip-divider" />

            <div className="results-strip-item">
              <div className="results-strip-icon">
                <Award size={16} />
              </div>
              <div>
                <div className="results-strip-label">Total Marks Scored</div>
                <div className="results-strip-val">
                  {performanceInsights.totalMarksScored} <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>/ {performanceInsights.totalMaxMarks}</span>
                </div>
              </div>
            </div>

            <div className="results-strip-divider" />

            <div className="results-strip-item">
              <div className="results-strip-icon">
                <Sparkles size={16} />
              </div>
              <div>
                <div className="results-strip-label">Evaluated Tests</div>
                <div className="results-strip-val">
                  {summary.completedCount} of {summary.totalAttempted} Attempts
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= 4. MAIN REPORTS CARD & TOOLBAR ================= */}
        <div className="results-main-card">
          <div className="results-toolbar">
            {/* Left: Status Filter Tabs */}
            <div className="results-toolbar-left">
              <div className="results-tabs-segmented">
                {[
                  { key: "all", label: "All Attempts", count: summary.totalAttempted },
                  { key: "Completed", label: "Completed", count: summary.completedCount },
                  { key: "Incomplete", label: "Incomplete", count: summary.incompleteCount },
                ].map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      className={`results-tab-btn ${active ? "active" : ""}`}
                      onClick={() => setStatusFilter(tab.key)}
                    >
                      <span>{tab.label}</span>
                      <span className="results-tab-counter">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Filters, Search & View Toggle */}
            <div className="results-toolbar-right">
              {/* Test Dropdown Filter */}
              <select
                className="results-select"
                value={testFilter}
                onChange={(e) => setTestFilter(e.target.value)}
                title="Filter by test series"
              >
                <option value="all">All Test Series</option>
                {distinctTests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>

              {/* Sort Order */}
              <select
                className="results-select"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                title="Sort attempts"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="score-high">Highest Score</option>
                <option value="score-low">Lowest Score</option>
                <option value="rank">Best Rank</option>
              </select>

              {/* Search Bar */}
              <div className="results-search-wrap">
                <Search size={15} className="results-search-icon" />
                <input
                  type="text"
                  className="results-search-input"
                  placeholder="Search test, course..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="results-search-clear"
                    onClick={() => setSearch("")}
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* View Switcher: Table vs Cards */}
              <div className="results-view-toggle">
                <button
                  type="button"
                  className={`results-view-btn ${viewMode === "table" ? "active" : ""}`}
                  onClick={() => setViewMode("table")}
                  title="Table view"
                >
                  <List size={16} />
                </button>
                <button
                  type="button"
                  className={`results-view-btn ${viewMode === "grid" ? "active" : ""}`}
                  onClick={() => setViewMode("grid")}
                  title="Card grid view"
                >
                  <LayoutGrid size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* ================= 5. CONTENT BODY (TABLE OR GRID) ================= */}
          {loading ? (
            <div className="results-empty-state">
              <div className="results-empty-icon-wrap">
                <RefreshCw size={28} className="spinning" />
              </div>
              <div className="results-empty-title">Loading Performance Reports...</div>
              <div className="results-empty-desc">Fetching test submissions, evaluated scores, and batch rankings.</div>
            </div>
          ) : filteredAttempts.length === 0 ? (
            <div className="results-empty-state">
              <div className="results-empty-icon-wrap">
                <Award size={32} />
              </div>
              <div className="results-empty-title">No Test Reports Found</div>
              <div className="results-empty-desc">
                {attempts.length === 0
                  ? "You haven't attempted any tests yet. Head over to Tests & Quizzes to start practicing and view your scorecards here."
                  : "No test attempts match your current search or status filter criteria."}
              </div>
              {(statusFilter !== "all" || testFilter !== "all" || search) && (
                <button
                  type="button"
                  className="results-empty-btn"
                  onClick={() => {
                    setStatusFilter("all");
                    setTestFilter("all");
                    setSearch("");
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : viewMode === "table" ? (
            /* ================= TABLE VIEW ================= */
            <div className="results-table-wrap">
              <table className="results-table">
                <thead>
                  <tr>
                    <th style={{ width: "26%" }}>Test Name &amp; Course</th>
                    <th style={{ width: "12%" }}>Status</th>
                    <th style={{ width: "13%" }}>Score</th>
                    <th style={{ width: "16%" }}>Percentage</th>
                    <th style={{ width: "13%" }}>Competition Rank</th>
                    <th style={{ width: "12%" }}>Date &amp; Duration</th>
                    <th style={{ width: "8%", textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAttempts.map((a) => {
                    const isPendingEval = a.status === "Pending Evaluation" || Boolean(a.is_pending_evaluation);
                    const isCompleted = !isPendingEval && a.status === "Completed";
                    const scoreVal = Number(a.score || 0);
                    const totalMarks = Number(a.total_marks || 100);
                    const pct =
                      a.percentage !== undefined && a.percentage !== null
                        ? Number(a.percentage)
                        : totalMarks > 0
                        ? (scoreVal / totalMarks) * 100
                        : 0;
                    const hasRank = a.rank && scoreVal > 0;
                    const isRankFirst = Number(a.rank) === 1;
                    const barColor = getProgressColor(pct);

                    return (
                      <tr key={a.id}>
                        {/* 1. Test Name & Course */}
                        <td>
                          <div className="results-test-info">
                            <span className="results-test-name">
                              {a.test_title || `Test #${a.test_id}`}
                            </span>
                            <div className="results-test-meta-tags">
                              {a.course_name && (
                                <span className="results-course-tag">{a.course_name}</span>
                              )}
                              {a.batch_name && (
                                <span className="results-batch-tag">
                                  <Layers size={11} /> {a.batch_name}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 2. Status Badge */}
                        <td>
                          <span
                            className={`results-status-badge ${
                              isCompleted
                                ? "results-status-completed"
                                : isPendingEval
                                  ? ""
                                  : "results-status-incomplete"
                            }`}
                            style={
                              isPendingEval
                                ? {
                                    background: "#fef3c7",
                                    color: "#b45309",
                                    border: "1px solid #fde68a",
                                  }
                                : undefined
                            }
                          >
                            <span
                              className="results-status-dot"
                              style={isPendingEval ? { background: "#d97706" } : undefined}
                            />
                            {isPendingEval ? "Test is Evaluating" : isCompleted ? "Completed" : a.status || "Incomplete"}
                          </span>
                        </td>

                        {/* 3. Score */}
                        <td>
                          <div className="results-score-cell">
                            {isPendingEval ? (
                              <span style={{ color: "#b45309", fontWeight: 600, fontSize: "12.5px" }}>
                                {scoreVal > 0 ? `${scoreVal.toFixed(2)} (Prov.)` : "In Process"}
                              </span>
                            ) : (
                              <>
                                <span>{scoreVal.toFixed(2)}</span>
                                <span className="results-score-total">/ {totalMarks.toFixed(0)}</span>
                              </>
                            )}
                          </div>
                        </td>

                        {/* 4. Percentage Progress Bar */}
                        <td>
                          <div className="results-pct-wrap">
                            <div className="results-pct-bar-bg">
                              <div
                                className="results-pct-bar-fill"
                                style={{
                                  width: `${Math.min(100, Math.max(0, pct))}%`,
                                  backgroundColor: barColor,
                                }}
                              />
                            </div>
                            <span className="results-pct-text">{pct.toFixed(1)}%</span>
                          </div>
                        </td>

                        {/* 5. Rank */}
                        <td>
                          {hasRank ? (
                            <div
                              className={`results-rank-pill ${
                                isRankFirst ? "results-rank-first" : "results-rank-top"
                              }`}
                            >
                              <span>{isRankFirst ? "🏆 #1" : `#${a.rank}`}</span>
                              {a.total_candidates > 0 && (
                                <span className="results-rank-candidates">
                                  / {a.total_candidates}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: "var(--text-sub)", fontWeight: 600 }}>—</span>
                          )}
                        </td>

                        {/* 6. Date & Duration */}
                        <td>
                          <div className="results-datetime-cell">
                            <span className="results-date-main">
                              {a.attempted_at
                                ? new Date(a.attempted_at).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : "—"}
                            </span>
                            {a.time_taken_seconds > 0 && (
                              <span className="results-duration-sub">
                                <Clock size={11} /> {formatDuration(a.time_taken_seconds)}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 7. Action Button */}
                        <td style={{ textAlign: "right" }}>
                          {isPendingEval ? (
                            <button
                              type="button"
                              className="results-action-btn"
                              disabled
                              title="Evaluation in progress by teacher"
                              style={{
                                background: "#fef3c7",
                                color: "#b45309",
                                borderColor: "#fcd34d",
                                cursor: "not-allowed",
                              }}
                            >
                              <Clock size={13} />
                              <span>Evaluating...</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="results-action-btn"
                              onClick={() => handleViewBreakdown(a)}
                              disabled={breakdownLoading}
                              title="View detailed scorecard and question breakdown"
                            >
                              <Eye size={13} />
                              <span>Details</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* ================= GRID VIEW ================= */
            <div className="results-grid-view">
              {paginatedAttempts.map((a) => {
                const isPendingEval = a.status === "Pending Evaluation" || Boolean(a.is_pending_evaluation);
                const isCompleted = !isPendingEval && a.status === "Completed";
                const scoreVal = Number(a.score || 0);
                const totalMarks = Number(a.total_marks || 100);
                const pct =
                  a.percentage !== undefined && a.percentage !== null
                    ? Number(a.percentage)
                    : totalMarks > 0
                    ? (scoreVal / totalMarks) * 100
                    : 0;
                const hasRank = a.rank && scoreVal > 0;
                const isRankFirst = Number(a.rank) === 1;

                return (
                  <div key={a.id} className="results-scorecard-card">
                    <div>
                      {/* Top Bar with Course and Status */}
                      <div className="results-card-top">
                        <div style={{ flex: 1 }}>
                          <div style={{ marginBottom: "6px" }}>
                            {a.course_name && (
                              <span className="results-course-tag">{a.course_name}</span>
                            )}
                          </div>
                          <h3 className="results-card-title">{a.test_title || `Test #${a.test_id}`}</h3>
                        </div>
                        <span
                          className={`results-status-badge ${
                            isCompleted ? "results-status-completed" : "results-status-incomplete"
                          }`}
                          style={isPendingEval ? { background: "#fef3c7", color: "#b45309", borderColor: "#fcd34d" } : undefined}
                        >
                          <span
                            className="results-status-dot"
                            style={isPendingEval ? { background: "#d97706" } : undefined}
                          />
                          {isPendingEval ? "Test is Evaluating" : isCompleted ? "Completed" : "Incomplete"}
                        </span>
                      </div>

                      {/* Score Box */}
                      <div className="results-card-score-box">
                        <div>
                          <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                            Scored Marks
                          </div>
                          <div className="results-card-score-main">
                            {scoreVal.toFixed(2)}{" "}
                            <span style={{ fontSize: "13px", fontWeight: 500, color: "var(--text-muted)" }}>
                              / {totalMarks}
                            </span>
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                            Percentage
                          </div>
                          <div style={{ fontSize: "18px", fontWeight: 800, color: getProgressColor(pct) }}>
                            {pct.toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      {/* Metrics 2x2 Grid */}
                      <div className="results-card-metrics">
                        <div className="results-card-metric-pill">
                          <span style={{ color: "var(--text-muted)" }}>Competition Rank</span>
                          <span style={{ fontWeight: 700, color: isRankFirst ? "#b45309" : "var(--text-main)" }}>
                            {hasRank ? (isRankFirst ? "🏆 #1 Rank" : `#${a.rank} Rank`) : "—"}
                          </span>
                        </div>
                        <div className="results-card-metric-pill">
                          <span style={{ color: "var(--text-muted)" }}>Time Taken</span>
                          <span style={{ fontWeight: 700, color: "var(--text-main)" }}>
                            {formatDuration(a.time_taken_seconds)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Details Button */}
                    {isPendingEval ? (
                      <button
                        type="button"
                        className="results-card-btn"
                        disabled
                        title="Evaluation in progress by teacher"
                        style={{
                          background: "#fef3c7",
                          color: "#b45309",
                          borderColor: "#fcd34d",
                          cursor: "not-allowed",
                        }}
                      >
                        <Clock size={15} />
                        <span>Evaluating...</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="results-card-btn"
                        onClick={() => handleViewBreakdown(a)}
                        disabled={breakdownLoading}
                      >
                        <Eye size={15} />
                        <span>View Detailed Scorecard</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ================= 6. PAGINATION BAR ================= */}
          {!loading && filteredAttempts.length > pageSize && (
            <div className="results-pagination">
              <div>
                Showing <strong>{(page - 1) * pageSize + 1}</strong> to{" "}
                <strong>{Math.min(page * pageSize, filteredAttempts.length)}</strong> of{" "}
                <strong>{filteredAttempts.length}</strong> attempts
              </div>
              <div className="results-page-btns">
                <button
                  type="button"
                  className="results-page-btn"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span style={{ padding: "0 8px", fontWeight: 600 }}>
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  className="results-page-btn"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================= 7. ENHANCED SCORECARD BREAKDOWN MODAL ================= */}
      {selectedReport && (
        <div className="scorecard-modal-backdrop" onClick={() => setSelectedReport(null)}>
          <div className="scorecard-modal-dialog" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="scorecard-modal-header">
              <div>
                <h3 className="scorecard-modal-title">{selectedReport.test_title}</h3>
                <div className="scorecard-modal-subtitle">
                  {selectedReport.course_name && (
                    <span className="results-course-tag">{selectedReport.course_name}</span>
                  )}
                  {selectedReport.attempted_at && (
                    <span>
                      Attempted on{" "}
                      {new Date(selectedReport.attempted_at).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="scorecard-modal-close-btn"
                onClick={() => setSelectedReport(null)}
                title="Close scorecard"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="scorecard-modal-body">
              {/* Modal 4 Stat Ribbon */}
              {selectedReport.status === "Pending Evaluation" && (
                <div
                  style={{
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    borderRadius: "10px",
                    padding: "10px 14px",
                    marginBottom: "14px",
                    fontSize: "12.5px",
                    color: "#92400e",
                    fontWeight: 500,
                  }}
                >
                  <strong>Result in Process:</strong> Creative sheets are currently under faculty evaluation. Final
                  marks &amp; rank will be updated once the faculty submits the evaluation.
                </div>
              )}
              <div className="scorecard-ribbon">
                <div className="scorecard-ribbon-card">
                  <span className="scorecard-ribbon-label">Score Secured</span>
                  <div className="scorecard-ribbon-val" style={{ color: "var(--primary, #4338ca)" }}>
                    {Number(selectedReport.score || 0).toFixed(2)}{" "}
                    <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      / {selectedReport.total_marks}
                    </span>
                  </div>
                </div>

                <div className="scorecard-ribbon-card">
                  <span className="scorecard-ribbon-label">Percentage</span>
                  <div
                    className="scorecard-ribbon-val"
                    style={{ color: getProgressColor(selectedReport.percentage || 0) }}
                  >
                    {Number(selectedReport.percentage || 0).toFixed(1)}%
                  </div>
                </div>

                <div className="scorecard-ribbon-card">
                  <span className="scorecard-ribbon-label">Competition Rank</span>
                  <div className="scorecard-ribbon-val" style={{ color: "#b45309" }}>
                    {selectedReport.rank && Number(selectedReport.score) > 0 ? (
                      Number(selectedReport.rank) === 1 ? (
                        "🏆 #1"
                      ) : (
                        `#${selectedReport.rank}`
                      )
                    ) : (
                      "—"
                    )}
                  </div>
                </div>

                <div className="scorecard-ribbon-card">
                  <span className="scorecard-ribbon-label">Accuracy Rate</span>
                  <div className="scorecard-ribbon-val" style={{ color: "var(--success, #059669)" }}>
                    {selectedReport.accuracy || 0}%
                  </div>
                </div>
              </div>

              {/* Answers Accuracy Count Boxes */}
              <div className="scorecard-answers-grid">
                <div className="scorecard-answer-box scorecard-box-correct">
                  <CheckCircle2 size={24} />
                  <div>
                    <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Correct</div>
                    <div style={{ fontSize: "18px", fontWeight: 800 }}>{selectedReport.correct_count ?? 0}</div>
                  </div>
                </div>

                <div className="scorecard-answer-box scorecard-box-incorrect">
                  <XCircle size={24} />
                  <div>
                    <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Incorrect</div>
                    <div style={{ fontSize: "18px", fontWeight: 800 }}>{selectedReport.incorrect_count ?? 0}</div>
                  </div>
                </div>

                <div className="scorecard-answer-box scorecard-box-unattempted">
                  <MinusCircle size={24} />
                  <div>
                    <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Unattempted</div>
                    <div style={{ fontSize: "18px", fontWeight: 800 }}>{selectedReport.unattempted_count ?? 0}</div>
                  </div>
                </div>
              </div>

              {/* Time & Duration Details */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 16px",
                  borderRadius: "10px",
                  background: "var(--bg-subtle, #f8fafc)",
                  border: "1px solid var(--border, #e2e8f0)",
                  fontSize: "13px",
                  color: "var(--text-secondary, #334155)",
                }}
              >
                <span>
                  <strong>Time Taken:</strong> {formatDuration(selectedReport.time_taken_seconds)}
                  {selectedReport.duration_minutes ? ` (Allocated: ${selectedReport.duration_minutes} mins)` : ""}
                </span>
                <span>
                  <strong>Passing Score:</strong> {selectedReport.passing_marks ?? "—"} marks
                  {selectedReport.passed !== undefined && (
                    <span
                      style={{
                        marginLeft: "8px",
                        fontWeight: 700,
                        color: selectedReport.passed ? "var(--success)" : "var(--danger)",
                      }}
                    >
                      ({selectedReport.passed ? "Passed" : "Needs Improvement"})
                    </span>
                  )}
                </span>
              </div>

              {/* Question Review Section (if available) */}
              {Array.isArray(selectedReport.review) && selectedReport.review.length > 0 && (
                <div className="scorecard-review-section">
                  <div className="scorecard-review-title">
                    <span>Question-by-Question Analysis ({selectedReport.review.length})</span>
                    <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 500 }}>
                      Review correct answers and explanations
                    </span>
                  </div>

                  {selectedReport.review.map((q, idx) => {
                    const studentAnswer = q.student_answer;
                    const correctAnswer = q.correct_answer;
                    const isCreative =
                      Boolean(q.is_descriptive) ||
                      String(q.type || "").toUpperCase() === "CREATIVE" ||
                      (studentAnswer !== null && typeof studentAnswer === "object" && !Array.isArray(studentAnswer));
                    const isUnattempted = q.is_unattempted !== undefined ? q.is_unattempted : !studentAnswer;
                    const isCorrect =
                      !isCreative &&
                      (q.is_correct !== undefined
                        ? q.is_correct
                        : studentAnswer !== null &&
                          studentAnswer !== undefined &&
                          String(studentAnswer).trim().toLowerCase() === String(correctAnswer).trim().toLowerCase());

                    const ansObj = isCreative && studentAnswer && typeof studentAnswer === "object" ? studentAnswer : null;
                    const subpartsObj = ansObj?.subparts && typeof ansObj.subparts === "object" ? ansObj.subparts : {};
                    const subpartKeys = Object.keys(subpartsObj).sort((a, b) => Number(a) - Number(b));

                    return (
                      <div key={q.id || idx} className="scorecard-q-item">
                        <div className="scorecard-q-header">
                          <span className="scorecard-q-num">
                            Q{idx + 1}. {q.section_name ? `[${q.section_name}]` : ""}
                          </span>
                          <span
                            className={`results-status-badge ${
                              isCreative
                                ? ""
                                : isCorrect
                                ? "results-status-completed"
                                : isUnattempted
                                ? "scorecard-box-unattempted"
                                : "results-status-incomplete"
                            }`}
                            style={{
                              fontSize: "11px",
                              padding: "2px 8px",
                              ...(isCreative
                                ? { background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe" }
                                : {}),
                            }}
                          >
                            {isCreative
                              ? `${q.evaluation_status || "Creative"} (+${q.marks_awarded ?? 0} Marks)`
                              : isCorrect
                              ? `Correct (+${q.marks_awarded ?? q.max_marks ?? 0})`
                              : isUnattempted
                              ? "Unattempted"
                              : "Incorrect"}
                          </span>
                        </div>

                        <div
                          className="scorecard-q-text"
                          dangerouslySetInnerHTML={{ __html: resolveRichMediaUrls(q.question_text || "") }}
                        />

                        {isCreative ? (
                          <div style={{ marginTop: "8px" }}>
                            {ansObj ? (
                              <div
                                style={{
                                  background: "var(--bg-subtle, #f8fafc)",
                                  border: "1px solid var(--border, #e2e8f0)",
                                  borderRadius: "8px",
                                  padding: "10px 12px",
                                  marginBottom: "8px",
                                  fontSize: "12.5px",
                                }}
                              >
                                <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "6px" }}>
                                  Your Submitted Work (Max: {q.max_marks} Marks):
                                </div>
                                {ansObj.text && (
                                  <div style={{ whiteSpace: "pre-line", marginBottom: subpartKeys.length > 0 || ansObj.image ? "8px" : 0 }}>
                                    {ansObj.text}
                                  </div>
                                )}
                                {subpartKeys.length > 0 && (
                                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "8px" }}>
                                    {subpartKeys.map((spIdx) => {
                                      const sp = subpartsObj[spIdx] || {};
                                      const fileUrl = resolveAttachmentUrl(sp.fileData);
                                      const isPdf =
                                        String(sp.fileType || "").includes("pdf") ||
                                        String(sp.fileName || "").toLowerCase().endsWith(".pdf") ||
                                        fileUrl.toLowerCase().endsWith(".pdf");
                                      return (
                                        <div
                                          key={spIdx}
                                          style={{
                                            border: "1px solid #cbd5e1",
                                            borderRadius: "6px",
                                            padding: "8px",
                                            background: "#ffffff",
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: "5px",
                                          }}
                                        >
                                          <div style={{ fontSize: "11px", fontWeight: 700, color: "#334155" }}>
                                            Sub-part {Number(spIdx) + 1}
                                          </div>
                                          {fileUrl ? (
                                            isPdf ? (
                                              <a
                                                href={fileUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{ fontSize: "11.5px", color: "#1d4ed8", fontWeight: 600, wordBreak: "break-all" }}
                                              >
                                                {sp.fileName || "View Uploaded PDF"}
                                              </a>
                                            ) : (
                                              <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                                                <img
                                                  src={fileUrl}
                                                  alt={sp.fileName || `Sub-part ${Number(spIdx) + 1}`}
                                                  style={{ width: "100%", maxHeight: "130px", objectFit: "contain", borderRadius: "4px", border: "1px solid #e2e8f0" }}
                                                />
                                              </a>
                                            )
                                          ) : (
                                            <span style={{ fontSize: "11px", color: "#94a3b8", fontStyle: "italic" }}>No file</span>
                                          )}
                                          {sp.note && (
                                            <div style={{ fontSize: "11.5px", color: "#475569", background: "#f8fafc", padding: "4px 6px", borderRadius: "4px" }}>
                                              <strong>Note:</strong> {sp.note}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                                {ansObj.image && (
                                  <a href={resolveAttachmentUrl(ansObj.image)} target="_blank" rel="noopener noreferrer">
                                    <img
                                      src={resolveAttachmentUrl(ansObj.image)}
                                      alt="Student submission"
                                      style={{ maxHeight: "150px", borderRadius: "6px", marginTop: "6px", border: "1px solid #e2e8f0" }}
                                    />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <div style={{ fontSize: "12px", color: "var(--text-muted)", fontStyle: "italic", marginBottom: "8px" }}>
                                Not Attempted (Max: {q.max_marks} Marks)
                              </div>
                            )}

                            {(q.faculty_feedback || q.checked_file_url) && (() => {
                              const fileUrl = q.checked_file_url ? resolveAttachmentUrl(q.checked_file_url) : "";
                              const isPdf = q.checked_file_url
                                ? /\.pdf($|\?)/i.test(q.checked_file_url) || /\.pdf$/i.test(q.checked_file_name || "")
                                : false;
                              return (
                                <div
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns:
                                      q.faculty_feedback && q.checked_file_url
                                        ? "repeat(auto-fit, minmax(240px, 1fr))"
                                        : "1fr",
                                    gap: "10px",
                                    alignItems: "stretch",
                                    marginBottom: "8px",
                                  }}
                                >
                                  {q.checked_file_url && (
                                    <div
                                      style={{
                                        background: "#eff6ff",
                                        border: "1px solid #bfdbfe",
                                        borderLeft: "4px solid #2563eb",
                                        padding: "10px 12px",
                                        borderRadius: "8px",
                                        fontSize: "12px",
                                        display: "flex",
                                        flexDirection: "column",
                                        justifyContent: "center",
                                        gap: "8px",
                                      }}
                                    >
                                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                                        <div style={{ minWidth: 0, flex: "1 1 130px" }}>
                                          <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#1e40af", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "2px" }}>
                                            Checked / Marked Sheet
                                          </div>
                                          <div
                                            title={q.checked_file_name || "Marked_Evaluation_Sheet.pdf"}
                                            style={{
                                              color: "#1e3a8a",
                                              fontWeight: 600,
                                              overflow: "hidden",
                                              textOverflow: "ellipsis",
                                              whiteSpace: "nowrap",
                                            }}
                                          >
                                            {q.checked_file_name || "Marked_Evaluation_Sheet.pdf"}
                                          </div>
                                        </div>
                                        <a
                                          href={fileUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "5px",
                                            background: "#2563eb",
                                            color: "#ffffff",
                                            padding: "6px 10px",
                                            borderRadius: "6px",
                                            fontSize: "11.5px",
                                            fontWeight: 700,
                                            textDecoration: "none",
                                            whiteSpace: "nowrap",
                                            flexShrink: 0,
                                          }}
                                        >
                                          <FileCheck size={13} />
                                          {isPdf ? "View Marked PDF" : "View Marked Sheet"}
                                        </a>
                                      </div>
                                      {!isPdf && (
                                        <div>
                                          <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                                            <img
                                              src={fileUrl}
                                              alt="Checked answer sheet"
                                              style={{ maxHeight: "180px", borderRadius: "6px", border: "1px solid #bfdbfe" }}
                                            />
                                          </a>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {q.faculty_feedback && (
                                    <div
                                      style={{
                                        background: "#f0fdf4",
                                        border: "1px solid #bbf7d0",
                                        borderLeft: "4px solid #16a34a",
                                        padding: "10px 12px",
                                        borderRadius: "8px",
                                        fontSize: "12px",
                                        color: "#14532d",
                                        display: "flex",
                                        flexDirection: "column",
                                        justifyContent: "center",
                                      }}
                                    >
                                      <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#166534", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "3px" }}>
                                        Teacher&apos;s Remark
                                      </div>
                                      <div style={{ whiteSpace: "pre-line", lineHeight: 1.45 }}>{q.faculty_feedback}</div>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <div className="scorecard-q-answers-row">
                            <div>
                              <span style={{ color: "var(--text-muted)" }}>Your Answer: </span>
                              <strong
                                style={{
                                  color: isCorrect
                                    ? "var(--success, #059669)"
                                    : isUnattempted
                                    ? "var(--text-muted)"
                                    : "var(--danger, #dc2626)",
                                }}
                              >
                                {studentAnswer ? String(studentAnswer).toUpperCase() : "None"}
                              </strong>
                            </div>
                            <div>
                              <span style={{ color: "var(--text-muted)" }}>Correct Answer: </span>
                              <strong style={{ color: "var(--success, #059669)" }}>
                                {correctAnswer ? String(correctAnswer).toUpperCase() : "—"}
                              </strong>
                            </div>
                            {q.max_marks && (
                              <div style={{ marginLeft: "auto", color: "var(--text-muted)" }}>
                                Marks: {q.max_marks}
                              </div>
                            )}
                          </div>
                        )}

                        {q.explanation && (
                          <div
                            style={{
                              marginTop: "6px",
                              padding: "8px 12px",
                              borderRadius: "8px",
                              background: "var(--bg-subtle, #f8fafc)",
                              border: "1px solid var(--border, #e2e8f0)",
                              fontSize: "12px",
                              color: "var(--text-secondary, #334155)",
                              lineHeight: 1.4,
                            }}
                          >
                            <strong>Explanation:</strong> {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="scorecard-modal-footer">
              <button
                type="button"
                className="results-empty-btn"
                style={{ background: "var(--bg-subtle, #f1f5f9)", color: "var(--text-secondary, #334155)", border: "1px solid var(--border, #e2e8f0)" }}
                onClick={() => setSelectedReport(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ResultsPage;
