import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  X,
  FileText,
  ExternalLink,
  Award,
  UserCheck,
  Sparkles,
  Calculator,
  TrendingUp,
  MessageSquare,
  ZoomIn,
  Image as ImageIcon,
  Clock,
  Upload,
} from "lucide-react";
import { lmsAPI, getBackendOrigin } from "../services/api";
import AdminLayout from "../components/layout/AdminLayout";
import "./TestSeriesPage.css";
import "./CreativeEvaluationPage.css";

export const CreativeEvaluationPage = () => {
  const navigate = useNavigate();
  const { attemptId } = useParams();
  const [searchParams] = useSearchParams();
  const queryTestId = searchParams.get("testId") || "";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submission, setSubmission] = useState(null);
  const [evalInputs, setEvalInputs] = useState({});
  const [evaluatorName, setEvaluatorName] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState(null);
  const [previewMedia, setPreviewMedia] = useState(null);
  const [uploadingFileForQ, setUploadingFileForQ] = useState({});

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const resolveUploadUrl = (url) => {
    if (!url || typeof url !== "string") return "";
    if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) return url;
    const cleanPath = url.startsWith("/") ? url : `/${url}`;
    return `${getBackendOrigin()}${cleanPath}`;
  };

  const backTarget = (() => {
    const resolvedTestId = queryTestId || submission?.test_id;
    return resolvedTestId ? `/test-reports?testId=${resolvedTestId}` : "/test-reports";
  })();

  const fetchSubmission = useCallback(async () => {
    if (!attemptId) {
      setErrorMsg("Invalid attempt ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await lmsAPI.getAttemptSubmission(attemptId);
      if (res.data?.success && res.data.submission) {
        const sub = res.data.submission;
        setSubmission(sub);
        const initInputs = {};
        (sub.questions || []).forEach((q) => {
          if (q.is_creative) {
            initInputs[q.id] = {
              marks: q.awarded_marks !== "" && q.awarded_marks !== undefined ? String(q.awarded_marks) : "",
              feedback: q.faculty_feedback || "",
              checked_file_url: q.checked_file_url || "",
              checked_file_name: q.checked_file_name || "",
            };
          }
        });
        setEvalInputs(initInputs);
        setEvaluatorName(sub.evaluated_by || sub.creative_faculty_name || "");
      } else {
        setErrorMsg("Could not load student submission.");
      }
    } catch (err) {
      console.error("Failed to load submission for evaluation:", err);
      setErrorMsg(err.response?.data?.message || "Failed to load student submission.");
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    fetchSubmission();
  }, [fetchSubmission]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") setPreviewMedia(null);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  const handleUploadCheckedDoc = async (qId, file) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast("error", "File size must be under 20 MB.");
      return;
    }
    setUploadingFileForQ((prev) => ({ ...prev, [qId]: true }));
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await lmsAPI.uploadTestImage(formData);
      if (res.data?.success && res.data.url) {
        setEvalInputs((prev) => ({
          ...prev,
          [qId]: {
            ...(prev[qId] || { marks: "", feedback: "" }),
            checked_file_url: res.data.url,
            checked_file_name: file.name || res.data.fileName || "checked_sheet.pdf",
          },
        }));
        showToast("success", "Marked document uploaded successfully.");
      } else {
        showToast("error", res.data?.message || "Failed to upload marked document.");
      }
    } catch (err) {
      console.error("Upload checked doc error:", err);
      showToast("error", err.response?.data?.message || "Failed to upload marked document.");
    } finally {
      setUploadingFileForQ((prev) => ({ ...prev, [qId]: false }));
    }
  };

  const handleEvalSubmit = async (e) => {
    e.preventDefault();
    if (!submission) return;
    setSaving(true);
    try {
      const res = await lmsAPI.evaluateAttemptSubmission(submission.id, {
        marks_by_question: evalInputs,
        evaluated_by: evaluatorName,
      });
      if (res.data?.success) {
        showToast("success", res.data.message || "Creative evaluation submitted!");
        setTimeout(() => {
          navigate(backTarget);
        }, 550);
      } else {
        showToast("error", res.data?.message || "Failed to save evaluation.");
      }
    } catch (err) {
      console.error("Evaluation submit error:", err);
      showToast("error", err.response?.data?.message || "Failed to submit marks.");
    } finally {
      setSaving(false);
    }
  };

  const creativeQuestions = (submission?.questions || []).filter((q) => q.is_creative);
  const creativeSum = Object.values(evalInputs).reduce(
    (sum, item) => sum + (Number(item?.marks) || 0),
    0
  );
  const nonCreative = Number(submission?.non_creative_score || 0);
  const totalMaxMarks = Number(submission?.total_marks || 0);
  const projectedTotal = Number((nonCreative + creativeSum).toFixed(2));
  const projectedPct = totalMaxMarks > 0 ? Math.min(100, Math.round((projectedTotal / totalMaxMarks) * 1000) / 10) : 0;
  const gradedCount = creativeQuestions.filter((q) => {
    const val = evalInputs[q.id]?.marks;
    return val !== "" && val !== undefined && !Number.isNaN(Number(val));
  }).length;
  const studentInitial = String(submission?.student_name || "S").trim().charAt(0).toUpperCase();

  const headerActions = (
    <div className="cv-header-actions">
      <button
        type="button"
        className="cv-btn-secondary"
        style={{
          background: "#ffffff",
          border: "1px solid #cbd5e1",
          borderRadius: "8px",
          padding: "8px 14px",
          fontWeight: 600,
          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.05)",
        }}
        onClick={() => navigate(backTarget)}
      >
        <ChevronLeft size={15} />
        <span>Back to Test Reports</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Faculty Creative Evaluation"
      pageName="Creative Evaluation"
      icon={<ClipboardCheck size={24} className="lead-page-title-icon" />}
      subtitle={
        submission
          ? `Review uploaded sheets & assign marks for ${submission.student_name || "Student"}`
          : "Review uploaded creative sheets, assign marks, and publish student result."
      }
      actions={headerActions}
    >
      <div className="cv-modern-container ce-page">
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

        {loading ? (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "14px",
              padding: "56px 24px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "14.5px",
              boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
            }}
          >
            Loading student sheets and creative responses...
          </div>
        ) : errorMsg || !submission ? (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #fecaca",
              borderRadius: "14px",
              padding: "40px 24px",
              textAlign: "center",
              color: "#b91c1c",
              boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
            }}
          >
            <AlertCircle size={32} style={{ marginBottom: "10px" }} />
            <div style={{ fontSize: "15.5px", fontWeight: 700, marginBottom: "14px" }}>
              {errorMsg || "Submission not found."}
            </div>
            <button
              type="button"
              className="cv-btn-primary"
              onClick={() => navigate(backTarget)}
            >
              <ChevronLeft size={14} />
              <span>Return to Test Reports</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleEvalSubmit} className="ce-form">
            {/* Hero Student & Score Overview Card */}
            <div className="ce-hero-card">
              {/* Top Identity Banner */}
              <div className="ce-hero-banner">
                <div className="ce-student-wrap">
                  <div className="ce-avatar">
                    {studentInitial}
                  </div>
                  <div className="ce-student-meta">
                    <div className="ce-student-title-row">
                      <h2 className="ce-student-name">
                        {submission.student_name}
                      </h2>
                      <span className="ce-test-pill">
                        {submission.test_title}
                      </span>
                    </div>
                    <div className="ce-submeta-row">
                      {submission.creative_faculty_name && (
                        <span className="ce-faculty-pill">
                          <UserCheck size={12} />
                          <span>Assigned Faculty: {submission.creative_faculty_name}</span>
                        </span>
                      )}
                      <span className="ce-progress-text">
                        Creative Progress: <strong style={{ color: "#0f172a" }}>{gradedCount} / {creativeQuestions.length}</strong> graded
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      padding: "6px 14px",
                      borderRadius: "999px",
                      background: submission.status === "Pending Evaluation" ? "#fef3c7" : "#dcfce7",
                      color: submission.status === "Pending Evaluation" ? "#b45309" : "#15803d",
                      border: `1px solid ${submission.status === "Pending Evaluation" ? "#fde68a" : "#bbf7d0"}`,
                    }}
                  >
                    {submission.status === "Pending Evaluation" ? <Clock size={13} /> : <CheckCircle2 size={13} />}
                    <span>{submission.status || "Pending Evaluation"}</span>
                  </span>
                </div>
              </div>

              {/* 4 KPI Metric Tiles */}
              <div className="ce-kpi-grid">
                {/* Tile 1: Non-Creative */}
                <div
                  className="ce-kpi-tile"
                  style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}
                >
                  <div className="ce-kpi-icon" style={{ background: "#e0e7ff", color: "#4338ca" }}>
                    <Calculator size={18} />
                  </div>
                  <div>
                    <div className="ce-kpi-label" style={{ color: "#64748b" }}>
                      NON-CREATIVE (AUTO)
                    </div>
                    <div className="ce-kpi-value" style={{ color: "#0f172a" }}>
                      {nonCreative.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Tile 2: Creative Marks */}
                <div
                  className="ce-kpi-tile"
                  style={{ background: "#fffbeb", border: "1px solid #fde68a" }}
                >
                  <div className="ce-kpi-icon" style={{ background: "#fef3c7", color: "#d97706" }}>
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <div className="ce-kpi-label" style={{ color: "#92400e" }}>
                      CREATIVE MARKS
                    </div>
                    <div className="ce-kpi-value" style={{ color: "#d97706" }}>
                      {creativeSum.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Tile 3: Projected Total */}
                <div
                  className="ce-kpi-tile"
                  style={{ background: "#ecfdf5", border: "1px solid #a7f3d0" }}
                >
                  <div className="ce-kpi-icon" style={{ background: "#d1fae5", color: "#059669" }}>
                    <TrendingUp size={18} />
                  </div>
                  <div>
                    <div className="ce-kpi-label" style={{ color: "#065f46" }}>
                      PROJECTED TOTAL ({projectedPct}%)
                    </div>
                    <div className="ce-kpi-value" style={{ color: "#059669" }}>
                      {projectedTotal} <span style={{ fontSize: "14px", fontWeight: 600, color: "#047857" }}>/ {submission.total_marks}</span>
                    </div>
                  </div>
                </div>

                {/* Tile 4: Evaluator Name */}
                <div className="ce-evaluator-tile">
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#6b21a8",
                      letterSpacing: "0.04em",
                      marginBottom: "6px",
                    }}
                  >
                    <UserCheck size={12} />
                    <span>EVALUATOR / FACULTY NAME</span>
                  </label>
                  <input
                    type="text"
                    className="ce-evaluator-input"
                    placeholder="Enter Faculty Name"
                    value={evaluatorName}
                    onChange={(e) => setEvaluatorName(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Creative Questions List */}
            {creativeQuestions.length === 0 ? (
              <div
                style={{
                  padding: "40px",
                  textAlign: "center",
                  color: "#64748b",
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "14px",
                }}
              >
                <Award size={32} style={{ color: "#94a3b8", marginBottom: "8px" }} />
                <div style={{ fontSize: "14.5px", fontWeight: 600 }}>No Creative questions found in this test.</div>
              </div>
            ) : (
              creativeQuestions.map((q, qIdx) => {
                const ans = q.student_answer && typeof q.student_answer === "object" ? q.student_answer : null;
                const subpartsObj = ans?.subparts && typeof ans.subparts === "object" ? ans.subparts : {};
                const subpartKeys = Object.keys(subpartsObj).sort((a, b) => Number(a) - Number(b));
                const currentInput = evalInputs[q.id] || { marks: "", feedback: "" };
                const hasMarks = currentInput.marks !== "" && currentInput.marks !== undefined;
                const marksNum = Number(currentInput.marks || 0);
                const maxNum = Number(q.max_marks || 0);
                const isOverMax = hasMarks && marksNum > maxNum;

                return (
                  <div key={q.id} className="ce-question-card">
                    {/* Question Card Header */}
                    <div className="ce-question-header">
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <span
                          style={{
                            background: "#1e293b",
                            color: "#ffffff",
                            fontSize: "12px",
                            fontWeight: 800,
                            padding: "4px 10px",
                            borderRadius: "8px",
                          }}
                        >
                          Question #{q.number || qIdx + 1}
                        </span>
                        <span
                          style={{
                            fontSize: "13px",
                            fontWeight: 700,
                            color: "#2563eb",
                            background: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            padding: "4px 10px",
                            borderRadius: "8px",
                          }}
                        >
                          {q.section_name}
                        </span>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {hasMarks ? (
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 700,
                              padding: "4px 10px",
                              borderRadius: "8px",
                              background: isOverMax ? "#fee2e2" : "#dcfce7",
                              color: isOverMax ? "#b91c1c" : "#15803d",
                            }}
                          >
                            {isOverMax ? `Exceeds Max (${maxNum})` : `Awarded: ${marksNum} / ${maxNum}`}
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 700,
                              padding: "4px 10px",
                              borderRadius: "8px",
                              background: "#fef3c7",
                              color: "#b45309",
                            }}
                          >
                            Pending Marks
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: "12.5px",
                            fontWeight: 800,
                            padding: "4px 12px",
                            borderRadius: "8px",
                            background: "#e0e7ff",
                            color: "#3730a3",
                            whiteSpace: "nowrap",
                          }}
                        >
                          Max Marks: {q.max_marks}
                        </span>
                      </div>
                    </div>

                    {/* Question Body */}
                    <div className="ce-question-body">
                      {/* Question Prompt */}
                      <div
                        className="ce-question-prompt"
                        dangerouslySetInnerHTML={{ __html: q.question_text || "" }}
                      />

                      {/* Student Text / Rationale */}
                      {ans?.text && (
                        <div
                          style={{
                            padding: "12px 16px",
                            background: "#f0fdf4",
                            border: "1px solid #bbf7d0",
                            borderRadius: "10px",
                          }}
                        >
                          <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#166534", marginBottom: "4px" }}>
                            Student Design Notes / Rationale:
                          </div>
                          <div style={{ fontSize: "13.5px", color: "#14532d", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                            {ans.text}
                          </div>
                        </div>
                      )}

                      {/* Student Sub-part Uploads Gallery */}
                      {subpartKeys.length > 0 ? (
                        <div>
                          <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            Submitted Sheets &amp; Attachments ({subpartKeys.length})
                          </div>
                          <div className="ce-attachments-grid">
                            {subpartKeys.map((spIdx) => {
                              const sp = subpartsObj[spIdx] || {};
                              const fileUrl = resolveUploadUrl(sp.fileData);
                              const isPdf =
                                String(sp.fileType || "").includes("pdf") ||
                                String(sp.fileName || "").toLowerCase().endsWith(".pdf") ||
                                fileUrl.toLowerCase().endsWith(".pdf");

                              return (
                                <div key={spIdx} className="ce-attachment-card">
                                  {/* Sub-part Header */}
                                  <div
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      padding: "8px 12px",
                                      background: "#ffffff",
                                      borderBottom: "1px solid #e2e8f0",
                                    }}
                                  >
                                    <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#1e293b" }}>
                                      Sub-part {Number(spIdx) + 1}
                                    </span>
                                    <span
                                      style={{
                                        fontSize: "10.5px",
                                        fontWeight: 700,
                                        padding: "2px 7px",
                                        borderRadius: "6px",
                                        background: isPdf ? "#dbeafe" : "#f3e8ff",
                                        color: isPdf ? "#1d4ed8" : "#7e22ce",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                      }}
                                    >
                                      {isPdf ? <FileText size={11} /> : <ImageIcon size={11} />}
                                      <span>{isPdf ? "PDF" : "IMAGE"}</span>
                                    </span>
                                  </div>

                                  {/* Preview Area */}
                                  <div style={{ padding: "12px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: "10px" }}>
                                    {fileUrl ? (
                                      isPdf ? (
                                        <a
                                          href={fileUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: "8px",
                                            padding: "12px 12px",
                                            background: "#eff6ff",
                                            border: "1px solid #bfdbfe",
                                            borderRadius: "8px",
                                            color: "#1d4ed8",
                                            fontSize: "12.5px",
                                            fontWeight: 600,
                                            textDecoration: "none",
                                          }}
                                        >
                                          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                                            <FileText size={15} style={{ flexShrink: 0 }} />
                                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                              {sp.fileName || "View Uploaded PDF"}
                                            </span>
                                          </span>
                                          <ExternalLink size={13} style={{ flexShrink: 0 }} />
                                        </a>
                                      ) : (
                                        <div style={{ position: "relative" }}>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPreviewMedia({
                                                url: fileUrl,
                                                title: `Question #${q.number || qIdx + 1} · Sub-part ${Number(spIdx) + 1}`,
                                                note: sp.note || "",
                                              })
                                            }
                                            style={{
                                              width: "100%",
                                              padding: 0,
                                              border: "1px solid #e2e8f0",
                                              borderRadius: "8px",
                                              background: "#ffffff",
                                              overflow: "hidden",
                                              cursor: "zoom-in",
                                              display: "block",
                                              position: "relative",
                                            }}
                                            title="Click to inspect full-size artwork"
                                          >
                                            <img
                                              src={fileUrl}
                                              alt={sp.fileName || `Sub-part ${Number(spIdx) + 1}`}
                                              style={{
                                                width: "100%",
                                                height: "210px",
                                                objectFit: "contain",
                                                display: "block",
                                                background: "#ffffff",
                                              }}
                                            />
                                            <span
                                              style={{
                                                position: "absolute",
                                                right: "8px",
                                                bottom: "8px",
                                                background: "rgba(15, 23, 42, 0.72)",
                                                color: "#ffffff",
                                                fontSize: "11px",
                                                fontWeight: 600,
                                                padding: "4px 8px",
                                                borderRadius: "6px",
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "4px",
                                              }}
                                            >
                                              <ZoomIn size={12} />
                                              <span>Zoom</span>
                                            </span>
                                          </button>
                                        </div>
                                      )
                                    ) : (
                                      <div style={{ fontSize: "12.5px", color: "#94a3b8", fontStyle: "italic", textAlign: "center", padding: "24px 0" }}>
                                        No file uploaded
                                      </div>
                                    )}

                                    {sp.note && (
                                      <div
                                        style={{
                                          fontSize: "12px",
                                          color: "#334155",
                                          background: "#ffffff",
                                          padding: "8px 10px",
                                          borderRadius: "6px",
                                          border: "1px solid #e2e8f0",
                                          lineHeight: 1.45,
                                        }}
                                      >
                                        <strong style={{ color: "#0f172a" }}>Student Note:</strong> {sp.note}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : ans?.image ? (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewMedia({
                                url: resolveUploadUrl(ans.image),
                                title: `Question #${q.number || qIdx + 1} · Student Answer`,
                                note: ans.text || "",
                              })
                            }
                            style={{
                              padding: 0,
                              border: "1px solid #cbd5e1",
                              borderRadius: "10px",
                              overflow: "hidden",
                              background: "#ffffff",
                              cursor: "zoom-in",
                              position: "relative",
                              display: "inline-block",
                            }}
                          >
                            <img
                              src={resolveUploadUrl(ans.image)}
                              alt="Student Answer"
                              style={{ maxWidth: "360px", maxHeight: "240px", objectFit: "contain", display: "block" }}
                            />
                            <span
                              style={{
                                position: "absolute",
                                right: "8px",
                                bottom: "8px",
                                background: "rgba(15, 23, 42, 0.72)",
                                color: "#ffffff",
                                fontSize: "11px",
                                fontWeight: 600,
                                padding: "4px 8px",
                                borderRadius: "6px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              <ZoomIn size={12} />
                              <span>Zoom</span>
                            </span>
                          </button>
                        </div>
                      ) : !ans?.text ? (
                        <div style={{ fontSize: "13px", color: "#94a3b8", fontStyle: "italic" }}>
                          Student did not submit an answer for this question.
                        </div>
                      ) : null}
                    </div>

                    {/* Grading & Feedback Footer Dock (Line 1: Marks Awarded + Upload Marked PDF; Line 2: Feedback) */}
                    <div className="ce-grading-dock">
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "24px",
                          flexWrap: "wrap",
                          width: "100%",
                        }}
                      >
                        <div className="ce-marks-row" style={{ marginBottom: 0 }}>
                          <label
                            style={{
                              display: "block",
                              fontSize: "12.5px",
                              fontWeight: 700,
                              color: "#1e293b",
                            }}
                          >
                            Marks Awarded (0 - {q.max_marks})
                          </label>
                          <div className={`ce-marks-box ${isOverMax ? "is-error" : hasMarks ? "is-valid" : ""}`} style={{
                            width: "fit-content"
                          }}>
                            <input
                              type="number"
                              min="0"
                              max={q.max_marks}
                              step="0.5"
                              required
                              className="ce-marks-input"
                              placeholder={`0 - ${q.max_marks}`}
                              value={currentInput.marks}
                              onWheel={(e) => e.currentTarget.blur()}
                              onKeyDown={(e) => {
                                if (["e", "E", "+", "-"].includes(e.key)) {
                                  e.preventDefault();
                                }
                              }}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  setEvalInputs((prev) => ({
                                    ...prev,
                                    [q.id]: { ...currentInput, marks: "" },
                                  }));
                                  return;
                                }
                                const num = Number(raw);
                                const maxAllowed = Number(q.max_marks);
                                if (!Number.isFinite(num) || num < 0) return;
                                if (Number.isFinite(maxAllowed) && num > maxAllowed) {
                                  const prevNum = Number(currentInput.marks);
                                  const safeMarks =
                                    currentInput.marks !== "" && Number.isFinite(prevNum) && prevNum <= maxAllowed
                                      ? currentInput.marks
                                      : String(maxAllowed);
                                  setEvalInputs((prev) => ({
                                    ...prev,
                                    [q.id]: { ...currentInput, marks: safeMarks },
                                  }));
                                  return;
                                }
                                setEvalInputs((prev) => ({
                                  ...prev,
                                  [q.id]: { ...currentInput, marks: raw },
                                }));
                              }}
                              style={{
                                textAlign: "center"
                              }}
                            />
                            <span className="ce-marks-suffix">/ {q.max_marks}</span>
                          </div>
                        </div>

                        {/* Upload Marked / Checked Document (PDF or Image) right after Marks Awarded */}
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: "1 1 280px" }}>
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              fontSize: "12.5px",
                              fontWeight: 700,
                              color: "#1e293b",
                            }}
                          >
                            <Upload size={13} style={{ color: "#2563eb" }} />
                            <span>Checked / Marked Sheet (PDF / Image)</span>
                          </label>

                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", minHeight: "42px" }}>
                            <label
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "7px",
                                height: "42px",
                                background: uploadingFileForQ[q.id] ? "#e2e8f0" : "#eff6ff",
                                color: "#1d4ed8",
                                border: "1.5px dashed #93c5fd",
                                borderRadius: "10px",
                                padding: "0 14px",
                                fontSize: "12.5px",
                                fontWeight: 700,
                                cursor: uploadingFileForQ[q.id] ? "not-allowed" : "pointer",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <Upload size={14} />
                              <span>
                                {uploadingFileForQ[q.id]
                                  ? "Uploading..."
                                  : currentInput.checked_file_url
                                    ? "Replace Marked PDF"
                                    : "Upload Marked PDF / Image"}
                              </span>
                              <input
                                type="file"
                                accept=".pdf,application/pdf,image/*"
                                disabled={Boolean(uploadingFileForQ[q.id])}
                                style={{ display: "none" }}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadCheckedDoc(q.id, f);
                                  e.target.value = "";
                                }}
                              />
                            </label>

                            {currentInput.checked_file_url && (
                              <div
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "8px",
                                  height: "42px",
                                  background: "#f0fdf4",
                                  border: "1px solid #86efac",
                                  borderRadius: "10px",
                                  padding: "0 12px",
                                  fontSize: "12.5px",
                                  fontWeight: 600,
                                  color: "#166534",
                                }}
                              >
                                <FileText size={14} />
                                <span style={{ maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {currentInput.checked_file_name || "Marked_Sheet"}
                                </span>
                                <a
                                  href={resolveUploadUrl(currentInput.checked_file_url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: "#15803d", display: "inline-flex", alignItems: "center", gap: "3px", textDecoration: "underline", fontWeight: 700 }}
                                >
                                  View <ExternalLink size={12} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEvalInputs((prev) => ({
                                      ...prev,
                                      [q.id]: { ...currentInput, checked_file_url: "", checked_file_name: "" },
                                    }))
                                  }
                                  title="Remove uploaded file"
                                  style={{
                                    background: "none",
                                    border: "none",
                                    color: "#dc2626",
                                    cursor: "pointer",
                                    padding: "0 2px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                  }}
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="ce-feedback-row">
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "5px",
                            fontSize: "12.5px",
                            fontWeight: 700,
                            color: "#1e293b",
                          }}
                        >
                          <MessageSquare size={13} style={{ color: "#64748b" }} />
                          <span>Faculty Feedback / Remarks (Optional)</span>
                        </label>
                        <textarea
                          rows={1}
                          className="ce-feedback-input"
                          placeholder="e.g., Good perspective & proportion; work on shading and line clarity"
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

            {/* Sticky Bottom Publish Bar */}
            <div className="ce-sticky-footer">
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap", fontSize: "13px", color: "#475569", fontWeight: 600 }}>
                <span>
                  Graded: <strong style={{ color: "#0f172a" }}>{gradedCount}/{creativeQuestions.length}</strong> Questions
                </span>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <span>
                  Projected Score: <strong style={{ color: "#059669" }}>{projectedTotal} / {submission.total_marks} ({projectedPct}%)</strong>
                </span>
              </div>

              <div className="ce-footer-actions">
                <button
                  type="button"
                  className="cv-btn-modal-cancel"
                  style={{ height: "40px", padding: "0 18px", borderRadius: "9px", fontWeight: 600 }}
                  onClick={() => navigate(backTarget)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cv-btn-primary"
                  disabled={saving}
                  style={{
                    height: "40px",
                    padding: "0 20px",
                    borderRadius: "9px",
                    fontWeight: 700,
                    background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
                    boxShadow: "0 4px 12px rgba(37, 99, 235, 0.28)",
                  }}
                >
                  <ClipboardCheck size={15} />
                  <span>{saving ? "Publishing..." : "Submit Marks & Publish Result"}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Fullscreen Artwork Lightbox Modal */}
        {previewMedia && (
          <div
            onClick={() => setPreviewMedia(null)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15, 23, 42, 0.84)",
              backdropFilter: "blur(4px)",
              zIndex: 2000,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "24px",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#ffffff",
                borderRadius: "16px",
                maxWidth: "960px",
                width: "100%",
                maxHeight: "90vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
              }}
            >
              <div
                style={{
                  padding: "14px 20px",
                  borderBottom: "1px solid #e2e8f0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "#f8fafc",
                }}
              >
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                  {previewMedia.title}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <a
                    href={previewMedia.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#2563eb",
                      textDecoration: "none",
                      padding: "5px 10px",
                      borderRadius: "6px",
                      background: "#eff6ff",
                      border: "1px solid #bfdbfe",
                    }}
                  >
                    <span>Open Original</span>
                    <ExternalLink size={12} />
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewMedia(null)}
                    style={{
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: "8px",
                      width: "32px",
                      height: "32px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      color: "#334155",
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div
                style={{
                  padding: "20px",
                  overflow: "auto",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "12px",
                  background: "#f1f5f9",
                }}
              >
                <img
                  src={previewMedia.url}
                  alt={previewMedia.title}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "68vh",
                    objectFit: "contain",
                    borderRadius: "10px",
                    background: "#ffffff",
                    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.12)",
                  }}
                />
                {previewMedia.note && (
                  <div
                    style={{
                      width: "100%",
                      background: "#ffffff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      padding: "10px 14px",
                      fontSize: "13px",
                      color: "#334155",
                    }}
                  >
                    <strong>Student Note:</strong> {previewMedia.note}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default CreativeEvaluationPage;
