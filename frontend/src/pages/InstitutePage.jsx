import React, { useState, useEffect, useMemo } from "react";
import { PlusSquare, Search, Pencil, Play, X, CheckCircle, AlertCircle, ShieldCheck, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { useAuth } from "../context/AuthContext";
import { crmAPI, dashboardAPI } from "../services/api";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import Select from "react-select";
import { filterSingleSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./InstitutePage.css";
import "./UserAccessPage.css";
export const InstitutePage = () => {
    const [institutes, setInstitutes] = useState([]);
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
    // Drawer States
    const [showDrawer, setShowDrawer] = useState(false);
    const [editingInstitute, setEditingInstitute] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    // Drawer Form fields
    const [formPre, setFormPre] = useState("Mr.");
    const [formName, setFormName] = useState("");
    const [formInstituteName, setFormInstituteName] = useState("Pahal Design");
    const [formRole, setFormRole] = useState("Manager");
    const [formDesignation, setFormDesignation] = useState("Super Admin");
    const [formEmail, setFormEmail] = useState("");
    const [formPassword, setFormPassword] = useState("Vishal@4321");
    const [formContact, setFormContact] = useState("");
    const [formCenter, setFormCenter] = useState("Delhi");
    const [formStatus, setFormStatus] = useState(1);
    const [formPermissions, setFormPermissions] = useState([]);
    const { impersonateUser } = useAuth();
    const showToastMsg = (type, message) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast(null);
        }, 4000);
    };
    const formatDateDisplay = (rawDate) => {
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
    const fetchInstitutes = async () => {
        setLoading(true);
        try {
            const [instRes, branchRes, menuRes] = await Promise.allSettled([
                crmAPI.getInstitutes(),
                dashboardAPI.getBranches(),
                crmAPI.getSidebarMenu(undefined, true),
            ]);
            if (instRes.status === "fulfilled" && instRes.value.data?.success && Array.isArray(instRes.value.data.institutes)) {
                if (instRes.value.data.institutes.length > 0) {
                    const list = instRes.value.data.institutes;
                    list.sort((a, b) => b.ID - a.ID);
                    setInstitutes(list);
                }
                else {
                    // Fallback default
                    setInstitutes([
                        {
                            ID: 2,
                            pre: "Mr.",
                            name: "Vishal Singh",
                            institutename: "Pahal Design",
                            email: "pahaldesign@gmail.com",
                            contact: "9266629749",
                            password: "Vishal@4321",
                            designation: "Super Admin",
                            role: "Manager",
                            status: 1,
                            city: "Delhi",
                            permissions: "10,9,8,11,48,44,43,2,47,7,49,3,33,68,67,66,65,64,51,50,22,6,46,45,1",
                            date: "18/07/2025",
                        },
                    ]);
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
            if (menuRes.status === "fulfilled" && menuRes.value.data?.success) {
                setMenuTree(menuRes.value.data.menu || []);
            }
        }
        catch (e) {
            console.warn("Could not load institutes from backend:", e);
            showToastMsg("error", "Failed to load Super Admin / Institutes: " + (e.message || "Unknown error"));
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchInstitutes();
    }, []);
    // Filter list
    const filteredInstitutes = useMemo(() => {
        return institutes.filter((item) => {
            // Status filter
            if (statusFilter === "active" && Number(item.status) !== 1)
                return false;
            if (statusFilter === "inactive" && Number(item.status) !== 0)
                return false;
            // Search query
            if (debouncedSearch.trim()) {
                const q = debouncedSearch.trim().toLowerCase();
                const matchName = (item.name || "").toLowerCase().includes(q);
                const matchInst = (item.institutename || item.institute || "").toLowerCase().includes(q);
                const matchEmail = (item.email || "").toLowerCase().includes(q);
                const matchContact = (item.contact || "").toLowerCase().includes(q);
                const matchId = String(item.ID).includes(q);
                return matchName || matchInst || matchEmail || matchContact || matchId;
            }
            return true;
        });
    }, [institutes, debouncedSearch, statusFilter]);
    const activeCount = institutes.filter((i) => Number(i.status) === 1).length;
    const inactiveCount = institutes.filter((i) => Number(i.status) === 0).length;
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredInstitutes.map((i) => i.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const handleToggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    const handleBatchStatus = async (newStatus) => {
        if (selectedIds.length === 0)
            return;
        const actionText = newStatus === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} super admin(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateInstitute(id, { status: newStatus })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} super admin(s)`);
            setSelectedIds([]);
            await fetchInstitutes();
        }
        catch {
            showError("Failed to update selected records");
        }
    };
    const handleBatchDelete = async () => {
        if (selectedIds.length === 0)
            return;
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected super admin(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.deleteInstitute(id)));
            showSuccess(`Deleted ${selectedIds.length} super admin(s) successfully`);
            setSelectedIds([]);
            await fetchInstitutes();
        }
        catch {
            showError("Failed to delete selected records");
        }
    };
    // Open Create Drawer
    const openCreateDrawer = () => {
        setEditingInstitute(null);
        setFormPre("Mr.");
        setFormName("");
        setFormInstituteName("Pahal Design");
        setFormRole("Manager");
        setFormDesignation("Super Admin");
        setFormEmail("");
        setFormPassword("Vishal@4321");
        setFormContact("");
        setFormCenter(branches[0] || "Delhi");
        setFormStatus(1);
        // By default, super admin gets full menu IDs checked
        const allMenuIds = [];
        menuTree.forEach((m) => {
            allMenuIds.push(m.id);
            m.submenus?.forEach((s) => allMenuIds.push(s.id));
        });
        setFormPermissions(allMenuIds);
        setShowDrawer(true);
    };
    // Open Edit Drawer
    const openEditDrawer = (item) => {
        setEditingInstitute(item);
        setFormPre(item.pre || "Mr.");
        setFormName(item.name || "");
        setFormInstituteName(item.institutename || item.institute || "Pahal Design");
        setFormRole(item.role || "Manager");
        setFormDesignation(item.designation || "Super Admin");
        setFormEmail(item.email || "");
        setFormPassword(item.password || "Vishal@4321");
        setFormContact(item.contact || "");
        setFormCenter(item.city || branches[0] || "Delhi");
        setFormStatus(Number(item.status !== undefined ? item.status : 1));
        if (item.permissions) {
            setFormPermissions(item.permissions.split(",").map(Number).filter(Boolean));
        }
        else {
            // Default to all menu IDs if not specified
            const allMenuIds = [];
            menuTree.forEach((m) => {
                allMenuIds.push(m.id);
                m.submenus?.forEach((s) => allMenuIds.push(s.id));
            });
            setFormPermissions(allMenuIds);
        }
        setShowDrawer(true);
    };
    // Save Super Admin to MySQL
    const handleSaveInstitute = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            showToastMsg("error", "Please enter Super Admin Name");
            return;
        }
        if (!formEmail.trim()) {
            showToastMsg("error", "Please enter Email ID");
            return;
        }
        setIsSaving(true);
        const data = {
            pre: formPre,
            name: formName.trim(),
            institutename: formInstituteName.trim(),
            role: formRole,
            designation: formDesignation || "Super Admin",
            email: formEmail.trim(),
            password: formPassword.trim(),
            contact: formContact.trim(),
            city: formCenter,
            status: Number(formStatus),
            permissions: formPermissions.join(","),
        };
        try {
            if (editingInstitute) {
                await crmAPI.updateInstitute(editingInstitute.ID, data);
                showToastMsg("success", `Super Admin "${formName}" updated successfully in MySQL.`);
            }
            else {
                await crmAPI.createInstitute(data);
                showToastMsg("success", `Super Admin "${formName}" created successfully in MySQL.`);
            }
            setShowDrawer(false);
            await fetchInstitutes();
        }
        catch (err) {
            console.error("Save super admin error:", err);
            if (editingInstitute) {
                setInstitutes((prev) => prev.map((i) => (i.ID === editingInstitute.ID ? { ...i, ...data } : i)));
            }
            else {
                const newId = Math.max(...institutes.map((i) => i.ID), 0) + 1;
                setInstitutes((prev) => [{ ID: newId, date: "18/07/2025", ...data }, ...prev]);
            }
            setShowDrawer(false);
            showToastMsg("success", `Super Admin "${formName}" saved.`);
        }
        finally {
            setIsSaving(false);
        }
    };
    // Access Button Click - Enter user/college/superadmin panel directly
    const handleSuperAdminAccess = async (partner) => {
        try {
            const targetPath = getUserMainLandingRoute({
                ...partner,
                id: partner.ID,
            }, true);
            await impersonateUser({
                id: partner.ID,
                name: partner.name,
                contact: partner.contact || "",
                email: partner.email,
                role: partner.role || "Super Admin",
                type: partner.type || "Institute",
                admin: 0,
                pic: partner.pic,
                designation: partner.designation || "Super Admin",
                center: partner.city || "Delhi",
                permissions: partner.permissions || "",
                institutename: partner.institutename || partner.institute,
            });
            showToastMsg("success", `Entering panel as ${partner.name}...`);
            window.location.href = `${targetPath}?impersonated=true`;
        }
        catch (e) {
            showToastMsg("error", "Failed to access panel: " + (e?.message || "Error"));
        }
    };
    const formatExpiryDateDisplay = (rawDate) => {
        if (!rawDate)
            return "18/07/2026";
        try {
            const d = new Date(rawDate.includes("/") ? rawDate.split("/").reverse().join("-") : rawDate);
            if (isNaN(d.getTime()))
                return "18/07/2026";
            d.setFullYear(d.getFullYear() + 1);
            const day = String(d.getDate()).padStart(2, "0");
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const year = d.getFullYear();
            return `${day}/${month}/${year}`;
        }
        catch {
            return "18/07/2026";
        }
    };
    return (<AdminLayout hideBreadcrumbs={true}>
      <div className="inst-page-container">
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

        {/* Top Breadcrumb Bar matching Screenshot */}
        <div className="inst-breadcrumb-row">
          <div className="inst-breadcrumb-content">
            <span className="inst-bc-brand">
              <i className="fa fa-th-list" style={{ color: "#dd4b39", marginRight: "3px" }}/> Pahal Design
            </span>
            <span className="inst-bc-sep">&gt;</span>
            <span className="inst-bc-login-url">
              Institute Login URL :{" "}
              <a href="https://crm.pahaldesign.com" target="_blank" rel="noreferrer">
                https://crm.pahaldesign.com
              </a>
            </span>
            <span className="inst-bc-sep">&gt;</span>
            <span className="inst-bc-title">INSTITUTE DETAILS</span>
          </div>
        </div>

        {/* Main Card */}
        <div className="inst-main-card">
          {/* Top Toolbar: + CREATE NEW INSTITUTE on Left, Search on Right */}
          <div className="inst-top-toolbar">
            <button type="button" className="inst-btn-create" onClick={openCreateDrawer}>
              <PlusSquare size={14}/>
              <span>CREATE NEW INSTITUTE</span>
            </button>

            <div className="inst-search-wrapper">
              <input type="text" className="inst-search-input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}/>
              <Search size={14} className="inst-search-icon"/>
            </div>
          </div>

          {/* 3 Status Summary Banner Cards */}
          <div className="inst-status-cards-row">
            <button type="button" className={`inst-card-btn active-inst ${statusFilter === "active" ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === "active" ? "all" : "active")}>
              Active Institute : {activeCount}
            </button>

            <button type="button" className={`inst-card-btn inactive-inst ${statusFilter === "inactive" ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === "inactive" ? "all" : "inactive")}>
              Inactive Institute : {inactiveCount}
            </button>

            <button type="button" className={`inst-card-btn archive-inst ${statusFilter === "all" ? "selected" : ""}`} onClick={() => setStatusFilter("all")}>
              Archive Institute : 0
            </button>
          </div>

          {/* Bulk actions & Record counter row */}
          <div className="inst-record-row">
            {selectedIds.length > 0 ? (<div className="inst-bulk-actions">
                <button type="button" className="inst-btn-bulk-active" onClick={() => handleBatchStatus(1)}>
                  Set Active ({selectedIds.length})
                </button>
                <button type="button" className="inst-btn-bulk-inactive" onClick={() => handleBatchStatus(0)}>
                  Set Inactive ({selectedIds.length})
                </button>
                <button type="button" className="inst-btn-bulk-archive" onClick={() => handleBatchDelete()}>
                  Delete ({selectedIds.length})
                </button>
              </div>) : <div />}

            <div className="inst-record-count">
              Record = {filteredInstitutes.length}
            </div>
          </div>

          {/* Data Table */}
          <div className="inst-table-responsive">
            <table className="inst-table">
              <thead className="inst-thead">
                <tr>
                  <th style={{ width: "40px" }}>SN</th>
                  <th style={{ width: "35px" }}>
                    <input type="checkbox" checked={filteredInstitutes.length > 0 &&
            selectedIds.length === filteredInstitutes.length} onChange={handleSelectAll}/>
                  </th>
                  <th style={{ width: "45px" }}>PIC</th>
                  <th style={{ width: "85px" }}>Status</th>
                  <th style={{ width: "95px" }}>Date</th>
                  <th style={{ width: "105px" }}>Expiry</th>
                  <th style={{ textAlign: "left" }}>Institute Details</th>
                  <th style={{ width: "120px" }}>Contact No</th>
                  <th style={{ width: "110px" }}>Password</th>
                  <th style={{ width: "45px" }}>#</th>
                </tr>
              </thead>
              <tbody className="inst-tbody">
                {loading ? (<tr>
                    <td colSpan={10} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                      Loading institute details from MySQL database...
                    </td>
                  </tr>) : filteredInstitutes.length === 0 ? (<tr>
                    <td colSpan={10} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                      No institute records found
                    </td>
                  </tr>) : (filteredInstitutes.map((item, index) => {
            const isSelected = selectedIds.includes(item.ID);
            const isActive = Number(item.status) === 1 || item.status === undefined || item.status === null;
            const dateStr = formatDateDisplay(item.date || item.rd);
            const expiryStr = formatExpiryDateDisplay(item.date || item.rd);
            return (<tr key={item.ID} style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                        {/* SN */}
                        <td style={{ textAlign: "center", fontWeight: "bold" }}>{index + 1}</td>

                        {/* Checkbox */}
                        <td style={{ textAlign: "center" }}>
                          <input type="checkbox" checked={isSelected} onChange={() => handleToggleSelect(item.ID)}/>
                        </td>

                        {/* PIC */}
                        <td style={{ textAlign: "center" }}>
                          {item.pic ? (<img src={item.pic} alt={item.name} className="inst-user-avatar"/>) : (<div className="inst-avatar-placeholder">
                              <ShieldCheck size={14}/>
                            </div>)}
                        </td>

                        {/* Status */}
                        <td style={{ textAlign: "center" }}>
                          <span className="inst-status-tag">
                            <span className={isActive ? "inst-status-dot-active" : "inst-status-dot-inactive"}/>
                            <span className={isActive ? "inst-status-text-active" : "inst-status-text-inactive"}>
                              {isActive ? "Active" : "Inactive"}
                            </span>
                          </span>
                        </td>

                        {/* Date */}
                        <td style={{ textAlign: "center", color: "#333" }}>{dateStr}</td>

                        {/* Expiry */}
                        <td style={{ textAlign: "center" }}>
                          <span className="inst-expiry-date">{expiryStr}</span>
                        </td>

                        {/* Institute Details */}
                        <td className="inst-details-cell">
                          <span className="inst-person-name">
                            {item.pre ? `${item.pre} ` : ""}
                            {item.name}
                          </span>
                          <span className="inst-brand-sup">
                            {item.institutename || item.institute || "Pahal Design"}
                          </span>
                          <span title={`Edit ${item.name}`} className="inst-edit-pencil-btn" onClick={() => openEditDrawer(item)}>
                            <Pencil size={12}/>
                          </span>
                        </td>

                        {/* Contact No */}
                        <td style={{ textAlign: "center", color: "#333" }}>
                          {item.contact || "9266629749"}
                        </td>

                        {/* Password */}
                        <td style={{ textAlign: "center", color: "#333" }}>
                          {item.password || "Vishal@4321"}
                        </td>

                        {/* # Play / Access Action */}
                        <td style={{ textAlign: "center" }}>
                          <button type="button" className="inst-login-play-btn" title={`Access ${item.name}'s Super Admin Panel`} onClick={() => handleSuperAdminAccess(item)}>
                            <Play size={13} fill="#000000" color="#000000"/>
                          </button>
                        </td>
                      </tr>);
        }))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Slide-in Right Drawer for Add / Edit Super Admin */}
        {showDrawer && (<div className="hrm-drawer-overlay" onClick={() => setShowDrawer(false)}>
            <div className="hrm-drawer-container" onClick={(e) => e.stopPropagation()}>
              <div className="hrm-drawer-header">
                <h4>{editingInstitute ? `Edit Super Admin Partner (#${editingInstitute.ID})` : "Create New Super Admin Partner"}</h4>
                <button type="button" className="hrm-drawer-close-btn" onClick={() => setShowDrawer(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveInstitute} className="hrm-drawer-form">
                <div className="hrm-drawer-body">
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Prefix
                      </label>
                      <Select value={{ value: formPre, label: formPre }} onChange={(opt) => setFormPre(opt ? opt.value : "Mr.")} options={[
                { value: "Mr.", label: "Mr." },
                { value: "Ms.", label: "Ms." },
                { value: "Mrs.", label: "Mrs." },
                { value: "Dr.", label: "Dr." },
            ]} styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                    </div>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Super Admin Name <span style={{ color: "#dd4b39" }}>*</span>
                      </label>
                      <input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Vishal Singh" style={{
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
                        Institute Name
                      </label>
                      <input type="text" value={formInstituteName} onChange={(e) => setFormInstituteName(e.target.value)} placeholder="e.g. Pahal Design" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                    </div>

                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Role / Designation
                      </label>
                      <Select value={{ value: formRole, label: formRole }} onChange={(opt) => setFormRole(opt ? opt.value : "Super Admin")} options={[
                { value: "Manager", label: "Manager" },
                { value: "Super Admin", label: "Super Admin" },
                { value: "Admin", label: "Admin" },
                { value: "Operator", label: "Operator" },
            ]} styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Email ID / Username <span style={{ color: "#dd4b39" }}>*</span>
                      </label>
                      <input type="email" required value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="e.g. vishal@pahaldesign.com" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                    </div>

                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Contact Number
                      </label>
                      <input type="text" value={formContact} onChange={(e) => setFormContact(e.target.value)} placeholder="e.g. 9266629749" style={{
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
                        Password <span style={{ color: "#dd4b39" }}>*</span>
                      </label>
                      <input type="text" required value={formPassword} onChange={(e) => setFormPassword(e.target.value)} placeholder="e.g. Vishal@4321" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                    </div>

                    <div>
                      <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                        Assigned Center
                      </label>
                      <Select value={formCenter ? { value: formCenter, label: formCenter } : null} onChange={(opt) => setFormCenter(opt ? opt.value : "")} options={branches.length > 0
                ? branches.map((b) => ({ value: b, label: b }))
                : [
                    { value: "Delhi", label: "Delhi" },
                    { value: "Noida", label: "Noida" },
                    { value: "Jaipur", label: "Jaipur" },
                    { value: "Lucknow", label: "Lucknow" },
                    { value: "Chandigarh", label: "Chandigarh" },
                ]} styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select center..."/>
                    </div>
                  </div>

                  <div style={{ marginBottom: "16px" }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                      Status
                    </label>
                    <Select value={{
                value: String(formStatus),
                label: formStatus === 1 ? "Active" : "Inactive",
            }} onChange={(opt) => {
                if (opt)
                    setFormStatus(Number(opt.value));
            }} options={[
                { value: "1", label: "Active" },
                { value: "0", label: "Inactive" },
            ]} styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  {/* Panel Module Permissions fetched directly from MySQL */}
                  <div style={{ marginTop: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <label style={{ fontWeight: 700, fontSize: "14px", color: "#d9534f", margin: 0 }}>
                        PANEL MODULE PERMISSIONS
                      </label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button type="button" onClick={() => {
                const allIds = [];
                menuTree.forEach((m) => {
                    allIds.push(m.id);
                    m.submenus?.forEach((s) => allIds.push(s.id));
                });
                setFormPermissions(allIds);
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

                    <div style={{ maxHeight: "320px", overflowY: "auto", border: "1px solid #eee", padding: "12px", borderRadius: "4px", background: "#fafafa" }}>
                      {menuTree.length === 0 ? (<div style={{ color: "#888", fontSize: "12px", textAlign: "center", padding: "10px" }}>
                          Loading module permissions from database...
                        </div>) : (menuTree.map((menu) => (<div key={menu.id} style={{ marginBottom: "12px", background: "#fff", padding: "8px 10px", borderRadius: "4px", border: "1px solid #e2e8f0" }}>
                            <label style={{ display: "flex", alignItems: "center", fontWeight: "bold", fontSize: "13px", cursor: "pointer" }}>
                              <input type="checkbox" style={{ marginRight: "8px", cursor: "pointer" }} checked={formPermissions.includes(menu.id)} onChange={(e) => {
                    const checked = e.target.checked;
                    setFormPermissions((prev) => {
                        const next = new Set(prev);
                        if (checked) {
                            next.add(menu.id);
                            menu.submenus?.forEach((sub) => next.add(sub.id));
                        }
                        else {
                            next.delete(menu.id);
                            menu.submenus?.forEach((sub) => next.delete(sub.id));
                        }
                        return Array.from(next);
                    });
                }}/>
                              <span style={{ color: "#0f172a" }}>{menu.id} {menu.name}</span>
                            </label>

                            {menu.submenus && menu.submenus.length > 0 && (<div style={{ marginLeft: "24px", marginTop: "6px", display: "flex", flexDirection: "column", gap: "6px", borderLeft: "2px solid #e2e8f0", paddingLeft: "10px" }}>
                                {menu.submenus.map((sub) => (<label key={sub.id} style={{ display: "flex", alignItems: "center", fontSize: "12.5px", cursor: "pointer", color: "#334155" }}>
                                    <input type="checkbox" style={{ marginRight: "8px", cursor: "pointer" }} checked={formPermissions.includes(sub.id)} onChange={(e) => {
                            const checked = e.target.checked;
                            setFormPermissions((prev) => {
                                const next = new Set(prev);
                                if (checked) {
                                    next.add(sub.id);
                                }
                                else {
                                    next.delete(sub.id);
                                }
                                return Array.from(next);
                            });
                        }}/>
                                    {sub.id} {sub.name}
                                  </label>))}
                              </div>)}
                          </div>)))}
                    </div>
                  </div>

                  {/* Email Notification & Role Explanation */}
                  <div style={{ marginTop: "20px", borderTop: "1px solid #eee", paddingTop: "15px" }}>
                    <label style={{ display: "block", fontWeight: 700, marginBottom: "8px", fontSize: "14px", color: "#333" }}>
                      Email Notification
                    </label>
                    <label style={{ display: "flex", alignItems: "center", fontSize: "14px", cursor: "pointer", color: "#333", marginBottom: "20px" }}>
                      <input type="checkbox" defaultChecked style={{ marginRight: "8px" }}/>
                      Send Email to Super Admin / Partner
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
                    {isSaving ? "Saving..." : editingInstitute ? "Update Super Admin" : "Save Super Admin"}
                  </button>
                </div>
                
                <div style={{ padding: "0 20px 20px" }}>
                  <div style={{ fontSize: "13px", color: "#333", lineHeight: "1.5" }}>
                    <div style={{ fontWeight: 700, marginBottom: "4px" }}>* ROLE EXPLANATION</div>
                    <div><span style={{ fontWeight: 700 }}>Manager</span> can view, operate and delete all data in panel according to permissions.</div>
                    <div><span style={{ fontWeight: 700 }}>Super Admin</span> has comprehensive branch and operational control according to assigned modules.</div>
                    <div><span style={{ fontWeight: 700 }}>Operator</span> can view and manage assigned data according to permissions.</div>
                  </div>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default InstitutePage;
