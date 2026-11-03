import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Phone, Inbox, Star, MessageSquare, GraduationCap, Bell, Search, Trash2, Edit2, UserPlus, Plus, X, Calendar, MapPin, Mail, FolderOpen } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./EnquiriesPage.css";
const customSelectStyles = {
    container: (base) => ({
        ...base,
        width: "100%",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "38px",
        height: "38px",
        borderRadius: "6px",
        borderColor: state.isFocused ? "#2563eb" : "#cbd5e1",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(37, 99, 235, 0.15)" : "none",
        fontSize: "13px",
        backgroundColor: "#ffffff",
        "&:hover": {
            borderColor: state.isFocused ? "#2563eb" : "#94a3b8",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        height: "38px",
        padding: "0 10px",
    }),
    input: (base) => ({
        ...base,
        margin: "0",
        padding: "0",
        fontSize: "13px",
        color: "#1e293b",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "13px",
        color: "#1e293b",
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: "13px",
        color: "#64748b",
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "38px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "6px 8px",
        color: "#64748b",
        "&:hover": {
            color: "#1e293b",
        },
    }),
    clearIndicator: (base) => ({
        ...base,
        padding: "6px",
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
    menu: (base) => ({
        ...base,
        fontSize: "13px",
        borderRadius: "6px",
        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)",
        border: "1px solid #e2e8f0",
    }),
    menuList: (base) => ({
        ...base,
        maxHeight: "220px",
        padding: "4px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "13px",
        borderRadius: "4px",
        margin: "2px 0",
        padding: "8px 10px",
        backgroundColor: state.isSelected
            ? "#0284c7"
            : state.isFocused
                ? "#f0f9ff"
                : "transparent",
        color: state.isSelected ? "#ffffff" : "#1e293b",
        cursor: "pointer",
        "&:active": {
            backgroundColor: state.isSelected ? "#0284c7" : "#e0f2fe",
        },
    }),
};
const EnquiriesPage = () => {
    const navigate = useNavigate();
    const [enquiries, setEnquiries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalEnquiries: 0,
        freshEnquiries: 0,
        inFollowup: 0,
        convertedAdmissions: 0,
        followupToday: 0,
    });
    // Filters
    const [searchInput, setSearchInput] = useState("");
    const debouncedSearch = useDebounce(searchInput, 400);
    const [search, setSearch] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");
    const [selectedCourse, setSelectedCourse] = useState("");
    const [coursesList, setCoursesList] = useState([]);
    // Pagination & selection
    const [page, setPage] = useState(1);
    const [limit] = useState(50);
    const [total, setTotal] = useState(0);
    const [, setTotalPages] = useState(1);
    const [selectedIds, setSelectedIds] = useState([]);
    const courseFilterOptions = [
        { value: "", label: "-- All Courses --" },
        ...coursesList.map((c) => ({ value: c.name, label: c.name })),
    ];
    const courseModalOptions = coursesList.map((c) => ({
        value: c.name,
        label: c.name,
    }));
    const statusFilterOptions = [
        { value: "", label: "-- All Enquiry Statuses --" },
        { value: "Fresh", label: "Fresh" },
        { value: "In Follow-up", label: "In Follow-up" },
        { value: "Demo Scheduled", label: "Demo Scheduled" },
        { value: "Converted", label: "Converted" },
        { value: "Dead", label: "Dead / Closed" },
    ];
    const leadSourceOptions = [
        { value: "Website", label: "Website" },
        { value: "Google Search", label: "Google Search" },
        { value: "Walk-in", label: "Walk-in" },
        { value: "Instagram / Social", label: "Instagram / Social" },
        { value: "Referral", label: "Friend Referral" },
        { value: "Exhibition", label: "Exhibition / Workshop" },
    ];
    const modalStatusOptions = [
        { value: "Fresh", label: "Fresh" },
        { value: "In Follow-up", label: "In Follow-up" },
        { value: "Demo Scheduled", label: "Demo Scheduled" },
        { value: "Converted", label: "Converted" },
        { value: "Dead", label: "Dead / Lost" },
    ];
    const priorityOptions = [
        { value: "High", label: "High" },
        { value: "Medium", label: "Medium" },
        { value: "Low", label: "Low" },
    ];
    // Add / Edit Modal
    const [showModal, setShowModal] = useState(false);
    const [editingEnquiry, setEditingEnquiry] = useState(null);
    const [formName, setFormName] = useState("");
    const [formFatherName, setFormFatherName] = useState("");
    const [formContact, setFormContact] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formCourse, setFormCourse] = useState("");
    const [formCity, setFormCity] = useState("Delhi");
    const [formSource, setFormSource] = useState("Website");
    const [formStatus, setFormStatus] = useState("Fresh");
    const [formPriority, setFormPriority] = useState("High");
    const [formFollowupDate, setFormFollowupDate] = useState(new Date().toISOString().slice(0, 10));
    const [formRemarks, setFormRemarks] = useState("");
    const [saving, setSaving] = useState(false);
    // Load course list for filter & form
    useEffect(() => {
        const loadCourses = async () => {
            try {
                const res = await crmAPI.getOperationalSettings();
                if (res.data?.success && Array.isArray(res.data.courses)) {
                    setCoursesList(res.data.courses.map((c) => ({
                        id: c.ID,
                        name: c.coursename || c.name || `Course #${c.ID}`,
                    })));
                }
            }
            catch (err) {
                console.error("Failed to load courses:", err);
            }
        };
        loadCourses();
    }, []);
    // Fetch enquiries
    const fetchEnquiries = useCallback(async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getEnquiries({
                search,
                status: selectedStatus,
                course: selectedCourse,
                page,
                limit,
            });
            if (res.data?.success) {
                setEnquiries(res.data.enquiries || []);
                setTotal(res.data.total || 0);
                setTotalPages(res.data.totalPages || 1);
                if (res.data.stats) {
                    setStats({
                        totalEnquiries: Number(res.data.stats.totalEnquiries || 0),
                        freshEnquiries: Number(res.data.stats.freshEnquiries || 0),
                        inFollowup: Number(res.data.stats.inFollowup || 0),
                        convertedAdmissions: Number(res.data.stats.convertedAdmissions || 0),
                        followupToday: Number(res.data.stats.followupToday || 0),
                    });
                }
            }
        }
        catch (err) {
            console.error("Failed to fetch enquiries:", err);
        }
        finally {
            setLoading(false);
        }
    }, [search, selectedStatus, selectedCourse, page, limit]);
    useEffect(() => {
        fetchEnquiries();
    }, [fetchEnquiries]);
    useEffect(() => {
        setSearch(debouncedSearch);
        setPage(1);
    }, [debouncedSearch]);
    // Search and Reset
    const handleSearch = (e) => {
        e.preventDefault();
        setSearch(searchInput);
        setPage(1);
    };
    const handleReset = () => {
        setSearchInput("");
        setSearch("");
        setSelectedStatus("");
        setSelectedCourse("");
        setPage(1);
    };
    // Checkbox Selection
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(enquiries.map((enq) => enq.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const handleToggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Bulk Status (Active / Inactive)
    const handleBulkStatus = async (statusVal) => {
        if (selectedIds.length === 0) {
            showWarning("Please select at least one enquiry.");
            return;
        }
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} selected enquiry record(s) to ${statusVal}?`, {
            title: `Confirm ${statusVal}`,
            confirmButtonText: `Yes, Set ${statusVal}`,
            isDanger: statusVal === "Inactive",
        });
        if (!confirmed)
            return;
        try {
            await crmAPI.bulkEnquiries(selectedIds, statusVal);
            showSuccess(`Updated ${selectedIds.length} enquiry record(s) status to ${statusVal}`);
            setSelectedIds([]);
            fetchEnquiries();
        }
        catch (err) {
            showError(err.response?.data?.message || `Failed to update selected enquiries to ${statusVal}`);
        }
    };
    // Bulk Delete
    const handleBulkDelete = async () => {
        if (selectedIds.length === 0) {
            showWarning("Please select at least one enquiry to delete.");
            return;
        }
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected enquiry record(s)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            const res = await crmAPI.bulkEnquiries(selectedIds, "Delete");
            if (res.data?.success) {
                showSuccess(res.data.message || `Deleted ${selectedIds.length} enquiry record(s) successfully`);
                setSelectedIds([]);
                fetchEnquiries();
            }
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to delete selected enquiries");
        }
    };
    // Single Delete
    const handleDeleteEnquiry = async (id) => {
        const confirmed = await showConfirm("Are you sure you want to delete this enquiry?", {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await crmAPI.deleteEnquiry(id);
            showSuccess("Enquiry deleted successfully");
            fetchEnquiries();
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to delete enquiry");
        }
    };
    // Open Modal
    const handleOpenAddModal = () => {
        setEditingEnquiry(null);
        setFormName("");
        setFormFatherName("");
        setFormContact("");
        setFormEmail("");
        setFormCourse(coursesList[0]?.name || "NIFT Regular");
        setFormCity("Delhi - Hauz Khas");
        setFormSource("Website");
        setFormStatus("Fresh");
        setFormPriority("High");
        setFormFollowupDate(new Date().toISOString().slice(0, 10));
        setFormRemarks("");
        setShowModal(true);
    };
    const handleOpenEditModal = (enq) => {
        setEditingEnquiry(enq);
        setFormName(enq.name || "");
        setFormFatherName(enq.father_name || "");
        setFormContact(enq.contact || "");
        setFormEmail(enq.email || "");
        setFormCourse(enq.course || "");
        setFormCity(enq.city || enq.center_name || "Delhi");
        setFormSource(enq.source || "Website");
        setFormStatus(enq.enquiry_status || "Fresh");
        setFormPriority(enq.priority || "High");
        setFormFollowupDate(enq.followup_date ? enq.followup_date.slice(0, 10) : new Date().toISOString().slice(0, 10));
        setFormRemarks(enq.remarks || "");
        setShowModal(true);
    };
    // Save Enquiry
    const handleSaveEnquiry = async (e) => {
        e.preventDefault();
        if (!formName.trim() || !formContact.trim()) {
            alert("Please enter Student Name and Mobile Contact.");
            return;
        }
        setSaving(true);
        try {
            const payload = {
                name: formName,
                father_name: formFatherName,
                contact: formContact,
                email: formEmail,
                course: formCourse,
                city: formCity,
                center_name: formCity,
                source: formSource,
                enquiry_status: formStatus,
                priority: formPriority,
                followup_date: formFollowupDate,
                remarks: formRemarks,
            };
            if (editingEnquiry) {
                await crmAPI.updateEnquiry(editingEnquiry.ID, payload);
                alert("Enquiry updated successfully!");
            }
            else {
                await crmAPI.createEnquiry(payload);
                alert("New enquiry created successfully!");
            }
            setShowModal(false);
            fetchEnquiries();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to save enquiry");
        }
        finally {
            setSaving(false);
        }
    };
    // Convert to Admission
    const handleConvertToAdmission = (enq) => {
        navigate(`/admissions?enquiryId=${enq.ID}&name=${encodeURIComponent(enq.name)}&contact=${encodeURIComponent(enq.contact)}&course=${encodeURIComponent(enq.course || "")}`);
    };
    // Helper for Status Badge styling
    const getStatusBadge = (statusStr) => {
        const s = (statusStr || "Fresh").toLowerCase();
        if (s.includes("fresh") || s.includes("new")) {
            return <span className="badge-status badge-fresh">Fresh</span>;
        }
        if (s.includes("follow") || s.includes("pending")) {
            return <span className="badge-status badge-followup">In Follow-up</span>;
        }
        if (s.includes("demo")) {
            return <span className="badge-status badge-demo">Demo Scheduled</span>;
        }
        if (s.includes("convert") || s.includes("admi")) {
            return <span className="badge-status badge-converted">Converted</span>;
        }
        return <span className="badge-status badge-dead">{statusStr || "Open"}</span>;
    };
    return (<AdminLayout>
      <div className="enquiry-page">
        {/* Hero Header Banner */}
        <div className="enquiry-hero-header">
          <div>
            <h2 className="enquiry-hero-title">
              <Phone size={24}/> Enquiry Details
            </h2>
            <p className="enquiry-hero-subtitle">
              Track student inquiries, manage course interests, schedule follow-ups, and convert inquiries to admissions
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="button" className="btn-enquiry-hero-white" onClick={() => {
            setSelectedStatus("");
            setSelectedCourse("");
            setSearch("");
            setPage(1);
        }}>
              <FolderOpen size={14}/> Enquiries Directory
            </button>
            <button type="button" className="btn-enquiry-hero-ghost" onClick={handleOpenAddModal}>
              <Plus size={14}/> New Student Enquiry
            </button>
          </div>
        </div>

        {/* 5 KPI Metric Cards */}
        <div className="enquiry-metrics-grid">
          {/* Total Enquiries */}
          <div className="enquiry-kpi-card kpi-border-sky">
            <div>
              <div className="kpi-number">{stats.totalEnquiries}</div>
              <div className="kpi-label">TOTAL ENQUIRIES</div>
            </div>
            <div className="kpi-icon-right">
              <Inbox size={26}/>
            </div>
          </div>

          {/* Fresh Enquiries */}
          <div className="enquiry-kpi-card kpi-border-blue">
            <div>
              <div className="kpi-number">{stats.freshEnquiries}</div>
              <div className="kpi-label">FRESH ENQUIRIES</div>
            </div>
            <div className="kpi-icon-right">
              <Star size={26}/>
            </div>
          </div>

          {/* In Follow-up / Demo */}
          <div className="enquiry-kpi-card kpi-border-amber">
            <div>
              <div className="kpi-number">{stats.inFollowup}</div>
              <div className="kpi-label">IN FOLLOW-UP / DEMO</div>
            </div>
            <div className="kpi-icon-right">
              <MessageSquare size={26}/>
            </div>
          </div>

          {/* Converted Admissions */}
          <div className="enquiry-kpi-card kpi-border-green">
            <div>
              <div className="kpi-number">{stats.convertedAdmissions}</div>
              <div className="kpi-label">CONVERTED ADMISSIONS</div>
            </div>
            <div className="kpi-icon-right">
              <GraduationCap size={26}/>
            </div>
          </div>

          {/* Follow-up Today */}
          <div className="enquiry-kpi-card kpi-border-red">
            <div>
              <div className="kpi-number">{stats.followupToday}</div>
              <div className="kpi-label">FOLLOW-UP TODAY</div>
            </div>
            <div className="kpi-icon-right">
              <Bell size={26}/>
            </div>
          </div>
        </div>

        {/* Directory Card */}
        <div className="enquiry-directory-card">
          <div className="directory-header-row">
            <h3 className="directory-title">
              <FolderOpen size={18}/> Enquiries Directory
            </h3>
            <button type="button" className="btn-add-enquiry" onClick={handleOpenAddModal}>
              <Plus size={14}/> Add New Enquiry
            </button>
          </div>

          {/* Filter Bar */}
          <form onSubmit={handleSearch}>
            <div className="enquiry-filter-row">
              <input type="text" className="enquiry-input-ctrl" placeholder="Search Name, Phone, Email, Enq No..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)}/>

              <Select classNamePrefix="enquiry-select" options={statusFilterOptions} value={statusFilterOptions.find((opt) => opt.value === selectedStatus) || statusFilterOptions[0]} onChange={(opt) => {
            setSelectedStatus(opt ? opt.value : "");
            setPage(1);
        }} isSearchable={false} placeholder="-- All Enquiry Statuses --" styles={customSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>

              <Select classNamePrefix="enquiry-select" options={courseFilterOptions} value={courseFilterOptions.find((opt) => opt.value === selectedCourse) || courseFilterOptions[0]} onChange={(opt) => {
            setSelectedCourse(opt ? opt.value : "");
            setPage(1);
        }} isSearchable placeholder="-- All Courses --" styles={customSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>

              <button type="submit" className="btn-search-enq">
                <Search size={14}/> Search
              </button>

              <button type="button" className="btn-reset-enq" onClick={handleReset}>
                Reset
              </button>
            </div>
          </form>

          {/* Records & Bulk Action Options Bar */}
          <div className="records-bulk-bar" style={{ background: "#ffffff", padding: "10px 15px", borderRadius: "4px", border: "1px solid #d2d6de", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
            <div className="all-records-title" style={{ fontWeight: "bold", fontSize: "14px" }}>
              All Records : {total}
            </div>
            {selectedIds.length > 0 && (<div className="bulk-options-group" style={{ display: "flex", gap: "10px" }}>
                <button type="button" className="btn-bulk-delete" onClick={handleBulkDelete}>
                  Delete ({selectedIds.length})
                </button>
                <button type="button" className="btn-bulk-active" onClick={() => handleBulkStatus("Active")}>
                  <span className="dot-green"></span> Active
                </button>
                <button type="button" className="btn-bulk-inactive" onClick={() => handleBulkStatus("Inactive")}>
                  <span className="dot-red"></span> Inactive
                </button>
              </div>)}
          </div>

          {/* Enquiries Data Table */}
          <div className="enquiry-table-wrap">
            <table className="enquiry-table">
              <thead>
                <tr>
                  <th style={{ width: "35px", textAlign: "center" }}>
                    <input type="checkbox" checked={enquiries.length > 0 && selectedIds.length === enquiries.length} onChange={handleSelectAll} style={{ cursor: "pointer" }}/>
                  </th>
                  <th>ENQUIRY NO</th>
                  <th>STUDENT &amp; CONTACT INFO</th>
                  <th>COURSE &amp; CENTER</th>
                  <th>SOURCE / COUNSELOR</th>
                  <th>NEXT FOLLOW-UP</th>
                  <th>STATUS</th>
                  <th style={{ textAlign: "center", width: "120px" }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (<tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                      Loading enquiry records from database...
                    </td>
                  </tr>) : enquiries.length === 0 ? (<tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: "40px", color: "#64748b", fontWeight: 600 }}>
                      No enquiry records found.
                    </td>
                  </tr>) : (enquiries.map((enq) => {
            const enqCode = enq.enquiry_no || `ENQ${enq.ID}`;
            const followDate = enq.followup_date ? enq.followup_date.slice(0, 10) : "-";
            return (<tr key={enq.ID}>
                        <td style={{ textAlign: "center" }}>
                          <input type="checkbox" checked={selectedIds.includes(enq.ID)} onChange={() => handleToggleSelect(enq.ID)} style={{ cursor: "pointer" }}/>
                        </td>
                        <td style={{ fontWeight: 700, color: "#1e293b", whiteSpace: "nowrap" }}>
                          {enqCode}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#1e3a8a", marginBottom: "2px" }}>
                            {enq.name || "Student"}
                          </div>
                          <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                            <span><Phone size={11} style={{ display: "inline" }}/> {enq.contact || "-"}</span>
                            {enq.email && <span><Mail size={11} style={{ display: "inline" }}/> {enq.email}</span>}
                            {enq.city && <span><MapPin size={11} style={{ display: "inline" }}/> {enq.city}</span>}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: "#0073b7" }}>
                            {enq.course || "General"}
                          </div>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>
                            {enq.center_name || enq.city || "Center"}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>
                            {enq.source || "Website"}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: "12px", fontWeight: 600, color: "#1e293b", display: "flex", alignItems: "center", gap: "4px" }}>
                            <Calendar size={12} style={{ color: "#64748b" }}/> {followDate}
                          </div>
                          {enq.priority && (<span className={enq.priority.toLowerCase().includes("high") ? "badge-priority-high" : "badge-priority-med"}>
                              {enq.priority}
                            </span>)}
                        </td>
                        <td>
                          {getStatusBadge(enq.enquiry_status)}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div className="enq-action-btns" style={{ justifyContent: "center" }}>
                            <button type="button" className="btn-enq-act" title="Edit Enquiry" onClick={() => handleOpenEditModal(enq)}>
                              <Edit2 size={13}/>
                            </button>
                            <button type="button" className="btn-enq-act" title="Convert to Admission" style={{ color: "#16a34a" }} onClick={() => handleConvertToAdmission(enq)}>
                              <UserPlus size={13}/>
                            </button>
                            <button type="button" className="btn-enq-act del" title="Delete Enquiry" onClick={() => handleDeleteEnquiry(enq.ID)}>
                              <Trash2 size={13}/>
                            </button>
                          </div>
                        </td>
                      </tr>);
        }))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ADD / EDIT ENQUIRY MODAL */}
        {showModal && (<div className="enq-modal-overlay">
            <div className="enq-modal-box">
              <div className="enq-modal-header">
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>
                  {editingEnquiry ? "Edit Student Enquiry" : "New Student Enquiry"}
                </h3>
                <button type="button" style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }} onClick={() => setShowModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveEnquiry}>
                <div className="enq-modal-body">
                  <div className="enq-form-grid">
                    <div className="enq-form-group">
                      <label>Student Name *</label>
                      <input type="text" className="enquiry-input-ctrl" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Full Name"/>
                    </div>
                    <div className="enq-form-group">
                      <label>Father's Name</label>
                      <input type="text" className="enquiry-input-ctrl" value={formFatherName} onChange={(e) => setFormFatherName(e.target.value)} placeholder="Parent / Guardian Name"/>
                    </div>
                  </div>

                  <div className="enq-form-grid">
                    <div className="enq-form-group">
                      <label>Mobile Contact *</label>
                      <input type="text" className="enquiry-input-ctrl" required value={formContact} onChange={(e) => setFormContact(e.target.value)} placeholder="10-digit Phone No"/>
                    </div>
                    <div className="enq-form-group">
                      <label>Email Address</label>
                      <input type="email" className="enquiry-input-ctrl" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="email@domain.com"/>
                    </div>
                  </div>

                  <div className="enq-form-grid">
                    <div className="enq-form-group">
                      <label>Interested Course</label>
                      <Select classNamePrefix="enquiry-modal-select" options={courseModalOptions} value={courseModalOptions.find((opt) => opt.value === formCourse) || (formCourse ? { value: formCourse, label: formCourse } : null)} onChange={(opt) => {
                setFormCourse(opt ? opt.value : "");
            }} isSearchable isClearable placeholder="-- Select Course --" styles={customSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                    <div className="enq-form-group">
                      <label>Center / Branch</label>
                      <input type="text" className="enquiry-input-ctrl" value={formCity} onChange={(e) => setFormCity(e.target.value)} placeholder="Branch / City Location"/>
                    </div>
                  </div>

                  <div className="enq-form-grid">
                    <div className="enq-form-group">
                      <label>Lead Source</label>
                      <Select classNamePrefix="enquiry-modal-select" options={leadSourceOptions} value={leadSourceOptions.find((opt) => opt.value === formSource) || { value: formSource, label: formSource }} onChange={(opt) => {
                setFormSource(opt ? opt.value : "Website");
            }} isSearchable styles={customSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                    <div className="enq-form-group">
                      <label>Status</label>
                      <Select classNamePrefix="enquiry-modal-select" options={modalStatusOptions} value={modalStatusOptions.find((opt) => opt.value === formStatus) || { value: formStatus, label: formStatus }} onChange={(opt) => {
                setFormStatus(opt ? opt.value : "Fresh");
            }} isSearchable styles={customSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                  </div>

                  <div className="enq-form-grid">
                    <div className="enq-form-group">
                      <label>Priority</label>
                      <Select classNamePrefix="enquiry-modal-select" options={priorityOptions} value={priorityOptions.find((opt) => opt.value === formPriority) || { value: formPriority, label: formPriority }} onChange={(opt) => {
                setFormPriority(opt ? opt.value : "High");
            }} isSearchable styles={customSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                    <div className="enq-form-group">
                      <label>Next Follow-up Date</label>
                      <CustomDatePicker value={formFollowupDate} onChange={(val) => setFormFollowupDate(val)} placeholder="DD-MM-YYYY"/>
                    </div>
                  </div>

                  <div className="enq-form-group">
                    <label>Remarks / Discussion Notes</label>
                    <textarea rows={3} className="enquiry-input-ctrl" style={{ height: "auto", resize: "vertical", paddingTop: "8px" }} value={formRemarks} onChange={(e) => setFormRemarks(e.target.value)} placeholder="Enter student interaction details..."/>
                  </div>
                </div>

                <div className="enq-modal-footer">
                  <button type="button" style={{ background: "#fff", border: "1px solid #cbd5e1", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }} onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" style={{ background: "#1e3a8a", color: "#fff", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }} disabled={saving}>
                    {saving ? "Saving..." : editingEnquiry ? "Update Enquiry" : "Create Enquiry"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default EnquiriesPage;
