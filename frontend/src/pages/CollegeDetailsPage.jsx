import React, { useState, useEffect } from "react";
import {
  Building2,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  RotateCcw,
  Edit,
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
  FileText,
  Building,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import UserNavTabs from "../components/common/UserNavTabs";
import { useAuth } from "../context/AuthContext";
import { crmAPI } from "../services/api";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CollegeDetailsPage.css";

const formatDateString = (rdStr) => {
  if (!rdStr) return "-";
  try {
    const d = new Date(rdStr);
    if (isNaN(d.getTime())) return rdStr;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = String(d.getDate()).padStart(2, "0");
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return rdStr;
  }
};

const CollegeDetailsPage = () => {
  const { impersonateUser } = useAuth();
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);
  const [statusFilter, setStatusFilter] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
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
  const [formStatus, setFormStatus] = useState("1");

  // Dedicated College Partner Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCollege, setReportCollege] = useState(null);
  const [showPasswordInModal, setShowPasswordInModal] = useState(false);

  // React Select Options
  const statusFilterOptions = [
    { value: "", label: "-- All Statuses --" },
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
  ];

  const modalStatusOptions = [
    { value: "1", label: "Active" },
    { value: "0", label: "Inactive" },
  ];

  const handleCollegeAccess = async (college) => {
    try {
      const targetCollege = {
        id: college.ID,
        name: college.collegename || college.name,
        email: college.email,
        contact: college.contact || "",
        role: "College",
        type: "College",
        admin: 0,
        designation: "College",
        center: college.city || "Delhi",
        permissions: "50,10,9,8,6",
        collegelist: String(college.ID),
        collegename: college.collegename,
        institutename: college.collegename,
      };
      const targetPath = getUserMainLandingRoute(targetCollege, true);
      await impersonateUser(targetCollege);
      window.location.href = `${targetPath}?impersonated=true`;
    } catch (err) {
      console.error("Failed to access college panel:", err);
      showError("Failed to access college panel: " + (err?.message || "Error"));
    }
  };

  const fetchColleges = async () => {
    setLoading(true);
    try {
      const res = await crmAPI.getCollegeDetails({
        search: debouncedSearchQuery.trim() || undefined,
        status: statusFilter || undefined,
        page,
        limit: pageSize,
      });
      if (res.data?.success) {
        setColleges(res.data.colleges || []);
        setTotalCount(res.data.totalCount || 0);
        setActiveCount(res.data.activeCount || 0);
        setInactiveCount(res.data.inactiveCount || 0);
      }
    } catch (err) {
      console.error("Error fetching colleges:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [debouncedSearchQuery, statusFilter]);

  useEffect(() => {
    fetchColleges();
  }, [page, debouncedSearchQuery, statusFilter]);

  const handleSearch = () => {
    setPage(1);
    fetchColleges();
  };

  const handleReset = () => {
    setSearchQuery("");
    setStatusFilter("");
    setPage(1);
  };

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(colleges.map((c) => c.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const openCreateModal = () => {
    setEditingCollege(null);
    setFormCollegeName("");
    setFormContactName("");
    setFormEmail("");
    setFormContact("");
    setFormPassword("Pahal@321");
    setFormCity("");
    setFormStatus("1");
    setShowModal(true);
  };

  const openEditModal = (college) => {
    setEditingCollege(college);
    setFormCollegeName(college.collegename || "");
    setFormContactName(college.name || "");
    setFormEmail(college.email || "");
    setFormContact(college.contact || "");
    setFormPassword(college.password || "Pahal@321");
    setFormCity(college.city || "");
    setFormStatus(String(college.status ?? 1));
    setShowModal(true);
  };

  const openReportModal = (college) => {
    setReportCollege(college);
    setShowPasswordInModal(false);
    setShowReportModal(true);
  };

  const handleSaveCollege = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        collegename: formCollegeName,
        name: formContactName,
        email: formEmail,
        contact: formContact,
        password: formPassword,
        city: formCity,
        status: Number(formStatus),
      };
      if (editingCollege) {
        const res = await crmAPI.updateCollegeDetails(editingCollege.ID, payload);
        if (res.data?.success) {
          showSuccess("College partner updated successfully!");
          setShowModal(false);
          fetchColleges();
          if (reportCollege && reportCollege.ID === editingCollege.ID) {
            setReportCollege((prev) => ({ ...prev, ...payload }));
          }
        } else {
          showError(res.data?.message || "Failed to update college partner");
        }
      } else {
        const res = await crmAPI.createCollegeDetails(payload);
        if (res.data?.success) {
          showSuccess("College partner created successfully!");
          setShowModal(false);
          fetchColleges();
        } else {
          showError(res.data?.message || "Failed to create college partner");
        }
      }
    } catch (err) {
      console.error("Error saving college partner:", err);
      showError(err.response?.data?.message || "Error saving college partner");
    }
  };

  const handleDeleteCollege = async (id) => {
    const confirmed = await showConfirm("Are you sure you want to delete this partner college?", {
      title: "Confirm Delete",
      confirmButtonText: "Yes, Delete",
      isDanger: true,
    });
    if (confirmed) {
      try {
        const res = await crmAPI.deleteCollegeDetails(id);
        if (res.data?.success) {
          showSuccess("College partner deleted successfully!");
          fetchColleges();
        } else {
          showError(res.data?.message || "Failed to delete college partner");
        }
      } catch (err) {
        console.error("Error deleting college partner:", err);
        showError("Failed to delete college partner");
      }
    }
  };

  const handleBulkStatus = async (statusVal) => {
    if (selectedIds.length === 0) return;
    const actionText = statusVal === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Are you sure you want to set ${selectedIds.length} college partner(s) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: statusVal === 0,
      }
    );
    if (!confirmed) return;
    try {
      await Promise.all(selectedIds.map((id) => crmAPI.updateCollegeDetails(id, { status: statusVal })));
      showSuccess(`Updated status to ${actionText} for ${selectedIds.length} college partner(s).`);
      setSelectedIds([]);
      fetchColleges();
    } catch (err) {
      console.error("Error bulk updating status:", err);
      showError("Failed to update status for selected college partners.");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = await showConfirm(
      `Are you sure you want to delete ${selectedIds.length} selected college partner(s)?`,
      {
        title: "Confirm Delete",
        confirmButtonText: "Yes, Delete All",
        isDanger: true,
      }
    );
    if (!confirmed) return;
    try {
      await Promise.all(selectedIds.map((id) => crmAPI.deleteCollegeDetails(id)));
      showSuccess(`Deleted ${selectedIds.length} college partner(s) successfully.`);
      setSelectedIds([]);
      fetchColleges();
    } catch (err) {
      console.error("Error bulk deleting:", err);
      showError("Failed to delete selected college partners.");
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  const headerActions = (
    <div className="lead-header-actions">
      <button type="button" className="btn-dash-create" onClick={openCreateModal}>
        <Plus size={14} />
        <span>Add Partner College</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={headerActions} pageName="Partner Colleges &amp; Centers">
      <div className="cd-page-container">
        <UserNavTabs activeTab="colleges" />

        {/* Dynamic Metric Cards */}
        <div className="cd-kpi-row">
          <div className="cd-kpi-card blue">
            <div>
              <div className="cd-kpi-num">{totalCount}</div>
              <div className="cd-kpi-label">Total Partner Colleges</div>
            </div>
            <div className="cd-kpi-icon-wrap" style={{ color: "#3b82f6" }}>
              <Building2 size={32} />
            </div>
          </div>

          <div className="cd-kpi-card green">
            <div>
              <div className="cd-kpi-num">{activeCount}</div>
              <div className="cd-kpi-label">Active Colleges</div>
            </div>
            <div className="cd-kpi-icon-wrap" style={{ color: "#10b981" }}>
              <CheckCircle2 size={32} />
            </div>
          </div>

          <div className="cd-kpi-card red">
            <div>
              <div className="cd-kpi-num">{inactiveCount}</div>
              <div className="cd-kpi-label">Inactive Colleges</div>
            </div>
            <div className="cd-kpi-icon-wrap" style={{ color: "#ef4444" }}>
              <XCircle size={32} />
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="cd-filter-bar">
          <div className="cd-search-input-wrap">
            <input
              type="text"
              placeholder="Search College Name, Contact Person, City..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
          </div>

          <div style={{ minWidth: "160px" }}>
            <Select
              options={statusFilterOptions}
              value={statusFilterOptions.find((opt) => opt.value === statusFilter) || statusFilterOptions[0]}
              onChange={(opt) => setStatusFilter(opt ? opt.value : "")}
              isSearchable
              styles={standard38SelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
            />
          </div>

          <button type="button" className="btn-cd-search" onClick={handleSearch}>
            <Search size={14} /> Search
          </button>

          <button type="button" className="btn-cd-reset" onClick={handleReset}>
            <RotateCcw size={14} style={{ display: "inline", marginRight: "4px" }} /> Reset
          </button>
        </div>

        {/* Bulk Action Options Bar / All Records Header */}
        <div className="records-bulk-bar">
          <div className="all-records-title">All Records : {totalCount}</div>
          {selectedIds.length > 0 && (
            <div className="bulk-options-group">
              <button type="button" className="btn-bulk-delete" onClick={handleBulkDelete}>
                Delete ({selectedIds.length})
              </button>
              <button type="button" className="btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                <span className="dot-green"></span> Active
              </button>
              <button type="button" className="btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                <span className="dot-red"></span> Inactive
              </button>
            </div>
          )}
        </div>

        {/* COMPACT DATA TABLE */}
        <div className="cd-table-box">
          <div className="cd-table-wrapper">
            <table className="cd-table compact-college-table">
              <thead>
                <tr>
                  <th style={{ width: "55px", textAlign: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.length === colleges.length && colleges.length > 0}
                        onChange={toggleSelectAll}
                      />
                      <span>#</span>
                    </div>
                  </th>
                  <th>COLLEGE / CAMPUS</th>
                  <th>CONTACT PERSON</th>
                  <th style={{ width: "120px", textAlign: "center" }}>STATUS</th>
                  <th style={{ width: "120px", textAlign: "center" }}>REG DATE</th>
                  <th style={{ width: "180px", textAlign: "center" }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
                      Loading College Details from MySQL...
                    </td>
                  </tr>
                ) : colleges.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
                      No partner colleges found in the database.
                    </td>
                  </tr>
                ) : (
                  colleges.map((row, idx) => {
                    const sn = (page - 1) * pageSize + idx + 1;
                    const isActive = Number(row.status) === 1;
                    return (
                      <tr key={row.ID} className="compact-college-row">
                        <td style={{ textAlign: "center" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(row.ID)}
                              onChange={() => toggleSelect(row.ID)}
                            />
                            <span style={{ fontWeight: 700, color: "#64748b" }}>{sn}</span>
                          </div>
                        </td>

                        {/* College / Campus */}
                        <td>
                          <div
                            style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}
                            onClick={() => openReportModal(row)}
                            title="Click to view college partner report"
                          >
                            <div
                              style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "8px",
                                background: "#eff6ff",
                                color: "#1d4ed8",
                                border: "1px solid #bfdbfe",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 800,
                                fontSize: "14px",
                                flexShrink: 0,
                              }}
                            >
                              {row.collegename ? row.collegename.substring(0, 1).toUpperCase() : "C"}
                            </div>
                            <div>
                              <div className="cd-college-name">{row.collegename || "Partner College"}</div>
                              <div style={{ fontSize: "11px", color: "#6b7280", display: "flex", alignItems: "center", gap: "4px" }}>
                                <MapPin size={10} /> {row.city || "Headquarters"}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Contact Person */}
                        <td>
                          <div className="cd-contact-name">{row.name || "Contact Person"}</div>
                          <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                            {row.contact && (
                              <a
                                href={`https://wa.me/${row.contact.replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="cd-contact-mobile"
                                style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}
                              >
                                <Phone size={10} /> {row.contact}
                              </a>
                            )}
                            {row.email && (
                              <span style={{ color: "#94a3b8" }}>&bull; {row.email}</span>
                            )}
                          </div>
                        </td>

                        {/* Status */}
                        <td style={{ textAlign: "center" }}>
                          <span className={`cd-status-badge ${isActive ? "active" : "inactive"}`}>
                            {isActive ? "✔ Active" : "✖ Inactive"}
                          </span>
                        </td>

                        {/* Reg Date */}
                        <td style={{ textAlign: "center", whiteSpace: "nowrap", fontSize: "12px", color: "#475569" }}>
                          {formatDateString(row.rd)}
                        </td>

                        {/* Actions */}
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                          <div className="cd-action-btns" style={{ justifyContent: "center" }}>
                            <button
                              type="button"
                              className="btn-cd-report"
                              onClick={() => openReportModal(row)}
                              title="View Full Profile & Report"
                            >
                              <Eye size={12} /> Report
                            </button>
                            <button
                              type="button"
                              className="btn-cd-access"
                              title={`Access ${row.collegename || row.name} Panel`}
                              onClick={() => handleCollegeAccess(row)}
                            >
                              <LogIn size={12} /> Access
                            </button>
                            <button
                              type="button"
                              className="btn-cd-edit"
                              onClick={() => openEditModal(row)}
                              title="Edit College Partner"
                            >
                              <Edit size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn-cd-delete"
                              onClick={() => handleDeleteCollege(row.ID)}
                              title="Delete College Partner"
                            >
                              <Trash2 size={12} />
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

          {/* Pagination Controls */}
          <div className="cd-pagination-box">
            <div className="cd-pagination-info">
              Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, totalCount)} of {totalCount} colleges
            </div>
            {totalPages > 1 && (
              <div className="pagination">
                <span
                  onClick={() => page > 1 && setPage(page - 1)}
                  style={{ opacity: page <= 1 ? 0.5 : 1, cursor: page <= 1 ? "default" : "pointer" }}
                >
                  &laquo; Prev
                </span>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <span key={p} className={page === p ? "current" : ""} onClick={() => setPage(p)}>
                    {p}
                  </span>
                ))}
                <span
                  onClick={() => page < totalPages && setPage(page + 1)}
                  style={{ opacity: page >= totalPages ? 0.5 : 1, cursor: page >= totalPages ? "default" : "pointer" }}
                >
                  Next &raquo;
                </span>
              </div>
            )}
          </div>
        </div>

        {/* DEDICATED COLLEGE PARTNER REPORT MODAL */}
        {showReportModal && reportCollege && (
          <div className="cd-modal-overlay" onClick={() => setShowReportModal(false)}>
            <div className="cd-modal-box cd-report-modal" onClick={(e) => e.stopPropagation()}>
              <div className="cd-modal-header" style={{ background: "linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Building2 size={20} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>College Partner Profile &amp; Report</h3>
                    <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.85)" }}>
                      Partner ID: #{reportCollege.ID} &bull; Reg: {formatDateString(reportCollege.rd)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", padding: "4px" }}
                  onClick={() => setShowReportModal(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="cd-modal-body" style={{ padding: "20px" }}>
                {/* Header Card */}
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "16px", background: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
                  <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: "#dbeafe", color: "#1d4ed8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: 900 }}>
                    {reportCollege.collegename ? reportCollege.collegename.substring(0, 1).toUpperCase() : "C"}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
                      {reportCollege.collegename || "Partner College"}
                    </div>
                    <div style={{ fontSize: "12px", color: "#64748b", display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                        <MapPin size={12} /> {reportCollege.city || "Headquarters"}
                      </span>
                      <span>&bull;</span>
                      <span className={`cd-status-badge ${Number(reportCollege.status) === 1 ? "active" : "inactive"}`} style={{ display: "inline-block", padding: "2px 8px" }}>
                        {Number(reportCollege.status) === 1 ? "✔ Active Partner" : "✖ Inactive"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                  <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Contact Person</div>
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13px", marginTop: "2px" }}>{reportCollege.name || "N/A"}</div>
                    <div style={{ fontSize: "12px", color: "#475569", marginTop: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                      <Phone size={11} /> {reportCollege.contact || "-"}
                    </div>
                  </div>

                  <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Registered Email</div>
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13px", marginTop: "2px", display: "flex", alignItems: "center", gap: "4px" }}>
                      <Mail size={12} /> {reportCollege.email || "N/A"}
                    </div>
                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>Role: College Partner Admin</div>
                  </div>
                </div>

                {/* Secure Access & Credentials Card */}
                <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "14px", borderRadius: "10px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 800, color: "#1e40af", fontSize: "12px" }}>
                      <Lock size={13} /> Partner Panel Access Credentials
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPasswordInModal((prev) => !prev)}
                      style={{ background: "#ffffff", border: "1px solid #93c5fd", padding: "3px 8px", borderRadius: "4px", fontSize: "11px", color: "#1e40af", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: 700 }}
                    >
                      {showPasswordInModal ? <EyeOff size={11} /> : <Eye size={11} />}
                      {showPasswordInModal ? "Hide Password" : "Show Password"}
                    </button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "12px" }}>
                    <div>
                      <span style={{ color: "#64748b" }}>Login Username:</span>{" "}
                      <strong style={{ color: "#0f172a" }}>{reportCollege.email || reportCollege.contact || "partner"}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Portal Password:</span>{" "}
                      <strong style={{ color: "#0f172a", fontFamily: showPasswordInModal ? "inherit" : "monospace" }}>
                        {showPasswordInModal ? (reportCollege.password || "Pahal@321") : "••••••••••••"}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Academic & Operations Summary */}
                <div style={{ background: "#f8fafc", padding: "12px 14px", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px", color: "#334155" }}>
                  <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: "4px" }}>Center Authorization &amp; Scope:</div>
                  <div>Center Location: <strong>{reportCollege.city || "National Center"}</strong></div>
                  <div>Account Permissions: <strong>Admissions, Student Directory, Attendance, Classes</strong></div>
                  <div>Registration Timestamp: <strong>{formatDateString(reportCollege.rd)}</strong></div>
                </div>
              </div>

              {/* Modal Footer */}
              <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <button
                  type="button"
                  className="btn-cd-access"
                  onClick={() => handleCollegeAccess(reportCollege)}
                  style={{ padding: "8px 16px", borderRadius: "8px", fontSize: "12.5px" }}
                >
                  <LogIn size={14} /> Open Partner Dashboard
                </button>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReportModal(false);
                      openEditModal(reportCollege);
                    }}
                    style={{ background: "#ffffff", border: "1px solid #cbd5e1", padding: "8px 14px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", fontSize: "12px" }}
                  >
                    Edit Partner
                  </button>
                  <button
                    type="button"
                    style={{ background: "#ffffff", border: "1px solid #cbd5e1", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer", fontSize: "12px" }}
                    onClick={() => setShowReportModal(false)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: ADD / EDIT COLLEGE */}
        {showModal && (
          <div className="cd-modal-overlay">
            <div className="cd-modal-box">
              <div className="cd-modal-header">
                <h3>{editingCollege ? "Edit Partner College" : "Add Partner College"}</h3>
                <button type="button" className="cd-modal-close" onClick={() => setShowModal(false)}>
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveCollege}>
                <div className="cd-modal-body">
                  <div className="cd-form-group">
                    <label>College / Center Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. National Institute of Design Partner Center"
                      value={formCollegeName}
                      onChange={(e) => setFormCollegeName(e.target.value)}
                    />
                  </div>

                  <div className="cd-form-grid">
                    <div className="cd-form-group">
                      <label>Contact Person Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Dr. Rajesh Sharma"
                        value={formContactName}
                        onChange={(e) => setFormContactName(e.target.value)}
                      />
                    </div>
                    <div className="cd-form-group">
                      <label>Contact Mobile</label>
                      <input
                        type="text"
                        placeholder="e.g. 9876543210"
                        value={formContact}
                        onChange={(e) => setFormContact(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cd-form-grid">
                    <div className="cd-form-group">
                      <label>Email ID / Username</label>
                      <input
                        type="email"
                        placeholder="e.g. center@pahaldesign.com"
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                      />
                    </div>
                    <div className="cd-form-group">
                      <label>Password</label>
                      <input
                        type="text"
                        placeholder="Password for portal access"
                        value={formPassword}
                        onChange={(e) => setFormPassword(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cd-form-grid">
                    <div className="cd-form-group">
                      <label>City / Location</label>
                      <input
                        type="text"
                        placeholder="e.g. Delhi, Jaipur, Ahmedabad"
                        value={formCity}
                        onChange={(e) => setFormCity(e.target.value)}
                      />
                    </div>
                    <div className="cd-form-group">
                      <label>Status</label>
                      <Select
                        options={modalStatusOptions}
                        value={modalStatusOptions.find((opt) => opt.value === formStatus) || modalStatusOptions[0]}
                        onChange={(opt) => setFormStatus(opt ? opt.value : "1")}
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                  </div>
                </div>

                <div className="cd-modal-footer">
                  <button type="button" className="btn-cd-cancel" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-cd-save">
                    <Save size={14} style={{ display: "inline", marginRight: "4px" }} />
                    {editingCollege ? "Update College" : "Create College"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default CollegeDetailsPage;
