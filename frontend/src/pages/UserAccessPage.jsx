import React, { useState, useEffect, useMemo } from "react";
import {
  PlusSquare,
  Pencil,
  Search,
  User,
  Play,
  X,
  CheckCircle,
  AlertCircle,
  Eye,
  EyeOff,
  Trash2,
  Lock,
  Phone,
  Mail,
  Building,
  ShieldCheck,
  CheckSquare,
  Calendar,
  Layers,
  Sparkles,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import UserNavTabs from "../components/common/UserNavTabs";
import { useAuth } from "../context/AuthContext";
import { crmAPI, dashboardAPI } from "../services/api";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./UserAccessPage.css";

export const UserAccessPage = () => {
  const { impersonateUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [menuTree, setMenuTree] = useState([]);

  // Filters & Selection
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);

  // Toast
  const [toast, setToast] = useState(null);

  // Drawer states (Add / Edit)
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Drawer Form fields
  const [formPre, setFormPre] = useState("");
  const [formName, setFormName] = useState("");
  const [formRole, setFormRole] = useState("Operator");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formContact, setFormContact] = useState("");
  const [formCenter, setFormCenter] = useState("Delhi");
  const [formStatus, setFormStatus] = useState(1);
  const [formPermissions, setFormPermissions] = useState([]);

  // Dedicated Staff Access & Profile Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportUser, setReportUser] = useState(null);
  const [showPasswordInModal, setShowPasswordInModal] = useState(false);

  // React Select Options
  const prefixOptions = [
    { value: "", label: "None" },
    { value: "Mr.", label: "Mr." },
    { value: "Ms.", label: "Ms." },
    { value: "Mrs.", label: "Mrs." },
  ];

  const roleOptions = [
    { value: "Operator", label: "Operator" },
    { value: "Manager", label: "Manager" },
    { value: "Counselor", label: "Counselor" },
    { value: "Faculty", label: "Faculty" },
    { value: "Admin", label: "Admin" },
    { value: "", label: "No Role Tag" },
  ];

  const centerOptions = useMemo(() => {
    if (branches.length > 0) {
      return branches.map((b) => ({ value: b, label: b }));
    }
    return [
      { value: "Delhi", label: "Delhi" },
      { value: "Jaipur", label: "Jaipur" },
      { value: "Lucknow", label: "Lucknow" },
      { value: "Chandigarh", label: "Chandigarh" },
      { value: "Indore", label: "Indore" },
      { value: "Jabalpur", label: "Jabalpur" },
    ];
  }, [branches]);

  const userStatusOptions = [
    { value: "1", label: "Active" },
    { value: "0", label: "Inactive" },
  ];

  const showToastMsg = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const formatDate = (rawDate) => {
    if (!rawDate) return "18/07/2025";
    if (String(rawDate).includes("/")) return rawDate;
    try {
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return rawDate;
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return rawDate;
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const [userRes, branchRes, menuRes] = await Promise.allSettled([
        crmAPI.getUserAccess(),
        dashboardAPI.getBranches(),
        crmAPI.getSidebarMenu(),
      ]);

      if (userRes.status === "fulfilled" && userRes.value.data) {
        setUsers(userRes.value.data.users || []);
      }
      if (branchRes.status === "fulfilled" && branchRes.value.data?.branches) {
        const bNames = branchRes.value.data.branches.map((b) => b.branchname || b.name);
        setBranches(bNames);
      }
      if (menuRes.status === "fulfilled" && menuRes.value.data?.menu) {
        setMenuTree(menuRes.value.data.menu);
      }
    } catch (err) {
      console.error("Failed to load user access records:", err);
      showToastMsg("error", "Error loading user access records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = debouncedSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.contact && String(u.contact).includes(q)) ||
        (u.role && u.role.toLowerCase().includes(q)) ||
        (u.center && u.center.toLowerCase().includes(q));

      const isActive = Number(u.status) === 1 || u.status === undefined || u.status === null;
      let matchesStatus = true;
      if (statusFilter === "active") matchesStatus = isActive;
      if (statusFilter === "inactive") matchesStatus = !isActive;

      return matchesSearch && matchesStatus;
    });
  }, [users, debouncedSearch, statusFilter]);

  // Counts
  const totalCount = users.length;
  const activeCount = users.filter((u) => Number(u.status) === 1 || u.status === undefined || u.status === null).length;
  const inactiveCount = totalCount - activeCount;

  // Drawer handlers
  const openCreateDrawer = () => {
    setEditingUser(null);
    setFormPre("");
    setFormName("");
    setFormRole("Operator");
    setFormEmail("");
    setFormPassword("Pahal@321");
    setFormContact("");
    setFormCenter(branches[0] || "Delhi");
    setFormStatus(1);
    setFormPermissions([50, 10, 9, 8, 6]);
    setShowDrawer(true);
  };

  const openEditDrawer = (item) => {
    setEditingUser(item);
    setFormPre(item.pre || "");
    setFormName(item.name || "");
    setFormRole(item.role || "Operator");
    setFormEmail(item.email || "");
    setFormPassword(item.password || "Pahal@321");
    setFormContact(item.contact || "");
    setFormCenter(item.center || branches[0] || "Delhi");
    setFormStatus(item.status !== undefined && item.status !== null ? Number(item.status) : 1);

    let perms = [];
    if (typeof item.permissions === "string" && item.permissions.trim() !== "") {
      perms = item.permissions
        .split(",")
        .map((p) => Number(p.trim()))
        .filter((n) => !isNaN(n));
    } else if (Array.isArray(item.permissions)) {
      perms = item.permissions.map(Number);
    }
    setFormPermissions(perms);
    setShowDrawer(true);
  };

  const openReportModal = (item) => {
    setReportUser(item);
    setShowPasswordInModal(false);
    setShowReportModal(true);
  };

  // Toggle permission ID
  const togglePermission = (id) => {
    const numId = Number(id);
    setFormPermissions((prev) =>
      prev.includes(numId) ? prev.filter((p) => p !== numId) : [...prev, numId]
    );
  };

  // Save User
  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim()) {
      showToastMsg("error", "Name and Email are required");
      return;
    }

    setIsSaving(true);
    const payload = {
      pre: formPre,
      name: formName,
      role: formRole,
      email: formEmail,
      password: formPassword,
      contact: formContact,
      center: formCenter,
      status: Number(formStatus),
      permissions: formPermissions.join(","),
    };

    try {
      if (editingUser) {
        await crmAPI.updateUserAccess(editingUser.ID, payload);
        showToastMsg("success", `User "${formName}" updated successfully`);
      } else {
        await crmAPI.createUserAccess(payload);
        showToastMsg("success", `User "${formName}" created successfully`);
      }
      setShowDrawer(false);
      fetchUsers();
      if (reportUser && editingUser && reportUser.ID === editingUser.ID) {
        setReportUser((prev) => ({ ...prev, ...payload }));
      }
    } catch (err) {
      console.error("Save user access error:", err);
      showToastMsg("error", err.response?.data?.message || "Failed to save user record");
    } finally {
      setIsSaving(false);
    }
  };

  // Impersonate / Login as user
  const handleUserLogin = async (targetUser) => {
    try {
      const userObj = {
        id: targetUser.ID,
        name: targetUser.name,
        email: targetUser.email,
        contact: targetUser.contact || "",
        role: targetUser.role || "Operator",
        type: targetUser.type || targetUser.role || "Staff",
        admin: Number(targetUser.admin) === 1 ? 1 : 0,
        designation: targetUser.designation || targetUser.role || "Staff",
        center: targetUser.center || "Delhi",
        permissions: targetUser.permissions || "50,10,9,8,6",
      };
      const targetPath = getUserMainLandingRoute(userObj, true);
      await impersonateUser(userObj);
      window.location.href = `${targetPath}?impersonated=true`;
    } catch (err) {
      console.error("Failed to impersonate user:", err);
      alert("Failed to login as user: " + (err?.message || "Error"));
    }
  };

  // Selection handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredUsers.map((u) => u.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  // Bulk actions
  const handleBatchStatus = async (newStatus) => {
    if (selectedIds.length === 0) return;
    const actionText = newStatus === 1 ? "Active" : "Inactive";
    const confirmed = await showConfirm(
      `Are you sure you want to set ${selectedIds.length} user(s) to ${actionText}?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: `Yes, Set ${actionText}`,
        isDanger: newStatus === 0,
      }
    );
    if (!confirmed) return;

    try {
      await crmAPI.bulkUserAccess(selectedIds, actionText);
      showSuccess(`Updated ${selectedIds.length} user(s) to ${actionText}`);
      setSelectedIds([]);
      fetchUsers();
    } catch (err) {
      showError("Failed to update status for selected users");
    }
  };

  const handleBatchDelete = async (singleId = null) => {
    const ids = singleId ? [singleId] : selectedIds;
    if (ids.length === 0) return;

    const confirmed = await showConfirm(
      `Are you sure you want to delete ${ids.length} user(s)? This action cannot be undone.`,
      {
        title: "Confirm Delete",
        confirmButtonText: "Yes, Delete",
        isDanger: true,
      }
    );
    if (!confirmed) return;

    try {
      await crmAPI.bulkUserAccess(ids, "Delete");
      showSuccess(`Deleted ${ids.length} user(s) successfully`);
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      fetchUsers();
    } catch (err) {
      showError("Failed to delete user(s)");
    }
  };

  const userActions = (
    <div className="lead-header-actions">
      <button type="button" className="btn-dash-create" onClick={openCreateDrawer}>
        <PlusSquare size={14} />
        <span>Add User Member</span>
      </button>
    </div>
  );

  return (
    <AdminLayout actions={userActions} pageName="Staff User Access Management">
      <div className="hrm-container">
        {toast && <div className={`hrm-toast hrm-toast-${toast.type}`}>{toast.message}</div>}

        <UserNavTabs activeTab="user-access" />

        <div className="hrm-content-card">
          <div className="hrm-card-body">
            {/* Filter Search Row */}
            <div className="hrm-filter-row">
              <input
                type="text"
                placeholder="Search staff by Name, Email, Role, Contact..."
                className="hrm-filter-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Metric Boxes Row */}
            <div className="small-boxes-row">
              <div
                className="small-box-col"
                onClick={() => setStatusFilter(statusFilter === "active" ? "all" : "active")}
              >
                <div className={`small-box bg-green-gradient ${statusFilter === "active" ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Active Staff: <b>{activeCount}</b>
                  </div>
                </div>
              </div>

              <div
                className="small-box-col"
                onClick={() => setStatusFilter(statusFilter === "inactive" ? "all" : "inactive")}
              >
                <div className={`small-box bg-yellow-gradient ${statusFilter === "inactive" ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Inactive Staff: <b>{inactiveCount}</b>
                  </div>
                </div>
              </div>

              <div className="small-box-col" onClick={() => setStatusFilter("all")}>
                <div className={`small-box bg-red-gradient ${statusFilter === "all" ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Total Staff in MySQL: <b>{totalCount}</b>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Row & Records Count */}
            <div className="hrm-action-row" style={{ marginTop: "14px" }}>
              <div className="hrm-records-count">All Records: {filteredUsers.length}</div>

              {selectedIds.length > 0 && (
                <div className="hrm-bulk-buttons">
                  <button type="button" className="hrm-btn-delete" title="Delete Selected" onClick={() => handleBatchDelete()}>
                    Delete ({selectedIds.length})
                  </button>
                  <button type="button" className="hrm-btn-active" title="Set Active" onClick={() => handleBatchStatus(1)}>
                    Set Active
                  </button>
                  <button type="button" className="hrm-btn-inactive" title="Set Inactive" onClick={() => handleBatchStatus(0)}>
                    Set Inactive
                  </button>
                </div>
              )}
            </div>

            {/* COMPACT DATA TABLE */}
            <div className="hrm-table-wrap">
              <table className="hrm-table compact-hrm-table" id="tblData">
                <thead>
                  <tr>
                    <th style={{ width: "55px", textAlign: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        <input
                          type="checkbox"
                          checked={filteredUsers.length > 0 && selectedIds.length === filteredUsers.length}
                          onChange={handleSelectAll}
                        />
                        <span>#</span>
                      </div>
                    </th>
                    <th>STAFF MEMBER</th>
                    <th style={{ width: "150px" }}>BRANCH / CENTER</th>
                    <th style={{ width: "120px", textAlign: "center" }}>STATUS</th>
                    <th style={{ width: "110px", textAlign: "center" }}>JOINED</th>
                    <th style={{ width: "180px", textAlign: "center" }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: "35px 0", color: "#888" }}>
                        Loading staff user records from MySQL...
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: "35px 0", color: "#888" }}>
                        No staff members found matching criteria
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((item) => {
                      const isSelected = selectedIds.includes(item.ID);
                      const isActive = Number(item.status) === 1 || item.status === undefined || item.status === null;
                      const dateStr = formatDate(item.date || item.rd);
                      return (
                        <tr key={item.ID} className="compact-hrm-row" style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                          {/* ID & Checkbox */}
                          <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(item.ID)}
                              />
                              <span style={{ fontWeight: 700, color: "#64748b" }}>{item.ID}</span>
                            </div>
                          </td>

                          {/* Staff Member (Avatar + Name + Role + Phone) */}
                          <td>
                            <div
                              style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}
                              onClick={() => openReportModal(item)}
                              title="Click to view staff access report"
                            >
                              {item.pic ? (
                                <img src={item.pic} alt={item.name} className="hrm-avatar-img" />
                              ) : (
                                <div className="hrm-avatar-circle" style={{ width: "34px", height: "34px", fontSize: "12px", fontWeight: 800 }}>
                                  {item.name ? item.name.substring(0, 2).toUpperCase() : "ST"}
                                </div>
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                  <span style={{ fontWeight: 700, color: "#0f172a", fontSize: "13px" }}>
                                    {item.pre ? `${item.pre} ` : ""}{item.name}
                                  </span>
                                  {item.role && <span className="hrm-user-role-tag">{item.role}</span>}
                                </div>
                                <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                                  <span>{item.email}</span>
                                  {item.contact && (
                                    <span>&bull; <Phone size={10} style={{ display: "inline" }} /> {item.contact}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Branch / Center */}
                          <td>
                            <span style={{ background: "#f1f5f9", padding: "3px 8px", borderRadius: "4px", fontWeight: 600, fontSize: "12px", color: "#334155" }}>
                              {item.center || "Delhi"}
                            </span>
                          </td>

                          {/* Status */}
                          <td style={{ textAlign: "center" }}>
                            {isActive ? (
                              <span className="hrm-status-active">
                                <span className="hrm-status-dot">●</span> Active
                              </span>
                            ) : (
                              <span className="hrm-status-inactive">
                                <span className="hrm-status-dot">●</span> Inactive
                              </span>
                            )}
                          </td>

                          {/* Date */}
                          <td style={{ textAlign: "center", fontSize: "11.5px", color: "#64748b" }}>
                            {dateStr}
                          </td>

                          {/* Actions */}
                          <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", justifyContent: "center" }}>
                              <button
                                type="button"
                                className="btn-hrm-report"
                                onClick={() => openReportModal(item)}
                                title="View Staff Permissions & Report"
                              >
                                <Eye size={12} /> Report
                              </button>
                              <button
                                type="button"
                                className="hrm-btn-play"
                                title={`Login as ${item.name}`}
                                onClick={() => handleUserLogin(item)}
                              >
                                <Play size={11} fill="#000000" color="#000000" />
                              </button>
                              <button
                                type="button"
                                className="btn-hrm-icon-edit"
                                title={`Edit ${item.name}`}
                                onClick={() => openEditDrawer(item)}
                              >
                                <Pencil size={11} />
                              </button>
                              <button
                                type="button"
                                className="btn-hrm-icon-del"
                                title={`Delete ${item.name}`}
                                onClick={() => handleBatchDelete(item.ID)}
                              >
                                <Trash2 size={11} />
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
        </div>

        {/* DEDICATED STAFF PROFILE & PERMISSIONS REPORT MODAL */}
        {showReportModal && reportUser && (
          <div className="hrm-modal-overlay" onClick={() => setShowReportModal(false)}>
            <div className="hrm-modal-box hrm-report-modal" onClick={(e) => e.stopPropagation()}>
              <div className="hrm-modal-header" style={{ background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <ShieldCheck size={20} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>Staff Profile &amp; Permission Matrix</h3>
                    <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.85)" }}>
                      User ID: #{reportUser.ID} &bull; Center: {reportUser.center || "Delhi"}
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

              <div className="hrm-modal-body" style={{ padding: "20px" }}>
                {/* Profile Card */}
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "16px", background: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
                  <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: "#e0f2fe", color: "#0284c7", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: 900 }}>
                    {reportUser.name ? reportUser.name.substring(0, 2).toUpperCase() : "ST"}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
                      {reportUser.pre ? `${reportUser.pre} ` : ""}{reportUser.name}
                    </div>
                    <div style={{ fontSize: "12px", color: "#64748b", display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
                      <span>Role: <strong>{reportUser.role || "Operator"}</strong></span>
                      <span>&bull;</span>
                      <span>Branch: <strong>{reportUser.center || "Delhi"}</strong></span>
                      <span>&bull;</span>
                      <span className={Number(reportUser.status) === 1 ? "hrm-status-active" : "hrm-status-inactive"}>
                        {Number(reportUser.status) === 1 ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Contact & Credentials Card */}
                <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "14px", borderRadius: "10px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 800, color: "#1e40af", fontSize: "12px" }}>
                      <Lock size={13} /> Staff Credentials &amp; Login Access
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
                      <span style={{ color: "#64748b" }}>Email / Login:</span>{" "}
                      <strong style={{ color: "#0f172a" }}>{reportUser.email}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Password:</span>{" "}
                      <strong style={{ color: "#0f172a", fontFamily: showPasswordInModal ? "inherit" : "monospace" }}>
                        {showPasswordInModal ? (reportUser.password || "Pahal@321") : "••••••••••••"}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Contact Phone:</span>{" "}
                      <strong style={{ color: "#0f172a" }}>{reportUser.contact || "N/A"}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Joining Date:</span>{" "}
                      <strong style={{ color: "#0f172a" }}>{formatDate(reportUser.date || reportUser.rd)}</strong>
                    </div>
                  </div>
                </div>

                {/* Module Permissions Matrix */}
                <div style={{ marginBottom: "10px" }}>
                  <div style={{ fontWeight: 800, color: "#0f172a", fontSize: "13px", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <CheckSquare size={14} color="#059669" /> Authorized Menu &amp; Module Permissions
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", maxHeight: "180px", overflowY: "auto", padding: "8px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    {(() => {
                      const perms = (reportUser.permissions || "")
                        .split(",")
                        .map((p) => p.trim())
                        .filter(Boolean);
                      if (perms.length === 0) {
                        return <div style={{ fontSize: "12px", color: "#64748b" }}>No specific permissions assigned (Default staff access).</div>;
                      }
                      return perms.map((pId) => {
                        return (
                          <span
                            key={pId}
                            style={{
                              background: "#e0f2fe",
                              color: "#0369a1",
                              border: "1px solid #bae6fd",
                              padding: "3px 8px",
                              borderRadius: "4px",
                              fontSize: "11px",
                              fontWeight: 700,
                            }}
                          >
                            ✓ Module #{pId}
                          </span>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() => handleUserLogin(reportUser)}
                  style={{ background: "#0284c7", color: "#fff", border: "none", padding: "8px 16px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12.5px" }}
                >
                  <Play size={12} fill="#ffffff" color="#ffffff" /> Login As This Staff Member
                </button>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReportModal(false);
                      openEditDrawer(reportUser);
                    }}
                    style={{ background: "#ffffff", border: "1px solid #cbd5e1", padding: "8px 14px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", fontSize: "12px" }}
                  >
                    Edit Permissions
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

        {/* Slide-in Right Drawer for Add / Edit User */}
        {showDrawer && (
          <div className="hrm-drawer-overlay" onClick={() => setShowDrawer(false)}>
            <div className="hrm-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="hrm-drawer-header">
                <h4>{editingUser ? `Edit User Member (#${editingUser.ID})` : "Create New User Member"}</h4>
                <button type="button" className="hrm-drawer-close-btn" onClick={() => setShowDrawer(false)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveUser} className="hrm-drawer-form">
                <div className="hrm-drawer-body">
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Prefix
                      </label>
                      <Select
                        options={prefixOptions}
                        value={prefixOptions.find((opt) => opt.value === formPre) || prefixOptions[0]}
                        onChange={(opt) => setFormPre(opt ? opt.value : "")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        User Name / Title <span style={{ color: "#dd4b39" }}>*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="e.g. Sheena / Counselor / Faculty"
                        style={{
                          width: "100%",
                          height: "38px",
                          padding: "6px 10px",
                          border: "1px solid #ccc",
                          borderRadius: "4px",
                          boxSizing: "border-box",
                          fontSize: "13px",
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Role / Designation
                      </label>
                      <Select
                        options={roleOptions}
                        value={roleOptions.find((opt) => opt.value === formRole) || roleOptions[0]}
                        onChange={(opt) => setFormRole(opt ? opt.value : "Operator")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Contact Number
                      </label>
                      <input
                        type="text"
                        value={formContact}
                        onChange={(e) => setFormContact(e.target.value)}
                        placeholder="e.g. 9811223344"
                        style={{
                          width: "100%",
                          height: "38px",
                          padding: "6px 10px",
                          border: "1px solid #ccc",
                          borderRadius: "4px",
                          boxSizing: "border-box",
                          fontSize: "13px",
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: "16px" }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                      Email ID / Username <span style={{ color: "#dd4b39" }}>*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="e.g. user@pahaldesign.com"
                      style={{
                        width: "100%",
                        height: "38px",
                        padding: "6px 10px",
                        border: "1px solid #ccc",
                        borderRadius: "4px",
                        boxSizing: "border-box",
                        fontSize: "13px",
                      }}
                    />
                  </div>

                  <div style={{ marginBottom: "16px" }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                      Password <span style={{ color: "#dd4b39" }}>*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="e.g. Pahal@321"
                      style={{
                        width: "100%",
                        height: "38px",
                        padding: "6px 10px",
                        border: "1px solid #ccc",
                        borderRadius: "4px",
                        boxSizing: "border-box",
                        fontSize: "13px",
                      }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Assigned Center / Branch
                      </label>
                      <Select
                        options={centerOptions}
                        value={centerOptions.find((opt) => opt.value === formCenter) || centerOptions[0]}
                        onChange={(opt) => setFormCenter(opt ? opt.value : "Delhi")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Account Status
                      </label>
                      <Select
                        options={userStatusOptions}
                        value={userStatusOptions.find((opt) => opt.value === String(formStatus)) || userStatusOptions[0]}
                        onChange={(opt) => setFormStatus(opt ? Number(opt.value) : 1)}
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                  </div>

                  {/* Permissions Selection Checklist */}
                  <div style={{ marginTop: "20px" }}>
                    <label style={{ display: "block", fontWeight: 700, marginBottom: "8px", fontSize: "13px", color: "#333" }}>
                      Permission Access Matrix (Tick modules to grant access)
                    </label>
                    <div style={{ border: "1px solid #e2e8f0", borderRadius: "6px", maxHeight: "250px", overflowY: "auto", padding: "10px", background: "#f8fafc" }}>
                      {menuTree.length > 0 ? (
                        menuTree.map((item) => (
                          <label
                            key={item.ID}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              padding: "4px 0",
                              fontSize: "12.5px",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={formPermissions.includes(Number(item.ID))}
                              onChange={() => togglePermission(item.ID)}
                            />
                            <span>{item.name || `Module #${item.ID}`}</span>
                          </label>
                        ))
                      ) : (
                        <div style={{ fontSize: "12px", color: "#666" }}>
                          Full System Access (Admin permissions default)
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="hrm-drawer-footer">
                  <button type="button" className="hrm-btn-cancel" onClick={() => setShowDrawer(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="hrm-btn-save" disabled={isSaving}>
                    {isSaving ? "Saving..." : editingUser ? "Update User" : "Save User"}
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

export default UserAccessPage;
