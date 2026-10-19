import React, { useState, useEffect, useMemo } from "react";
import { ThumbsUp, Search, Plus, Pencil, Clock, X, CheckCircle, AlertCircle, } from "lucide-react";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { filterSingleSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./BatchDetailsView.css";
export const BatchDetailsView = ({ onRefresh }) => {
    const [batches, setBatches] = useState([]);
    const [courseOptions, setCourseOptions] = useState([]);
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
    const [formPackage, setFormPackage] = useState("");
    const [formFees, setFormFees] = useState("");
    const [formFaculty, setFormFaculty] = useState("");
    const [formCenter, setFormCenter] = useState("");
    const [formYear, setFormYear] = useState("2025-26");
    const [formBatchType, setFormBatchType] = useState("Online Batch");
    const [formSortOrder, setFormSortOrder] = useState(1);
    const [formStatus, setFormStatus] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    // Toast
    const [toast, setToast] = useState(null);
    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 3000);
    };
    const fetchBatches = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getOperationalSettings();
            if (res.data?.success) {
                if (res.data.courses) {
                    const cNames = res.data.courses.map((c) => c.coursename).filter(Boolean);
                    setCourseOptions(Array.from(new Set(cNames)));
                }
                if (res.data.batches) {
                    const batchList = res.data.batches;
                    batchList.sort((a, b) => b.ID - a.ID);
                    setBatches(batchList);
                }
            }
        }
        catch (err) {
            console.error("Failed to load batches:", err);
            showToast("error", "Failed to load batches from database");
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchBatches();
    }, []);
    // Compute counts
    const totalCount = batches.length;
    const activeCount = batches.filter((s) => Number(s.status) === 1).length;
    const inactiveCount = batches.filter((s) => Number(s.status) === 0).length;
    // Filtered list
    const filteredBatches = useMemo(() => {
        return batches.filter((item) => {
            // Status filter
            if (filterStatus === "active" && Number(item.status) !== 1)
                return false;
            if (filterStatus === "inactive" && Number(item.status) !== 0)
                return false;
            // Search filter
            if (debouncedSearch.trim() !== "") {
                const query = debouncedSearch.toLowerCase().trim();
                const matchesName = (item.batchname || "").toLowerCase().includes(query);
                const matchesPackage = (item.package || "").toLowerCase().includes(query);
                const matchesCenter = (item.center_name || "").toLowerCase().includes(query);
                const matchesFaculty = (item.faculty || "").toLowerCase().includes(query);
                const matchesId = String(item.ID).includes(query);
                return matchesName || matchesPackage || matchesCenter || matchesFaculty || matchesId;
            }
            return true;
        });
    }, [batches, filterStatus, debouncedSearch]);
    // Handle select all
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredBatches.map((s) => s.ID));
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
        setFormPackage(courseOptions[0] || "CUET");
        setFormFees("10000");
        setFormFaculty("Faculty");
        setFormCenter("Jaipur");
        setFormYear("2025-26");
        setFormBatchType("Online Batch");
        setFormSortOrder(batches.length + 1);
        setFormStatus(1);
        setShowAddEditModal(true);
    };
    // Open Edit Modal
    const openEditModal = (item) => {
        setEditingItem(item);
        setFormName(item.batchname);
        setFormPackage(item.package || courseOptions[0] || "");
        setFormFees(item.fees || "0");
        setFormFaculty(item.faculty || "");
        setFormCenter(item.center_name || "");
        setFormYear(item.year || "2025-26");
        setFormBatchType(item.batch_type || "Online Batch");
        setFormSortOrder(item.sortorder ?? 1);
        setFormStatus(Number(item.status));
        setShowAddEditModal(true);
    };
    // Save or Update Batch
    const handleSave = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            showToast("error", "Batch Name is required");
            return;
        }
        setSubmitting(true);
        try {
            if (editingItem) {
                // Update
                const res = await crmAPI.updateBatch(editingItem.ID, {
                    batchname: formName.trim(),
                    package: formPackage.trim(),
                    fees: formFees.trim(),
                    faculty: formFaculty.trim(),
                    center_name: formCenter.trim(),
                    year: formYear.trim(),
                    batch_type: formBatchType.trim(),
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                });
                if (res.data?.success) {
                    showToast("success", "Batch updated successfully in MySQL Workbench!");
                    setShowAddEditModal(false);
                    await fetchBatches();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to update record");
                }
            }
            else {
                // Create
                const res = await crmAPI.createBatch({
                    batchname: formName.trim(),
                    package: formPackage.trim(),
                    fees: formFees.trim(),
                    faculty: formFaculty.trim(),
                    center_name: formCenter.trim(),
                    year: formYear.trim(),
                    batch_type: formBatchType.trim(),
                    sortorder: Number(formSortOrder),
                    status: Number(formStatus),
                });
                if (res.data?.success) {
                    showToast("success", "Batch created successfully in MySQL Workbench!");
                    setShowAddEditModal(false);
                    await fetchBatches();
                    if (onRefresh)
                        onRefresh();
                }
                else {
                    showToast("error", res.data?.message || "Failed to create record");
                }
            }
        }
        catch (err) {
            console.error("Save batch error:", err);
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
            await crmAPI.updateBatch(id, { sortorder: newOrder });
            setBatches((prev) => prev.map((s) => (s.ID === id ? { ...s, sortorder: newOrder } : s)));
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
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} batch(es) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateBatch(id, { status: newStatus })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} batch(es)`);
            setSelectedIds([]);
            await fetchBatches();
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
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected batch(es)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.deleteBatch(id)));
            showSuccess(`Deleted ${selectedIds.length} batch(es) successfully`);
            setSelectedIds([]);
            await fetchBatches();
            if (onRefresh)
                onRefresh();
        }
        catch (err) {
            showError("Failed to delete selected records");
        }
    };
    return (<div className="bv-container">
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
      <div className="bv-toolbar">
        {/* Left: BATCH DETAILS Badge */}
        <div className="bv-title-badge">
          <ThumbsUp size={16} className="bv-title-icon"/>
          <span>BATCH DETAILS</span>
        </div>

        {/* Center: Status Filter Pills */}
        <div className="bv-filter-pills">
          <div className={`bv-pill ${filterStatus === "all" ? "active" : ""}`} onClick={() => setFilterStatus("all")}>
            ALL : {totalCount}
          </div>
          <div className={`bv-pill ${filterStatus === "active" ? "active" : ""}`} onClick={() => setFilterStatus("active")}>
            ACTIVE : {activeCount}
          </div>
          <div className={`bv-pill ${filterStatus === "inactive" ? "active" : ""}`} onClick={() => setFilterStatus("inactive")}>
            INACTIVE : {inactiveCount}
          </div>
        </div>

        {/* Right: Search Box */}
        <div className="bv-search-wrapper">
          <input type="text" className="bv-search-input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}/>
          <Search size={14} className="bv-search-icon"/>
        </div>
      </div>

      {/* Records Count & Create New Action Row */}
      <div className="bv-action-row">
        <div className="bv-records-count">All Records : {filteredBatches.length}</div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {selectedIds.length > 0 && (<div className="bv-bulk-actions">
              <button type="button" className="bv-btn-bulk-delete" onClick={handleBulkDelete}>
                Delete ({selectedIds.length})
              </button>
              <button type="button" className="bv-btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                Set Active
              </button>
              <button type="button" className="bv-btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                Set Inactive
              </button>
            </div>)}
          <button type="button" className="bv-btn-create" onClick={openCreateModal}>
            <Plus size={14}/> Create New
          </button>
        </div>
      </div>

      {/* Batch Details Table */}
      <div className="bv-table-wrap">
        <table className="bv-table">
          <thead>
            <tr>
              <th className="bv-th-sn">SN</th>
              <th className="bv-th-cb">
                <input type="checkbox" checked={filteredBatches.length > 0 &&
            selectedIds.length === filteredBatches.length} onChange={handleSelectAll}/>
              </th>
              <th className="bv-th-status">Status</th>
              <th className="bv-th-order">Order</th>
              <th className="bv-th-name">Batch Name</th>
              <th className="bv-th-course">Course / Package</th>
              <th className="bv-th-fees">Fee (₹)</th>
              <th className="bv-th-details">Centre / Faculty</th>
              <th className="bv-th-date">Created Date &amp; Time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (<tr>
                <td colSpan={9} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  Loading batches from MySQL Workbench database...
                </td>
              </tr>) : filteredBatches.length === 0 ? (<tr>
                <td colSpan={9} style={{ textAlign: "center", padding: "30px 0", color: "#888" }}>
                  No batches found in database
                </td>
              </tr>) : (filteredBatches.map((item, index) => {
            const isSelected = selectedIds.includes(item.ID);
            const isActive = Number(item.status) === 1;
            const snNumber = filteredBatches.length - index;
            return (<tr key={item.ID} style={{ backgroundColor: isSelected ? "#f0f7fd" : undefined }}>
                    {/* SN */}
                    <td className="bv-td-sn">{snNumber}</td>

                    {/* Checkbox */}
                    <td className="bv-td-cb">
                      <input type="checkbox" checked={isSelected} onChange={() => handleSelectOne(item.ID)}/>
                    </td>

                    {/* Status */}
                    <td className="bv-td-status">
                      {isActive ? (<span className="bv-status-active">
                          <span className="bv-status-dot">●</span> Active
                        </span>) : (<span className="bv-status-inactive">
                          <span className="bv-status-dot">●</span> Inactive
                        </span>)}
                    </td>

                    {/* Order */}
                    <td className="bv-td-order">
                      <input type="number" className="bv-order-input" defaultValue={item.sortorder ?? 1} onBlur={(e) => handleOrderBlur(item.ID, item.sortorder ?? 1, e.target.value)} onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.target.blur();
                    }
                }}/>
                    </td>

                    {/* Batch Name + Edit Pencil */}
                    <td className="bv-td-name">
                      <div className="bv-batch-name-cell">
                        <span>{item.batchname}</span>
                        <Pencil size={12} className="bv-edit-icon" onClick={() => openEditModal(item)}/>
                      </div>
                    </td>

                    {/* Course / Package */}
                    <td className="bv-td-course">
                      {item.package || (typeof item.course === "string" ? item.course : "-") || "General Course"}
                    </td>

                    {/* Fees */}
                    <td className="bv-td-fees">
                      {item.fees ? `₹${Number(item.fees).toLocaleString()}` : "₹0"}
                    </td>

                    {/* Centre / Faculty */}
                    <td className="bv-td-details">
                      {[item.center_name, item.faculty ? `(${item.faculty})` : ""].filter(Boolean).join(" ") || "-"}
                    </td>

                    {/* Created Date & Time */}
                    <td className="bv-td-date">
                      <div className="bv-date-cell">
                        <Clock size={13} className="bv-date-icon"/>
                        <span>{item.createdon || "07/08/2026, 12:51:57 PM"}</span>
                      </div>
                    </td>
                  </tr>);
        }))}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Right Drawer */}
      {showAddEditModal && (<div className="bv-drawer-overlay" onClick={() => setShowAddEditModal(false)}>
          <div className="bv-drawer-container" onClick={(e) => e.stopPropagation()}>
            <div className="bv-drawer-header">
              <h4>{editingItem ? `Edit Batch Details` : `Create New Batch`}</h4>
              <button type="button" className="bv-drawer-close" onClick={() => setShowAddEditModal(false)}>
                <X size={18}/>
              </button>
            </div>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div className="bv-drawer-body">
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                    Batch Name *
                  </label>
                  <input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. CUET BATCH A111, NID Studio Test Morning" style={{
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
                      Course / Package
                    </label>
                    <Select value={formPackage ? { value: formPackage, label: formPackage } : null} onChange={(opt) => setFormPackage(opt ? opt.value : "")} options={courseOptions.map((c) => ({ value: c, label: c }))} styles={filterSingleSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} placeholder="Select course..."/>
                  </div>

                  <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                      Batch Fees (₹)
                    </label>
                    <input type="text" value={formFees} onChange={(e) => setFormFees(e.target.value)} placeholder="e.g. 30000" style={{
                width: "100%",
                height: "34px",
                padding: "4px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
            }}/>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                      Centre / Branch
                    </label>
                    <input type="text" value={formCenter} onChange={(e) => setFormCenter(e.target.value)} placeholder="e.g. Jaipur, Delhi, Online" style={{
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
                      Faculty Name
                    </label>
                    <input type="text" value={formFaculty} onChange={(e) => setFormFaculty(e.target.value)} placeholder="e.g. Shiv Anand, demo" style={{
                width: "100%",
                height: "34px",
                padding: "4px 10px",
                border: "1px solid #ccc",
                borderRadius: "3px",
                boxSizing: "border-box",
            }}/>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginBottom: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "4px" }}>
                      Academic Year
                    </label>
                    <input type="text" value={formYear} onChange={(e) => setFormYear(e.target.value)} placeholder="2025-26" style={{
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

              <div className="bv-drawer-footer">
                <button type="button" onClick={() => setShowAddEditModal(false)} style={{
                padding: "7px 16px",
                border: "1px solid #ccc",
                background: "#fff",
                borderRadius: "3px",
                cursor: "pointer",
            }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="bv-btn-create">
                  {submitting ? "Saving..." : editingItem ? "Update Record in MySQL" : "Save Record to MySQL"}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
};
export default BatchDetailsView;
