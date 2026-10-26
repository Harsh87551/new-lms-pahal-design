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
  Save,
  RotateCw,
  BookOpen,
  XCircle,
  Banknote,
  Trash2,
  Power,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Tag,
  TrendingUp,
  Sparkles,
  Hash,
  User,
  Building,
  Calendar,
} from "lucide-react";
import { crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import "./CoursesView.css";
import "./BatchDetailsView.css";

// Diverse, harmonious color palettes for avatar badges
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

export const BatchDetailsView = ({ onRefresh, embedded = false }) => {
  const [batches, setBatches] = useState([]);
  const [courseOptions, setCourseOptions] = useState([]);
  const [branchOptions, setBranchOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter states
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'active' | 'inactive'
  const [typeFilter, setTypeFilter] = useState("all"); // 'all' | 'online' | 'offline'
  const [courseFilter, setCourseFilter] = useState("all"); // 'all' | string
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'order-asc' | 'name-asc' | 'fee-desc'
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState("single"); // 'single' | 'bulk'
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Single Batch Form states
  const [formName, setFormName] = useState("");
  const [formPackage, setFormPackage] = useState("");
  const [formFees, setFormFees] = useState("");
  const [formFaculty, setFormFaculty] = useState("");
  const [formCenter, setFormCenter] = useState("");
  const [formYear, setFormYear] = useState("2026-27");
  const [formBatchType, setFormBatchType] = useState("Online Batch");
  const [formSortOrder, setFormSortOrder] = useState(1);
  const [formStatus, setFormStatus] = useState(1);

  // Bulk Batches text states
  const [bulkPackage, setBulkPackage] = useState("");
  const [bulkBatchType, setBulkBatchType] = useState("Online Batch");
  const [bulkYear, setBulkYear] = useState("2026-27");
  const [bulkBatchesText, setBulkBatchesText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch batches & operational dependencies
  const fetchBatches = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await crmAPI.getOperationalSettings();
      if (res.data?.success) {
        if (res.data.courses) {
          const cNames = res.data.courses
            .map((c) => c.coursename?.trim())
            .filter(Boolean);
          setCourseOptions(Array.from(new Set(cNames)));
        }
        if (res.data.branches) {
          const bNames = res.data.branches
            .map((b) => (b.branchname || b.name || "").trim())
            .filter(Boolean);
          setBranchOptions(Array.from(new Set(bNames)));
        }
        if (res.data.batches) {
          const list = [...res.data.batches];
          // Sort descending by ID initially
          list.sort((a, b) => b.ID - a.ID);
          setBatches(list);
          if (isManualRefresh) {
            showToast("success", "Batches list refreshed successfully");
          }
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

  // Compute KPI counts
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

  // Filtered & Sorted list
  const filteredBatches = useMemo(() => {
    return batches
      .filter((item) => {
        // Status filter
        if (statusFilter === "active" && Number(item.status) !== 1) return false;
        if (statusFilter === "inactive" && Number(item.status) !== 0) return false;

        // Delivery Mode filter
        if (
          typeFilter === "online" &&
          !(item.batch_type || "").toLowerCase().includes("online")
        ) {
          return false;
        }
        if (
          typeFilter === "offline" &&
          (item.batch_type || "").toLowerCase().includes("online")
        ) {
          return false;
        }

        // Associated Course filter
        if (courseFilter !== "all" && item.package !== courseFilter) {
          return false;
        }

        // Search query
        if (debouncedSearch.trim() !== "") {
          const query = debouncedSearch.toLowerCase().trim();
          const matchesName = (item.batchname || "").toLowerCase().includes(query);
          const matchesPackage = (item.package || "").toLowerCase().includes(query);
          const matchesFaculty = (item.faculty || "").toLowerCase().includes(query);
          const matchesCenter = (item.center_name || "").toLowerCase().includes(query);
          const matchesId = String(item.ID).includes(query);
          const matchesFee = String(item.fees || "").includes(query);
          return (
            matchesName ||
            matchesPackage ||
            matchesFaculty ||
            matchesCenter ||
            matchesId ||
            matchesFee
          );
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") {
          return (a.batchname || "").localeCompare(b.batchname || "");
        }
        if (sortBy === "order-asc") {
          return (a.sortorder ?? 50) - (b.sortorder ?? 50);
        }
        if (sortBy === "fee-desc") {
          return (parseFloat(b.fees) || 0) - (parseFloat(a.fees) || 0);
        }
        // Default: ID desc
        return b.ID - a.ID;
      });
  }, [batches, statusFilter, typeFilter, courseFilter, debouncedSearch, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, typeFilter, courseFilter, debouncedSearch, sortBy]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredBatches.length / pageSize) || 1;
  const paginatedBatches = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBatches.slice(start, start + pageSize);
  }, [filteredBatches, currentPage, pageSize]);

  // Selection handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredBatches.map((s) => s.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Helper to extract 2-letter uppercase initials for avatar
  const getInitials = (name) => {
    if (!name) return "BT";
    const trimmed = name.trim();

    // Check if batch name contains text inside brackets: (...), [...], or {...}
    const bracketMatch = trimmed.match(/[\(\[\{]([^\)\]\}]+)[\)\]\}]/);

    if (bracketMatch) {
      const insideClean = bracketMatch[1].replace(/[^a-zA-Z0-9]/g, "");
      const bracketChar = insideClean ? insideClean[0].toUpperCase() : "";

      const outsideText = trimmed.replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, "").trim();
      const outsideClean = outsideText.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
      const outsideWords = outsideClean.split(/\s+/).filter(Boolean);
      const mainChar =
        outsideWords.length > 0 && outsideWords[0].length > 0
          ? outsideWords[0][0].toUpperCase()
          : (trimmed.replace(/[^a-zA-Z0-9]/g, "")[0] || "B").toUpperCase();

      if (bracketChar) {
        return (mainChar + bracketChar).toUpperCase();
      }
    }

    const cleanName = trimmed.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length === 0) return "BT";
    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }
    return (words[0][0] + words[1][0]).toUpperCase();
  };

  // Format currency
  const formatFee = (fees) => {
    if (!fees || fees === "0" || fees === 0) return null;
    const cleanStr = String(fees).replace(/,/g, "").trim();
    const num = parseFloat(cleanStr);
    if (isNaN(num)) return fees;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  // Open Create Modal
  const openCreateModal = (mode = "single") => {
    setCreateMode(mode);
    setFormName("");
    setFormPackage(courseOptions[0] || "");
    setFormFees("");
    setFormFaculty("");
    setFormCenter(branchOptions[0] || "Head Office");
    setFormYear("2026-27");
    setFormBatchType("Online Batch");
    setFormSortOrder(1);
    setFormStatus(1);
    setBulkPackage(courseOptions[0] || "");
    setBulkBatchType("Online Batch");
    setBulkYear("2026-27");
    setBulkBatchesText("");
    setShowCreateModal(true);
  };

  // Open Edit Modal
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
    setShowEditModal(true);
  };

  // Save single batch creation
  const handleCreateBatch = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast("error", "Batch name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createBatch({
        batchname: formName.trim(),
        package: formPackage.trim(),
        fees: formFees.trim() || "0",
        faculty: formFaculty.trim(),
        center_name: formCenter.trim(),
        year: formYear.trim(),
        batch_type: formBatchType.trim(),
        sortorder: Number(formSortOrder) || 1,
        status: Number(formStatus),
      });

      if (res.data?.success) {
        showToast("success", "Batch created successfully!");
        setShowCreateModal(false);
        await fetchBatches();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to create batch");
      }
    } catch (err) {
      console.error("Create batch error:", err);
      showToast("error", err.response?.data?.message || "Error creating batch");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Bulk Create Batches
  const handleBulkCreate = async (e) => {
    e.preventDefault();
    const rawLines = bulkBatchesText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (rawLines.length === 0) {
      showToast("error", "Please write at least one batch name");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createBatch({
        batches: rawLines,
        package: bulkPackage.trim(),
        batch_type: bulkBatchType.trim(),
        year: bulkYear.trim(),
        fees: "0",
        status: 1,
        sortorder: 1,
      });

      if (res.data?.success) {
        showToast("success", `${rawLines.length} Batch(es) created successfully!`);
        setBulkBatchesText("");
        setShowCreateModal(false);
        await fetchBatches();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to create batches");
      }
    } catch (err) {
      console.error("Bulk create batch error:", err);
      showToast("error", err.response?.data?.message || "Error creating batches");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Update
  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formName.trim()) {
      showToast("error", "Batch Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.updateBatch(editingItem.ID, {
        batchname: formName.trim(),
        package: formPackage.trim(),
        fees: formFees.trim() || "0",
        faculty: formFaculty.trim(),
        center_name: formCenter.trim(),
        year: formYear.trim(),
        batch_type: formBatchType.trim(),
        sortorder: Number(formSortOrder),
        status: Number(formStatus),
      });

      if (res.data?.success) {
        showToast("success", "Batch updated successfully!");
        setShowEditModal(false);
        await fetchBatches();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to update batch");
      }
    } catch (err) {
      console.error("Save batch error:", err);
      showToast("error", err.response?.data?.message || "Error saving record");
    } finally {
      setSubmitting(false);
    }
  };

  // Quick toggle status for single batch
  const handleToggleStatus = async (item) => {
    const newStatus = Number(item.status) === 1 ? 0 : 1;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    try {
      await crmAPI.updateBatch(item.ID, { status: newStatus });
      setBatches((prev) =>
        prev.map((c) => (c.ID === item.ID ? { ...c, status: newStatus } : c))
      );
      showToast("success", `Batch status set to ${actionText}`);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Toggle batch status error:", err);
      showToast("error", "Failed to update status");
    }
  };

  // Quick delete single batch
  const handleDeleteSingle = async (item) => {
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
      await crmAPI.deleteBatch(item.ID);
      showSuccess(`Deleted batch "${item.batchname}"`);
      setSelectedIds((prev) => prev.filter((id) => id !== item.ID));
      await fetchBatches();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Delete batch error:", err);
      showError("Failed to delete batch record");
    }
  };

  // Inline update for Sort Order
  const handleOrderBlur = async (id, currentOrder, newOrderStr) => {
    const newOrder = parseInt(newOrderStr, 10);
    if (isNaN(newOrder) || newOrder === currentOrder) return;

    try {
      await crmAPI.updateBatch(id, { sortorder: newOrder });
      setBatches((prev) =>
        prev.map((s) => (s.ID === id ? { ...s, sortorder: newOrder } : s))
      );
      showToast("success", "Sort order updated");
    } catch (err) {
      console.error("Update sortorder error:", err);
      showToast("error", "Failed to update sort order");
    }
  };

  // Bulk Actions
  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Are you sure you want to set ${selectedIds.length} batch(es) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      }
    );
    if (!confirmed) return;

    try {
      await crmAPI.bulkBatches(selectedIds, actionText);
      showSuccess(`Updated status to ${actionText} for ${selectedIds.length} batch(es)`);
      setSelectedIds([]);
      await fetchBatches();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to update selected records");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to delete ${selectedIds.length} selected batch(es)?`,
      {
        title: "Confirm Delete",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await crmAPI.bulkBatches(selectedIds, "Delete");
      showSuccess(`Deleted ${selectedIds.length} batch(es) successfully`);
      setSelectedIds([]);
      await fetchBatches();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to delete selected records");
    }
  };

  // Card filter click handler
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setTypeFilter("all");
      setCourseFilter("all");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "all" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"));
    } else if (filterType === "online") {
      setTypeFilter((prev) => (prev === "online" ? "all" : "online"));
    }
  };

  const batchActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => openCreateModal("bulk")}
        title="Bulk add multiple batches at once"
      >
        <Layers size={15} style={{ color: "#16a34a" }} />
        <span>Bulk Upload</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={() => openCreateModal("single")}
        title="Create a new batch"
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
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginBottom: "16px",
          }}
        >
          {batchActions}
        </div>
      )}

      {/* 4 KPI Summary Cards Grid matching CoursesView */}
      <div className="cv-kpi-grid">
        {/* Card 1: TOTAL BATCHES */}
        <div
          className={`cv-kpi-card cv-card-blue ${
            statusFilter === "all" && typeFilter === "all" && courseFilter === "all"
              ? "cv-card-selected"
              : ""
          }`}
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Click to view all batches (clear filters)"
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

        {/* Card 2: ACTIVE BATCHES */}
        <div
          className={`cv-kpi-card cv-card-green ${
            statusFilter === "active" ? "cv-card-selected-green" : ""
          }`}
          onClick={() => handleCardFilterClick("active")}
          role="button"
          tabIndex={0}
          title="Click to filter active batches"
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

        {/* Card 3: DISABLED BATCHES */}
        <div
          className={`cv-kpi-card cv-card-red ${
            statusFilter === "inactive" ? "cv-card-selected-red" : ""
          }`}
          onClick={() => handleCardFilterClick("inactive")}
          role="button"
          tabIndex={0}
          title="Click to filter disabled batches"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">DISABLED BATCHES</span>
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

        {/* Card 4: ONLINE COHORTS */}
        <div
          className={`cv-kpi-card cv-card-purple ${
            typeFilter === "online" ? "cv-card-selected-purple" : ""
          }`}
          onClick={() => handleCardFilterClick("online")}
          role="button"
          tabIndex={0}
          title="Click to filter online cohorts"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ONLINE COHORTS</span>
            <span className="cv-kpi-chip cv-chip-purple">
              <Sparkles size={11} /> {onlineCount} Live Video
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

      {/* Filter & Search Toolbar matching CoursesView */}
      <div className="cv-toolbar-card">
        {/* Left: Search box */}
        <div className="cv-search-container">
          <Search size={16} className="cv-search-magnifier" />
          <input
            type="text"
            className="cv-search-control"
            placeholder="Search batch name, course, faculty, campus..."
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

        {/* Right: Filters & Controls */}
        <div className="cv-controls-group">
          {/* Status Dropdown */}
          <div className="cv-select-wrap">
            <Filter size={13} className="cv-select-lead-icon cv-lead-green" />
            <select
              className="cv-native-select cv-select-with-lead"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          {/* Delivery Mode Dropdown */}
          <div className="cv-select-wrap">
            <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
            <select
              className="cv-native-select cv-select-with-lead"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">All Delivery Modes</option>
              <option value="online">Online Batches</option>
              <option value="offline">Classroom Regular</option>
            </select>
          </div>

          {/* Associated Course Filter Dropdown */}
          <div className="cv-select-wrap">
            <BookOpen size={13} className="cv-select-lead-icon cv-lead-teal" />
            <select
              className="cv-native-select cv-select-with-lead"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
            >
              <option value="all">All Courses</option>
              {courseOptions.map((cName) => (
                <option key={cName} value={cName}>
                  {cName}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By Dropdown */}
          <div className="cv-select-wrap">
            <ArrowUpDown size={13} className="cv-select-lead-icon cv-lead-blue" />
            <select
              className="cv-native-select cv-select-with-lead"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="id-desc">Latest First (ID)</option>
              <option value="order-asc">Order (Low to High)</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="fee-desc">Fee (High to Low)</option>
            </select>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            className={`cv-btn-icon-refresh ${refreshing ? "cv-spinning" : ""}`}
            onClick={() => fetchBatches(true)}
            title="Refresh batches"
          >
            <RotateCw size={16} />
          </button>
        </div>
      </div>

      {/* Bulk Action Bar (Visible when batches are checked) */}
      {selectedIds.length > 0 && (
        <div className="cv-bulk-banner">
          <div className="cv-bulk-info">
            <span className="cv-bulk-pill">{selectedIds.length}</span>
            <span>Batch(es) selected</span>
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

      {/* Main Table Card matching CoursesView */}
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
                      filteredBatches.length > 0 &&
                      selectedIds.length === filteredBatches.length
                    }
                    onChange={handleSelectAll}
                    aria-label="Select all batches"
                  />
                </th>
                <th className="cv-th-batch-info">
                  <span className="cv-th-content">
                    <BookOpen size={13} className="cv-th-icon cv-icon-blue" />
                    BATCH INFO / COHORT
                  </span>
                </th>
                <th className="cv-th-package">
                  <span className="cv-th-content">
                    <Layers size={13} className="cv-th-icon cv-icon-green" />
                    COURSE / PACKAGE
                  </span>
                </th>
                <th className="cv-th-mentor-campus">
                  <span className="cv-th-content">
                    <User size={13} className="cv-th-icon cv-icon-purple" />
                    FACULTY &amp; CAMPUS
                  </span>
                </th>
                <th className="cv-th-year-mode">
                  <span className="cv-th-content">
                    <Calendar size={13} className="cv-th-icon cv-icon-indigo" />
                    ACADEMIC YEAR &amp; MODE
                  </span>
                </th>
                <th className="cv-th-fees">
                  <span className="cv-th-content">
                    <Banknote size={13} className="cv-th-icon cv-icon-teal" />
                    BATCH FEE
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
                  <td colSpan={9} className="cv-loading-cell">
                    <div className="cv-skeleton-loader">
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                      <div className="cv-skeleton-row" />
                    </div>
                  </td>
                </tr>
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={9} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <Layers size={36} className="cv-empty-icon" />
                      </div>
                      <h4>No Batches Found</h4>
                      <p>Try adjusting your search keywords or filter criteria.</p>
                      {(search ||
                        statusFilter !== "all" ||
                        typeFilter !== "all" ||
                        courseFilter !== "all") && (
                        <button
                          type="button"
                          className="cv-btn-reset-filters"
                          onClick={() => {
                            setSearch("");
                            setStatusFilter("all");
                            setTypeFilter("all");
                            setCourseFilter("all");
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
                paginatedBatches.map((item, idx) => {
                  const isSelected = selectedIds.includes(item.ID);
                  const isActive = Number(item.status) === 1;
                  const initials = getInitials(item.batchname);
                  const formattedFee = formatFee(item.fees);
                  const snNumber = (currentPage - 1) * pageSize + idx + 1;
                  const avatarStyle = getAvatarStyle(item.batchname, item.ID);
                  const isOnline = (item.batch_type || "")
                    .toLowerCase()
                    .includes("online");
                  const isHybrid = (item.batch_type || "")
                    .toLowerCase()
                    .includes("hybrid");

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
                          aria-label={`Select ${item.batchname}`}
                        />
                      </td>

                      {/* Batch Info with Avatar Badge */}
                      <td className="cv-td-batch-info">
                        <div className="cv-course-info-wrap">
                          <div
                            className="cv-avatar-badge"
                            style={{
                              backgroundColor: avatarStyle.bg,
                              color: avatarStyle.color,
                              borderColor: avatarStyle.border,
                            }}
                            title={item.batchname}
                          >
                            {initials}
                          </div>
                          <div className="cv-course-details">
                            <span className="cv-course-name" title={item.batchname}>
                              {item.batchname}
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

                      {/* Course / Package */}
                      <td className="cv-td-package">
                        {item.package ? (
                          <span className="cv-course-pill" title={item.package}>
                            <BookOpen size={12} style={{ color: "#16a34a" }} />
                            <span>{item.package}</span>
                          </span>
                        ) : (
                          <span className="cv-course-pill cv-course-pill-empty">
                            General Design
                          </span>
                        )}
                      </td>

                      {/* Faculty Mentor & Campus */}
                      <td className="cv-td-mentor-campus">
                        <div className="cv-faculty-campus-cell">
                          <div className="cv-faculty-row" title="Faculty Mentor">
                            <User size={13} className="cv-faculty-icon" />
                            <span>{item.faculty || "Faculty Assigned"}</span>
                          </div>
                          <div className="cv-campus-row" title="Centre Campus">
                            <Building size={12} className="cv-campus-icon" />
                            <span>{item.center_name || "Head Office"}</span>
                          </div>
                        </div>
                      </td>

                      {/* Academic Year & Mode */}
                      <td className="cv-td-year-mode">
                        <div className="cv-year-mode-cell">
                          <span
                            className={`cv-mode-pill ${
                              isOnline
                                ? "cv-mode-online"
                                : isHybrid
                                ? "cv-mode-hybrid"
                                : "cv-mode-offline"
                            }`}
                          >
                            {isOnline ? (
                              <Calendar size={11} />
                            ) : (
                              <Building size={11} />
                            )}
                            {item.batch_type || "Classroom"}
                          </span>
                          <span className="cv-year-text">
                            Year: {item.year || "2026-27"}
                          </span>
                        </div>
                      </td>

                      {/* Fees & Pricing */}
                      <td className="cv-td-fees">
                        {formattedFee ? (
                          <div className="cv-fee-badge-paid">
                            <Banknote size={13} className="cv-fee-icon-paid" />
                            <span>{formattedFee}</span>
                          </div>
                        ) : (
                          <div className="cv-fee-badge-free">
                            <Tag size={12} className="cv-fee-icon-free" />
                            <span>Included / Free</span>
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
                            defaultValue={item.sortorder ?? 1}
                            onBlur={(e) =>
                              handleOrderBlur(
                                item.ID,
                                item.sortorder ?? 1,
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
                            <span>Disabled</span>
                          </span>
                        )}
                      </td>

                      {/* Actions Buttons with Micro-Interactions */}
                      <td className="cv-td-actions">
                        <div className="cv-actions-row">
                          <button
                            type="button"
                            className="cv-action-btn cv-action-edit"
                            onClick={() => openEditModal(item)}
                            title="Edit batch"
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
                            title={isActive ? "Disable batch" : "Activate batch"}
                          >
                            <Power size={15} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-delete"
                            onClick={() => handleDeleteSingle(item)}
                            title="Delete batch"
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
        {!loading && filteredBatches.length > 0 && (
          <div className="cv-table-footer">
            <div className="cv-footer-left">
              <span>
                Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                <b>
                  {Math.min(currentPage * pageSize, filteredBatches.length)}
                </b>{" "}
                of <b>{filteredBatches.length}</b> batches
              </span>
              <div className="cv-page-size-selector">
                <span>Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="cv-page-select"
                >
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            <div className="cv-pagination-nav">
              <button
                type="button"
                className="cv-page-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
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
                        className={`cv-page-btn ${
                          currentPage === p ? "cv-page-btn-active" : ""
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
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Bulk Add Batch Modal */}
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
                      ? "Create New Academic Batch"
                      : "Bulk Upload Batches"}
                  </h3>
                  <p className="cv-modal-subtitle">
                    {createMode === "single"
                      ? "Configure batch details, mentor, campus, and schedule."
                      : "Add multiple batches quickly by writing one per line."}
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
                <BookOpen size={14} /> Single Batch
              </button>
            </div>

            {createMode === "single" ? (
              <form onSubmit={handleCreateBatch} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Batch Name <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="cv-form-input"
                      placeholder="e.g. NID DAT Weekend Masterclass 2026"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      autoFocus
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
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

                    <div className="cv-form-group">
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
                    <div className="cv-form-group">
                      <label className="cv-form-label">Faculty Mentor</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. Prof. Arvind Verma"
                        value={formFaculty}
                        onChange={(e) => setFormFaculty(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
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
                    <div className="cv-form-group">
                      <label className="cv-form-label">Academic Year</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="2026-27"
                        value={formYear}
                        onChange={(e) => setFormYear(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Delivery Mode</label>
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
                    <div className="cv-form-group">
                      <label className="cv-form-label">Sort Order</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formSortOrder}
                        onChange={(e) => setFormSortOrder(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Publishing Status</label>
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
                    <span>{submitting ? "Creating..." : "Save Batch"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleBulkCreate} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Assign to Course</label>
                      <select
                        className="cv-form-select"
                        value={bulkPackage}
                        onChange={(e) => setBulkPackage(e.target.value)}
                      >
                        <option value="">Select Course</option>
                        {courseOptions.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Delivery Mode</label>
                      <select
                        className="cv-form-select"
                        value={bulkBatchType}
                        onChange={(e) => setBulkBatchType(e.target.value)}
                      >
                        <option value="Online Batch">Online Batch</option>
                        <option value="Classroom Regular">Classroom Regular</option>
                        <option value="Weekend Masterclass">Weekend Masterclass</option>
                        <option value="Hybrid (Online + Studio)">Hybrid Mode</option>
                      </select>
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Batch Names (One per line) <span className="cv-required">*</span>
                    </label>
                    <p className="cv-form-hint">
                      Paste or enter each batch name on a separate line.
                    </p>
                    <textarea
                      required
                      className="cv-form-textarea"
                      value={bulkBatchesText}
                      onChange={(e) => setBulkBatchesText(e.target.value)}
                      placeholder={`NID DAT Masterclass 2026 - Batch A\nNID DAT Masterclass 2026 - Batch B\nUCEED Fastrack Evening 2026`}
                      rows={7}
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
                      {submitting ? "Uploading Batches..." : "Upload Batches"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Batch Modal */}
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
                  <h3 className="cv-modal-title">Edit Batch Details</h3>
                  <p className="cv-modal-subtitle">
                    Update batch curriculum, faculty assignment, campus, and fee.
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
                    Batch Name <span className="cv-required">*</span>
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

                <div className="cv-form-row">
                  <div className="cv-form-group">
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

                  <div className="cv-form-group">
                    <label className="cv-form-label">Batch Fee (₹)</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. 50000"
                      value={formFees}
                      onChange={(e) => setFormFees(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-form-row">
                  <div className="cv-form-group">
                    <label className="cv-form-label">Faculty Mentor</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. Prof. Arvind Verma"
                      value={formFaculty}
                      onChange={(e) => setFormFaculty(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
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
                  <div className="cv-form-group">
                    <label className="cv-form-label">Academic Year</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="2026-27"
                      value={formYear}
                      onChange={(e) => setFormYear(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Delivery Mode</label>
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
                  <div className="cv-form-group">
                    <label className="cv-form-label">Sort Order</label>
                    <input
                      type="number"
                      className="cv-form-input"
                      value={formSortOrder}
                      onChange={(e) => setFormSortOrder(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Publishing Status</label>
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
