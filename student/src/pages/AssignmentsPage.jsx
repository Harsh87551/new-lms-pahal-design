import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { FileText, Calendar, CheckCircle, Upload, AlertCircle, Award } from "lucide-react";

const AssignmentsPage = () => {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissionText, setSubmissionText] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    try {
      const res = await API.get("/assignments");
      if (res.data.success) {
        setAssignments(res.data.assignments || []);
      }
    } catch (err) {
      console.error("Assignments error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSubmitModal = (assign) => {
    setSelectedAssignment(assign);
    setSubmissionText(assign.submission?.submission_text || "");
    setFileUrl(assign.submission?.file_url || "");
    setFileName(assign.submission?.file_name || "");
    setMsg("");
    setErr("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSubmitting(true);
    try {
      const res = await API.post(`/assignments/${selectedAssignment.id}/submit`, {
        submissionText,
        fileUrl,
        fileName,
      });
      if (res.data.success) {
        setMsg("Assignment submitted successfully!");
        fetchAssignments();
        setTimeout(() => setSelectedAssignment(null), 1500);
      }
    } catch (e) {
      setErr(e.response?.data?.message || "Failed to submit assignment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Header
        title="Assignments"
        subtitle="Check homework, submit your work, and view grades & feedback"
      />

      <div className="page-body">
        {loading ? (
          <div className="empty-box">Loading assignments...</div>
        ) : assignments.length === 0 ? (
          <div className="empty-box">
            <FileText size={40} className="empty-icon" />
            <div className="empty-title">No Assignments Due</div>
            <div className="empty-desc">New design briefs and assignments will be listed here.</div>
          </div>
        ) : (
          <div className="responsive-auto-grid">
            {assignments.map((a) => {
              const sub = a.submission;
              return (
                <div key={a.id} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                      <span className={`badge ${a.isSubmitted ? "badge-success" : "badge-warning"}`}>
                        ● {a.isSubmitted ? "Submitted" : "Pending Submission"}
                      </span>
                      {a.total_marks && (
                        <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>
                          Max Marks: {a.total_marks}
                        </span>
                      )}
                    </div>

                    <h3 style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)", marginBottom: "8px" }}>
                      {a.title}
                    </h3>

                    <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "14px" }}>
                      {a.description}
                    </p>

                    <div
                      className="card-subtle"
                      style={{
                        padding: "10px 12px",
                        fontSize: "12.5px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#64748b" }}>
                        <Calendar size={14} />
                        <span>Due Date: <b>{a.due_date ? new Date(a.due_date).toLocaleDateString("en-IN") : "No deadline"}</b></span>
                      </div>

                      {sub?.marks_awarded !== undefined && sub?.marks_awarded !== null && (
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#059669" }}>
                          <Award size={14} />
                          <span>Score: <b>{sub.marks_awarded} / {a.total_marks}</b></span>
                        </div>
                      )}

                      {sub?.feedback && (
                        <div style={{ color: "#2563eb", fontStyle: "italic", marginTop: "2px" }}>
                          Feedback: "{sub.feedback}"
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ marginTop: "16px", paddingTop: "12px", borderTop: "1px solid #f1f5f9" }}>
                    <button
                      onClick={() => handleOpenSubmitModal(a)}
                      className={`btn ${a.isSubmitted ? "btn-secondary" : "btn-primary"}`}
                      style={{ width: "100%" }}
                    >
                      <Upload size={15} />
                      <span>{a.isSubmitted ? "Update Submission" : "Submit Work"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Submission Modal */}
        {selectedAssignment && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15, 23, 42, 0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: "20px",
            }}
          >
            <div
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "14px",
                width: "100%",
                maxWidth: "500px",
                padding: "26px",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.4)",
              }}
            >
              <h3 style={{ fontSize: "17px", fontWeight: 800, color: "var(--text-main)", marginBottom: "4px" }}>
                Submit Assignment
              </h3>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "18px" }}>
                {selectedAssignment.title}
              </p>

              {msg && (
                <div style={{ padding: "10px", background: "#dcfce7", color: "#15803d", borderRadius: "6px", fontSize: "13px", marginBottom: "14px" }}>
                  {msg}
                </div>
              )}
              {err && (
                <div style={{ padding: "10px", background: "#fee2e2", color: "#b91c1c", borderRadius: "6px", fontSize: "13px", marginBottom: "14px" }}>
                  {err}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                    Submission Notes / Write-up
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Enter write-up, explanation or project description..."
                    value={submissionText}
                    onChange={(e) => setSubmissionText(e.target.value)}
                    style={{ width: "100%", padding: "10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "8px", outline: "none" }}
                  />
                </div>

                <div style={{ marginBottom: "20px" }}>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                    Attachment / Drive File URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/... or uploaded link"
                    value={fileUrl}
                    onChange={(e) => setFileUrl(e.target.value)}
                    style={{ width: "100%", padding: "10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "8px", outline: "none" }}
                  />
                </div>

                <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                  <button type="button" onClick={() => setSelectedAssignment(null)} className="btn btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="btn btn-primary">
                    {submitting ? "Uploading..." : "Confirm & Submit"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default AssignmentsPage;
