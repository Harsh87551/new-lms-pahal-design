import React, { useState, useEffect, useMemo } from "react";
import { ThumbsUp, Search, Plus, Pencil, Clock, X, CheckCircle, AlertCircle, } from "lucide-react";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { filterSingleSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./LeadStatusView.css";
export const LeadStatusView = ({ onRefresh }) => {
    const [statuses, setStatuses] = useState([]);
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
    const [formRemarks, setFormRemarks] = useState("");
    const [formSortOrder, setFormSortOrder] = useState(0);
    const [formStatus, setFormStatus] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    // Toast
    const [toast, setToast] = useState(null);
    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 3000);
    };
    const fetchStatuses = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getOperationalSettings();
            if (res.data?.success && res.data?.statuses) {
                // Filter only primary Lead Stages (where substage == 0 or null)
                const primaryStages = res.data.statuses.filter((item) => item.substage === 0 || item.substage === "0" || item.substage === null || item.substage === undefined);
                // Sort descending by sortorder/ID to match screenshot order (Next Year -> Untouched)
                primaryStages.sort((a, b) => (Number(b.sortorder || b.ID) - Number(a.sortorder || a.ID)));
                setStatuses(primaryStages);
            }
        }
        catch (err) {
            console.error("Failed to load lead statuses:", err);
            showToast("error", "Failed to load lead statuses from database");
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchStatuses();
    }, []);
    // Compute counts
    const totalCount = statuses.length;
    const activeCount = statuses.filter((s) => Number(s.status) === 1).length;
    const inactiveCount = statuses.filter((s) => Number(s.status) === 0).length;
    // Filtered list
    const filteredStatuses = useMemo(() => {
        return statuses.filter((item) => {
            // Status filter
            if (filterStatus === "active" && Number(item.status) !== 1)
                return false;
            if (filterStatus === "inactive" && Number(item.status) !== 0)
                return false;
            // Search filter
            if (debouncedSearch.trim() !== "") {
                const query = debouncedSearch.toLowerCase().trim();
                const matchesName = (item.leadstatus || "").toLowerCase().includes(query);
                const matchesRemarks = (item.remarks || "").toLowerCase().includes(query);
                const matchesId = String(item.ID).includes(query);
                return matchesName || matchesRemarks || matchesId;
            }
            return true;
        });
    }, [statuses, filterStatus, debouncedSearch]);
    // Handle select all
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredStatuses.map((s) => s.ID));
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
        setFormRemarks("");
        const maxOrder = statuses.reduce((max, s) => Math.max(max, Number(s.sortorder || 0)), 0);
        setFormSortOrder(maxOrder + 1);
        setFormStatus(1);
        setShowAddEditModal(true);
    };
    // Open Edit Modal
    const openEditModal = (item) => {
        setEditingItem(item);
        setFormName(item.leadstatus);
        setFormRemarks(item.remarks || "");
        setFormSortOrder(item.sortorder ?? 0);
        setFormStatus(Number(item.status));
        setShowAddEditModal(true);
    };
    // Save or Update Lead Status
    const handleSave = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            showToast("error", "Lead Stage Name is required");
            return;
        }
        setSubmitting(true);
        try {
            if (editingItem) {
                // Update
                const res = await crmAPI.updateLeadStatus(editingItem.ID, {
                    leadstatus: formName.trim(),
                    remarks: formRemarks.trim() || null,
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                    substage: 0,
                });
                if (res.data?.success) {
                    showToast("success", "Lead Stage updated successfully in MySQL Workbench!");
                    setShowAddEditModal(false);
                    await fetchStatuses();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to update record");
                }
            }
            else {
                // Create
                const res = await crmAPI.createLeadStatus({
                    leadstatus: formName.trim(),
                    remarks: formRemarks.trim() || null,
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                    substage: 0,
                    leadstatusid: "0",
                });
                if (res.data?.success) {
                    showToast("success", "Lead Stage created successfully in MySQL Workbench!");
                    setShowAddEditModal(false);
                    await fetchStatuses();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to create record");
                }
            }
        }
        catch (err) {
            console.error("Save lead status error:", err);
            showToast("error", err.response?.data?.message || "Error saving record to database");
        }
        finally {
            setSubmitting(false);
        }
    };
    // Inline update for Sort Order
    const handleOrderBlur = async (id, currentOrder, newOrderStr) => {
        const newOrder = parseInt(newOrderStr, 10);
        if (isNaN(newOrder) || newOrder === currentOrder)
            return;
        try {
            await crmAPI.updateLeadStatus(id, { sortorder: newOrder });
            setStatuses((prev) => prev.map((s) => (s.ID === id ? { ...s, sortorder: newOrder } : s)));
            showToast("success", "Sort order updated in MySQL Workbench");
        }
        catch (err) {
            console.error("Update sortorder error:", err);
            showToast("error", "Failed to update sort order");
        }
    };
    // Bulk Actions
    const handleBulkStatus = async (newStatus) => {
        if (selectedIds.length === 0)
            return;
        const actionText = newStatus === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} lead stage(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateLeadStatus(id, { status: newStatus })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} lead stage(s)`);
            setSelectedIds([]);
            await fetchStatuses();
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
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected lead stage(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.deleteLeadStatus(id)));
            showSuccess(`Deleted ${selectedIds.length} record(s) successfully`);
            setSelectedIds([]);
            await fetchStatuses();
            if (onRefresh)
                onRefresh();
        }
        catch (err) {
            showError("Failed to delete selected records");
        }
    };
    return (<div className="lst-container">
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
      <div className="lst-toolbar">
        {/* Left: LEAD STAGE Badge with Thumbs up */}
        <div className="lst-title-badge">
          <ThumbsUp size={16} className="lst-title-icon"/>
          <span>LEAD STAGE</span>
        </div>

        {/* Center: Status Filter Pills (ALL: 8, ACTIVE: 8, INACTIVE: 0) */}
        <div className="lst-filter-pills">
          <div className={`lst-pill ${filterStatus === "all" ? "active" : ""}`} onClick={() => setFilterStatus("all")}>
            ALL : {totalCount}
          </div>
          <div className={`lst-pill ${filterStatus === "active" ? "active" : ""}`} onClick={() => setFilterStatus("active")}>
            ACTIVE : {activeCount}
          </div>
          <div className={`lst-pill ${filterStatus === "inactive" ? "active" : ""}`} onClick={() => setFilterStatus("inactive")}>
            INACTIVE : {inactiveCount}
          </div>
        </div>

        {/* Right: Search Box */}
        <div className="lst-search-wrapper">
          <input type="text" className="lst-search-input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}/>
          <Search size={14} className="lst-search-icon"/>
        </div>
      </div>

      {/* Records Count & Create New Action Row */}
      <div className="lst-action-row">
        <div className="lst-records-count">All Records : {filteredStatuses.length}</div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {selectedIds.length > 0 && (<div className="lst-bulk-actions">
              <button type="button" className="lst-btn-bulk-delete" onClick={handleBulkDelete}>
                Delete ({selectedIds.length})
              </button>
              <button type="button" className="lst-btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                Set Active
              </button>
              <button type="button" className="lst-btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                Set Inactive
              </button>
            </div>)}
          <button type="button" className="lst-btn-create" onClick={openCreateModal}>
            <Plus size={14}/> Create New
          </button>
        </div>
      </div>

      {/* Lead Stage / Status Table matching screenshot */}
      <div className="lst-table-wrap">
        <table className="lst-table">
          <thead>
            <tr>
              <th className="lst-th-sn">SN</th>
              <th className="lst-th-cb">
                <input type="checkbox" checked={filteredStatuses.length > 0 &&
            selectedIds.length === filteredStatuses.length} onChange={handleSelectAll}/>
              </th>
              <th className="lst-th-status">Status</th>
              <th className="lst-th-order">Order</th>
              <th className="lst-th-stage">Lead Stage</th>
              <th className="lst-th-date">Created Date &amp; Time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (<tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  Loading lead stages from MySQL Workbench database...
                </td>
              </tr>) : filteredStatuses.length === 0 ? (<tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  No lead stages found in database
                </td>
              </tr>) : (filteredStatuses.map((item) => {
            const isSelected = selectedIds.includes(item.ID);
            const isActive = Number(item.status) === 1;
            return (<tr key={item.ID} style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                    {/* SN */}
                    <td className="lst-td-sn">{item.ID}</td>

                    {/* Checkbox */}
                    <td className="lst-td-cb">
                      <input type="checkbox" checked={isSelected} onChange={() => handleSelectOne(item.ID)}/>
                    </td>

                    {/* Status */}
                    <td className="lst-td-status">
                      {isActive ? (<span className="lst-status-active">
                          <span className="lst-status-dot">●</span> Active
                        </span>) : (<span className="lst-status-inactive">
                          <span className="lst-status-dot">●</span> Inactive
                        </span>)}
                    </td>

                    {/* Order */}
                    <td className="lst-td-order">
                      <input type="number" className="lst-order-input" defaultValue={item.sortorder ?? 0} onBlur={(e) => handleOrderBlur(item.ID, item.sortorder ?? 0, e.target.value)} onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.target.blur();
                    }
                }}/>
                    </td>

                    {/* Lead Stage + Remarks + Edit Pencil */}
                    <td className="lst-td-stage">
                      <div className="lst-stage-name-cell">
                        <span className="lst-stage-title">{item.leadstatus}</span>
                        {item.remarks && (<span className="lst-stage-remarks">{item.remarks}</span>)}
                        <Pencil size={12} className="lst-edit-icon" onClick={() => openEditModal(item)}/>
                      </div>
                    </td>

                    {/* Created Date & Time */}
                    <td className="lst-td-date">
                      <div className="lst-date-cell">
                        <Clock size={13} className="lst-date-icon"/>
                        <span>{item.createdon || "18/07/2025, 10:47:00 PM"}</span>
                      </div>
                    </td>
                  </tr>);
        }))}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Right Drawer */}
      {showAddEditModal && (<div className="lst-drawer-overlay" onClick={() => setShowAddEditModal(false)}>
          <div className="lst-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="lst-drawer-header">
              <h4>{editingItem ? `Edit Lead Stage` : `Create New Lead Stage`}</h4>
              <button type="button" className="lst-drawer-close" onClick={() => setShowAddEditModal(false)}>
                <X size={18}/>
              </button>
            </div>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div className="lst-drawer-body">
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                    Lead Stage Name *
                  </label>
                  <input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Hot, Warm, Cold, Admission Done" style={{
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
                    Remarks / Alias Note (Optional)
                  </label>
                  <input type="text" value={formRemarks} onChange={(e) => setFormRemarks(e.target.value)} placeholder="e.g. aligned demo, admission" style={{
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
                      Sort Order
                    </label>
                    <input type="number" value={formSortOrder} onChange={(e) => setFormSortOrder(e.target.value)} style={{
                width: "100%",
                height: "34px",
                padding: "4px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
            }}/>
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

              <div className="lst-drawer-footer">
                <button type="button" onClick={() => setShowAddEditModal(false)} style={{
                padding: "7px 16px",
                border: "1px solid #ccc",
                background: "#fff",
                borderRadius: "3px",
                cursor: "pointer",
            }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="lst-btn-create">
                  {submitting ? "Saving..." : editingItem ? "Update Record in MySQL" : "Save Record to MySQL"}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
};
export default LeadStatusView;
