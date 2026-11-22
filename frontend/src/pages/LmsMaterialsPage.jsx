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
  Pencil,
  Users,
  ChevronDown,
  Globe,
  Layers,
  Check,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { lmsAPI, crmAPI, API_BASE } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";
import "./LmsMaterialsPage.css";

export default function LmsMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [typeFilter, setTypeFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");

  // Drawer / Form state (Create or Edit)
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState("pdf");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [formFileSize, setFormFileSize] = useState("3.5 MB");
  const [formDesc, setFormDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Multi-batch target selector state in modal
  const [selectedBatchList, setSelectedBatchList] = useState([]);
  const [batchDropdownOpen, setBatchDropdownOpen] = useState(false);
  const [batchSearch, setBatchSearch] = useState("");
  const batchDropdownRef = useRef(null);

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

  // Close batch dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (batchDropdownRef.current && !batchDropdownRef.current.contains(e.target)) {
        setBatchDropdownOpen(false);
      }
    };
    if (batchDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [batchDropdownOpen]);

  // Fetch batches & materials on mount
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

  const fetchBatches = async () => {
    try {
      const res = await crmAPI.getOperationalSettings();
      if (res.data?.batches) {
        setBatches(res.data.batches);
      }
    } catch (err) {
      console.warn("Could not load batches:", err);
    }
  };

  useEffect(() => {
    fetchMaterials();
    fetchBatches();
  }, []);

  // Filtered batches for the multi-select dropdown
  const filteredBatches = useMemo(() => {
    if (!batchSearch.trim()) return batches;
    const q = batchSearch.toLowerCase();
    return batches.filter(
      (b) =>
        (b.batchname && b.batchname.toLowerCase().includes(q)) ||
        (b.name && b.name.toLowerCase().includes(q)) ||
        (b.ID && String(b.ID).includes(q))
    );
  }, [batches, batchSearch]);

  const toggleBatch = (batchName) => {
    if (!batchName) return;
    const cleanName = batchName.trim();
    const current = [...selectedBatchList];
    const idx = current.findIndex(
      (b) => b.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (idx > -1) {
      current.splice(idx, 1);
    } else {
      current.push(cleanName);
    }
    setSelectedBatchList(current);
  };

  const selectAllBatches = () => {
    const allNames = batches
      .map((b) => (b.batchname || b.name || "").trim())
      .filter(Boolean);
    setSelectedBatchList([...new Set(allNames)]);
  };

  const clearAllBatches = () => {
    setSelectedBatchList([]);
  };

  // Filtered materials for table display
  const filteredMaterials = useMemo(() => {
    return materials.filter((m) => {
      const matchesSearch =
        debouncedSearch === "" ||
        (m.title && m.title.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (m.subject_name && m.subject_name.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (m.batch_name && m.batch_name.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
        (m.file_type && m.file_type.toLowerCase().includes(debouncedSearch.toLowerCase()));

      const matchesType =
        typeFilter === "all" ||
        (m.file_type && m.file_type.toLowerCase() === typeFilter.toLowerCase());

      const matchesBatch =
        batchFilter === "all" ||
        (batchFilter === "open" && (!m.batch_name || m.batch_name === "All" || m.batch_name === "Open to All")) ||
        (m.batch_name && m.batch_name.toLowerCase().includes(batchFilter.toLowerCase()));

      return matchesSearch && matchesType && matchesBatch;
    });
  }, [materials, debouncedSearch, typeFilter, batchFilter]);

  const stats = useMemo(() => {
    const total = materials.length;
    const pdfs = materials.filter((m) => (m.file_type || "").toLowerCase().includes("pdf")).length;
    const qbanks = materials.filter(
      (m) =>
        (m.title || "").toLowerCase().includes("question") ||
        (m.title || "").toLowerCase().includes("paper")
    ).length;
    const notes = total - pdfs;
    return { total, pdfs, qbanks, notes };
  }, [materials]);

  // Open drawer in Create Mode
  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormTitle("");
    setFormType("pdf");
    setFormFileUrl("");
    setFormFileSize("3.5 MB");
    setFormDesc("");
    setSelectedBatchList([]);
    setBatchSearch("");
    setBatchDropdownOpen(false);
    setUploadProgress(0);
    setIsUploading(false);
    setUploadFileName("");
    setShowDrawer(true);
  };

  // Open drawer in Edit Mode
  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormTitle(item.title || "");
    setFormType(item.file_type || "pdf");
    setFormFileUrl(item.file_url || "");
    setFormFileSize(item.file_size || "3.5 MB");
    setFormDesc(item.description || "");

    const rawBatch = item.batch_name || "";
    let parsedBatches =
      rawBatch && rawBatch !== "Open to All" && rawBatch !== "All"
        ? rawBatch
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    if (parsedBatches.length === 0 && item.batch_id && batches.length > 0) {
      const found = batches.find((b) => Number(b.ID) === Number(item.batch_id));
      if (found && (found.batchname || found.name)) {
        parsedBatches.push((found.batchname || found.name).trim());
      }
    }

    setSelectedBatchList(parsedBatches);
    setBatchSearch("");
    setBatchDropdownOpen(false);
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
        const genUrl =
          res.data.url ||
          res.data.fileUrl ||
          res.data.document_url ||
          res.data.file_url ||
          res.data.sharable_url ||
          "";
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
    navigator.clipboard.writeText(fullUrl);
    showSuccess(`Sharable link for "${title}" copied to clipboard! Ready to share.`);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Material title is required.");
      return;
    }
    setSubmitting(true);

    const targetBatchesStr =
      selectedBatchList.length > 0 ? selectedBatchList.join(", ") : null;

    let singleBatchId = null;
    if (selectedBatchList.length === 1 && batches.length > 0) {
      const match = batches.find(
        (b) =>
          (b.batchname || b.name || "").trim().toLowerCase() ===
          selectedBatchList[0].trim().toLowerCase()
      );
      if (match) singleBatchId = match.ID || match.batch_id || null;
    }

    const payload = {
      title: formTitle.trim(),
      file_type: formType,
      file_url: formFileUrl.trim(),
      file_size: formFileSize,
      description: formDesc,
      batch_name: targetBatchesStr,
      batch_id: singleBatchId,
    };

    try {
      if (editingItem) {
        const targetId = editingItem.id ?? editingItem.ID;
        if (!targetId) {
          showError("Material ID not found. Unable to update.");
          setSubmitting(false);
          return;
        }
        await lmsAPI.updateMaterial(targetId, payload);
        showSuccess(`Study material "${formTitle}" updated successfully!`);
      } else {
        await lmsAPI.createMaterial(payload);
        showSuccess(`Study material "${formTitle}" uploaded.`);
      }
      setShowDrawer(false);
      setEditingItem(null);
      fetchMaterials();
    } catch (err) {
      console.error("Save material error:", err);
      showError(
        err.response?.data?.message ||
          (editingItem ? "Failed to update material." : "Failed to upload material.")
      );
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

          {/* Filter Toolbar with Search and Batch Filter */}
          <div
            className="cv-toolbar"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              background: "#fff",
              padding: "12px 16px",
              borderRadius: "8px",
              border: "1px solid #e2e8f0",
              marginBottom: "16px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1, flexWrap: "wrap" }}>
              {/* Search Box */}
              <div style={{ position: "relative", minWidth: "240px", maxWidth: "340px", flex: 1 }}>
                <input
                  type="text"
                  placeholder="Search materials by title, batch, format..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 32px 7px 12px",
                    fontSize: "13px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    boxSizing: "border-box",
                  }}
                />
                <Search
                  size={14}
                  style={{
                    position: "absolute",
                    right: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#94a3b8",
                  }}
                />
              </div>

              {/* Batch Filter Dropdown */}
              <div style={{ minWidth: "170px" }}>
                <select
                  value={batchFilter}
                  onChange={(e) => setBatchFilter(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 12px",
                    fontSize: "13px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    background: "#fff",
                    color: "#334155",
                    fontWeight: 500,
                  }}
                >
                  <option value="all">All Target Batches</option>
                  <option value="open">🌐 Open to All Batches</option>
                  {batches.map((b) => (
                    <option key={b.ID || b.batchname} value={b.batchname || b.name}>
                      👥 {b.batchname || b.name}
                    </option>
                  ))}
                </select>
              </div>

              {(search || batchFilter !== "all" || typeFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setBatchFilter("all");
                    setTypeFilter("all");
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#dc2626",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <X size={12} /> Clear Filters
                </button>
              )}
            </div>

            <div style={{ fontSize: "13px", color: "#64748b", fontWeight: "500" }}>
              Showing <b>{filteredMaterials.length}</b> of <b>{materials.length}</b> materials
            </div>
          </div>

          {/* Data Table matching Master LMS Table Standard */}
          <div className="global-table-card" style={{ marginTop: "12px" }}>
            <div className="global-table-topbar">
              <div className="global-topbar-left">
                <button
                  type="button"
                  className="global-topbar-close"
                  onClick={() => {
                    setSearch("");
                    setSelectedBatchFilter("");
                    setSelectedTypeFilter("");
                  }}
                  title="Reset Filters"
                >
                  ✕
                </button>
                <button
                  type="button"
                  className="global-dot-active"
                  title="Active Study Materials"
                />
                <button
                  type="button"
                  className="global-dot-inactive"
                  title="Inactive / Archived Materials"
                />
                <span className="global-record-count">
                  Record = <b>{filteredMaterials.length}</b>
                </span>
              </div>
            </div>

            <div className="global-table-responsive">
              <table className="global-table">
                <thead>
                  <tr>
                    <th style={{ width: "50px", textAlign: "center" }}>#</th>
                    <th style={{ minWidth: "240px" }}>Material Details</th>
                    <th style={{ minWidth: "190px" }}>Target Batches / Cohort</th>
                    <th style={{ width: "110px" }}>Format</th>
                    <th style={{ width: "90px" }}>Size</th>
                    <th style={{ width: "165px", textAlign: "right" }}>Actions</th>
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
                    const batchNames = m.batch_name
                      ? m.batch_name
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean)
                      : [];

                    return (
                      <tr key={m.id} style={{ borderBottom: "1px solid #f1f5f9", height: "54px" }}>
                        <td style={{ padding: "8px 16px", color: "#94a3b8", fontWeight: "600" }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: "8px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div
                              style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "8px",
                                background: isPdf ? "#fee2e2" : "#e0e7ff",
                                color: isPdf ? "#dc2626" : "#4338ca",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              <FileText size={17} />
                            </div>
                            <div>
                              {m.file_url ? (
                                <a
                                  href={resolveDocUrl(m.file_url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{
                                    fontWeight: "600",
                                    color: "#0f172a",
                                    textDecoration: "none",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                  }}
                                  title="Click to view / open document"
                                >
                                  {m.title}
                                  <ExternalLink size={11} style={{ color: "#64748b" }} />
                                </a>
                              ) : (
                                <div style={{ fontWeight: "600", color: "#0f172a" }}>{m.title}</div>
                              )}
                              {m.description && (
                                <div
                                  style={{
                                    fontSize: "11.5px",
                                    color: "#64748b",
                                    maxWidth: "340px",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                >
                                  {m.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Target Batches / Cohort Column */}
                        <td style={{ padding: "8px 16px" }}>
                          {batchNames.length > 0 ? (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" }}>
                              {batchNames.slice(0, 2).map((bn, bIdx) => (
                                <span key={bIdx} className="mat-batch-chip" title={`Target Batch: ${bn}`}>
                                  <Users size={11} style={{ flexShrink: 0 }} />
                                  <span>{bn}</span>
                                </span>
                              ))}
                              {batchNames.length > 2 && (
                                <span
                                  className="mat-batch-chip"
                                  style={{ background: "#f1f5f9", borderColor: "#cbd5e1", color: "#475569" }}
                                  title={batchNames.slice(2).join(", ")}
                                >
                                  +{batchNames.length - 2} more
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="mat-batch-open" title="Accessible to all enrolled students">
                              <Globe size={11} style={{ color: "#10b981" }} />
                              <span>Open to All</span>
                            </span>
                          )}
                        </td>

                        <td style={{ padding: "8px 16px" }}>
                          <span
                            style={{
                              background: isPdf ? "#fef2f2" : "#f0fdf4",
                              color: isPdf ? "#b91c1c" : "#15803d",
                              padding: "2px 7px",
                              borderRadius: "4px",
                              fontSize: "11px",
                              fontWeight: "700",
                              textTransform: "uppercase",
                            }}
                          >
                            {m.file_type || "PDF"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 16px", color: "#64748b", fontSize: "12px" }}>
                          {m.file_size || "3.5 MB"}
                        </td>

                        {/* Actions Row */}
                        <td style={{ padding: "8px 16px", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "5px", alignItems: "center", justifyContent: "flex-end" }}>
                            {/* Edit Action Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(m)}
                              title="Edit Study Material & Target Batches"
                              className="cv-action-edit"
                            >
                              <Pencil size={13} />
                            </button>

                            {/* View / Open External Link */}
                            {m.file_url && (
                              <>
                                <a
                                  href={resolveDocUrl(m.file_url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Open & view document in new tab"
                                  className="cv-action-view"
                                >
                                  <ExternalLink size={13} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(m.file_url, m.title)}
                                  title="Copy public link to share"
                                  className="cv-action-share"
                                >
                                  <Copy size={11} /> Share
                                </button>
                                <a
                                  href={resolveDocUrl(m.file_url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  download
                                  title="Download material"
                                  className="cv-action-download"
                                >
                                  <Download size={13} />
                                </a>
                              </>
                            )}

                            {/* Delete Action Button */}
                            <button
                              type="button"
                              onClick={() => handleDelete(m)}
                              title="Delete material"
                              className="cv-action-delete"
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

        {/* Side Drawer for Upload / Edit Material */}
        {showDrawer && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0,0,0,0.45)",
              zIndex: 1050,
              display: "flex",
              justifyContent: "flex-end",
            }}
            onClick={() => setShowDrawer(false)}
          >
            <div
              style={{
                width: "480px",
                maxWidth: "100%",
                height: "100%",
                background: "#fff",
                boxShadow: "-4px 0 24px rgba(0,0,0,0.15)",
                display: "flex",
                flexDirection: "column",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  padding: "16px 20px",
                  borderBottom: "1px solid #e2e8f0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {editingItem ? (
                    <Pencil size={18} style={{ color: "#2563eb" }} />
                  ) : (
                    <UploadCloud size={18} style={{ color: "#059669" }} />
                  )}
                  <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: "#0f172a" }}>
                    {editingItem ? "Edit Study Material / Notes" : "Upload Study Material / PDF"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSave} style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div
                  style={{
                    flex: 1,
                    overflowY: "auto",
                    padding: "20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                  }}
                >
                  {/* Document Title */}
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
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        fontSize: "13px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  {/* Target Cohort / Batches (Multi-Select Dropdown) */}
                  <div>
                    <label
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "12.5px",
                        fontWeight: "600",
                        color: "#334155",
                        marginBottom: "6px",
                      }}
                    >
                      <span>Target Cohort / Batches (Click to select multiple)</span>
                      {selectedBatchList.length > 0 ? (
                        <span className="cv-batch-count-badge">
                          {selectedBatchList.length} Selected
                        </span>
                      ) : (
                        <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 400 }}>
                          Open to All
                        </span>
                      )}
                    </label>

                    <div className="cv-batch-dropdown-container" ref={batchDropdownRef}>
                      {/* Clickable Trigger Field */}
                      <div
                        className={`cv-batch-dropdown-trigger ${batchDropdownOpen ? "open" : ""}`}
                        onClick={() => setBatchDropdownOpen((prev) => !prev)}
                        title="Click to expand/collapse batch list"
                      >
                        <div className="cv-batch-trigger-content">
                          <Users size={14} style={{ color: "#2563eb", flexShrink: 0 }} />
                          {selectedBatchList.length === 0 ? (
                            <span className="cv-batch-trigger-placeholder">
                              Select Batches (Click to open list)...
                            </span>
                          ) : (
                            <>
                              <span className="cv-batch-trigger-badge">
                                {selectedBatchList.length} Selected
                              </span>
                              <span className="cv-batch-trigger-text" title={selectedBatchList.join(", ")}>
                                {selectedBatchList.join(", ")}
                              </span>
                            </>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          {selectedBatchList.length > 0 && (
                            <span
                              style={{ color: "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                clearAllBatches();
                              }}
                              title="Clear all selected batches"
                            >
                              <X size={13} />
                            </span>
                          )}
                          <ChevronDown
                            size={15}
                            className={`cv-batch-trigger-arrow ${batchDropdownOpen ? "open" : ""}`}
                          />
                        </div>
                      </div>

                      {/* Floating Dropdown List Panel with Checkboxes */}
                      {batchDropdownOpen && (
                        <div className="cv-batch-dropdown-menu">
                          <div className="cv-batch-box-header">
                            <div className="cv-batch-box-title">
                              <Users size={13} style={{ color: "#2563eb" }} />
                              <span>Select Batches</span>
                            </div>
                            <div className="cv-batch-box-actions">
                              <button
                                type="button"
                                className="cv-batch-action-btn"
                                onClick={selectAllBatches}
                              >
                                Select All
                              </button>
                              <span style={{ color: "#cbd5e1" }}>|</span>
                              <button
                                type="button"
                                className="cv-batch-action-btn"
                                onClick={clearAllBatches}
                              >
                                Clear
                              </button>
                            </div>
                          </div>

                          <div className="cv-batch-search-wrap">
                            <Search size={13} className="cv-batch-search-icon" />
                            <input
                              type="text"
                              className="cv-batch-search-input"
                              placeholder="Search batch name or ID..."
                              value={batchSearch}
                              onChange={(e) => setBatchSearch(e.target.value)}
                              autoFocus
                            />
                          </div>

                          <div className="cv-batch-list-scroll">
                            {filteredBatches.length === 0 ? (
                              <div className="cv-batch-empty">
                                No batches match "{batchSearch}"
                              </div>
                            ) : (
                              filteredBatches.map((b) => {
                                const bName = (b.batchname || b.name || "").trim();
                                const bId = b.ID || b.batch_id || "";
                                const isChecked = selectedBatchList.some(
                                  (sel) => sel.trim().toLowerCase() === bName.toLowerCase()
                                );
                                return (
                                  <div
                                    key={b.ID || bName}
                                    className={`cv-batch-item-row ${isChecked ? "selected" : ""}`}
                                    onClick={() => toggleBatch(bName)}
                                  >
                                    <input
                                      type="checkbox"
                                      className="cv-batch-checkbox"
                                      checked={isChecked}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleBatch(bName);
                                      }}
                                      onChange={() => {}}
                                    />
                                    {bId && <span className="cv-batch-id-pill">#{bId}</span>}
                                    <span className="cv-batch-item-name" title={bName}>
                                      {bName}
                                    </span>
                                    {b.coursename && (
                                      <span className="cv-batch-item-course">
                                        {b.coursename}
                                      </span>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>

                          <div className="cv-batch-dropdown-footer">
                            <span className="cv-batch-footer-count">
                              {selectedBatchList.length} of {batches.length} selected
                            </span>
                            <button
                              type="button"
                              className="cv-btn-done"
                              onClick={() => setBatchDropdownOpen(false)}
                            >
                              <Check size={12} /> Done
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Selected Summary Chips below the trigger */}
                    {selectedBatchList.length > 0 ? (
                      <div className="cv-batch-summary-chips">
                        {selectedBatchList.map((bn, idx) => (
                          <span key={idx} className="cv-batch-selected-chip">
                            <Users size={11} />
                            <span>{bn}</span>
                            <span
                              className="cv-batch-chip-remove"
                              onClick={() => toggleBatch(bn)}
                              title={`Remove ${bn}`}
                            >
                              <X size={11} />
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                        Note: If no specific batches are checked, the material is accessible to all students.
                      </div>
                    )}
                  </div>

                  {/* File Format */}
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      File Format
                    </label>
                    <select
                      value={formType}
                      onChange={(e) => setFormType(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        fontSize: "13px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        boxSizing: "border-box",
                      }}
                    >
                      <option value="pdf">PDF Document (.pdf)</option>
                      <option value="doc">Word Document (.docx)</option>
                      <option value="ppt">PowerPoint Presentation (.pptx)</option>
                      <option value="zip">Archive / Question Bundle (.zip)</option>
                      <option value="image">Image / Graphic (.png, .jpg)</option>
                    </select>
                  </div>

                  {/* Upload from PC */}
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Upload File from PC (PDF, DOC, DOCX, PPT, ZIP)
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

                  {/* Public Sharable URL / Drive Link */}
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
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        fontSize: "13px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        boxSizing: "border-box",
                      }}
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

                  {/* File Size */}
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      File Size
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 5.2 MB"
                      value={formFileSize}
                      onChange={(e) => setFormFileSize(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        fontSize: "13px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  {/* Description & Content Summary */}
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Description & Content Summary
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Summary of questions, solutions, and chapter index..."
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        fontSize: "13px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    padding: "16px 20px",
                    borderTop: "1px solid #e2e8f0",
                    background: "#f8fafc",
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "10px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowDrawer(false)}
                    style={{
                      padding: "8px 16px",
                      fontSize: "13px",
                      fontWeight: "600",
                      color: "#475569",
                      background: "#fff",
                      border: "1px solid #cbd5e1",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      padding: "8px 18px",
                      fontSize: "13px",
                      fontWeight: "600",
                      color: "#fff",
                      background: editingItem ? "#2563eb" : "#059669",
                      border: "none",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                  >
                    {submitting
                      ? editingItem
                        ? "Updating..."
                        : "Uploading..."
                      : editingItem
                      ? "Update Material"
                      : "Save Material"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
      </div>
    </AdminLayout>
  );
}
