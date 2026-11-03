import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Search,
  Plus,
  Pencil,
  Clock,
  X,
  CheckCircle2,
  AlertCircle,
  Save,
  RotateCw,
  XCircle,
  Trash2,
  Power,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  TrendingUp,
  Sparkles,
  Hash,
  GitFork,
  Workflow,
} from "lucide-react";
import { crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import Select from "react-select";
import {
  toolbarFilterSelectStyles,
  paginationSelectStyles,
  modalFormSelectStyles,
} from "../components/common/ReactSelectStyles";
import "./CoursesView.css";
import "./LeadSubStageView.css";

// Select dropdown static configurations
const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "active", label: "Active Only" },
  { value: "inactive", label: "Inactive Only" },
];

const SORT_OPTIONS = [
  { value: "id-desc", label: "Latest First (ID)" },
  { value: "id-asc", label: "Oldest First (ID)" },
  { value: "order-asc", label: "Order (Low to High)" },
  { value: "order-desc", label: "Order (High to Low)" },
  { value: "name-asc", label: "Sub-Stage (A-Z)" },
  { value: "name-desc", label: "Sub-Stage (Z-A)" },
];

const PAGE_SIZE_OPTIONS = [
  { value: 10, label: "10" },
  { value: 15, label: "15" },
  { value: 25, label: "25" },
  { value: 50, label: "50" },
];

const MODAL_STATUS_OPTIONS = [
  { value: 1, label: "Active" },
  { value: 0, label: "Inactive" },
];

// Diverse, harmonious pastel color palettes for initials badges
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" }, // Royal Blue
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" }, // Emerald Green
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" }, // Electric Purple
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" }, // Coral Orange
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" }, // Berry Pink
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" }, // Teal
  { bg: "#fefce8", color: "#a16207", border: "#fef08a" }, // Amber Gold
  { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" }, // Indigo
  { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" }, // Crimson Rose
  { bg: "#ecfeff", color: "#0e7490", border: "#a5f3fc" }, // Cyan Ocean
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

const getInitials = (title) => {
  if (!title) return "SS";
  const parts = title.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return title.slice(0, 2).toUpperCase();
};

export const LeadSubStageView = ({ onRefresh }) => {
  const [subStages, setSubStages] = useState([]);
  const [parentStages, setParentStages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter states
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [parentFilter, setParentFilter] = useState("all");
  const [sortBy, setSortBy] = useState("id-desc");
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState("single"); // 'single' | 'bulk'
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Form states
  const [formName, setFormName] = useState("");
  const [formParentStage, setFormParentStage] = useState("");
  const [formSortOrder, setFormSortOrder] = useState(51);
  const [formStatus, setFormStatus] = useState(1);
  const [bulkStagesText, setBulkStagesText] = useState("");
  const [bulkParentStage, setBulkParentStage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // Fetch lead sub stages & parent stages
  const fetchData = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await crmAPI.getOperationalSettings();
        if (res.data?.success && res.data?.statuses) {
          const allItems = res.data.statuses;

          // Extract parent stages (where substage is 0 or null)
          const parents = allItems
            .filter(
              (item) =>
                item.substage === 0 ||
                item.substage === "0" ||
                !item.substage
            )
            .map((item) => item.leadstatus)
            .filter(Boolean);
          const uniqueParents = Array.from(new Set(parents));
          const finalParents =
            uniqueParents.length > 0
              ? uniqueParents
              : [
                  "Hot",
                  "Warm",
                  "Cold",
                  "Next Year",
                  "Untouched",
                  "Admission Done",
                  "Not Reachable",
                ];
          setParentStages(finalParents);

          // Filter Sub Stages (where substage == 1)
          const subList = allItems.filter(
            (item) => item.substage === 1 || item.substage === "1"
          );
          subList.sort((a, b) => b.ID - a.ID);
          setSubStages(subList);

          if (isManualRefresh) {
            showToast("success", "Lead sub-stages refreshed successfully");
          }
        }
      } catch (err) {
        console.error("Failed to load lead sub stages:", err);
        showToast("error", "Failed to load lead sub stages from database");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const load = async () => {
      await fetchData();
    };
    load();
  }, [fetchData]);

  // Compute KPI metrics
  const totalCount = subStages.length;
  const activeCount = useMemo(
    () => subStages.filter((s) => Number(s.status) === 1).length,
    [subStages]
  );
  const inactiveCount = useMemo(
    () => subStages.filter((s) => Number(s.status) === 0).length,
    [subStages]
  );

  // Dynamic Parent Filter Options for Select
  const parentFilterOptions = useMemo(
    () => [
      { value: "all", label: "All Parent Stages" },
      ...parentStages.map((ps) => ({ value: ps, label: ps })),
    ],
    [parentStages]
  );

  const modalParentOptions = useMemo(
    () => parentStages.map((ps) => ({ value: ps, label: ps })),
    [parentStages]
  );

  // Filtered & Sorted list
  const filteredSubStages = useMemo(() => {
    let result = subStages.filter((item) => {
      // Status filter
      if (statusFilter === "active" && Number(item.status) !== 1) return false;
      if (statusFilter === "inactive" && Number(item.status) !== 0) return false;

      // Parent Stage filter
      if (parentFilter !== "all" && item.leadstatusid !== parentFilter)
        return false;

      // Search query
      if (debouncedSearch.trim() !== "") {
        const query = debouncedSearch.toLowerCase().trim();
        const matchesName = (item.leadstatus || "").toLowerCase().includes(query);
        const matchesParent = (item.leadstatusid || "").toLowerCase().includes(query);
        const matchesId = String(item.ID).includes(query);
        return matchesName || matchesParent || matchesId;
      }
      return true;
    });

    result.sort((a, b) => {
      if (sortBy === "id-desc") return (b.ID || 0) - (a.ID || 0);
      if (sortBy === "id-asc") return (a.ID || 0) - (b.ID || 0);
      if (sortBy === "order-asc") return (a.sortorder ?? 51) - (b.sortorder ?? 51);
      if (sortBy === "order-desc") return (b.sortorder ?? 51) - (a.sortorder ?? 51);
      if (sortBy === "name-asc") return (a.leadstatus || "").localeCompare(b.leadstatus || "");
      if (sortBy === "name-desc") return (b.leadstatus || "").localeCompare(a.leadstatus || "");
      return 0;
    });

    return result;
  }, [subStages, statusFilter, parentFilter, debouncedSearch, sortBy]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredSubStages.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedSubStages = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredSubStages.slice(start, start + pageSize);
  }, [filteredSubStages, safeCurrentPage, pageSize]);

  // Select all handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredSubStages.map((s) => s.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Card filter click
  const handleCardFilterClick = (filterType) => {
    setCurrentPage(1);
    if (filterType === "all") {
      setStatusFilter("all");
      setParentFilter("all");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "all" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"));
    }
  };

  // Open Create Modal
  const openCreateModal = (mode = "single") => {
    setCreateMode(mode);
    setEditingItem(null);
    setFormName("");
    const initialParent = parentStages[0] || "Hot";
    setFormParentStage(initialParent);
    setBulkParentStage(initialParent);
    setFormSortOrder(51);
    setFormStatus(1);
    setBulkStagesText("");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setEditingItem(item);
    setFormName(item.leadstatus);
    setFormParentStage(item.leadstatusid || parentStages[0] || "Hot");
    setFormSortOrder(item.sortorder ?? 51);
    setFormStatus(Number(item.status));
    setShowEditModal(true);
  };

  // Single Create Handler
  const handleCreateSingle = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast("error", "Sub-Stage Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createLeadStatus({
        leadstatus: formName.trim(),
        leadstatusid: formParentStage.trim(),
        sortorder: Number(formSortOrder),
        status: Number(formStatus),
        substage: 1,
      });

      if (res.data?.success) {
        showSuccess(`Lead sub-stage "${formName.trim()}" created successfully`);
        setShowCreateModal(false);
        await fetchData();
        if (onRefresh) onRefresh();
      } else {
        showError(res.data?.message || "Failed to create lead sub-stage");
      }
    } catch (err) {
      console.error("Create sub stage error:", err);
      showError(err.response?.data?.message || "Error creating lead sub-stage");
    } finally {
      setSubmitting(false);
    }
  };

  // Bulk Create Handler
  const handleBulkCreate = async (e) => {
    e.preventDefault();
    const lines = bulkStagesText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      showToast("error", "Please enter at least one sub-stage name");
      return;
    }

    setSubmitting(true);
    try {
      await Promise.all(
        lines.map((stageName, idx) =>
          crmAPI.createLeadStatus({
            leadstatus: stageName,
            leadstatusid: bulkParentStage || parentStages[0] || "Hot",
            sortorder: 51 + idx,
            status: 1,
            substage: 1,
          })
        )
      );
      showSuccess(`Successfully added ${lines.length} lead sub-stage(s)`);
      setShowCreateModal(false);
      setBulkStagesText("");
      await fetchData();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Bulk create error:", err);
      showError("Failed to upload bulk lead sub-stages");
    } finally {
      setSubmitting(false);
    }
  };

  // Edit Save Handler
  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast("error", "Sub-Stage Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.updateLeadStatus(editingItem.ID, {
        leadstatus: formName.trim(),
        leadstatusid: formParentStage.trim(),
        sortorder: Number(formSortOrder),
        status: Number(formStatus),
        substage: 1,
      });

      if (res.data?.success) {
        showSuccess(`Lead sub-stage "${formName.trim()}" updated successfully`);
        setShowEditModal(false);
        await fetchData();
        if (onRefresh) onRefresh();
      } else {
        showError(res.data?.message || "Failed to update lead sub-stage");
      }
    } catch (err) {
      console.error("Update sub-stage error:", err);
      showError(err.response?.data?.message || "Error updating lead sub-stage");
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Single Status (Active / Inactive)
  const handleToggleStatus = async (item) => {
    const nextStatus = Number(item.status) === 1 ? 0 : 1;
    const actionText = nextStatus === 1 ? "Active" : "Inactive";

    // Optimistic UI update
    setSubStages((prev) =>
      prev.map((s) => (s.ID === item.ID ? { ...s, status: nextStatus } : s))
    );

    try {
      const res = await crmAPI.updateLeadStatus(item.ID, {
        leadstatus: item.leadstatus,
        leadstatusid: item.leadstatusid,
        sortorder: item.sortorder,
        status: nextStatus,
        substage: 1,
      });

      if (res.data?.success) {
        showToast("success", `Sub-stage marked as ${actionText}`);
        if (onRefresh) onRefresh();
      } else {
        // Revert
        setSubStages((prev) =>
          prev.map((s) => (s.ID === item.ID ? { ...s, status: item.status } : s))
        );
        showToast("error", "Failed to update sub-stage status");
      }
    } catch (err) {
      console.error("Status toggle error:", err);
      setSubStages((prev) =>
        prev.map((s) => (s.ID === item.ID ? { ...s, status: item.status } : s))
      );
      showToast("error", "Error changing sub-stage status");
    }
  };

  // Inline Sort Order Blur Handler
  const handleOrderBlur = async (id, currentOrder, newOrderStr) => {
    const newOrder = parseInt(newOrderStr, 10);
    if (isNaN(newOrder) || newOrder === currentOrder) return;

    try {
      const target = subStages.find((s) => s.ID === id);
      await crmAPI.updateLeadStatus(id, {
        leadstatus: target?.leadstatus,
        leadstatusid: target?.leadstatusid,
        status: target?.status,
        sortorder: newOrder,
        substage: 1,
      });
      setSubStages((prev) =>
        prev.map((s) => (s.ID === id ? { ...s, sortorder: newOrder } : s))
      );
      showToast("success", "Display sort order updated");
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Update sortorder error:", err);
      showToast("error", "Failed to update sort order");
    }
  };

  // Delete Single Sub-Stage
  const handleDeleteSingle = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete lead sub-stage "${item.leadstatus}"? This action cannot be undone.`,
      {
        title: "Delete Lead Sub-Stage",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      const res = await crmAPI.deleteLeadStatus(item.ID);
      if (res.data?.success) {
        showSuccess(`Lead sub-stage "${item.leadstatus}" deleted successfully`);
        await fetchData();
        if (onRefresh) onRefresh();
      } else {
        showError(res.data?.message || "Failed to delete lead sub-stage");
      }
    } catch (err) {
      console.error("Delete error:", err);
      showError("Error deleting lead sub-stage from database");
    }
  };

  // Bulk Status Change
  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Set ${selectedIds.length} selected lead sub-stage(s) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      }
    );
    if (!confirmed) return;

    try {
      await Promise.all(
        selectedIds.map((id) => {
          const item = subStages.find((s) => s.ID === id);
          return crmAPI.updateLeadStatus(id, {
            leadstatus: item?.leadstatus,
            leadstatusid: item?.leadstatusid,
            sortorder: item?.sortorder,
            status: newStatus,
            substage: 1,
          });
        })
      );
      showSuccess(`Updated ${selectedIds.length} lead sub-stage(s) to ${actionText}`);
      setSelectedIds([]);
      await fetchData();
      if (onRefresh) onRefresh();
    } catch {
      showError("Failed to update selected records");
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to delete ${selectedIds.length} selected lead sub-stage(s)? This action cannot be undone.`,
      {
        title: "Confirm Delete",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await Promise.all(selectedIds.map((id) => crmAPI.deleteLeadStatus(id)));
      showSuccess(`Successfully deleted ${selectedIds.length} lead sub-stage(s)`);
      setSelectedIds([]);
      await fetchData();
      if (onRefresh) onRefresh();
    } catch {
      showError("Failed to delete selected records");
    }
  };

  return (
    <div className="cv-modern-container">
      {/* Toast Notification matching Course Page */}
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
            title="Close notification"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Header Row matching Course Page */}
      <div className="cv-page-header">
        <div className="cv-header-title-block">
          <div className="cv-header-title-row">
            <div className="cv-title-icon-badge">
              <GitFork size={20} />
            </div>
            <div>
              <h1 className="cv-page-title" style={{ fontSize: "1.25rem", fontWeight: 700 }}>
                Lead Sub-Stage Management
              </h1>
              <p className="cv-page-subtitle">
                Manage granular sub-categories, parent pipeline stage mappings, sequence order, and status.
              </p>
            </div>
          </div>
        </div>
        <div className="cv-header-actions">
          <button
            type="button"
            className="cv-btn-secondary"
            onClick={() => openCreateModal("bulk")}
            title="Bulk add multiple lead sub-stages"
          >
            <Layers size={15} className="cv-btn-icon-green" />
            <span>Bulk Upload</span>
          </button>
          <button
            type="button"
            className="cv-btn-primary"
            onClick={() => openCreateModal("single")}
          >
            <Plus size={16} />
            <span>Create Sub-Stage</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards Grid with Balanced Horizontal Alignment */}
      <div className="cv-kpi-grid">
        {/* Card 1: TOTAL SUB-STAGES */}
        <div
          className={`cv-kpi-card cv-card-blue ${
            statusFilter === "all" && parentFilter === "all" ? "cv-card-selected" : ""
          }`}
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Click to view all lead sub-stages (clear filters)"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL SUB-STAGES</span>
            <span className="cv-kpi-chip cv-chip-blue">
              <Layers size={11} /> All Sub-Stages
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value">{totalCount}</div>
            <div className="cv-kpi-icon-box cv-box-blue">
              <GitFork size={20} />
            </div>
          </div>
        </div>

        {/* Card 2: ACTIVE SUB-STAGES */}
        <div
          className={`cv-kpi-card cv-card-green ${
            statusFilter === "active" ? "cv-card-selected-green" : ""
          }`}
          onClick={() => handleCardFilterClick("active")}
          role="button"
          tabIndex={0}
          title="Click to filter active sub-stages"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ACTIVE SUB-STAGES</span>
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

        {/* Card 3: DISABLED SUB-STAGES */}
        <div
          className={`cv-kpi-card cv-card-red ${
            statusFilter === "inactive" ? "cv-card-selected-red" : ""
          }`}
          onClick={() => handleCardFilterClick("inactive")}
          role="button"
          tabIndex={0}
          title="Click to filter disabled sub-stages"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">DISABLED SUB-STAGES</span>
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

        {/* Card 4: PARENT PIPELINES */}
        <div
          className="cv-kpi-card cv-card-purple"
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Parent lead progression stages"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">PARENT STAGES</span>
            <span className="cv-kpi-chip cv-chip-purple">
              <Sparkles size={11} /> {parentStages.length} Pipelines
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-purple">{parentStages.length}</div>
            <div className="cv-kpi-icon-box cv-box-purple">
              <Workflow size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar with React Select */}
      <div className="cv-toolbar-card">
        {/* Left: Search box */}
        <div className="cv-search-container">
          <Search size={16} className="cv-search-magnifier" />
          <input
            type="text"
            className="cv-search-control"
            placeholder="Search sub-stage, parent stage, ID..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
          {search ? (
            <button
              type="button"
              className="cv-search-clear"
              onClick={() => {
                setSearch("");
                setCurrentPage(1);
              }}
              title="Clear search"
            >
              <X size={14} />
            </button>
          ) : (
            <span className="cv-search-badge">Search</span>
          )}
        </div>

        {/* Right: Filters & Controls */}
        <div className="cv-controls-group">
          {/* Status Dropdown */}
          <div className="cv-select-wrap">
            <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
            <Select
              options={STATUS_FILTER_OPTIONS}
              value={
                STATUS_FILTER_OPTIONS.find((opt) => opt.value === statusFilter) ||
                STATUS_FILTER_OPTIONS[0]
              }
              onChange={(opt) => {
                setStatusFilter(opt ? opt.value : "all");
                setCurrentPage(1);
              }}
              isSearchable={false}
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
            />
          </div>

          {/* Parent Stage Dropdown */}
          <div className="cv-select-wrap">
            <Workflow size={13} className="cv-select-lead-icon cv-lead-purple" />
            <Select
              options={parentFilterOptions}
              value={
                parentFilterOptions.find((opt) => opt.value === parentFilter) ||
                parentFilterOptions[0]
              }
              onChange={(opt) => {
                setParentFilter(opt ? opt.value : "all");
                setCurrentPage(1);
              }}
              isSearchable={false}
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
            />
          </div>

          {/* Sort By Dropdown */}
          <div className="cv-select-wrap">
            <ArrowUpDown size={13} className="cv-select-lead-icon cv-lead-blue" />
            <Select
              options={SORT_OPTIONS}
              value={SORT_OPTIONS.find((opt) => opt.value === sortBy) || SORT_OPTIONS[0]}
              onChange={(opt) => {
                setSortBy(opt ? opt.value : "id-desc");
                setCurrentPage(1);
              }}
              isSearchable={false}
              styles={toolbarFilterSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
            />
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
            onClick={() => fetchData(true)}
            title="Refresh lead sub-stages"
          >
            <RotateCw size={16} />
          </button>
        </div>
      </div>

      {/* Bulk Action Bar (Visible when items are checked) */}
      {selectedIds.length > 0 && (
        <div className="cv-bulk-banner">
          <div className="cv-bulk-info">
            <span className="cv-bulk-pill">{selectedIds.length}</span>
            <span>Sub-Stage(s) selected</span>
          </div>
          <div className="cv-bulk-buttons">
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-active"
              onClick={() => handleBulkStatus(1)}
            >
              <CheckCircle2 size={14} /> Set Active
            </button>
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-inactive"
              onClick={() => handleBulkStatus(0)}
            >
              <XCircle size={14} /> Set Inactive
            </button>
            <button
              type="button"
              className="cv-btn-bulk cv-btn-bulk-delete"
              onClick={handleBulkDelete}
            >
              <Trash2 size={14} /> Delete Selected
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

      {/* Main Table Card with Rich Column Headers & Badges */}
      <div className="cv-table-card">
        <div className="cv-table-responsive">
          <table className="cv-modern-table">
            <thead>
              <tr>
                <th className="cv-th-select">
                  <input
                    type="checkbox"
                    className="cv-checkbox"
                    checked={
                      filteredSubStages.length > 0 &&
                      selectedIds.length === filteredSubStages.length
                    }
                    onChange={handleSelectAll}
                    aria-label="Select all lead sub-stages"
                  />
                </th>
                <th className="cv-th-course-info">
                  <span className="cv-th-content">
                    <GitFork size={13} className="cv-th-icon cv-icon-blue" />
                    SUB-STAGE INFO
                  </span>
                </th>
                <th className="lss-th-parent">
                  <span className="cv-th-content">
                    <Workflow size={13} className="cv-th-icon cv-icon-purple" />
                    PARENT STAGE
                  </span>
                </th>
                <th className="cv-th-order">
                  <span className="cv-th-content" style={{ justifyContent: "center" }}>
                    <ArrowUpDown size={13} className="cv-th-icon cv-icon-amber" />
                    ORDER
                  </span>
                </th>
                <th className="cv-th-status">
                  <span className="cv-th-content">
                    <CheckCircle2 size={13} className="cv-th-icon cv-icon-teal" />
                    STATUS
                  </span>
                </th>
                <th className="cv-th-created">
                  <span className="cv-th-content">
                    <Clock size={13} className="cv-th-icon cv-icon-indigo" />
                    CREATED DATE
                  </span>
                </th>
                <th className="cv-th-actions">
                  <span className="cv-th-content" style={{ justifyContent: "flex-end" }}>
                    <Sparkles size={13} className="cv-th-icon cv-icon-rose" />
                    ACTIONS
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="cv-loading-cell">
                    <div className="cv-skeleton-loader">
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                    </div>
                  </td>
                </tr>
              ) : filteredSubStages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <GitFork size={36} className="cv-empty-icon" />
                      </div>
                      <h4>No Lead Sub-Stages Found</h4>
                      <p>Try adjusting your search query or filter criteria.</p>
                      {(search || statusFilter !== "all" || parentFilter !== "all") && (
                        <button
                          type="button"
                          className="cv-btn-reset-filters"
                          onClick={() => {
                            setSearch("");
                            setStatusFilter("all");
                            setParentFilter("all");
                          }}
                        >
                          <RotateCw size={13} />
                          <span>Reset All Filters</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedSubStages.map((item, idx) => {
                  const isSelected = selectedIds.includes(item.ID);
                  const isActive = Number(item.status) === 1;
                  const initials = getInitials(item.leadstatus);
                  const snNumber = (safeCurrentPage - 1) * pageSize + idx + 1;
                  const avatarStyle = getAvatarStyle(item.leadstatus, item.ID);

                  return (
                    <tr
                      key={item.ID}
                      className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                    >
                      {/* Checkbox */}
                      <td className="cv-td-select">
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectOne(item.ID)}
                          aria-label={`Select ${item.leadstatus}`}
                        />
                      </td>

                      {/* Sub-Stage Info with Colorful Avatar */}
                      <td className="cv-td-course-info">
                        <div className="cv-course-info-wrap">
                          <div
                            className="cv-avatar-badge"
                            style={{
                              backgroundColor: avatarStyle.bg,
                              color: avatarStyle.color,
                              borderColor: avatarStyle.border,
                            }}
                            title={item.leadstatus}
                          >
                            {initials}
                          </div>
                          <div className="cv-course-details">
                            <span className="cv-course-name" title={item.leadstatus}>
                              {item.leadstatus}
                            </span>
                            <div className="cv-course-meta">
                              <span
                                className="cv-meta-pill"
                                style={{
                                  backgroundColor: avatarStyle.bg,
                                  color: avatarStyle.color,
                                  borderColor: avatarStyle.border,
                                }}
                              >
                                <Hash size={10} /> ID {item.ID}
                              </span>
                              <span className="cv-meta-separator">•</span>
                              <span className="cv-meta-text">
                                SN: #{snNumber}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Parent Lead Stage Capsule */}
                      <td className="lss-td-parent">
                        {item.leadstatusid ? (
                          <div
                            className="lss-parent-badge"
                            title={`Parent Stage: ${item.leadstatusid}`}
                          >
                            <span className="lss-parent-icon-wrap">
                              <Workflow size={11} className="lss-parent-icon" />
                            </span>
                            <span className="lss-parent-text">{item.leadstatusid}</span>
                          </div>
                        ) : (
                          <div
                            className="lss-parent-badge-empty"
                            title="No parent stage assigned"
                          >
                            <span>Unassigned</span>
                          </div>
                        )}
                      </td>

                      {/* Order Input */}
                      <td className="cv-td-order">
                        <div
                          className="cv-order-wrapper"
                          title="Click to edit display sort order (Enter to save)"
                        >
                          <span className="cv-order-icon-badge">
                            <ArrowUpDown size={11} />
                          </span>
                          <input
                            type="number"
                            className="cv-order-control"
                            defaultValue={item.sortorder ?? 51}
                            onBlur={(e) =>
                              handleOrderBlur(
                                item.ID,
                                item.sortorder ?? 51,
                                e.target.value
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.target.blur();
                              }
                            }}
                          />
                        </div>
                      </td>

                      {/* Status (Glowing Dot Pill) */}
                      <td className="cv-td-status">
                        {isActive ? (
                          <span
                            className="cv-status-pill cv-status-pill-active"
                            title="Click to toggle status"
                            onClick={() => handleToggleStatus(item)}
                          >
                            <span className="cv-status-dot-active" />
                            <span>Active</span>
                          </span>
                        ) : (
                          <span
                            className="cv-status-pill cv-status-pill-inactive"
                            title="Click to toggle status"
                            onClick={() => handleToggleStatus(item)}
                          >
                            <span className="cv-status-dot-inactive" />
                            <span>Inactive</span>
                          </span>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="cv-td-created">
                        <div className="cv-date-badge">
                          <Clock size={13} className="cv-date-icon cv-date-icon-colored" />
                          <span>{item.createdon || "21/07/2025, 08:27:49 PM"}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="cv-td-actions">
                        <div className="cv-actions-row">
                          <button
                            type="button"
                            className="cv-action-btn cv-action-edit"
                            onClick={() => openEditModal(item)}
                            title="Edit sub-stage"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className={`cv-action-btn ${
                              isActive
                                ? "cv-action-power-active"
                                : "cv-action-power-inactive"
                            }`}
                            onClick={() => handleToggleStatus(item)}
                            title={isActive ? "Disable sub-stage" : "Activate sub-stage"}
                          >
                            <Power size={15} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-delete"
                            onClick={() => handleDeleteSingle(item)}
                            title="Delete sub-stage"
                          >
                            <Trash2 size={15} />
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
        {!loading && filteredSubStages.length > 0 && (
          <div className="cv-table-footer">
            <div className="cv-footer-left">
              <span>
                Showing <b>{(safeCurrentPage - 1) * pageSize + 1}</b> to{" "}
                <b>
                  {Math.min(safeCurrentPage * pageSize, filteredSubStages.length)}
                </b>{" "}
                of <b>{filteredSubStages.length}</b> sub-stages
              </span>
              <div className="cv-page-size-selector">
                <span>Per page:</span>
                <Select
                  options={PAGE_SIZE_OPTIONS}
                  value={
                    PAGE_SIZE_OPTIONS.find((opt) => opt.value === pageSize) ||
                    PAGE_SIZE_OPTIONS[0]
                  }
                  onChange={(opt) => {
                    if (opt) {
                      setPageSize(Number(opt.value));
                      setCurrentPage(1);
                    }
                  }}
                  isSearchable={false}
                  styles={paginationSelectStyles}
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                />
              </div>
            </div>

            <div className="cv-pagination-nav">
              <button
                type="button"
                className="cv-page-btn"
                disabled={safeCurrentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - safeCurrentPage) <= 1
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
                        className={`cv-page-btn ${
                          safeCurrentPage === p ? "cv-page-btn-active" : ""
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
                disabled={safeCurrentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Bulk Add Lead Sub-Stage Modal */}
      {showCreateModal && (
        <div className="cv-modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div
            className="cv-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div className="cv-modal-icon-badge cv-icon-badge-blue">
                  <Plus size={18} />
                </div>
                <div>
                  <h3 className="cv-modal-title">
                    {createMode === "single"
                      ? "Create New Sub-Stage"
                      : "Bulk Upload Sub-Stages"}
                  </h3>
                  <p className="cv-modal-subtitle">
                    {createMode === "single"
                      ? "Add a single granular sub-stage with parent stage routing and ordering."
                      : "Add multiple sub-stages at once by typing one per line."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setShowCreateModal(false)}
                title="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="cv-modal-tabs">
              <button
                type="button"
                className={`cv-modal-tab ${createMode === "bulk" ? "active" : ""}`}
                onClick={() => setCreateMode("bulk")}
              >
                <Layers size={14} className="cv-btn-icon-green" /> Bulk Upload
              </button>
              <button
                type="button"
                className={`cv-modal-tab ${createMode === "single" ? "active" : ""}`}
                onClick={() => setCreateMode("single")}
              >
                <GitFork size={14} /> Single Sub-Stage
              </button>
            </div>

            {createMode === "single" ? (
              <form onSubmit={handleCreateSingle} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Lead Sub-Stage Name <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="cv-form-input"
                      placeholder="e.g. job, 2028, Will call back, 3 days, Fee high"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      autoFocus
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Parent Lead Stage <span className="cv-required">*</span>
                    </label>
                    <Select
                      options={modalParentOptions}
                      value={
                        modalParentOptions.find((opt) => opt.value === formParentStage) ||
                        modalParentOptions[0]
                      }
                      onChange={(opt) => setFormParentStage(opt ? opt.value : "")}
                      isSearchable={false}
                      styles={modalFormSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Display Order</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formSortOrder}
                        onChange={(e) => setFormSortOrder(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Publishing Status</label>
                      <Select
                        options={MODAL_STATUS_OPTIONS}
                        value={
                          MODAL_STATUS_OPTIONS.find((opt) => opt.value === formStatus) ||
                          MODAL_STATUS_OPTIONS[0]
                        }
                        onChange={(opt) => setFormStatus(opt ? Number(opt.value) : 1)}
                        isSearchable={false}
                        styles={modalFormSelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                  >
                    <Save size={15} />
                    <span>{submitting ? "Creating..." : "Save Sub-Stage"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleBulkCreate} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Target Parent Stage <span className="cv-required">*</span>
                    </label>
                    <Select
                      options={modalParentOptions}
                      value={
                        modalParentOptions.find((opt) => opt.value === bulkParentStage) ||
                        modalParentOptions[0]
                      }
                      onChange={(opt) => setBulkParentStage(opt ? opt.value : "")}
                      isSearchable={false}
                      styles={modalFormSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Sub-Stage Names (One per line) <span className="cv-required">*</span>
                    </label>
                    <p className="cv-form-hint">
                      Paste or type each sub-stage title on a new line. They will be added to the selected parent stage.
                    </p>
                    <textarea
                      required
                      className="cv-form-textarea"
                      value={bulkStagesText}
                      onChange={(e) => setBulkStagesText(e.target.value)}
                      placeholder={`Fee High\nLooking for 2028 batch\nWaiting for 12th board results\nBranch too far\nCallback in 3 days`}
                      rows={8}
                      autoFocus
                    />
                  </div>
                </div>

                <div className="cv-modal-footer">
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cv-btn-modal-submit"
                  >
                    <Save size={15} />
                    <span>
                      {submitting ? "Uploading Sub-Stages..." : "Upload Sub-Stages"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Lead Sub-Stage Modal */}
      {showEditModal && editingItem && (
        <div className="cv-modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div
            className="cv-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="cv-modal-header">
              <div className="cv-modal-title-group">
                <div className="cv-modal-icon-badge cv-icon-badge-amber">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="cv-modal-title">Edit Lead Sub-Stage</h3>
                  <p className="cv-modal-subtitle">
                    Update granular naming, parent stage routing, sequence order, and status.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="cv-modal-close"
                onClick={() => setShowEditModal(false)}
                title="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSave} className="cv-modal-form">
              <div className="cv-modal-body">
                <div className="cv-form-group">
                  <label className="cv-form-label">
                    Lead Sub-Stage Name <span className="cv-required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="cv-form-input"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">
                    Parent Lead Stage <span className="cv-required">*</span>
                  </label>
                  <Select
                    options={modalParentOptions}
                    value={
                      modalParentOptions.find((opt) => opt.value === formParentStage) ||
                      modalParentOptions[0]
                    }
                    onChange={(opt) => setFormParentStage(opt ? opt.value : "")}
                    isSearchable={false}
                    styles={modalFormSelectStyles}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  />
                </div>

                <div className="cv-form-row">
                  <div className="cv-form-group">
                    <label className="cv-form-label">Display Order</label>
                    <input
                      type="number"
                      className="cv-form-input"
                      value={formSortOrder}
                      onChange={(e) => setFormSortOrder(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Publishing Status</label>
                    <Select
                      options={MODAL_STATUS_OPTIONS}
                      value={
                        MODAL_STATUS_OPTIONS.find((opt) => opt.value === formStatus) ||
                        MODAL_STATUS_OPTIONS[0]
                      }
                      onChange={(opt) => setFormStatus(opt ? Number(opt.value) : 1)}
                      isSearchable={false}
                      styles={modalFormSelectStyles}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    />
                  </div>
                </div>
              </div>

              <div className="cv-modal-footer">
                <button
                  type="button"
                  className="cv-btn-modal-cancel"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cv-btn-modal-submit"
                >
                  <Save size={15} />
                  <span>{submitting ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeadSubStageView;
