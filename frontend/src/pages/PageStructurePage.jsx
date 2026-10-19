import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Search, PlusSquare, X, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./PageStructure.css";
// Format sort number cleanly: e.g. "1.00" -> "1", "1.90" -> "1.9", "12.00" -> "12"
const formatSort = (sortVal) => {
    const s = String(sortVal || "").replace(/\.00$/, "");
    return s || "1";
};
// Icon renderer for Main Menu items using FontAwesome from the DB
const renderMenuIcon = (iconClass) => {
    if (iconClass) {
        return <i className={iconClass} style={{ fontSize: "13px", marginRight: "6px", verticalAlign: "middle" }}></i>;
    }
    return <span style={{ fontSize: "11px", marginRight: "4px" }}>&#9675;</span>;
};
const PageStructurePage = () => {
    const [pages, setPages] = useState([]);
    const [stats, setStats] = useState({ active: 54, inactive: 16, archive: 0, total: 70 });
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedIds, setSelectedIds] = useState([]);
    // Edit / Add Modal States
    const [editItem, setEditItem] = useState(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    // Form Fields
    const [formName, setFormName] = useState("");
    const [formUrl, setFormUrl] = useState("");
    const [formCategory, setFormCategory] = useState(0);
    const [formSort, setFormSort] = useState("1");
    const [formStatus, setFormStatus] = useState(1);
    const [formAllotStatus, setFormAllotStatus] = useState(1);
    const [formIcon, setFormIcon] = useState("fa fa-circle-o");
    const fetchPages = useCallback(async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getPageStructure();
            if (res.data.success) {
                setPages(res.data.pages || []);
                if (res.data.stats) {
                    setStats(res.data.stats);
                }
            }
        }
        catch (err) {
            console.error("Error fetching page structure:", err);
        }
        finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        fetchPages();
    }, [fetchPages]);
    // Filtered pages
    const filteredPages = useMemo(() => {
        return pages.filter((item) => {
            const matchesSearch = debouncedSearch === "" ||
                item.pagename.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                item.page_url.toLowerCase().includes(debouncedSearch.toLowerCase());
            const matchesStatus = statusFilter === "all" || item.status === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [pages, debouncedSearch, statusFilter]);
    // Quick toggle status: Active (1) <-> Inactive (0)
    const handleToggleStatus = async (item) => {
        const nextStatus = item.status === 1 ? 0 : 1;
        const actionText = nextStatus === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set page "${item.pagename}" to ${actionText}?`, {
            title: `Set to ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: nextStatus === 0,
        });
        if (!confirmed)
            return;
        setPages((prev) => prev.map((p) => (p.ID === item.ID ? { ...p, status: nextStatus } : p)));
        setStats((prev) => ({
            ...prev,
            active: nextStatus === 1 ? prev.active + 1 : prev.active - 1,
            inactive: nextStatus === 0 ? prev.inactive + 1 : prev.inactive - 1,
        }));
        try {
            await crmAPI.updatePageStructure(item.ID, { status: nextStatus });
            window.dispatchEvent(new Event("refreshSidebar"));
            showSuccess(`Page "${item.pagename}" set to ${actionText}.`);
        }
        catch (err) {
            console.error("Failed to toggle status:", err);
            showError("Failed to update page status.");
            fetchPages();
        }
    };
    // Quick toggle allotment: Allow (1) <-> Deny (0)
    const handleToggleAllot = async (item) => {
        const nextAllot = item.allotstatus === 1 ? 0 : 1;
        setPages((prev) => prev.map((p) => (p.ID === item.ID ? { ...p, allotstatus: nextAllot } : p)));
        try {
            await crmAPI.updatePageStructure(item.ID, { allotstatus: nextAllot });
        }
        catch (err) {
            console.error("Failed to toggle allot status:", err);
            fetchPages();
        }
    };
    // Inline Sort update
    const handleSortChange = async (item, newSort) => {
        setPages((prev) => prev.map((p) => (p.ID === item.ID ? { ...p, sort: newSort } : p)));
        try {
            await crmAPI.updatePageStructure(item.ID, { sort: newSort });
            window.dispatchEvent(new Event("refreshSidebar"));
        }
        catch (err) {
            console.error("Failed to update sort:", err);
        }
    };
    // Batch actions (ON, OFF, Delete)
    const handleBatchAction = async (action) => {
        if (selectedIds.length === 0) {
            showWarning("Please select at least one record.");
            return;
        }
        const actionText = action === "Delete"
            ? "delete"
            : action === "ON"
                ? "set to Active"
                : "set to Inactive";
        const title = action === "Delete"
            ? "Confirm Delete"
            : action === "ON"
                ? "Confirm Activation"
                : "Confirm Deactivation";
        const confirmButtonText = action === "Delete"
            ? "Yes, Delete"
            : action === "ON"
                ? "Yes, Set Active"
                : "Yes, Set Inactive";
        const confirmed = await showConfirm(`Are you sure you want to ${actionText} ${selectedIds.length} selected page(s)?`, {
            title,
            confirmButtonText,
            isDanger: action !== "ON",
        });
        if (!confirmed)
            return;
        try {
            for (const id of selectedIds) {
                if (action === "ON") {
                    await crmAPI.updatePageStructure(id, { status: 1 });
                }
                else if (action === "OFF") {
                    await crmAPI.updatePageStructure(id, { status: 0 });
                }
                else if (action === "Delete") {
                    await crmAPI.deletePageStructure(id);
                }
            }
            showSuccess(`Selected page(s) ${actionText} successfully.`);
            setSelectedIds([]);
            fetchPages();
            window.dispatchEvent(new Event("refreshSidebar"));
        }
        catch (err) {
            console.error("Batch action error:", err);
            showError("Failed to perform batch action.");
        }
    };
    // Open Edit Modal
    const openEditModal = (item) => {
        setEditItem(item);
        setFormName(item.pagename);
        setFormUrl(item.page_url);
        setFormCategory(item.category);
        setFormSort(formatSort(item.sort));
        setFormStatus(item.status);
        setFormAllotStatus(item.allotstatus);
        setFormIcon(item.tab_icon || "fa fa-circle-o");
        setIsEditModalOpen(true);
    };
    // Open Add Modal
    const openAddModal = () => {
        setFormName("");
        setFormUrl("");
        setFormCategory(0);
        setFormSort("1");
        setFormStatus(1);
        setFormAllotStatus(1);
        setFormIcon("fa fa-circle-o");
        setIsAddModalOpen(true);
    };
    // Save Edit
    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editItem)
            return;
        try {
            await crmAPI.updatePageStructure(editItem.ID, {
                pagename: formName,
                page_url: formUrl,
                category: formCategory,
                sort: formSort,
                status: formStatus,
                allotstatus: formAllotStatus,
                tab_icon: formIcon,
            });
            setIsEditModalOpen(false);
            fetchPages();
            window.dispatchEvent(new Event("refreshSidebar"));
        }
        catch (err) {
            console.error("Failed to save edit:", err);
        }
    };
    // Save Add
    const handleSaveAdd = async (e) => {
        e.preventDefault();
        try {
            await crmAPI.addPageStructure({
                pagename: formName,
                page_url: formUrl,
                category: formCategory,
                sort: formSort,
                status: formStatus,
                allotstatus: formAllotStatus,
                tab_icon: formIcon,
            });
            setIsAddModalOpen(false);
            fetchPages();
            window.dispatchEvent(new Event("refreshSidebar"));
        }
        catch (err) {
            console.error("Failed to add page:", err);
        }
    };
    // Checkbox Select All / One
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredPages.map((p) => p.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelectOne = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    };
    return (<AdminLayout>
      <div className="content-wrapper">
        {/* Custom Nav Tabs Card */}
        <div className="nav-tabs-custom">

          <div className="tab-content">
            {/* Toolbar Form matching box-header with-border #E6E6E6 */}
            <div className="box-header-toolbar">
              <table width="100%" border={0} cellPadding={0} cellSpacing={0}>
                <tbody>
                  <tr>
                    <td>
                      <button type="button" className="btn-add-page" onClick={openAddModal}>
                        <PlusSquare size={13}/>
                        <span>ADD NEW PAGE</span>
                      </button>
                    </td>
                    <td align="right" style={{ fontSize: "12px" }}>
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <input type="text" name="search" id="search" className="toolbar-search-input" placeholder="Page name, url." value={search} onChange={(e) => setSearch(e.target.value)}/>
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

            {/* Small Boxes Row with Exact Gradients */}
            <div className="small-boxes-row">
              <div className="small-box-col" onClick={() => setStatusFilter(statusFilter === 1 ? "all" : 1)}>
                <div className={`small-box bg-green-gradient ${statusFilter === 1 ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Active : <b>{stats.active}</b>
                  </div>
                </div>
              </div>

              <div className="small-box-col" onClick={() => setStatusFilter(statusFilter === 0 ? "all" : 0)}>
                <div className={`small-box bg-yellow-gradient ${statusFilter === 0 ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Inactive : <b>{stats.inactive}</b>
                  </div>
                </div>
              </div>

              <div className="small-box-col" onClick={() => setStatusFilter(statusFilter === 2 ? "all" : 2)}>
                <div className={`small-box bg-red-gradient ${statusFilter === 2 ? "selected-filter" : ""}`}>
                  <div className="inner">
                    Archive : <b>{stats.archive}</b>
                  </div>
                </div>
              </div>
            </div>

            {/* Important Instructions Box */}
            <div className="instructions-section">
              <b>IMPORTANT INSTRUCTIONS</b>
              <br />
              * Alloted status means Manager can assigned these page permission only. Deny page will not display for alloted.
            </div>

            {/* Batch Action Toolbar when checkboxes selected */}
            {selectedIds.length > 0 && (<div className="batch-actions-bar">
                <span style={{ fontSize: "12px", fontWeight: "bold" }}>
                  Selected ({selectedIds.length}):
                </span>
                <button type="button" className="batch-btn batch-btn-on" onClick={() => handleBatchAction("ON")}>
                  ON (Active)
                </button>
                <button type="button" className="batch-btn batch-btn-off" onClick={() => handleBatchAction("OFF")}>
                  OFF (Inactive)
                </button>
                <button type="button" className="batch-btn batch-btn-delete" onClick={() => handleBatchAction("Delete")}>
                  Delete
                </button>
              </div>)}

            {/* The Exact PHP Data Table */}
            <div style={{ width: "100%", overflowX: "auto" }}>
              <table className="exact-php-table" id="tblData" cellPadding={1} cellSpacing={1}>
                <thead>
                  <tr className="header-row">
                    <td style={{ width: "50px" }}>ID</td>
                    <td style={{ width: "50px" }}>
                      <input type="checkbox" id="selectall" title="Select All" style={{ cursor: "pointer" }} checked={filteredPages.length > 0 &&
            selectedIds.length === filteredPages.length} onChange={toggleSelectAll}/>
                    </td>
                    <td style={{ width: "80px" }}>Sort</td>
                    <td style={{ width: "100px", textAlign: "left", paddingLeft: "10px" }}>
                      Status
                    </td>
                    <td style={{ width: "100px", textAlign: "left", paddingLeft: "10px" }}>
                      Allot Status
                    </td>
                    <td style={{ textAlign: "left", paddingLeft: "10px" }}>Page Name</td>
                    <td style={{ textAlign: "left", paddingLeft: "10px" }}>Page URL</td>
                    <td style={{ width: "130px", textAlign: "left", paddingLeft: "10px" }}>
                      Menu Type
                    </td>
                    <td style={{ width: "170px" }}>Created ON</td>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (<tr>
                      <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "#666" }}>
                        Loading data...
                      </td>
                    </tr>) : filteredPages.length === 0 ? (<tr>
                      <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "#0000FF", fontSize: "14px", fontWeight: "bold" }}>
                        No Page Structure Found !!!
                      </td>
                    </tr>) : (filteredPages.map((item, index) => {
            const isMain = item.category === 1;
            const rowClass = index % 2 === 0 ? "row-white" : "row-ghost";
            const sortDisplay = formatSort(item.sort);
            return (<tr key={item.ID} className={rowClass} style={{ height: "30px", textAlign: "center" }}>

                          {/* ID */}
                          <td>
                            <b>{item.ID}</b>
                          </td>

                          {/* Checkbox */}
                          <td>
                            <input type="checkbox" className="td" name="ids[]" value={item.ID} style={{ cursor: "pointer" }} checked={selectedIds.includes(item.ID)} onChange={() => toggleSelectOne(item.ID)}/>
                          </td>

                          {/* Sort Input */}
                          <td>
                            <input type="text" className="exact-sort-input" defaultValue={sortDisplay} id={`sort${item.ID}`} onBlur={(e) => handleSortChange(item, e.target.value)} onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.target.blur();
                    }
                }}/>
                          </td>

                          {/* Status */}
                          <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                            <span className="status-pill" onClick={() => handleToggleStatus(item)} title="Click to toggle status">
                              {item.status === 1 ? (<>
                                  <span className="dot-green"/>
                                  <span className="txt-green">Active</span>
                                </>) : (<>
                                  <span className="dot-red"/>
                                  <span className="txt-red">Inactive</span>
                                </>)}
                            </span>
                          </td>

                          {/* Allot Status */}
                          <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                            <span className="status-pill" onClick={() => handleToggleAllot(item)} title="Click to toggle allot status">
                              {item.allotstatus === 1 ? (<>
                                  <span className="check-green">&#10004;</span>
                                  <span className="txt-green">Allow</span>
                                </>) : (<>
                                  <span className="dot-red"/>
                                  <span className="txt-red">Deny</span>
                                </>)}
                            </span>
                          </td>

                          {/* Page Name */}
                          <td style={{
                    textAlign: "left",
                    paddingLeft: "10px",
                    lineHeight: "18px",
                    fontWeight: isMain ? "bold" : "normal",
                }}>
                            <span className="page-name-text">
                              {renderMenuIcon(item.tab_icon)}
                              <span>{item.pagename}</span>
                              <span className="page-edit-img-link" onClick={() => openEditModal(item)} title="Edit">
                                <i className="fa fa-pencil" style={{ color: "#3c8dbc", fontSize: "12px", marginLeft: "4px" }}></i>
                              </span>
                            </span>
                          </td>

                          {/* Page URL */}
                          <td style={{ textAlign: "left", paddingLeft: "10px" }}>
                            {item.page_url}
                          </td>

                          {/* Menu Type */}
                          <td style={{
                    textAlign: "left",
                    paddingLeft: "10px",
                }}>
                            <span className={isMain ? "menu-type-main" : "menu-type-sub"}>
                              {isMain ? "MAIN MENU" : "Sub Menu"}
                            </span>
                            <span className="menu-edit-ico" onClick={() => openEditModal(item)} title="Edit menu item">
                              <i className="fa fa-pencil" style={{ color: "#3c8dbc", fontSize: "12px" }}></i>
                            </span>
                          </td>

                          {/* Created ON */}
                          <td>{item.createdon || "-"}</td>
                        </tr>);
        }))}
                </tbody>
              </table>
            </div>

            {/* Footer matching original PHP table */}
            <table className="exact-footer-table">
              <tbody>
                <tr style={{ height: "30px" }}>

                  <td className="nextpage"></td>
                  <td className="record-count-text">
                    Record = {filteredPages.length}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Edit Modal */}
        {isEditModalOpen && editItem && (<div className="exact-modal-backdrop" onClick={() => setIsEditModalOpen(false)}>
            <div className="exact-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="exact-modal-header">
                <h4>Edit Page: {editItem.pagename}</h4>
                <button type="button" style={{ background: "transparent", border: "none", cursor: "pointer" }} onClick={() => setIsEditModalOpen(false)}>
                  <X size={16}/>
                </button>
              </div>

              <form onSubmit={handleSaveEdit}>
                <div className="exact-modal-body">
                  <div className="exact-form-group">
                    <label>Page Name</label>
                    <input type="text" className="exact-form-input" value={formName} onChange={(e) => setFormName(e.target.value)} required/>
                  </div>

                  <div className="exact-form-group">
                    <label>Page URL</label>
                    <input type="text" className="exact-form-input" value={formUrl} onChange={(e) => setFormUrl(e.target.value)} required/>
                  </div>

                  <div className="exact-form-group">
                    <label>Menu Type</label>
                    <Select value={{
                value: String(formCategory),
                label: formCategory === 1 ? "MAIN MENU" : "Sub Menu",
            }} onChange={(opt) => {
                if (opt)
                    setFormCategory(Number(opt.value));
            }} options={[
                { value: "1", label: "MAIN MENU" },
                { value: "0", label: "Sub Menu" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  <div className="exact-form-group">
                    <label>Sort Order</label>
                    <input type="text" className="exact-form-input" value={formSort} onChange={(e) => setFormSort(e.target.value)} required/>
                  </div>

                  <div className="exact-form-group">
                    <label>Status</label>
                    <Select value={{
                value: String(formStatus),
                label: formStatus === 1 ? "Active" : "Inactive",
            }} onChange={(opt) => {
                if (opt)
                    setFormStatus(Number(opt.value));
            }} options={[
                { value: "1", label: "Active" },
                { value: "0", label: "Inactive" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  <div className="exact-form-group">
                    <label>Allot Status</label>
                    <Select value={{
                value: String(formAllotStatus),
                label: formAllotStatus === 1 ? "Allow" : "Deny",
            }} onChange={(opt) => {
                if (opt)
                    setFormAllotStatus(Number(opt.value));
            }} options={[
                { value: "1", label: "Allow" },
                { value: "0", label: "Deny" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  <div className="exact-form-group">
                    <label>Icon Class</label>
                    <input type="text" className="exact-form-input" value={formIcon} onChange={(e) => setFormIcon(e.target.value)}/>
                  </div>
                </div>

                <div className="exact-modal-footer">
                  <button type="button" className="btn btn-default btn-sm" style={{
                background: "#fff",
                border: "1px solid #ccc",
                padding: "4px 12px",
                borderRadius: "2px",
                cursor: "pointer",
                fontSize: "12px",
            }} onClick={() => setIsEditModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-add-page" style={{ padding: "4px 14px" }}>
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>)}

        {/* Add Modal */}
        {isAddModalOpen && (<div className="exact-modal-backdrop" onClick={() => setIsAddModalOpen(false)}>
            <div className="exact-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="exact-modal-header">
                <h4>Add New Page</h4>
                <button type="button" style={{ background: "transparent", border: "none", cursor: "pointer" }} onClick={() => setIsAddModalOpen(false)}>
                  <X size={16}/>
                </button>
              </div>

              <form onSubmit={handleSaveAdd}>
                <div className="exact-modal-body">
                  <div className="exact-form-group">
                    <label>Page Name *</label>
                    <input type="text" className="exact-form-input" placeholder="e.g. Daily Reports" value={formName} onChange={(e) => setFormName(e.target.value)} required/>
                  </div>

                  <div className="exact-form-group">
                    <label>Page URL *</label>
                    <input type="text" className="exact-form-input" placeholder="e.g. daily-reports or #" value={formUrl} onChange={(e) => setFormUrl(e.target.value)} required/>
                  </div>

                  <div className="exact-form-group">
                    <label>Menu Type</label>
                    <Select value={{
                value: String(formCategory),
                label: formCategory === 1 ? "MAIN MENU" : "Sub Menu",
            }} onChange={(opt) => {
                if (opt)
                    setFormCategory(Number(opt.value));
            }} options={[
                { value: "0", label: "Sub Menu" },
                { value: "1", label: "MAIN MENU" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  <div className="exact-form-group">
                    <label>Sort Order</label>
                    <input type="text" className="exact-form-input" value={formSort} onChange={(e) => setFormSort(e.target.value)} required/>
                  </div>

                  <div className="exact-form-group">
                    <label>Status</label>
                    <Select value={{
                value: String(formStatus),
                label: formStatus === 1 ? "Active" : "Inactive",
            }} onChange={(opt) => {
                if (opt)
                    setFormStatus(Number(opt.value));
            }} options={[
                { value: "1", label: "Active" },
                { value: "0", label: "Inactive" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  <div className="exact-form-group">
                    <label>Allot Status</label>
                    <Select value={{
                value: String(formAllotStatus),
                label: formAllotStatus === 1 ? "Allow" : "Deny",
            }} onChange={(opt) => {
                if (opt)
                    setFormAllotStatus(Number(opt.value));
            }} options={[
                { value: "1", label: "Allow" },
                { value: "0", label: "Deny" },
            ]} styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
                  </div>

                  <div className="exact-form-group">
                    <label>Icon Class</label>
                    <input type="text" className="exact-form-input" value={formIcon} placeholder="e.g. fa fa-circle-o" onChange={(e) => setFormIcon(e.target.value)}/>
                  </div>
                </div>

                <div className="exact-modal-footer">
                  <button type="button" className="btn btn-default btn-sm" style={{
                background: "#fff",
                border: "1px solid #ccc",
                padding: "4px 12px",
                borderRadius: "2px",
                cursor: "pointer",
                fontSize: "12px",
            }} onClick={() => setIsAddModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-add-page" style={{ padding: "4px 14px" }}>
                    Add Page
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default PageStructurePage;
