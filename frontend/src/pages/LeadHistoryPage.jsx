import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Info,
  MessageCircle,
  Plus,
  History,
  X,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import { showSuccess, showError } from "../utils/sweetalert";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import "./LeadHistoryPage.css";

const formatDisplayDate = (raw) => {
  if (!raw) return "—";
  const str = String(raw).trim();
  const d = new Date(str);
  if (!Number.isNaN(d.getTime()) && str.includes("T")) {
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }
  return str;
};

const computeLeadScore = (lead, timelineCount = 0) => {
  if (!lead) return 0;
  let score = 15;
  if (lead.name && lead.name.trim()) score += 10;
  if (lead.contact && lead.contact.trim()) score += 15;
  if (lead.email && lead.email.trim()) score += 15;
  if (Number(lead.verified) === 1) score += 15;
  if (lead.course && lead.course.trim()) score += 10;
  if (lead.owner && lead.owner.trim() && lead.owner !== "Not Yet") score += 10;
  if (lead.leadstatus && lead.leadstatus.toLowerCase() !== "untouched") score += 5;
  if (timelineCount > 1) score += 5;
  return Math.min(100, score);
};

export const LeadHistoryPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const leadId = searchParams.get("id");

  const [lead, setLead] = useState(null);
  const [allLeads, setAllLeads] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [upcomingFollowup, setUpcomingFollowup] = useState("");
  const [prevLead, setPrevLead] = useState(null);
  const [nextLead, setNextLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeTab, setActiveTab] = useState("details");

  // Dropdown metadata for actions
  const [statuses, setStatuses] = useState([]);
  const [substages, setSubstages] = useState([]);
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [branches, setBranches] = useState([]);

  // Timeline quick add
  const [noteText, setNoteText] = useState("");
  const [noteFollowupDate, setNoteFollowupDate] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  // Action Modal state: 'edit' | 'stage' | 'owner' | null
  const [modalMode, setModalMode] = useState(null);
  const [savingAction, setSavingAction] = useState(false);
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    contact: "",
    acontact: "",
    state: "",
    city: "",
    course: "",
    centre: "",
    location_preference: "",
    fee_budget: "",
    grade: "",
    leadstatus: "",
    leadsubstage: "",
    owner: "",
    remarks: "",
    followup_date: "",
  });

  const listIds = useMemo(() => {
    const stateIds = location.state?.leadIds;
    return Array.isArray(stateIds) && stateIds.length > 0 ? stateIds : null;
  }, [location.state]);

  const fetchLeadHistory = useCallback(async () => {
    if (!leadId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const res = await crmAPI.getLeadHistory(leadId);
      if (res.data?.success) {
        setLead(res.data.lead);
        setAllLeads(res.data.allLeads || (res.data.lead ? [res.data.lead] : []));
        setTimeline(res.data.timeline || []);
        setUpcomingFollowup(res.data.upcomingFollowup || "");
        setPrevLead(res.data.prevLead || null);
        setNextLead(res.data.nextLead || null);
      } else {
        setLead(null);
        setLoadError(res.data?.message || "Lead not found.");
      }
    } catch (err) {
      console.error("Failed to load lead history:", err);
      setLead(null);
      setLoadError(
        err.response?.data?.message ||
          err.message ||
          "Lead not found or you do not have permission to view this lead."
      );
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    fetchLeadHistory();
  }, [fetchLeadHistory]);

  useEffect(() => {
    const loadDropdowns = async () => {
      try {
        const [settRes, usrRes] = await Promise.allSettled([
          crmAPI.getOperationalSettings(),
          crmAPI.getUserAccess(),
        ]);
        if (settRes.status === "fulfilled" && settRes.value.data?.success) {
          const d = settRes.value.data;
          if (Array.isArray(d.statuses)) {
            const mainStages = d.statuses
              .filter((s) => Number(s.substage) === 0 && s.leadstatus)
              .map((s) => ({ ID: s.ID, statusname: s.leadstatus }));
            const subStagesList = d.statuses
              .filter((s) => Number(s.substage) === 1 && s.leadstatus)
              .map((s) => ({ ID: s.ID, substage: s.leadstatus }));
            setStatuses(mainStages);
            setSubstages(subStagesList);
          }
          if (Array.isArray(d.courses)) {
            setCourses(d.courses);
          }
          if (Array.isArray(d.branches)) {
            setBranches(d.branches);
          }
        }
        if (usrRes.status === "fulfilled" && usrRes.value.data?.success) {
          setUsers(usrRes.value.data.users || usrRes.value.data.data || []);
        }
      } catch (_) {}
    };
    loadDropdowns();
  }, []);

  // Resolve previous/next IDs (prefer filtered list from caller if present, else backend prevLead/nextLead)
  const { resolvedPrevId, resolvedNextId } = useMemo(() => {
    if (listIds && lead?.ID) {
      const idx = listIds.findIndex((id) => Number(id) === Number(lead.ID));
      if (idx !== -1) {
        return {
          resolvedPrevId: idx > 0 ? listIds[idx - 1] : null,
          resolvedNextId: idx < listIds.length - 1 ? listIds[idx + 1] : null,
        };
      }
    }
    return {
      resolvedPrevId: prevLead?.id || null,
      resolvedNextId: nextLead?.id || null,
    };
  }, [listIds, lead, prevLead, nextLead]);

  const goToLead = (targetId) => {
    if (!targetId) return;
    navigate(`/lead_history?id=${targetId}`, {
      state: location.state || undefined,
    });
  };

  const openModal = (mode) => {
    if (!lead) return;
    setFormState({
      name: lead.name || "",
      email: lead.email || "",
      contact: lead.contact || "",
      acontact: lead.acontact || "",
      state: lead.state || "",
      city: lead.city || "",
      course: lead.course || "",
      centre: lead.centre || "",
      location_preference: lead.location_preference || "",
      fee_budget: lead.fee_budget || "",
      grade: lead.grade || "",
      leadstatus: lead.leadstatus || "Untouched",
      leadsubstage: lead.leadsubstage || "",
      owner: lead.owner || "",
      remarks: mode === "edit" ? (lead.remarks || "") : "",
      followup_date: "",
    });
    setModalMode(mode);
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!lead) return;
    setSavingAction(true);
    try {
      let payload = {};
      if (modalMode === "edit") {
        payload = {
          name: formState.name.trim(),
          email: formState.email.trim(),
          contact: formState.contact.trim(),
          acontact: formState.acontact.trim(),
          state: formState.state.trim(),
          city: formState.city.trim(),
          course: formState.course,
          centre: formState.centre,
          location_preference: formState.location_preference,
          fee_budget: formState.fee_budget,
          grade: formState.grade,
          remarks: formState.remarks,
        };
      } else if (modalMode === "stage") {
        payload = {
          leadstatus: formState.leadstatus,
          leadsubstage: formState.leadsubstage,
          remarks: formState.remarks.trim() || undefined,
          followup_date: formState.followup_date || null,
        };
      } else if (modalMode === "owner") {
        payload = {
          owner: formState.owner,
          remarks: formState.remarks.trim() || undefined,
        };
      }

      await crmAPI.updateLead(lead.ID, payload);
      setModalMode(null);
      showSuccess("Updated", "Lead updated successfully.");
      await fetchLeadHistory();
    } catch (err) {
      showError("Error", err.response?.data?.message || "Failed to update lead");
    } finally {
      setSavingAction(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!lead || (!noteText.trim() && !noteFollowupDate)) return;
    setAddingNote(true);
    try {
      await crmAPI.addLeadTimeline(lead.ID, {
        action_type: noteFollowupDate ? "followup" : "note",
        title: noteFollowupDate ? "Follow-up Scheduled" : "Activity Note Added",
        description: noteText.trim(),
        followup_date: noteFollowupDate || null,
      });
      setNoteText("");
      setNoteFollowupDate("");
      await fetchLeadHistory();
      showSuccess("Saved", "Activity added to timeline.");
    } catch (err) {
      showError("Error", err.response?.data?.message || "Failed to add activity");
    } finally {
      setAddingNote(false);
    }
  };

  const leadScore = useMemo(() => computeLeadScore(lead, timeline.length), [lead, timeline.length]);
  const scoreColor = leadScore >= 75 ? "#16a34a" : leadScore >= 45 ? "#f59e0b" : "#ef4444";

  const cleanPhone = (lead?.contact || "").replace(/\D/g, "");
  const whatsappUrl = cleanPhone ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}` : null;

  return (
    <AdminLayout
      title={lead?.name ? `${lead.name} Lead History` : "Lead History"}
      pageName="Lead History"
      icon={<History size={22} className="lead-page-title-icon" />}
      subtitle="View lead profile, activity timeline, and take quick actions."
    >
      <div className="lh-wrapper">
        {/* Top Navigation Bar */}
        <div className="lh-top-bar">
          <div className="lh-back-group">
            <button
              type="button"
              className="lh-back-btn"
              onClick={() => navigate(location.state?.from || "/lead-details")}
              title="Back to Lead List"
            >
              <ArrowLeft size={16} />
            </button>
            <h2 className="lh-heading">LEAD DETAILS</h2>
          </div>

          <div className="lh-nav-arrows">
            <button
              type="button"
              className="lh-nav-btn"
              disabled={!resolvedPrevId}
              onClick={() => goToLead(resolvedPrevId)}
              title={prevLead?.name ? `Previous: ${prevLead.name}` : "Previous Lead"}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="lh-nav-btn"
              disabled={!resolvedNextId}
              onClick={() => goToLead(resolvedNextId)}
              title={nextLead?.name ? `Next: ${nextLead.name}` : "Next Lead"}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="lh-summary-card" style={{ alignItems: "center", justifyContent: "center" }}>
            Loading lead history...
          </div>
        ) : !lead ? (
          <div className="lh-summary-card" style={{ alignItems: "center", justifyContent: "center" }}>
            {loadError || "Lead not found or you do not have permission to view this lead."}
          </div>
        ) : (
          <>
            {/* Top 4 Summary Cards */}
            <div className="lh-cards-grid">
              {/* Card 1: Lead Identity & Stage */}
              <div className="lh-summary-card lh-card-blue">
                <div className="lh-card-title-row">
                  <span className="lh-lead-name">{lead.name || "Unnamed Lead"}</span>
                  <button
                    type="button"
                    className="lh-inline-edit-pill"
                    onClick={() => openModal("edit")}
                  >
                    Edit
                  </button>
                </div>

                <div className="lh-card-line">
                  <strong>Lead Stage :</strong>
                  <span className="lh-stage-link">{lead.leadstatus || "Untouched"}</span>
                  <button
                    type="button"
                    className="lh-icon-edit-btn"
                    onClick={() => openModal("stage")}
                    title="Change Lead Stage"
                  >
                    <Edit3 size={13} />
                  </button>
                </div>

                <div className="lh-card-line">
                  <strong>Email :</strong>
                  <span>{lead.email || ""}</span>
                </div>

                <div className="lh-card-line">
                  <strong>Mobile :</strong>
                  {lead.contact ? (
                    <a
                      href={whatsappUrl || `tel:${lead.contact}`}
                      target="_blank"
                      rel="noreferrer"
                      className="lh-phone-link"
                      title="Open in WhatsApp"
                    >
                      <MessageCircle size={13} />
                      <span>+91-{lead.contact}</span>
                    </a>
                  ) : (
                    <span>—</span>
                  )}
                </div>

                <div className="lh-card-line">
                  <strong>Added On :</strong>
                  <span>{formatDisplayDate(lead.createdon || lead.rd)}</span>
                </div>

                <div className="lh-card-line">
                  <strong>Last Active :</strong>
                  <span>
                    {timeline.length > 1 ? formatDisplayDate(timeline[0]?.created_at) : ""}
                  </span>
                </div>
              </div>

              {/* Card 2: Lead Score & Strength */}
              <div className="lh-summary-card lh-card-red lh-score-card">
                <div className="lh-score-header">
                  <span className="lh-score-label">
                    Lead Score <Info size={13} />
                  </span>
                  <button
                    type="button"
                    className="lh-score-go-btn"
                    onClick={() => setActiveTab("timeline")}
                    title="View Lead Timeline"
                  >
                    <ArrowRight size={15} />
                  </button>
                </div>

                <div className="lh-score-bar-wrap">
                  <div className="lh-score-track">
                    <div
                      className="lh-score-fill"
                      style={{ width: `${leadScore}%`, background: scoreColor }}
                    />
                  </div>
                  <div className="lh-score-meta">
                    <span>Score: <strong>{leadScore}/100</strong></span>
                    <span>{leadScore >= 75 ? "Hot" : leadScore >= 45 ? "Warm" : "Cold"}</span>
                  </div>
                </div>

                <div className="lh-score-label">
                  Generate Lead Strength <Info size={13} />
                </div>
              </div>

              {/* Card 3: Lead Source Details */}
              <div className="lh-summary-card lh-card-green">
                <div className="lh-card-title-row">
                  <span className="lh-lead-name" style={{ fontSize: 14 }}>
                    Lead Source Details
                  </span>
                  {Number(lead.verified) === 1 && (
                    <span className="lh-verified-badge">Verified</span>
                  )}
                  {allLeads.length > 1 && (
                    <span
                      onClick={() => setActiveTab("all_leads")}
                      title="Click to view all leads submitted by this person"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "2px 8px",
                        borderRadius: "999px",
                        fontSize: "11px",
                        fontWeight: 700,
                        background: "#eff6ff",
                        color: "#1d4ed8",
                        border: "1px solid #bfdbfe",
                        cursor: "pointer",
                      }}
                    >
                      {allLeads.length} Leads
                    </span>
                  )}
                </div>

                <div className="lh-card-line">
                  <strong>Source :</strong>
                  <span>{lead.utm_source || "Direct"}</span>
                </div>

                <div className="lh-card-line">
                  <strong>Campaign :</strong>
                  <span>{lead.utm_campaign || "—"}</span>
                </div>

                <div className="lh-card-line">
                  <strong>IP Address :</strong>
                  <span>{lead.ip_address || ""}</span>
                </div>

                <div className="lh-card-line">
                  <strong>Upcoming Follow Ups :</strong>
                  <span>{upcomingFollowup || ""}</span>
                </div>
              </div>

              {/* Card 4: Assigned Owner */}
              <div className="lh-summary-card lh-card-slate">
                <div className="lh-card-title-row">
                  <span className="lh-lead-name" style={{ fontSize: 14 }}>
                    Assigned Owner
                  </span>
                  <button
                    type="button"
                    className="lh-icon-edit-btn"
                    onClick={() => openModal("owner")}
                    title="Re-assign Lead Owner"
                  >
                    <Edit3 size={14} />
                  </button>
                </div>

                {lead.owner && lead.owner.trim() ? (
                  <div className="lh-owner-text">{lead.owner}</div>
                ) : (
                  <div className="lh-unassigned-text">Not Yet</div>
                )}

                {lead.leadsubstage && (
                  <div className="lh-card-line" style={{ marginTop: "auto" }}>
                    <strong>Sub Stage :</strong>
                    <span>{lead.leadsubstage}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Tabbed Panel */}
            <div className="lh-body-panel">
              <div className="lh-tabs-sidebar">
                <button
                  type="button"
                  className={`lh-tab-btn ${activeTab === "details" ? "active" : ""}`}
                  onClick={() => setActiveTab("details")}
                >
                  <span>Lead Details</span>
                </button>
                <button
                  type="button"
                  className={`lh-tab-btn ${activeTab === "timeline" ? "active" : ""}`}
                  onClick={() => setActiveTab("timeline")}
                >
                  <span>Timeline</span>
                  <span className="lh-tab-count">{timeline.length}</span>
                </button>
                <button
                  type="button"
                  className={`lh-tab-btn ${activeTab === "all_leads" ? "active" : ""}`}
                  onClick={() => setActiveTab("all_leads")}
                >
                  <span>All Leads</span>
                  <span className="lh-tab-count">{allLeads.length}</span>
                </button>
              </div>

              <div className="lh-tab-content">
                {activeTab === "details" ? (
                  <>
                    <div className="lh-section-title">
                      <span>Lead Details</span>
                      <button
                        type="button"
                        className="lh-btn-secondary"
                        onClick={() => openModal("edit")}
                      >
                        Edit Details
                      </button>
                    </div>
                    <div className="lh-details-list">
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Email Address :</span>
                        <span className="lh-detail-value">{lead.email || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Mobile Number :</span>
                        <span className="lh-detail-value">{lead.contact || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Alternate Mobile Number :</span>
                        <span className="lh-detail-value">{lead.acontact || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Name :</span>
                        <span className="lh-detail-value">{lead.name || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">State :</span>
                        <span className="lh-detail-value">{lead.state || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">City :</span>
                        <span className="lh-detail-value">{lead.city || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Course :</span>
                        <span className="lh-detail-value">{lead.course || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Campus / Centre :</span>
                        <span className="lh-detail-value">{lead.centre || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Location Preference :</span>
                        <span className="lh-detail-value">{lead.location_preference || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Course Preparation :</span>
                        <span className="lh-detail-value">{lead.course_preparation || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Preparing For :</span>
                        <span className="lh-detail-value">{lead.preparing_for || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Fee Budget :</span>
                        <span className="lh-detail-value">{lead.fee_budget || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Grade :</span>
                        <span className="lh-detail-value">{lead.grade || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Lead Stage :</span>
                        <span className="lh-detail-value">{lead.leadstatus || "Untouched"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Lead Sub Stage :</span>
                        <span className="lh-detail-value">{lead.leadsubstage || "—"}</span>
                      </div>
                      <div className="lh-detail-row">
                        <span className="lh-detail-label">Remarks :</span>
                        <span className="lh-detail-value">{lead.remarks || "—"}</span>
                      </div>
                    </div>
                  </>
                ) : activeTab === "all_leads" ? (
                  <>
                    <div className="lh-section-title">
                      <span>All Leads ({allLeads.length})</span>
                    </div>
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                            <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Lead ID</th>
                            <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Date</th>
                            <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Source / Campaign</th>
                            <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Course</th>
                            <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Stage</th>
                            <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {allLeads.map((item) => {
                            const isCurrent = Number(item.ID) === Number(lead.ID);
                            return (
                              <tr
                                key={item.ID}
                                style={{
                                  borderBottom: "1px solid #f1f5f9",
                                  background: isCurrent ? "#eff6ff" : "#ffffff",
                                }}
                              >
                                <td style={{ padding: "10px 12px", fontWeight: 700, color: "#1d4ed8", whiteSpace: "nowrap" }}>
                                  #{item.ID}
                                  {isCurrent && (
                                    <span style={{ marginLeft: "6px", fontSize: "10px", background: "#dbeafe", padding: "1px 6px", borderRadius: "999px" }}>
                                      Latest
                                    </span>
                                  )}
                                </td>
                                <td style={{ padding: "10px 12px", color: "#475569", whiteSpace: "nowrap" }}>
                                  {formatDisplayDate(item.createdon || item.rd)}
                                </td>
                                <td style={{ padding: "10px 12px", color: "#0f172a" }}>
                                  <div style={{ fontWeight: 600 }}>{item.utm_source || "Direct"}</div>
                                  {item.utm_campaign && (
                                    <div style={{ fontSize: "11.5px", color: "#64748b" }}>{item.utm_campaign}</div>
                                  )}
                                </td>
                                <td style={{ padding: "10px 12px", color: "#334155" }}>
                                  {item.course || item.course_preparation || item.preparing_for || "—"}
                                </td>
                                <td style={{ padding: "10px 12px", fontWeight: 600, color: "#0f172a" }}>
                                  {item.leadstatus || "Untouched"}
                                  {item.leadsubstage ? ` (${item.leadsubstage})` : ""}
                                </td>
                                <td style={{ padding: "10px 12px", color: "#475569", maxWidth: "240px" }}>
                                  {item.remarks || "—"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="lh-section-title">
                      <span>Timeline</span>
                    </div>

                    {/* Add Follow-up / Note Form */}
                    <form className="lh-timeline-form" onSubmit={handleAddNote}>
                      <input
                        type="text"
                        className="lh-input"
                        placeholder="Add a call note, remark, or follow-up summary..."
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                      />
                      <input
                        type="date"
                        className="lh-input"
                        value={noteFollowupDate}
                        onChange={(e) => setNoteFollowupDate(e.target.value)}
                        title="Optional Follow-up Date"
                      />
                      <button
                        type="submit"
                        className="lh-btn-primary"
                        disabled={addingNote}
                      >
                        <Plus size={15} />
                        <span>{addingNote ? "Saving..." : "Add Activity"}</span>
                      </button>
                    </form>

                    <div className="lh-timeline-list">
                      {timeline.map((item) => (
                        <div key={item.id} className="lh-timeline-item">
                          <span className="lh-timeline-dot" />
                          <div className="lh-timeline-head">
                            <span className="lh-timeline-title">{item.title}</span>
                            <span className="lh-timeline-date">
                              {formatDisplayDate(item.created_at)}
                            </span>
                          </div>
                          {item.description && (
                            <p className="lh-timeline-desc">{item.description}</p>
                          )}
                          <div className="lh-timeline-meta">
                            <span>By: {item.created_by || "System"}</span>
                            {item.followup_date && (
                              <span className="lh-followup-tag">
                                Follow-up: {item.followup_date}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Action Modal: Edit / Change Stage / Re-assign Owner */}
      {modalMode && (
        <div className="lh-modal-overlay" onClick={() => setModalMode(null)}>
          <div className="lh-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lh-modal-header">
              <h3>
                {modalMode === "edit"
                  ? "Edit Lead Details"
                  : modalMode === "stage"
                    ? "Change Lead Stage"
                    : "Re-assign Lead Owner"}
              </h3>
              <button
                type="button"
                className="lh-icon-edit-btn"
                onClick={() => setModalMode(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveModal}>
              <div className="lh-modal-body">
                {modalMode === "edit" && (
                  <div className="lh-form-grid">
                    <div className="lh-field">
                      <label>Name</label>
                      <input
                        className="lh-input"
                        value={formState.name}
                        onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="lh-field">
                      <label>Email</label>
                      <input
                        className="lh-input"
                        value={formState.email}
                        onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
                      />
                    </div>
                    <div className="lh-field">
                      <label>Mobile</label>
                      <input
                        className="lh-input"
                        value={formState.contact}
                        onChange={(e) => setFormState((s) => ({ ...s, contact: e.target.value }))}
                      />
                    </div>
                    <div className="lh-field">
                      <label>Alternate Mobile</label>
                      <input
                        className="lh-input"
                        value={formState.acontact}
                        onChange={(e) => setFormState((s) => ({ ...s, acontact: e.target.value }))}
                      />
                    </div>
                    <div className="lh-field">
                      <label>State</label>
                      <input
                        className="lh-input"
                        value={formState.state}
                        onChange={(e) => setFormState((s) => ({ ...s, state: e.target.value }))}
                      />
                    </div>
                    <div className="lh-field">
                      <label>City</label>
                      <input
                        className="lh-input"
                        value={formState.city}
                        onChange={(e) => setFormState((s) => ({ ...s, city: e.target.value }))}
                      />
                    </div>
                    <div className="lh-field">
                      <label>Course</label>
                      <Select
                        options={[
                          { value: "", label: "Select Course" },
                          ...(formState.course &&
                          !courses.some((c) => (c.coursename || c.name) === formState.course)
                            ? [{ value: formState.course, label: formState.course }]
                            : []),
                          ...courses.map((c) => {
                            const val = c.coursename || c.name || "";
                            return { value: val, label: val };
                          }),
                        ]}
                        value={
                          formState.course
                            ? { value: formState.course, label: formState.course }
                            : { value: "", label: "Select Course" }
                        }
                        onChange={(opt) =>
                          setFormState((s) => ({ ...s, course: opt?.value || "" }))
                        }
                        isSearchable
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>
                    <div className="lh-field">
                      <label>Campus / Centre</label>
                      <Select
                        options={[
                          { value: "", label: "Select Centre" },
                          ...(formState.centre &&
                          !branches.some((b) => (b.branchname || b.name) === formState.centre)
                            ? [{ value: formState.centre, label: formState.centre }]
                            : []),
                          ...branches.map((b) => {
                            const val = b.branchname || b.name || "";
                            return { value: val, label: val };
                          }),
                        ]}
                        value={
                          formState.centre
                            ? { value: formState.centre, label: formState.centre }
                            : { value: "", label: "Select Centre" }
                        }
                        onChange={(opt) =>
                          setFormState((s) => ({ ...s, centre: opt?.value || "" }))
                        }
                        isSearchable
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>
                  </div>
                )}

                {modalMode === "stage" && (
                  <>
                    <div className="lh-field">
                      <label>Lead Stage</label>
                      <Select
                        options={[
                          { value: "Untouched", label: "Untouched" },
                          ...(formState.leadstatus &&
                          formState.leadstatus !== "Untouched" &&
                          !statuses.some((st) => st.statusname === formState.leadstatus)
                            ? [{ value: formState.leadstatus, label: formState.leadstatus }]
                            : []),
                          ...statuses.map((st) => ({
                            value: st.statusname,
                            label: st.statusname,
                          })),
                        ]}
                        value={
                          formState.leadstatus
                            ? { value: formState.leadstatus, label: formState.leadstatus }
                            : { value: "Untouched", label: "Untouched" }
                        }
                        onChange={(opt) =>
                          setFormState((s) => ({ ...s, leadstatus: opt?.value || "Untouched" }))
                        }
                        isSearchable
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>
                    <div className="lh-field">
                      <label>Lead Sub Stage</label>
                      <Select
                        options={[
                          { value: "", label: "Select Sub Stage" },
                          ...(formState.leadsubstage &&
                          !substages.some((sub) => sub.substage === formState.leadsubstage)
                            ? [{ value: formState.leadsubstage, label: formState.leadsubstage }]
                            : []),
                          ...substages.map((sub) => ({
                            value: sub.substage,
                            label: sub.substage,
                          })),
                        ]}
                        value={
                          formState.leadsubstage
                            ? { value: formState.leadsubstage, label: formState.leadsubstage }
                            : { value: "", label: "Select Sub Stage" }
                        }
                        onChange={(opt) =>
                          setFormState((s) => ({ ...s, leadsubstage: opt?.value || "" }))
                        }
                        isSearchable
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>
                    <div className="lh-field">
                      <label>Follow-up Date</label>
                      <input
                        type="date"
                        className="lh-input"
                        value={formState.followup_date}
                        onChange={(e) => setFormState((s) => ({ ...s, followup_date: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {modalMode === "owner" && (
                  <div className="lh-field">
                    <label>Assigned Owner</label>
                    <Select
                      options={[
                        { value: "", label: "Unassigned" },
                        ...(formState.owner &&
                        !users.some((u) => u.name === formState.owner)
                          ? [{ value: formState.owner, label: formState.owner }]
                          : []),
                        ...users.map((u) => ({
                          value: u.name,
                          label: `${u.name} (${u.role || "Staff"})`,
                        })),
                      ]}
                      value={
                        formState.owner
                          ? {
                              value: formState.owner,
                              label: (() => {
                                const match = users.find((u) => u.name === formState.owner);
                                return match ? `${match.name} (${match.role || "Staff"})` : formState.owner;
                              })(),
                            }
                          : { value: "", label: "Unassigned" }
                      }
                      onChange={(opt) =>
                        setFormState((s) => ({ ...s, owner: opt?.value || "" }))
                      }
                      isSearchable
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>
                )}

                <div className="lh-field">
                  <label>Remarks</label>
                  <textarea
                    rows={3}
                    className="lh-input"
                    style={{ height: "auto", resize: "vertical" }}
                    value={formState.remarks}
                    onChange={(e) => setFormState((s) => ({ ...s, remarks: e.target.value }))}
                    placeholder="Write remarks..."
                  />
                </div>
              </div>

              <div className="lh-modal-footer">
                <button
                  type="button"
                  className="lh-btn-secondary"
                  onClick={() => setModalMode(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="lh-btn-primary"
                  disabled={savingAction}
                >
                  {savingAction ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default LeadHistoryPage;
