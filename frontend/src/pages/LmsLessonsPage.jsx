import React, { useState, useEffect, useMemo } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCw,
  Video,
  PlayCircle,
  Clock,
  ExternalLink,
  X,
  CheckCircle2,
  XCircle,
  FileText,
  Calendar,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";

export default function LmsLessonsPage() {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");

  // Drawer / Form state
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formTitle, setFormTitle] = useState("");
  const [formVideoType, setFormVideoType] = useState("YouTube");
  const [formVideoUrl, setFormVideoUrl] = useState("");
  const [formDuration, setFormDuration] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formStatus, setFormStatus] = useState("Published");
  const [submitting, setSubmitting] = useState(false);
  const [wbRecordings, setWbRecordings] = useState([]);
  const [wbSyncing, setWbSyncing] = useState(false);

  const fetchWbRecordings = async () => {
    try {
      const res = await lmsAPI.getWhiteboardZoneRecordings();
      if (res.data?.success && Array.isArray(res.data.recordings)) {
        setWbRecordings(res.data.recordings);
      }
    } catch (err) {
      console.warn("Could not fetch WhiteboardZone recordings:", err);
    }
  };

  const handleSyncWhiteboardZone = async () => {
    setWbSyncing(true);
    try {
      const res = await lmsAPI.syncWhiteboardZoneRecordings();
      showSuccess(res.data?.message || "WhiteboardZone recordings synced.");
      await fetchLessons();
      await fetchWbRecordings();
    } catch (err) {
      showError(err?.response?.data?.message || "Failed to sync WhiteboardZone recordings.");
    } finally {
      setWbSyncing(false);
    }
  };

  const fetchLessons = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await lmsAPI.getLessons();
      if (res.data?.success) {
        setLessons(res.data.lessons || []);
        if (isManual) showSuccess("Video lectures refreshed successfully");
      }
    } catch (err) {
      console.error("Failed to fetch lessons:", err);
      showError("Failed to load video lectures.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLessons();
    fetchWbRecordings();
  }, []);

  const filteredLessons = useMemo(() => {
    return lessons.filter((l) => {
      const matchesSearch =
        debouncedSearch === "" ||
        (l.title && l.title.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (l.subject_name && l.subject_name.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (l.batchname && l.batchname.toLowerCase().includes(debouncedSearch.toLowerCase()));
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "Published" && l.status === "Published") ||
        (statusFilter === "Draft" && l.status !== "Published");
      return matchesSearch && matchesStatus;
    });
  }, [lessons, debouncedSearch, statusFilter]);

  const stats = useMemo(() => {
    const total = lessons.length;
    const published = lessons.filter((l) => l.status === "Published").length;
    const draft = total - published;
    const totalMin = lessons.reduce((acc, curr) => acc + (parseInt(curr.duration) || 45), 0);
    const totalHours = Math.round(totalMin / 60);
    return { total, published, draft, totalHours };
  }, [lessons]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormTitle("");
    setFormVideoType("YouTube");
    setFormVideoUrl("");
    setFormDuration("45 mins");
    setFormDesc("");
    setFormStatus("Published");
    setShowDrawer(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormTitle(item.title || "");
    setFormVideoType(item.video_type || "YouTube");
    setFormVideoUrl(item.video_url || "");
    setFormDuration(item.duration || "45 mins");
    setFormDesc(item.description || "");
    setFormStatus(item.status || "Published");
    setShowDrawer(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Lesson title is required.");
      return;
    }
    setSubmitting(true);
    try {
      if (editingItem) {
        await lmsAPI.updateLesson(editingItem.id, {
          title: formTitle,
          video_type: formVideoType,
          video_url: formVideoUrl,
          duration: formDuration,
          description: formDesc,
          status: formStatus,
        });
        showSuccess(`Lecture "${formTitle}" updated.`);
      } else {
        await lmsAPI.createLesson({
          title: formTitle,
          video_type: formVideoType,
          video_url: formVideoUrl,
          duration: formDuration,
          description: formDesc,
          status: formStatus,
        });
        showSuccess(`Lecture "${formTitle}" published successfully.`);
      }
      setShowDrawer(false);
      fetchLessons();
    } catch (err) {
      console.error("Save lesson error:", err);
      showError("Failed to save lecture.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete lecture "${item.title}"?`,
      {
        title: "Delete Lecture",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;
    try {
      await lmsAPI.deleteLesson(item.id);
      showSuccess(`Lecture "${item.title}" deleted.`);
      fetchLessons();
    } catch (err) {
      console.error("Delete lesson error:", err);
      showError("Failed to delete lecture.");
    }
  };

  const lessonActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchLessons(true)}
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
        <span>Add Lecture</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={lessonActions}>
      <div className="content-wrapper">
        <div className="cv-modern-container">
          {/* 4 KPI Cards */}
          <div className="cv-kpi-grid">
            <div
              className={`cv-kpi-card cv-card-blue ${statusFilter === "all" ? "cv-card-selected" : ""}`}
              onClick={() => setStatusFilter("all")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL LECTURES</span>
                <span className="cv-kpi-chip cv-chip-blue">All</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#0369a1" }}>
                {stats.total}
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-green ${statusFilter === "Published" ? "cv-card-selected-green" : ""}`}
              onClick={() => setStatusFilter(statusFilter === "Published" ? "all" : "Published")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">PUBLISHED</span>
                <span className="cv-kpi-chip cv-chip-green">Live</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.published}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-purple">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">CONTENT DURATION</span>
                <span className="cv-kpi-chip cv-chip-purple">Hours</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#581c87" }}>
                {stats.totalHours} hrs
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-red ${statusFilter === "Draft" ? "cv-card-selected-red" : ""}`}
              onClick={() => setStatusFilter(statusFilter === "Draft" ? "all" : "Draft")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">DRAFT / UNLISTED</span>
                <span className="cv-kpi-chip cv-chip-red">Draft</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.draft}
              </div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="cv-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
            <div style={{ position: "relative", flex: 1, maxWidth: "360px" }}>
              <input
                type="text"
                placeholder="Search lectures by title, topic or batch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: "100%", padding: "7px 32px 7px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
              />
              <Search size={14} style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <button
                type="button"
                className="cv-btn-secondary"
                onClick={handleSyncWhiteboardZone}
                disabled={wbSyncing}
                title="Fetch recorded classes from WhiteboardZone"
                style={{ fontSize: "12.5px", padding: "6px 12px" }}
              >
                <RotateCw size={13} className={wbSyncing ? "cv-spinning" : ""} />
                <span>{wbSyncing ? "Syncing..." : "Sync WhiteboardZone"}</span>
              </button>
              <div style={{ fontSize: "13px", color: "#64748b", fontWeight: "500" }}>
                Showing <b>{filteredLessons.length}</b> lectures
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="global-table-card">
            <div className="global-table-responsive">
              <table className="global-table">
                <thead>
                  <tr>
                    <th style={{ padding: "8px 16px", width: "40px" }}>#</th>
                    <th style={{ padding: "8px 16px" }}>Lecture Title</th>
                    <th style={{ padding: "8px 16px" }}>Subject / Module</th>
                    <th style={{ padding: "8px 16px" }}>Platform</th>
                    <th style={{ padding: "8px 16px" }}>Duration</th>
                    <th style={{ padding: "8px 16px", width: "110px" }}>Status</th>
                    <th style={{ padding: "8px 16px", width: "110px", textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading video lectures...
                    </td>
                  </tr>
                ) : filteredLessons.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      No lectures found.
                    </td>
                  </tr>
                ) : (
                  filteredLessons.map((l, idx) => {
                    const isPub = l.status === "Published";

                    return (
                      <tr key={l.id} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                        <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#e0f2fe", color: "#0369a1", display: "flex", alignItems: "center", justifyContent: "center" }}>
                              <PlayCircle size={16} />
                            </div>
                            <div>
                              <div style={{ fontWeight: "600", color: "#0f172a" }}>{l.title}</div>
                              {l.description && (
                                <div style={{ fontSize: "11.5px", color: "#64748b", maxWidth: "340px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {l.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ background: "#f1f5f9", color: "#334155", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "500" }}>
                            {l.subject_name || "Design Foundations"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ background: "#fef3c7", color: "#92400e", padding: "2px 7px", borderRadius: "4px", fontSize: "11px", fontWeight: "700" }}>
                            {l.video_type || "YouTube"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px" }}>
                            <Clock size={12} />
                            {l.duration || "45m"}
                          </div>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", fontWeight: "600", color: isPub ? "#15803d" : "#b45309", background: isPub ? "#dcfce7" : "#fef3c7", padding: "3px 10px", borderRadius: "12px" }}>
                            {isPub ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                            {l.status || "Published"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            {l.video_url && (
                              <a
                                href={l.video_url}
                                target="_blank"
                                rel="noreferrer"
                                title="Watch lecture"
                                style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "4px 8px", color: "#0284c7", display: "inline-flex", alignItems: "center" }}
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(l)}
                              title="Edit lecture"
                              style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "4px 8px", cursor: "pointer", color: "#334155" }}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(l)}
                              title="Delete lecture"
                              style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "4px", padding: "4px 8px", cursor: "pointer", color: "#dc2626" }}
                            >
                              <Trash2 size={13} />
                            </button>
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

        {/* Side Drawer for Add / Edit */}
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
                  {editingItem ? `Edit: ${editingItem.title}` : "Add Video Lecture"}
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
                      Lecture Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Masterclass: Perspective & Light in NID DAT"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Video Platform / Host
                    </label>
                    <Select
                      options={[
                        { value: "YouTube", label: "YouTube" },
                        { value: "WhiteboardZone", label: "WhiteboardZone Recording" },
                        { value: "Vimeo", label: "Vimeo" },
                        { value: "Google Drive", label: "Google Drive" },
                        { value: "Live Recording", label: "Live Recording" },
                      ]}
                      value={
                        formVideoType === "WhiteboardZone"
                          ? { value: "WhiteboardZone", label: "WhiteboardZone Recording" }
                          : { value: formVideoType, label: formVideoType }
                      }
                      onChange={(opt) => setFormVideoType(opt?.value || "YouTube")}
                      isSearchable={false}
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
                    />
                  </div>

                  {formVideoType === "WhiteboardZone" && (
                    <div>
                      <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                        Pick Recording from WhiteboardZone
                      </label>
                      <Select
                        options={[
                          {
                            value: "",
                            label:
                              wbRecordings.length > 0
                                ? "-- Select a WhiteboardZone recording --"
                                : "No WhiteboardZone recordings available",
                          },
                          ...wbRecordings.map((r) => ({
                            value: r.recording_url,
                            label: `${r.title}${r.duration ? ` (${r.duration})` : ""}`,
                          })),
                        ]}
                        value={(() => {
                          const match = wbRecordings.find((r) => r.recording_url === formVideoUrl);
                          return match
                            ? {
                                value: match.recording_url,
                                label: `${match.title}${match.duration ? ` (${match.duration})` : ""}`,
                              }
                            : {
                                value: "",
                                label:
                                  wbRecordings.length > 0
                                    ? "-- Select a WhiteboardZone recording --"
                                    : "No WhiteboardZone recordings available",
                              };
                        })()}
                        onChange={(opt) => {
                          const chosen = wbRecordings.find((r) => r.recording_url === opt?.value);
                          if (chosen) {
                            setFormVideoUrl(chosen.recording_url);
                            if (!formTitle.trim()) setFormTitle(chosen.title);
                            if (!formDuration.trim() && chosen.duration) setFormDuration(chosen.duration);
                            if (!formDesc.trim() && chosen.description) setFormDesc(chosen.description);
                          }
                        }}
                        isSearchable
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>
                  )}

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      {formVideoType === "WhiteboardZone" ? "WhiteboardZone Recording URL" : "YouTube / Video URL"}
                    </label>
                    <input
                      type="text"
                      placeholder={
                        formVideoType === "WhiteboardZone"
                          ? "https://board.whiteboardzone.com/recording/..."
                          : "https://youtube.com/watch?v=..."
                      }
                      value={formVideoUrl}
                      onChange={(e) => setFormVideoUrl(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Duration
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 45 mins"
                      value={formDuration}
                      onChange={(e) => setFormDuration(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Description & Key Takeaways
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Key concepts, practice sketches, and materials required..."
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px", resize: "vertical" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Publish Status
                    </label>
                    <Select
                      options={[
                        { value: "Published", label: "Published (Live to Students)" },
                        { value: "Draft", label: "Draft / Scheduled" },
                      ]}
                      value={
                        formStatus === "Draft"
                          ? { value: "Draft", label: "Draft / Scheduled" }
                          : { value: "Published", label: "Published (Live to Students)" }
                      }
                      onChange={(opt) => setFormStatus(opt?.value || "Published")}
                      isSearchable={false}
                      menuPortalTarget={document.body}
                      styles={{
                        ...standard38SelectStyles,
                        menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                      }}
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
                    style={{ padding: "8px 18px", fontSize: "13px", fontWeight: "600", color: "#fff", background: "#0284c7", border: "none", borderRadius: "6px", cursor: "pointer" }}
                  >
                    {submitting ? "Saving..." : editingItem ? "Update Lecture" : "Publish Lecture"}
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
