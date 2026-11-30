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
            const ranks = completed.map((a) => Number(a.rank)).filter((r) => Number.isFinite(r) && r > 0);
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
        {/* 4 Summary Stat Cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "14px",
            marginBottom: "18px",
          }}
        >
          <div
            className="card"
            onClick={() => setStatusFilter("all")}
            style={{
              padding: "16px 18px",
              cursor: "pointer",
              border: statusFilter === "all" ? "1.5px solid #4f46e5" : undefined,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Total Attempted
              </span>
              <BarChart2 size={18} color="#4f46e5" />
            </div>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", marginTop: "6px" }}>
              {summary.totalAttempted}
            </div>
            <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>All recorded test attempts</div>
          </div>

          <div
            className="card"
            onClick={() => setStatusFilter((prev) => (prev === "Completed" ? "all" : "Completed"))}
            style={{
              padding: "16px 18px",
              cursor: "pointer",
              border: statusFilter === "Completed" ? "1.5px solid #16a34a" : undefined,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Completed Attempts
              </span>
              <CheckCircle2 size={18} color="#16a34a" />
            </div>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "#15803d", marginTop: "6px" }}>
              {summary.completedCount}
            </div>
            <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>Submitted &amp; evaluated</div>
          </div>

          <div
            className="card"
            onClick={() => setStatusFilter((prev) => (prev === "Incomplete" ? "all" : "Incomplete"))}
            style={{
              padding: "16px 18px",
              cursor: "pointer",
              border: statusFilter === "Incomplete" ? "1.5px solid #dc2626" : undefined,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Incomplete Attempts
              </span>
              <XCircle size={18} color="#dc2626" />
            </div>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "#b91c1c", marginTop: "6px" }}>
              {summary.incompleteCount}
            </div>
            <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>Not finished / abandoned</div>
          </div>

          <div className="card" style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Best Rank
              </span>
              <Trophy size={18} color="#d97706" />
            </div>
            <div style={{ fontSize: "26px", fontWeight: 800, color: "#b45309", marginTop: "6px" }}>
              {summary.bestRank ? `#${summary.bestRank}` : "—"}
            </div>
            <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>1224 Competition Ranking</div>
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
              gap: "10px",
            }}
          >
            <div className="card-title">
              <FileCheck size={18} color="#4f46e5" />
              <span>My Test Reports &amp; Rankings</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {/* Status Filter Tabs */}
              <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "3px", borderRadius: "8px", gap: "2px" }}>
                {[
                  { key: "all", label: `All (${summary.totalAttempted})` },
                  { key: "Completed", label: `Completed (${summary.completedCount})` },
                  { key: "Incomplete", label: `Incomplete (${summary.incompleteCount})` },
                ].map((tab) => (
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
                      background: statusFilter === tab.key ? "#ffffff" : "transparent",
                      color: statusFilter === tab.key ? "#0f172a" : "#64748b",
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Test Filter */}
              <select
                value={testFilter}
                onChange={(e) => setTestFilter(e.target.value)}
                style={{
                  height: "32px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  padding: "0 10px",
                  fontSize: "12px",
                  color: "#334155",
                  background: "#fff",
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
                <Search size={14} color="#64748b" style={{ position: "absolute", left: "10px" }} />
                <input
                  type="text"
                  placeholder="Search test name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    height: "32px",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    padding: "0 10px 0 30px",
                    fontSize: "12px",
                    width: "180px",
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
            <div className="table-wrap">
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
                    return (
                      <tr key={a.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>
                            {a.test_title || `Test #${a.test_id}`}
                          </div>
                          {a.course_name && (
                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>{a.course_name}</div>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${isCompleted ? "badge-success" : "badge-warning"}`}>
                            {isCompleted ? "Completed" : a.status || "Incomplete"}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: "#0f172a" }}>
                          {scoreVal.toFixed(2)} / {totalMarks.toFixed(0)}
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <div style={{ width: "64px", height: "6px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden" }}>
                              <div
                                style={{
                                  width: `${Math.min(100, Math.max(0, pct))}%`,
                                  height: "100%",
                                  background: pct >= 75 ? "#10b981" : pct >= 50 ? "#3b82f6" : "#f59e0b",
                                }}
                              />
                            </div>
                            <span style={{ fontWeight: 600, fontSize: "12.5px" }}>{pct.toFixed(1)}%</span>
                          </div>
                        </td>
                        <td>
                          {hasRank ? (
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <span
                                style={{
                                  padding: "2px 9px",
                                  borderRadius: "999px",
                                  fontWeight: 700,
                                  fontSize: "12px",
                                  background: a.rank === 1 ? "#fef3c7" : "#eef2ff",
                                  color: a.rank === 1 ? "#b45309" : "#4338ca",
                                  border: a.rank === 1 ? "1px solid #fcd34d" : "1px solid #c7d2fe",
                                }}
                              >
                                #{a.rank}
                              </span>
                              {a.total_candidates > 0 && (
                                <span style={{ fontSize: "11px", color: "#64748b" }}>
                                  / {a.total_candidates}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: "#94a3b8", fontWeight: 600 }}>—</span>
                          )}
                        </td>
                        <td style={{ fontSize: "12px", color: "#475569" }}>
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
                            <div style={{ fontSize: "11px", color: "#64748b", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                              <Clock size={11} /> {formatDuration(a.time_taken_seconds)}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: "5px 10px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "5px" }}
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
                borderTop: "1px solid #e2e8f0",
                fontSize: "12px",
                color: "#64748b",
              }}
            >
              <span>
                Showing <strong>{(page - 1) * pageSize + 1}</strong>–
                <strong>{Math.min(page * pageSize, filteredAttempts.length)}</strong> of{" "}
                <strong>{filteredAttempts.length}</strong>
              </span>
              <div style={{ display: "flex", gap: "4px" }}>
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

      {/* Attempt Breakdown Modal */}
      {selectedReport && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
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
            style={{ width: "100%", maxWidth: "500px", padding: "20px", position: "relative" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>{selectedReport.test_title}</h3>
                <div style={{ fontSize: "12px", color: "#64748b" }}>{selectedReport.course_name}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                style={{ border: "none", background: "transparent", cursor: "pointer", color: "#64748b" }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
              <div style={{ padding: "12px", background: "#f8fafc", borderRadius: "8px" }}>
                <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>SCORE</div>
                <div style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a" }}>
                  {Number(selectedReport.score || 0).toFixed(2)} / {selectedReport.total_marks}
                </div>
              </div>
              <div style={{ padding: "12px", background: "#eef2ff", borderRadius: "8px" }}>
                <div style={{ fontSize: "11px", color: "#4338ca", fontWeight: 600 }}>MY RANK</div>
                <div style={{ fontSize: "18px", fontWeight: 800, color: "#312e81" }}>
                  {selectedReport.rank && Number(selectedReport.score) > 0
                    ? `#${selectedReport.rank}${selectedReport.total_candidates ? ` / ${selectedReport.total_candidates}` : ""}`
                    : "—"}
                </div>
              </div>
              <div style={{ padding: "12px", background: "#ecfdf5", borderRadius: "8px" }}>
                <div style={{ fontSize: "11px", color: "#047857", fontWeight: 600 }}>CORRECT</div>
                <div style={{ fontSize: "16px", fontWeight: 700, color: "#065f46" }}>{selectedReport.correct_count}</div>
              </div>
              <div style={{ padding: "12px", background: "#fef2f2", borderRadius: "8px" }}>
                <div style={{ fontSize: "11px", color: "#b91c1c", fontWeight: 600 }}>INCORRECT</div>
                <div style={{ fontSize: "16px", fontWeight: 700, color: "#991b1b" }}>{selectedReport.incorrect_count}</div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#475569" }}>
              <span>Accuracy: <strong>{selectedReport.accuracy}%</strong></span>
              <span>Unattempted: <strong>{selectedReport.unattempted_count}</strong></span>
              <span>Time: <strong>{formatDuration(selectedReport.time_taken_seconds)}</strong></span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ResultsPage;
