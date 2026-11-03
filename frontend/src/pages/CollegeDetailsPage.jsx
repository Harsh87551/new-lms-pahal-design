import React, { useState, useEffect, useMemo } from "react";
import {
  Building2,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  RotateCcw,
  Pencil,
  LogIn,
  Trash2,
  X,
  Phone,
  Save,
  Eye,
  EyeOff,
  Mail,
  MapPin,
  Calendar,
  Lock,
  ExternalLink,
  ShieldCheck,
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
import UserNavTabs from "../components/common/UserNavTabs";
import { useAuth } from "../context/AuthContext";
import { crmAPI } from "../services/api";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import useDebounce from "../hooks/useDebounce";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CoursesView.css";
import "./CollegeDetailsPage.css";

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

const formatDateString = (rdStr) => {
  if (!rdStr) return "-";
  try {
    const d = new Date(rdStr);
    if (isNaN(d.getTime())) return rdStr;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = String(d.getDate()).padStart(2, "0");
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return rdStr;
  }
};

const CollegeDetailsPage = () => {
  const { impersonateUser } = useAuth();
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("id-desc");
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [selectedIds, setSelectedIds] = useState([]);

  // Modal State: Add/Edit College Partner
  const [showModal, setShowModal] = useState(false);
  const [editingCollege, setEditingCollege] = useState(null);
  const [formCollegeName, setFormCollegeName] = useState("");
  const [formContactName, setFormContactName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formContact, setFormContact] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formStatus, setFormStatus] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Dedicated College Partner Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCollege, setReportCollege] = useState(null);
  const [showPasswordInModal, setShowPasswordInModal] = useState(false);

  const fetchColleges = async () => {
    setLoading(true);
    try {
      const res = await crmAPI.getCollegeDetails({
        page,
        limit: pageSize,
        search: debouncedSearchQuery,
        status: statusFilter,
      });
      if (res.data?.success) {
        setColleges(res.data.colleges || []);
        setTotalCount(res.data.totalCount || 0);
        setActiveCount(res.data.activeCount || 0);
        setInactiveCount(res.data.inactiveCount || 0);
      }
    } catch (err) {
      console.error("Failed to load college details:", err);
      showError("Failed to load partner colleges from database");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchColleges();
  }, [page, pageSize, debouncedSearchQuery, statusFilter]);

  // Extract unique cities for filter dropdown
  const cityOptions = useMemo(() => {
    const set = new Set();
    colleges.forEach((c) => {
      if (c.city && c.city.trim()) set.add(c.city.trim());
    });
    return Array.from(set).sort();
  }, [colleges]);

  // Client-side filtering by city & sorting
  const displayedColleges = useMemo(() => {
    let list = [...colleges];
    if (cityFilter !== "all") {
      list = list.filter((c) => (c.city || "").trim().toLowerCase() === cityFilter.toLowerCase());
    }
    list.sort((a, b) => {
      if (sortBy === "name-asc") {
        return (a.collegename || a.name || "").localeCompare(b.collegename || b.name || "");
      }
      return b.ID - a.ID; // default id-desc
    });
    return list;
  }, [colleges, cityFilter, sortBy]);

  const handleCardFilterClick = (filterType) => {
    setPage(1);
    if (filterType === "all") {
      setStatusFilter("");
    } else if (filterType === "active") {
      setStatusFilter((prev) => (prev === "active" ? "" : "active"));
    } else if (filterType === "inactive") {
      setStatusFilter((prev) => (prev === "inactive" ? "" : "inactive"));
    }
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("");
    setCityFilter("all");
    setSortBy("id-desc");
    setPage(1);
  };

  const handleCollegeAccess = async (college) => {
    try {
      const targetCollege = {
        id: college.ID,
        name: college.collegename || college.name,
        email: college.email,
        contact: college.contact || "",
        type: "college",
        role: "college",
        designation: "College",
        branchname: college.city || "Main Campus",
        admin: 0,
      };

      const result = await impersonateUser(targetCollege);
      if (result.success) {
        showSuccess(`Authenticated session as ${college.collegename || college.name}`);
        const landingRoute = getUserMainLandingRoute(result.user);
        window.open(landingRoute, "_blank");
      } else {
        showError(result.error || "Failed to switch into college portal session");
      }
    } catch (err) {
      console.error("Direct college switch error:", err);
      showError("Could not switch to college account");
    }
  };

  const openCreateModal = () => {
    setEditingCollege(null);
    setFormCollegeName("");
    setFormContactName("");
    setFormEmail("");
    setFormContact("");
    setFormPassword("");
    setFormCity("");
    setFormStatus(1);
    setShowModal(true);
  };

  const openEditModal = (col) => {
    setEditingCollege(col);
    setFormCollegeName(col.collegename || "");
    setFormContactName(col.name || "");
    setFormEmail(col.email || "");
    setFormContact(col.contact || "");
    setFormPassword("");
    setFormCity(col.city || "");
    setFormStatus(Number(col.status));
    setShowModal(true);
  };

  const openReportModal = (col) => {
    setReportCollege(col);
    setShowPasswordInModal(false);
    setShowReportModal(true);
  };

  const handleSaveCollege = async (e) => {
    e.preventDefault();
    if (!formCollegeName.trim()) {
      showError("College Name is required");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        collegename: formCollegeName.trim(),
        name: formContactName.trim(),
        email: formEmail.trim(),
        contact: formContact.trim(),
        city: formCity.trim(),
        status: Number(formStatus),
      };
      if (formPassword.trim()) payload.password = formPassword.trim();

      if (editingCollege) {
        await crmAPI.updateCollegeDetails(editingCollege.ID, payload);
        showSuccess("Partner college updated successfully!");
      } else {
        await crmAPI.createCollegeDetails(payload);
        showSuccess("New partner college registered successfully!");
      }

      setShowModal(false);
      fetchColleges();
    } catch (err) {
      console.error("Failed to save college partner:", err);
      showError(err.response?.data?.message || "Failed to save partner college");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCollege = async (id, name) => {
    const confirmed = await showConfirm(`Are you sure you want to delete partner college "${name || `#${id}`}"?`, {
      title: "Confirm Delete",
      confirmButtonText: "Yes, Delete",
      isDanger: true,
    });
    if (!confirmed) return;

    try {
      await crmAPI.deleteCollegeDetails(id);
      showSuccess("Partner college deleted successfully");
      fetchColleges();
    } catch (err) {
      console.error("Failed to delete college partner:", err);
      showError("Failed to delete partner college");
    }
  };

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(colleges.map((c) => c.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(
        selectedIds.map((id) => crmAPI.updateCollegeDetails(id, { status: newStatus }))
      );
      showSuccess(`Updated ${selectedIds.length} college(s) to ${newStatus === 1 ? "Active" : "Inactive"}`);
      setSelectedIds([]);
      fetchColleges();
    } catch (err) {
      showError("Failed to update selected colleges");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to permanently delete ${selectedIds.length} partner college(s)?`,
      { title: "Confirm Bulk Delete", isDanger: true }
    );
    if (!confirmed) return;

    try {
      await Promise.all(selectedIds.map((id) => crmAPI.deleteCollegeDetails(id)));
      showSuccess(`Deleted ${selectedIds.length} partner college(s) successfully`);
      setSelectedIds([]);
      fetchColleges();
    } catch (err) {
      showError("Failed to delete selected colleges");
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  // Single primary header action matching design system
  const headerActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-create"
        onClick={openCreateModal}
        title="Add Partner College"
      >
        <Plus size={16} strokeWidth={2.5} />
        <span>Add Partner College</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      actions={headerActions}
      pageName="Partner Colleges &amp; Campuses"
      title="Partner Colleges"
      icon={<Building2 size={24} className="lead-page-title-icon" />}
      subtitle="Overview and administrative management of all affiliated partner universities and design institutions."
    >
      <div className="cv-modern-container">
        {/* Navigation Tabs Header */}
        <UserNavTabs activeTab="college-details" />

        {/* 4 KPI Summary Cards Grid */}
        <div className="cv-kpi-grid" style={{ marginTop: "16px" }}>
          {/* Card 1: TOTAL PARTNER COLLEGES */}
          <div
            className={`cv-kpi-card cv-card-blue ${statusFilter === "" ? "cv-card-selected" : ""}`}
            onClick={() => handleCardFilterClick("all")}
            role="button"
            tabIndex={0}
            title="Click to view all colleges"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL COLLEGES</span>
              <span className="cv-kpi-chip cv-chip-blue">
                <Building2 size={11} /> All Campuses
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">{totalCount}</div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <Building2 size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: ACTIVE COLLEGES */}
          <div
            className={`cv-kpi-card cv-card-green ${statusFilter === "active" ? "cv-card-selected-green" : ""}`}
            onClick={() => handleCardFilterClick("active")}
            role="button"
            tabIndex={0}
            title="Click to filter active colleges"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">ACTIVE COLLEGES</span>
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

          {/* Card 3: INACTIVE COLLEGES */}
          <div
            className={`cv-kpi-card cv-card-red ${statusFilter === "inactive" ? "cv-card-selected-red" : ""}`}
            onClick={() => handleCardFilterClick("inactive")}
            role="button"
            tabIndex={0}
            title="Click to filter inactive colleges"
          >
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">INACTIVE COLLEGES</span>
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

          {/* Card 4: CAMPUS HUBS / CITIES */}
          <div className="cv-kpi-card cv-card-purple" title="Cities and regions covered by partner institutions">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">CAMPUS HUBS</span>
              <span className="cv-kpi-chip cv-chip-purple">
                <MapPin size={11} /> Pan India
              </span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">{cityOptions.length || 1}</div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <MapPin size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Integrated Filter & Search Toolbar */}
        <div className="cv-toolbar-card">
          {/* Search Box with Magnifier */}
          <div className="cv-search-container">
            <Search size={16} className="cv-search-magnifier" />
            <input
              type="text"
              className="cv-search-control"
              placeholder="Search college name, contact person, city, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery ? (
              <button
                type="button"
                className="cv-search-clear"
                onClick={() => setSearchQuery("")}
                title="Clear search"
              >
                <X size={14} />
              </button>
            ) : (
              <span className="cv-search-badge">Search</span>
            )}
          </div>

          {/* Filter Controls Group */}
          <div className="cv-controls-group">
            {/* Status Dropdown (React Select) */}
            <div style={{ minWidth: "165px" }}>
              <Select
                options={[
                  { value: "", label: `All Statuses (${totalCount})` },
                  { value: "active", label: `Active Only (${activeCount})` },
                  { value: "inactive", label: `Inactive Only (${inactiveCount})` },
                ]}
                value={
                  statusFilter === ""
                    ? { value: "", label: `All Statuses (${totalCount})` }
                    : statusFilter === "active"
                    ? { value: "active", label: `Active Only (${activeCount})` }
                    : { value: "inactive", label: `Inactive Only (${inactiveCount})` }
                }
                onChange={(opt) => {
                  setStatusFilter(opt ? opt.value : "");
                  setPage(1);
                }}
                styles={standard38SelectStyles}
                isSearchable={false}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>

            {/* City Dropdown (React Select) */}
            <div style={{ minWidth: "165px" }}>
              <Select
                options={[
                  { value: "all", label: "All Cities" },
                  ...cityOptions.map((c) => ({ value: c, label: c })),
                ]}
                value={
                  cityFilter === "all"
                    ? { value: "all", label: "All Cities" }
                    : { value: cityFilter, label: cityFilter }
                }
                onChange={(opt) => setCityFilter(opt ? opt.value : "all")}
                styles={standard38SelectStyles}
                isSearchable={true}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              />
            </div>

            {/* Sort Dropdown */}
            <div className="cv-select-wrap">
              <ArrowUpDown size={13} className="cv-select-lead-icon cv-lead-indigo" />
              <select
                className="cv-native-select cv-select-with-lead"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="id-desc">Latest First (ID)</option>
                <option value="name-asc">College Name (A-Z)</option>
              </select>
            </div>

            {/* Reset Filters Button */}
            {(searchQuery || statusFilter !== "" || cityFilter !== "all" || sortBy !== "id-desc") && (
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
              onClick={fetchColleges}
              title="Refresh colleges"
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
              <span>{selectedIds.length} college(s) selected</span>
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
                className="cv-btn-bulk cv-btn-bulk-delete"
                onClick={handleBulkDelete}
              >
                Delete Selected
              </button>
              <button
                type="button"
                className="cv-btn-bulk-clear"
                onClick={() => setSelectedIds([])}
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}

        {/* Modern Table Card */}
        <div className="cv-table-card">
          {/* Status Legend Bar (Green = Active, Red = Inactive) */}
          <div className="cv-status-legend-bar">
            <div className="cv-legend-container">
              <span className="cv-legend-title">STATUS:</span>
              <span className="cv-legend-item">
                <span className="cv-legend-dot cv-legend-dot-active" /> Active
              </span>
              <span className="cv-legend-item">
                <span className="cv-legend-dot cv-legend-dot-disabled" /> Inactive
              </span>
            </div>
            <div className="cv-table-total-count">
              Total: <b>{displayedColleges.length}</b> colleges
            </div>
          </div>

          <div className="cv-table-responsive">
            <table className="cv-modern-table">
              <thead>
                <tr>
                  <th style={{ width: "42px", textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={
                        colleges.length > 0 &&
                        colleges.every((c) => selectedIds.includes(c.ID))
                      }
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th style={{ width: "65px", textAlign: "center" }}>ID</th>
                  <th>COLLEGE / CAMPUS</th>
                  <th>PRIMARY CONTACT</th>
                  <th style={{ textAlign: "center", width: "120px" }}>STATUS</th>
                  <th style={{ textAlign: "center", width: "130px" }}>REG DATE</th>
                  <th style={{ textAlign: "right", width: "190px", paddingRight: "20px" }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <RotateCw size={28} className="cv-spinning" />
                        </div>
                        <h4>Loading Partner Colleges...</h4>
                        <p>Connecting to database and compiling partner directory.</p>
                      </div>
                    </td>
                  </tr>
                ) : displayedColleges.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <Building2 size={28} />
                        </div>
                        <h4>No Partner Colleges Found</h4>
                        <p>Try adjusting your search keywords or clear your filter criteria.</p>
                        {(searchQuery || statusFilter !== "" || cityFilter !== "all") && (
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
                  displayedColleges.map((row) => {
                    const isSelected = selectedIds.includes(row.ID);
                    const isActive = Number(row.status) === 1;
                    const avatar = getAvatarStyle(row.collegename || row.name, row.ID);
                    const initial = row.collegename
                      ? row.collegename.charAt(0).toUpperCase()
                      : row.name
                      ? row.name.charAt(0).toUpperCase()
                      : "C";

                    return (
                      <tr key={row.ID} className={isSelected ? "cv-row-selected" : ""}>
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
                            onChange={() => toggleSelect(row.ID)}
                          />
                        </td>

                        <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                          #{row.ID}
                        </td>

                        {/* College Info Stack */}
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div
                              className="cd-avatar-badge"
                              style={{
                                background: avatar.bg,
                                color: avatar.color,
                                border: `1px solid ${avatar.border}`,
                              }}
                            >
                              {initial}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                              <span
                                style={{ fontWeight: 650, fontSize: "13.5px", color: "#0f172a", cursor: "pointer" }}
                                onClick={() => openReportModal(row)}
                                title="Click to view college partner report"
                              >
                                {row.collegename || "Partner College"}
                              </span>
                              <span
                                style={{
                                  fontSize: "11.5px",
                                  color: "#64748b",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                }}
                              >
                                <MapPin size={11} /> {row.city || "Headquarters"}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Primary Contact Person */}
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span style={{ fontWeight: 600, fontSize: "13px", color: "#1e293b" }}>
                              {row.name || "Contact Person"}
                            </span>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11.5px", color: "#64748b" }}>
                              {row.contact && (
                                <a
                                  href={`https://wa.me/${row.contact.replace(/\D/g, "")}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: "#059669", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "3px" }}
                                  title="WhatsApp"
                                >
                                  <Phone size={11} /> {row.contact}
                                </a>
                              )}
                              {row.email && (
                                <span style={{ color: "#94a3b8" }}>&bull; {row.email}</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Status */}
                        <td style={{ textAlign: "center" }}>
                          <span
                            className={`cv-status-pill ${
                              isActive ? "cv-status-pill-active" : "cv-status-pill-inactive"
                            }`}
                          >
                            <span
                              className={isActive ? "cv-status-dot-active" : "cv-status-dot-inactive"}
                            ></span>
                            <span>{isActive ? "Active" : "Inactive"}</span>
                          </span>
                        </td>

                        {/* Registration Date */}
                        <td style={{ textAlign: "center", fontSize: "12.5px", color: "#64748b" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <Calendar size={12} style={{ color: "#94a3b8" }} />
                            <span>{formatDateString(row.rd)}</span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td style={{ textAlign: "right", paddingRight: "20px" }}>
                          <div className="cv-actions-row" style={{ justifyContent: "flex-end" }}>
                            {/* Direct Access Portal Button */}
                            <button
                              type="button"
                              className="cd-btn-access-compact"
                              onClick={() => handleCollegeAccess(row)}
                              title={`Direct login to ${row.collegename || row.name} dashboard`}
                            >
                              <LogIn size={12} /> Access
                            </button>

                            {/* View Full Report */}
                            <button
                              type="button"
                              className="cv-action-btn cv-action-report"
                              onClick={() => openReportModal(row)}
                              title="View College Profile & Report"
                            >
                              <Eye size={14} />
                            </button>

                            {/* Edit */}
                            <button
                              type="button"
                              className="cv-action-btn cv-action-edit"
                              onClick={() => openEditModal(row)}
                              title="Edit College Partner"
                            >
                              <Pencil size={14} />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              className="cv-action-btn cv-action-delete"
                              onClick={() => handleDeleteCollege(row.ID, row.collegename || row.name)}
                              title="Delete College Partner"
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
          {!loading && totalCount > 0 && (
            <div className="cv-table-footer">
              <div className="cv-footer-left">
                <span>
                  Showing <b>{(page - 1) * pageSize + 1}</b> to{" "}
                  <b>{Math.min(page * pageSize, totalCount)}</b> of{" "}
                  <b>{totalCount}</b> colleges
                </span>
                <div className="cv-page-size-selector">
                  <span>Per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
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
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  title="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - page) <= 1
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
                            page === p ? "cv-page-btn-active" : ""
                          }`}
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </button>
                      </div>
                    );
                  })}
                <button
                  type="button"
                  className="cv-page-btn"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  title="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* -----------------------------------------------------------------------
            MODAL 1: ADD / EDIT PARTNER COLLEGE
            ----------------------------------------------------------------------- */}
        {showModal && (
          <div className="cv-modal-backdrop" onClick={() => setShowModal(false)}>
            <div className="cv-modal-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge" style={{ background: "#eff6ff", color: "#2563eb" }}>
                    <Building2 size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">
                      {editingCollege ? `Edit: ${editingCollege.collegename || editingCollege.name}` : "Add Partner College"}
                    </h3>
                    <p className="cv-modal-subtitle">
                      Configure affiliated university details, contact info, and credentials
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

              <form onSubmit={handleSaveCollege}>
                <div className="cv-modal-body">
                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      College / Institution Name <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="cv-form-input"
                      placeholder="e.g. National Institute of Design Partner Campus"
                      value={formCollegeName}
                      onChange={(e) => setFormCollegeName(e.target.value)}
                    />
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">Contact Person Name</label>
                    <input
                      type="text"
                      className="cv-form-input"
                      placeholder="e.g. Dr. Rajesh Sharma (Dean / Director)"
                      value={formContactName}
                      onChange={(e) => setFormContactName(e.target.value)}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Official Email</label>
                      <input
                        type="email"
                        className="cv-form-input"
                        placeholder="admissions@college.edu.in"
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                      />
                    </div>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Contact Number</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="+91 98765 43210"
                        value={formContact}
                        onChange={(e) => setFormContact(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div className="cv-form-group">
                      <label className="cv-form-label">City / Region</label>
                      <input
                        type="text"
                        className="cv-form-input"
                        placeholder="e.g. New Delhi, Bengaluru"
                        value={formCity}
                        onChange={(e) => setFormCity(e.target.value)}
                      />
                    </div>
                    <div className="cv-form-group">
                      <label className="cv-form-label">Operational Status</label>
                      <select
                        className="cv-form-select"
                        value={formStatus}
                        onChange={(e) => setFormStatus(Number(e.target.value))}
                      >
                        <option value={1}>Active &amp; Operational</option>
                        <option value={0}>Disabled / Inactive</option>
                      </select>
                    </div>
                  </div>

                  <div className="cv-form-group">
                    <label className="cv-form-label">
                      Portal Login Password {editingCollege && <span style={{ color: "#94a3b8" }}>(Leave blank to keep unchanged)</span>}
                    </label>
                    <input
                      type="password"
                      className="cv-form-input"
                      placeholder={editingCollege ? "••••••••" : "Set login password for college admin"}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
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
                    <span>{submitting ? "Saving..." : "Save College"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* -----------------------------------------------------------------------
            MODAL 2: VIEW COLLEGE PARTNER REPORT
            ----------------------------------------------------------------------- */}
        {showReportModal && reportCollege && (
          <div className="cv-modal-backdrop" onClick={() => setShowReportModal(false)}>
            <div
              className="cv-modal-dialog"
              style={{ maxWidth: "600px" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cv-modal-header">
                <div className="cv-modal-title-group">
                  <div className="cv-modal-icon-badge" style={{ background: "#eff6ff", color: "#2563eb" }}>
                    <Building2 size={20} />
                  </div>
                  <div>
                    <h3 className="cv-modal-title">{reportCollege.collegename || reportCollege.name}</h3>
                    <p className="cv-modal-subtitle">
                      Partner Profile &bull; College #{reportCollege.ID} &bull;{" "}
                      {Number(reportCollege.status) === 1 ? "Active" : "Inactive"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cv-modal-close"
                  onClick={() => setShowReportModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="cv-modal-body">
                <div className="cd-report-hero">
                  <div className="cd-report-grid">
                    <div className="cd-report-item">
                      <span className="cd-report-label">College / Campus</span>
                      <span className="cd-report-val">{reportCollege.collegename || reportCollege.name}</span>
                    </div>
                    <div className="cd-report-item">
                      <span className="cd-report-label">City / Region</span>
                      <span className="cd-report-val">{reportCollege.city || "Headquarters"}</span>
                    </div>
                    <div className="cd-report-item">
                      <span className="cd-report-label">Contact Person</span>
                      <span className="cd-report-val">{reportCollege.name || "Designated Coordinator"}</span>
                    </div>
                    <div className="cd-report-item">
                      <span className="cd-report-label">Registration Date</span>
                      <span className="cd-report-val">{formatDateString(reportCollege.rd)}</span>
                    </div>
                    <div className="cd-report-item">
                      <span className="cd-report-label">Email Address</span>
                      <span className="cd-report-val">{reportCollege.email || "Not specified"}</span>
                    </div>
                    <div className="cd-report-item">
                      <span className="cd-report-label">Phone / WhatsApp</span>
                      <span className="cd-report-val">{reportCollege.contact || "Not specified"}</span>
                    </div>
                  </div>
                </div>

                {/* Credentials & Access Info Box */}
                <div className="cd-report-creds-box">
                  <div className="cd-report-creds-title">
                    <ShieldCheck size={16} style={{ color: "#2563eb" }} />
                    College Admin Portal Credentials
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "13px" }}>
                    <div>
                      <span style={{ color: "#64748b", fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Username / Email</span>
                      <div style={{ fontWeight: 600, color: "#1e293b", marginTop: "2px" }}>{reportCollege.email || reportCollege.name}</div>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>Password</span>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
                        <span style={{ fontWeight: 600, color: "#1e293b", fontFamily: showPasswordInModal ? "inherit" : "monospace" }}>
                          {showPasswordInModal ? reportCollege.password || "No password set" : "••••••••"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPasswordInModal(!showPasswordInModal)}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b", padding: "2px" }}
                          title={showPasswordInModal ? "Hide password" : "Show password"}
                        >
                          {showPasswordInModal ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="cv-modal-footer" style={{ justifyContent: "space-between" }}>
                <button
                  type="button"
                  className="cd-btn-access-compact"
                  onClick={() => {
                    setShowReportModal(false);
                    handleCollegeAccess(reportCollege);
                  }}
                >
                  <LogIn size={13} /> Log into College Dashboard
                </button>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    className="cv-btn-modal-cancel"
                    onClick={() => setShowReportModal(false)}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="cv-btn-modal-submit"
                    onClick={() => {
                      setShowReportModal(false);
                      openEditModal(reportCollege);
                    }}
                  >
                    <Pencil size={14} />
                    <span>Edit Partner</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default CollegeDetailsPage;
