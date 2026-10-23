import React, { useState, useEffect, useMemo } from "react";
import {
  Layers,
  Search,
  Plus,
  Pencil,
  Clock,
  X,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  XCircle,
  Calendar,
  User,
  Building,
  RotateCw,
  Trash2,
  Check,
} from "lucide-react";
import { crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import "./CoursesView.css";

const BATCH_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" },
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" },
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" },
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" },
  { bg: "#fefce8", color: "#a16207", border: "#fef08a" },
  { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" },
];

const getBatchAvatarStyle = (name, id) => {
  let hash = Number(id) || 0;
  if (!hash && name) {
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
  }
  const index = Math.abs(hash) % BATCH_PALETTES.length;
  return BATCH_PALETTES[index];
};

export const BatchDetailsView = ({ onRefresh, embedded = false }) => {
  const [batches, setBatches] = useState([]);
  const [courseOptions, setCourseOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formName, setFormName] = useState("");
  const [formPackage, setFormPackage] = useState("");
  const [formFees, setFormFees] = useState("");
  const [formFaculty, setFormFaculty] = useState("");
  const [formCenter, setFormCenter] = useState("");
  const [formYear, setFormYear] = useState("2026-27");
  const [formBatchType, setFormBatchType] = useState("Online Batch");
  const [formSortOrder, setFormSortOrder] = useState(1);
  const [formStatus, setFormStatus] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3200);
  };

  const fetchBatches = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await crmAPI.getOperationalSettings();
      if (res.data?.success) {
        if (res.data.courses) {
          const cNames = res.data.courses.map((c) => c.coursename).filter(Boolean);
          setCourseOptions(Array.from(new Set(cNames)));
        }
        if (res.data.batches) {
          const list = [...res.data.batches];
          list.sort((a, b) => b.ID - a.ID);
          setBatches(list);
          if (isManual) showToast("success", "Batches refreshed successfully");
        }
      }
    } catch (err) {
      console.error("Failed to load batches:", err);
      showToast("error", "Failed to load batches from database");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  // KPI Counts
  const totalCount = batches.length;
  const activeCount = useMemo(
    () => batches.filter((s) => Number(s.status) === 1).length,
    [batches]
  );
  const inactiveCount = useMemo(
    () => batches.filter((s) => Number(s.status) === 0).length,
    [batches]
  );
  const onlineCount = useMemo(
    () =>
      batches.filter((s) =>
        (s.batch_type || "").toLowerCase().includes("online")
      ).length,
    [batches]
  );

  // Filtered
  const filteredBatches = useMemo(() => {
    return batches.filter((item) => {
      if (statusFilter === "active" && Number(item.status) !== 1) return false;
      if (statusFilter === "inactive" && Number(item.status) !== 0) return false;

      if (typeFilter === "online" && !(item.batch_type || "").toLowerCase().includes("online"))
        return false;
      if (typeFilter === "offline" && (item.batch_type || "").toLowerCase().includes("online"))
        return false;

      if (debouncedSearch.trim() !== "") {
        const q = debouncedSearch.toLowerCase().trim();
        const matchesName = (item.batchname || "").toLowerCase().includes(q);
        const matchesPackage = (item.package || "").toLowerCase().includes(q);
        const matchesCenter = (item.center_name || "").toLowerCase().includes(q);
        const matchesFaculty = (item.faculty || "").toLowerCase().includes(q);
        const matchesId = String(item.ID).includes(q);
        return matchesName || matchesPackage || matchesCenter || matchesFaculty || matchesId;
      }
      return true;
    });
  }, [batches, statusFilter, typeFilter, debouncedSearch]);

  const totalPages = Math.ceil(filteredBatches.length / pageSize) || 1;
  const paginatedBatches = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBatches.slice(start, start + pageSize);
  }, [filteredBatches, currentPage, pageSize]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormPackage(courseOptions[0] || "");
    setFormFees("");
    setFormFaculty("");
    setFormCenter("South Delhi (Hauz Khas)");
    setFormYear("2026-27");
    setFormBatchType("Online Batch");
    setFormSortOrder(1);
    setFormStatus(1);
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormName(item.batchname || "");
    setFormPackage(item.package || "");
    setFormFees(item.fees || "");
    setFormFaculty(item.faculty || "");
    setFormCenter(item.center_name || "");
    setFormYear(item.year || "2026-27");
    setFormBatchType(item.batch_type || "Online Batch");
    setFormSortOrder(item.sortorder ?? 1);
    setFormStatus(Number(item.status));
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast("error", "Batch name is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        batchname: formName.trim(),
        package: formPackage.trim(),
        fees: formFees.trim(),
        faculty: formFaculty.trim(),
        center_name: formCenter.trim(),
        year: formYear.trim(),
        batch_type: formBatchType.trim(),
        sortorder: Number(formSortOrder) || 1,
        status: Number(formStatus),
      };

      if (editingItem) {
        const res = await crmAPI.updateBatch(editingItem.ID, payload);
        if (res.data?.success) {
          showToast("success", "Batch updated successfully");
          setShowModal(false);
          await fetchBatches();
          if (onRefresh) onRefresh();
        } else {
          showToast("error", res.data?.message || "Failed to update batch");
        }
      } else {
        const res = await crmAPI.createBatch(payload);
        if (res.data?.success) {
          showToast("success", "Batch created successfully");
          setShowModal(false);
          await fetchBatches();
          if (onRefresh) onRefresh();
        } else {
          showToast("error", res.data?.message || "Failed to create batch");
        }
      }
    } catch (err) {
      console.error("Save batch error:", err);
      showToast("error", "Error saving batch to database");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete batch "${item.batchname}"?`,
      {
        title: "Delete Batch",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      const res = await crmAPI.deleteBatch(item.ID);
      if (res.data?.success) {
        showSuccess("Batch deleted successfully");
        await fetchBatches();
        if (onRefresh) onRefresh();
      }
    } catch (err) {
      showError("Failed to delete batch");
    }
  };

  const getInitials = (name) => {
    if (!name) return "BT";
    const clean = name.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const batchActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => fetchBatches(true)}
        disabled={refreshing}
      >
        <RotateCw size={14} className={refreshing ? "fa-spin" : ""} />
        <span>Refresh</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={openCreateModal}
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Batch</span>
      </button>
    </div>
  );

  const content = (
    <div className="cv-modern-container">
      {/* Toast Notification */}
      {toast && (
        <div className={`cv-toast cv-toast-${toast.type}`}>
          {toast.type === "success" ? (
            <CheckCircle2 size={18} className="cv-toast-icon" />
          ) : (
            <AlertCircle size={18} className="cv-toast-icon" />
          )}
          <span className="cv-toast-msg">{toast.message}</span>
          <button
            type="button"
            className="cv-toast-close"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Embedded inline action bar when inside settings tab */}
      {embedded && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
          {batchActions}
        </div>
      )}

      {/* 4 KPI Grid matching CoursesView */}
      <div className="cv-kpi-grid">
        <div
          className={`cv-kpi-card cv-card-blue ${statusFilter === "all" ? "cv-card-selected" : ""}`}
          onClick={() => {
            setStatusFilter("all");
            setTypeFilter("all");
          }}
          role="button"
          tabIndex={0}
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL BATCHES</span>
            <span className="cv-kpi-chip cv-chip-blue">
              <Layers size={11} /> All Records
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value">{totalCount}</div>
            <div className="cv-kpi-icon-box cv-box-blue">
              <Layers size={20} />
            </div>
          </div>
        </div>

        <div
          className={`cv-kpi-card cv-card-green ${statusFilter === "active" ? "cv-card-selected-green" : ""}`}
          onClick={() => setStatusFilter(statusFilter === "active" ? "all" : "active")}
          role="button"
          tabIndex={0}
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ACTIVE BATCHES</span>
            <span className="cv-kpi-chip cv-chip-green">
              <TrendingUp size={11} />{" "}
              {totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 100}% Active
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-green">{activeCount}</div>
            <div className="cv-kpi-icon-box cv-box-green">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

        <div
          className={`cv-kpi-card cv-card-red ${statusFilter === "inactive" ? "cv-card-selected-red" : ""}`}
          onClick={() => setStatusFilter(statusFilter === "inactive" ? "all" : "inactive")}
          role="button"
          tabIndex={0}
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">INACTIVE BATCHES</span>
            <span className="cv-kpi-chip cv-chip-red">
              <AlertCircle size={11} /> {inactiveCount} Inactive
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-red">{inactiveCount}</div>
            <div className="cv-kpi-icon-box cv-box-red">
              <XCircle size={20} />
            </div>
          </div>
        </div>

        <div
          className={`cv-kpi-card cv-card-purple ${typeFilter === "online" ? "cv-card-selected-purple" : ""}`}
          onClick={() => setTypeFilter(typeFilter === "online" ? "all" : "online")}
          role="button"
          tabIndex={0}
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ONLINE COHORTS</span>
            <span className="cv-kpi-chip cv-chip-purple">
              <Calendar size={11} /> {onlineCount} Live
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-purple">{onlineCount}</div>
            <div className="cv-kpi-icon-box cv-box-purple">
              <Calendar size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="cv-filter-bar">
        <div className="cv-search-box">
          <Search size={16} className="cv-search-icon" />
          <input
            type="text"
            placeholder="Search by batch name, course, faculty, or centre..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="cv-clear-btn"
              onClick={() => setSearch("")}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="cv-filter-actions">
          <select
            className="cv-select-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <select
            className="cv-select-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Batch Types</option>
            <option value="online">Online Batches</option>
            <option value="offline">Classroom Batches</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="cv-table-container">
        <table className="cv-table">
          <thead>
            <tr>
              <th style={{ width: "45px", textAlign: "center" }}>#</th>
              <th>Batch Name &amp; Cohort</th>
              <th>Course / Package</th>
              <th>Faculty Mentor</th>
              <th>Centre Campus</th>
              <th>Academic Year</th>
              <th>Batch Fee</th>
              <th style={{ width: "110px", textAlign: "center" }}>Status</th>
              <th style={{ width: "110px", textAlign: "center" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} style={{ textAlign: "center", padding: "40px" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", color: "#64748b" }}>
                    <RotateCw size={18} className="cv-spin" />
                    <span>Loading batches from database...</span>
                  </div>
                </td>
              </tr>
            ) : paginatedBatches.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "#94a3b8" }}>
                  No batches found matching the selected filters.
                </td>
              </tr>
            ) : (
              paginatedBatches.map((item, idx) => {
                const avatarStyle = getBatchAvatarStyle(item.batchname, item.ID);
                const isActive = Number(item.status) === 1;
                return (
                  <tr key={item.ID}>
                    <td style={{ textAlign: "center", color: "#94a3b8", fontWeight: 600 }}>
                      {(currentPage - 1) * pageSize + idx + 1}
                    </td>
                    <td>
                      <div className="cv-item-cell">
                        <div
                          className="cv-avatar-badge"
                          style={{
                            backgroundColor: avatarStyle.bg,
                            color: avatarStyle.color,
                            border: `1px solid ${avatarStyle.border}`,
                          }}
                        >
                          {getInitials(item.batchname)}
                        </div>
                        <div>
                          <div className="cv-item-name">{item.batchname}</div>
                          <div className="cv-item-sub">
                            <span
                              style={{
                                display: "inline-block",
                                padding: "1px 6px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: 600,
                                background: item.batch_type?.toLowerCase().includes("online")
                                  ? "#e0e7ff"
                                  : "#fef3c7",
                                color: item.batch_type?.toLowerCase().includes("online")
                                  ? "#4338ca"
                                  : "#92400e",
                              }}
                            >
                              {item.batch_type || "Classroom"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, color: "#1e293b" }}>
                        {item.package || "General Design"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#475569" }}>
                        <User size={13} style={{ color: "#94a3b8" }} />
                        <span>{item.faculty || "Faculty Assigned"}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#475569" }}>
                        <Building size={13} style={{ color: "#94a3b8" }} />
                        <span>{item.center_name || "Head Office"}</span>
                      </div>
                    </td>
                    <td>
                      <span style={{ color: "#64748b", fontSize: "13px" }}>
                        {item.year || "2026-27"}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, color: "#047857" }}>
                        {item.fees ? `₹${item.fees}` : "Included"}
                      </span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span
                        className={`cv-status-badge ${
                          isActive ? "cv-status-active" : "cv-status-inactive"
                        }`}
                      >
                        {isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div className="cv-actions-row">
                        <button
                          type="button"
                          className="cv-action-btn cv-btn-edit"
                          onClick={() => openEditModal(item)}
                          title="Edit Batch"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="cv-action-btn cv-btn-delete"
                          onClick={() => handleDelete(item)}
                          title="Delete Batch"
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="cv-pagination-bar">
          <div className="cv-pagination-info">
            Showing {(currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, filteredBatches.length)} of{" "}
            {filteredBatches.length} batches
          </div>
          <div className="cv-pagination-buttons">
            <button
              type="button"
              className="cv-pg-btn"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => p - 1)}
            >
              Previous
            </button>
            <span className="cv-pg-current">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              className="cv-pg-btn"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Batch */}
      {showModal && (
        <div className="cv-modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="cv-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="cv-modal-header">
              <div className="cv-modal-title">
                {editingItem ? "Edit Academic Batch" : "Create New Academic Batch"}
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setShowModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="cv-modal-form">
              <div className="cv-form-group">
                <label className="cv-form-label">
                  Batch Name <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="text"
                  className="cv-form-input"
                  placeholder="e.g. NID DAT Weekend Masterclass 2026"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className="cv-form-row">
                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Associated Course / Package</label>
                  <select
                    className="cv-form-select"
                    value={formPackage}
                    onChange={(e) => setFormPackage(e.target.value)}
                  >
                    <option value="">Select Course</option>
                    {courseOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Batch Fee (₹)</label>
                  <input
                    type="text"
                    className="cv-form-input"
                    placeholder="e.g. 45000"
                    value={formFees}
                    onChange={(e) => setFormFees(e.target.value)}
                  />
                </div>
              </div>

              <div className="cv-form-row">
                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Faculty Mentor</label>
                  <input
                    type="text"
                    className="cv-form-input"
                    placeholder="e.g. Prof. Arvind Verma"
                    value={formFaculty}
                    onChange={(e) => setFormFaculty(e.target.value)}
                  />
                </div>

                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Centre Campus</label>
                  <input
                    type="text"
                    className="cv-form-input"
                    placeholder="e.g. South Delhi / Online"
                    value={formCenter}
                    onChange={(e) => setFormCenter(e.target.value)}
                  />
                </div>
              </div>

              <div className="cv-form-row">
                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Academic Year</label>
                  <input
                    type="text"
                    className="cv-form-input"
                    placeholder="2026-27"
                    value={formYear}
                    onChange={(e) => setFormYear(e.target.value)}
                  />
                </div>

                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Batch Delivery Mode</label>
                  <select
                    className="cv-form-select"
                    value={formBatchType}
                    onChange={(e) => setFormBatchType(e.target.value)}
                  >
                    <option value="Online Batch">Online Batch (Live Video)</option>
                    <option value="Classroom Regular">Classroom Regular (Offline)</option>
                    <option value="Weekend Masterclass">Weekend Masterclass</option>
                    <option value="Hybrid (Online + Studio)">Hybrid (Online + Studio)</option>
                  </select>
                </div>
              </div>

              <div className="cv-form-row">
                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Sort Order</label>
                  <input
                    type="number"
                    className="cv-form-input"
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(e.target.value)}
                  />
                </div>

                <div className="cv-form-group" style={{ flex: 1 }}>
                  <label className="cv-form-label">Publish Status</label>
                  <select
                    className="cv-form-select"
                    value={formStatus}
                    onChange={(e) => setFormStatus(Number(e.target.value))}
                  >
                    <option value={1}>Active &amp; Open for Enrolment</option>
                    <option value={0}>Disabled / Archived</option>
                  </select>
                </div>
              </div>

              <div className="cv-modal-footer">
                <button
                  type="button"
                  className="cv-btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cv-btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Saving..." : editingItem ? "Update Batch" : "Create Batch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <AdminLayout
      title="Batches & Cohorts"
      pageName="Batches & Cohorts"
      icon={<Layers size={24} className="lead-page-title-icon" />}
      subtitle="Organize academic batches, assign faculty mentors, and configure classroom schedules."
      actions={batchActions}
    >
      {content}
    </AdminLayout>
  );
};

export default BatchDetailsView;
