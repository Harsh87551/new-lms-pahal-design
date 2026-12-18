import React, { useState, useEffect, useMemo, useRef } from "react";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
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
  Archive,
  ArchiveRestore,
  CheckCircle,
  XCircle,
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
  const [statusFilter, setStatusFilter] = useState("all");
  const [priceFilter, setPriceFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);

  // Drawer / Form state (Create or Edit)
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formType, setFormType] = useState("pdf");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [formFileSize, setFormFileSize] = useState("");
  const [formPrice, setFormPrice] = useState("0");
  const [submitting, setSubmitting] = useState(false);

  const formatMaterialPrice = (val) => {
    const num = Number(val || 0);
    if (!Number.isFinite(num) || num <= 0) return "0";
    return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
  };

  const formatFileSize = (bytes) => {
    if (!bytes || Number.isNaN(bytes)) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const detectFileType = (filename = "") => {
    const ext = filename.split(".").pop()?.toLowerCase() || "";
    if (ext === "pdf") return "pdf";
    if (["doc", "docx"].includes(ext)) return "doc";
    if (["ppt", "pptx"].includes(ext)) return "ppt";
    if (ext === "zip") return "zip";
    if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return "image";
    return "";
  };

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
      const res = await lmsAPI.getMaterials({ status: "all" });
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
        (typeFilter === "pdf"
          ? (m.file_type || "").toLowerCase().includes("pdf")
          : (m.file_type && m.file_type.toLowerCase() === typeFilter.toLowerCase()));

      const matchesBatch =
        batchFilter === "all" ||
        (batchFilter === "open" && (!m.batch_name || m.batch_name === "All" || m.batch_name === "Open to All")) ||
        (m.batch_name && m.batch_name.toLowerCase().includes(batchFilter.toLowerCase()));

      const rawStatus = (m.status || "Published").toLowerCase();
      const isArchived = rawStatus === "archived";
      const isInactive = rawStatus === "draft" || rawStatus === "inactive";
      const isActive = !isArchived && !isInactive;
      const matchesStatus =
        (statusFilter === "all" && !isArchived) ||
        (statusFilter === "Published" && isActive) ||
        (statusFilter === "Draft" && isInactive) ||
        (statusFilter === "Archived" && isArchived);

      const isPaidMaterial = Number(m.price || 0) > 0;
      const matchesPrice =
        priceFilter === "all" ||
        (priceFilter === "paid" && isPaidMaterial) ||
        (priceFilter === "free" && !isPaidMaterial);

      return matchesSearch && matchesType && matchesBatch && matchesStatus && matchesPrice;
    });
  }, [materials, debouncedSearch, typeFilter, batchFilter, statusFilter, priceFilter]);

  const stats = useMemo(() => {
    const activeList = materials.filter((m) => (m.status || "").toLowerCase() !== "archived");
    const total = activeList.length;
    const pdfs = activeList.filter((m) => (m.file_type || "").toLowerCase().includes("pdf")).length;
    const archived = materials.filter((m) => (m.status || "").toLowerCase() === "archived").length;
    return { total, pdfs, archived };
  }, [materials]);

  // Open drawer in Create Mode
  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormTitle("");
    setFormDescription("");
    setFormType("pdf");
    setFormFileUrl("");
    setFormFileSize("");
    setFormPrice("0");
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
    setFormDescription(item.description || "");
    setFormType(item.file_type || "pdf");
    setFormFileUrl(item.file_url || "");
    setFormFileSize(item.file_size || "");
    setFormPrice(item.price !== undefined && item.price !== null ? formatMaterialPrice(item.price) : "0");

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
        setFormFileSize(res.data.file_size || formatFileSize(file.size));
        const detectedType = res.data.file_type || detectFileType(file.name);
        if (detectedType) setFormType(detectedType);
        showSuccess("Document uploaded! Public sharable URL generated.");
      } else {
        showError(res.data?.message || "Failed to upload document");
      }
    } catch (err) {
      console.error("Material upload error:", err);
      showError(err.response?.data?.message || err.message || "Upload failed");
    } finally {
      setIsUploading(false);
      e.target.value = "";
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
    if (!formFileUrl.trim()) {
      showError("Please upload a file or provide a valid URL.");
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
      file_size: formFileSize || null,
      price: Math.max(0, Number(formPrice) || 0),
      description: formDescription.trim() || null,
      batch_name: targetBatchesStr,
      batch_id: singleBatchId,
      status: editingItem ? (editingItem.status || "Published") : "Published",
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
      const targetId = item.id ?? item.ID;
      await lmsAPI.deleteMaterial(targetId);
      setSelectedIds((prev) => prev.filter((id) => id !== targetId));
      showSuccess(`"${item.title}" deleted.`);
      fetchMaterials();
    } catch (err) {
      console.error("Delete material error:", err);
      showError("Failed to delete material.");
    }
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const visibleIds = filteredMaterials.map((m) => m.id ?? m.ID).filter(Boolean);
      setSelectedIds(visibleIds);
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const updateMaterialStatus = async (item, nextStatus) => {
    const targetId = item.id ?? item.ID;
    await lmsAPI.updateMaterial(targetId, {
      title: item.title,
      course_id: item.course_id || null,
      subject_id: item.subject_id || null,
      batch_id: item.batch_id || null,
      batch_name: item.batch_name || null,
      description: item.description ?? null,
      status: nextStatus,
    });
  };

  const handleToggleActive = async (item) => {
    const rawStatus = (item.status || "Published").toLowerCase();
    const isCurrentlyActive = rawStatus !== "draft" && rawStatus !== "inactive" && rawStatus !== "archived";
    const nextStatus = isCurrentlyActive ? "Draft" : "Published";
    try {
      await updateMaterialStatus(item, nextStatus);
      showSuccess(`"${item.title}" set to ${nextStatus === "Published" ? "Active" : "Inactive"}.`);
      fetchMaterials();
    } catch (err) {
      console.error("Toggle status error:", err);
      showError(err.response?.data?.message || "Failed to update material status.");
    }
  };

  const handleToggleArchive = async (item) => {
    const isArchived = (item.status || "Published").toLowerCase() === "archived";
    const nextStatus = isArchived ? "Published" : "Archived";
    const actionLabel = isArchived ? "Restore / Publish" : "Archive";
    const confirmed = await showConfirm(
      `Are you sure you want to ${actionLabel.toLowerCase()} "${item.title}"?`,
      {
        title: `${actionLabel} Material`,
        confirmButtonText: `Yes, ${actionLabel}`,
      }
    );
    if (!confirmed) return;

    try {
      await updateMaterialStatus(item, nextStatus);
      showSuccess(`"${item.title}" ${isArchived ? "restored to Active" : "moved to Archive"}.`);
      fetchMaterials();
    } catch (err) {
      console.error("Archive material error:", err);
      showError(err.response?.data?.message || "Failed to archive material.");
    }
  };

  const handleBulkStatus = async (nextStatus) => {
    if (selectedIds.length === 0) return;
    const labelMap = {
      Published: "Set Active",
      Draft: "Set Inactive",
      Archived: "Archive",
    };
    const actionLabel = labelMap[nextStatus] || nextStatus;
    const confirmed = await showConfirm(
      `${actionLabel} ${selectedIds.length} selected study material(s)?`,
      {
        title: `${actionLabel} Selected Materials`,
        confirmButtonText: `Yes, ${actionLabel} (${selectedIds.length})`,
      }
    );
    if (!confirmed) return;

    try {
      await Promise.all(
        selectedIds.map((id) => {
          const item = materials.find((m) => (m.id ?? m.ID) === id);
          if (!item) return Promise.resolve();
          return updateMaterialStatus(item, nextStatus);
        })
      );
      showSuccess(`${selectedIds.length} study material(s) updated.`);
      setSelectedIds([]);
      fetchMaterials();
    } catch (err) {
      console.error("Bulk status update error:", err);
      showError(err.response?.data?.message || "Failed to update status for selected materials.");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to delete ${selectedIds.length} selected study material(s)?`,
      {
        title: "Delete Selected Materials",
        confirmButtonText: `Yes, Delete (${selectedIds.length})`,
        isDanger: true,
      }
    );
    if (!confirmed) return;
    try {
      await Promise.all(selectedIds.map((id) => lmsAPI.deleteMaterial(id)));
      showSuccess(`${selectedIds.length} study material(s) deleted.`);
      setSelectedIds([]);
      fetchMaterials();
    } catch (err) {
      console.error("Bulk delete materials error:", err);
      showError("Failed to delete one or more selected materials.");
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
          {/* 3 KPI Cards */}
          <div className="cv-kpi-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            <div
              className={`cv-kpi-card cv-card-blue ${typeFilter === "all" && statusFilter === "all" ? "cv-card-selected" : ""}`}
              onClick={() => {
                setTypeFilter("all");
                setStatusFilter("all");
              }}
              style={{ cursor: "pointer" }}
              title="Click to show all active & inactive materials"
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
              className={`cv-kpi-card cv-card-green ${typeFilter === "pdf" && statusFilter !== "Archived" ? "cv-card-selected-green" : ""}`}
              onClick={() => {
                const nextType = typeFilter === "pdf" ? "all" : "pdf";
                setTypeFilter(nextType);
                setStatusFilter("all");
              }}
              style={{ cursor: "pointer" }}
              title="Click to filter PDF Documents"
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">PDF DOCUMENTS</span>
                <span className="cv-kpi-chip cv-chip-green">eBooks</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#065f46" }}>
                {stats.pdfs}
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-red ${statusFilter === "Archived" ? "cv-card-selected-red" : ""}`}
              onClick={() => {
                const nextStatus = statusFilter === "Archived" ? "all" : "Archived";
                setStatusFilter(nextStatus);
                setTypeFilter("all");
              }}
              style={{ cursor: "pointer" }}
              title="Click to filter Archived Materials"
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">ARCHIVED</span>
                <span className="cv-kpi-chip cv-chip-red">Archived Materials</span>
              </div>
              <div style={{ fontSize: "28px", fontWeight: "800", color: "#991b1b" }}>
                {stats.archived}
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
              <div style={{ minWidth: "185px" }}>
                <Select
                  options={[
                    { value: "all", label: "All Target Batches" },
                    { value: "open", label: "🌐 Open to All Batches" },
                    ...batches.map((b) => ({
                      value: b.batchname || b.name,
                      label: `👥 ${b.batchname || b.name}`,
                    })),
                  ]}
                  value={
                    batchFilter === "all"
                      ? { value: "all", label: "All Target Batches" }
                      : batchFilter === "open"
                        ? { value: "open", label: "🌐 Open to All Batches" }
                        : { value: batchFilter, label: `👥 ${batchFilter}` }
                  }
                  onChange={(opt) => setBatchFilter(opt?.value || "all")}
                  isSearchable
                  styles={standard38SelectStyles}
                />
              </div>

              {/* Pricing Filter Dropdown */}
              <div style={{ minWidth: "145px" }}>
                <Select
                  options={[
                    { value: "all", label: "All Pricing" },
                    { value: "free", label: "Free" },
                    { value: "paid", label: "Paid" },
                  ]}
                  value={
                    priceFilter === "free"
                      ? { value: "free", label: "Free" }
                      : priceFilter === "paid"
                        ? { value: "paid", label: "Paid" }
                        : { value: "all", label: "All Pricing" }
                  }
                  onChange={(opt) => setPriceFilter(opt?.value || "all")}
                  isSearchable={false}
                  styles={standard38SelectStyles}
                />
              </div>

              {(search || batchFilter !== "all" || typeFilter !== "all" || statusFilter !== "all" || priceFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setBatchFilter("all");
                    setTypeFilter("all");
                    setStatusFilter("all");
                    setPriceFilter("all");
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

          {/* Bulk Action Bar (Visible when rows are selected) */}
          {selectedIds.length > 0 && (
            <div className="cv-bulk-banner" style={{ marginBottom: "12px" }}>
              <div className="cv-bulk-info">
                <span className="cv-bulk-pill">{selectedIds.length}</span>
                <span>Material(s) selected</span>
              </div>
              <div className="cv-bulk-buttons">
                <button
                  type="button"
                  className="cv-btn-bulk cv-btn-bulk-active"
                  onClick={() => handleBulkStatus("Published")}
                >
                  <CheckCircle size={14} /> Set Active
                </button>
                <button
                  type="button"
                  className="cv-btn-bulk cv-btn-bulk-inactive"
                  onClick={() => handleBulkStatus("Draft")}
                >
                  <XCircle size={14} /> Set Inactive
                </button>
                <button
                  type="button"
                  className="cv-btn-bulk cv-btn-bulk-inactive"
                  style={{ background: "#fffbeb", color: "#d97706", borderColor: "#fde68a" }}
                  onClick={() => handleBulkStatus("Archived")}
                >
                  <Archive size={14} /> Archive
                </button>
                <button
                  type="button"
                  className="cv-btn-bulk cv-btn-bulk-delete"
                  onClick={handleBulkDelete}
                >
                  <Trash2 size={14} /> Delete
                </button>
                <button
                  type="button"
                  className="cv-btn-bulk-clear"
                  onClick={() => setSelectedIds([])}
                >
                  Deselect All
                </button>
              </div>
            </div>
          )}

          {/* Data Table matching Master LMS Table Standard */}
          <div className="global-table-card" style={{ marginTop: "12px" }}>
            <div className="global-table-topbar">
              <div className="global-topbar-left">
                <button
                  type="button"
                  className="global-topbar-close"
                  onClick={() => {
                    setSearch("");
                    setBatchFilter("all");
                    setTypeFilter("all");
                    setStatusFilter("all");
                    setSelectedIds([]);
                  }}
                  title="Reset Filters"
                >
                  ✕
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === "Published" ? "all" : "Published"))
                  }
                  className={`global-dot-active ${statusFilter === "Published" ? "is-active" : ""}`}
                  title={
                    statusFilter === "Published"
                      ? "Published filter active (click to reset)"
                      : "Filter Published / Active Materials"
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === "Draft" ? "all" : "Draft"))
                  }
                  className={`global-dot-inactive ${statusFilter === "Draft" ? "is-active" : ""}`}
                  title={
                    statusFilter === "Draft"
                      ? "Inactive filter active (click to reset)"
                      : "Filter Inactive Materials"
                  }
                />
                <span className="global-record-count">
                  Record = <b>{filteredMaterials.length}</b>
                </span>
              </div>
            </div>

            <div className="global-table-responsive">
              <table className="global-table lms-materials-table">
                <thead>
                  <tr>
                    <th className="cv-th-select">
                      <input
                        type="checkbox"
                        className="cv-checkbox"
                        checked={
                          filteredMaterials.length > 0 &&
                          filteredMaterials.every((m) => selectedIds.includes(m.id ?? m.ID))
                        }
                        onChange={handleSelectAll}
                        title="Select all visible materials"
                      />
                    </th>
                    <th className="mat-col-sn center">#</th>
                    <th className="mat-col-status text-left">Status</th>
                    <th className="mat-col-details text-left">Material Details</th>
                    <th className="mat-col-batches text-left">Target Batches</th>
                    <th className="mat-col-format text-left">Format</th>
                    <th className="mat-col-price text-left" style={{ width: "125px" }}>Price & Status</th>
                    <th className="mat-col-size text-left">Size</th>
                    <th className="mat-col-actions text-left">Actions</th>
                  </tr>
                </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading study materials...
                    </td>
                  </tr>
                ) : filteredMaterials.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      No study materials found.
                    </td>
                  </tr>
                ) : (
                  filteredMaterials.map((m, idx) => {
                    const rowId = m.id ?? m.ID;
                    const isSelected = selectedIds.includes(rowId);
                    const rawStatus = (m.status || "Published").toLowerCase();
                    const isArchived = rawStatus === "archived";
                    const isInactive = rawStatus === "draft" || rawStatus === "inactive";
                    const isActive = !isArchived && !isInactive;
                    const isPdf = (m.file_type || "").toLowerCase().includes("pdf");
                    const batchNames = m.batch_name
                      ? m.batch_name
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean)
                      : [];

                    return (
                      <tr
                        key={rowId}
                        className={isSelected ? "cv-row-selected" : ""}
                        style={{ borderBottom: "1px solid #f1f5f9", height: "54px" }}
                      >
                        <td className="cv-td-select" style={{ textAlign: "center", position: "relative" }}>
                          <span
                            className="cv-row-status-strip"
                            style={{
                              backgroundColor: isActive ? "#10b981" : isArchived ? "#d97706" : "#ef4444",
                            }}
                            title={isActive ? "Status: Active" : isArchived ? "Status: Archived" : "Status: Inactive"}
                          />
                          <input
                            type="checkbox"
                            className="cv-checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectRow(rowId)}
                            title={`Select ${m.title}`}
                          />
                        </td>
                        <td className="mat-col-sn center" style={{ color: "#94a3b8", fontWeight: "600" }}>
                          {idx + 1}
                        </td>
                        <td className="mat-col-status text-left">
                          <span
                            onClick={() => handleToggleActive(m)}
                            title={isActive ? "Click to set Inactive" : "Click to set Active"}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              fontWeight: 600,
                              fontSize: "12.5px",
                              cursor: "pointer",
                              color: isActive ? "rgb(22, 163, 74)" : isArchived ? "#d97706" : "rgb(220, 38, 38)",
                            }}
                          >
                            <span
                              style={{
                                width: "7px",
                                height: "7px",
                                borderRadius: "50%",
                                backgroundColor: isActive ? "rgb(22, 163, 74)" : isArchived ? "#d97706" : "rgb(220, 38, 38)",
                                display: "inline-block",
                              }}
                            />
                            {isActive ? "Active" : isArchived ? "Archived" : "Inactive"}
                          </span>
                        </td>
                        <td className="mat-col-details text-left">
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

                        {/* Target Batches Column */}
                        <td className="mat-col-batches text-left">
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

                        <td className="mat-col-format text-left">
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
                        <td className="mat-col-price text-left" style={{ whiteSpace: "nowrap" }}>
                          {Number(m.price || 0) > 0 ? (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                background: "#fff7ed",
                                color: "#c2410c",
                                border: "1px solid #fed7aa",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                fontSize: "11.5px",
                                fontWeight: "700",
                              }}
                              title={`Paid Study Material (₹${formatMaterialPrice(m.price)})`}
                            >
                              Paid · ₹{formatMaterialPrice(m.price)}
                            </span>
                          ) : (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                background: "#ecfdf5",
                                color: "#047857",
                                border: "1px solid #a7f3d0",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                fontSize: "11.5px",
                                fontWeight: "700",
                              }}
                              title="Free Study Material"
                            >
                              Free
                            </span>
                          )}
                        </td>
                        <td className="mat-col-size text-left" style={{ color: "#64748b", fontSize: "12px" }}>
                          {m.file_size || "—"}
                        </td>

                        {/* Actions Row */}
                        <td className="mat-col-actions text-left">
                          <div style={{ display: "inline-flex", gap: "5px", alignItems: "center", justifyContent: "flex-start" }}>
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

                  {/* Description */}
                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                      Description (Optional)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Brief summary, chapter/topic coverage, or instructions for students..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        fontSize: "13px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        boxSizing: "border-box",
                        resize: "vertical",
                        fontFamily: "inherit",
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
                      <span>Target Batches (Click to select multiple)</span>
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

                  {/* File Format & Price */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: "12px", alignItems: "start" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>
                        File Format
                      </label>
                      <Select
                        options={[
                          { value: "pdf", label: "PDF Document (.pdf)" },
                          { value: "doc", label: "Word Document (.docx)" },
                          { value: "ppt", label: "PowerPoint Presentation (.pptx)" },
                          { value: "zip", label: "Archive / Question Bundle (.zip)" },
                          { value: "image", label: "Image / Graphic (.png, .jpg)" },
                        ]}
                        value={{
                          value: formType,
                          label:
                            formType === "doc"
                              ? "Word Document (.docx)"
                              : formType === "ppt"
                                ? "PowerPoint Presentation (.pptx)"
                                : formType === "zip"
                                  ? "Archive / Question Bundle (.zip)"
                                  : formType === "image"
                                    ? "Image / Graphic (.png, .jpg)"
                                    : "PDF Document (.pdf)",
                        }}
                        onChange={(opt) => setFormType(opt?.value || "pdf")}
                        isSearchable={false}
                        menuPortalTarget={document.body}
                        styles={{
                          ...standard38SelectStyles,
                          menuPortal: (base) => ({ ...base, zIndex: 10050 }),
                        }}
                      />
                    </div>

                    <div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                        <label style={{ fontSize: "12.5px", fontWeight: "600", color: "#334155" }}>
                          Price (₹)
                        </label>
                        {Number(formPrice || 0) > 0 ? (
                          <span
                            style={{
                              padding: "1px 7px",
                              borderRadius: "999px",
                              fontSize: "10.5px",
                              fontWeight: "700",
                              background: "#fff7ed",
                              color: "#c2410c",
                              border: "1px solid #fed7aa",
                            }}
                          >
                            Paid · ₹{formatMaterialPrice(formPrice)}
                          </span>
                        ) : (
                          <span
                            style={{
                              padding: "1px 7px",
                              borderRadius: "999px",
                              fontSize: "10.5px",
                              fontWeight: "700",
                              background: "#ecfdf5",
                              color: "#047857",
                              border: "1px solid #a7f3d0",
                            }}
                          >
                            Free
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="cv-form-input"
                        placeholder="0.00"
                        value={formPrice}
                        onChange={(e) => setFormPrice(e.target.value)}
                        style={{
                          width: "100%",
                          height: "38px",
                          padding: "0 10px",
                          borderRadius: "4px",
                          border: "1px solid #cbd5e1",
                          fontSize: "13px",
                          fontWeight: 600,
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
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
                    disabled={submitting || isUploading}
                    style={{
                      padding: "8px 18px",
                      fontSize: "13px",
                      fontWeight: "600",
                      color: "#fff",
                      background: editingItem ? "#2563eb" : "#059669",
                      border: "none",
                      borderRadius: "6px",
                      cursor: submitting || isUploading ? "not-allowed" : "pointer",
                      opacity: submitting || isUploading ? 0.7 : 1,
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
