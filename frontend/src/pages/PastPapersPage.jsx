import React, { useState, useEffect, useCallback, useMemo } from "react";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import { lmsAPI, resolveUploadUrl } from "../services/api";
import { showSuccess, showError, showConfirm } from "../utils/sweetalert";
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  UploadCloud,
  ExternalLink,
  Calendar,
  BookOpen,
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
          hide: showHidden ? "all" : "0",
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
    [courseFilter, yearFilter, statusFilter, showHidden, search]
  );

  useEffect(() => {
    fetchPastPapers();
  }, [fetchPastPapers]);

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
      const payload = {
        title: formTitle.trim(),
        course: formCourse.trim(),
        year: formYear ? Number(formYear) : null,
        pdf: formPdf.trim() || null,
        status: formStatus,
        hide: formHide,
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

  return (
    <AdminLayout
      title="Past Papers"
      pageName="Past Papers"
      icon={<FileText size={24} className="lead-page-title-icon" />}
      subtitle="Manage year-wise & course-wise past examination papers."
    >
      <div className="cv-modern-container" style={{ padding: "18px 24px" }}>
        {/* Summary Stats */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "12px",
            marginBottom: "18px",
          }}
        >
          {[
            { label: "TOTAL PAPERS", val: stats.total, color: "#1d4ed8", bg: "#eff6ff" },
            { label: "ACTIVE", val: stats.active, color: "#15803d", bg: "#f0fdf4" },
            { label: "INACTIVE", val: stats.inactive, color: "#b45309", bg: "#fffbeb" },
            { label: "HIDDEN", val: stats.hidden, color: "#64748b", bg: "#f8fafc" },
          ].map((card) => (
            <div
              key={card.label}
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "14px 16px",
              }}
            >
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", letterSpacing: "0.4px" }}>
                {card.label}
              </div>
              <div style={{ fontSize: "24px", fontWeight: 800, color: card.color, marginTop: "4px" }}>
                {card.val}
              </div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            padding: "14px 16px",
            marginBottom: "16px",
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", flex: 1 }}>
            <div style={{ position: "relative", minWidth: "210px", flex: "1 1 220px", maxWidth: "300px" }}>
              <Search
                size={15}
                style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, course, or year..."
                style={{
                  width: "100%",
                  height: "38px",
                  padding: "0 12px 0 32px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                }}
              />
            </div>

            <div style={{ minWidth: "180px" }}>
              <Select
                options={courseOptions}
                value={courseOptions.find((o) => o.value === courseFilter) || courseOptions[0]}
                onChange={(opt) => setCourseFilter(opt ? opt.value : "all")}
                styles={standard38SelectStyles}
                isSearchable
              />
            </div>

            <div style={{ minWidth: "130px" }}>
              <Select
                options={yearOptions}
                value={yearOptions.find((o) => o.value === yearFilter) || yearOptions[0]}
                onChange={(opt) => setYearFilter(opt ? opt.value : "all")}
                styles={standard38SelectStyles}
                isSearchable
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                height: "38px",
                padding: "0 10px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                fontSize: "13px",
                background: "#fff",
              }}
            >
              <option value="all">All Status</option>
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </select>

            <button
              type="button"
              onClick={() => setShowHidden((prev) => !prev)}
              style={{
                height: "38px",
                padding: "0 12px",
                borderRadius: "6px",
                border: "1px solid",
                borderColor: showHidden ? "#4f46e5" : "#cbd5e1",
                background: showHidden ? "#eef2ff" : "#ffffff",
                color: showHidden ? "#4338ca" : "#475569",
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              {showHidden ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>{showHidden ? "Showing Hidden" : "Show Hidden"}</span>
            </button>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => fetchPastPapers(true)}
              style={{
                height: "38px",
                padding: "0 12px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#334155",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              <RefreshCw size={14} className={refreshing ? "spin" : ""} /> Refresh
            </button>
            <button
              type="button"
              onClick={openAddModal}
              style={{
                height: "38px",
                padding: "0 14px",
                borderRadius: "6px",
                border: "none",
                background: "#2563eb",
                color: "#ffffff",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "13px",
                fontWeight: 700,
              }}
            >
              <Plus size={15} /> Add Past Paper
            </button>
          </div>
        </div>

        {/* Table */}
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            overflowX: "auto",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left", color: "#475569" }}>
                <th style={{ padding: "11px 14px" }}>ID</th>
                <th style={{ padding: "11px 14px" }}>Title</th>
                <th style={{ padding: "11px 14px" }}>Course</th>
                <th style={{ padding: "11px 14px" }}>Year</th>
                <th style={{ padding: "11px 14px" }}>PDF</th>
                <th style={{ padding: "11px 14px" }}>Status</th>
                <th style={{ padding: "11px 14px" }}>Hide</th>
                <th style={{ padding: "11px 14px" }}>Created At</th>
                <th style={{ padding: "11px 14px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} style={{ padding: "32px", textAlign: "center", color: "#64748b" }}>
                    Loading past papers...
                  </td>
                </tr>
              ) : papers.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ padding: "36px", textAlign: "center", color: "#64748b" }}>
                    No past papers found. Click <strong>Add Past Paper</strong> to upload one.
                  </td>
                </tr>
              ) : (
                papers.map((p) => {
                  const isActive = Number(p.status) === 1;
                  const isHidden = Number(p.hide) === 1;
                  const pdfHref = p.pdf ? resolveUploadUrl(p.pdf) : "";
                  return (
                    <tr key={p.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "11px 14px", color: "#64748b", fontWeight: 600 }}>#{p.id}</td>
                      <td style={{ padding: "11px 14px", fontWeight: 700, color: "#0f172a" }}>{p.title}</td>
                      <td style={{ padding: "11px 14px" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            padding: "3px 9px",
                            borderRadius: "12px",
                            fontSize: "12px",
                            fontWeight: 700,
                          }}
                        >
                          <BookOpen size={12} /> {p.course}
                        </span>
                      </td>
                      <td style={{ padding: "11px 14px", fontWeight: 700, color: "#334155" }}>
                        {p.year ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <Calendar size={13} color="#64748b" /> {p.year}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td style={{ padding: "11px 14px" }}>
                        {pdfHref ? (
                          <a
                            href={pdfHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              background: "#fef2f2",
                              color: "#dc2626",
                              border: "1px solid #fecaca",
                              padding: "4px 10px",
                              borderRadius: "6px",
                              fontSize: "12px",
                              fontWeight: 700,
                              textDecoration: "none",
                            }}
                          >
                            <ExternalLink size={12} /> View PDF
                          </a>
                        ) : (
                          <span style={{ color: "#94a3b8", fontSize: "12px" }}>No PDF</span>
                        )}
                      </td>
                      <td style={{ padding: "11px 14px" }}>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(p)}
                          style={{
                            border: "none",
                            borderRadius: "12px",
                            padding: "3px 10px",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            cursor: "pointer",
                            background: isActive ? "#dcfce7" : "#fee2e2",
                            color: isActive ? "#15803d" : "#b91c1c",
                          }}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td style={{ padding: "11px 14px" }}>
                        <span
                          style={{
                            borderRadius: "12px",
                            padding: "3px 9px",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            background: isHidden ? "#f1f5f9" : "#f0fdf4",
                            color: isHidden ? "#475569" : "#166534",
                          }}
                        >
                          {isHidden ? "Hidden (1)" : "Visible (0)"}
                        </span>
                      </td>
                      <td style={{ padding: "11px 14px", color: "#64748b", fontSize: "12px" }}>
                        {p.created_at ? new Date(p.created_at).toLocaleString("en-IN") : "-"}
                      </td>
                      <td style={{ padding: "11px 14px", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "6px" }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            title="Edit"
                            style={{
                              background: "#eff6ff",
                              border: "1px solid #bfdbfe",
                              color: "#1d4ed8",
                              borderRadius: "6px",
                              padding: "5px 8px",
                              cursor: "pointer",
                            }}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleHide(p)}
                            title={isHidden ? "Unhide" : "Hide"}
                            style={{
                              background: "#f8fafc",
                              border: "1px solid #cbd5e1",
                              color: "#475569",
                              borderRadius: "6px",
                              padding: "5px 8px",
                              cursor: "pointer",
                            }}
                          >
                            {isHidden ? <Eye size={14} /> : <EyeOff size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePaper(p)}
                            title="Delete"
                            style={{
                              background: "#fef2f2",
                              border: "1px solid #fecaca",
                              color: "#dc2626",
                              borderRadius: "6px",
                              padding: "5px 8px",
                              cursor: "pointer",
                            }}
                          >
                            <Trash2 size={14} />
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
