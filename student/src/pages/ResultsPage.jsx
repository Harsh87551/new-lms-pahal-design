import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { FileCheck, Award, TrendingUp, Calendar } from "lucide-react";

const ResultsPage = () => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResults = async () => {
      try {
        const res = await API.get("/tests");
        if (res.data.success) {
          setResults(res.data.results || []);
        }
      } catch (err) {
        console.error("Results error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchResults();
  }, []);

  return (
    <>
      <Header
        title="Exam Results & Performance"
        subtitle="Rank, scores, percentiles, and performance analysis across your tests"
      />

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <FileCheck size={18} color="#4f46e5" />
              <span>Published Scorecards</span>
            </div>
          </div>

          {loading ? (
            <div className="empty-box">Loading test results...</div>
          ) : results.length === 0 ? (
            <div className="empty-box">
              <Award size={40} className="empty-icon" />
              <div className="empty-title">No Results Published Yet</div>
              <div className="empty-desc">Your test scores and percentiles will appear here once reviewed.</div>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Test / Exam</th>
                    <th>Course & Batch</th>
                    <th>Marks Obtained</th>
                    <th>Max Marks</th>
                    <th>Rank</th>
                    <th>Percentile</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, idx) => {
                    const isPassed = String(r.status || "").toLowerCase().includes("pass");
                    return (
                      <tr key={r.id || idx}>
                        <td style={{ color: "var(--text-muted)" }}>{idx + 1}</td>
                        <td style={{ fontWeight: 700, color: "var(--text-main)" }}>
                          {r.test_title || `Test #${r.test_id}`}
                        </td>
                        <td>
                          <span style={{ fontSize: "12.5px" }}>{r.course || "—"}</span>
                          {r.batch && <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{r.batch}</div>}
                        </td>
                        <td style={{ fontWeight: 800, color: isPassed ? "#16a34a" : "#d97706", fontSize: "14px" }}>
                          {r.marks_obtained}
                        </td>
                        <td style={{ fontWeight: 600 }}>{r.max_marks || "100"}</td>
                        <td style={{ fontWeight: 700, color: "#2563eb" }}>
                          {r.rank ? `#${r.rank}` : "—"}
                        </td>
                        <td>
                          <span className="badge badge-secondary">{r.percentile || "—"}%</span>
                        </td>
                        <td style={{ color: "#64748b" }}>
                          {r.result_date ? new Date(r.result_date).toLocaleDateString("en-IN") : "—"}
                        </td>
                        <td>
                          <span className={`badge ${isPassed ? "badge-success" : "badge-warning"}`}>
                            ● {r.status || "Recorded"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default ResultsPage;
