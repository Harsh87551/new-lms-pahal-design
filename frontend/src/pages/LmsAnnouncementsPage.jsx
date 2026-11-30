import React, { useState, useEffect, useMemo } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import {
  Search,
  Plus,
  RotateCw,
  Megaphone,
  Calendar,
  AlertTriangle,
  Info,
  CheckCircle2,
  X,
  Bell,
  Sparkles,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";

export default function LmsAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  // Drawer / Form state
  const [showDrawer, setShowDrawer] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formContent, setFormContent] = useState("");
  const [formPriority, setFormPriority] = useState("Normal");
  const [submitting, setSubmitting] = useState(false);

  const fetchAnnouncements = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await lmsAPI.getAnnouncements();
      if (res.data?.success) {
        setAnnouncements(res.data.announcements || []);
        if (isManual) showSuccess("Notice board refreshed.");
      }
    } catch (err) {
      console.error("Failed to fetch announcements:", err);
      showError("Failed to load announcements.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const filteredAnnouncements = useMemo(() => {
    return announcements.filter((a) => {
      return (
        debouncedSearch === "" ||
        (a.title && a.title.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (a.content && a.content.toLowerCase().includes(debouncedSearch.toLowerCase()))
      );
    });
  }, [announcements, debouncedSearch]);

  const stats = useMemo(() => {
    const total = announcements.length;
    const high = announcements.filter((a) => a.priority === "High" || a.priority === "Urgent").length;
    const general = total - high;
    return { total, high, general, broadcasts: "All Batches" };
  }, [announcements]);

  const handleOpenCreate = () => {
    setFormTitle("");
    setFormContent("");
    setFormPriority("Normal");
    setShowDrawer(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Announcement title is required.");
      return;
    }
    setSubmitting(true);
    try {
      await lmsAPI.createAnnouncement({
        title: formTitle,
        content: formContent,
        priority: formPriority,
      });
      showSuccess(`Notice "${formTitle}" broadcasted successfully.`);
      setShowDrawer(false);
      fetchAnnouncements();
    } catch (err) {
      console.error("Save announcement error:", err);
      showError("Failed to publish notice.");
    } finally {
      setSubmitting(false);
    }
  };

  const announcementActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchAnnouncements(true)}
        disabled={refreshing}
      >
        <RotateCw size={13} className={refreshing ? "fa-spin" : ""} />
        <span>Refresh</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={handleOpenCreate}
      >
        <Plus size={14} />
        <span>Post Announcement</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={announcementActions}>
      <div className="content-wrapper">
        <div className="cv-modern-container">
          {/* 4 KPI Cards */}
          <div className="cv-kpi-grid">
            <div className="cv-kpi-card cv-card-blue">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL NOTICES</span>
                <span className="cv-kpi-chip cv-chip-blue">Board</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#1e3a8a" }}>
                {stats.total}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-red">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">URGENT & HIGH PRIORITY</span>
                <span className="cv-kpi-chip cv-chip-red">Alerts</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.high}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-green">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">GENERAL ACADEMIC</span>
                <span className="cv-kpi-chip cv-chip-green">Standard</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.general}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-purple">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TARGET RECIPIENTS</span>
                <span className="cv-kpi-chip cv-chip-purple">Broadcast</span>
              </div>
              <div style={{ fontSize: "24px", fontWeight: "800", color: "#581c87" }}>
                {stats.broadcasts}
              </div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="cv-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
            <div style={{ position: "relative", flex: 1, maxWidth: "360px" }}>
              <input
                type="text"
                placeholder="Search notices by keyword..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: "100%", padding: "7px 32px 7px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
              />
              <Search size={14} style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
            </div>

            <div style={{ fontSize: "13px", color: "#64748b", fontWeight: "500" }}>
              Showing <b>{filteredAnnouncements.length}</b> notices
            </div>
          </div>

          {/* Table Container */}
          <div className="global-table-card">
            <div className="global-table-responsive">
              <table className="global-table">
                <thead>
                  <tr>
                    <th style={{ padding: "8px 16px", width: "40px" }}>#</th>
                    <th style={{ padding: "8px 16px", width: "100px" }}>Priority</th>
                    <th style={{ padding: "8px 16px" }}>Notice Subject</th>
                    <th style={{ padding: "8px 16px" }}>Content Summary</th>
                    <th style={{ padding: "8px 16px" }}>Target Audience</th>
                    <th style={{ padding: "8px 16px", width: "130px" }}>Posted On</th>
                  </tr>
                </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading notice board...
                    </td>
                  </tr>
                ) : filteredAnnouncements.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      No announcements posted.
                    </td>
                  </tr>
                ) : (
                  filteredAnnouncements.map((a, idx) => {
                    const isUrgent = a.priority === "Urgent" || a.priority === "High";

                    return (
                      <tr key={a.id} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                        <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>{idx + 1}</td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", textTransform: "uppercase", background: isUrgent ? "#fee2e2" : "#e0f2fe", color: isUrgent ? "#b91c1c" : "#0369a1" }}>
                            {isUrgent ? <AlertTriangle size={11} /> : <Info size={11} />}
                            {a.priority || "Normal"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", fontWeight: "600", color: "#0f172a" }}>
                          {a.title}
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b", maxWidth: "340px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {a.content || "-"}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ background: "#f1f5f9", color: "#334155", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "500" }}>
                            All Enrolled Students
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b", fontSize: "12px" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <Calendar size={12} />
                            {a.created_at ? String(a.created_at).split("T")[0] : "Today"}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>
        </div>

        {/* Post Drawer */}
        {showDrawer && (
          <div
            style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.45)", zIndex: 1050, display: "flex", justifyContent: "flex-end" }}
            onClick={() => setShowDrawer(false)}
          >
            <div
              style={{ width: "420px", height: "100%", background: "#fff", boxShadow: "-4px 0 24px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: "#0f172a" }}>
                  Post Notice / Announcement
                </h3>
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSave} style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div style={{ flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Notice Headline *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. NID DAT Mains 2026 Studio Test Schedule Released"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Priority Level
                    </label>
                    <Select
                      options={[
                        { value: "Normal", label: "Normal (Standard Bulletin)" },
                        { value: "High", label: "High (Important Academic Alert)" },
                        { value: "Urgent", label: "Urgent (Immediate Attention Required)" },
                      ]}
                      value={
                        formPriority === "High"
                          ? { value: "High", label: "High (Important Academic Alert)" }
                          : formPriority === "Urgent"
                            ? { value: "Urgent", label: "Urgent (Immediate Attention Required)" }
                            : { value: "Normal", label: "Normal (Standard Bulletin)" }
                      }
                      onChange={(opt) => setFormPriority(opt?.value || "Normal")}
                      isSearchable={false}
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Full Announcement Content
                    </label>
                    <textarea
                      rows={6}
                      placeholder="Type details, reporting timings, guidelines, and materials to bring..."
                      value={formContent}
                      onChange={(e) => setFormContent(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px", resize: "vertical" }}
                    />
                  </div>
                </div>

                <div style={{ padding: "16px 20px", borderTop: "1px solid #e2e8f0", background: "#f8fafc", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setShowDrawer(false)}
                    style={{ padding: "8px 16px", fontSize: "13px", fontWeight: "600", color: "#475569", background: "#fff", border: "1px solid #cbd5e1", borderRadius: "6px", cursor: "pointer" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ padding: "8px 18px", fontSize: "13px", fontWeight: "600", color: "#fff", background: "#ea580c", border: "none", borderRadius: "6px", cursor: "pointer" }}
                  >
                    {submitting ? "Posting..." : "Broadcast Notice"}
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
