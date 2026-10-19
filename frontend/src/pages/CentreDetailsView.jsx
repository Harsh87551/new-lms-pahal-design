import React, { useState, useEffect, useMemo } from "react";
import { ThumbsUp, Search, Plus, Pencil, Clock, X, CheckCircle, AlertCircle, } from "lucide-react";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { filterSingleSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CentreDetailsView.css";
export const CentreDetailsView = ({ onRefresh }) => {
    const [branches, setBranches] = useState([]);
    const [counselors, setCounselors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const [filterStatus, setFilterStatus] = useState("all");
    const [selectedIds, setSelectedIds] = useState([]);
    // Modal states
    const [showAddEditModal, setShowAddEditModal] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    // Form states
    const [formName, setFormName] = useState("");
    const [formAddress, setFormAddress] = useState("");
    const [formAssignId, setFormAssignId] = useState(0);
    const [formStatus, setFormStatus] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    // Toast
    const [toast, setToast] = useState(null);
    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 3000);
    };
    const fetchData = async () => {
        setLoading(true);
        try {
            const [settingsRes, usersRes] = await Promise.all([
                crmAPI.getOperationalSettings(),
                crmAPI.getUserAccess().catch(() => ({ data: { success: false, users: [] } })),
            ]);
            if (usersRes.data?.success && usersRes.data?.users) {
                setCounselors(usersRes.data.users.map((u) => ({
                    ID: u.ID,
                    name: u.username || u.name || `User ${u.ID}`,
                })));
            }
            if (settingsRes.data?.success && settingsRes.data?.branches) {
                const branchList = settingsRes.data.branches;
                // Sort descending by ID matching screenshot
                branchList.sort((a, b) => b.ID - a.ID);
                setBranches(branchList);
            }
        }
        catch (err) {
            console.error("Failed to load centre details:", err);
            showToast("error", "Failed to load centre details from database");
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchData();
    }, []);
    // Compute counts
    const totalCount = branches.length;
    const activeCount = branches.filter((s) => Number(s.status) === 1).length;
    const inactiveCount = branches.filter((s) => Number(s.status) === 0).length;
    // Filtered list
    const filteredBranches = useMemo(() => {
        return branches.filter((item) => {
            // Status filter
            if (filterStatus === "active" && Number(item.status) !== 1)
                return false;
            if (filterStatus === "inactive" && Number(item.status) !== 0)
                return false;
            // Search filter
            if (debouncedSearch.trim() !== "") {
                const query = debouncedSearch.toLowerCase().trim();
                const matchesName = (item.branchname || "").toLowerCase().includes(query);
                const matchesAddress = (item.address || "").toLowerCase().includes(query);
                const matchesCounselor = (item.counselor_name || "").toLowerCase().includes(query);
                const matchesId = String(item.ID).includes(query);
                return matchesName || matchesAddress || matchesCounselor || matchesId;
            }
            return true;
        });
    }, [branches, filterStatus, debouncedSearch]);
    // Handle select all
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredBranches.map((s) => s.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    // Handle select individual
    const handleSelectOne = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Open Create Modal
    const openCreateModal = () => {
        setEditingItem(null);
        setFormName("");
        setFormAddress("");
        setFormAssignId(counselors[0]?.ID || 0);
        setFormStatus(1);
        setShowAddEditModal(true);
    };
    // Open Edit Modal
    const openEditModal = (item) => {
        setEditingItem(item);
        setFormName(item.branchname);
        setFormAddress(item.address || "");
        setFormAssignId(Number(item.assignid || 0));
        setFormStatus(Number(item.status));
        setShowAddEditModal(true);
    };
    // Save or Update Branch / Centre
    const handleSave = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            showToast("error", "Centre Name is required");
            return;
        }
        setSubmitting(true);
        try {
            if (editingItem) {
                // Update
                const res = await crmAPI.updateBranch(editingItem.ID, {
                    branchname: formName.trim(),
                    address: formAddress.trim(),
                    assignid: Number(formAssignId) || 0,
                    status: Number(formStatus),
                });
                if (res.data?.success) {
                    showToast("success", "Centre updated successfully in MySQL Workbench!");
                    setShowAddEditModal(false);
                    await fetchData();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to update record");
                }
            }
            else {
                // Create
                const res = await crmAPI.createBranch({
                    branchname: formName.trim(),
                    address: formAddress.trim(),
                    assignid: Number(formAssignId) || 0,
                    status: Number(formStatus),
                });
                if (res.data?.success) {
                    showToast("success", "Centre created successfully in MySQL Workbench!");
                    setShowAddEditModal(false);
                    await fetchData();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to create record");
                }
            }
        }
        catch (err) {
            console.error("Save centre error:", err);
            showToast("error", err.response?.data?.message || "Error saving record to database");
        }
        finally {
            setSubmitting(false);
        }
    };
    // Bulk Actions
    const handleBulkStatus = async (newStatus) => {
        if (selectedIds.length === 0)
            return;
        const actionText = newStatus === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} centre(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateBranch(id, { status: newStatus })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} centre(s)`);
            setSelectedIds([]);
            await fetchData();
            if (onRefresh)
                onRefresh();
        }
        catch (err) {
            showError("Failed to update selected records");
        }
    };
    const handleBulkDelete = async () => {
        if (selectedIds.length === 0)
            return;
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected centre(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.deleteBranch(id)));
            showSuccess(`Deleted ${selectedIds.length} centre(s) successfully`);
            setSelectedIds([]);
            await fetchData();
            if (onRefresh)
                onRefresh();
        }
        catch (err) {
            showError("Failed to delete selected records");
        }
    };
    const getCounselorDisplay = (item) => {
        const aid = Number(item.assignid || 0);
        if (!aid && !item.counselor_name)
            return "-";
        const name = item.counselor_name || counselors.find((c) => c.ID === aid)?.name || "Counselor";
        return `[${aid}] ${name}`;
    };
    return (<div className="cd-container">
      {/* Toast Notification */}
      {toast && (<div style={{
                position: "fixed",
                top: "20px",
                right: "20px",
                zIndex: 9999,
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

      {/* Sub-header Toolbar matching screenshot */}
      <div className="cd-toolbar">
        {/* Left: CENTRE DETAILS Badge */}
        <div className="cd-title-badge">
          <ThumbsUp size={16} className="cd-title-icon"/>
          <span>CENTRE DETAILS</span>
        </div>

        {/* Center: Status Filter Pills (ALL: 25, ACTIVE: 25, INACTIVE: 0) */}
        <div className="cd-filter-pills">
          <div className={`cd-pill ${filterStatus === "all" ? "active" : ""}`} onClick={() => setFilterStatus("all")}>
            ALL : {totalCount}
          </div>
          <div className={`cd-pill ${filterStatus === "active" ? "active" : ""}`} onClick={() => setFilterStatus("active")}>
            ACTIVE : {activeCount}
          </div>
          <div className={`cd-pill ${filterStatus === "inactive" ? "active" : ""}`} onClick={() => setFilterStatus("inactive")}>
            INACTIVE : {inactiveCount}
          </div>
        </div>

        {/* Right: Search Box */}
        <div className="cd-search-wrapper">
          <input type="text" className="cd-search-input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}/>
          <Search size={14} className="cd-search-icon"/>
        </div>
      </div>

      {/* Records Count & Create New Action Row */}
      <div className="cd-action-row">
        <div className="cd-records-count">All Records : {filteredBranches.length}</div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {selectedIds.length > 0 && (<div className="cd-bulk-actions">
              <button type="button" className="cd-btn-bulk-delete" onClick={handleBulkDelete}>
                Delete ({selectedIds.length})
              </button>
              <button type="button" className="cd-btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                Set Active
              </button>
              <button type="button" className="cd-btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                Set Inactive
              </button>
            </div>)}
          <button type="button" className="cd-btn-create" onClick={openCreateModal}>
            <Plus size={14}/> Create New
          </button>
        </div>
      </div>

      {/* Centre Details Table matching screenshot */}
      <div className="cd-table-wrap">
        <table className="cd-table">
          <thead>
            <tr>
              <th className="cd-th-id">ID</th>
              <th className="cd-th-cb">
                <input type="checkbox" checked={filteredBranches.length > 0 &&
            selectedIds.length === filteredBranches.length} onChange={handleSelectAll}/>
              </th>
              <th className="cd-th-status">Status</th>
              <th className="cd-th-details">Centre Details</th>
              <th className="cd-th-counselor">Counselor</th>
              <th className="cd-th-date">Created Date &amp; Time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (<tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  Loading centre details from MySQL Workbench database...
                </td>
              </tr>) : filteredBranches.length === 0 ? (<tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  No centre details found in database
                </td>
              </tr>) : (filteredBranches.map((item) => {
            const isSelected = selectedIds.includes(item.ID);
            const isActive = Number(item.status) === 1;
            return (<tr key={item.ID} style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                    {/* ID */}
                    <td className="cd-td-id">{item.ID}</td>

                    {/* Checkbox */}
                    <td className="cd-td-cb">
                      <input type="checkbox" checked={isSelected} onChange={() => handleSelectOne(item.ID)}/>
                    </td>

                    {/* Status */}
                    <td className="cd-td-status">
                      {isActive ? (<span className="cd-status-active">
                          <span className="cd-status-dot">●</span> Active
                        </span>) : (<span className="cd-status-inactive">
                          <span className="cd-status-dot">●</span> Inactive
                        </span>)}
                    </td>

                    {/* Centre Details (Title + Address + Edit Pencil) */}
                    <td className="cd-td-details">
                      <div className="cd-details-cell">
                        <span className="cd-branch-title">{item.branchname}</span>
                        {item.address && (<span className="cd-branch-address">{item.address}</span>)}
                        <Pencil size={12} className="cd-edit-icon" onClick={() => openEditModal(item)}/>
                      </div>
                    </td>

                    {/* Counselor */}
                    <td className="cd-td-counselor">
                      {getCounselorDisplay(item)}
                    </td>

                    {/* Created Date & Time */}
                    <td className="cd-td-date">
                      <div className="cd-date-cell">
                        <Clock size={13} className="cd-date-icon"/>
                        <span>{item.createdon || "18/07/2025, 10:47:00 PM"}</span>
                      </div>
                    </td>
                  </tr>);
        }))}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Right Drawer */}
      {showAddEditModal && (<div className="cd-drawer-overlay" onClick={() => setShowAddEditModal(false)}>
          <div className="cd-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="cd-drawer-header">
              <h4>{editingItem ? `Edit Centre Details` : `Create New Centre`}</h4>
              <button type="button" className="cd-drawer-close" onClick={() => setShowAddEditModal(false)}>
                <X size={18}/>
              </button>
            </div>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div className="cd-drawer-body">
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                    Centre Name *
                  </label>
                  <input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Lucknow, Noida, South Ex, Bhopal" style={{
                width: "100%",
                height: "34px",
                padding: "4px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
            }}/>
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                    Location / Area (Optional)
                  </label>
                  <input type="text" value={formAddress} onChange={(e) => setFormAddress(e.target.value)} placeholder="e.g. Hazratganj, Sector 18, Main Road" style={{
                width: "100%",
                height: "34px",
                padding: "4px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
            }}/>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                      Assigned Counselor
                    </label>
                    <Select value={formAssignId
                ? {
                    value: String(formAssignId),
                    label: counselors.find((c) => c.ID === formAssignId)?.name
                        ? `[${formAssignId}] ${counselors.find((c) => c.ID === formAssignId)?.name}`
                        : `[${formAssignId}]`,
                }
                : { value: "0", label: "-- Select Counselor --" }} onChange={(opt) => setFormAssignId(opt ? Number(opt.value) : 0)} options={[
                { value: "0", label: "-- Select Counselor --" },
                ...counselors.map((c) => ({
                    value: String(c.ID),
                    label: `[${c.ID}] ${c.name}`,
                })),
            ]} styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                  </div>

                  <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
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
                </div>
              </div>

              <div className="cd-drawer-footer">
                <button type="button" onClick={() => setShowAddEditModal(false)} style={{
                padding: "7px 16px",
                border: "1px solid #ccc",
                background: "#fff",
                borderRadius: "3px",
                cursor: "pointer",
            }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="cd-btn-create">
                  {submitting ? "Saving..." : editingItem ? "Update Record in MySQL" : "Save Record to MySQL"}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
};
export default CentreDetailsView;
