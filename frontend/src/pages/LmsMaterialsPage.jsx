import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Search,
  Plus,
  Trash2,
  RotateCw,
  FileText,
  FileCode,
  Download,
  ExternalLink,
  X,
  BookOpen,
  FolderOpen,
  UploadCloud,
  Copy,
  CheckCircle2,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI, API_BASE } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";

export default function LmsMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [typeFilter, setTypeFilter] = useState("all");

  // Drawer / Form state
  const [showDrawer, setShowDrawer] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState("pdf");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [formFileSize, setFormFileSize] = useState("4.2 MB");
  const [formDesc, setFormDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Upload progress & file handling state
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadFileName, setUploadFileName] = useState("");
  const fileInputRef = useRef(null);

  const resolveDocUrl = (url) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    const base = API_BASE ? API_BASE.replace(/\/api\/?$/, "") : window.location.origin;
    return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  const fetchMaterials = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await lmsAPI.getMaterials();
      if (res.data?.success) {
        setMaterials(res.data.materials || []);
        if (isManual) showSuccess("Study materials refreshed.");
      }
    } catch (err) {
      console.error("Failed to fetch materials:", err);
      showError("Failed to load study materials.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMaterials();
  }, []);

  const filteredMaterials = useMemo(() => {
    return materials.filter((m) => {
      const matchesSearch =
        debouncedSearch === "" ||
        (m.title && m.title.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (m.subject_name && m.subject_name.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (m.file_type && m.file_type.toLowerCase().includes(debouncedSearch.toLowerCase()));
      const matchesType =
        typeFilter === "all" ||
        (m.file_type && m.file_type.toLowerCase() === typeFilter.toLowerCase());
      return matchesSearch && matchesType;
    });
  }, [materials, debouncedSearch, typeFilter]);

  const stats = useMemo(() => {
    const total = materials.length;
    const pdfs = materials.filter((m) => (m.file_type || "").toLowerCase().includes("pdf")).length;
    const qbanks = materials.filter((m) => (m.title || "").toLowerCase().includes("question") || (m.title || "").toLowerCase().includes("paper")).length;
    const notes = total - pdfs;
    return { total, pdfs, qbanks, notes };
  }, [materials]);

  const handleOpenCreate = () => {
    setFormTitle("");
    setFormType("pdf");
    setFormFileUrl("");
    setFormFileSize("3.5 MB");
    setFormDesc("");
    setUploadProgress(0);
    setIsUploading(false);
    setUploadFileName("");
    setShowDrawer(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadFileName(file.name);
    setIsUploading(true);
    setUploadProgress(0);

    if (!formTitle.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
      setFormTitle(cleanName);
    }

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await lmsAPI.uploadDocument(formData, (percent) => {
        setUploadProgress(percent);
      });

      if (res.data?.success) {
        setUploadProgress(100);
        const genUrl = res.data.url || res.data.fileUrl || res.data.document_url || res.data.file_url || res.data.sharable_url || "";
        setFormFileUrl(genUrl);
        if (res.data.file_size) setFormFileSize(res.data.file_size);
        if (res.data.file_type) setFormType(res.data.file_type);
        showSuccess("Document uploaded! Public sharable URL generated.");
      } else {
        showError(res.data?.message || "Failed to upload document");
      }
    } catch (err) {
      console.error("Material upload error:", err);
      showError(err.response?.data?.message || err.message || "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const handleCopyLink = (url, title = "Material") => {
    if (!url) return;
    const fullUrl = resolveDocUrl(url);
    if (false) { const _unused = url.startsWith("http")
      ? url
      : `${window.location.origin}${url.startsWith("/") ? "" : "/"}${url}`; }
    navigator.clipboard.writeText(fullUrl);
    showSuccess(`Sharable link for "${title}" copied to clipboard! Ready to share across any site.`);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Material title is required.");
      return;
    }
    setSubmitting(true);
    try {
      await lmsAPI.createMaterial({
        title: formTitle,
        file_type: formType,
        file_url: formFileUrl,
        file_size: formFileSize,
        description: formDesc,
      });
      showSuccess(`Material "${formTitle}" uploaded.`);
      setShowDrawer(false);
      fetchMaterials();
    } catch (err) {
      console.error("Save material error:", err);
      showError("Failed to upload material.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to remove "${item.title}"?`,
      {
        title: "Delete Material",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;
    try {
      await lmsAPI.deleteMaterial(item.id);
      showSuccess(`"${item.title}" deleted.`);
      fetchMaterials();
    } catch (err) {
      console.error("Delete material error:", err);
      showError("Failed to delete material.");
    }
  };

  const materialActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchMaterials(true)}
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
        <span>Upload Material</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={materialActions}>
      <div className="content-wrapper">
        <div className="cv-modern-container">
          {/* 4 KPI Cards */}
          <div className="cv-kpi-grid">
            <div
              className={`cv-kpi-card cv-card-blue ${typeFilter === "all" ? "cv-card-selected" : ""}`}
              onClick={() => setTypeFilter("all")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL MATERIALS</span>
                <span className="cv-kpi-chip cv-chip-blue">All</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#1e3a8a" }}>
                {stats.total}
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-green ${typeFilter === "pdf" ? "cv-card-selected-green" : ""}`}
              onClick={() => setTypeFilter(typeFilter === "pdf" ? "all" : "pdf")}
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">PDF DOCUMENTS</span>
                <span className="cv-kpi-chip cv-chip-green">eBooks</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.pdfs}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-purple">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">QUESTION BANKS</span>
                <span className="cv-kpi-chip cv-chip-purple">Exam Papers</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#581c87" }}>
                {stats.qbanks}
              </div>
            </div>

            <div className="cv-kpi-card cv-card-red">
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">DESIGN EXERCISES</span>
                <span className="cv-kpi-chip cv-chip-red">Handouts</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.notes}
              </div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="cv-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
            <div style={{ position: "relative", flex: 1, maxWidth: "360px" }}>
              <input
                type="text"
                placeholder="Search materials by title or subject..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: "100%", padding: "7px 32px 7px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
              />
              <Search size={14} style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
            </div>

            <div style={{ fontSize: "13px", color: "#64748b", fontWeight: "500" }}>
              Showing <b>{filteredMaterials.length}</b> materials
            </div>
          </div>

          {/* Data Table */}
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", height: "40px", color: "#475569", fontWeight: "700" }}>
                  <th style={{ padding: "8px 16px", width: "40px" }}>#</th>
                  <th style={{ padding: "8px 16px" }}>Material Title</th>
                  <th style={{ padding: "8px 16px" }}>Subject / Module</th>
                  <th style={{ padding: "8px 16px" }}>Format</th>
                  <th style={{ padding: "8px 16px" }}>Size</th>
                  <th style={{ padding: "8px 16px", width: "130px", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading study materials...
                    </td>
                  </tr>
                ) : filteredMaterials.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      No study materials found.
                    </td>
                  </tr>
                ) : (
                  filteredMaterials.map((m, idx) => {
                    const isPdf = (m.file_type || "").toLowerCase().includes("pdf");

                    return (
                      <tr key={m.id} style={{ borderBottom: "1px solid #f1f5f9", height: "52px" }}>
                        <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: isPdf ? "#fee2e2" : "#e0e7ff", color: isPdf ? "#dc2626" : "#4338ca", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              <FileText size={16} />
                            </div>
                            <div>
                              {m.file_url ? (
                                <a
                                  href={resolveDocUrl(m.file_url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ fontWeight: "600", color: "#0f172a", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                                  title="Click to view / open document"
                                >
                                  {m.title}
                                  <ExternalLink size={11} style={{ color: "#64748b" }} />
                                </a>
                              ) : (
                                <div style={{ fontWeight: "600", color: "#0f172a" }}>{m.title}</div>
                              )}
                              {m.description && (
                                <div style={{ fontSize: "11.5px", color: "#64748b", maxWidth: "340px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {m.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ background: "#f1f5f9", color: "#334155", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "500" }}>
                            {m.subject_name || "NID / NIFT Curriculum"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <span style={{ background: isPdf ? "#fef2f2" : "#f0fdf4", color: isPdf ? "#b91c1c" : "#15803d", padding: "2px 7px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", textTransform: "uppercase" }}>
                            {m.file_type || "PDF"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b", fontSize: "12px" }}>
                          {m.file_size || "3.5 MB"}
                        </td>
                        <td style={{ padding: "8px 16px", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}>
                            {m.file_url && (
                              <>
                                <a
                                  href={resolveDocUrl(m.file_url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Open & view document in new tab"
                                  style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "4px", padding: "4px 8px", color: "#2563eb", display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                                >
                                  <ExternalLink size={13} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(m.file_url, m.title)}
                                  title="Copy public link to share across WhatsApp, WhiteboardZone or other sites"
                                  style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "4px", padding: "3px 7px", cursor: "pointer", color: "#16a34a", display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "11px", fontWeight: "600" }}
                                >
                                  <Copy size={11} /> Share
                                </button>
                                <a
                                  href={resolveDocUrl(m.file_url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  download
                                  title="Download material"
                                  style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: "4px", padding: "4px 8px", color: "#047857", display: "inline-flex", alignItems: "center" }}
                                >
                                  <Download size={13} />
                                </a>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDelete(m)}
                              title="Delete material"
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

        {/* Side Drawer for Upload Material */}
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
                  Upload Study Material / PDF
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
                      Document / Notes Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. NID DAT 10-Year Solved Question Papers"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      File Format
                    </label>
                    <select
                      value={formType}
                      onChange={(e) => setFormType(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    >
                      <option value="pdf">PDF Document (.pdf)</option>
                      <option value="doc">Word Document (.docx)</option>
                      <option value="zip">Archive / Question Bundle (.zip)</option>
                    </select>
                  </div>

                  {/* Upload from PC */}
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Upload File from PC (PDF, DOC, DOCX, PPT)
                    </label>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        border: "2px dashed #93c5fd",
                        borderRadius: "8px",
                        padding: "16px",
                        textAlign: "center",
                        background: "#f8fafc",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#2563eb")}
                      onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#93c5fd")}
                    >
                      <UploadCloud size={28} style={{ color: "#2563eb", margin: "0 auto 6px", display: "block" }} />
                      <div style={{ fontWeight: 600, fontSize: "13px", color: "#1e293b" }}>
                        Click to select document from your computer
                      </div>
                      <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                        Auto-generates public sharable link viewable across any device or website
                      </div>
                      <input
                        type="file"
                        ref={fileInputRef}
                        style={{ display: "none" }}
                        onChange={handleFileUpload}
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,image/*"
                      />
                    </div>

                    {isUploading && (
                      <div style={{ marginTop: "10px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11.5px", marginBottom: "4px" }}>
                          <span style={{ fontWeight: 600, color: "#1e293b" }}>{uploadFileName}</span>
                          <span style={{ fontWeight: 700, color: "#2563eb" }}>{uploadProgress}%</span>
                        </div>
                        <div style={{ width: "100%", height: "6px", background: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                          <div style={{ width: `${uploadProgress}%`, height: "100%", background: "#2563eb", transition: "width 0.2s" }} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Public Sharable URL / Drive Link *
                    </label>
                    <input
                      type="text"
                      placeholder="Public URL auto-generated on upload or paste drive link"
                      value={formFileUrl}
                      onChange={(e) => setFormFileUrl(e.target.value)}
                      required
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                    {formFileUrl && (
                      <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", fontSize: "11.5px" }}>
                        <a
                          href={resolveDocUrl(formFileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "#2563eb", display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: 600, textDecoration: "none" }}
                        >
                          <ExternalLink size={11} /> Test / Preview Document Link ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(formFileUrl, formTitle || "Material")}
                          style={{
                            background: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            borderRadius: "4px",
                            padding: "2px 8px",
                            cursor: "pointer",
                            color: "#2563eb",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            fontWeight: 600,
                          }}
                        >
                          <Copy size={11} /> Copy Sharable Link
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      File Size
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 5.2 MB"
                      value={formFileSize}
                      onChange={(e) => setFormFileSize(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Description & Content Summary
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Summary of questions, solutions, and chapter index..."
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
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
                    style={{ padding: "8px 18px", fontSize: "13px", fontWeight: "600", color: "#fff", background: "#059669", border: "none", borderRadius: "6px", cursor: "pointer" }}
                  >
                    {submitting ? "Uploading..." : "Save Material"}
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
