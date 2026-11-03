import React, { useState, useEffect, useMemo } from "react";
import {
  Building2,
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
  Phone,
  Mail,
  LogIn,
  ExternalLink,
  ShieldCheck,
  ChevronRight,
  UserCheck,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import UserNavTabs from "../components/common/UserNavTabs";
import { crmAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import useDebounce from "../hooks/useDebounce";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CentreDetailsView.css";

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

export const CentreDetailsView = ({ onRefresh, embedded = false, initialTab = "centres" }) => {
  const { impersonateUser } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab); // "centres" | "colleges"

  // ---------------------------------------------------------------------------
  // CENTRES / BRANCHES STATE
  // ---------------------------------------------------------------------------
  const [branches, setBranches] = useState([]);
  const [counselors, setCounselors] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(true);

  // Search & Filter
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [counselorFilter, setCounselorFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);

  // Create / Edit Drawer
  const [showDrawer, setShowDrawer] = useState(false);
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
  // PARTNER COLLEGES STATE
  // ---------------------------------------------------------------------------
  const [colleges, setColleges] = useState([]);
  const [loadingColleges, setLoadingColleges] = useState(false);
  const [collegeSearch, setCollegeSearch] = useState("");
  const debouncedCollegeSearch = useDebounce(collegeSearch, 300);
  const [collegeStatusFilter, setCollegeStatusFilter] = useState("all");
  const [showCollegeModal, setShowCollegeModal] = useState(false);
  const [editingCollege, setEditingCollege] = useState(null);
  const [formColName, setFormColName] = useState("");
  const [formColContactName, setFormColContactName] = useState("");
  const [formColEmail, setFormColEmail] = useState("");
  const [formColContact, setFormColContact] = useState("");
  const [formColCity, setFormColCity] = useState("");
  const [formColPassword, setFormColPassword] = useState("");
  const [formColStatus, setFormColStatus] = useState(1);

  // ---------------------------------------------------------------------------
  // DATA FETCHING
  // ---------------------------------------------------------------------------
  const fetchCentreData = async () => {
    setLoadingBranches(true);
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
      setLoadingBranches(false);
    }
  };

  const fetchCollegeData = async () => {
    setLoadingColleges(true);
    try {
      const res = await crmAPI.getCollegeDetails({ limit: 100 });
      if (res.data?.success) {
        setColleges(res.data.colleges || []);
      }
    } catch (err) {
      console.error("Failed to load partner colleges:", err);
    } finally {
      setLoadingColleges(false);
    }
  };

  useEffect(() => {
    fetchCentreData();
    fetchCollegeData();
  }, []);

  // ---------------------------------------------------------------------------
  // FILTERED LISTS & COMPUTED STATS
  // ---------------------------------------------------------------------------
  const filteredBranches = useMemo(() => {
    return branches.filter((item) => {
      if (statusFilter === "active" && Number(item.status) !== 1) return false;
      if (statusFilter === "inactive" && Number(item.status) !== 0) return false;
      if (counselorFilter !== "all" && String(item.assignid) !== String(counselorFilter)) return false;

      if (debouncedSearch.trim() !== "") {
        const q = debouncedSearch.toLowerCase().trim();
        const matchesName = (item.branchname || "").toLowerCase().includes(q);
        const matchesAddress = (item.address || "").toLowerCase().includes(q);
        const matchesCounselor = (item.counselor_name || "").toLowerCase().includes(q);
        const matchesId = String(item.ID).includes(q);
        return matchesName || matchesAddress || matchesCounselor || matchesId;
      }
      return true;
    });
  }, [branches, statusFilter, counselorFilter, debouncedSearch]);

  const filteredColleges = useMemo(() => {
    return colleges.filter((c) => {
      if (collegeStatusFilter === "active" && Number(c.status) !== 1) return false;
      if (collegeStatusFilter === "inactive" && Number(c.status) !== 0) return false;

      if (debouncedCollegeSearch.trim() !== "") {
        const q = debouncedCollegeSearch.toLowerCase().trim();
        const matchesName = (c.collegename || "").toLowerCase().includes(q);
        const matchesContact = (c.name || "").toLowerCase().includes(q);
        const matchesCity = (c.city || "").toLowerCase().includes(q);
        const matchesEmail = (c.email || "").toLowerCase().includes(q);
        return matchesName || matchesContact || matchesCity || matchesEmail;
      }
      return true;
    });
  }, [colleges, collegeStatusFilter, debouncedCollegeSearch]);

  const totalCentres = branches.length;
  const activeCentres = branches.filter((b) => Number(b.status) === 1).length;
  const inactiveCentres = totalCentres - activeCentres;
  const totalColleges = colleges.length;
  const activeColleges = colleges.filter((c) => Number(c.status) === 1).length;

  // Map batches count to each branch
  const getBranchBatches = (branchName, branchId) => {
    if (!branchName) return [];
    return batches.filter(
      (b) =>
        (b.center_name && b.center_name.toLowerCase() === branchName.toLowerCase()) ||
        (b.branchid && Number(b.branchid) === Number(branchId))
    );
  };

  // ---------------------------------------------------------------------------
  // HANDLERS FOR CENTRES / BRANCHES
  // ---------------------------------------------------------------------------
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredBranches.map((b) => b.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormAddress("");
    setFormAssignId(counselors[0]?.ID || 0);
    setFormStatus(1);
    setShowDrawer(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormName(item.branchname || "");
    setFormAddress(item.address || "");
    setFormAssignId(Number(item.assignid || 0));
    setFormStatus(Number(item.status));
    setShowDrawer(true);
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
        const res = await crmAPI.updateBranch(editingItem.ID, payload);
        if (res.data?.success) {
          showSuccess("Centre details updated successfully!");
          setShowDrawer(false);
          await fetchCentreData();
          if (onRefresh) onRefresh();
        } else {
          showError(res.data?.message || "Failed to update centre");
        }
      } else {
        const res = await crmAPI.createBranch(payload);
        if (res.data?.success) {
          showSuccess("New centre created successfully!");
          setShowDrawer(false);
          await fetchCentreData();
          if (onRefresh) onRefresh();
        } else {
          showError(res.data?.message || "Failed to create centre");
        }
      }
    } catch (err) {
      console.error("Save centre error:", err);
      showError(err.response?.data?.message || "Error saving centre to database");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCentre = async (id, name) => {
    const confirmed = await showConfirm(`Are you sure you want to delete centre "${name}"?`, {
      title: "Confirm Delete",
      confirmButtonText: "Yes, Delete Centre",
      isDanger: true,
    });
    if (!confirmed) return;
    try {
      await crmAPI.deleteBranch(id);
      showSuccess(`Centre "${name}" deleted successfully`);
      await fetchCentreData();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to delete centre");
    }
  };

  const handleBulkStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Set ${selectedIds.length} selected centre(s) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      }
    );
    if (!confirmed) return;
    try {
      await Promise.all(selectedIds.map((id) => crmAPI.updateBranch(id, { status: newStatus })));
      showSuccess(`Updated ${selectedIds.length} centre(s) to ${actionText}`);
      setSelectedIds([]);
      await fetchCentreData();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to update status");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to delete ${selectedIds.length} selected centre(s)?`,
      {
        title: "Confirm Bulk Delete",
        confirmButtonText: "Yes, Delete All",
        isDanger: true,
      }
    );
    if (!confirmed) return;
    try {
      await Promise.all(selectedIds.map((id) => crmAPI.deleteBranch(id)));
      showSuccess(`Deleted ${selectedIds.length} centre(s) successfully`);
      setSelectedIds([]);
      await fetchCentreData();
      if (onRefresh) onRefresh();
    } catch (err) {
      showError("Failed to delete centres");
    }
  };

  // ---------------------------------------------------------------------------
  // HANDLERS FOR PARTNER COLLEGES
  // ---------------------------------------------------------------------------
  const handleCollegeAccess = async (college) => {
    try {
      const payload = {
        id: college.ID,
        name: college.collegename || college.name,
        email: college.email,
        contact: college.contact || "",
        role: "College",
        type: "College",
        admin: 0,
        designation: "College",
        center: college.city || "Delhi",
        permissions: "50",
        collegelist: String(college.ID),
        collegename: college.collegename,
      };
      await impersonateUser(payload);
      showSuccess(`Accessing portal as ${college.collegename || college.name}...`);
      window.location.href = "/college-leads";
    } catch (err) {
      showError("Failed to start impersonation");
    }
  };

  const openCreateCollege = () => {
    setEditingCollege(null);
    setFormColName("");
    setFormColContactName("");
    setFormColEmail("");
    setFormColContact("");
    setFormColCity("");
    setFormColPassword("");
    setFormColStatus(1);
    setShowCollegeModal(true);
  };

  const openEditCollege = (col) => {
    setEditingCollege(col);
    setFormColName(col.collegename || "");
    setFormColContactName(col.name || "");
    setFormColEmail(col.email || "");
    setFormColContact(col.contact || "");
    setFormColCity(col.city || "");
    setFormColPassword("");
    setFormColStatus(Number(col.status));
    setShowCollegeModal(true);
  };

  const handleSaveCollege = async (e) => {
    e.preventDefault();
    if (!formColName.trim()) {
      showError("College Name is required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        collegename: formColName.trim(),
        name: formColContactName.trim(),
        email: formColEmail.trim(),
        contact: formColContact.trim(),
        city: formColCity.trim(),
        status: Number(formColStatus),
      };
      if (formColPassword) payload.password = formColPassword;

      if (editingCollege) {
        await crmAPI.updateCollegeDetails(editingCollege.ID, payload);
        showSuccess("Partner college updated successfully!");
      } else {
        await crmAPI.createCollegeDetails(payload);
        showSuccess("Partner college registered successfully!");
      }
      setShowCollegeModal(false);
      fetchCollegeData();
    } catch (err) {
      showError("Failed to save college partner");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCollege = async (id, name) => {
    const confirmed = await showConfirm(`Are you sure you want to delete partner college "${name}"?`, {
      title: "Confirm Delete",
      confirmButtonText: "Yes, Delete",
      isDanger: true,
    });
    if (!confirmed) return;
    try {
      await crmAPI.deleteCollegeDetails(id);
      showSuccess("College partner removed successfully");
      fetchCollegeData();
    } catch (err) {
      showError("Failed to delete college partner");
    }
  };

  // ---------------------------------------------------------------------------
  // MAIN CONTENT RENDER
  // ---------------------------------------------------------------------------
  const content = (
    <div className={`cntr-page-wrapper ${embedded ? "cntr-embedded" : ""}`}>
      {/* Upper Navigation Tabs */}
      {!embedded && (
        <div className="cntr-nav-tabs-wrap">
          <ul className="cntr-nav-tabs">
            <li>
              <button
                type="button"
                className={`cntr-tab-btn ${activeTab === "centres" ? "active" : ""}`}
                onClick={() => setActiveTab("centres")}
              >
                <Building size={16} />
                <span>Pahal Coaching Centres &amp; Campuses</span>
                <span className="cntr-tab-badge">{totalCentres}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className={`cntr-tab-btn ${activeTab === "colleges" ? "active" : ""}`}
                onClick={() => setActiveTab("colleges")}
              >
                <Building2 size={16} />
                <span>Partner Colleges &amp; Institutions</span>
                <span className="cntr-tab-badge">{totalColleges}</span>
              </button>
            </li>
          </ul>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {activeTab === "centres" ? (
              <button type="button" className="cntr-btn-create" onClick={openCreateModal}>
                <Plus size={15} /> Add New Centre
              </button>
            ) : (
              <button type="button" className="cntr-btn-create" onClick={openCreateCollege}>
                <Plus size={15} /> Add Partner College
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Metric Summary Cards */}
      <div className="cntr-kpi-grid">
        <div className="cntr-kpi-card cntr-kpi-blue">
          <div className="cntr-kpi-info">
            <span className="cntr-kpi-value">{totalCentres}</span>
            <span className="cntr-kpi-label">Total Coaching Centres</span>
          </div>
          <div className="cntr-kpi-icon">
            <Building size={22} />
          </div>
        </div>

        <div className="cntr-kpi-card cntr-kpi-green">
          <div className="cntr-kpi-info">
            <span className="cntr-kpi-value">{activeCentres}</span>
            <span className="cntr-kpi-label">Active Centres</span>
          </div>
          <div className="cntr-kpi-icon">
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="cntr-kpi-card cntr-kpi-indigo">
          <div className="cntr-kpi-info">
            <span className="cntr-kpi-value">{totalColleges}</span>
            <span className="cntr-kpi-label">Partner Colleges</span>
          </div>
          <div className="cntr-kpi-icon">
            <Building2 size={22} />
          </div>
        </div>

        <div className="cntr-kpi-card cntr-kpi-amber">
          <div className="cntr-kpi-info">
            <span className="cntr-kpi-value">{batches.length}</span>
            <span className="cntr-kpi-label">Active Batches Across India</span>
          </div>
          <div className="cntr-kpi-icon">
            <GraduationCap size={22} />
          </div>
        </div>
      </div>

      {/* -----------------------------------------------------------------------
          TAB 1: PAHAL COACHING CENTRES & CAMPUSES
          ----------------------------------------------------------------------- */}
      {activeTab === "centres" && (
        <>
          {/* Filter & Search Toolbar */}
          <div className="cntr-toolbar">
            <div className="cntr-toolbar-left">
              <div className="cntr-search-box">
                <Search size={15} className="cntr-search-icon" />
                <input
                  type="text"
                  className="cntr-search-input"
                  placeholder="Search centre, location, address, counselor..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {/* Status Pills */}
              <div className="cntr-pills-group">
                <button
                  type="button"
                  className={`cntr-pill-item ${statusFilter === "all" ? "active" : ""}`}
                  onClick={() => setStatusFilter("all")}
                >
                  All ({totalCentres})
                </button>
                <button
                  type="button"
                  className={`cntr-pill-item ${statusFilter === "active" ? "active" : ""}`}
                  onClick={() => setStatusFilter("active")}
                >
                  Active ({activeCentres})
                </button>
                <button
                  type="button"
                  className={`cntr-pill-item ${statusFilter === "inactive" ? "active" : ""}`}
                  onClick={() => setStatusFilter("inactive")}
                >
                  Inactive ({inactiveCentres})
                </button>
              </div>
            </div>

            <div className="cntr-toolbar-right">
              {/* Counselor Filter Dropdown */}
              <div style={{ minWidth: "200px" }}>
                <Select
                  options={[
                    { value: "all", label: "All Counselors" },
                    ...counselors.map((c) => ({
                      value: String(c.ID),
                      label: `[#${c.ID}] ${c.name}`,
                    })),
                  ]}
                  value={{
                    value: counselorFilter,
                    label:
                      counselorFilter === "all"
                        ? "All Counselors"
                        : counselors.find((c) => String(c.ID) === String(counselorFilter))?.name || "Selected",
                  }}
                  onChange={(opt) => setCounselorFilter(opt ? opt.value : "all")}
                  styles={standard38SelectStyles}
                  isSearchable
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                />
              </div>

              {(search || statusFilter !== "all" || counselorFilter !== "all") && (
                <button
                  type="button"
                  className="cntr-btn-reset"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                    setCounselorFilter("all");
                  }}
                >
                  <RotateCcw size={13} /> Reset
                </button>
              )}

              {embedded && (
                <button type="button" className="cntr-btn-create" onClick={openCreateModal}>
                  <Plus size={14} /> Add Centre
                </button>
              )}
            </div>
          </div>

          {/* Bulk Action Bar */}
          {selectedIds.length > 0 && (
            <div className="cntr-bulk-bar">
              <div className="cntr-bulk-left">
                <CheckCircle2 size={16} />
                <span>{selectedIds.length} centre(s) selected</span>
              </div>
              <div className="cntr-bulk-actions">
                <button
                  type="button"
                  className="cntr-bulk-btn cntr-bulk-btn-active"
                  onClick={() => handleBulkStatus(1)}
                >
                  Set Active
                </button>
                <button
                  type="button"
                  className="cntr-bulk-btn cntr-bulk-btn-inactive"
                  onClick={() => handleBulkStatus(0)}
                >
                  Set Inactive
                </button>
                <button
                  type="button"
                  className="cntr-bulk-btn cntr-bulk-btn-delete"
                  onClick={handleBulkDelete}
                >
                  <Trash2 size={13} /> Delete Selected
                </button>
              </div>
            </div>
          )}

          {/* Centre Details Data Table */}
          <div className="cntr-table-card">
            <div className="cntr-table-responsive">
              <table className="cntr-table">
                <thead>
                  <tr>
                    <th style={{ width: "45px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredBranches.length > 0 &&
                          selectedIds.length === filteredBranches.length
                        }
                        onChange={handleSelectAll}
                      />
                    </th>
                    <th style={{ width: "60px", textAlign: "center" }}>ID</th>
                    <th>CENTRE / CAMPUS</th>
                    <th>ACADEMIC COUNSELOR</th>
                    <th style={{ textAlign: "center", width: "140px" }}>BATCHES</th>
                    <th style={{ textAlign: "center", width: "120px" }}>STATUS</th>
                    <th style={{ textAlign: "center", width: "160px" }}>CREATED ON</th>
                    <th style={{ textAlign: "right", width: "120px", paddingRight: "20px" }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingBranches ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        Loading Coaching Centres from MySQL database...
                      </td>
                    </tr>
                  ) : filteredBranches.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        No coaching centres found matching your search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredBranches.map((item) => {
                      const isSelected = selectedIds.includes(item.ID);
                      const isActive = Number(item.status) === 1;
                      const avatar = getAvatarStyle(item.branchname, item.ID);
                      const initial = item.branchname ? item.branchname.charAt(0).toUpperCase() : "C";
                      const centreBatches = getBranchBatches(item.branchname, item.ID);

                      return (
                        <tr key={item.ID} className={isSelected ? "cntr-row-selected" : ""}>
                          <td style={{ textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleSelectOne(item.ID)}
                            />
                          </td>

                          <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                            #{item.ID}
                          </td>

                          {/* Centre Title Cell */}
                          <td>
                            <div className="cntr-title-cell">
                              <div
                                className="cntr-avatar"
                                style={{
                                  background: avatar.bg,
                                  color: avatar.color,
                                  border: `1px solid ${avatar.border}`,
                                }}
                              >
                                {initial}
                              </div>
                              <div
                                className="cntr-name-wrap"
                                role="button"
                                tabIndex={0}
                                onClick={() => openViewDetail(item)}
                                title="Click to view full centre details and assigned batches"
                                style={{ cursor: "pointer" }}
                              >
                                <span className="cntr-name">{item.branchname}</span>
                                <span className="cntr-address-sub">
                                  <MapPin size={11} />
                                  {item.address || "Main City Campus, Regional Zone"}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Counselor Cell */}
                          <td>
                            <div className="cntr-counselor-cell">
                              <span className="cntr-counselor-badge">
                                <UserCheck size={13} style={{ color: "#2563eb" }} />
                                <span>{item.counselor_name || "Faculty Counselor"}</span>
                                {item.assignid > 0 && (
                                  <span className="cntr-counselor-id">[#{item.assignid}]</span>
                                )}
                              </span>
                            </div>
                          </td>

                          {/* Batches count */}
                          <td style={{ textAlign: "center" }}>
                            <button
                              type="button"
                              onClick={() => openViewDetail(item)}
                              style={{
                                background: centreBatches.length > 0 ? "#eff6ff" : "#f1f5f9",
                                color: centreBatches.length > 0 ? "#1d4ed8" : "#64748b",
                                border: centreBatches.length > 0 ? "1px solid #bfdbfe" : "1px solid #e2e8f0",
                                padding: "4px 10px",
                                borderRadius: "6px",
                                fontSize: "12px",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                              title="View assigned batches"
                            >
                              {centreBatches.length} {centreBatches.length === 1 ? "Batch" : "Batches"}
                            </button>
                          </td>

                          {/* Status */}
                          <td style={{ textAlign: "center" }}>
                            <span className={`cntr-status-badge ${isActive ? "cntr-status-active" : "cntr-status-inactive"}`}>
                              <span className="cntr-dot"></span>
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
                            <div className="cntr-actions-cell">
                              <button
                                type="button"
                                className="cntr-btn-icon cntr-btn-view"
                                onClick={() => openViewDetail(item)}
                                title="View Centre Details"
                              >
                                <Eye size={14} />
                              </button>
                              <button
                                type="button"
                                className="cntr-btn-icon cntr-btn-edit"
                                onClick={() => openEditModal(item)}
                                title="Edit Centre"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="cntr-btn-icon cntr-btn-delete"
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
          </div>
        </>
      )}

      {/* -----------------------------------------------------------------------
          TAB 2: PARTNER COLLEGES & UNIVERSITIES
          ----------------------------------------------------------------------- */}
      {activeTab === "colleges" && (
        <>
          {/* Filter Toolbar for Colleges */}
          <div className="cntr-toolbar">
            <div className="cntr-toolbar-left">
              <div className="cntr-search-box">
                <Search size={15} className="cntr-search-icon" />
                <input
                  type="text"
                  className="cntr-search-input"
                  placeholder="Search partner college, contact person, city..."
                  value={collegeSearch}
                  onChange={(e) => setCollegeSearch(e.target.value)}
                />
              </div>

              <div className="cntr-pills-group">
                <button
                  type="button"
                  className={`cntr-pill-item ${collegeStatusFilter === "all" ? "active" : ""}`}
                  onClick={() => setCollegeStatusFilter("all")}
                >
                  All ({totalColleges})
                </button>
                <button
                  type="button"
                  className={`cntr-pill-item ${collegeStatusFilter === "active" ? "active" : ""}`}
                  onClick={() => setCollegeStatusFilter("active")}
                >
                  Active ({activeColleges})
                </button>
                <button
                  type="button"
                  className={`cntr-pill-item ${collegeStatusFilter === "inactive" ? "active" : ""}`}
                  onClick={() => setCollegeStatusFilter("inactive")}
                >
                  Inactive ({totalColleges - activeColleges})
                </button>
              </div>
            </div>

            <div className="cntr-toolbar-right">
              <button type="button" className="cntr-btn-create" onClick={openCreateCollege}>
                <Plus size={14} /> Add Partner College
              </button>
            </div>
          </div>

          {/* Colleges Table */}
          <div className="cntr-table-card">
            <div className="cntr-table-responsive">
              <table className="cntr-table">
                <thead>
                  <tr>
                    <th style={{ width: "60px", textAlign: "center" }}>ID</th>
                    <th>COLLEGE / INSTITUTION</th>
                    <th>CONTACT PERSON</th>
                    <th>CITY / REGION</th>
                    <th style={{ textAlign: "center", width: "120px" }}>STATUS</th>
                    <th style={{ textAlign: "right", width: "180px", paddingRight: "20px" }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingColleges ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        Loading Partner Colleges from database...
                      </td>
                    </tr>
                  ) : filteredColleges.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        No partner colleges found.
                      </td>
                    </tr>
                  ) : (
                    filteredColleges.map((col) => {
                      const isActive = Number(col.status) === 1;
                      const avatar = getAvatarStyle(col.collegename, col.ID);
                      const initial = col.collegename ? col.collegename.charAt(0).toUpperCase() : "C";

                      return (
                        <tr key={col.ID}>
                          <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                            #{col.ID}
                          </td>

                          <td>
                            <div className="cntr-title-cell">
                              <div
                                className="cntr-avatar"
                                style={{
                                  background: avatar.bg,
                                  color: avatar.color,
                                  border: `1px solid ${avatar.border}`,
                                }}
                              >
                                {initial}
                              </div>
                              <div className="cntr-name-wrap">
                                <span className="cntr-name">{col.collegename || "Partner College"}</span>
                                <span className="cntr-address-sub">
                                  <Mail size={11} /> {col.email || "No email"}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div style={{ fontWeight: 600, color: "#1e293b" }}>{col.name || "-"}</div>
                            {col.contact && (
                              <div style={{ fontSize: "12px", color: "#2563eb", display: "inline-flex", alignItems: "center", gap: "3px" }}>
                                <Phone size={10} /> {col.contact}
                              </div>
                            )}
                          </td>

                          <td>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#475569" }}>
                              <MapPin size={12} style={{ color: "#94a3b8" }} />
                              <span>{col.city || "Headquarters"}</span>
                            </span>
                          </td>

                          <td style={{ textAlign: "center" }}>
                            <span className={`cntr-status-badge ${isActive ? "cntr-status-active" : "cntr-status-inactive"}`}>
                              <span className="cntr-dot"></span>
                              <span>{isActive ? "Active" : "Inactive"}</span>
                            </span>
                          </td>

                          <td style={{ textAlign: "right", paddingRight: "20px" }}>
                            <div className="cntr-actions-cell">
                              <button
                                type="button"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  background: "#eff6ff",
                                  color: "#1d4ed8",
                                  border: "1px solid #bfdbfe",
                                  padding: "4px 8px",
                                  borderRadius: "6px",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                                onClick={() => handleCollegeAccess(col)}
                                title="Login directly to College Partner Dashboard"
                              >
                                <LogIn size={12} /> Access
                              </button>
                              <button
                                type="button"
                                className="cntr-btn-icon cntr-btn-edit"
                                onClick={() => openEditCollege(col)}
                                title="Edit College"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="cntr-btn-icon cntr-btn-delete"
                                onClick={() => handleDeleteCollege(col.ID, col.collegename)}
                                title="Delete College"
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
        </>
      )}

      {/* -----------------------------------------------------------------------
          SLIDE-IN RIGHT DRAWER: CREATE / EDIT CENTRE
          ----------------------------------------------------------------------- */}
      {showDrawer && (
        <div className="cntr-drawer-overlay" onClick={() => setShowDrawer(false)}>
          <div className="cntr-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="cntr-drawer-header">
              <div className="cntr-drawer-title-wrap">
                <div className="cntr-drawer-title-icon">
                  <Building size={18} />
                </div>
                <h3>{editingItem ? `Edit Centre: ${editingItem.branchname}` : "Create New Coaching Centre"}</h3>
              </div>
              <button
                type="button"
                className="cntr-drawer-close"
                onClick={() => setShowDrawer(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCentre} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
              <div className="cntr-drawer-body">
                <div className="cntr-form-group">
                  <label className="cntr-form-label">
                    Centre / Campus Name <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="cntr-form-input"
                    placeholder="e.g. Hauz Khas, Mumbai - Andheri, Lucknow, Jaipur"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                  />
                </div>

                <div className="cntr-form-group">
                  <label className="cntr-form-label">Location / Address Details</label>
                  <textarea
                    className="cntr-form-textarea"
                    placeholder="Full campus street address, building, landmark, pincode..."
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                  />
                </div>

                <div className="cntr-form-group">
                  <label className="cntr-form-label">Assigned Academic Counselor / Branch Manager</label>
                  <Select
                    options={[
                      { value: "0", label: "-- Select Counselor --" },
                      ...counselors.map((c) => ({
                        value: String(c.ID),
                        label: `[#${c.ID}] ${c.name} ${c.email ? `(${c.email})` : ""}`,
                      })),
                    ]}
                    value={
                      formAssignId
                        ? {
                            value: String(formAssignId),
                            label: counselors.find((c) => c.ID === formAssignId)?.name
                              ? `[#${formAssignId}] ${counselors.find((c) => c.ID === formAssignId)?.name}`
                              : `[#${formAssignId}] Assigned Staff`,
                          }
                        : { value: "0", label: "-- Select Counselor --" }
                    }
                    onChange={(opt) => setFormAssignId(opt ? Number(opt.value) : 0)}
                    styles={standard38SelectStyles}
                    isSearchable
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  />
                </div>

                <div className="cntr-form-group">
                  <label className="cntr-form-label">Operational Status</label>
                  <Select
                    options={[
                      { value: "1", label: "Active (Operational)" },
                      { value: "0", label: "Inactive (Temporarily Suspended)" },
                    ]}
                    value={{
                      value: String(formStatus),
                      label: formStatus === 1 ? "Active (Operational)" : "Inactive (Temporarily Suspended)",
                    }}
                    onChange={(opt) => setFormStatus(opt ? Number(opt.value) : 1)}
                    styles={standard38SelectStyles}
                    isSearchable={false}
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  />
                </div>
              </div>

              <div className="cntr-drawer-footer">
                <button
                  type="button"
                  className="cntr-btn-cancel"
                  onClick={() => setShowDrawer(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cntr-btn-submit"
                >
                  {submitting ? "Saving..." : editingItem ? "Update Centre" : "Create Centre"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* -----------------------------------------------------------------------
          MODAL: VIEW CENTRE PROFILE & BATCHES
          ----------------------------------------------------------------------- */}
      {showDetailModal && detailItem && (
        <div className="cntr-modal-overlay" onClick={() => setShowDetailModal(false)}>
          <div className="cntr-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="cntr-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Building size={20} />
                <h3>Centre Overview: {detailItem.branchname}</h3>
              </div>
              <button
                type="button"
                className="cntr-drawer-close"
                style={{ color: "#fff" }}
                onClick={() => setShowDetailModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="cntr-modal-body">
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "16px", background: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
                <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: "#dbeafe", color: "#1d4ed8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: 800 }}>
                  {detailItem.branchname ? detailItem.branchname.charAt(0).toUpperCase() : "C"}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
                    {detailItem.branchname}
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#64748b", display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                    <MapPin size={12} /> {detailItem.address || "Pahal Design Regional Study Campus"}
                  </div>
                </div>
                <span className={`cntr-status-badge ${Number(detailItem.status) === 1 ? "cntr-status-active" : "cntr-status-inactive"}`}>
                  <span className="cntr-dot"></span>
                  <span>{Number(detailItem.status) === 1 ? "Active Centre" : "Inactive"}</span>
                </span>
              </div>

              {/* Counselor Information */}
              <div style={{ background: "#f8fafc", padding: "14px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                  Assigned Academic Counselor / Head
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontWeight: 700, fontSize: "14px", color: "#1e293b" }}>
                    {detailItem.counselor_name || "Head Counselor"}
                  </span>
                  {detailItem.assignid > 0 && (
                    <span style={{ fontSize: "12px", background: "#e2e8f0", color: "#475569", padding: "2px 8px", borderRadius: "4px", fontWeight: 600 }}>
                      User ID: #{detailItem.assignid}
                    </span>
                  )}
                </div>
              </div>

              {/* Scheduled Batches at this Centre */}
              <div>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a", marginBottom: "10px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span>Active Batches Scheduled at this Centre</span>
                  <span style={{ fontSize: "12px", color: "#2563eb" }}>
                    {getBranchBatches(detailItem.branchname, detailItem.ID).length} Batches
                  </span>
                </div>

                {getBranchBatches(detailItem.branchname, detailItem.ID).length === 0 ? (
                  <div style={{ padding: "20px", background: "#f8fafc", borderRadius: "8px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                    No ongoing batches currently assigned to this centre.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {getBranchBatches(detailItem.branchname, detailItem.ID).map((b) => (
                      <div
                        key={b.ID}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "10px 14px",
                          background: "#ffffff",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "13.5px", color: "#0f172a" }}>
                            {b.batchname}
                          </div>
                          <div style={{ fontSize: "12px", color: "#64748b" }}>
                            Course: {b.coursename || b.package || "Design Prep"} &bull; Year: {b.year || "2026"}
                          </div>
                        </div>
                        <span className={`cntr-status-badge ${Number(b.status) === 1 ? "cntr-status-active" : "cntr-status-inactive"}`} style={{ fontSize: "11px", padding: "2px 8px" }}>
                          {Number(b.status) === 1 ? "Active" : "Closed"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* -----------------------------------------------------------------------
          MODAL: ADD / EDIT PARTNER COLLEGE
          ----------------------------------------------------------------------- */}
      {showCollegeModal && (
        <div className="cntr-modal-overlay" onClick={() => setShowCollegeModal(false)}>
          <div className="cntr-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="cntr-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Building2 size={20} />
                <h3>{editingCollege ? "Edit Partner College" : "Register New Partner College"}</h3>
              </div>
              <button
                type="button"
                className="cntr-drawer-close"
                style={{ color: "#fff" }}
                onClick={() => setShowCollegeModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCollege}>
              <div className="cntr-modal-body">
                <div className="cntr-form-group">
                  <label className="cntr-form-label">
                    College / Institution Name <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="cntr-form-input"
                    placeholder="e.g. National Institute of Design Partner Campus"
                    value={formColName}
                    onChange={(e) => setFormColName(e.target.value)}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                  <div className="cntr-form-group">
                    <label className="cntr-form-label">Contact Person Name</label>
                    <input
                      type="text"
                      className="cntr-form-input"
                      placeholder="e.g. Dr. Rajesh Sharma"
                      value={formColContactName}
                      onChange={(e) => setFormColContactName(e.target.value)}
                    />
                  </div>

                  <div className="cntr-form-group">
                    <label className="cntr-form-label">Contact Mobile</label>
                    <input
                      type="text"
                      className="cntr-form-input"
                      placeholder="e.g. 9876543210"
                      value={formColContact}
                      onChange={(e) => setFormColContact(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                  <div className="cntr-form-group">
                    <label className="cntr-form-label">Official Email</label>
                    <input
                      type="email"
                      className="cntr-form-input"
                      placeholder="e.g. admissions@college.edu"
                      value={formColEmail}
                      onChange={(e) => setFormColEmail(e.target.value)}
                    />
                  </div>

                  <div className="cntr-form-group">
                    <label className="cntr-form-label">City / Headquarters</label>
                    <input
                      type="text"
                      className="cntr-form-input"
                      placeholder="e.g. Delhi, Ahmedabad, Mumbai"
                      value={formColCity}
                      onChange={(e) => setFormColCity(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                  <div className="cntr-form-group">
                    <label className="cntr-form-label">
                      {editingCollege ? "New Password (Optional)" : "Portal Login Password"}
                    </label>
                    <input
                      type="password"
                      className="cntr-form-input"
                      placeholder={editingCollege ? "Leave empty to keep current" : "Set login password"}
                      value={formColPassword}
                      onChange={(e) => setFormColPassword(e.target.value)}
                    />
                  </div>

                  <div className="cntr-form-group">
                    <label className="cntr-form-label">Status</label>
                    <Select
                      options={[
                        { value: "1", label: "Active" },
                        { value: "0", label: "Inactive" },
                      ]}
                      value={{
                        value: String(formColStatus),
                        label: formColStatus === 1 ? "Active" : "Inactive",
                      }}
                      onChange={(opt) => setFormColStatus(opt ? Number(opt.value) : 1)}
                      styles={standard38SelectStyles}
                      isSearchable={false}
                      menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                    />
                  </div>
                </div>
              </div>

              <div className="cntr-drawer-footer">
                <button
                  type="button"
                  className="cntr-btn-cancel"
                  onClick={() => setShowCollegeModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cntr-btn-submit"
                >
                  {submitting ? "Saving..." : editingCollege ? "Update College" : "Register College"}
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
      pageName="Centre &amp; Campus Directory"
      subtitle="Overview and administrative management of all Pahal Design coaching centres and partner campuses across India"
      actions={
        <button
          type="button"
          className="cntr-btn-create"
          onClick={activeTab === "centres" ? openCreateModal : openCreateCollege}
        >
          <Plus size={15} />
          <span>{activeTab === "centres" ? "Add New Centre" : "Add Partner College"}</span>
        </button>
      }
    >
      {content}
    </AdminLayout>
  );
};

export default CentreDetailsView;
