import { useState, useEffect, useMemo } from "react";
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
  BookOpen,
  XCircle,
  Banknote,
  Trash2,
  Power,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Tag,
  TrendingUp,
  Sparkles,
  Hash,
  Check,
} from "lucide-react";
import { crmAPI } from "../services/api";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import AdminLayout from "../components/layout/AdminLayout";
import "./CoursesView.css";

// Diverse, harmonious color palettes for course avatar badges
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

export const CoursesView = ({ onRefresh, embedded = false }) => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter states
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'active' | 'inactive'
  const [pricingFilter, setPricingFilter] = useState("all"); // 'all' | 'paid' | 'free'
  const [sortBy, setSortBy] = useState("id-desc"); // 'id-desc' | 'name-asc' | 'order-asc' | 'fee-desc'
  const [selectedIds, setSelectedIds] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState("single"); // 'single' | 'bulk'
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Single Course Form states
  const [formName, setFormName] = useState("");
  const [formFees, setFormFees] = useState("");
  const [formSortOrder, setFormSortOrder] = useState(50);
  const [formStatus, setFormStatus] = useState(1);

  // Bulk courses text state
  const [bulkCoursesText, setBulkCoursesText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch courses
  const fetchCourses = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await crmAPI.getOperationalSettings();
      if (res.data?.success && res.data?.courses) {
        const courseList = [...res.data.courses];
        // Sort descending by ID initially
        courseList.sort((a, b) => b.ID - a.ID);
        setCourses(courseList);
        if (isManualRefresh) {
          showToast("success", "Course list refreshed successfully");
        }
      }
    } catch (err) {
      console.error("Failed to load courses:", err);
      showToast("error", "Failed to load courses from database");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  // Compute KPI counts
  const totalCount = courses.length;
  const activeCount = useMemo(
    () => courses.filter((s) => Number(s.status) === 1).length,
    [courses]
  );
  const inactiveCount = useMemo(
    () => courses.filter((s) => Number(s.status) === 0).length,
    [courses]
  );
  const paidCount = useMemo(
    () => courses.filter((s) => s.fees && parseFloat(s.fees) > 0).length,
    [courses]
  );

  // Filtered & Sorted list
  const filteredCourses = useMemo(() => {
    return courses
      .filter((item) => {
        // Status filter
        if (statusFilter === "active" && Number(item.status) !== 1) return false;
        if (statusFilter === "inactive" && Number(item.status) !== 0) return false;

        // Pricing filter
        const hasFee = item.fees && parseFloat(item.fees) > 0;
        if (pricingFilter === "paid" && !hasFee) return false;
        if (pricingFilter === "free" && hasFee) return false;

        // Search query
        if (debouncedSearch.trim() !== "") {
          const query = debouncedSearch.toLowerCase().trim();
          const matchesName = (item.coursename || "").toLowerCase().includes(query);
          const matchesId = String(item.ID).includes(query);
          const matchesFee = String(item.fees || "").includes(query);
          return matchesName || matchesId || matchesFee;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") {
          return (a.coursename || "").localeCompare(b.coursename || "");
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
  }, [courses, statusFilter, pricingFilter, debouncedSearch, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, pricingFilter, debouncedSearch, sortBy]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredCourses.length / pageSize) || 1;
  const paginatedCourses = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCourses.slice(start, start + pageSize);
  }, [filteredCourses, currentPage, pageSize]);

  // Selection handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredCourses.map((s) => s.ID));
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
    if (!name) return "CR";
    const trimmed = name.trim();

    // Check if course name contains text inside brackets: (...), [...], or {...}
    const bracketMatch = trimmed.match(/[\(\[\{]([^\)\]\}]+)[\)\]\}]/);

    if (bracketMatch) {
      // First letter inside brackets (alphanumeric)
      const insideClean = bracketMatch[1].replace(/[^a-zA-Z0-9]/g, "");
      const bracketChar = insideClean ? insideClean[0].toUpperCase() : "";

      // First letter of the main name outside brackets
      const outsideText = trimmed.replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, "").trim();
      const outsideClean = outsideText.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
      const outsideWords = outsideClean.split(/\s+/).filter(Boolean);
      const mainChar =
        outsideWords.length > 0 && outsideWords[0].length > 0
          ? outsideWords[0][0].toUpperCase()
          : (trimmed.replace(/[^a-zA-Z0-9]/g, "")[0] || "C").toUpperCase();

      if (bracketChar) {
        return (mainChar + bracketChar).toUpperCase();
      }
    }

    // Default logic when no brackets are present
    const cleanName = trimmed.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length === 0) return "CR";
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
    setFormFees("");
    setFormSortOrder(50);
    setFormStatus(1);
    setBulkCoursesText("");
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setEditingItem(item);
    setFormName(item.coursename || "");
    setFormFees(item.fees || "");
    setFormSortOrder(item.sortorder ?? 50);
    setFormStatus(Number(item.status));
    setShowEditModal(true);
  };

  // Save single course creation
  const handleCreateCourse = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast("error", "Course name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createCourse({
        coursename: formName.trim(),
        fees: formFees.trim() || "0",
        sortorder: Number(formSortOrder) || 50,
        status: Number(formStatus),
      });

      if (res.data?.success) {
        showToast("success", "Course created successfully!");
        setShowCreateModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to create course");
      }
    } catch (err) {
      console.error("Create course error:", err);
      showToast("error", err.response?.data?.message || "Error creating course");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Bulk Create Courses
  const handleBulkCreate = async (e) => {
    e.preventDefault();
    const rawLines = bulkCoursesText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (rawLines.length === 0) {
      showToast("error", "Please write at least one Course name");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.createCourse({
        courses: rawLines,
        coursename: rawLines.join("\n"),
        fees: "0",
        status: 1,
        sortorder: 50,
      });

      if (res.data?.success) {
        showToast("success", `${rawLines.length} Course(s) added successfully!`);
        setBulkCoursesText("");
        setShowCreateModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to add course(s)");
      }
    } catch (err) {
      console.error("Bulk create course error:", err);
      showToast("error", err.response?.data?.message || "Error adding course(s)");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Update
  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formName.trim()) {
      showToast("error", "Course Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await crmAPI.updateCourse(editingItem.ID, {
        coursename: formName.trim(),
        fees: formFees.trim() || "0",
        sortorder: Number(formSortOrder),
        status: Number(formStatus),
      });

      if (res.data?.success) {
        showToast("success", "Course updated successfully!");
        setShowEditModal(false);
        await fetchCourses();
        if (onRefresh) onRefresh();
      } else {
        showToast("error", res.data?.message || "Failed to update record");
      }
    } catch (err) {
      console.error("Save course error:", err);
      showToast("error", err.response?.data?.message || "Error saving record");
    } finally {
      setSubmitting(false);
    }
  };

  // Quick toggle status for single course
  const handleToggleStatus = async (item) => {
    const newStatus = Number(item.status) === 1 ? 0 : 1;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    try {
      await crmAPI.updateCourse(item.ID, { status: newStatus });
      setCourses((prev) =>
        prev.map((c) => (c.ID === item.ID ? { ...c, status: newStatus } : c))
      );
      showToast("success", `Course status set to ${actionText}`);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Toggle status error:", err);
      showToast("error", "Failed to update status");
    }
  };

  // Quick delete single course
  const handleDeleteSingle = async (item) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete course "${item.coursename}"?`,
      {
        title: "Delete Course",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await crmAPI.deleteCourse(item.ID);
      showSuccess(`Deleted course "${item.coursename}"`);
      setSelectedIds((prev) => prev.filter((id) => id !== item.ID));
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Delete course error:", err);
      showError("Failed to delete course record");
    }
  };

  // Inline update for Sort Order
  const handleOrderBlur = async (id, currentOrder, newOrderStr) => {
    const newOrder = parseInt(newOrderStr, 10);
    if (isNaN(newOrder) || newOrder === currentOrder) return;

    try {
      await crmAPI.updateCourse(id, { sortorder: newOrder });
      setCourses((prev) =>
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
      `Are you sure you want to set ${selectedIds.length} course(s) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      }
    );
    if (!confirmed) return;

    try {
      await Promise.all(
        selectedIds.map((id) => crmAPI.updateCourse(id, { status: newStatus }))
      );
      showSuccess(`Updated status to ${actionText} for ${selectedIds.length} course(s)`);
      setSelectedIds([]);
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to update selected records");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to delete ${selectedIds.length} selected course(s)?`,
      {
        title: "Confirm Delete",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await Promise.all(selectedIds.map((id) => crmAPI.deleteCourse(id)));
      showSuccess(`Deleted ${selectedIds.length} course(s) successfully`);
      setSelectedIds([]);
      await fetchCourses();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to delete selected records");
    }
  };

  // Card filter click handler
  const handleCardFilterClick = (filterType) => {
    if (filterType === "all") {
      setStatusFilter("all");
      setPricingFilter("all");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "all" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "all" : "inactive"));
    } else if (filterType === "paid") {
      setPricingFilter((prev) => (prev === "paid" ? "all" : "paid"));
    }
  };

  const courseActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-refresh"
        onClick={() => openCreateModal("bulk")}
        title="Bulk add multiple courses at once"
      >
        <Layers size={15} style={{ color: "#16a34a" }} />
        <span>Bulk Upload</span>
      </button>
      <button
        type="button"
        className="btn-dash-create"
        onClick={() => openCreateModal("single")}
        title="Create a new course"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Create Course</span>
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
          {courseActions}
        </div>
      )}

      {/* 4 KPI Summary Cards Grid with Balanced Horizontal Alignment */}
      <div className="cv-kpi-grid">
        {/* Card 1: TOTAL COURSES */}
        <div
          className={`cv-kpi-card cv-card-blue ${
            statusFilter === "all" && pricingFilter === "all" ? "cv-card-selected" : ""
          }`}
          onClick={() => handleCardFilterClick("all")}
          role="button"
          tabIndex={0}
          title="Click to view all courses (clear filters)"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">TOTAL COURSES</span>
            <span className="cv-kpi-chip cv-chip-blue">
              <Layers size={11} /> All Records
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value">{totalCount}</div>
            <div className="cv-kpi-icon-box cv-box-blue">
              <BookOpen size={20} />
            </div>
          </div>
        </div>

        {/* Card 2: ACTIVE COURSES */}
        <div
          className={`cv-kpi-card cv-card-green ${
            statusFilter === "active" ? "cv-card-selected-green" : ""
          }`}
          onClick={() => handleCardFilterClick("active")}
          role="button"
          tabIndex={0}
          title="Click to filter active courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">ACTIVE COURSES</span>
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

        {/* Card 3: DISABLED COURSES */}
        <div
          className={`cv-kpi-card cv-card-red ${
            statusFilter === "inactive" ? "cv-card-selected-red" : ""
          }`}
          onClick={() => handleCardFilterClick("inactive")}
          role="button"
          tabIndex={0}
          title="Click to filter disabled courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">DISABLED COURSES</span>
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

        {/* Card 4: PAID COURSES */}
        <div
          className={`cv-kpi-card cv-card-purple ${
            pricingFilter === "paid" ? "cv-card-selected-purple" : ""
          }`}
          onClick={() => handleCardFilterClick("paid")}
          role="button"
          tabIndex={0}
          title="Click to filter paid courses"
        >
          <div className="cv-kpi-title-row">
            <span className="cv-kpi-label">PAID COURSES</span>
            <span className="cv-kpi-chip cv-chip-purple">
              <Sparkles size={11} /> {paidCount} Monetized
            </span>
          </div>
          <div className="cv-kpi-bottom-row">
            <div className="cv-kpi-value cv-val-purple">{paidCount}</div>
            <div className="cv-kpi-icon-box cv-box-purple">
              <Banknote size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar with Icons */}
      <div className="cv-toolbar-card">
        {/* Left: Search box */}
        <div className="cv-search-container">
          <Search size={16} className="cv-search-magnifier" />
          <input
            type="text"
            className="cv-search-control"
            placeholder="Search course name, code, fee..."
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

          {/* Pricing Dropdown */}
          <div className="cv-select-wrap">
            <Tag size={13} className="cv-select-lead-icon cv-lead-purple" />
            <select
              className="cv-native-select cv-select-with-lead"
              value={pricingFilter}
              onChange={(e) => setPricingFilter(e.target.value)}
            >
              <option value="all">All Pricing</option>
              <option value="paid">Paid Courses Only</option>
              <option value="free">Free / Undefined</option>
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
            onClick={() => fetchCourses(true)}
            title="Refresh courses"
          >
            <RotateCw size={16} />
          </button>
        </div>
      </div>

      {/* Bulk Action Bar (Visible when courses are checked) */}
      {selectedIds.length > 0 && (
        <div className="cv-bulk-banner">
          <div className="cv-bulk-info">
            <span className="cv-bulk-pill">{selectedIds.length}</span>
            <span>Course(s) selected</span>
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

      {/* Main Table Card with Rich Colored Column Headers & Row Badges */}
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
                      filteredCourses.length > 0 &&
                      selectedIds.length === filteredCourses.length
                    }
                    onChange={handleSelectAll}
                    aria-label="Select all courses"
                  />
                </th>
                <th className="cv-th-course-info">
                  <span className="cv-th-content">
                    <BookOpen size={13} className="cv-th-icon cv-icon-blue" />
                    COURSE INFO
                  </span>
                </th>
                <th className="cv-th-fees">
                  <span className="cv-th-content">
                    <Banknote size={13} className="cv-th-icon cv-icon-green" />
                    FEES &amp; PRICING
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
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="cv-empty-cell">
                    <div className="cv-empty-state">
                      <div className="cv-empty-icon-wrapper">
                        <BookOpen size={36} className="cv-empty-icon" />
                      </div>
                      <h4>No Courses Found</h4>
                      <p>Try adjusting your search keywords or filter criteria.</p>
                      {(search || statusFilter !== "all" || pricingFilter !== "all") && (
                        <button
                          type="button"
                          className="cv-btn-reset-filters"
                          onClick={() => {
                            setSearch("");
                            setStatusFilter("all");
                            setPricingFilter("all");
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
                paginatedCourses.map((item, idx) => {
                  const isSelected = selectedIds.includes(item.ID);
                  const isActive = Number(item.status) === 1;
                  const initials = getInitials(item.coursename);
                  const formattedFee = formatFee(item.fees);
                  const snNumber = (currentPage - 1) * pageSize + idx + 1;
                  const avatarStyle = getAvatarStyle(item.coursename, item.ID);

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
                          aria-label={`Select ${item.coursename}`}
                        />
                      </td>

                      {/* Course Info with Harmonious Colorful Avatar */}
                      <td className="cv-td-course-info">
                        <div className="cv-course-info-wrap">
                          <div
                            className="cv-avatar-badge"
                            style={{
                              backgroundColor: avatarStyle.bg,
                              color: avatarStyle.color,
                              borderColor: avatarStyle.border,
                            }}
                            title={item.coursename}
                          >
                            {initials}
                          </div>
                          <div className="cv-course-details">
                            <span className="cv-course-name" title={item.coursename}>
                              {item.coursename}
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
                            <span>Free / Not Set</span>
                          </div>
                        )}
                      </td>

                      {/* Order Input */}
                      <td className="cv-td-order">
                        <div className="cv-order-wrapper" title="Click to edit display sort order (Enter to save)">
                          <span className="cv-order-icon-badge">
                            <ArrowUpDown size={11} />
                          </span>
                          <input
                            type="number"
                            className="cv-order-control"
                            defaultValue={item.sortorder ?? 50}
                            onBlur={(e) =>
                              handleOrderBlur(
                                item.ID,
                                item.sortorder ?? 50,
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
                          <span>{item.createdon || "14/10/2026, 01:06 PM"}</span>
                        </div>
                      </td>

                      {/* Actions Buttons with Colored Micro-Interactions */}
                      <td className="cv-td-actions">
                        <div className="cv-actions-row">
                          <button
                            type="button"
                            className="cv-action-btn cv-action-edit"
                            onClick={() => openEditModal(item)}
                            title="Edit course"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className={`cv-action-btn ${
                              isActive ? "cv-action-power-active" : "cv-action-power-inactive"
                            }`}
                            onClick={() => handleToggleStatus(item)}
                            title={isActive ? "Disable course" : "Activate course"}
                          >
                            <Power size={15} />
                          </button>
                          <button
                            type="button"
                            className="cv-action-btn cv-action-delete"
                            onClick={() => handleDeleteSingle(item)}
                            title="Delete course"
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
        {!loading && filteredCourses.length > 0 && (
          <div className="cv-table-footer">
            <div className="cv-footer-left">
              <span>
                Showing <b>{(currentPage - 1) * pageSize + 1}</b> to{" "}
                <b>
                  {Math.min(currentPage * pageSize, filteredCourses.length)}
                </b>{" "}
                of <b>{filteredCourses.length}</b> courses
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

      {/* Create / Bulk Add Course Modal */}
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
                    {createMode === "single" ? "Create New Course" : "Bulk Upload Courses"}
                  </h3>
                  <p className="cv-modal-subtitle">
                    {createMode === "single"
                      ? "Add a single course with fee structure and display order."
                      : "Add multiple courses at once by entering one per line."}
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
                <BookOpen size={14} /> Single Course
              </button>
            </div>

            {createMode === "single" ? (
              <form onSubmit={handleCreateCourse} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Course Name <span className="cv-required">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="cv-form-input"
                      placeholder="e.g. CUET Architecture & Design"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      autoFocus
                    />
                  </div>

                  <div className="cv-form-row">
                    <div className="cv-form-group">
                      <label className="cv-form-label">Course Fee (₹)</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. 45000"
                        value={formFees}
                        onChange={(e) => setFormFees(e.target.value)}
                      />
                    </div>

                    <div className="cv-form-group">
                      <label className="cv-form-label">Display Order</label>
                      <input
                        type="number"
                        className="cv-form-input"
                        value={formSortOrder}
                        onChange={(e) => setFormSortOrder(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Publishing Status</label>
                    <select
                      className="cv-form-select"
                      value={formStatus}
                      onChange={(e) => setFormStatus(Number(e.target.value))}
                    >
                      <option value={1}>Active</option>
                      <option value={0}>Inactive</option>
                    </select>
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
                    <span>{submitting ? "Creating..." : "Save Course"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleBulkCreate} className="cv-modal-form">
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Course Names (One per line) <span className="cv-required">*</span>
                    </label>
                    <p className="cv-form-hint">
                      Paste or type each course title on a new line. They will be added with standard defaults.
                    </p>
                    <textarea
                      required
                      className="cv-form-textarea"
                      value={bulkCoursesText}
                      onChange={(e) => setBulkCoursesText(e.target.value)}
                      placeholder={`CUET Architecture & Design\nNID Studio Test & Portfolio\nNIFT General Ability Test`}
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
                      {submitting ? "Uploading Courses..." : "Upload Courses"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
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
                  <h3 className="cv-modal-title">Edit Course Details</h3>
                  <p className="cv-modal-subtitle">
                    Update course metadata, fee structure, and publishing status.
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
                    Course Name <span className="cv-required">*</span>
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
                    <label className="cv-form-label">Course Fee (₹)</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. 50000"
                      value={formFees}
                      onChange={(e) => setFormFees(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Display Order</label>
                    <input
                      type="number"
                      className="cv-form-input"
                      value={formSortOrder}
                      onChange={(e) => setFormSortOrder(e.target.value)}
                    />
                  </div>
                </div>

                <div className="cv-form-group">
                  <label className="cv-form-label">Publishing Status</label>
                  <select
                    className="cv-form-select"
                    value={formStatus}
                    onChange={(e) => setFormStatus(Number(e.target.value))}
                  >
                    <option value={1}>Active</option>
                    <option value={0}>Inactive</option>
                  </select>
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
      title="Course Management"
      pageName="Course Management"
      icon={<BookOpen size={24} className="lead-page-title-icon" />}
      subtitle="Manage, filter, and track all course curriculum and system records."
      actions={courseActions}
    >
      {content}
    </AdminLayout>
  );
};

export default CoursesView;
