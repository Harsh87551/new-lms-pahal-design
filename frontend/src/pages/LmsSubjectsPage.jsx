import React, { useState, useEffect, useMemo } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCw,
  BookOpen,
  Palette,
  Brain,
  Building,
  Shapes,
  X,
  Layers,
  CheckCircle2,
  XCircle,
  Hash,
  Sparkles,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";

const PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" },
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" },
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" },
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" },
];

export default function LmsSubjectsPage() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");

  // Drawer / Modal states
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formName, setFormName] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formIcon, setFormIcon] = useState("palette");
  const [formColor, setFormColor] = useState("#4f46e5");
  const [formStatus, setFormStatus] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const fetchSubjects = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await lmsAPI.getSubjects();
      if (res.data?.success) {
        setSubjects(res.data.subjects || []);
        if (isManual) showSuccess("Subjects refreshed successfully");
      }
    } catch (err) {
      console.error("Failed to fetch subjects:", err);
      showError("Failed to load subjects.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      const matchesSearch =
        debouncedSearch === "" ||
        (s.subject_name && s.subject_name.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (s.subject_code && s.subject_code.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (s.coursename && s.coursename.toLowerCase().includes(debouncedSearch.toLowerCase()));
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && Number(s.status) === 1) ||
        (statusFilter === "inactive" && Number(s.status) === 0);
      return matchesSearch && matchesStatus;
    });
  }, [subjects, debouncedSearch, statusFilter]);

  const stats = useMemo(() => {
    const total = subjects.length;
    const active = subjects.filter((s) => Number(s.status) === 1).length;
    const inactive = total - active;
    const designCount = subjects.filter((s) =>
      (s.subject_code || s.subject_name || "").toUpperCase().match(/DAT|NID|NIFT|UCEED|CEED|STUDIO/)
    ).length;
    return { total, active, inactive, designCount };
  }, [subjects]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormName("");
    setFormCode("");
    setFormDesc("");
    setFormIcon("palette");
    setFormColor("#4f46e5");
    setFormStatus(1);
    setShowDrawer(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormName(item.subject_name || "");
    setFormCode(item.subject_code || "");
    setFormDesc(item.description || "");
    setFormIcon(item.icon || "palette");
    setFormColor(item.color || "#4f46e5");
    setFormStatus(Number(item.status ?? 1));
    setShowDrawer(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showError("Subject name is required.");
      return;
    }
    setSubmitting(true);
    try {
      if (editingItem) {
        await lmsAPI.updateSubject(editingItem.id, {
          subject_name: formName,
          subject_code: formCode,
          description: formDesc,
          icon: formIcon,
          color: formColor,
          status: formStatus,
        });
        showSuccess(`Subject "${formName}" updated successfully.`);
      } else {
        await lmsAPI.createSubject({
          subject_name: formName,
          subject_code: formCode,
          description: formDesc,
          icon: formIcon,
          color: formColor,
        });
        showSuccess(`Subject "${formName}" created successfully.`);
      }
      setShowDrawer(false);
      fetchSubjects();
    } catch (err) {
      console.error("Save subject error:", err);
      showError("Failed to save subject.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to archive subject "${item.subject_name}"?`,
      {
        title: "Archive Subject",
        confirmButtonText: "Yes, Archive",
        isDanger: true,
      }
    );
    if (!confirmed) return;
    try {
      await lmsAPI.deleteSubject(item.id);
      showSuccess(`Subject "${item.subject_name}" archived.`);
      fetchSubjects();
    } catch (err) {
      console.error("Archive error:", err);
      showError("Failed to archive subject.");
    }
  };

  const subjectActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchSubjects(true)}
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
        <span>Add Subject</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Subjects & Academic Modules"
      pageName="Subjects & Academic Modules"
      icon={<BookOpen size={24} className="lead-page-title-icon" />}
      subtitle="Manage design entrance syllabi, core competencies, and curriculum modules."
      actions={subjectActions}
    >
      <div className="content-wrapper">
        <div className="cv-modern-container">

          {/* 4 KPI Cards */}
          <div className="cv-kpi-grid">
            <div
              className={`cv-kpi-card cv-card-blue ${statusFilter === "all" ? "cv-card-selected" : ""}`}
              onClick={() => setStatusFilter("all")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL MODULES</span>
                <span className="cv-kpi-chip cv-chip-blue">All</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#1e3a8a" }}>
                {stats.total}
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-green ${statusFilter === "active" ? "cv-card-selected-green" : ""}`}
              onClick={() => setStatusFilter(statusFilter === "active" ? "all" : "active")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">ACTIVE MODULES</span>
                <span className="cv-kpi-chip cv-chip-green">Active</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.active}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-purple">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">DESIGN EXAM CATEGORIES</span>
                <span className="cv-kpi-chip cv-chip-purple">DAT / UCEED</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#581c87" }}>
                {stats.designCount}
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-red ${statusFilter === "inactive" ? "cv-card-selected-red" : ""}`}
              onClick={() => setStatusFilter(statusFilter === "inactive" ? "all" : "inactive")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">INACTIVE / ARCHIVED</span>
                <span className="cv-kpi-chip cv-chip-red">Off</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.inactive}
              </div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="cv-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
            <div style={{ position: "relative", flex: 1, maxWidth: "360px" }}>
              <input
                type="text"
                placeholder="Search subject by name, code or course..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: "100%", padding: "7px 32px 7px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
              />
              <Search size={14} style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
            </div>

            <div style={{ fontSize: "13px", color: "#64748b", fontWeight: "500" }}>
              Showing <b>{filteredSubjects.length}</b> of <b>{stats.total}</b> subjects
            </div>
          </div>

          {/* Data Table */}
          <div className="global-table-card">
            <div className="global-table-responsive">
              <table className="global-table">
                <thead>
                  <tr>
                    <th style={{ padding: "8px 16px", width: "70px" }}>Code</th>
                    <th style={{ padding: "8px 16px" }}>Subject / Module</th>
                    <th style={{ padding: "8px 16px" }}>Course Category</th>
                    <th style={{ padding: "8px 16px" }}>Description</th>
                    <th style={{ padding: "8px 16px", width: "110px" }}>Status</th>
                    <th style={{ padding: "8px 16px", width: "110px", textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading academic subjects...
                    </td>
                  </tr>
                ) : filteredSubjects.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      No subjects found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filteredSubjects.map((sub, idx) => {
                    const pal = PALETTES[idx % PALETTES.length];
                    const isActive = Number(sub.status) === 1;

                    return (
                      <tr key={sub.id} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ fontWeight: "700", color: "#4f46e5", background: "#eef2ff", padding: "3px 8px", borderRadius: "4px", fontSize: "12px" }}>
                            {sub.subject_code || `#${sub.id}`}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: pal.bg, color: pal.color, border: `1px solid ${pal.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold" }}>
                              <Palette size={15} />
                            </div>
                            <div>
                              <div style={{ fontWeight: "600", color: "#0f172a" }}>{sub.subject_name}</div>
                              {sub.coursename && (
                                <div style={{ fontSize: "11.5px", color: "#64748b" }}>{sub.coursename}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ background: "#f1f5f9", color: "#334155", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "500" }}>
                            {sub.coursename || "Design Entrance"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b", maxWidth: "280px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {sub.description || "-"}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", fontWeight: "600", color: isActive ? "#15803d" : "#b91c1c", background: isActive ? "#dcfce7" : "#fee2e2", padding: "3px 10px", borderRadius: "12px" }}>
                            {isActive ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                            {isActive ? "Active" : "Archived"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(sub)}
                              title="Edit subject"
                              style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "4px 8px", cursor: "pointer", color: "#334155" }}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(sub)}
                              title="Archive subject"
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
                  {editingItem ? `Edit Subject: ${editingItem.subject_name}` : "Add Academic Subject"}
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
                      Subject / Module Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Design Aptitude Test (DAT)"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      required
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Subject Code
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. NID-DAT-01"
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Description & Learning Objectives
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Enter core syllabus concepts, target design exams, and topics covered..."
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px", resize: "vertical" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Status
                    </label>
                    <Select
                      options={[
                        { value: 1, label: "Active" },
                        { value: 0, label: "Inactive / Archived" },
                      ]}
                      value={
                        Number(formStatus) === 0
                          ? { value: 0, label: "Inactive / Archived" }
                          : { value: 1, label: "Active" }
                      }
                      onChange={(opt) => setFormStatus(Number(opt?.value ?? 1))}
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
                    style={{ padding: "8px 18px", fontSize: "13px", fontWeight: "600", color: "#fff", background: "#4f46e5", border: "none", borderRadius: "6px", cursor: "pointer" }}
                  >
                    {submitting ? "Saving..." : editingItem ? "Update Subject" : "Create Subject"}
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
