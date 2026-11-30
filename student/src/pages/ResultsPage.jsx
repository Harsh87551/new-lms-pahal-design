import React, { useEffect, useMemo, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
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
  BarChart2,
} from "lucide-react";

const ResultsPage = () => {
  const [attempts, setAttempts] = useState([]);
  const [summary, setSummary] = useState({
    totalAttempted: 0,
    completedCount: 0,
    incompleteCount: 0,
    bestRank: null,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'Completed' | 'Incomplete'
  const [testFilter, setTestFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Scorecard breakdown modal
  const [selectedReport, setSelectedReport] = useState(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);

  useEffect(() => {
    const fetchMyReports = async () => {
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
      }
    };
    fetchMyReports();
  }, []);

  const distinctTests = useMemo(() => {
    const map = new Map();
    attempts.forEach((a) => {
      if (a.test_id && !map.has(String(a.test_id))) {
        map.set(String(a.test_id), a.test_title || `Test #${a.test_id}`);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [attempts]);

  const filteredAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attempts.filter((a) => {
      if (statusFilter === "Completed" && a.status !== "Completed") return false;
      if (statusFilter === "Incomplete" && a.status === "Completed") return false;
      if (testFilter !== "all" && String(a.test_id) !== String(testFilter)) return false;
      if (q) {
        const title = (a.test_title || "").toLowerCase();
        const course = (a.course_name || "").toLowerCase();
        if (!title.includes(q) && !course.includes(q)) return false;
      }
      return true;
    });
  }, [attempts, statusFilter, testFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, testFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredAttempts.length / pageSize));
  const paginatedAttempts = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredAttempts.slice(start, start + pageSize);
  }, [filteredAttempts, page]);

  const handleViewBreakdown = async (attempt) => {
    setBreakdownLoading(true);
    try {
      const res = await API.get(`/tests/attempt/${attempt.id}`);
      if (res.data?.success && res.data.report) {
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

  return (
    <>
      <Header
        title="My Reports & My Rankings"
        subtitle="Track your attempted tests, completion status, scores, and competition rank per test"
      />

      <div className="page-body">
        {/* 4 Summary Stat Cards (Theme-aware via .kpi-grid & .kpi-card) */}
        <div
          className="kpi-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "14px",
            marginBottom: "20px",
          }}
        >
          <div
            className="kpi-card"
            onClick={() => setStatusFilter("all")}
            role="button"
            tabIndex={0}
            style={{
              cursor: "pointer",
              borderColor: statusFilter === "all" ? "var(--primary)" : "var(--border)",
            }}
          >
            <div className="kpi-top">
              <span className="kpi-label">Total Attempted</span>
              <div className="kpi-icon icon-blue">
                <BarChart2 size={17} />
              </div>
            </div>
            <div className="kpi-val">{summary.totalAttempted}</div>
            <div className="kpi-sub">All recorded test attempts</div>
          </div>

          <div
            className="kpi-card"
            onClick={() => setStatusFilter((prev) => (prev === "Completed" ? "all" : "Completed"))}
            role="button"
            tabIndex={0}
            style={{
              cursor: "pointer",
              borderColor: statusFilter === "Completed" ? "var(--success)" : "var(--border)",
            }}
          >
            <div className="kpi-top">
              <span className="kpi-label">Completed Attempts</span>
              <div className="kpi-icon icon-green">
                <CheckCircle2 size={17} />
              </div>
            </div>
            <div className="kpi-val" style={{ color: "var(--success)" }}>
              {summary.completedCount}
            </div>
            <div className="kpi-sub">Submitted &amp; evaluated</div>
          </div>

          <div
            className="kpi-card"
            onClick={() => setStatusFilter((prev) => (prev === "Incomplete" ? "all" : "Incomplete"))}
            role="button"
            tabIndex={0}
            style={{
              cursor: "pointer",
              borderColor: statusFilter === "Incomplete" ? "var(--danger)" : "var(--border)",
            }}
          >
            <div className="kpi-top">
              <span className="kpi-label">Incomplete Attempts</span>
              <div className="kpi-icon icon-red">
                <XCircle size={17} />
              </div>
            </div>
            <div className="kpi-val" style={{ color: "var(--danger)" }}>
              {summary.incompleteCount}
            </div>
            <div className="kpi-sub">Not finished / abandoned</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Best Rank</span>
              <div className="kpi-icon icon-orange">
                <Trophy size={17} />
              </div>
            </div>
            <div className="kpi-val" style={{ color: "var(--warning)" }}>
              {summary.bestRank ? `#${summary.bestRank}` : "—"}
            </div>
            <div className="kpi-sub">1224 Competition Ranking</div>
          </div>
        </div>

        {/* Reports & Rankings Table Card */}
        <div className="card">
          <div
            className="card-header"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div className="card-title">
              <FileCheck size={18} style={{ color: "var(--primary)" }} />
              <span>My Test Reports &amp; Rankings</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {/* Status Filter Tabs */}
              <div
                style={{
                  display: "inline-flex",
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  padding: "3px",
                  borderRadius: "8px",
                  gap: "2px",
                }}
              >
                {[
                  { key: "all", label: `All (${summary.totalAttempted})` },
                  { key: "Completed", label: `Completed (${summary.completedCount})` },
                  { key: "Incomplete", label: `Incomplete (${summary.incompleteCount})` },
                ].map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      style={{
                        border: "none",
                        borderRadius: "6px",
                        padding: "5px 10px",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        background: active ? "var(--bg-card)" : "transparent",
                        color: active ? "var(--text-main)" : "var(--text-muted)",
                        boxShadow: active ? "var(--shadow-sm)" : "none",
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Test Filter */}
              <select
                value={testFilter}
                onChange={(e) => setTestFilter(e.target.value)}
                style={{
                  height: "34px",
                  borderRadius: "8px",
                  border: "1px solid var(--border-input)",
                  padding: "0 10px",
                  fontSize: "12.5px",
                  color: "var(--text-main)",
                  background: "var(--bg-input)",
                  outline: "none",
                }}
              >
                <option value="all">All Tests</option>
                {distinctTests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>

              {/* Search */}
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <Search
                  size={14}
                  style={{ position: "absolute", left: "10px", color: "var(--text-muted)" }}
                />
                <input
                  type="text"
                  placeholder="Search test name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    height: "34px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-input)",
                    background: "var(--bg-input)",
                    color: "var(--text-main)",
                    padding: "0 10px 0 30px",
                    fontSize: "12.5px",
                    width: "190px",
                    outline: "none",
                  }}
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="empty-box">Loading your test reports...</div>
          ) : paginatedAttempts.length === 0 ? (
            <div className="empty-box">
              <Award size={40} className="empty-icon" />
              <div className="empty-title">No Test Reports Found</div>
              <div className="empty-desc">
                {attempts.length === 0
                  ? "Attempt a test from Tests & Quizzes to view your scorecards and rankings here."
                  : "No attempts match the selected filter."}
              </div>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Test Name</th>
                    <th>Status</th>
                    <th>Score</th>
                    <th>Percentage</th>
                    <th>My Rank</th>
                    <th>Date &amp; Time</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAttempts.map((a) => {
                    const isCompleted = a.status === "Completed";
                    const scoreVal = Number(a.score || 0);
                    const totalMarks = Number(a.total_marks || 100);
                    const pct =
                      a.percentage !== undefined && a.percentage !== null
                        ? Number(a.percentage)
                        : totalMarks > 0
                        ? (scoreVal / totalMarks) * 100
                        : 0;
                    const hasRank = a.rank && scoreVal > 0;
                    const barColor =
                      pct >= 75
                        ? "var(--success)"
                        : pct >= 50
                        ? "var(--primary)"
                        : "var(--warning)";

                    return (
                      <tr key={a.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: "var(--text-main)" }}>
                            {a.test_title || `Test #${a.test_id}`}
                          </div>
                          {a.course_name && (
                            <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "2px" }}>
                              {a.course_name}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${isCompleted ? "badge-success" : "badge-warning"}`}>
                            {isCompleted ? "Completed" : a.status || "Incomplete"}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: "var(--text-main)", whiteSpace: "nowrap" }}>
                          {scoreVal.toFixed(2)} / {totalMarks.toFixed(0)}
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <div
                              style={{
                                width: "70px",
                                height: "6px",
                                background: "var(--bg-subtle)",
                                borderRadius: "999px",
                                overflow: "hidden",
                                border: "1px solid var(--border)",
                              }}
                            >
                              <div
                                style={{
                                  width: `${Math.min(100, Math.max(0, pct))}%`,
                                  height: "100%",
                                  background: barColor,
                                }}
                              />
                            </div>
                            <span style={{ fontWeight: 600, fontSize: "12.5px", color: "var(--text-secondary)" }}>
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td>
                          {hasRank ? (
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  fontWeight: 700,
                                  fontSize: "12px",
                                  background: a.rank === 1 ? "var(--warning-light)" : "var(--primary-light)",
                                  color: a.rank === 1 ? "var(--warning)" : "var(--primary)",
                                  border: `1px solid ${a.rank === 1 ? "var(--warning)" : "var(--primary)"}`,
                                }}
                              >
                                #{a.rank}
                              </span>
                              {a.total_candidates > 0 && (
                                <span style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                                  / {a.total_candidates}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: "var(--text-sub)", fontWeight: 600 }}>—</span>
                          )}
                        </td>
                        <td style={{ fontSize: "12px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                          <div>
                            {a.attempted_at
                              ? new Date(a.attempted_at).toLocaleString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "—"}
                          </div>
                          {a.time_taken_seconds > 0 && (
                            <div
                              style={{
                                fontSize: "11px",
                                color: "var(--text-muted)",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                marginTop: "2px",
                              }}
                            >
                              <Clock size={11} /> {formatDuration(a.time_taken_seconds)}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{
                              padding: "6px 11px",
                              fontSize: "12px",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                            }}
                            onClick={() => handleViewBreakdown(a)}
                            disabled={breakdownLoading}
                          >
                            <Eye size={13} />
                            <span>Details</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && filteredAttempts.length > pageSize && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 18px",
                borderTop: "1px solid var(--border)",
                fontSize: "12px",
                color: "var(--text-muted)",
              }}
            >
              <span>
                Showing <strong>{(page - 1) * pageSize + 1}</strong>–
                <strong>{Math.min(page * pageSize, filteredAttempts.length)}</strong> of{" "}
                <strong>{filteredAttempts.length}</strong>
              </span>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="btn-secondary"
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

      {/* Attempt Breakdown Modal (Theme-aware) */}
      {selectedReport && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--bg-backdrop)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "16px",
          }}
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="card"
            style={{
              width: "100%",
              maxWidth: "500px",
              padding: "20px",
              background: "var(--bg-modal)",
              border: "1px solid var(--border)",
              position: "relative",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "16px",
                paddingBottom: "12px",
                borderBottom: "1px solid var(--border)",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
                  {selectedReport.test_title}
                </h3>
                <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                  {selectedReport.course_name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                style={{
                  border: "none",
                  background: "var(--bg-subtle)",
                  borderRadius: "8px",
                  width: "30px",
                  height: "30px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "16px" }}>
              <div
                style={{
                  padding: "12px",
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <div style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 700 }}>SCORE</div>
                <div style={{ fontSize: "18px", fontWeight: 800, color: "var(--text-main)", marginTop: "2px" }}>
                  {Number(selectedReport.score || 0).toFixed(2)} / {selectedReport.total_marks}
                </div>
              </div>
              <div
                style={{
                  padding: "12px",
                  background: "var(--primary-light)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <div style={{ fontSize: "11px", color: "var(--primary)", fontWeight: 700 }}>MY RANK</div>
                <div style={{ fontSize: "18px", fontWeight: 800, color: "var(--primary)", marginTop: "2px" }}>
                  {selectedReport.rank && Number(selectedReport.score) > 0
                    ? `#${selectedReport.rank}${
                        selectedReport.total_candidates ? ` / ${selectedReport.total_candidates}` : ""
                      }`
                    : "—"}
                </div>
              </div>
              <div
                style={{
                  padding: "12px",
                  background: "var(--success-light)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <div style={{ fontSize: "11px", color: "var(--success)", fontWeight: 700 }}>CORRECT</div>
                <div style={{ fontSize: "17px", fontWeight: 700, color: "var(--success)", marginTop: "2px" }}>
                  {selectedReport.correct_count}
                </div>
              </div>
              <div
                style={{
                  padding: "12px",
                  background: "var(--danger-light)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <div style={{ fontSize: "11px", color: "var(--danger)", fontWeight: 700 }}>INCORRECT</div>
                <div style={{ fontSize: "17px", fontWeight: 700, color: "var(--danger)", marginTop: "2px" }}>
                  {selectedReport.incorrect_count}
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12.5px",
                color: "var(--text-secondary)",
                paddingTop: "10px",
                borderTop: "1px solid var(--border)",
              }}
            >
              <span>
                Accuracy: <strong style={{ color: "var(--text-main)" }}>{selectedReport.accuracy}%</strong>
              </span>
              <span>
                Unattempted: <strong style={{ color: "var(--text-main)" }}>{selectedReport.unattempted_count}</strong>
              </span>
              <span>
                Time: <strong style={{ color: "var(--text-main)" }}>{formatDuration(selectedReport.time_taken_seconds)}</strong>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ResultsPage;
