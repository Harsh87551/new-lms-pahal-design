import React, { useState, useEffect, useMemo } from "react";
import { ThumbsUp, Info, Search, Plus, Pencil, Clock, X, CheckCircle, AlertCircle, } from "lucide-react";
import { crmAPI } from "../services/api";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import Select from "react-select";
import { filterSingleSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import "./LeadSourceView.css";
export const LeadSourceView = ({ onRefresh }) => {
    const [sources, setSources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const [filterStatus, setFilterStatus] = useState("all");
    const [selectedIds, setSelectedIds] = useState([]);
    // Modal states
    const [showInstructionsModal, setShowInstructionsModal] = useState(false);
    const [showAddEditModal, setShowAddEditModal] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    // Form states
    const [formSource, setFormSource] = useState("");
    const [formSortOrder, setFormSortOrder] = useState(0);
    const [formStatus, setFormStatus] = useState(1);
    const [formAuthStatus, setFormAuthStatus] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    // Toast
    const [toast, setToast] = useState(null);
    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 3000);
    };
    const fetchSources = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getOperationalSettings();
            if (res.data?.success && res.data?.sources) {
                setSources(res.data.sources);
            }
        }
        catch (err) {
            console.error("Failed to load lead sources:", err);
            showToast("error", "Failed to load lead sources");
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchSources();
    }, []);
    // Compute counts
    const totalCount = sources.length;
    const activeCount = sources.filter((s) => Number(s.status) === 1).length;
    const inactiveCount = sources.filter((s) => Number(s.status) === 0).length;
    // Filtered list
    const filteredSources = useMemo(() => {
        return sources.filter((item) => {
            // Status filter
            if (filterStatus === "active" && Number(item.status) !== 1)
                return false;
            if (filterStatus === "inactive" && Number(item.status) !== 0)
                return false;
            // Search filter
            if (debouncedSearch.trim() !== "") {
                const query = debouncedSearch.toLowerCase().trim();
                const matchesName = (item.source || "").toLowerCase().includes(query);
                const matchesId = String(item.ID).includes(query);
                return matchesName || matchesId;
            }
            return true;
        });
    }, [sources, filterStatus, debouncedSearch]);
    // Handle select all
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredSources.map((s) => s.ID));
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
        setFormSource("");
        // Default next order
        const maxOrder = sources.reduce((max, s) => Math.max(max, Number(s.sortorder || 0)), 0);
        setFormSortOrder(maxOrder + 1);
        setFormStatus(1);
        setFormAuthStatus(1);
        setShowAddEditModal(true);
    };
    // Open Edit Modal
    const openEditModal = (item) => {
        setEditingItem(item);
        setFormSource(item.source);
        setFormSortOrder(item.sortorder ?? 0);
        setFormStatus(Number(item.status));
        setFormAuthStatus(Number(item.authstatus ?? 1));
        setShowAddEditModal(true);
    };
    // Save or Update Lead Source
    const handleSave = async (e) => {
        e.preventDefault();
        if (!formSource.trim()) {
            showToast("error", "Source Name is required");
            return;
        }
        setSubmitting(true);
        try {
            if (editingItem) {
                // Update
                const res = await crmAPI.updateLeadSource(editingItem.ID, {
                    source: formSource.trim(),
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                    authstatus: Number(formAuthStatus),
                });
                if (res.data?.success) {
                    showToast("success", "Lead source updated successfully");
                    setShowAddEditModal(false);
                    await fetchSources();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to update");
                }
            }
            else {
                // Create
                const res = await crmAPI.createLeadSource({
                    source: formSource.trim(),
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                    authstatus: Number(formAuthStatus),
                });
                if (res.data?.success) {
                    showToast("success", "Lead source created successfully");
                    setShowAddEditModal(false);
                    await fetchSources();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to create");
                }
            }
        }
        catch (err) {
            console.error("Save lead source error:", err);
            showToast("error", err.response?.data?.message || "Error saving record");
        }
        finally {
            setSubmitting(false);
        }
    };
    // Inline toggle for Lead Authenticity
    const handleToggleAuthenticity = async (item) => {
        const newAuthStatus = Number(item.authstatus) === 1 ? 0 : 1;
        // Optimistic UI update
        setSources((prev) => prev.map((s) => (s.ID === item.ID ? { ...s, authstatus: newAuthStatus } : s)));
        try {
            await crmAPI.updateLeadSource(item.ID, { authstatus: newAuthStatus });
            showToast("success", `Authenticity for "${item.source}" set to ${newAuthStatus === 1 ? "Active" : "Inactive"}`);
        }
        catch (err) {
            console.error("Toggle authenticity error:", err);
            // Revert on failure
            setSources((prev) => prev.map((s) => (s.ID === item.ID ? { ...s, authstatus: item.authstatus } : s)));
            showToast("error", "Failed to update authenticity status");
        }
    };
    // Inline update for Sort Order
    const handleOrderBlur = async (id, currentOrder, newOrderStr) => {
        const newOrder = parseInt(newOrderStr, 10);
        if (isNaN(newOrder) || newOrder === currentOrder)
            return;
        try {
            await crmAPI.updateLeadSource(id, { sortorder: newOrder });
            setSources((prev) => prev.map((s) => (s.ID === id ? { ...s, sortorder: newOrder } : s)));
            showToast("success", "Sort order updated");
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
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} lead source(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateLeadSource(id, { status: newStatus })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} lead source(s)`);
            setSelectedIds([]);
            await fetchSources();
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
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected lead source(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.deleteLeadSource(id)));
            showSuccess(`Successfully deleted ${selectedIds.length} lead source(s)`);
            setSelectedIds([]);
            await fetchSources();
            if (onRefresh)
                onRefresh();
        }
        catch (err) {
            showError("Failed to delete selected records");
        }
    };
    return (<div className="ls-container">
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

      {/* Sub-header Toolbar */}
      <div className="ls-toolbar">
        {/* Left: Important Instructions */}
        <div className="ls-instructions-btn" onClick={() => setShowInstructionsModal(true)}>
          <ThumbsUp size={15}/>
          <span>IMPORTANT INSTRUCTIONS</span>
          <Info size={15} className="ls-instructions-info-icon"/>
        </div>

        {/* Center: Status Pills */}
        <div className="ls-filter-pills">
          <div className={`ls-pill ${filterStatus === "all" ? "active" : ""}`} onClick={() => setFilterStatus("all")}>
            ALL : {totalCount}
          </div>
          <div className={`ls-pill ${filterStatus === "active" ? "active" : ""}`} onClick={() => setFilterStatus("active")}>
            ACTIVE : {activeCount}
          </div>
          <div className={`ls-pill ${filterStatus === "inactive" ? "active" : ""}`} onClick={() => setFilterStatus("inactive")}>
            INACTIVE : {inactiveCount}
          </div>
        </div>

        {/* Right: Search Input */}
        <div className="ls-search-wrapper">
          <input type="text" className="ls-search-input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}/>
          <Search size={14} className="ls-search-icon"/>
        </div>
      </div>

      {/* Records Count & Action Row */}
      <div className="ls-action-row">
        <div className="ls-records-count">All Records : {filteredSources.length}</div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {selectedIds.length > 0 && (<div className="ls-bulk-actions">
              <button type="button" className="ls-btn-bulk-delete" onClick={handleBulkDelete}>
                Delete ({selectedIds.length})
              </button>
              <button type="button" className="ls-btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                Set Active
              </button>
              <button type="button" className="ls-btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                Set Inactive
              </button>
            </div>)}
          <button type="button" className="ls-btn-create" onClick={openCreateModal}>
            <Plus size={14}/> Create New
          </button>
        </div>
      </div>

      {/* Lead Source Table */}
      <div className="ls-table-wrap">
        <table className="ls-table">
          <thead>
            <tr>
              <th className="ls-th-sn">SN</th>
              <th className="ls-th-cb">
                <input type="checkbox" checked={filteredSources.length > 0 &&
            selectedIds.length === filteredSources.length} onChange={handleSelectAll}/>
              </th>
              <th className="ls-th-status">Status</th>
              <th className="ls-th-order">Order</th>
              <th className="ls-th-auth">Lead Authenticity</th>
              <th className="ls-th-name">Source Name</th>
              <th className="ls-th-date">Created Date &amp; Time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (<tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  Loading lead sources from MySQL database...
                </td>
              </tr>) : filteredSources.length === 0 ? (<tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  No lead sources found
                </td>
              </tr>) : (filteredSources.map((item) => {
            const isSelected = selectedIds.includes(item.ID);
            const isActive = Number(item.status) === 1;
            const isAuth = Number(item.authstatus ?? 1) === 1;
            return (<tr key={item.ID} style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                    {/* SN */}
                    <td className="ls-td-sn">{item.ID}</td>

                    {/* Checkbox */}
                    <td className="ls-td-cb">
                      <input type="checkbox" checked={isSelected} onChange={() => handleSelectOne(item.ID)}/>
                    </td>

                    {/* Status */}
                    <td className="ls-td-status">
                      {isActive ? (<span className="ls-status-active">
                          <span className="ls-status-dot">●</span> Active
                        </span>) : (<span className="ls-status-inactive">
                          <span className="ls-status-dot">●</span> Inactive
                        </span>)}
                    </td>

                    {/* Order */}
                    <td className="ls-td-order">
                      <input type="number" className="ls-order-input" defaultValue={item.sortorder ?? 0} onBlur={(e) => handleOrderBlur(item.ID, item.sortorder ?? 0, e.target.value)} onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.target.blur();
                    }
                }}/>
                    </td>

                    {/* Lead Authenticity Toggle */}
                    <td className="ls-td-auth">
                      <label className="ls-toggle-switch">
                        <input type="checkbox" checked={isAuth} onChange={() => handleToggleAuthenticity(item)}/>
                        <span className="ls-toggle-slider"></span>
                      </label>
                    </td>

                    {/* Source Name + Edit Pencil */}
                    <td className="ls-td-name">
                      <div className="ls-source-name-cell">
                        <span>{item.source}</span>
                        <Pencil size={12} className="ls-edit-icon" onClick={() => openEditModal(item)}/>
                      </div>
                    </td>

                    {/* Created Date & Time */}
                    <td className="ls-td-date">
                      <div className="ls-date-cell">
                        <Clock size={13} className="ls-date-icon"/>
                        <span>{item.createdon || "18/07/2025, 10:47:00 PM"}</span>
                      </div>
                    </td>
                  </tr>);
        }))}
          </tbody>
        </table>
      </div>

      {/* Instructions Drawer */}
      {showInstructionsModal && (<div className="ls-drawer-overlay" onClick={() => setShowInstructionsModal(false)}>
          <div className="ls-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="ls-drawer-header">
              <h4>Lead Source Instructions</h4>
              <button type="button" className="ls-drawer-close-btn" onClick={() => setShowInstructionsModal(false)}>
                <X size={18}/>
              </button>
            </div>
            <div className="ls-drawer-body">
              <p style={{ fontWeight: 600, color: "#1e293b", marginBottom: "12px", fontSize: "14px" }}>
                Lead Source Configuration Guidelines:
              </p>
              <ul style={{ paddingLeft: "20px", margin: "8px 0", lineHeight: "1.8", fontSize: "13px", color: "#475569" }}>
                <li><b>Source Name:</b> Defines the origin of student leads (e.g. Website, College Leads, Referral, Walk In).</li>
                <li><b>Order:</b> Controls the sort position in lead forms and dropdown menus across the CRM.</li>
                <li><b>Lead Authenticity:</b> Toggle ON to mark leads originating from this source as verified authentic channels.</li>
                <li><b>Status:</b> Only Active lead sources will appear on public inquiry forms and staff dashboards.</li>
              </ul>
            </div>
            <div className="ls-drawer-footer">
              <button type="button" className="ls-btn-create" onClick={() => setShowInstructionsModal(false)} style={{ padding: "7px 18px", fontSize: "13px" }}>
                Understood
              </button>
            </div>
          </div>
        </div>)}

      {/* Add / Edit Drawer */}
      {showAddEditModal && (<div className="ls-drawer-overlay" onClick={() => setShowAddEditModal(false)}>
          <div className="ls-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="ls-drawer-header">
              <h4>{editingItem ? `Edit Lead Source` : `Create New Lead Source`}</h4>
              <button type="button" className="ls-drawer-close-btn" onClick={() => setShowAddEditModal(false)}>
                <X size={18}/>
              </button>
            </div>
            <form onSubmit={handleSave} className="ls-drawer-form">
              <div className="ls-drawer-body">
                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                    Source Name <span style={{ color: "#dd4b39" }}>*</span>
                  </label>
                  <input type="text" required value={formSource} onChange={(e) => setFormSource(e.target.value)} placeholder="e.g. Google Ads, WhatsApp, Exhibition" style={{
                width: "100%",
                height: "34px",
                padding: "6px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "16px" }}>
                  <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                      Sort Order
                    </label>
                    <input type="number" value={formSortOrder} onChange={(e) => setFormSortOrder(e.target.value)} style={{
                width: "100%",
                height: "34px",
                padding: "4px 8px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
                fontSize: "13px",
            }}/>
                  </div>

                  <div>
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
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "8px", fontSize: "13px" }}>
                    Lead Authenticity
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                    <div className="ls-toggle-switch">
                      <input type="checkbox" checked={formAuthStatus === 1} onChange={(e) => setFormAuthStatus(e.target.checked ? 1 : 0)}/>
                      <span className="ls-toggle-slider"></span>
                    </div>
                    <span style={{ fontSize: "13px", color: "#334155" }}>
                      {formAuthStatus === 1 ? "Authenticated Channel (ON)" : "Unauthenticated Channel (OFF)"}
                    </span>
                  </label>
                </div>
              </div>

              <div className="ls-drawer-footer">
                <button type="button" onClick={() => setShowAddEditModal(false)} style={{
                padding: "7px 16px",
                border: "1px solid #ccc",
                background: "#fff",
                borderRadius: "3px",
                cursor: "pointer",
                fontSize: "13px",
            }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="ls-btn-create" style={{ padding: "7px 18px", fontSize: "13px" }}>
                  {submitting ? "Saving..." : editingItem ? "Update Record in MySQL" : "Save Record to MySQL"}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
};
export default LeadSourceView;
