import React, { useState, useEffect, useMemo } from "react";
import { ThumbsUp, Search, Plus, Pencil, Clock, X, CheckCircle, AlertCircle, } from "lucide-react";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { filterSingleSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./LeadSubStageView.css";
export const LeadSubStageView = ({ onRefresh }) => {
    const [subStages, setSubStages] = useState([]);
    const [parentStages, setParentStages] = useState([]);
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
    const [formParentStage, setFormParentStage] = useState("");
    const [formSortOrder, setFormSortOrder] = useState(51);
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
            const res = await crmAPI.getOperationalSettings();
            if (res.data?.success && res.data?.statuses) {
                const allItems = res.data.statuses;
                // Extract parent stages (where substage == 0 or null)
                const parents = allItems
                    .filter((item) => item.substage === 0 || item.substage === "0" || !item.substage)
                    .map((item) => item.leadstatus)
                    .filter(Boolean);
                const uniqueParents = Array.from(new Set(parents));
                setParentStages(uniqueParents.length > 0 ? uniqueParents : ["Hot", "Warm", "Cold", "Next Year", "Untouched", "Admission Done", "Not Reachable"]);
                // Filter Sub Stages (where substage == 1)
                const subList = allItems.filter((item) => item.substage === 1 || item.substage === "1");
                // Sort descending by ID to match screenshot (job -> Irrelevant -> 2030 -> ...)
                subList.sort((a, b) => b.ID - a.ID);
                setSubStages(subList);
            }
        }
        catch (err) {
            console.error("Failed to load lead sub stages:", err);
            showToast("error", "Failed to load lead sub stages from database");
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchData();
    }, []);
    // Compute counts
    const totalCount = subStages.length;
    const activeCount = subStages.filter((s) => Number(s.status) === 1).length;
    const inactiveCount = subStages.filter((s) => Number(s.status) === 0).length;
    // Filtered list
    const filteredSubStages = useMemo(() => {
        return subStages.filter((item) => {
            // Status filter
            if (filterStatus === "active" && Number(item.status) !== 1)
                return false;
            if (filterStatus === "inactive" && Number(item.status) !== 0)
                return false;
            // Search filter
            if (debouncedSearch.trim() !== "") {
                const query = debouncedSearch.toLowerCase().trim();
                const matchesName = (item.leadstatus || "").toLowerCase().includes(query);
                const matchesParent = (item.leadstatusid || "").toLowerCase().includes(query);
                const matchesId = String(item.ID).includes(query);
                return matchesName || matchesParent || matchesId;
            }
            return true;
        });
    }, [subStages, filterStatus, debouncedSearch]);
    // Handle select all
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredSubStages.map((s) => s.ID));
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
        setFormParentStage(parentStages[0] || "Hot");
        setFormSortOrder(51);
        setFormStatus(1);
        setShowAddEditModal(true);
    };
    // Open Edit Modal
    const openEditModal = (item) => {
        setEditingItem(item);
        setFormName(item.leadstatus);
        setFormParentStage(item.leadstatusid || parentStages[0] || "Hot");
        setFormSortOrder(item.sortorder ?? 51);
        setFormStatus(Number(item.status));
        setShowAddEditModal(true);
    };
    // Save or Update Lead Sub Stage
    const handleSave = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            showToast("error", "Lead Sub Stage Name is required");
            return;
        }
        setSubmitting(true);
        try {
            if (editingItem) {
                // Update
                const res = await crmAPI.updateLeadStatus(editingItem.ID, {
                    leadstatus: formName.trim(),
                    leadstatusid: formParentStage.trim(),
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                    substage: 1,
                });
                if (res.data?.success) {
                    showToast("success", "Lead Sub Stage updated successfully in MySQL Workbench!");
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
                const res = await crmAPI.createLeadStatus({
                    leadstatus: formName.trim(),
                    leadstatusid: formParentStage.trim(),
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                    substage: 1,
                });
                if (res.data?.success) {
                    showToast("success", "Lead Sub Stage created successfully in MySQL Workbench!");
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
            console.error("Save lead sub stage error:", err);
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
            setSubStages((prev) => prev.map((s) => (s.ID === id ? { ...s, sortorder: newOrder } : s)));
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
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} lead sub stage(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateLeadStatus(id, { status: newStatus })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} sub stage(s)`);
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
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected lead sub stage(s)?`, {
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
            await fetchData();
            if (onRefresh)
                onRefresh();
        }
        catch (err) {
            showError("Failed to delete selected records");
        }
    };
    return (<div className="lss-container">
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
      <div className="lss-toolbar">
        {/* Left: LEAD SUB STAGE Badge */}
        <div className="lss-title-badge">
          <ThumbsUp size={16} className="lss-title-icon"/>
          <span>LEAD SUB STAGE</span>
        </div>

        {/* Center: Status Filter Pills (ALL: 16, ACTIVE: 16, INACTIVE: 0) */}
        <div className="lss-filter-pills">
          <div className={`lss-pill ${filterStatus === "all" ? "active" : ""}`} onClick={() => setFilterStatus("all")}>
            ALL : {totalCount}
          </div>
          <div className={`lss-pill ${filterStatus === "active" ? "active" : ""}`} onClick={() => setFilterStatus("active")}>
            ACTIVE : {activeCount}
          </div>
          <div className={`lss-pill ${filterStatus === "inactive" ? "active" : ""}`} onClick={() => setFilterStatus("inactive")}>
            INACTIVE : {inactiveCount}
          </div>
        </div>

        {/* Right: Search Box */}
        <div className="lss-search-wrapper">
          <input type="text" className="lss-search-input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}/>
          <Search size={14} className="lss-search-icon"/>
        </div>
      </div>

      {/* Records Count & Create New Action Row */}
      <div className="lss-action-row">
        <div className="lss-records-count">All Records : {filteredSubStages.length}</div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {selectedIds.length > 0 && (<div className="lss-bulk-actions">
              <button type="button" className="lss-btn-bulk-delete" onClick={handleBulkDelete}>
                Delete ({selectedIds.length})
              </button>
              <button type="button" className="lss-btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                Set Active
              </button>
              <button type="button" className="lss-btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                Set Inactive
              </button>
            </div>)}
          <button type="button" className="lss-btn-create" onClick={openCreateModal}>
            <Plus size={14}/> Create New
          </button>
        </div>
      </div>

      {/* Lead Sub Stage Table matching screenshot */}
      <div className="lss-table-wrap">
        <table className="lss-table">
          <thead>
            <tr>
              <th className="lss-th-sn">SN</th>
              <th className="lss-th-cb">
                <input type="checkbox" checked={filteredSubStages.length > 0 &&
            selectedIds.length === filteredSubStages.length} onChange={handleSelectAll}/>
              </th>
              <th className="lss-th-status">Status</th>
              <th className="lss-th-order">Order</th>
              <th className="lss-th-substage">Lead Sub Stage</th>
              <th className="lss-th-parentstage">Lead Stage</th>
              <th className="lss-th-date">Created Date &amp; Time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (<tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  Loading lead sub stages from MySQL Workbench database...
                </td>
              </tr>) : filteredSubStages.length === 0 ? (<tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  No lead sub stages found in database
                </td>
              </tr>) : (filteredSubStages.map((item, index) => {
            const isSelected = selectedIds.includes(item.ID);
            const isActive = Number(item.status) === 1;
            // SN counts down from total (16, 15, 14...) matching screenshot
            const snNumber = filteredSubStages.length - index;
            return (<tr key={item.ID} style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                    {/* SN */}
                    <td className="lss-td-sn">{snNumber}</td>

                    {/* Checkbox */}
                    <td className="lss-td-cb">
                      <input type="checkbox" checked={isSelected} onChange={() => handleSelectOne(item.ID)}/>
                    </td>

                    {/* Status */}
                    <td className="lss-td-status">
                      {isActive ? (<span className="lss-status-active">
                          <span className="lss-status-dot">●</span> Active
                        </span>) : (<span className="lss-status-inactive">
                          <span className="lss-status-dot">●</span> Inactive
                        </span>)}
                    </td>

                    {/* Order */}
                    <td className="lss-td-order">
                      <input type="number" className="lss-order-input" defaultValue={item.sortorder ?? 51} onBlur={(e) => handleOrderBlur(item.ID, item.sortorder ?? 51, e.target.value)} onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.target.blur();
                    }
                }}/>
                    </td>

                    {/* Lead Sub Stage Name + Edit Pencil */}
                    <td className="lss-td-substage">
                      <div className="lss-substage-name-cell">
                        <span>{item.leadstatus}</span>
                        <Pencil size={12} className="lss-edit-icon" onClick={() => openEditModal(item)}/>
                      </div>
                    </td>

                    {/* Parent Lead Stage */}
                    <td className="lss-td-parentstage">
                      {item.leadstatusid || "-"}
                    </td>

                    {/* Created Date & Time */}
                    <td className="lss-td-date">
                      <div className="lss-date-cell">
                        <Clock size={13} className="lss-date-icon"/>
                        <span>{item.createdon || "21/07/2025, 08:27:49 PM"}</span>
                      </div>
                    </td>
                  </tr>);
        }))}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Drawer */}
      {showAddEditModal && (<div className="lss-drawer-overlay" onClick={() => setShowAddEditModal(false)}>
          <div className="lss-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="lss-drawer-header">
              <h4>{editingItem ? `Edit Lead Sub Stage` : `Create New Lead Sub Stage`}</h4>
              <button type="button" className="lss-drawer-close-btn" onClick={() => setShowAddEditModal(false)}>
                <X size={18}/>
              </button>
            </div>
            <form onSubmit={handleSave} className="lss-drawer-form">
              <div className="lss-drawer-body">
                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "5px", fontSize: "13px" }}>
                    Lead Sub Stage Name <span style={{ color: "#dd4b39" }}>*</span>
                  </label>
                  <input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. job, 2028, Will call back, 3 days, Fee high" style={{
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
                    Parent Lead Stage <span style={{ color: "#dd4b39" }}>*</span>
                  </label>
                  <Select value={formParentStage ? { value: formParentStage, label: formParentStage } : null} onChange={(opt) => setFormParentStage(opt ? opt.value : "")} options={parentStages.map((ps) => ({ value: ps, label: ps }))} styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select Parent Stage..."/>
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
              </div>

              <div className="lss-drawer-footer">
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
                <button type="submit" disabled={submitting} className="lss-btn-create" style={{ padding: "7px 18px", fontSize: "13px" }}>
                  {submitting ? "Saving..." : editingItem ? "Update Record in MySQL" : "Save Record to MySQL"}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
};
export default LeadSubStageView;
