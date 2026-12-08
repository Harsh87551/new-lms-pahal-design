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
} from "lucide-react";
import { lmsAPI, getBackendOrigin } from "../services/api";
import AdminLayout from "../components/layout/AdminLayout";
import "./TestSeriesPage.css";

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

  const creativeSum = Object.values(evalInputs).reduce(
    (sum, item) => sum + (Number(item?.marks) || 0),
    0
  );
  const nonCreative = Number(submission?.non_creative_score || 0);
  const projectedTotal = Number((nonCreative + creativeSum).toFixed(2));
  const creativeQuestions = (submission?.questions || []).filter((q) => q.is_creative);

  const headerActions = (
    <div className="cv-header-actions">
      <button
        type="button"
        className="cv-btn-secondary"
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
          ? `Student: ${submission.student_name || "Student"} · Test: ${submission.test_title || "Test"}${
              submission.creative_faculty_name ? ` · Assigned Faculty: ${submission.creative_faculty_name}` : ""
            }`
          : "Review uploaded creative sheets, assign marks, and publish student result."
      }
      actions={headerActions}
    >
      <div className="cv-modern-container" style={{ maxWidth: "1060px", margin: "0 auto" }}>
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
              borderRadius: "12px",
              padding: "48px 24px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "14px",
            }}
          >
            Loading student sheets and creative responses...
          </div>
        ) : errorMsg || !submission ? (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #fecaca",
              borderRadius: "12px",
              padding: "36px 24px",
              textAlign: "center",
              color: "#b91c1c",
            }}
          >
            <AlertCircle size={28} style={{ marginBottom: "8px" }} />
            <div style={{ fontSize: "15px", fontWeight: 700, marginBottom: "12px" }}>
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
          <form onSubmit={handleEvalSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            {/* Top Student & Score Summary Card */}
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "18px 20px",
                boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  marginBottom: "14px",
                  paddingBottom: "12px",
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>
                    {submission.student_name}
                  </span>
                  <span style={{ fontSize: "12.5px", color: "#64748b" }}>
                    · {submission.test_title}
                  </span>
                  {submission.creative_faculty_name && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#6b21a8",
                        background: "#faf5ff",
                        border: "1px solid #e9d5ff",
                        padding: "3px 10px",
                        borderRadius: "999px",
                      }}
                    >
                      <UserCheck size={12} />
                      <span>Assigned Faculty: {submission.creative_faculty_name}</span>
                    </span>
                  )}
                </div>

                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    padding: "4px 10px",
                    borderRadius: "999px",
                    background: submission.status === "Pending Evaluation" ? "#fef3c7" : "#dcfce7",
                    color: submission.status === "Pending Evaluation" ? "#b45309" : "#15803d",
                  }}
                >
                  {submission.status || "Pending Evaluation"}
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: "12px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "10px",
                  padding: "14px 16px",
                }}
              >
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>NON-CREATIVE (AUTO)</div>
                  <div style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a", marginTop: "2px" }}>
                    {nonCreative.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>CREATIVE MARKS</div>
                  <div style={{ fontSize: "18px", fontWeight: 800, color: "#d97706", marginTop: "2px" }}>
                    {creativeSum.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>PROJECTED TOTAL</div>
                  <div style={{ fontSize: "18px", fontWeight: 800, color: "#059669", marginTop: "2px" }}>
                    {projectedTotal} / {submission.total_marks}
                  </div>
                </div>
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#64748b",
                      marginBottom: "4px",
                    }}
                  >
                    EVALUATOR / FACULTY NAME
                  </label>
                  <input
                    type="text"
                    className="cv-input"
                    style={{ height: "34px", fontSize: "13px", padding: "4px 10px" }}
                    placeholder="Faculty Name"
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
                  padding: "32px",
                  textAlign: "center",
                  color: "#64748b",
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                }}
              >
                <Award size={28} style={{ color: "#94a3b8", marginBottom: "8px" }} />
                <div>No Creative questions found in this test.</div>
              </div>
            ) : (
              creativeQuestions.map((q) => {
                const ans = q.student_answer && typeof q.student_answer === "object" ? q.student_answer : null;
                const subpartsObj = ans?.subparts && typeof ans.subparts === "object" ? ans.subparts : {};
                const subpartKeys = Object.keys(subpartsObj).sort((a, b) => Number(a) - Number(b));
                const currentInput = evalInputs[q.id] || { marks: "", feedback: "" };

                return (
                  <div
                    key={q.id}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      padding: "18px 20px",
                      background: "#ffffff",
                      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "12px",
                        marginBottom: "10px",
                      }}
                    >
                      <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#1e293b" }}>
                        Question #{q.number} · <span style={{ color: "#2563eb" }}>{q.section_name}</span>
                      </div>
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 700,
                          padding: "3px 10px",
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
                        fontSize: "13.5px",
                        color: "#334155",
                        background: "#f8fafc",
                        padding: "12px 14px",
                        borderRadius: "8px",
                        marginBottom: "14px",
                        lineHeight: 1.55,
                      }}
                      dangerouslySetInnerHTML={{ __html: q.question_text || "" }}
                    />

                    {/* Student Text / Rationale */}
                    {ans?.text && (
                      <div
                        style={{
                          marginBottom: "12px",
                          padding: "10px 14px",
                          background: "#f0fdf4",
                          border: "1px solid #bbf7d0",
                          borderRadius: "8px",
                        }}
                      >
                        <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#166534", marginBottom: "4px" }}>
                          Student Design Notes / Rationale:
                        </div>
                        <div style={{ fontSize: "13px", color: "#14532d", whiteSpace: "pre-wrap" }}>{ans.text}</div>
                      </div>
                    )}

                    {/* Student Sub-part Uploads */}
                    {subpartKeys.length > 0 ? (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                          gap: "12px",
                          marginBottom: "14px",
                        }}
                      >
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
                                gap: "8px",
                              }}
                            >
                              <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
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
                                  <a href={fileUrl} target="_blank" rel="noopener noreferrer" title="Click to view full size">
                                    <img
                                      src={fileUrl}
                                      alt={sp.fileName || `Sub-part ${Number(spIdx) + 1}`}
                                      style={{
                                        width: "100%",
                                        maxHeight: "220px",
                                        objectFit: "contain",
                                        borderRadius: "6px",
                                        border: "1px solid #e2e8f0",
                                        background: "#fff",
                                      }}
                                    />
                                  </a>
                                )
                              ) : (
                                <div style={{ fontSize: "12px", color: "#94a3b8", fontStyle: "italic" }}>
                                  No file uploaded
                                </div>
                              )}
                              {sp.note && (
                                <div
                                  style={{
                                    fontSize: "12px",
                                    color: "#475569",
                                    background: "#fff",
                                    padding: "6px 8px",
                                    borderRadius: "5px",
                                    border: "1px solid #e2e8f0",
                                  }}
                                >
                                  <strong>Note:</strong> {sp.note}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : ans?.image ? (
                      <div style={{ marginBottom: "14px" }}>
                        <a href={resolveUploadUrl(ans.image)} target="_blank" rel="noopener noreferrer">
                          <img
                            src={resolveUploadUrl(ans.image)}
                            alt="Student Answer"
                            style={{
                              maxWidth: "320px",
                              maxHeight: "220px",
                              borderRadius: "8px",
                              border: "1px solid #cbd5e1",
                            }}
                          />
                        </a>
                      </div>
                    ) : !ans?.text ? (
                      <div style={{ fontSize: "12.5px", color: "#94a3b8", fontStyle: "italic", marginBottom: "12px" }}>
                        Student did not submit an answer for this question.
                      </div>
                    ) : null}

                    {/* Faculty Marks & Feedback Inputs */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "180px 1fr",
                        gap: "14px",
                        alignItems: "end",
                        paddingTop: "12px",
                        borderTop: "1px dashed #e2e8f0",
                      }}
                    >
                      <div>
                        <label
                          style={{
                            display: "block",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            color: "#334155",
                            marginBottom: "4px",
                          }}
                        >
                          Marks Awarded (0 - {q.max_marks})
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={q.max_marks}
                          step="0.5"
                          required
                          className="cv-input"
                          style={{ height: "38px", fontWeight: 700 }}
                          placeholder={`0 - ${q.max_marks}`}
                          value={currentInput.marks}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={(e) =>
                            setEvalInputs((prev) => ({
                              ...prev,
                              [q.id]: { ...currentInput, marks: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label
                          style={{
                            display: "block",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            color: "#334155",
                            marginBottom: "4px",
                          }}
                        >
                          Faculty Feedback / Remarks (Optional)
                        </label>
                        <input
                          type="text"
                          className="cv-input"
                          style={{ height: "38px" }}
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

            {/* Footer Action Bar */}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                alignItems: "center",
                gap: "12px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "14px 20px",
              }}
            >
              <button
                type="button"
                className="cv-btn-modal-cancel"
                onClick={() => navigate(backTarget)}
              >
                Cancel
              </button>
              <button type="submit" className="cv-btn-primary" disabled={saving}>
                <ClipboardCheck size={15} />
                <span>{saving ? "Publishing..." : "Submit Marks & Publish Result"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminLayout>
  );
};

export default CreativeEvaluationPage;
