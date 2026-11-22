import React, { useState, useEffect } from "react";
import { Building2, CheckCircle2, XCircle, Plus, Search, RotateCcw, Edit, LogIn, Trash2, X, Phone, Save, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import UserNavTabs from "../components/common/UserNavTabs";
import { useAuth } from "../context/AuthContext";
import { crmAPI } from "../services/api";
import { getUserMainLandingRoute } from "../utils/userNavigation";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import "./CollegeDetailsPage.css";
const formatDateString = (rdStr) => {
    if (!rdStr)
        return "-";
    try {
        const d = new Date(rdStr);
        if (isNaN(d.getTime()))
            return rdStr;
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const day = String(d.getDate()).padStart(2, "0");
        const month = months[d.getMonth()];
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
    }
    catch {
        return rdStr;
    }
};
const CollegeDetailsPage = () => {
    const { impersonateUser } = useAuth();
    const [colleges, setColleges] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const debouncedSearchQuery = useDebounce(searchQuery, 400);
    const [statusFilter, setStatusFilter] = useState("");
    const [totalCount, setTotalCount] = useState(0);
    const [activeCount, setActiveCount] = useState(0);
    const [inactiveCount, setInactiveCount] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(25);
    const [selectedIds, setSelectedIds] = useState([]);
    // Modal State: Add/Edit College Partner
    const [showModal, setShowModal] = useState(false);
    const [editingCollege, setEditingCollege] = useState(null);
    const [formCollegeName, setFormCollegeName] = useState("");
    const [formContactName, setFormContactName] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formContact, setFormContact] = useState("");
    const [formPassword, setFormPassword] = useState("");
    const [formCity, setFormCity] = useState("");
    const [formStatus, setFormStatus] = useState("1");
    // React Select Options
    const statusFilterOptions = [
        { value: "", label: "-- All Status --" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
    ];
    const modalStatusOptions = [
        { value: "1", label: "Active" },
        { value: "0", label: "Inactive" },
    ];
    const handleCollegeAccess = async (college) => {
        try {
            const targetCollege = {
                id: college.ID,
                name: college.collegename || college.name,
                email: college.email,
                contact: college.contact || "",
                role: "College",
                type: "College",
                admin: 0,
                designation: "College",
                center: college.city || "Delhi",
                permissions: "50,10,9,8,6",
                collegelist: String(college.ID),
                collegename: college.collegename,
                institutename: college.collegename,
            };
            const targetPath = getUserMainLandingRoute(targetCollege, true);
            await impersonateUser(targetCollege);
            window.location.href = `${targetPath}?impersonated=true`;
        }
        catch (err) {
            console.error("Failed to access college panel:", err);
            alert("Failed to access college panel: " + (err?.message || "Error"));
        }
    };
    const fetchColleges = async (overrideParams = null) => {
        setLoading(true);
        try {
            const searchVal = overrideParams && overrideParams.search !== undefined
                ? overrideParams.search
                : debouncedSearchQuery.trim();
            const statusVal = overrideParams && overrideParams.status !== undefined
                ? overrideParams.status
                : statusFilter;
            const pageVal = overrideParams && overrideParams.page !== undefined
                ? overrideParams.page
                : page;

            const res = await crmAPI.getCollegeDetails({
                search: searchVal ? searchVal : undefined,
                status: statusVal ? statusVal : undefined,
                page: pageVal,
                limit: pageSize,
            });
            if (res.data?.success) {
                setColleges(res.data.colleges || []);
                setTotalCount(res.data.totalCount || 0);
                setActiveCount(res.data.activeCount || 0);
                setInactiveCount(res.data.inactiveCount || 0);
            }
        }
        catch (err) {
            console.error("Error fetching college details:", err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        setPage(1);
    }, [debouncedSearchQuery]);
    useEffect(() => {
        fetchColleges();
    }, [page, statusFilter, debouncedSearchQuery]);
    const handleSearch = () => {
        setPage(1);
        fetchColleges();
    };
    const handleReset = () => {
        setSearchQuery("");
        setStatusFilter("");
        setSelectedIds([]);
        setPage(1);
        fetchColleges({ search: "", status: "", page: 1 });
    };
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(colleges.map((c) => c.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    const openAddModal = () => {
        setEditingCollege(null);
        setFormCollegeName("");
        setFormContactName("");
        setFormEmail("");
        setFormContact("");
        setFormPassword("Pahal@321");
        setFormCity("");
        setFormStatus("1");
        setShowModal(true);
    };
    const openEditModal = (college) => {
        setEditingCollege(college);
        setFormCollegeName(college.collegename || "");
        setFormContactName(college.name || "");
        setFormEmail(college.email || "");
        setFormContact(college.contact || "");
        setFormPassword(college.password || "Pahal@321");
        setFormCity(college.city || "");
        setFormStatus(String(college.status ?? 1));
        setShowModal(true);
    };
    const handleSaveCollege = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                collegename: formCollegeName,
                name: formContactName,
                email: formEmail,
                contact: formContact,
                password: formPassword,
                city: formCity,
                status: Number(formStatus),
            };
            if (editingCollege) {
                const res = await crmAPI.updateCollegeDetails(editingCollege.ID, payload);
                if (res.data?.success) {
                    alert("College partner updated successfully!");
                    setShowModal(false);
                    fetchColleges();
                }
                else {
                    alert(res.data?.message || "Failed to update college partner");
                }
            }
            else {
                const res = await crmAPI.createCollegeDetails(payload);
                if (res.data?.success) {
                    alert("College partner created successfully!");
                    setShowModal(false);
                    fetchColleges();
                }
                else {
                    alert(res.data?.message || "Failed to create college partner");
                }
            }
        }
        catch (err) {
            console.error("Error saving college partner:", err);
            alert(err.response?.data?.message || "Error saving college partner");
        }
    };
    const handleDeleteCollege = async (id) => {
        const confirmed = await showConfirm("Are you sure you want to delete this partner college?", {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (confirmed) {
            try {
                const res = await crmAPI.deleteCollegeDetails(id);
                if (res.data?.success) {
                    showSuccess("College partner deleted successfully!");
                    fetchColleges();
                }
                else {
                    showError(res.data?.message || "Failed to delete college partner");
                }
            }
            catch (err) {
                console.error("Error deleting college partner:", err);
                showError("Failed to delete college partner");
            }
        }
    };
    const handleBulkStatus = async (statusVal) => {
        if (selectedIds.length === 0)
            return;
        const actionText = statusVal === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} college partner(s) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: statusVal === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateCollegeDetails(id, { status: statusVal })));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} college partner(s).`);
            setSelectedIds([]);
            fetchColleges();
        }
        catch (err) {
            console.error("Error bulk updating status:", err);
            showError("Failed to update status for selected college partners.");
        }
    };
    const handleBulkDelete = async () => {
        if (selectedIds.length === 0)
            return;
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected college partner(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (confirmed) {
            try {
                await Promise.all(selectedIds.map((id) => crmAPI.deleteCollegeDetails(id)));
                showSuccess(`Deleted ${selectedIds.length} college partner(s) successfully.`);
                setSelectedIds([]);
                fetchColleges();
            }
            catch (err) {
                console.error("Error bulk deleting:", err);
                showError("Failed to delete selected college partners.");
            }
        }
    };
    return (<AdminLayout pageName="College Details">
      <div className="hrm-wrapper cd-page-container">
        <div className="hrm-tabs-card">
          <UserNavTabs activeTab="college-details"/>

          <div className="hrm-tab-body">
            {/* Top Header Banner */}
            <div className="cd-header-banner">
          <div className="cd-banner-title-area">
            <div className="cd-banner-icon">
              <Building2 size={30} color="#ffffff"/>
            </div>
            <div className="cd-banner-text">
              <h2>College Details &amp; Partner Management</h2>
              <p>Manage registered partner colleges, institutional contacts, login credentials, and status</p>
            </div>
          </div>
          <button type="button" className="btn-cd-add-partner" onClick={openAddModal}>
            <Plus size={16}/> Add New College Partner
          </button>
        </div>

        {/* KPI Summary Cards Grid */}
        <div className="cd-kpi-grid">
          <div className="cd-kpi-card">
            <div>
              <div className="cd-kpi-num">{totalCount}</div>
              <div className="cd-kpi-label">Total Partner Colleges</div>
            </div>
            <div className="cd-kpi-icon-wrap">
              <Building2 size={32}/>
            </div>
          </div>

          <div className="cd-kpi-card green">
            <div>
              <div className="cd-kpi-num">{activeCount}</div>
              <div className="cd-kpi-label">Active Colleges</div>
            </div>
            <div className="cd-kpi-icon-wrap" style={{ color: "#10b981" }}>
              <CheckCircle2 size={32}/>
            </div>
          </div>

          <div className="cd-kpi-card red">
            <div>
              <div className="cd-kpi-num">{inactiveCount}</div>
              <div className="cd-kpi-label">Inactive Colleges</div>
            </div>
            <div className="cd-kpi-icon-wrap" style={{ color: "#ef4444" }}>
              <XCircle size={32}/>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="cd-filter-bar">
          <div className="cd-search-input-wrap">
            <input type="text" placeholder="Search College Name, Contact Person, Email..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()}/>
          </div>

          <div style={{ minWidth: "160px" }}>
            <Select options={statusFilterOptions} value={statusFilterOptions.find((opt) => opt.value === statusFilter) || statusFilterOptions[0]} onChange={(opt) => setStatusFilter(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          <button type="button" className="btn-cd-search" onClick={handleSearch}>
            <Search size={14}/> Search
          </button>

          <button type="button" className="btn-cd-reset" onClick={handleReset}>
            <RotateCcw size={14} style={{ display: "inline", marginRight: "4px" }}/> Reset
          </button>
        </div>

        {/* Bulk Action Options Bar / All Records Header */}
        <div className="records-bulk-bar">
          <div className="all-records-title">All Records : {totalCount}</div>
          {selectedIds.length > 0 && (<div className="bulk-options-group">
              <button type="button" className="btn-bulk-delete" onClick={handleBulkDelete}>
                Delete
              </button>
              <button type="button" className="btn-bulk-active" onClick={() => handleBulkStatus(1)}>
                <span className="dot-green"></span> Active
              </button>
              <button type="button" className="btn-bulk-inactive" onClick={() => handleBulkStatus(0)}>
                <span className="dot-red"></span> Inactive
              </button>
            </div>)}
        </div>

        {/* Data Table */}
        <div className="cd-table-box">
          <div className="cd-table-wrapper">
            <table className="cd-table">
              <thead>
                <tr>
                  <th style={{ width: "40px" }}>#</th>
                  <th style={{ width: "40px" }}>
                    <input type="checkbox" checked={selectedIds.length === colleges.length && colleges.length > 0} onChange={toggleSelectAll}/>
                  </th>
                  <th style={{ width: "60px" }}>LOGO</th>
                  <th>COLLEGE / PARTNER NAME</th>
                  <th>CONTACT PERSON</th>
                  <th>CREDENTIALS (EMAIL / PASSWORD)</th>
                  <th>STATUS</th>
                  <th>REG DATE</th>
                  <th style={{ textAlign: "center" }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (<tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
                      Loading College Details from MySQL...
                    </td>
                  </tr>) : colleges.length === 0 ? (<tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
                      No partner colleges found in the database.
                    </td>
                  </tr>) : (colleges.map((row, idx) => {
            const sn = (page - 1) * pageSize + idx + 1;
            const isActive = Number(row.status) === 1;
            return (<tr key={row.ID}>
                        <td style={{ fontWeight: "700" }}>{sn}</td>
                        <td>
                          <input type="checkbox" checked={selectedIds.includes(row.ID)} onChange={() => toggleSelect(row.ID)}/>
                        </td>
                        <td>
                          <div style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "6px",
                    background: "#e0f2fe",
                    color: "#0284c7",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "800",
                    fontSize: "14px",
                }}>
                
                            {row.collegename ? row.collegename.substring(0, 1).toUpperCase() : "C"}
                          </div>
                        </td>
                        <td>
                          <div className="cd-college-name">{row.collegename || "Partner College"}</div>
                          {row.city && <div style={{ fontSize: "11px", color: "#6b7280" }}>{row.city}</div>}
                        </td>
                        <td>
                          <div className="cd-contact-name">{row.name || "Contact Person"}</div>
                          {row.contact && (<a href={`https://wa.me/${row.contact.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="cd-contact-mobile">
                              <Phone size={11}/> {row.contact}
                            </a>)}
                        </td>
                        <td>
                          <div className="cd-cred-box">
                            <div className="cd-cred-user">User: {row.email || "-"}</div>
                            <div className="cd-cred-pass">Pass: {row.password || "Pahal@321"}</div>
                          </div>
                        </td>
                        <td>
                          <span className={`cd-status-badge ${isActive ? "active" : "inactive"}`}>
                            {isActive ? "✔ Active" : "✖ Inactive"}
                          </span>
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>{formatDateString(row.rd)}</td>
                        <td>
                          <div className="cd-action-btns">
                            <button type="button" className="btn-cd-edit" onClick={() => openEditModal(row)}>
                              <Edit size={12}/> Edit
                            </button>
                            <button type="button" className="btn-cd-access" title={`Access ${row.collegename || row.name} Panel`} onClick={() => handleCollegeAccess(row)}>
                              <LogIn size={12}/> Access
                            </button>
                            <button type="button" className="btn-cd-delete" onClick={() => handleDeleteCollege(row.ID)}>
                              <Trash2 size={12}/>
                            </button>
                          </div>
                        </td>
                      </tr>);
        }))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="cd-pagination-box">
            <div>
              Showing {colleges.length > 0 ? (page - 1) * pageSize + 1 : 0} to{" "}
              {Math.min(page * pageSize, totalCount)} of {totalCount} colleges
            </div>
            <div className="cd-page-btns">
              <button type="button" className="cd-page-btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </button>
              <button type="button" className="cd-page-btn active">
                {page}
              </button>
              <button type="button" className="cd-page-btn" disabled={page * pageSize >= totalCount} onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </div>
          </div>
        </div>
          </div>
        </div>

        {/* Drawer: Add / Edit College Partner */}
        <div className={`cd-modal-overlay ${showModal ? "show" : ""}`} onClick={() => setShowModal(false)}>
          <div className={`cd-modal-content ${showModal ? "show" : ""}`} onClick={(e) => e.stopPropagation()}>
            <div className="cd-modal-header">
                <h4>{editingCollege ? "Edit Partner College" : "Add New Partner College"}</h4>
                <button className="cd-modal-close" onClick={() => setShowModal(false)}>
                  <X size={18}/>
                </button>
              </div>
              <form onSubmit={handleSaveCollege}>
                <div className="cd-modal-body">
                  <div className="cd-form-group">
                    <label>College / Partner Name *</label>
                    <input type="text" required placeholder="e.g. FLAME University / KRMU, Gurugram" value={formCollegeName} onChange={(e) => setFormCollegeName(e.target.value)}/>
                  </div>

                  <div className="cd-form-group">
                    <label>Contact Person Name *</label>
                    <input type="text" required placeholder="e.g. Sunita Sharma" value={formContactName} onChange={(e) => setFormContactName(e.target.value)}/>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div className="cd-form-group">
                      <label>Email Address *</label>
                      <input type="email" required placeholder="college@institution.edu" value={formEmail} onChange={(e) => setFormEmail(e.target.value)}/>
                    </div>
                    <div className="cd-form-group">
                      <label>Contact Mobile *</label>
                      <input type="text" required placeholder="9876543210" value={formContact} onChange={(e) => setFormContact(e.target.value)}/>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div className="cd-form-group">
                      <label>Login Password *</label>
                      <input type="text" required placeholder="Pass@123" value={formPassword} onChange={(e) => setFormPassword(e.target.value)}/>
                    </div>
                    <div className="cd-form-group">
                      <label>City / Location</label>
                      <input type="text" placeholder="Gurugram / Noida" value={formCity} onChange={(e) => setFormCity(e.target.value)}/>
                    </div>
                  </div>

                  <div className="cd-form-group">
                    <label>Partner Status</label>
                    <Select options={modalStatusOptions} value={modalStatusOptions.find((opt) => opt.value === String(formStatus)) || modalStatusOptions[0]} onChange={(opt) => setFormStatus(opt ? opt.value : "1")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                  </div>
                </div>

                <div className="cd-modal-footer">
                  <button type="button" className="btn-cd-cancel" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-cd-save">
                    <Save size={14} style={{ display: "inline", marginRight: "4px" }}/>{" "}
                    {editingCollege ? "Update College" : "Save College"}
                  </button>
                </div>
              </form>
          </div>
        </div>
      </div>
    </AdminLayout>);
};
export default CollegeDetailsPage;
