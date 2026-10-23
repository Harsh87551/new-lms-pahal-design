import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCw,
  CheckSquare,
  FileCheck,
  Calendar,
  Award,
  Clock,
  X,
  ExternalLink,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";

export default function LmsAssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("assignments"); // 'assignments' | 'submissions'
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  // Drawer / Modal states
  const [showCreateDrawer, setShowCreateDrawer] = useState(false);
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [gradingSubmission, setGradingSubmission] = useState(null);

  // Form states
  const [formTitle, setFormTitle] = useState("");
  const [formDueDate, setFormDueDate] = useState("");
  const [formMaxMarks, setFormMaxMarks] = useState(50);
  const [formDesc, setFormDesc] = useState("");

  // Grade form states
  const [gradeMarks, setGradeMarks] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchAssignments = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await lmsAPI.getAssignments();
      if (res.data?.success) {
        const list = res.data.assignments || [];
        setAssignments(list);

        // Fetch submissions for the first assignment or all
        if (list.length > 0) {
          try {
            const subRes = await lmsAPI.getSubmissions(list[0].id);
            if (subRes.data?.success) {
              setSubmissions(subRes.data.submissions || []);
            }
          } catch (e) {
            console.warn("Could not fetch submissions for assignment:", e);
          }
        }
        if (isManual) showSuccess("Assignments refreshed.");
      }
    } catch (err) {
      console.error("Failed to fetch assignments:", err);
      showError("Failed to load assignments.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, []);

  const stats = useMemo(() => {
    const total = assignments.length;
    const active = assignments.filter((a) => a.status === "Active" || !a.status).length;
    const totalSubs = submissions.length;
    const graded = submissions.filter((s) => s.status === "Graded").length;
    return { total, active, totalSubs, graded };
  }, [assignments, submissions]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      return (
        debouncedSearch === "" ||
        (a.title && a.title.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (a.subject_name && a.subject_name.toLowerCase().includes(debouncedSearch.toLowerCase()))
      );
    });
  }, [assignments, debouncedSearch]);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      return (
        debouncedSearch === "" ||
        (s.student_name && s.student_name.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (s.assignment_title && s.assignment_title.toLowerCase().includes(debouncedSearch.toLowerCase()))
      );
    });
  }, [submissions, debouncedSearch]);

  const handleOpenCreate = () => {
    setFormTitle("");
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 7);
    setFormDueDate(tomorrow.toISOString().split("T")[0]);
    setFormMaxMarks(50);
    setFormDesc("");
    setShowCreateDrawer(true);
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Assignment title is required.");
      return;
    }
    setSubmitting(true);
    try {
      await lmsAPI.createAssignment({
        title: formTitle,
        due_date: formDueDate,
        max_marks: formMaxMarks,
        description: formDesc,
      });
      showSuccess(`Assignment "${formTitle}" published successfully.`);
      setShowCreateDrawer(false);
      fetchAssignments();
    } catch (err) {
      console.error("Save assignment error:", err);
      showError("Failed to create assignment.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenGrade = (sub) => {
    setGradingSubmission(sub);
    setGradeMarks(sub.marks_obtained !== null ? String(sub.marks_obtained) : "");
    setGradeFeedback(sub.feedback || "");
    setShowGradeModal(true);
  };

  const handleSaveGrade = async (e) => {
    e.preventDefault();
    if (!gradingSubmission) return;
    setSubmitting(true);
    try {
      await lmsAPI.gradeSubmission(gradingSubmission.id, {
        marks_obtained: Number(gradeMarks),
        feedback: gradeFeedback,
      });
      showSuccess("Submission graded successfully.");
      setShowGradeModal(false);
      fetchAssignments();
    } catch (err) {
      console.error("Grade error:", err);
      showError("Failed to grade submission.");
    } finally {
      setSubmitting(false);
    }
  };

  const assignmentActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchAssignments(true)}
        disabled={refreshing}
      >
        <RotateCw size={14} className={refreshing ? "fa-spin" : ""} />
        <span>Refresh</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={handleOpenCreate}
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Assignment</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Assignments & Submissions"
      pageName="Assignments & Submissions"
      icon={<CheckSquare size={24} className="lead-page-title-icon" />}
      subtitle="Assign sketching challenges, studio tasks, portfolio critiques, and grade student submissions."
      actions={assignmentActions}
    >
      <div className="content-wrapper">
        <div className="cv-modern-container">

          {/* 4 KPI Cards */}
          <div className="cv-kpi-grid">
            <div className="cv-kpi-card cv-card-blue">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL ASSIGNMENTS</span>
                <span className="cv-kpi-chip cv-chip-blue">Tasks</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#1e3a8a" }}>
                {stats.total}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-green">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">ACTIVE DEADLINES</span>
                <span className="cv-kpi-chip cv-chip-green">In Progress</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.active}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-purple">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">SUBMISSIONS RECEIVED</span>
                <span className="cv-kpi-chip cv-chip-purple">Submitted</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#581c87" }}>
                {stats.totalSubs}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-red">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">GRADED & REVIEWED</span>
                <span className="cv-kpi-chip cv-chip-red">Critiqued</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.graded}
              </div>
            </div>
          </div>

          {/* Tabs: Assignments vs Submissions */}
          <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
            <button
              type="button"
              onClick={() => setActiveTab("assignments")}
              style={{
                padding: "8px 18px",
                fontSize: "13.5px",
                fontWeight: "700",
                borderRadius: "6px",
                border: "1px solid",
                borderColor: activeTab === "assignments" ? "#7c3aed" : "#cbd5e1",
                background: activeTab === "assignments" ? "#7c3aed" : "#fff",
                color: activeTab === "assignments" ? "#fff" : "#475569",
                cursor: "pointer",
              }}
            >
              Assignments Directory ({assignments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("submissions")}
              style={{
                padding: "8px 18px",
                fontSize: "13.5px",
                fontWeight: "700",
                borderRadius: "6px",
                border: "1px solid",
                borderColor: activeTab === "submissions" ? "#7c3aed" : "#cbd5e1",
                background: activeTab === "submissions" ? "#7c3aed" : "#fff",
                color: activeTab === "submissions" ? "#fff" : "#475569",
                cursor: "pointer",
              }}
            >
              Student Submissions & Grading ({submissions.length})
            </button>
          </div>

          {/* Table */}
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
            {activeTab === "assignments" ? (
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", height: "40px", color: "#475569", fontWeight: "700" }}>
                    <th style={{ padding: "8px 16px", width: "40px" }}>#</th>
                    <th style={{ padding: "8px 16px" }}>Assignment Task</th>
                    <th style={{ padding: "8px 16px" }}>Subject</th>
                    <th style={{ padding: "8px 16px" }}>Due Date</th>
                    <th style={{ padding: "8px 16px" }}>Max Points</th>
                    <th style={{ padding: "8px 16px" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        Loading assignments...
                      </td>
                    </tr>
                  ) : filteredAssignments.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        No assignments found.
                      </td>
                    </tr>
                  ) : (
                    filteredAssignments.map((a, idx) => (
                      <tr key={a.id} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                        <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>{idx + 1}</td>
                        <td style={{ padding: "8px 16px" }}>
                          <div style={{ fontWeight: "600", color: "#0f172a" }}>{a.title}</div>
                          {a.description && (
                            <div style={{ fontSize: "11.5px", color: "#64748b", maxWidth: "340px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {a.description}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ background: "#f1f5f9", color: "#334155", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "500" }}>
                            {a.subject_name || "General Studio"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                            <Calendar size={13} />
                            {a.due_date ? String(a.due_date).split("T")[0] : "Open"}
                          </div>
                        </td>
                        <td style={{ padding: "8px 16px", fontWeight: "700", color: "#4338ca" }}>
                          {a.max_marks || 50} pts
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "600", color: "#15803d", background: "#dcfce7", padding: "3px 10px", borderRadius: "12px" }}>
                            <CheckCircle2 size={12} />
                            Active
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", height: "40px", color: "#475569", fontWeight: "700" }}>
                    <th style={{ padding: "8px 16px", width: "40px" }}>#</th>
                    <th style={{ padding: "8px 16px" }}>Student</th>
                    <th style={{ padding: "8px 16px" }}>Assignment</th>
                    <th style={{ padding: "8px 16px" }}>Submission File</th>
                    <th style={{ padding: "8px 16px" }}>Marks Obtained</th>
                    <th style={{ padding: "8px 16px", width: "110px", textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        No submissions recorded for this assignment yet.
                      </td>
                    </tr>
                  ) : (
                    submissions.map((sub, idx) => {
                      const isGraded = sub.status === "Graded" || sub.marks_obtained !== null;

                      return (
                        <tr key={sub.id} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                          <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>{idx + 1}</td>
                          <td style={{ padding: "8px 16px", fontWeight: "600", color: "#0f172a" }}>
                            {sub.student_name || `Student #${sub.student_id}`}
                          </td>
                          <td style={{ padding: "8px 16px", color: "#475569" }}>
                            {sub.assignment_title || "Studio Challenge"}
                          </td>
                          <td style={{ padding: "8px 16px" }}>
                            {sub.file_url ? (
                              <a
                                href={sub.file_url}
                                target="_blank"
                                rel="noreferrer"
                                style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#4f46e5", fontWeight: "500" }}
                              >
                                View Artwork <ExternalLink size={12} />
                              </a>
                            ) : (
                              <span style={{ color: "#94a3b8" }}>No file attached</span>
                            )}
                          </td>
                          <td style={{ padding: "8px 16px" }}>
                            {isGraded ? (
                              <span style={{ fontWeight: "700", color: "#15803d", background: "#dcfce7", padding: "3px 8px", borderRadius: "4px" }}>
                                {sub.marks_obtained} pts
                              </span>
                            ) : (
                              <span style={{ color: "#b45309", background: "#fef3c7", padding: "3px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "700" }}>
                                Pending Review
                              </span>
                            )}
                          </td>
                          <td style={{ padding: "8px 16px", textAlign: "right" }}>
                            <button
                              type="button"
                              onClick={() => handleOpenGrade(sub)}
                              style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "4px 10px", fontSize: "12px", fontWeight: "600", color: "#4338ca", cursor: "pointer" }}
                            >
                              {isGraded ? "Edit Grade" : "Grade"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Create Assignment Drawer */}
        {showCreateDrawer && (
          <div
            style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.45)", zIndex: 1050, display: "flex", justifyContent: "flex-end" }}
            onClick={() => setShowCreateDrawer(false)}
          >
            <div
              style={{ width: "420px", height: "100%", background: "#fff", boxShadow: "-4px 0 24px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: "#0f172a" }}>
                  Create Design Assignment
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreateDrawer(false)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveAssignment} style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div style={{ flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Assignment Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 3D Model Making with Clay & Wire"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Submission Deadline
                    </label>
                    <input
                      type="date"
                      value={formDueDate}
                      onChange={(e) => setFormDueDate(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Maximum Points / Marks
                    </label>
                    <input
                      type="number"
                      value={formMaxMarks}
                      onChange={(e) => setFormMaxMarks(Number(e.target.value))}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Brief & Instructions
                    </label>
                    <textarea
                      rows={5}
                      placeholder="Specify dimensions, materials allowed, submission format (PDF / Image), and evaluation criteria..."
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px", resize: "vertical" }}
                    />
                  </div>
                </div>

                <div style={{ padding: "16px 20px", borderTop: "1px solid #e2e8f0", background: "#f8fafc", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setShowCreateDrawer(false)}
                    style={{ padding: "8px 16px", fontSize: "13px", fontWeight: "600", color: "#475569", background: "#fff", border: "1px solid #cbd5e1", borderRadius: "6px", cursor: "pointer" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ padding: "8px 18px", fontSize: "13px", fontWeight: "600", color: "#fff", background: "#7c3aed", border: "none", borderRadius: "6px", cursor: "pointer" }}
                  >
                    {submitting ? "Publishing..." : "Publish Task"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Grade Modal */}
        {showGradeModal && gradingSubmission && (
          <div
            style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.5)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center" }}
            onClick={() => setShowGradeModal(false)}
          >
            <div
              style={{ width: "450px", background: "#fff", borderRadius: "8px", overflow: "hidden", boxShadow: "0 10px 25px rgba(0,0,0,0.2)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: "15px", fontWeight: "700" }}>
                  Grade Student Submission: {gradingSubmission.student_name}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGradeModal(false)}
                  style={{ background: "none", border: "none", cursor: "pointer" }}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveGrade} style={{ padding: "20px" }}>
                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "6px" }}>
                    Marks Awarded
                  </label>
                  <input
                    type="number"
                    value={gradeMarks}
                    onChange={(e) => setGradeMarks(e.target.value)}
                    required
                    style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                  />
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "6px" }}>
                    Mentor Critique & Feedback
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Provide constructive critique on concept, composition, shading, perspective..."
                    value={gradeFeedback}
                    onChange={(e) => setGradeFeedback(e.target.value)}
                    style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setShowGradeModal(false)}
                    style={{ padding: "6px 14px", border: "1px solid #cbd5e1", background: "#fff", borderRadius: "4px", fontSize: "12.5px", cursor: "pointer" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ padding: "6px 16px", background: "#7c3aed", color: "#fff", border: "none", borderRadius: "4px", fontSize: "12.5px", fontWeight: "600", cursor: "pointer" }}
                  >
                    {submitting ? "Saving..." : "Submit Grade"}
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
