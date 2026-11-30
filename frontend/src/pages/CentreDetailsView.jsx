import React, { useState, useEffect, useMemo } from "react";
import {
  Building,
  MapPin,
  Search,
  Plus,
  Pencil,
  Trash2,
  Eye,
  RotateCcw,
  Clock,
  CheckCircle2,
  XCircle,
  Users,
  GraduationCap,
  X,
  UserCheck,
  Save,
  Layers,
  TrendingUp,
  AlertCircle,
  Filter,
  ArrowUpDown,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  User,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";
import "./CentreDetailsView.css";

// Diverse, harmonious color palettes for avatar badges (matching CoursesView & BatchesPage)
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" },
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" },
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" },
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" },
  { bg: "#fefce8", color: "#a16207", border: "#fef08a" },
  { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" },
];

const getAvatarStyle = (name, id) => {
  let hash = Number(id) || 0;
  if (!hash && name) {
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
};

export const CentreDetailsView = ({ onRefresh, embedded = false }) => {
  // ---------------------------------------------------------------------------
  // STATE MANAGEMENT
  // ---------------------------------------------------------------------------
  const [branches, setBranches] = useState([]);
  const [counselors, setCounselors] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'active' | 'inactive'
  const [counselorFilter, setCounselorFilter] = useState("all");
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'name-asc' | 'batches-desc'
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modals
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formName, setFormName] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formAssignId, setFormAssignId] = useState(0);
  const [formStatus, setFormStatus] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // View Details Modal
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  // ---------------------------------------------------------------------------
  // DATA FETCHING
  // ---------------------------------------------------------------------------
  const fetchData = async () => {
    setLoading(true);
    try {
      const [settingsRes, usersRes] = await Promise.all([
        crmAPI.getOperationalSettings(),
        crmAPI.getUserAccess().catch(() => ({ data: { success: false, users: [] } })),
      ]);

      if (usersRes.data?.success && usersRes.data?.users) {
        setCounselors(
          usersRes.data.users.map((u) => ({
            ID: u.ID,
            name: u.username || u.name || `Staff ${u.ID}`,
            email: u.email || "",
            contact: u.contact || "",
          }))
        );
      }

      if (settingsRes.data?.success) {
        const rawBranches = settingsRes.data.branches || [];
        rawBranches.sort((a, b) => b.ID - a.ID);
        setBranches(rawBranches);

        if (settingsRes.data.batches) {
          setBatches(settingsRes.data.batches);
        }
      }
    } catch (err) {
      console.error("Failed to load centre details:", err);
      showError("Failed to load centre details from database");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ---------------------------------------------------------------------------
  // FILTERING, SORTING & STATS
  // ---------------------------------------------------------------------------
  const totalCount = branches.length;
  const activeCount = useMemo(() => branches.filter((b) => Number(b.status) === 1).length, [branches]);
  const inactiveCount = totalCount - activeCount;

  const counselorMap = useMemo(() => {
    const map = new Map();
    counselors.forEach((c) => map.set(c.ID, c));
    return map;
  }, [counselors]);

  const getBranchBatches = (branchName) => {
    if (!branchName) return [];
    const bName = branchName.toLowerCase().trim();
    return batches.filter((bt) => {
      const cName = (bt.center_name || bt.centre_name || bt.branchname || "").toLowerCase().trim();
      return cName === bName || cName.includes(bName) || bName.includes(cName);
    });
  };

  const branchesWithMeta = useMemo(() => {
    return branches.map((b) => {
      const counselor = counselorMap.get(Number(b.assignid));
      const bBatches = getBranchBatches(b.branchname);
      return {
        ...b,
        counselor_name: counselor ? counselor.name : b.counselor_name || "Unassigned",
        counselor_email: counselor ? counselor.email : "",
        batches_count: bBatches.length,
      };
    });
  }, [branches, counselorMap, batches]);

  const filteredBranches = useMemo(() => {
    return branchesWithMeta
      .filter((item) => {
        if (statusFilter === "active" && Number(item.status) !== 1) return false;
        if (statusFilter === "inactive" && Number(item.status) !== 0) return false;
        if (counselorFilter !== "all" && String(item.assignid) !== String(counselorFilter)) return false;

        if (debouncedSearch.trim() !== "") {
          const q = debouncedSearch.toLowerCase().trim();
          const matchesName = (item.branchname || "").toLowerCase().includes(q);
          const matchesAddress = (item.address || "").toLowerCase().includes(q);
          const matchesCounselor = (item.counselor_name || "").toLowerCase().includes(q);
          const matchesId = String(item.ID).includes(q);
          if (!matchesName && !matchesAddress && !matchesCounselor && !matchesId) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") {
          return (a.branchname || "").localeCompare(b.branchname || "");
        }
        if (sortBy === "batches-desc") {
          return b.batches_count - a.batches_count;
        }
        return b.ID - a.ID; // default 'id-desc'
      });
  }, [branchesWithMeta, statusFilter, counselorFilter, debouncedSearch, sortBy]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, counselorFilter, debouncedSearch, sortBy]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredBranches.length / pageSize) || 1;
  const paginatedBranches = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBranches.slice(start, start + pageSize);
  }, [filteredBranches, currentPage, pageSize]);

  // ---------------------------------------------------------------------------
  // HANDLERS
  // ---------------------------------------------------------------------------
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "all" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"));
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCounselorFilter("all");
    setSortBy("id-desc");
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormAddress("");
    setFormAssignId(0);
    setFormStatus(1);
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormName(item.branchname || "");
    setFormAddress(item.address || "");
    setFormAssignId(Number(item.assignid) || 0);
    setFormStatus(Number(item.status));
    setShowModal(true);
  };

  const openViewDetail = (item) => {
    setDetailItem(item);
    setShowDetailModal(true);
  };

  const handleSaveCentre = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showError("Centre Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        branchname: formName.trim(),
        address: formAddress.trim(),
        assignid: Number(formAssignId) || 0,
        status: Number(formStatus),
      };

      if (editingItem) {
        await crmAPI.updateBranch(editingItem.ID, payload);
        showSuccess("Coaching centre updated successfully!");
      } else {
        await crmAPI.createBranch(payload);
        showSuccess("New coaching centre registered successfully!");
      }

      setShowModal(false);
      fetchData();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Failed to save centre:", err);
      showError(err.response?.data?.message || "Failed to save centre details");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCentre = async (id, name) => {
    const assignedBatches = getBranchBatches(name);
    let warning = `Are you sure you want to delete coaching centre "${name}"?`;
    if (assignedBatches.length > 0) {
      warning = `Warning: Centre "${name}" currently has ${assignedBatches.length} batch(es) assigned to it. Deleting it may impact batch allocations.`;
    }

    const confirmed = await showConfirm(warning, {
      title: "Confirm Delete",
      confirmButtonText: "Yes, Delete",
      isDanger: true,
    });

    if (!confirmed) return;

    try {
      await crmAPI.deleteBranch(id);
      showSuccess("Coaching centre deleted successfully");
      fetchData();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Failed to delete centre:", err);
      showError(err.response?.data?.message || "Failed to delete coaching centre");
    }
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredBranches.map((b) => b.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(
        selectedIds.map((id) => {
          const item = branches.find((b) => b.ID === id);
          if (!item) return Promise.resolve();
          return crmAPI.updateBranch(id, {
            branchname: item.branchname,
            address: item.address,
            assignid: item.assignid,
            status: newStatus,
          });
        })
      );
      showSuccess(`Updated ${selectedIds.length} centre(s) to ${newStatus === 1 ? "Active" : "Inactive"}`);
      setSelectedIds([]);
      fetchData();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to update selected centres");
    }
  };

  // ---------------------------------------------------------------------------
  // UNIFIED HEADER ACTION (Exactly one button in header)
  // ---------------------------------------------------------------------------
  const centreActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-create"
        onClick={openCreateModal}
        title="Add New Centre"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Centre</span>
      </button>
    </div>
  );

  // ---------------------------------------------------------------------------
  // MAIN PAGE RENDER
  // ---------------------------------------------------------------------------
  const content = (
    <div className="cv-modern-container">
      {/* Embedded Action Button (Only rendered when embedded in operational settings) */}
      {embedded && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
          {centreActions}
        </div>
      )}

      {/* 4 KPI Summary Cards Grid */}
      <div className="cv-kpi-grid">
        {/* Card 1: TOTAL CENTRES */}
        <div
          className={`cv-kpi-card cv-card-blue ${statusFilter === "all" ? "cv-card-selected" : ""}`}
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Click to view all centres"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL CENTRES</span>
            <span className="cv-kpi-chip cv-chip-blue">
              <Building size={11} /> All Campuses
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value">{totalCount}</div>
            <div className="cv-kpi-icon-box cv-box-blue">
              <Building size={20} />
            </div>
          </div>
        </div>

        {/* Card 2: ACTIVE CENTRES */}
        <div
          className={`cv-kpi-card cv-card-green ${statusFilter === "active" ? "cv-card-selected-green" : ""}`}
          onClick={() => handleCardFilterClick("active")}
          role="button"
          tabIndex={0}
          title="Click to filter active centres"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ACTIVE CENTRES</span>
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

        {/* Card 3: INACTIVE CENTRES */}
        <div
          className={`cv-kpi-card cv-card-red ${statusFilter === "inactive" ? "cv-card-selected-red" : ""}`}
          onClick={() => handleCardFilterClick("inactive")}
          role="button"
          tabIndex={0}
          title="Click to filter inactive centres"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">INACTIVE CENTRES</span>
            <span className="cv-kpi-chip cv-chip-red">
              <AlertCircle size={11} /> Archived
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-red">{inactiveCount}</div>
            <div className="cv-kpi-icon-box cv-box-red">
              <XCircle size={20} />
            </div>
          </div>
        </div>

        {/* Card 4: ACTIVE BATCHES ACROSS INDIA */}
        <div className="cv-kpi-card cv-card-purple" title="Active academic batches across all centres">
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">RUNNING BATCHES</span>
            <span className="cv-kpi-chip cv-chip-purple">
              <GraduationCap size={11} /> Across Campuses
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-purple">{batches.length}</div>
            <div className="cv-kpi-icon-box cv-box-purple">
              <Users size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar (Standardized matching CoursesView & BatchDetailsView) */}
      <div className="cv-toolbar-card">
        {/* Left: Search Input with Magnifier */}
        <div className="cv-search-container">
          <Search size={16} className="cv-search-magnifier" />
          <input
            type="text"
            className="cv-search-control"
            placeholder="Search centre, location, address, counselor..."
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

        {/* Right: Clean Standard Dropdown Controls */}
        <div className="cv-controls-group">
          {/* Status Dropdown */}
          <div className="cv-select-wrap">
            <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
            <Select
              options={[
                { value: "all", label: `All Status (${totalCount})` },
                { value: "active", label: `Active Only (${activeCount})` },
                { value: "inactive", label: `Inactive Only (${inactiveCount})` },
              ]}
              value={
                statusFilter === "active"
                  ? { value: "active", label: `Active Only (${activeCount})` }
                  : statusFilter === "inactive"
                    ? { value: "inactive", label: `Inactive Only (${inactiveCount})` }
                    : { value: "all", label: `All Status (${totalCount})` }
              }
              onChange={(opt) => setStatusFilter(opt?.value || "all")}
              isSearchable={false}
              styles={{
                ...standard38SelectStyles,
                control: (base, state) => ({
                  ...standard38SelectStyles.control(base, state),
                  minWidth: "165px",
                  paddingLeft: "22px",
                }),
              }}
            />
          </div>

          {/* Counselor Dropdown (React Select) */}
          <div style={{ minWidth: "210px" }}>
            <Select
              options={[
                { value: "all", label: `All Counselors (${counselors.length})` },
                ...counselors.map((c) => ({
                  value: String(c.ID),
                  label: c.name,
                })),
              ]}
              value={
                counselorFilter === "all"
                  ? { value: "all", label: `All Counselors (${counselors.length})` }
                  : {
                    value: String(counselorFilter),
                    label: counselors.find((c) => String(c.ID) === String(counselorFilter))?.name || "Selected",
                  }
              }
              onChange={(opt) => setCounselorFilter(opt ? opt.value : "all")}
              styles={standard38SelectStyles}
              isSearchable={true}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
            />
          </div>

          {/* Sort By Dropdown */}
          <div className="cv-select-wrap">
            <ArrowUpDown size={13} className="cv-select-lead-icon cv-lead-indigo" />
            <Select
              options={[
                { value: "id-desc", label: "Latest First (ID)" },
                { value: "name-asc", label: "Centre Name (A-Z)" },
                { value: "batches-desc", label: "Most Batches" },
              ]}
              value={
                sortBy === "name-asc"
                  ? { value: "name-asc", label: "Centre Name (A-Z)" }
                  : sortBy === "batches-desc"
                    ? { value: "batches-desc", label: "Most Batches" }
                    : { value: "id-desc", label: "Latest First (ID)" }
              }
              onChange={(opt) => setSortBy(opt?.value || "id-desc")}
              isSearchable={false}
              styles={{
                ...standard38SelectStyles,
                control: (base, state) => ({
                  ...standard38SelectStyles.control(base, state),
                  minWidth: "175px",
                  paddingLeft: "22px",
                }),
              }}
            />
          </div>

          {/* Reset Filters Button (Shown when filters differ from defaults) */}
          {(search || statusFilter !== "all" || counselorFilter !== "all" || sortBy !== "id-desc") && (
            <button
              type="button"
              className="cv-btn-secondary"
              onClick={handleResetFilters}
              title="Reset all filters"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}

          {/* Refresh Button */}
          <button
            type="button"
            className={`cv-btn-icon-refresh ${loading ? "cv-spinning" : ""}`}
            onClick={fetchData}
            title="Refresh centres"
          >
            <RotateCw size={16} />
          </button>
        </div>
      </div>

      {/* Bulk Action Banner */}
      {selectedIds.length > 0 && (
        <div className="cv-bulk-banner">
          <div className="cv-bulk-info">
            <CheckCircle2 size={16} />
            <span>{selectedIds.length} centre(s) selected</span>
          </div>
          <div className="cv-bulk-buttons">
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-active"
              onClick={() => handleBulkStatus(1)}
            >
              Mark Active
            </button>
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-inactive"
              onClick={() => handleBulkStatus(0)}
            >
              Mark Inactive
            </button>
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-clear"
              onClick={() => setSelectedIds([])}
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* Table Card matching Master Student Table Design */}
      <div className="cv-table-card">
        {/* Master Top Control Bar (Red X, Green Dot, Red Dot, Record Count, Top Pagination) */}
        <div className="student-table-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              type="button"
              onClick={() => {
                if (selectedIds.length > 0) {
                  handleBulkDelete();
                } else {
                  handleReset();
                }
              }}
              title={selectedIds.length > 0 ? `Delete ${selectedIds.length} selected centre(s)` : "Reset all filters"}
              style={{
                background: "transparent",
                border: "none",
                color: "#ef4444",
                fontSize: "17px",
                fontWeight: 900,
                cursor: "pointer",
                lineHeight: 1,
                padding: "2px",
              }}
            >
              ✕
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === "active" ? "all" : "active"))}
              title={statusFilter === "active" ? "Active filter applied (click to show all)" : "Filter Active centres"}
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "50%",
                background: "#22c55e",
                border: statusFilter === "active" ? "2px solid #15803d" : "none",
                boxShadow: statusFilter === "active" ? "0 0 0 2px rgba(34, 197, 94, 0.4)" : "none",
                cursor: "pointer",
                padding: 0,
              }}
            />

            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"))}
              title={statusFilter === "inactive" ? "Inactive filter applied (click to show all)" : "Filter Inactive centres"}
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "50%",
                background: "#ef4444",
                border: statusFilter === "inactive" ? "2px solid #b91c1c" : "none",
                boxShadow: statusFilter === "inactive" ? "0 0 0 2px rgba(239, 68, 68, 0.4)" : "none",
                cursor: "pointer",
                padding: 0,
              }}
            />

            <span style={{ fontSize: "13.5px", fontWeight: 700, color: "#1e293b", marginLeft: "4px" }}>
              Record = <b>{filteredBranches.length}</b>
            </span>
          </div>

          {totalPages > 1 && pageSize !== "all" && (
            <div className="student-top-pagination" style={{ display: "flex", alignItems: "center", gap: "3px", flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{
                  border: "1px solid #cbd5e1",
                  background: currentPage === 1 ? "#f8fafc" : "#ffffff",
                  color: currentPage === 1 ? "#94a3b8" : "#4338ca",
                  padding: "3px 8px",
                  fontSize: "12px",
                  fontWeight: 500,
                  borderRadius: "2px",
                  cursor: currentPage === 1 ? "not-allowed" : "pointer",
                }}
              >
                Previous
              </button>

              {(() => {
                const pages = [];
                if (totalPages <= 20) {
                  for (let i = 1; i <= totalPages; i++) pages.push(i);
                } else {
                  for (let i = 1; i <= 15; i++) pages.push(i);
                  pages.push("...");
                  pages.push(totalPages - 1);
                  pages.push(totalPages);
                }
                return pages.map((item, idx) =>
                  item === "..." ? (
                    <span key={`top-ell-${idx}`} style={{ padding: "0 4px", color: "#64748b", fontSize: "12px" }}>
                      ...
                    </span>
                  ) : (
                    <button
                      key={`top-page-${item}`}
                      type="button"
                      onClick={() => setCurrentPage(item)}
                      style={{
                        border: "1px solid #cbd5e1",
                        background: currentPage === item ? "#1e1b4b" : "#ffffff",
                        color: currentPage === item ? "#ffffff" : "#4338ca",
                        padding: "3px 7px",
                        fontSize: "12px",
                        fontWeight: currentPage === item ? 700 : 500,
                        borderRadius: "2px",
                        cursor: "pointer",
                        minWidth: "24px",
                        textAlign: "center",
                      }}
                    >
                      {item}
                    </button>
                  )
                );
              })()}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                style={{
                  border: "1px solid #cbd5e1",
                  background: currentPage >= totalPages ? "#f8fafc" : "#ffffff",
                  color: currentPage >= totalPages ? "#94a3b8" : "#4338ca",
                  padding: "3px 8px",
                  fontSize: "12px",
                  fontWeight: 500,
                  borderRadius: "2px",
                  cursor: currentPage >= totalPages ? "not-allowed" : "pointer",
                }}
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div className="cv-table-responsive">
          <table className="cv-modern-table">
            <thead>
              <tr>
                <th style={{ width: "42px", textAlign: "center" }}>
                  <input
                    type="checkbox"
                    checked={
                      filteredBranches.length > 0 &&
                      filteredBranches.every((b) => selectedIds.includes(b.ID))
                    }
                    onChange={handleSelectAll}
                  />
                </th>
                <th style={{ width: "65px", textAlign: "center" }}>ID</th>
                <th>CENTRE / CAMPUS</th>
                <th>ASSIGNED COUNSELOR</th>
                <th style={{ textAlign: "center", width: "140px" }}>BATCHES RUNNING</th>
                <th style={{ textAlign: "center", width: "120px" }}>STATUS</th>
                <th style={{ textAlign: "center", width: "130px" }}>CREATED DATE</th>
                <th style={{ textAlign: "center", width: "130px" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <RotateCw size={28} className="cv-spinning" />
                      </div>
                      <h4>Loading Coaching Centres...</h4>
                      <p>Connecting to database and compiling campus directory.</p>
                    </div>
                  </td>
                </tr>
              ) : filteredBranches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <Building size={28} />
                      </div>
                      <h4>No Coaching Centres Found</h4>
                      <p>Try adjusting your search query or clear your filter selections.</p>
                      {(search || statusFilter !== "all" || counselorFilter !== "all") && (
                        <button
                          type="button"
                          className="cv-btn-secondary"
                          onClick={handleResetFilters}
                        >
                          <RotateCcw size={13} />
                          <span>Reset Filters</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedBranches.map((item) => {
                  const isSelected = selectedIds.includes(item.ID);
                  const isActive = Number(item.status) === 1;
                  const avatar = getAvatarStyle(item.branchname, item.ID);
                  const initial = item.branchname ? item.branchname.charAt(0).toUpperCase() : "C";
                  const centreBatches = getBranchBatches(item.branchname);

                  return (
                    <tr key={item.ID} className={isSelected ? "cv-row-selected" : ""}>
                      <td style={{ textAlign: "center", position: "relative" }}>
                        <span
                          className="cv-row-status-strip"
                          style={{
                            backgroundColor: isActive ? "#10b981" : "#ef4444",
                          }}
                          title={isActive ? "Status: Active" : "Status: Inactive"}
                        />
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.ID)}
                        />
                      </td>

                      <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                        #{item.ID}
                      </td>

                      {/* Centre Name & Address Stack */}
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <div
                            className="cntr-avatar-badge"
                            style={{
                              background: avatar.bg,
                              color: avatar.color,
                              border: `1px solid ${avatar.border}`,
                            }}
                          >
                            {initial}
                          </div>
                          <div className="cntr-name-stack">
                            <span className="cntr-name-title">{item.branchname}</span>
                            <span className="cntr-address-sub">
                              <MapPin size={11} />
                              {item.address || "Main City Campus, Regional Zone"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Counselor Cell */}
                      <td>
                        <span
                          className={`cntr-counselor-badge ${item.assignid > 0 ? "cntr-counselor-badge-assigned" : ""
                            }`}
                        >
                          <UserCheck size={13} style={{ color: item.assignid > 0 ? "#2563eb" : "#64748b" }} />
                          <span>{item.counselor_name}</span>
                          {item.assignid > 0 && <span style={{ opacity: 0.65 }}>[#{item.assignid}]</span>}
                        </span>
                      </td>

                      {/* Batches running badge (Interactive detail opener) */}
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className={`cntr-batch-pill ${centreBatches.length > 0 ? "cntr-batch-pill-active" : "cntr-batch-pill-empty"
                            }`}
                          onClick={() => openViewDetail(item)}
                          title="Click to view assigned batches"
                        >
                          <GraduationCap size={13} />
                          <span>
                            {centreBatches.length} {centreBatches.length === 1 ? "Batch" : "Batches"}
                          </span>
                        </button>
                      </td>

                      {/* Status */}
                      <td style={{ textAlign: "center" }}>
                        <span
                          className={`cv-status-pill ${isActive ? "cv-status-pill-active" : "cv-status-pill-inactive"
                            }`}
                        >
                          <span
                            className={isActive ? "cv-status-dot-active" : "cv-status-dot-inactive"}
                          ></span>
                          <span>{isActive ? "Active" : "Inactive"}</span>
                        </span>
                      </td>

                      {/* Created Date */}
                      <td style={{ textAlign: "center", fontSize: "12.5px", color: "#64748b" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <Clock size={12} style={{ color: "#94a3b8" }} />
                          <span>{item.createdon || "18/07/2025"}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td style={{ textAlign: "right", paddingRight: "20px" }}>
                        <div className="cv-actions-row" style={{ justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-report"
                            onClick={() => openViewDetail(item)}
                            title="View Centre Details"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-edit"
                            onClick={() => openEditModal(item)}
                            title="Edit Centre"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-delete"
                            onClick={() => handleDeleteCentre(item.ID, item.branchname)}
                            title="Delete Centre"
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

        {/* Table Footer / Pagination */}
        {!loading && filteredBranches.length > 0 && (
          <div className="cv-table-footer">
            <div className="cv-footer-left">
              <span>
                Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                <b>{Math.min(currentPage * pageSize, filteredBranches.length)}</b> of{" "}
                <b>{filteredBranches.length}</b> centres
              </span>
              <div className="cv-page-size-selector">
                <span>Per page:</span>
                <Select
                  options={[
                    { value: 10, label: "10" },
                    { value: 15, label: "15" },
                    { value: 25, label: "25" },
                    { value: 50, label: "50" },
                  ]}
                  value={{ value: pageSize, label: String(pageSize) }}
                  onChange={(opt) => {
                    setPageSize(Number(opt?.value || 10));
                    setCurrentPage(1);
                  }}
                  isSearchable={false}
                  menuPlacement="top"
                  styles={{
                    ...standard38SelectStyles,
                    control: (base, state) => ({
                      ...standard38SelectStyles.control(base, state),
                      minHeight: "30px",
                      height: "30px",
                      minWidth: "72px",
                    }),
                  }}
                />
              </div>
            </div>

            <div className="cv-pagination-nav">
              <button
                type="button"
                className="cv-page-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                title="Previous page"
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - currentPage) <= 1
                )
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  return (
                    <div key={p} style={{ display: "inline-flex", alignItems: "center" }}>
                      {prev && p - prev > 1 && (
                        <span className="cv-page-ellipsis">...</span>
                      )}
                      <button
                        type="button"
                        className={`cv-page-btn ${currentPage === p ? "cv-page-btn-active" : ""
                          }`}
                        onClick={() => setCurrentPage(p)}
                      >
                        {p}
                      </button>
                    </div>
                  );
                })}
              <button
                type="button"
                className="cv-page-btn"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                title="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* -----------------------------------------------------------------------
          MODAL 1: CREATE / EDIT CENTRE
          ----------------------------------------------------------------------- */}
      {showModal && (
        <div className="cv-modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="cv-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div className="cv-modal-icon-badge" style={{ background: "#eff6ff", color: "#2563eb" }}>
                  <Building size={20} />
                </div>
                <div>
                  <h3 className="cv-modal-title">
                    {editingItem ? `Edit Centre: ${editingItem.branchname}` : "Create New Coaching Centre"}
                  </h3>
                  <p className="cv-modal-subtitle">
                    Configure branch identity, campus location, and assigned branch manager
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setShowModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCentre}>
              <div className="cv-modal-body">
                <div className="cv-form-group">
                  <label className="cv-form-label">
                    Centre / Campus Name <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="cv-form-input"
                    placeholder="e.g. Hauz Khas, Mumbai - Andheri, Lucknow, Jaipur"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                  />
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">Location / Address Details</label>
                  <textarea
                    rows={3}
                    className="cv-form-textarea"
                    placeholder="Full campus street address, building, landmark, pincode..."
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                  />
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">Assigned Branch Counselor / Manager</label>
                  <Select
                    options={[
                      { value: 0, label: "-- Unassigned --" },
                      ...counselors.map((c) => ({
                        value: c.ID,
                        label: `[#${c.ID}] ${c.name} ${c.email ? `(${c.email})` : ""}`,
                      })),
                    ]}
                    value={
                      formAssignId === 0
                        ? { value: 0, label: "-- Unassigned --" }
                        : {
                          value: formAssignId,
                          label:
                            counselors.find((c) => c.ID === formAssignId)?.name
                              ? `[#${formAssignId}] ${counselors.find((c) => c.ID === formAssignId)?.name}`
                              : "Selected",
                        }
                    }
                    onChange={(opt) => setFormAssignId(opt ? Number(opt.value) : 0)}
                    placeholder="Select Counselor..."
                    isSearchable={true}
                    styles={standard38SelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  />
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">Operational Status</label>
                  <Select
                    options={[
                      { value: 1, label: "Active & Operational" },
                      { value: 0, label: "Disabled / Archived" },
                    ]}
                    value={
                      Number(formStatus) === 0
                        ? { value: 0, label: "Disabled / Archived" }
                        : { value: 1, label: "Active & Operational" }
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

              <div className="cv-modal-footer">
                <button
                  type="button"
                  className="cv-btn-modal-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cv-btn-modal-submit"
                >
                  <Save size={15} />
                  <span>{submitting ? "Saving..." : "Save Centre"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* -----------------------------------------------------------------------
          MODAL 2: VIEW CENTRE DETAILS & ASSIGNED BATCHES
          ----------------------------------------------------------------------- */}
      {showDetailModal && detailItem && (
        <div className="cv-modal-backdrop" onClick={() => setShowDetailModal(false)}>
          <div
            className="cv-modal-dialog"
            style={{ maxWidth: "620px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div className="cv-modal-icon-badge" style={{ background: "#ecfdf5", color: "#059669" }}>
                  <Building size={20} />
                </div>
                <div>
                  <h3 className="cv-modal-title">{detailItem.branchname}</h3>
                  <p className="cv-modal-subtitle">
                    Campus Profile &bull; Centre #{detailItem.ID} &bull;{" "}
                    {Number(detailItem.status) === 1 ? "Active" : "Inactive"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setShowDetailModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="cv-modal-body">
              {/* Campus Hero Card */}
              <div className="cntr-detail-hero">
                <div className="cntr-detail-grid">
                  <div className="cntr-detail-item">
                    <span className="cntr-detail-label">Campus Location</span>
                    <span className="cntr-detail-val">
                      {detailItem.address || "Main City Campus, Regional Zone"}
                    </span>
                  </div>
                  <div className="cntr-detail-item">
                    <span className="cntr-detail-label">Assigned Counselor</span>
                    <span className="cntr-detail-val">
                      {detailItem.counselor_name || "Unassigned"}
                    </span>
                  </div>
                  <div className="cntr-detail-item">
                    <span className="cntr-detail-label">Operational Status</span>
                    <span className="cntr-detail-val">
                      {Number(detailItem.status) === 1 ? "Operational (Active)" : "Archived (Inactive)"}
                    </span>
                  </div>
                  <div className="cntr-detail-item">
                    <span className="cntr-detail-label">Registration Date</span>
                    <span className="cntr-detail-val">
                      {detailItem.createdon || "18/07/2025"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Batches running at this centre */}
              <div>
                <div className="cntr-detail-batches-title">
                  <h4>
                    <GraduationCap size={16} style={{ color: "#2563eb" }} />
                    Active Batches Running at this Centre
                  </h4>
                  <span className="cntr-batch-pill cntr-batch-pill-active">
                    {getBranchBatches(detailItem.branchname).length} Batches
                  </span>
                </div>

                {getBranchBatches(detailItem.branchname).length === 0 ? (
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px dashed #cbd5e1",
                      borderRadius: "8px",
                      padding: "24px 16px",
                      textAlign: "center",
                      color: "#64748b",
                      fontSize: "13px",
                    }}
                  >
                    No academic batches currently allocated to {detailItem.branchname}.
                  </div>
                ) : (
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
                    <table className="cv-modern-table" style={{ fontSize: "12.5px" }}>
                      <thead>
                        <tr>
                          <th>BATCH NAME</th>
                          <th>COURSE</th>
                          <th>MODE</th>
                          <th>TIMING</th>
                        </tr>
                      </thead>
                      <tbody>
                        {getBranchBatches(detailItem.branchname).map((b) => (
                          <tr key={b.ID || b.id}>
                            <td style={{ fontWeight: 650, color: "#1e293b" }}>{b.batch_name}</td>
                            <td style={{ color: "#475569" }}>{b.course_name || "Design Foundation"}</td>
                            <td>
                              <span
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  padding: "2px 6px",
                                  borderRadius: "4px",
                                  background: (b.type || "").toLowerCase() === "online" ? "#eef2ff" : "#ecfdf5",
                                  color: (b.type || "").toLowerCase() === "online" ? "#4338ca" : "#065f46",
                                }}
                              >
                                {b.type || "Offline"}
                              </span>
                            </td>
                            <td style={{ color: "#64748b" }}>{b.batch_time || "10:00 AM - 01:00 PM"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="cv-modal-footer">
              <button
                type="button"
                className="cv-btn-modal-cancel"
                onClick={() => setShowDetailModal(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="cv-btn-modal-submit"
                onClick={() => {
                  setShowDetailModal(false);
                  openEditModal(detailItem);
                }}
              >
                <Pencil size={14} />
                <span>Edit Centre</span>
              </button>
            </div>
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
      title="Centre Details"
      pageName="Centre Details"
      icon={<Building size={24} className="lead-page-title-icon" />}
      subtitle="Overview and administrative management of all Pahal Design coaching centres and campuses across India"
      actions={centreActions}
    >
      {content}
    </AdminLayout>
  );
};

export default CentreDetailsView;
