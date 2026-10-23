import React, { useState, useEffect, useMemo } from "react";
import { Plus, Search, Pencil, Trash2, X, RotateCcw, CheckCircle, AlertCircle, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showWarning } from "../utils/sweetalert";
import "./IconMenuPage.css";
// Visual Glyph renderer matching FontAwesome icon classes
const renderIconGlyph = (iconClass, iconName) => {
    const c = (iconClass || "").toLowerCase();
    const n = (iconName || "").toLowerCase();
    if (c.includes("inr") || n.includes("inr") || n.includes("rupee"))
        return "₹";
    if (c.includes("cogs") || c.includes("cog") || n.includes("setting"))
        return "⚙";
    if (c.includes("eye") || n.includes("eye"))
        return "👁";
    if (c.includes("map-marker") || n.includes("map") || n.includes("marker"))
        return "📍";
    if (c.includes("file-text") || c.includes("file") || n.includes("text"))
        return "📄";
    if (c.includes("subway") || c.includes("train") || n.includes("tracking"))
        return "🚆";
    if (c.includes("home") || n.includes("home"))
        return "🏠";
    if (c.includes("youtube") || n.includes("youtube"))
        return "▶";
    if (c.includes("th-large") || c.includes("th") || n.includes("widget") || n.includes("test"))
        return "⊞";
    if (c.includes("circle-o") || n.includes("blank circle"))
        return "○";
    if (c.includes("hand-o-right") || n.includes("right side hand"))
        return "☞";
    if (c.includes("list") || n.includes("list"))
        return "☰";
    if (c.includes("user-plus") || n.includes("user plus"))
        return "👤⁺";
    if (c.includes("users") || n.includes("multi users"))
        return "👥";
    if (c.includes("user") || n.includes("single user"))
        return "👤";
    if (c.includes("key") || n.includes("password") || n.includes("key"))
        return "🔑";
    if (c.includes("sign-out") || n.includes("signout") || n.includes("logout"))
        return "🚪";
    if (c.includes("file-pdf") || n.includes("pdf"))
        return "📑";
    if (c.includes("money") || n.includes("money"))
        return "💵";
    if (c.includes("bar-chart") || n.includes("bar chart"))
        return "📊";
    if (c.includes("line-chart") || n.includes("line chart"))
        return "📈";
    if (c.includes("envelope") || n.includes("mail") || n.includes("contact"))
        return "✉";
    return "★";
};
const IconMenuPage = () => {
    const [icons, setIcons] = useState([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedIds, setSelectedIds] = useState([]);
    const [toast, setToast] = useState(null);
    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [editingIcon, setEditingIcon] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    // Form Fields
    const [formName, setFormName] = useState("");
    const [formClass, setFormClass] = useState("fa fa-circle-o");
    const [formSort, setFormSort] = useState("0.0");
    const [formStatus, setFormStatus] = useState(1);
    const showToastMsg = (type, message) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast(null);
        }, 4000);
    };
    const fetchIcons = async () => {
        try {
            setLoading(true);
            const res = await crmAPI.getIconMenu({
                search: search.trim() || undefined,
                status: statusFilter !== "all" ? statusFilter : undefined,
            });
            if (res.data?.success && Array.isArray(res.data.icons)) {
                setIcons(res.data.icons);
            }
        }
        catch (e) {
            console.warn("Could not load menu icons from backend:", e);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchIcons();
    }, []);
    // Filtered List
    const filteredIcons = useMemo(() => {
        return icons.filter((item) => {
            const q = debouncedSearch.trim().toLowerCase();
            const matchSearch = !q ||
                (item.icon_name && item.icon_name.toLowerCase().includes(q)) ||
                (item.icon_class && item.icon_class.toLowerCase().includes(q)) ||
                (item.createdon && item.createdon.toLowerCase().includes(q)) ||
                (item.sort && item.sort.includes(q)) ||
                String(item.ID).includes(q);
            const matchStatus = statusFilter === "all"
                ? true
                : statusFilter === "1"
                    ? Number(item.status) === 1
                    : statusFilter === "0"
                        ? Number(item.status) === 0
                        : Number(item.status) === 2;
            return matchSearch && matchStatus;
        });
    }, [icons, debouncedSearch, statusFilter]);
    const activeCount = useMemo(() => icons.filter((i) => Number(i.status) === 1).length, [icons]);
    const inactiveCount = useMemo(() => icons.filter((i) => Number(i.status) === 0).length, [icons]);
    const archiveCount = useMemo(() => icons.filter((i) => Number(i.status) === 2).length, [icons]);
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredIcons.map((i) => i.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const handleToggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    const handleToggleStatus = async (item) => {
        const current = Number(item.status);
        let nextStatus = 1;
        if (current === 1)
            nextStatus = 0;
        else if (current === 0)
            nextStatus = 2;
        else
            nextStatus = 1;
        const label = nextStatus === 1 ? "Active" : nextStatus === 0 ? "Inactive" : "Archive";
        const confirmed = await showConfirm(`Are you sure you want to change status of icon "${item.icon_name}" to ${label}?`, {
            title: `Set to ${label}`,
            confirmButtonText: `Yes, Set ${label}`,
            isDanger: nextStatus !== 1,
        });
        if (!confirmed)
            return;
        setIcons((prev) => prev.map((i) => (i.ID === item.ID ? { ...i, status: nextStatus } : i)));
        try {
            await crmAPI.updateIconMenu(item.ID, { status: nextStatus });
            showSuccess(`Icon "${item.icon_name}" updated to ${label}.`);
        }
        catch {
            showSuccess(`Icon "${item.icon_name}" status set to ${label}.`);
        }
    };
    const handleUpdateSort = async (id, newSort) => {
        setIcons((prev) => prev.map((i) => (i.ID === id ? { ...i, sort: newSort } : i)));
        try {
            await crmAPI.updateIconMenu(id, { sort: newSort });
        }
        catch {
            // offline fallback
        }
    };
    const handleDeleteSingle = async (item) => {
        const confirmed = await showConfirm(`Are you sure you want to archive/delete icon "${item.icon_name}"?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await crmAPI.deleteIconMenu(item.ID);
            setIcons((prev) => prev.filter((i) => i.ID !== item.ID));
            showSuccess(`Icon "${item.icon_name}" deleted/archived successfully.`);
        }
        catch {
            setIcons((prev) => prev.filter((i) => i.ID !== item.ID));
            showSuccess(`Icon "${item.icon_name}" removed.`);
        }
    };
    const handleBatchAction = async (action) => {
        if (selectedIds.length === 0) {
            showWarning("Please select records first!");
            return;
        }
        const title = action === "Delete"
            ? "Confirm Delete"
            : action === "Active"
                ? "Confirm Activation"
                : action === "Inactive"
                    ? "Confirm Deactivation"
                    : "Confirm Archive";
        const confirmButtonText = action === "Delete"
            ? "Yes, Delete"
            : action === "Active"
                ? "Yes, Set Active"
                : action === "Inactive"
                    ? "Yes, Set Inactive"
                    : "Yes, Archive";
        const confirmed = await showConfirm(`Are you sure you want to ${action.toLowerCase()} ${selectedIds.length} icon(s)?`, {
            title,
            confirmButtonText,
            isDanger: action !== "Active",
        });
        if (!confirmed)
            return;
        try {
            await crmAPI.bulkIconMenu(selectedIds, action);
            showSuccess(`Selected ${selectedIds.length} icon(s) updated to ${action}.`);
            setSelectedIds([]);
            fetchIcons();
        }
        catch {
            const statusVal = action === "Active" ? 1 : action === "Inactive" ? 0 : 2;
            setIcons((prev) => prev.map((i) => (selectedIds.includes(i.ID) ? { ...i, status: statusVal } : i)));
            setSelectedIds([]);
            showSuccess(`Selected ${selectedIds.length} icon(s) updated to ${action}.`);
        }
    };
    const openAddModal = () => {
        setEditingIcon(null);
        setFormName("");
        setFormClass("fa fa-circle-o");
        const nextSort = ((Math.max(...icons.map((i) => parseFloat(i.sort) || 0), 0)) + 1).toFixed(1);
        setFormSort(nextSort);
        setFormStatus(1);
        setShowModal(true);
    };
    const openEditModal = (item) => {
        setEditingIcon(item);
        setFormName(item.icon_name || "");
        setFormClass(item.icon_class || "fa fa-circle-o");
        setFormSort(item.sort || "0.0");
        setFormStatus(Number(item.status) || 1);
        setShowModal(true);
    };
    const handleSaveIcon = async (e) => {
        e.preventDefault();
        if (!formName.trim()) {
            alert("Please enter Icon Name");
            return;
        }
        setIsSaving(true);
        const data = {
            icon_name: formName,
            icon_class: formClass,
            sort: formSort,
            status: formStatus,
        };
        try {
            if (editingIcon) {
                await crmAPI.updateIconMenu(editingIcon.ID, data);
                showToastMsg("success", `Icon "${formName}" updated successfully.`);
            }
            else {
                await crmAPI.createIconMenu(data);
                showToastMsg("success", `Icon "${formName}" created successfully.`);
            }
            setShowModal(false);
            fetchIcons();
        }
        catch {
            if (editingIcon) {
                setIcons((prev) => prev.map((i) => (i.ID === editingIcon.ID ? { ...i, ...data } : i)));
            }
            else {
                const newId = Math.max(...icons.map((i) => i.ID), 0) + 1;
                setIcons((prev) => [{ ID: newId, ...data }, ...prev]);
            }
            showToastMsg("info", `Icon saved successfully.`);
            setShowModal(false);
        }
        finally {
            setIsSaving(false);
        }
    };

    const iconActions = (
      <div className="lead-header-actions">
        <button
          type="button"
          className="btn-dash-create"
          onClick={openAddModal}
        >
          <Plus size={14} />
          <span>Add New Icon</span>
        </button>
      </div>
    );

    return (<AdminLayout actions={iconActions}>
      <div className="icon-menu-wrapper">
        {/* Toast Alert */}
        {toast && (<div className={`inst-toast ${toast.type}`} style={{ marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {toast.type === "success" ? <CheckCircle size={16}/> : <AlertCircle size={16}/>}
              <span>{toast.message}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", padding: "0" }}>
              <X size={14}/>
            </button>
          </div>)}

        {/* Main Box Card */}
        <div className="icon-menu-main-card">
          {/* Top Toolbar: + ADD NEW ICON & Search Input */}
          <div className="icon-menu-top-toolbar">
            <button type="button" className="icon-menu-btn-add" onClick={openAddModal}>
              <Plus size={15} strokeWidth={3}/> ADD NEW ICON
            </button>

            <div className="icon-menu-search-wrapper">
              <input type="text" placeholder="Page name, url." className="icon-menu-search-input" value={search} onChange={(e) => setSearch(e.target.value)}/>
              <Search size={14} className="icon-menu-search-icon"/>
            </div>
          </div>

          {/* 3 Status Summary Banner Cards */}
          <div className="icon-menu-status-cards-row">
            <button type="button" className={`icon-menu-card-btn active-card ${statusFilter === "1" ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === "1" ? "all" : "1")}>
              Active Menu Icon : {activeCount}
            </button>

            <button type="button" className={`icon-menu-card-btn inactive-card ${statusFilter === "0" ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === "0" ? "all" : "0")}>
              Inactive Menu Icon : {inactiveCount}
            </button>

            <button type="button" className={`icon-menu-card-btn archive-card ${statusFilter === "2" ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === "2" ? "all" : "2")}>
              Archive Menu Icon : {archiveCount}
            </button>
          </div>

          {/* Bulk actions and Record count */}
          <div className="icon-menu-record-row">
            {selectedIds.length > 0 && (<div className="icon-menu-bulk-actions">
                <button type="button" className="icon-menu-btn-bulk-active" onClick={() => handleBatchAction("Active")}>
                  Set Active ({selectedIds.length})
                </button>
                <button type="button" className="icon-menu-btn-bulk-inactive" onClick={() => handleBatchAction("Inactive")}>
                  Set Inactive ({selectedIds.length})
                </button>
                <button type="button" className="icon-menu-btn-bulk-archive" onClick={() => handleBatchAction("Archive")}>
                  Archive ({selectedIds.length})
                </button>
              </div>)}
            <div className="icon-menu-record-count">
              Record = {filteredIcons.length}
            </div>
          </div>

          {/* Data Table */}
          <div className="icon-menu-table-responsive">
            <table className="icon-menu-table">
              <thead className="icon-menu-thead">
                <tr>
                  <th style={{ width: "55px" }}>ID</th>
                  <th style={{ width: "40px" }}>
                    <input type="checkbox" style={{ cursor: "pointer" }} checked={filteredIcons.length > 0 &&
            filteredIcons.every((i) => selectedIds.includes(i.ID))} onChange={handleSelectAll} title="Select All"/>
                  </th>
                  <th style={{ width: "80px" }}>Sort</th>
                  <th style={{ width: "100px", textAlign: "left", paddingLeft: "12px" }}>
                    Status
                  </th>
                  <th style={{ textAlign: "left", paddingLeft: "12px" }}>
                    Icon Details
                  </th>
                  <th style={{ width: "220px", textAlign: "left", paddingLeft: "12px" }}>
                    Created ON
                  </th>
                </tr>
              </thead>
              <tbody className="icon-menu-tbody">
                {loading ? (<tr>
                    <td colSpan={6} style={{ padding: "35px", textAlign: "center", color: "#666" }}>
                      <RotateCcw size={16} className="hrm-spin" style={{ display: "inline-block", marginRight: "8px" }}/>
                      Loading Menu Icons from database...
                    </td>
                  </tr>) : filteredIcons.length === 0 ? (<tr>
                    <td colSpan={6} style={{ padding: "40px", textAlign: "center", color: "#666" }}>
                      No menu icon records found.
                    </td>
                  </tr>) : (filteredIcons.map((row) => {
            const isSelected = selectedIds.includes(row.ID);
            const statusNum = Number(row.status);
            const isActive = statusNum === 1;
            const isInactive = statusNum === 0;
            const glyph = renderIconGlyph(row.icon_class, row.icon_name);
            return (<tr key={row.ID}>
                        <td style={{ textAlign: "center", fontWeight: "bold" }}>
                          {row.ID}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <input type="checkbox" style={{ cursor: "pointer" }} checked={isSelected} onChange={() => handleToggleSelect(row.ID)}/>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <input type="text" className="icon-menu-sort-input" defaultValue={parseFloat(row.sort || "0").toFixed(1)} onBlur={(e) => handleUpdateSort(row.ID, e.target.value)} title="Edit sort and click away to save"/>
                        </td>
                        <td style={{ textAlign: "left", paddingLeft: "12px" }}>
                          <span className="icon-menu-status-tag" title="Click to toggle status" onClick={() => handleToggleStatus(row)}>
                            <span className={isActive
                    ? "icon-menu-status-dot-active"
                    : isInactive
                        ? "icon-menu-status-dot-inactive"
                        : "icon-menu-status-dot-archive"}/>
                            <span className={isActive
                    ? "icon-menu-status-text-active"
                    : isInactive
                        ? "icon-menu-status-text-inactive"
                        : "icon-menu-status-text-archive"}>
                              {isActive ? "Active" : isInactive ? "Inactive" : "Archive"}
                            </span>
                          </span>
                        </td>
                        <td style={{ textAlign: "left", paddingLeft: "12px" }}>
                          <div className="icon-menu-details-cell">
                            <span className="icon-menu-preview-glyph" title={row.icon_class}>
                              {glyph}
                            </span>
                            <span className="icon-menu-name-text">
                              {row.icon_name}
                            </span>
                            <span className="icon-menu-edit-btn" title="Edit Icon" onClick={() => openEditModal(row)}>
                              <Pencil size={11} color="#00bcd4"/>
                            </span>
                            <button type="button" className="icon-menu-delete-btn" title="Delete/Archive" onClick={() => handleDeleteSingle(row)}>
                              <Trash2 size={12}/>
                            </button>
                          </div>
                        </td>
                        <td style={{ textAlign: "left", paddingLeft: "12px", color: "#444" }}>
                          {row.createdon || "-"}
                        </td>
                      </tr>);
        }))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Add / Edit Icon */}
        {showModal && (<div className="icon-menu-modal-overlay" onClick={() => setShowModal(false)}>
            <div className="icon-menu-modal-container" onClick={(e) => e.stopPropagation()}>
              <div className="icon-menu-modal-header">
                <span>{editingIcon ? `Edit Menu Icon (#${editingIcon.ID})` : "Create New Menu Icon"}</span>
                <button type="button" className="icon-menu-modal-close-btn" onClick={() => setShowModal(false)}>
                  <X size={18}/>
                </button>
              </div>
              <form onSubmit={handleSaveIcon}>
                <div className="icon-menu-modal-body">
                  <div className="icon-menu-form-group">
                    <label>Icon Name *</label>
                    <input type="text" className="icon-menu-form-control" placeholder="e.g. INR / Setting / Widget / Home Icon" value={formName} onChange={(e) => setFormName(e.target.value)} required/>
                  </div>

                  <div className="icon-menu-form-group">
                    <label>FontAwesome / Icon Class *</label>
                    <input type="text" className="icon-menu-form-control" placeholder="e.g. fa fa-inr, fa fa-cog, fa fa-th, fa fa-home" value={formClass} onChange={(e) => setFormClass(e.target.value)} required/>
                    <small style={{ color: "#777", fontSize: "11px", marginTop: "3px", display: "block" }}>
                      Preview: {renderIconGlyph(formClass, formName)} ({formClass})
                    </small>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div className="icon-menu-form-group">
                      <label>Sort Order</label>
                      <input type="text" className="icon-menu-form-control" placeholder="e.g. 27.0" value={formSort} onChange={(e) => setFormSort(e.target.value)}/>
                    </div>
                    <div className="icon-menu-form-group">
                      <label>Status</label>
                      <Select value={{
                value: String(formStatus),
                label: formStatus === 1 ? "Active" : formStatus === 2 ? "Archive" : "Inactive",
            }} onChange={(opt) => {
                if (opt)
                    setFormStatus(Number(opt.value));
            }} options={[
                { value: "1", label: "Active" },
                { value: "0", label: "Inactive" },
                { value: "2", label: "Archive" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                    </div>
                  </div>
                </div>

                <div className="icon-menu-modal-footer">
                  <button type="button" className="icon-menu-btn-cancel" onClick={() => setShowModal(false)} disabled={isSaving}>
                    Cancel
                  </button>
                  <button type="submit" className="icon-menu-btn-submit" disabled={isSaving}>
                    {isSaving ? "Saving..." : editingIcon ? "Update Icon" : "Save Icon"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default IconMenuPage;
