import React, { useState, useEffect, useCallback, useMemo } from "react";
import "./CoursesView.css";
import AdminLayout from "../components/layout/AdminLayout";
import Select from "react-select";
import {
  standard38SelectStyles,
  toolbarFilterSelectStyles,
} from "../components/common/ReactSelectStyles";
import { lmsAPI, resolveUploadUrl } from "../services/api";
import { showSuccess, showError, showConfirm } from "../utils/sweetalert";
import {
  Tag,
  Plus,
  Search,
  RotateCw,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  UploadCloud,
  CheckCircle2,
  XCircle,
  Filter,
  Clock,
  X,
} from "lucide-react";

const CourseCategoryPage = () => {
  const [categories, setCategories] = useState([]);
  const [courses, setCourses] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0, hidden: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showHidden, setShowHidden] = useState(false);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formName, setFormName] = useState("");
  const [formIcon, setFormIcon] = useState("");
  const [formSortOrder, setFormSortOrder] = useState("50");
  const [formCourseIds, setFormCourseIds] = useState([]);
  const [formStatus, setFormStatus] = useState(1);
  const [formHide, setFormHide] = useState(0);
  const [uploadingIcon, setUploadingIcon] = useState(false);

  const fetchCategories = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await lmsAPI.getCourseCategories({
          status: statusFilter,
          hide: showHidden ? "1" : "0",
          search: search.trim() || undefined,
        });
        if (res.data?.success) {
          setCategories(res.data.categories || []);
          setCourses(res.data.courses || []);
          if (res.data.stats) setStats(res.data.stats);
        }
      } catch (err) {
        console.error("Failed to load course categories:", err);
        showError("Failed to load course categories");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, showHidden, search]
  );

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const courseOptions = useMemo(
    () => (courses || []).map((c) => ({ value: String(c.ID), label: c.coursename })),
    [courses]
  );

  const handleCardFilterClick = (mode) => {
    if (mode === "all") {
      setShowHidden(false);
      setStatusFilter("all");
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
    setStatusFilter("all");
    setShowHidden(false);
    await fetchCategories(true);
  };

  const openAddModal = () => {
    setEditingCat(null);
    setFormName("");
    setFormIcon("");
    setFormSortOrder("50");
    setFormCourseIds([]);
    setFormStatus(1);
    setFormHide(0);
    setShowModal(true);
  };

  const openEditModal = (cat) => {
    setEditingCat(cat);
    setFormName(cat.category_name || "");
    setFormIcon(cat.icon || "");
    setFormSortOrder(String(cat.sortorder ?? 50));
    setFormCourseIds(
      Array.isArray(cat.course_ids)
        ? cat.course_ids.map(String)
        : String(cat.course_id || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
    );
    setFormStatus(Number(cat.status) === 0 ? 0 : 1);
    setFormHide(Number(cat.hide) === 1 ? 1 : 0);
    setShowModal(true);
  };

  const handleIconUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIcon(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await lmsAPI.uploadDocument(fd);
      if (res.data?.success) {
        setFormIcon(res.data.url || res.data.fileUrl || "");
        showSuccess("Icon uploaded!");
      } else {
        showError(res.data?.message || "Failed to upload icon");
      }
    } catch {
      showError("Icon upload failed");
    } finally {
      setUploadingIcon(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showError("Category name is required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        category_name: formName.trim(),
        icon: formIcon.trim() || null,
        course_id: formCourseIds.join(","),
        sortorder: Number(formSortOrder) || 50,
        status: formStatus,
        hide: formHide,
      };
      if (editingCat) {
        await lmsAPI.updateCourseCategory(editingCat.id, payload);
        showSuccess("Course category updated successfully");
      } else {
        await lmsAPI.createCourseCategory(payload);
        showSuccess("Course category added successfully");
      }
      setShowModal(false);
      fetchCategories();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to save category");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (cat) => {
    try {
      await lmsAPI.toggleCourseCategoryStatus(cat.id, Number(cat.status) === 1 ? 0 : 1);
      fetchCategories();
    } catch {
      showError("Failed to update status");
    }
  };

  const handleToggleHide = async (cat) => {
    const nextHide = Number(cat.hide) === 1 ? 0 : 1;
    try {
      await lmsAPI.toggleCourseCategoryHide(cat.id, nextHide);
      showSuccess(nextHide === 1 ? "Category hidden" : "Category restored");
      fetchCategories();
    } catch {
      showError("Failed to update visibility");
    }
  };

  const handleDelete = async (cat) => {
    const ok = await showConfirm({
      title: "Delete Category?",
      text: `Permanently delete "${cat.category_name}"?`,
      confirmButtonText: "Delete",
    });
    if (!ok) return;
    try {
      await lmsAPI.deleteCourseCategory(cat.id);
      showSuccess("Course category deleted");
      fetchCategories();
    } catch {
      showError("Failed to delete category");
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
      title="Course Categories"
      pageName="Course Categories"
      icon={<Tag size={24} className="lead-page-title-icon" />}
      subtitle="Group courses under clean exam categories (e.g. NID, NIFT, UCEED) with icons & sort order."
      actions={
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className="btn-dash-create"
            onClick={openAddModal}
            title="Add a new course category"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Add Category</span>
          </button>
        </div>
      }
    >
      <div className="cv-modern-container">
        {/* 4 KPI Summary Cards */}
        <div className="cv-kpi-grid">
          <div
            className={`cv-kpi-card cv-card-blue ${!showHidden && statusFilter === "all" ? "cv-card-selected" : ""}`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(239, 246, 255, 0.7) 50%, rgba(224, 231, 255, 0.65) 100%)",
            }}
            onClick={() => handleCardFilterClick("all")}
            role="button"
            tabIndex={0}
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL CATEGORIES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{visibleCount}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <Tag size={20} />
              </div>
            </div>
          </div>

          <div
            className={`cv-kpi-card cv-card-green ${!showHidden && statusFilter === "1" ? "cv-card-selected-green" : ""}`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(236, 253, 245, 0.7) 50%, rgba(204, 251, 241, 0.65) 100%)",
            }}
            onClick={() => handleCardFilterClick("active")}
            role="button"
            tabIndex={0}
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE CATEGORIES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">{stats.active}</div>
              <div className="cv-kpi-icon-box cv-box-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          <div
            className={`cv-kpi-card cv-card-inactive cv-card-purple ${!showHidden && statusFilter === "0" ? "cv-card-selected-red" : ""}`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(255, 241, 242, 0.7) 50%, rgba(252, 231, 243, 0.65) 100%)",
            }}
            onClick={() => handleCardFilterClick("inactive")}
            role="button"
            tabIndex={0}
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE CATEGORIES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-red">{stats.inactive}</div>
              <div className="cv-kpi-icon-box cv-box-red">
                <XCircle size={20} />
              </div>
            </div>
          </div>

          <div
            className={`cv-kpi-card cv-card-deleted cv-card-red ${showHidden ? "cv-card-selected-red" : ""}`}
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(255, 241, 242, 0.75) 50%, rgba(254, 226, 226, 0.7) 100%)",
            }}
            onClick={() => handleCardFilterClick("hidden")}
            role="button"
            tabIndex={0}
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">HIDDEN CATEGORIES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-deleted">{stats.hidden}</div>
              <div className="cv-kpi-icon-box cv-box-deleted">
                <Trash2 size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="cv-toolbar-card">
          <div className="cv-controls-group">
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
                  label: statusFilter === "1" ? "Active Only" : statusFilter === "0" ? "Inactive Only" : "All Status",
                }}
                onChange={(opt) => {
                  setShowHidden(false);
                  setStatusFilter(opt ? opt.value : "all");
                }}
              />
            </div>

            <button
              type="button"
              className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
              onClick={handleRefreshAll}
              title="Refresh & clear filters"
            >
              <RotateCw size={16} />
            </button>
          </div>

          <div className="cv-search-container">
            <Search size={16} className="cv-search-magnifier" />
            <input
              type="text"
              className="cv-search-control"
              placeholder="Search category name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search ? (
              <button type="button" className="cv-search-clear" onClick={() => setSearch("")} title="Clear search">
                <X size={14} />
              </button>
            ) : (
              <span className="cv-search-badge">Search</span>
            )}
          </div>
        </div>

        {/* Table Card */}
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
              Record = {categories.length}
              {showHidden ? " (Hidden)" : ""}
            </span>
          </div>

          <div className="cv-table-responsive">
            <table className="cv-modern-table cv-courses-table">
              <thead>
                <tr>
                  <th className="cv-th-sn">
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>SN</span>
                  </th>
                  <th className="cv-th-status">
                    <span className="cv-th-content">Status</span>
                  </th>
                  <th>
                    <span className="cv-th-content">ICON</span>
                  </th>
                  <th className="cv-th-course-info">
                    <span className="cv-th-content">CATEGORY NAME</span>
                  </th>
                  <th>
                    <span className="cv-th-content">COURSES</span>
                  </th>
                  <th style={{ width: "90px" }}>
                    <span className="cv-th-content">SORT</span>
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
                    <td colSpan={8} className="cv-empty-cell" style={{ padding: "40px" }}>
                      Loading course categories...
                    </td>
                  </tr>
                ) : categories.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <Tag size={36} className="cv-empty-icon" />
                        </div>
                        <h4>No Course Categories Found</h4>
                        <p>Click &ldquo;Add Category&rdquo; to create your first course category.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  categories.map((cat, idx) => {
                    const isActive = Number(cat.status) === 1;
                    const isHidden = Number(cat.hide) === 1;
                    const iconHref =
                      cat.icon && /^(https?:\/\/|\/uploads\/)/i.test(cat.icon)
                        ? resolveUploadUrl(cat.icon)
                        : "";
                    const snNumber = categories.length - idx;
                    return (
                      <tr key={cat.id} className="cv-table-row">
                        <td className="cv-td-sn" style={{ position: "relative" }}>
                          <span
                            className="cv-row-status-strip"
                            style={{ backgroundColor: isActive ? "#10b981" : "#ef4444" }}
                          />
                          <span className="cv-serial-no">{snNumber}</span>
                        </td>

                        <td className="cv-td-status" style={{ textAlign: "justify" }}>
                          <span
                            onClick={() => handleToggleStatus(cat)}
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

                        <td>
                          {iconHref ? (
                            <img
                              src={iconHref}
                              alt={cat.category_name}
                              style={{ width: "32px", height: "32px", objectFit: "contain", borderRadius: "6px" }}
                            />
                          ) : (
                            <span style={{ color: "#64748b", fontSize: "12px" }}>{cat.icon || "—"}</span>
                          )}
                        </td>

                        <td className="cv-td-course-info">
                          <span className="cv-course-name">
                            {cat.category_name}
                            <sup
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditModal(cat);
                              }}
                              title="Edit category"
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
                        </td>

                        <td>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                            {(cat.linked_courses || []).length > 0 ? (
                              cat.linked_courses.map((lc) => (
                                <span
                                  key={lc.ID}
                                  style={{
                                    background: "#eff6ff",
                                    color: "#1d4ed8",
                                    border: "1px solid #bfdbfe",
                                    borderRadius: "10px",
                                    padding: "2px 8px",
                                    fontSize: "11.5px",
                                    fontWeight: 700,
                                  }}
                                >
                                  {lc.coursename}
                                </span>
                              ))
                            ) : (
                              <span style={{ color: "#94a3b8", fontSize: "12px" }}>—</span>
                            )}
                          </div>
                        </td>

                        <td style={{ fontWeight: 700, color: "#334155" }}>{cat.sortorder ?? 50}</td>

                        <td className="cv-td-actions">
                          <div className="cv-actions-row">
                            <button
                              type="button"
                              className="cv-action-btn cv-action-copy"
                              onClick={() => openEditModal(cat)}
                              title="Edit category"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-hide"
                              onClick={() => handleToggleHide(cat)}
                              title={isHidden ? "Restore category" : "Hide category"}
                            >
                              {isHidden ? <Eye size={14} /> : <EyeOff size={14} />}
                            </button>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-delete"
                              onClick={() => handleDelete(cat)}
                              title="Delete category"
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
                            {formatCreatedAt(cat.created_at)}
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
                {editingCat ? "Edit Course Category" : "Add Course Category"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{ background: "none", border: "none", color: "#cbd5e1", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Course Category Name *
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., NID, NIFT, UCEED"
                    required
                    style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(e.target.value)}
                    style={{ width: "100%", height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                  Courses (optional)
                </label>
                <Select
                  isMulti
                  options={courseOptions}
                  value={courseOptions.filter((o) => formCourseIds.includes(o.value))}
                  onChange={(opts) => setFormCourseIds((opts || []).map((o) => o.value))}
                  styles={standard38SelectStyles}
                  placeholder="Select courses..."
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "5px", color: "#334155" }}>
                  Icon (Upload Image or Paste URL)
                </label>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <input
                    type="text"
                    value={formIcon}
                    onChange={(e) => setFormIcon(e.target.value)}
                    placeholder="/uploads/... or https://..."
                    style={{ flex: 1, height: "38px", padding: "0 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                  />
                  <label
                    style={{
                      height: "38px",
                      padding: "0 12px",
                      borderRadius: "6px",
                      background: "#eff6ff",
                      border: "1px dashed #93c5fd",
                      color: "#1d4ed8",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <UploadCloud size={15} />
                    <span>{uploadingIcon ? "..." : "Upload"}</span>
                    <input type="file" accept="image/*" onChange={handleIconUpload} style={{ display: "none" }} />
                  </label>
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
                  disabled={saving || uploadingIcon}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "6px",
                    border: "none",
                    background: "#2563eb",
                    color: "#fff",
                    cursor: saving || uploadingIcon ? "not-allowed" : "pointer",
                    fontWeight: 700,
                  }}
                >
                  {saving ? "Saving..." : editingCat ? "Update Category" : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default CourseCategoryPage;
