import React, { useState, useEffect, useCallback, useMemo } from "react";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import {
  standard38SelectStyles,
  toolbarFilterSelectStyles,
} from "../components/common/ReactSelectStyles";
import { lmsAPI, resolveUploadUrl } from "../services/api";
import { showSuccess, showError, showConfirm } from "../utils/sweetalert";
import {
  FileText,
  Plus,
  Search,
  RotateCw,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  UploadCloud,
  ExternalLink,
  Calendar,
  BookOpen,
  CheckCircle2,
  XCircle,
  Filter,
  Clock,
  Tag,
  X,
} from "lucide-react";

const PastPapersPage = () => {
  const [papers, setPapers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [years, setYears] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0, hidden: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priceFilter, setPriceFilter] = useState("all");
  const [showHidden, setShowHidden] = useState(false);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingPaper, setEditingPaper] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formCourse, setFormCourse] = useState("");
  const [formYear, setFormYear] = useState(String(new Date().getFullYear()));
  const [formPdf, setFormPdf] = useState("");
  const [formStatus, setFormStatus] = useState(1);
  const [formHide, setFormHide] = useState(0);
  const [formIsPaid, setFormIsPaid] = useState(false);
  const [formPrice, setFormPrice] = useState("0");

  const formatPaperPrice = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return "0";
    return Number.isInteger(num) ? String(num) : num.toFixed(2);
  };

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadFileName, setUploadFileName] = useState("");

  const fetchPastPapers = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await lmsAPI.getPastPapers({
          course: courseFilter,
          year: yearFilter,
          status: statusFilter,
          pricing: priceFilter,
          hide: showHidden ? "1" : "0",
          search: search.trim() || undefined,
        });
        if (res.data?.success) {
          setPapers(res.data.papers || []);
          setCourses(res.data.courses || []);
          setYears(res.data.years || []);
          if (res.data.stats) setStats(res.data.stats);
        }
      } catch (err) {
        console.error("Failed to fetch past papers:", err);
        showError("Failed to load past papers");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [courseFilter, yearFilter, statusFilter, priceFilter, showHidden, search]
  );

  useEffect(() => {
    fetchPastPapers();
  }, [fetchPastPapers]);

  const handleCardFilterClick = (mode) => {
    if (mode === "all") {
      setShowHidden(false);
      setStatusFilter("all");
      setCourseFilter("all");
      setYearFilter("all");
      setPriceFilter("all");
      setSearch("");
    } else if (mode === "active") {
      setShowHidden(false);
      setStatusFilter((prev) => (prev === "1" && !showHidden ? "all" : "1"));
    } else if (mode === "inactive") {
      setShowHidden(false);
      setStatusFilter((prev) => (prev === "0" && !showHidden ? "all" : "0"));
    } else if (mode === "hidden") {
      setStatusFilter("all");
      setShowHidden((prev) => !prev);
    }
  };

  const handleRefreshAll = async () => {
    setSearch("");
    setCourseFilter("all");
    setYearFilter("all");
    setStatusFilter("all");
    setPriceFilter("all");
    setShowHidden(false);
    await fetchPastPapers(true);
  };

  const courseOptions = useMemo(
    () => [
      { value: "all", label: "All Courses" },
      ...(courses || []).map((c) => ({ value: c.coursename, label: c.coursename })),
    ],
    [courses]
  );

  const formCourseOptions = useMemo(
    () => (courses || []).map((c) => ({ value: c.coursename, label: c.coursename })),
    [courses]
  );

  const yearOptions = useMemo(() => {
    const base = new Set(years.map((y) => Number(y)).filter(Boolean));
    const currentYr = new Date().getFullYear();
    for (let y = currentYr; y >= currentYr - 10; y -= 1) base.add(y);
    return [
      { value: "all", label: "All Years" },
      ...Array.from(base)
        .sort((a, b) => b - a)
        .map((y) => ({ value: String(y), label: String(y) })),
    ];
  }, [years]);

  const openAddModal = () => {
    setEditingPaper(null);
    setFormTitle("");
    setFormCourse(courses[0]?.coursename || "");
    setFormYear(String(new Date().getFullYear()));
    setFormPdf("");
    setFormStatus(1);
    setFormHide(0);
    setFormIsPaid(false);
    setFormPrice("0");
    setUploadFileName("");
    setUploadProgress(0);
    setShowModal(true);
  };

  const openEditModal = (paper) => {
    setEditingPaper(paper);
    setFormTitle(paper.title || "");
    setFormCourse(paper.course || "");
    setFormYear(paper.year ? String(paper.year) : "");
    setFormPdf(paper.pdf || "");
    setFormStatus(Number(paper.status) === 0 ? 0 : 1);
    setFormHide(Number(paper.hide) === 1 ? 1 : 0);
    const hasPrice = Number(paper.price || 0) > 0;
    setFormIsPaid(Boolean(Number(paper.is_paid)) || hasPrice);
    setFormPrice(hasPrice ? formatPaperPrice(paper.price) : "0");
    setUploadFileName("");
    setUploadProgress(0);
    setShowModal(true);
  };

  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFileName(file.name);
    setIsUploading(true);
    setUploadProgress(0);

    if (!formTitle.trim()) {
      setFormTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "));
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await lmsAPI.uploadDocument(formData, (pct) => setUploadProgress(pct));
      if (res.data?.success) {
        const genUrl =
          res.data.url ||
          res.data.fileUrl ||
          res.data.document_url ||
          res.data.file_url ||
          "";
        setFormPdf(genUrl);
        setUploadProgress(100);
        showSuccess("PDF uploaded successfully!");
      } else {
        showError(res.data?.message || "Failed to upload PDF");
      }
    } catch (err) {
      console.error("Past paper PDF upload error:", err);
      showError(err.response?.data?.message || "PDF upload failed");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleSavePaper = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Please enter a paper title");
      return;
    }
    if (!formCourse.trim()) {
      showError("Please select a course");
      return;
    }

    setSaving(true);
    try {
      const numericPrice = Math.max(0, Number(formPrice) || 0);
      const payload = {
        title: formTitle.trim(),
        course: formCourse.trim(),
        year: formYear ? Number(formYear) : null,
        pdf: formPdf.trim() || null,
        status: formStatus,
        hide: formHide,
        price: formIsPaid ? numericPrice : 0,
        is_paid: formIsPaid || numericPrice > 0 ? 1 : 0,
      };
      if (editingPaper) {
        await lmsAPI.updatePastPaper(editingPaper.id, payload);
        showSuccess("Past paper updated successfully");
      } else {
        await lmsAPI.createPastPaper(payload);
        showSuccess("Past paper added successfully");
      }
      setShowModal(false);
      fetchPastPapers();
    } catch (err) {
      console.error("Save past paper error:", err);
      showError(err.response?.data?.message || "Failed to save past paper");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (paper) => {
    const nextStatus = Number(paper.status) === 1 ? 0 : 1;
    try {
      await lmsAPI.togglePastPaperStatus(paper.id, nextStatus);
      fetchPastPapers();
    } catch {
      showError("Failed to update status");
    }
  };

  const handleToggleHide = async (paper) => {
    const nextHide = Number(paper.hide) === 1 ? 0 : 1;
    try {
      await lmsAPI.togglePastPaperHide(paper.id, nextHide);
      showSuccess(nextHide === 1 ? "Paper hidden" : "Paper restored");
      fetchPastPapers();
    } catch {
      showError("Failed to update visibility");
    }
  };

  const handleDeletePaper = async (paper) => {
    const ok = await showConfirm({
      title: "Delete Past Paper?",
      text: `Permanently delete "${paper.title}"?`,
      confirmButtonText: "Delete",
    });
    if (!ok) return;
    try {
      await lmsAPI.deletePastPaper(paper.id);
      showSuccess("Past paper deleted");
      fetchPastPapers();
    } catch {
      showError("Failed to delete past paper");
    }
  };

  const formatCreatedAt = (val) => {
    if (!val) return "-";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const visibleCount = Number(stats.active || 0) + Number(stats.inactive || 0);

  return (
    <AdminLayout
      title="Past Papers"
      pageName="Past Papers"
      icon={<FileText size={24} className="lead-page-title-icon" />}
      subtitle="Manage year-wise & course-wise past examination papers."
      actions={
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className="btn-dash-create"
            onClick={openAddModal}
            title="Add a new past paper"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Add Past Paper</span>
          </button>
        </div>
      }
    >
      <div className="cv-modern-container">
        {/* 4 KPI Summary Cards Grid matching Course Management */}
        <div className="cv-kpi-grid">
          {/* Card 1: TOTAL PAPERS */}
          <div
            className={`cv-kpi-card cv-card-blue ${
              !showHidden && statusFilter === "all" && courseFilter === "all" && yearFilter === "all"
                ? "cv-card-selected"
                : ""
            }`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(239, 246, 255, 0.7) 50%, rgba(224, 231, 255, 0.65) 100%)",
            }}
            onClick={() => handleCardFilterClick("all")}
            role="button"
            tabIndex={0}
            title="Click to view all visible past papers (clear filters)"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL PAPERS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{visibleCount}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <FileText size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: ACTIVE PAPERS */}
          <div
            className={`cv-kpi-card cv-card-green ${
              !showHidden && statusFilter === "1" ? "cv-card-selected-green" : ""
            }`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(236, 253, 245, 0.7) 50%, rgba(204, 251, 241, 0.65) 100%)",
            }}
            onClick={() => handleCardFilterClick("active")}
            role="button"
            tabIndex={0}
            title="Click to filter active past papers"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE PAPERS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{stats.active}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: INACTIVE PAPERS */}
          <div
            className={`cv-kpi-card cv-card-inactive cv-card-purple ${
              !showHidden && statusFilter === "0" ? "cv-card-selected-red" : ""
            }`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(255, 241, 242, 0.7) 50%, rgba(252, 231, 243, 0.65) 100%)",
            }}
            onClick={() => handleCardFilterClick("inactive")}
            role="button"
            tabIndex={0}
            title="Click to filter inactive past papers"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE PAPERS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">{stats.inactive}</div>
              <div className="cv-kpi-icon-box cv-box-red">
                <XCircle size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: HIDDEN / ARCHIVE PAPERS */}
          <div
            className={`cv-kpi-card cv-card-deleted cv-card-red ${
              showHidden ? "cv-card-selected-red" : ""
            }`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(255, 241, 242, 0.75) 50%, rgba(254, 226, 226, 0.7) 100%)",
            }}
            onClick={() => handleCardFilterClick("hidden")}
            role="button"
            tabIndex={0}
            title="Click to toggle hidden past papers"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">HIDDEN PAPERS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-deleted">{stats.hidden}</div>
              <div className="cv-kpi-icon-box cv-box-deleted">
                <Trash2 size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar matching Course Management */}
        <div className="cv-toolbar-card">
          <div className="cv-controls-group">
            {/* Status Dropdown */}
            <div className="cv-select-wrap">
              <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={false}
                options={[
                  { value: "all", label: "All Status" },
                  { value: "1", label: "Active Only" },
                  { value: "0", label: "Inactive Only" },
                ]}
                value={{
                  value: statusFilter,
                  label:
                    statusFilter === "1"
                      ? "Active Only"
                      : statusFilter === "0"
                        ? "Inactive Only"
                        : "All Status",
                }}
                onChange={(opt) => {
                  setShowHidden(false);
                  setStatusFilter(opt ? opt.value : "all");
                }}
              />
            </div>

            {/* Course Dropdown */}
            <div className="cv-select-wrap">
              <BookOpen size={13} className="cv-select-lead-icon cv-lead-purple" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable
                options={courseOptions}
                value={courseOptions.find((o) => o.value === courseFilter) || courseOptions[0]}
                onChange={(opt) => setCourseFilter(opt ? opt.value : "all")}
              />
            </div>

            {/* Year Dropdown */}
            <div className="cv-select-wrap">
              <Calendar size={13} className="cv-select-lead-icon" style={{ color: "#2563eb" }} />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable
                options={yearOptions}
                value={yearOptions.find((o) => o.value === yearFilter) || yearOptions[0]}
                onChange={(opt) => setYearFilter(opt ? opt.value : "all")}
              />
            </div>

            {/* Pricing Dropdown (All, Free, Paid) */}
            <div className="cv-select-wrap">
              <Tag size={13} className="cv-select-lead-icon" style={{ color: "#ea580c" }} />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={false}
                options={[
                  { value: "all", label: "All Pricing" },
                  { value: "free", label: "Free" },
                  { value: "paid", label: "Paid" },
                ]}
                value={{
                  value: priceFilter,
                  label:
                    priceFilter === "free"
                      ? "Free"
                      : priceFilter === "paid"
                        ? "Paid"
                        : "All Pricing",
                }}
                onChange={(opt) => setPriceFilter(opt ? opt.value : "all")}
              />
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
              onClick={handleRefreshAll}
              title="Refresh past papers & clear all filters"
            >
              <RotateCw size={16} />
            </button>
          </div>

          <div className="cv-search-container">
            <Search size={16} className="cv-search-magnifier" />
            <input
              type="text"
              className="cv-search-control"
              placeholder="Search paper title, course, year..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search ? (
              <button
                type="button"
                className="cv-search-clear"
                onClick={() => setSearch("")}
                title="Clear search"
              >
                <X size={14} />
              </button>
            ) : (
              <span className="cv-search-badge">Search</span>
            )}
          </div>
        </div>

        {/* Table Card matching Course Management */}
        <div className="cv-table-card">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 18px",
              borderBottom: "1px solid #f1f5f9",
              background: "#ffffff",
            }}
          >
            <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#1e293b" }}>
              Record = {papers.length}
              {showHidden ? " (Hidden)" : ""}
            </span>
          </div>

          <div className="cv-table-responsive">
            <table className="cv-modern-table cv-courses-table">
              <thead>
                <tr>
                  <th className="cv-th-sn">
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      SN
                    </span>
                  </th>
                  <th className="cv-th-status">
                    <span className="cv-th-content">Status</span>
                  </th>
                  <th className="cv-th-course-info">
                    <span className="cv-th-content">PAPER INFO</span>
                  </th>
                  <th>
                    <span className="cv-th-content">PRICE</span>
                  </th>
                  <th>
                    <span className="cv-th-content">PDF</span>
                  </th>
                  <th className="cv-th-actions">
                    <span className="cv-th-content">ACTIONS</span>
                  </th>
                  <th>
                    <span className="cv-th-content">DATE &amp; TIME</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="cv-empty-cell" style={{ padding: "40px" }}>
                      Loading past papers...
                    </td>
                  </tr>
                ) : papers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <FileText size={36} className="cv-empty-icon" />
                        </div>
                        <h4>No Past Papers Found</h4>
                        <p>Try adjusting your search keywords or filter criteria.</p>
                        {(search || courseFilter !== "all" || yearFilter !== "all" || statusFilter !== "all" || priceFilter !== "all" || showHidden) && (
                          <button
                            type="button"
                            className="cv-btn-reset-filters"
                            onClick={handleRefreshAll}
                          >
                            <RotateCw size={13} />
                            <span>Reset All Filters</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  papers.map((p, idx) => {
                    const isActive = Number(p.status) === 1;
                    const isHidden = Number(p.hide) === 1;
                    const pdfHref = p.pdf ? resolveUploadUrl(p.pdf) : "";
                    const snNumber = papers.length - idx;
                    return (
                      <tr key={p.id} className="cv-table-row">
                        <td className="cv-td-sn" style={{ position: "relative" }}>
                          <span
                            className="cv-row-status-strip"
                            style={{ backgroundColor: isActive ? "#10b981" : "#ef4444" }}
                            title={isActive ? "Status: Active" : "Status: Inactive"}
                          />
                          <span className="cv-serial-no">{snNumber}</span>
                        </td>

                        <td className="cv-td-status" style={{ textAlign: "justify" }}>
                          <span
                            onClick={() => handleToggleStatus(p)}
                            title="Click to toggle status"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              fontWeight: 600,
                              fontSize: "13px",
                              cursor: "pointer",
                              color: isActive ? "rgb(22, 163, 74)" : "rgb(220, 38, 38)",
                            }}
                          >
                            <span
                              style={{
                                width: "7px",
                                height: "7px",
                                borderRadius: "50%",
                                backgroundColor: isActive ? "rgb(22, 163, 74)" : "rgb(220, 38, 38)",
                                display: "inline-block",
                              }}
                            />
                            {isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="cv-td-course-info">
                          <div className="cv-course-info-wrap">
                            <div className="cv-course-details">
                              <span className="cv-course-name" title={p.title}>
                                {p.title}
                                <sup
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditModal(p);
                                  }}
                                  title="Edit past paper"
                                  style={{
                                    cursor: "pointer",
                                    marginLeft: "5px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    color: "#0284c7",
                                    verticalAlign: "super",
                                  }}
                                >
                                  <Pencil size={12} style={{ display: "inline" }} />
                                </sup>
                              </span>
                              <div className="cv-course-meta" style={{ whiteSpace: "nowrap", flexWrap: "nowrap" }}>
                                <span className="cv-meta-text" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
                                  Course : {p.course}
                                </span>
                                <span className="cv-meta-separator" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
                                  •
                                </span>
                                <span className="cv-meta-text" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
                                  Year : {p.year || "-"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td style={{ whiteSpace: "nowrap" }}>
                          {Number(p.price || 0) > 0 ? (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                fontSize: "11.5px",
                                fontWeight: 700,
                                background: "#fff7ed",
                                color: "#c2410c",
                                border: "1px solid #fed7aa",
                              }}
                              title={`Paid Past Paper (₹${formatPaperPrice(p.price)})`}
                            >
                              Paid · ₹{formatPaperPrice(p.price)}
                            </span>
                          ) : Number(p.is_paid) === 1 ? (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                fontSize: "11.5px",
                                fontWeight: 700,
                                background: "#fffbeb",
                                color: "#b45309",
                                border: "1px solid #fde68a",
                              }}
                            >
                              Paid · Not Set
                            </span>
                          ) : (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                fontSize: "11.5px",
                                fontWeight: 700,
                                background: "#ecfdf5",
                                color: "#047857",
                                border: "1px solid #a7f3d0",
                              }}
                            >
                              Free
                            </span>
                          )}
                        </td>

                        <td>
                          {pdfHref ? (
                            <a
                              href={pdfHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                background: "#fef3c7",
                                color: "#b45309",
                                border: "1px solid #fde68a",
                                padding: "4px 10px",
                                borderRadius: "14px",
                                fontSize: "12px",
                                fontWeight: 700,
                                textDecoration: "none",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <ExternalLink size={12} /> View PDF
                            </a>
                          ) : (
                            <span style={{ color: "#94a3b8", fontSize: "12px" }}>No PDF</span>
                          )}
                        </td>

                        <td className="cv-td-actions">
                          <div className="cv-actions-row">
                            <button
                              type="button"
                              className="cv-action-btn cv-action-copy"
                              onClick={() => openEditModal(p)}
                              title="Edit past paper"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-hide"
                              onClick={() => handleToggleHide(p)}
                              title={isHidden ? "Restore paper" : "Hide paper"}
                            >
                              {isHidden ? <Eye size={14} /> : <EyeOff size={14} />}
                            </button>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-delete"
                              onClick={() => handleDeletePaper(p)}
                              title="Delete past paper"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>

                        <td>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              fontSize: "12.5px",
                              color: "#475569",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <Clock size={13} color="#64748b" />
                            {formatCreatedAt(p.created_at)}
                          </span>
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

      {/* Add / Edit Modal */}
      {showModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1200,
            padding: "16px",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "520px",
              boxShadow: "0 20px 45px rgba(0, 0, 0, 0.25)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "14px 18px",
                background: "#0f172a",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700 }}>
                {editingPaper ? "Edit Past Paper" : "Add Past Paper"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{ background: "none", border: "none", color: "#cbd5e1", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePaper} style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                  Paper Title *
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., NID DAT Prelims B.Des Question Paper"
                  required
                  style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Course *
                  </label>
                  <Select
                    options={formCourseOptions}
                    value={formCourseOptions.find((o) => o.value === formCourse) || (formCourse ? { value: formCourse, label: formCourse } : null)}
                    onChange={(opt) => setFormCourse(opt ? opt.value : "")}
                    styles={standard38SelectStyles}
                    placeholder="Select course..."
                    isSearchable
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Year *
                  </label>
                  <input
                    type="number"
                    min="1990"
                    max="2099"
                    value={formYear}
                    onChange={(e) => setFormYear(e.target.value)}
                    placeholder="2026"
                    style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                  Upload PDF or Paste URL
                </label>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "8px" }}>
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      background: "#eff6ff",
                      border: "1px dashed #93c5fd",
                      color: "#1d4ed8",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <UploadCloud size={15} />
                    <span>{isUploading ? `Uploading (${uploadProgress}%)...` : "Upload PDF File"}</span>
                    <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} style={{ display: "none" }} />
                  </label>
                  {uploadFileName && (
                    <span style={{ fontSize: "12px", color: "#475569", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {uploadFileName}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={formPdf}
                  onChange={(e) => setFormPdf(e.target.value)}
                  placeholder="/uploads/documents/... or https://..."
                  style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                />
              </div>

              {/* Pricing: Free / Paid & Price (₹) */}
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: "8px",
                  background: formIsPaid || Number(formPrice || 0) > 0 ? "#fffbeb" : "#f0fdf4",
                  border: `1px solid ${formIsPaid || Number(formPrice || 0) > 0 ? "#fde68a" : "#bbf7d0"}`,
                  display: "grid",
                  gridTemplateColumns: "1fr 140px",
                  gap: "12px",
                  alignItems: "center",
                }}
              >
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Pricing Type
                  </label>
                  <select
                    value={formIsPaid || Number(formPrice || 0) > 0 ? "paid" : "free"}
                    onChange={(e) => {
                      const isPaid = e.target.value === "paid";
                      setFormIsPaid(isPaid);
                      if (!isPaid) setFormPrice("0");
                    }}
                    style={{ width: "100%", height: "36px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", background: "#fff", fontWeight: 600 }}
                  >
                    <option value="free">Free</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormPrice(val);
                      setFormIsPaid((Number(val) || 0) > 0);
                    }}
                    placeholder="0.00"
                    style={{ width: "100%", height: "36px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", fontWeight: 700, background: "#fff", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(Number(e.target.value))}
                    style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", background: "#fff" }}
                  >
                    <option value={1}>Active (1)</option>
                    <option value={0}>Inactive (0)</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Visibility (Hide)
                  </label>
                  <select
                    value={formHide}
                    onChange={(e) => setFormHide(Number(e.target.value))}
                    style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", background: "#fff" }}
                  >
                    <option value={0}>Visible (0)</option>
                    <option value={1}>Hidden (1)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{ padding: "8px 14px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 600 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || isUploading}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "6px",
                    border: "none",
                    background: "#2563eb",
                    color: "#fff",
                    cursor: saving || isUploading ? "not-allowed" : "pointer",
                    fontWeight: 700,
                    opacity: saving || isUploading ? 0.65 : 1,
                  }}
                >
                  {saving ? "Saving..." : editingPaper ? "Update Paper" : "Save Paper"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default PastPapersPage;
