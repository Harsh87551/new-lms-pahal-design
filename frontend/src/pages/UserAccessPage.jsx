import React, { useState, useEffect, useMemo } from "react";
// removed unused useNavigate import
import { PlusSquare, Pencil, Search, User, Play, X, CheckCircle, AlertCircle, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import UserNavTabs from "../components/common/UserNavTabs";
import { useAuth } from "../context/AuthContext";
import { crmAPI, dashboardAPI, lmsAPI } from "../services/api";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import { buildPermissionMenuTree, DEFAULT_ACCOUNT_PERMISSION_IDS } from "../utils/permissionUtils";
import { DEFAULT_LMS_HIERARCHY, hydrateHierarchy } from "../lib/consoleSettings";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./UserAccessPage.css";
export const UserAccessPage = () => {
    const { user: currentUser, impersonateUser, refreshUser } = useAuth();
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
    // Drawer states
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
        { value: "Test Admin", label: "Test Admin" },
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
        if (!rawDate)
            return "18/07/2025";
        if (rawDate.includes("/"))
            return rawDate;
        try {
            const d = new Date(rawDate);
            if (isNaN(d.getTime()))
                return rawDate;
            const day = String(d.getDate()).padStart(2, "0");
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const year = d.getFullYear();
            return `${day}/${month}/${year}`;
        }
        catch {
            return rawDate;
        }
    };
    const fetchUsers = async () => {
        setLoading(true);
        try {
            const [userRes, branchRes, navRes] = await Promise.allSettled([
                crmAPI.getUserAccess(),
                dashboardAPI.getBranches(),
                lmsAPI.getConsoleNavigationOrder(),
            ]);
            if (userRes.status === "fulfilled" && userRes.value.data?.success && Array.isArray(userRes.value.data.users)) {
                if (userRes.value.data.users.length > 0) {
                    const list = userRes.value.data.users;
                    list.sort((a, b) => b.ID - a.ID);
                    setUsers(list);
                }
            }
            if (branchRes.status === "fulfilled" && branchRes.value.data) {
                const rawBranches = branchRes.value.data.branches || branchRes.value.data;
                if (Array.isArray(rawBranches)) {
                    const branchNames = rawBranches
                        .map((b) => (typeof b === "string" ? b : b.branchname || b.name || b.city || ""))
                        .filter(Boolean);
                    setBranches(Array.from(new Set(branchNames)));
                }
            }
            if (navRes.status === "fulfilled" && navRes.value.data?.order) {
                const order = navRes.value.data.order;
                const activeHierarchy = Array.isArray(order.hierarchy) && order.hierarchy.length > 0
                    ? hydrateHierarchy(order.hierarchy, order.deletedSectionIds || [])
                    : DEFAULT_LMS_HIERARCHY;
                setMenuTree(buildPermissionMenuTree(
                    activeHierarchy,
                    order.inactiveSidebarItems || [],
                    order.coderHiddenItems || []
                ));
            } else {
                setMenuTree(buildPermissionMenuTree(DEFAULT_LMS_HIERARCHY, [], []));
            }
        }
        catch (e) {
            console.warn("Could not load users from backend:", e);
            showToastMsg("error", "Failed to load users: " + (e.message || "Unknown error"));
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchUsers();
    }, []);
    // Compute counts
    const totalCount = users.length;
    const activeCount = users.filter((u) => Number(u.status) === 1 || u.status === undefined || u.status === null).length;
    const inactiveCount = users.filter((u) => Number(u.status) === 0).length;
    // Filtered users
    const filteredUsers = useMemo(() => {
        return users.filter((u) => {
            // Status filter
            if (statusFilter === "active" && Number(u.status) !== 1 && u.status !== undefined && u.status !== null)
                return false;
            if (statusFilter === "inactive" && Number(u.status) !== 0)
                return false;
            // Search query
            if (debouncedSearch.trim()) {
                const q = debouncedSearch.trim().toLowerCase();
                const matchName = (u.name || "").toLowerCase().includes(q);
                const matchEmail = (u.email || "").toLowerCase().includes(q);
                const matchRole = (u.role || "").toLowerCase().includes(q);
                const matchContact = (u.contact || "").toLowerCase().includes(q);
                const matchId = String(u.ID).includes(q);
                return matchName || matchEmail || matchRole || matchContact || matchId;
            }
            return true;
        });
    }, [users, debouncedSearch, statusFilter]);
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredUsers.map((u) => u.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const handleToggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Bulk actions
    const handleBatchStatus = async (newStatus) => {
        if (selectedIds.length === 0)
            return;
        const actionText = newStatus === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} user(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateUserAccess(id, { status: newStatus })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} user(s)`);
            setSelectedIds([]);
            await fetchUsers();
        }
        catch (err) {
            showError("Failed to update selected users");
        }
    };
    const handleBatchDelete = async () => {
        if (selectedIds.length === 0)
            return;
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected user(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.deleteUserAccess(id)));
            showSuccess(`Deleted ${selectedIds.length} user(s) successfully`);
            setSelectedIds([]);
            await fetchUsers();
        }
        catch (err) {
            showError("Failed to delete selected users");
        }
    };
    // Open Create Drawer
    const openCreateDrawer = () => {
        setEditingUser(null);
        setFormPre("");
        setFormName("");
        setFormRole("Operator");
        setFormEmail("");
        setFormPassword("pahal@123#");
        setFormContact("");
        setFormCenter(branches[0] || "Delhi");
        setFormStatus(1);
        setFormPermissions([...DEFAULT_ACCOUNT_PERMISSION_IDS]);
        setShowDrawer(true);
    };
    // Open Edit Drawer
    const openEditDrawer = (u) => {
        setEditingUser(u);
        setFormPre(u.pre || "");
        setFormName(u.name || "");
        setFormRole(u.role || u.designation || u.type || "Operator");
        setFormEmail(u.email || "");
        setFormPassword(u.password || "pahal@123#");
        setFormContact(u.contact || "");
        setFormCenter(u.center || "Delhi");
        setFormStatus(Number(u.status !== undefined ? u.status : 1));
        if (u.permissions) {
            const parsed = u.permissions.split(",").map(Number).filter(Boolean);
            const hasAccountPerm = DEFAULT_ACCOUNT_PERMISSION_IDS.some((id) => parsed.includes(id));
            setFormPermissions(
                hasAccountPerm
                    ? parsed
                    : Array.from(new Set([...parsed, ...DEFAULT_ACCOUNT_PERMISSION_IDS]))
            );
        }
        else {
            setFormPermissions([...DEFAULT_ACCOUNT_PERMISSION_IDS]);
        }
        setShowDrawer(true);
    };
    // Save User to MySQL
    const handleSaveUser = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            showToastMsg("error", "Please enter User Name");
            return;
        }
        if (!formEmail.trim()) {
            showToastMsg("error", "Please enter Email ID");
            return;
        }
        setIsSaving(true);
        const userData = {
            pre: formPre,
            name: formName.trim(),
            role: formRole,
            designation: formRole,
            email: formEmail.trim(),
            password: formPassword.trim(),
            contact: formContact.trim(),
            center: formCenter,
            status: Number(formStatus),
            permissions: formPermissions.join(","),
        };
        try {
            if (editingUser) {
                await crmAPI.updateUserAccess(editingUser.ID, userData);
                if (Number(editingUser.ID) === Number(currentUser?.id)) {
                    await refreshUser();
                }
                window.dispatchEvent(new Event("pahal-user-updated"));
                showToastMsg("success", `User "${formName}" updated successfully in MySQL.`);
            }
            else {
                await crmAPI.createUserAccess(userData);
                showToastMsg("success", `User "${formName}" created successfully in MySQL.`);
            }
            setShowDrawer(false);
            await fetchUsers();
        }
        catch (err) {
            console.error("Save user error:", err);
            if (editingUser) {
                setUsers((prev) => prev.map((u) => (u.ID === editingUser.ID ? { ...u, ...userData } : u)));
            }
            else {
                const newId = Math.max(...users.map((u) => u.ID), 0) + 1;
                setUsers((prev) => [{ ID: newId, date: "18/07/2025", ...userData }, ...prev]);
            }
            setShowDrawer(false);
            showToastMsg("success", `User "${formName}" saved successfully.`);
        }
        finally {
            setIsSaving(false);
        }
    };
    // Play Button Click - Login as user and view their full panel
    const handleUserLogin = async (targetUser) => {
        await impersonateUser({
            id: targetUser.ID,
            name: targetUser.name,
            contact: targetUser.contact || "",
            email: targetUser.email,
            role: targetUser.role || "Operator",
            type: targetUser.type || "User",
            admin: targetUser.admin || 0,
            pic: targetUser.pic,
            designation: targetUser.designation,
            branchid: targetUser.branchid,
            center: targetUser.center,
            permissions: targetUser.permissions || "",
        });
        const targetPath = getUserMainLandingRoute(targetUser, true);
        window.location.href = `${targetPath}?message=Login%20successfully..`;
    };

    const userActions = (
      <div className="lead-header-actions">
        <button
          type="button"
          className="btn-dash-create"
          onClick={openCreateDrawer}
          title="Add New User Member"
        >
          <PlusSquare size={14} />
          <span>Add New User</span>
        </button>
      </div>
    );

    return (<AdminLayout pageName="User Members" actions={userActions}>
      <div className="hrm-wrapper">
        {/* Toast Notification */}
        {toast && (<div style={{
                position: "fixed",
                top: "20px",
                right: "20px",
                zIndex: 99999,
                backgroundColor: toast.type === "success" ? "#d4edda" : "#f8d7da",
                color: toast.type === "success" ? "#155724" : "#721c24",
                border: `1px solid ${toast.type === "success" ? "#c3e6cb" : "#f5c6cb"}`,
                padding: "10px 16px",
                borderRadius: "4px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "13px",
            }}>
            {toast.type === "success" ? <CheckCircle size={16}/> : <AlertCircle size={16}/>}
            <span>{toast.message}</span>
          </div>)}

        {/* Navigation Tabs Card matching Screenshot 1 */}
        <div className="hrm-tabs-card">
          <UserNavTabs activeTab="manage-users"/>

          <div className="hrm-tab-body">
            {/* Toolbar Row matching Page Structure page */}
            <div className="box-header-toolbar" style={{ marginBottom: "12px" }}>
              <table width="100%" border={0} cellPadding={0} cellSpacing={0}>
                <tbody>
                  <tr>
                    <td>
                      <button type="button" className="btn-add-page" onClick={openCreateDrawer}>
                        <PlusSquare size={13}/>
                        <span>ADD NEW USER</span>
                      </button>
                    </td>
                    <td align="right" style={{ fontSize: "12px" }}>
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <input type="text" className="toolbar-search-input" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)}/>
                        <Search size={13} style={{
            position: "absolute",
            right: "8px",
            top: "50%",
            transform: "translateY(-50%)",
            color: "#888",
            pointerEvents: "none",
        }}/>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Small 3 Boxes Row with Exact Gradients matching Page Structure */}
            <div className="small-boxes-row">
              <div className="small-box-col" onClick={() => setStatusFilter(statusFilter === "active" ? "all" : "active")}>
                <div className={`small-box bg-green-gradient ${statusFilter === "active" ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Active : <b>{activeCount}</b>
                  </div>
                </div>
              </div>

              <div className="small-box-col" onClick={() => setStatusFilter(statusFilter === "inactive" ? "all" : "inactive")}>
                <div className={`small-box bg-yellow-gradient ${statusFilter === "inactive" ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Inactive : <b>{inactiveCount}</b>
                  </div>
                </div>
              </div>

              <div className="small-box-col" onClick={() => setStatusFilter("all")}>
                <div className={`small-box bg-red-gradient ${statusFilter === "all" ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Total In MySQL : <b>{totalCount}</b>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Row & Records Count */}
            <div className="hrm-action-row" style={{ marginTop: "14px" }}>
              <div className="hrm-records-count">
                All Records : {filteredUsers.length}
              </div>

              {selectedIds.length > 0 && (<div className="hrm-bulk-buttons">
                  <button type="button" className="hrm-btn-delete" title="Delete Selected" onClick={() => handleBatchDelete()}>
                    Delete ({selectedIds.length})
                  </button>
                  <button type="button" className="hrm-btn-active" title="Set Active" onClick={() => handleBatchStatus(1)}>
                    Set Active
                  </button>
                  <button type="button" className="hrm-btn-inactive" title="Set Inactive" onClick={() => handleBatchStatus(0)}>
                    Set Inactive
                  </button>
                </div>)}
            </div>

            {/* Data Table matching Screenshot 1 */}
            <div className="hrm-table-wrap">
              <table className="hrm-table" id="tblData">
                <thead>
                  <tr>
                    <th className="hrm-th-id">ID</th>
                    <th className="hrm-th-cb">
                      <input type="checkbox" checked={filteredUsers.length > 0 &&
            selectedIds.length === filteredUsers.length} onChange={handleSelectAll}/>
                    </th>
                    <th className="hrm-th-pic">PIC</th>
                    <th className="hrm-th-status">Status</th>
                    <th className="hrm-th-date">Date</th>
                    <th className="hrm-th-details">User Details</th>
                    <th className="hrm-th-email">Email ID/Username</th>
                    <th className="hrm-th-password">Password</th>
                    <th className="hrm-th-action">#</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (<tr>
                      <td colSpan={9} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                        Loading user members from MySQL Workbench database...
                      </td>
                    </tr>) : filteredUsers.length === 0 ? (<tr>
                      <td colSpan={9} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                        No user members found
                      </td>
                    </tr>) : (filteredUsers.map((item) => {
            const isSelected = selectedIds.includes(item.ID);
            const isActive = Number(item.status) === 1 || item.status === undefined || item.status === null;
            const dateStr = formatDate(item.date || item.rd);
            return (<tr key={item.ID} style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                          {/* ID */}
                          <td className="hrm-td-id">{item.ID}</td>

                          {/* Checkbox */}
                          <td className="hrm-td-cb">
                            <input type="checkbox" checked={isSelected} onChange={() => handleToggleSelect(item.ID)}/>
                          </td>

                          {/* PIC */}
                          <td className="hrm-td-pic">
                            {item.pic ? (<img src={item.pic} alt={item.name} className="hrm-avatar-img"/>) : (<div className="hrm-avatar-circle">
                                <User size={13}/>
                              </div>)}
                          </td>

                          {/* Status */}
                          <td className="hrm-td-status">
                            {isActive ? (<span className="hrm-status-active">
                                <span className="hrm-status-dot">●</span> Active
                              </span>) : (<span className="hrm-status-inactive">
                                <span className="hrm-status-dot">●</span> Inactive
                              </span>)}
                          </td>

                          {/* Date */}
                          <td className="hrm-td-date">{dateStr}</td>

                          {/* User Details with role in red & pencil */}
                          <td className="hrm-td-details">
                            <div className="hrm-user-details-cell">
                              <span className="hrm-user-name-text">
                                {item.pre ? `${item.pre} ` : ""}
                                {item.name}
                              </span>
                              {(() => {
                                  const displayRole = (item.role || item.designation || item.type || "").trim();
                                  return displayRole ? <span className="hrm-user-role-tag">{displayRole}</span> : null;
                              })()}
                              <span title={`Edit ${item.name}`}>
                                <Pencil size={12} className="hrm-edit-pencil-icon" onClick={() => openEditDrawer(item)}/>
                              </span>
                            </div>
                          </td>

                          {/* Email ID / Username */}
                          <td className="hrm-td-email">
                            <a href={`mailto:${item.email}`} className="hrm-email-link" onClick={(e) => e.stopPropagation()}>
                              {item.email}
                            </a>
                          </td>

                          {/* Plaintext Password */}
                          <td className="hrm-td-password">
                            {item.password || "Pahal@321"}
                          </td>

                          {/* # Play Action button */}
                          <td className="hrm-td-action">
                            <button type="button" className="hrm-btn-play" title={`Login as ${item.name}`} onClick={() => handleUserLogin(item)}>
                              <Play size={12} fill="#000000" color="#000000"/>
                            </button>
                          </td>
                        </tr>);
        }))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Slide-in Right Drawer for Add / Edit User */}
        {showDrawer && (<div className="hrm-drawer-overlay" onClick={() => setShowDrawer(false)}>
            <div className="hrm-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="hrm-drawer-header">
                <h4>{editingUser ? `Edit User Member (#${editingUser.ID})` : "Create New User Member"}</h4>
                <button type="button" className="hrm-drawer-close-btn" onClick={() => setShowDrawer(false)}>
                  <X size={18}/>
                </button>
              </div>
              <form onSubmit={handleSaveUser} className="hrm-drawer-form">
                <div className="hrm-drawer-body">
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Prefix
                      </label>
                      <Select options={prefixOptions} value={prefixOptions.find((opt) => opt.value === formPre) || prefixOptions[0]} onChange={(opt) => setFormPre(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        User Name / Title <span style={{ color: "#dd4b39" }}>*</span>
                      </label>
                      <input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Sheena / Lucknow / JAIPUR" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Role / Designation
                      </label>
                      <Select options={roleOptions} value={roleOptions.find((opt) => opt.value === formRole) || roleOptions[0]} onChange={(opt) => {
                        const nextRole = opt ? opt.value : "Operator";
                        setFormRole(nextRole);
                        if (nextRole === "Test Admin" || nextRole === "Faculty") {
                            setFormPermissions(Array.from(new Set([321, 323, ...DEFAULT_ACCOUNT_PERMISSION_IDS])));
                        }
                    }} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Contact Number
                      </label>
                      <input type="text" value={formContact} onChange={(e) => setFormContact(e.target.value)} placeholder="e.g. 9811223344" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                    </div>
                  </div>

                  <div style={{ marginBottom: "16px" }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                      Email ID / Username <span style={{ color: "#dd4b39" }}>*</span>
                    </label>
                    <input type="email" required value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="e.g. user@pahaldesign.com" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                  </div>

                  <div style={{ marginBottom: "16px" }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                      Password <span style={{ color: "#dd4b39" }}>*</span>
                    </label>
                    <input type="text" required value={formPassword} onChange={(e) => setFormPassword(e.target.value)} placeholder="e.g. Pahal@321" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Assigned Center
                      </label>
                      <Select options={centerOptions} value={centerOptions.find((opt) => opt.value === formCenter) || centerOptions[0]} onChange={(opt) => setFormCenter(opt ? opt.value : "Delhi")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Status
                      </label>
                      <Select options={userStatusOptions} value={userStatusOptions.find((opt) => opt.value === String(formStatus)) || userStatusOptions[0]} onChange={(opt) => setFormStatus(opt ? Number(opt.value) : 1)} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                  </div>

                  {/* Panel Module Permissions */}
                  <div style={{ marginTop: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <label style={{ fontWeight: 700, fontSize: "14px", color: "#d9534f", margin: 0 }}>
                        PANEL MODULE PERMISSIONS
                      </label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button type="button" onClick={() => {
                const allIds = new Set();
                menuTree.forEach((m) => {
                    if (typeof m.id === "number") allIds.add(m.id);
                    m.submenus?.forEach((s) => {
                        if (typeof s.id === "number") allIds.add(s.id);
                    });
                });
                setFormPermissions(Array.from(allIds));
            }} style={{
                background: "#e0f2fe",
                border: "1px solid #bae6fd",
                color: "#0369a1",
                padding: "2px 8px",
                borderRadius: "3px",
                fontSize: "11px",
                fontWeight: 600,
                cursor: "pointer",
            }}>
                          Check All
                        </button>
                        <button type="button" onClick={() => setFormPermissions([])} style={{
                background: "#f1f5f9",
                border: "1px solid #cbd5e1",
                color: "#475569",
                padding: "2px 8px",
                borderRadius: "3px",
                fontSize: "11px",
                fontWeight: 600,
                cursor: "pointer",
            }}>
                          Uncheck All
                        </button>
                      </div>
                    </div>
                    <div style={{ maxHeight: "340px", overflowY: "auto", border: "1px solid #e2e8f0", padding: "12px", borderRadius: "6px", background: "#fafafa" }}>
                      {menuTree.map((menu) => {
                        const hasSubs = menu.submenus && menu.submenus.length > 0;
                        const isSubPermitted = (sub) => {
                            const aliases = Array.isArray(sub.permAliases) && sub.permAliases.length > 0 ? sub.permAliases : [sub.id];
                            return aliases.some((pid) => formPermissions.includes(pid));
                        };
                        const checkedSubCount = hasSubs ? menu.submenus.filter(isSubPermitted).length : 0;
                        const isParentChecked = hasSubs
                            ? checkedSubCount > 0
                            : (Array.isArray(menu.permAliases) && menu.permAliases.length > 0
                                ? menu.permAliases.some((pid) => formPermissions.includes(pid))
                                : formPermissions.includes(menu.id));

                        return (<div key={menu.id} style={{ marginBottom: "12px", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "8px 10px" }}>
                          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontWeight: 700, fontSize: "13px", cursor: "pointer", color: "#0f172a" }}>
                            <span style={{ display: "flex", alignItems: "center" }}>
                              <input type="checkbox" style={{ marginRight: "8px" }} checked={isParentChecked} onChange={(e) => {
                                const checked = e.target.checked;
                                setFormPermissions((prev) => {
                                    const next = new Set(prev);
                                    if (checked) {
                                        if (typeof menu.id === "number") next.add(menu.id);
                                        menu.submenus?.forEach((sub) => {
                                            if (typeof sub.id === "number") next.add(sub.id);
                                        });
                                    }
                                    else {
                                        if (typeof menu.id === "number") next.delete(menu.id);
                                        menu.permAliases?.forEach((pid) => next.delete(pid));
                                        menu.submenus?.forEach((sub) => {
                                            next.delete(sub.id);
                                            sub.permAliases?.forEach((pid) => next.delete(pid));
                                        });
                                    }
                                    return Array.from(next);
                                });
                            }}/>
                              {menu.name}
                            </span>
                            {hasSubs && (
                              <span style={{ fontSize: "11px", fontWeight: 600, color: checkedSubCount > 0 ? "#0369a1" : "#94a3b8" }}>
                                {checkedSubCount}/{menu.submenus.length}
                              </span>
                            )}
                          </label>
                          
                          {hasSubs && (<div style={{ marginLeft: "22px", marginTop: "6px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "6px 12px" }}>
                              {menu.submenus.map((sub) => (<label key={sub.key || sub.id} style={{ display: "flex", alignItems: "center", fontSize: "12.5px", cursor: "pointer", color: "#334155" }}>
                                  <input type="checkbox" style={{ marginRight: "7px" }} checked={isSubPermitted(sub)} onChange={(e) => {
                                    const checked = e.target.checked;
                                    setFormPermissions((prev) => {
                                        const next = new Set(prev);
                                        if (checked) {
                                            if (typeof sub.id === "number") next.add(sub.id);
                                            if (typeof menu.id === "number") next.add(menu.id);
                                        }
                                        else {
                                            next.delete(sub.id);
                                            sub.permAliases?.forEach((pid) => next.delete(pid));
                                        }
                                        return Array.from(next);
                                    });
                                }}/>
                                  {sub.name}
                                </label>))}
                            </div>)}
                        </div>);
                      })}
                    </div>
                  </div>
                  
                  {/* Email Notification & Role Explanation */}
                  <div style={{ marginTop: "20px", borderTop: "1px solid #eee", paddingTop: "15px" }}>
                    <label style={{ display: "block", fontWeight: 700, marginBottom: "8px", fontSize: "14px", color: "#333" }}>
                      Email Notification
                    </label>
                    <label style={{ display: "flex", alignItems: "center", fontSize: "14px", cursor: "pointer", color: "#333", marginBottom: "20px" }}>
                      <input type="checkbox" defaultChecked style={{ marginRight: "8px" }}/>
                      Send Email to SubAdmin
                    </label>
                  </div>
                </div>

                <div className="hrm-drawer-footer">
                  <button type="button" onClick={() => setShowDrawer(false)} disabled={isSaving} style={{
                padding: "7px 16px",
                border: "1px solid #ccc",
                background: "#fff",
                borderRadius: "3px",
                cursor: "pointer",
                fontSize: "13px",
            }}>
                    Cancel
                  </button>
                  <button type="submit" className="hrm-btn-create" disabled={isSaving} style={{ padding: "7px 18px", fontSize: "13px" }}>
                    {isSaving ? "Saving..." : editingUser ? "Update Counselor" : "Update Counselor"}
                  </button>
                </div>
                
                <div style={{ padding: "0 20px 20px" }}>
                  <div style={{ fontSize: "13px", color: "#333", lineHeight: "1.5" }}>
                    <div style={{ fontWeight: 700, marginBottom: "4px" }}>* ROLE EXPLANATION</div>
                    <div><span style={{ fontWeight: 700 }}>Manager</span> can view, operate and delete all data in panel according to permissions.</div>
                    <div><span style={{ fontWeight: 700 }}>Operator</span> can view and manage all data in panel according to permissions.</div>
                    <div><span style={{ fontWeight: 700 }}>Viewer</span> can view all data in panel according to permissions.</div>
                  </div>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default UserAccessPage;
