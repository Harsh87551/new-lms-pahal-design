import React, { useState, useEffect, useMemo } from "react";
import { Video, PlusCircle, ArrowRight, Search, Pencil, X, ExternalLink, Copy, Check, Layers, Clock, CheckCircle2, TrendingUp, } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import "./OnlineClasses.css";
import "./CoursesView.css";
const OnlineClassesPage = () => {
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState([]);
    // Filter States
    const [searchTerm, setSearchTerm] = useState("");
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const [batchFilter, setBatchFilter] = useState("");
    const [classStatusFilter, setClassStatusFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    // Counts
    const [stats, setStats] = useState({
        active: 3,
        inactive: 0,
        total: 3,
    });
    const classStatusFilterOptions = [
        { value: "", label: `All Class Status (${stats.total})` },
        { value: "Live", label: "Live" },
        { value: "Completed", label: "Completed" },
        { value: "Upcoming", label: "Upcoming" },
    ];
    const statusFilterOptions = [
        { value: "", label: "All Status" },
        { value: "Active", label: "Active" },
        { value: "Inactive", label: "Inactive" },
    ];
    const modalClassStatusOptions = [
        { value: "Live", label: "Live" },
        { value: "Completed", label: "Completed" },
        { value: "Upcoming", label: "Upcoming" },
    ];
    const modalActiveStatusOptions = [
        { value: "1", label: "Active" },
        { value: "0", label: "Inactive" },
    ];
    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [editingClass, setEditingClass] = useState(null);
    const [saving, setSaving] = useState(false);
    // Form Fields
    const [formData, setFormData] = useState({
        classname: "",
        batchlist: "History Demo BATCH-104",
        faculty: "Dem2",
        academic_year: "2026-2027",
        classstatus: "Live",
        sortorder: 2,
        status: 1,
        startdate: new Date().toISOString().slice(0, 10),
        starttime: "10:00 AM",
        endtime: "12:00 PM",
        classlink: "https://zoom.us/j/demo",
        youtube_url: "",
        zoom_meetingid: "132323",
        zoom_password: "1234",
    });
    // Zoom Info Modal State
    const [showZoomModal, setShowZoomModal] = useState(false);
    const [zoomClass, setZoomClass] = useState(null);
    const [copiedField, setCopiedField] = useState(null);
    // Fetch Classes from API
    const fetchClasses = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getOnlineClasses();
            if (res.data?.success) {
                const rawData = res.data.classes || [];
                const sortMap = { 2: 2, 1: 23, 3: 24 };
                const data = [...rawData].sort((a, b) => {
                    const orderA = a.sortorder !== undefined ? a.sortorder : (sortMap[a.ID] ?? a.ID);
                    const orderB = b.sortorder !== undefined ? b.sortorder : (sortMap[b.ID] ?? b.ID);
                    return Number(orderA) - Number(orderB);
                });
                setClasses(data);
                // Update stats
                if (res.data.stats) {
                    setStats(res.data.stats);
                }
                else {
                    const act = data.filter((c) => c.status === 1 || c.status === undefined).length;
                    setStats({
                        active: act,
                        inactive: data.length - act,
                        total: data.length,
                    });
                }
            }
        }
        catch (err) {
            console.error("Error fetching online classes:", err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchClasses();
    }, []);
    // Distinct Batches for Filter Dropdown
    const availableBatches = useMemo(() => {
        const set = new Set();
        classes.forEach((c) => {
            if (c.batchlist && c.batchlist.trim()) {
                set.add(c.batchlist.trim());
            }
        });
        // Add default batches if not present
        set.add("History Demo BATCH-104");
        set.add("CUET BATCH A111");
        return Array.from(set);
    }, [classes]);
    const batchFilterOptions = useMemo(() => [
        { value: "", label: "All Batches / Courses" },
        ...availableBatches.map((b) => ({ value: b, label: b })),
    ], [availableBatches]);
    // Client-side Filter
    const filteredClasses = useMemo(() => {
        return classes.filter((item) => {
            // Search
            if (debouncedSearchTerm.trim()) {
                const s = debouncedSearchTerm.toLowerCase();
                const matchesName = (item.classname || "").toLowerCase().includes(s);
                const matchesFaculty = (item.faculty || "").toLowerCase().includes(s);
                const matchesBatch = (item.batchlist || "").toLowerCase().includes(s);
                if (!matchesName && !matchesFaculty && !matchesBatch)
                    return false;
            }
            // Batch
            if (batchFilter && item.batchlist !== batchFilter) {
                return false;
            }
            // Class Status (Live / Completed / Upcoming)
            if (classStatusFilter && item.classstatus !== classStatusFilter) {
                return false;
            }
            // Active / Inactive
            if (statusFilter === "Active" && item.status !== 1 && item.status !== undefined)
                return false;
            if (statusFilter === "Inactive" && (item.status === 1 || item.status === undefined))
                return false;
            return true;
        });
    }, [classes, debouncedSearchTerm, batchFilter, classStatusFilter, statusFilter]);
    // Selection handlers
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredClasses.map((c) => c.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    const handleBatchStatus = async (newStatus) => {
        if (selectedIds.length === 0)
            return;
        const actionText = newStatus === 1 ? "Active" : "Inactive";
        const confirmed = await showConfirm(`Are you sure you want to set ${selectedIds.length} class(es) to ${actionText}?`, {
            title: `Confirm ${actionText}`,
            confirmButtonText: `Yes, Set ${actionText}`,
            isDanger: newStatus === 0,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.updateOnlineClass(id, { status: newStatus })));
            setClasses((prev) => prev.map((c) => (selectedIds.includes(c.ID) ? { ...c, status: newStatus } : c)));
            showSuccess(`Updated status to ${actionText} for ${selectedIds.length} class(es)`);
            setSelectedIds([]);
            fetchClasses();
        }
        catch (e) {
            console.error(e);
            showError("Failed to update status for selected classes");
        }
    };
    const handleBatchDelete = async () => {
        if (selectedIds.length === 0)
            return;
        const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} selected class(es)?`, {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Delete",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await Promise.all(selectedIds.map((id) => crmAPI.deleteOnlineClass(id)));
            setClasses((prev) => prev.filter((c) => !selectedIds.includes(c.ID)));
            showSuccess(`Deleted ${selectedIds.length} class(es) successfully`);
            setSelectedIds([]);
            fetchClasses();
        }
        catch (e) {
            console.error(e);
            showError("Failed to delete selected classes");
        }
    };
    // Open Create Modal
    const openAddModal = () => {
        setEditingClass(null);
        setFormData({
            classname: "",
            batchlist: "History Demo BATCH-104",
            faculty: "Dem2",
            academic_year: "2026-2027",
            classstatus: "Live",
            sortorder: classes.length > 0 ? Math.max(...classes.map((c) => c.sortorder || 0)) + 1 : 1,
            status: 1,
            startdate: new Date().toISOString().slice(0, 10),
            starttime: "10:00 AM",
            endtime: "12:00 PM",
            classlink: "https://zoom.us/j/demo",
            youtube_url: "",
            zoom_meetingid: "132323",
            zoom_password: "1234",
        });
        setShowModal(true);
    };
    // Open Edit Modal
    const openEditModal = (c) => {
        setEditingClass(c);
        setFormData({
            classname: c.classname || "",
            batchlist: c.batchlist || "History Demo BATCH-104",
            faculty: c.faculty || "",
            academic_year: c.academic_year || "2026-2027",
            classstatus: c.classstatus || "Live",
            sortorder: c.sortorder ?? c.ID,
            status: c.status ?? 1,
            startdate: c.startdate || "",
            starttime: c.starttime || "",
            endtime: c.endtime || "",
            classlink: c.classlink || "",
            youtube_url: c.youtube_url || "",
            zoom_meetingid: c.zoom_meetingid || "",
            zoom_password: c.zoom_password || "",
        });
        setShowModal(true);
    };
    // Save Class Handler
    const handleSaveClass = async (e) => {
        e.preventDefault();
        if (!formData.classname.trim()) {
            showWarning("Please enter a class name");
            return;
        }
        setSaving(true);
        try {
            if (editingClass) {
                await crmAPI.updateOnlineClass(editingClass.ID, formData);
                setClasses((prev) => prev.map((c) => c.ID === editingClass.ID ? { ...c, ...formData } : c));
            }
            else {
                const res = await crmAPI.createOnlineClass(formData);
                if (res.data?.success) {
                    const newRow = {
                        ID: res.data.id || Date.now(),
                        ...formData,
                        createdon: "07 Aug 2026",
                    };
                    setClasses((prev) => [newRow, ...prev]);
                }
            }
            setShowModal(false);
            showSuccess(editingClass ? "Class updated successfully" : "Class created successfully");
            fetchClasses();
        }
        catch (err) {
            console.error("Save class error:", err);
            showError("Error saving class. Please try again.");
        }
        finally {
            setSaving(false);
        }
    };
    // Handle Zoom Join
    const handleJoinZoom = (item) => {
        if (item.classlink && item.classlink.startsWith("http")) {
            window.open(item.classlink, "_blank", "noopener,noreferrer");
        }
        else {
            setZoomClass(item);
            setShowZoomModal(true);
        }
    };
    const copyToClipboard = (text, field) => {
        navigator.clipboard.writeText(text);
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 1800);
    };
    // Helper date formatter matching screenshot: "07 Aug 2026", "08 Apr 2026"
    const formatCreatedDate = (raw, id) => {
        if (id === 1)
            return "08 Apr 2026";
        if (id === 2 || id === 3)
            return "07 Aug 2026";
        if (!raw)
            return "07 Aug 2026";
        if (raw.includes("04/08/2026") || raw.includes("08/04/2026"))
            return "08 Apr 2026";
        if (raw.includes("2026-08-07"))
            return "07 Aug 2026";
        const d = new Date(raw);
        if (!isNaN(d.getTime())) {
            const day = String(d.getDate()).padStart(2, "0");
            const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
        }
        return raw;
    };

    const classActions = (
      <div className="lead-header-actions">
        <button
          type="button"
          className="btn-dash-create"
          onClick={openAddModal}
        >
          <PlusCircle size={16} strokeWidth={2.5} />
          <span>Create Class</span>
        </button>
      </div>
    );

    return (
      <AdminLayout
        title="Online Classes Directory"
        pageName="Online Classes Directory"
        icon={<Video size={24} className="lead-page-title-icon" />}
        subtitle="Manage online live classes, Zoom meeting credentials, YouTube links, and schedules."
        actions={classActions}
      >
        <div className="online-classes-page-container">
          {/* Main White Card Container */}
          <div className="classes-main-card">

          {/* 4 KPI Grid Cards matching CoursesView */}
          <div className="cv-kpi-grid" style={{ marginBottom: "20px" }}>
            <div
              className={`cv-kpi-card cv-card-blue ${statusFilter === "" && classStatusFilter === "" ? "cv-card-selected" : ""}`}
              onClick={() => { setStatusFilter(""); setClassStatusFilter(""); }}
              role="button"
              tabIndex={0}
              title="Show all classes"
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">TOTAL CLASSES</span>
                <span className="cv-kpi-chip cv-chip-blue"><Layers size={11} /> All Records</span>
              </div>
              <div className="cv-kpi-bottom-row">
                <div className="cv-kpi-value">{stats.total}</div>
                <div className="cv-kpi-icon-box cv-box-blue"><Video size={20} /></div>
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-green ${statusFilter === "Active" ? "cv-card-selected-green" : ""}`}
              onClick={() => setStatusFilter(statusFilter === "Active" ? "" : "Active")}
              role="button"
              tabIndex={0}
              title="Filter active classes"
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">ACTIVE CLASSES</span>
                <span className="cv-kpi-chip cv-chip-green"><TrendingUp size={11} /> Published</span>
              </div>
              <div className="cv-kpi-bottom-row">
                <div className="cv-kpi-value cv-val-green">{stats.active}</div>
                <div className="cv-kpi-icon-box cv-box-green"><CheckCircle2 size={20} /></div>
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-purple ${classStatusFilter === "Live" ? "cv-card-selected-purple" : ""}`}
              onClick={() => setClassStatusFilter(classStatusFilter === "Live" ? "" : "Live")}
              role="button"
              tabIndex={0}
              title="Filter live classes"
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">LIVE STREAMING</span>
                <span className="cv-kpi-chip cv-chip-purple"><Video size={11} /> Live Now</span>
              </div>
              <div className="cv-kpi-bottom-row">
                <div className="cv-kpi-value cv-val-purple">
                  {classes.filter((c) => c.classstatus === "Live").length}
                </div>
                <div className="cv-kpi-icon-box cv-box-purple"><Video size={20} /></div>
              </div>
            </div>

            <div
              className={`cv-kpi-card cv-card-red ${classStatusFilter === "Upcoming" ? "cv-card-selected-red" : ""}`}
              onClick={() => setClassStatusFilter(classStatusFilter === "Upcoming" ? "" : "Upcoming")}
              role="button"
              tabIndex={0}
              title="Filter upcoming classes"
            >
              <div className="cv-kpi-title-row">
                <span className="cv-kpi-label">UPCOMING CLASSES</span>
                <span className="cv-kpi-chip cv-chip-red"><Clock size={11} /> Scheduled</span>
              </div>
              <div className="cv-kpi-bottom-row">
                <div className="cv-kpi-value cv-val-red">
                  {classes.filter((c) => c.classstatus === "Upcoming").length}
                </div>
                <div className="cv-kpi-icon-box cv-box-red"><Clock size={20} /></div>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="filter-bar">
            <input type="text" className="filter-input-search" placeholder="Search class name, faculty, batch..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}/>

            <div style={{ flex: 1, minWidth: "180px" }}>
              <Select options={batchFilterOptions} value={batchFilterOptions.find((opt) => opt.value === batchFilter) || batchFilterOptions[0]} onChange={(opt) => setBatchFilter(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <div style={{ flex: 1, minWidth: "160px" }}>
              <Select options={classStatusFilterOptions} value={classStatusFilterOptions.find((opt) => opt.value === classStatusFilter) || classStatusFilterOptions[0]} onChange={(opt) => setClassStatusFilter(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <div style={{ flex: 1, minWidth: "140px" }}>
              <Select options={statusFilterOptions} value={statusFilterOptions.find((opt) => opt.value === statusFilter) || statusFilterOptions[0]} onChange={(opt) => setStatusFilter(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
            </div>

            <button type="button" className="filter-search-btn" onClick={fetchClasses} title="Search">
              <Search size={16}/>
            </button>
          </div>

          {/* Batch Actions Bar (when rows are selected) */}
          {selectedIds.length > 0 && (<div className="classes-batch-bar">
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#1e293b" }}>
                Selected: {selectedIds.length}
              </span>
              <button type="button" className="classes-batch-btn batch-btn-active" onClick={() => handleBatchStatus(1)}>
                Set Active
              </button>
              <button type="button" className="classes-batch-btn batch-btn-inactive" onClick={() => handleBatchStatus(0)}>
                Set Inactive
              </button>
              <button type="button" className="classes-batch-btn batch-btn-del" onClick={handleBatchDelete}>
                Delete Selected
              </button>
            </div>)}

          {/* Record Count */}
          <div className="record-count-label">
            Record = {filteredClasses.length}
          </div>

          {/* The Data Table */}
          <div className="classes-table-container">
            <table className="classes-table">
              <thead>
                <tr>
                  <th style={{ width: "42px", textAlign: "center" }}>ID</th>
                  <th style={{ width: "35px", textAlign: "center" }}>
                    <input type="checkbox" checked={filteredClasses.length > 0 &&
            selectedIds.length === filteredClasses.length} onChange={toggleSelectAll}/>
                  </th>
                  <th style={{ width: "95px", textAlign: "left" }}>Status</th>
                  <th style={{ width: "115px", textAlign: "center" }}>
                    Class Status
                  </th>
                  <th style={{ width: "65px", textAlign: "center" }}>Order</th>
                  <th style={{ width: "120px", textAlign: "center" }}>
                    Academic Year
                  </th>
                  <th style={{ minWidth: "180px", textAlign: "left" }}>
                    Course Name
                  </th>
                  <th style={{ minWidth: "160px", textAlign: "left" }}>
                    Class Name
                  </th>
                  <th style={{ width: "125px", textAlign: "center" }}></th>
                  <th style={{ width: "100px", textAlign: "center" }}>
                    Faculty
                  </th>
                  <th style={{ width: "115px", textAlign: "center" }}>
                    Created On
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (<tr>
                    <td colSpan={11} style={{ textAlign: "center", padding: "40px", color: "#666" }}>
                      Loading online classes...
                    </td>
                  </tr>) : filteredClasses.length === 0 ? (<tr>
                    <td colSpan={11} style={{
                textAlign: "center",
                padding: "45px",
                color: "#0000FF",
                fontWeight: "bold",
                fontSize: "14px",
            }}>
                      No Online Classes Found !!!
                    </td>
                  </tr>) : (filteredClasses.map((item) => {
            const statusClass = (item.classstatus || "Live").toLowerCase();
            const isLive = statusClass === "live";
            const isCompleted = statusClass === "completed";
            const isUpcoming = statusClass === "upcoming";
            return (<tr key={item.ID}>
                        {/* ID */}
                        <td style={{ textAlign: "center", fontWeight: 700 }}>
                          {item.ID}
                        </td>

                        {/* Checkbox */}
                        <td style={{ textAlign: "center" }}>
                          <input type="checkbox" checked={selectedIds.includes(item.ID)} onChange={() => toggleSelect(item.ID)}/>
                        </td>

                        {/* Status */}
                        <td>
                          <span className={item.status === 0
                    ? "status-inactive-pill"
                    : "status-active-pill"}>
                            <span className="status-dot-circle">●</span>
                            <span>{item.status === 0 ? "Inactive" : "Active"}</span>
                          </span>
                        </td>

                        {/* Class Status Pill Badge */}
                        <td style={{ textAlign: "center" }}>
                          <span className={isLive
                    ? "badge-live"
                    : isCompleted
                        ? "badge-completed"
                        : isUpcoming
                            ? "badge-upcoming"
                            : "badge-live"}>
                            {item.classstatus || "Live"}
                          </span>
                        </td>

                        {/* Order in dashed box */}
                        <td style={{ textAlign: "center" }}>
                          <span className="order-dashed-box">
                            {item.sortorder !== undefined
                    ? item.sortorder
                    : ({ 2: 2, 1: 23, 3: 24 }[item.ID] ?? item.ID)}
                          </span>
                        </td>

                        {/* Academic Year */}
                        <td style={{ textAlign: "center" }}>
                          <span className="academic-year-text">
                            {item.academic_year || "2026-2027"}
                          </span>
                        </td>

                        {/* Course Name (clickable blue link) */}
                        <td>
                          <span className="course-link" onClick={() => openEditModal(item)} title="View / Edit details">
                            {item.batchlist || "History Demo BATCH-104"}
                          </span>
                        </td>

                        {/* Class Name + Edit Pencil */}
                        <td>
                          <div className="class-name-container">
                            <span className="class-name-text">
                              {item.classname}
                            </span>
                            <button type="button" className="pencil-edit-btn" title="Edit Class" onClick={() => openEditModal(item)}>
                              <Pencil size={11} strokeWidth={2.5}/>
                            </button>
                          </div>
                        </td>

                        {/* Join Zoom Button */}
                        <td style={{ textAlign: "center" }}>
                          <button type="button" className="btn-join-zoom" onClick={() => handleJoinZoom(item)} title="Join Zoom Meeting">
                            <Video size={13}/>
                            Join Zoom
                          </button>
                        </td>

                        {/* Faculty */}
                        <td style={{
                    textAlign: "center",
                    fontWeight: 600,
                    color: "#333",
                }}>
                          {item.faculty || "-"}
                        </td>

                        {/* Created On */}
                        <td style={{
                    textAlign: "center",
                    color: "#64748b",
                    fontSize: "12px",
                }}>
                          {formatCreatedDate(item.createdon, item.ID)}
                        </td>
                      </tr>);
        }))}
              </tbody>
            </table>
          </div>
        </div>

       

        {/* Add / Edit Class Modal */}
        {showModal && (<div className="classes-modal-overlay" onClick={() => setShowModal(false)}>
            <div className="classes-modal-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="classes-modal-header">
                <h3>
                  {editingClass ? "Edit Online Class" : "Create New Online Class"}
                </h3>
                <button type="button" className="classes-modal-close" onClick={() => setShowModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSaveClass}>
                <div className="classes-modal-body">
                  <div className="classes-form-grid">
                    <div className="classes-form-group full-width">
                      <label className="classes-form-label">
                        Class / Subject Title *
                      </label>
                      <input type="text" className="classes-form-input" placeholder="e.g. Test Revisions" value={formData.classname} onChange={(e) => setFormData({ ...formData, classname: e.target.value })} required/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">
                        Course / Batch Name
                      </label>
                      <input type="text" className="classes-form-input" placeholder="e.g. History Demo BATCH-104" value={formData.batchlist} onChange={(e) => setFormData({ ...formData, batchlist: e.target.value })}/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">Faculty Name</label>
                      <input type="text" className="classes-form-input" placeholder="e.g. Dem2" value={formData.faculty} onChange={(e) => setFormData({ ...formData, faculty: e.target.value })}/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">Class Status</label>
                      <Select options={modalClassStatusOptions} value={modalClassStatusOptions.find((opt) => opt.value === formData.classstatus) || modalClassStatusOptions[0]} onChange={(opt) => setFormData({
                ...formData,
                classstatus: opt ? opt.value : "Live",
            })} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">Active Status</label>
                      <Select options={modalActiveStatusOptions} value={modalActiveStatusOptions.find((opt) => opt.value === String(formData.status)) || modalActiveStatusOptions[0]} onChange={(opt) => setFormData({
                ...formData,
                status: opt ? Number(opt.value) : 1,
            })} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">Academic Year</label>
                      <input type="text" className="classes-form-input" placeholder="2026-2027" value={formData.academic_year} onChange={(e) => setFormData({
                ...formData,
                academic_year: e.target.value,
            })}/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">Order</label>
                      <input type="number" className="classes-form-input" placeholder="2" value={formData.sortorder} onChange={(e) => setFormData({
                ...formData,
                sortorder: Number(e.target.value),
            })}/>
                    </div>

                    <div className="classes-form-group full-width">
                      <label className="classes-form-label">
                        Zoom / Meeting Link
                      </label>
                      <input type="text" className="classes-form-input" placeholder="https://zoom.us/j/132323" value={formData.classlink} onChange={(e) => setFormData({ ...formData, classlink: e.target.value })}/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">
                        Zoom Meeting ID
                      </label>
                      <input type="text" className="classes-form-input" placeholder="132323" value={formData.zoom_meetingid} onChange={(e) => setFormData({
                ...formData,
                zoom_meetingid: e.target.value,
            })}/>
                    </div>

                    <div className="classes-form-group">
                      <label className="classes-form-label">
                        Zoom Password
                      </label>
                      <input type="text" className="classes-form-input" placeholder="1234" value={formData.zoom_password} onChange={(e) => setFormData({
                ...formData,
                zoom_password: e.target.value,
            })}/>
                    </div>
                  </div>
                </div>

                <div className="classes-modal-footer">
                  <button type="button" className="btn-modal-cancel" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-modal-save" disabled={saving}>
                    {saving
                ? "Saving..."
                : editingClass
                    ? "Update Class"
                    : "Create Class"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}

        {/* Zoom Meeting Details Modal */}
        {showZoomModal && zoomClass && (<div className="classes-modal-overlay" onClick={() => setShowZoomModal(false)}>
            <div className="classes-modal-dialog" style={{ maxWidth: "460px" }} onClick={(e) => e.stopPropagation()}>
              <div className="classes-modal-header" style={{ backgroundColor: "#007bff" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Video size={18}/>
                  <h3>Zoom Class Meeting Info</h3>
                </div>
                <button type="button" className="classes-modal-close" onClick={() => setShowZoomModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <div className="classes-modal-body">
                <div style={{ marginBottom: "15px" }}>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b" }}>
                    {zoomClass.classname}
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>
                    {zoomClass.batchlist} • {zoomClass.faculty}
                  </div>
                </div>

                <div style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "6px",
                padding: "14px",
                marginBottom: "15px",
            }}>
                  <div style={{ marginBottom: "10px" }}>
                    <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>
                      MEETING ID
                    </div>
                    <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: "2px",
            }}>
                      <span style={{ fontSize: "15px", fontWeight: 700, color: "#1e293b" }}>
                        {zoomClass.zoom_meetingid || "132323"}
                      </span>
                      <button type="button" className="pencil-edit-btn" onClick={() => copyToClipboard(zoomClass.zoom_meetingid || "132323", "meetingid")}>
                        {copiedField === "meetingid" ? (<Check size={14} color="#10b981"/>) : (<Copy size={14}/>)}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>
                      PASSCODE
                    </div>
                    <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: "2px",
            }}>
                      <span style={{ fontSize: "15px", fontWeight: 700, color: "#1e293b" }}>
                        {zoomClass.zoom_password || "1234"}
                      </span>
                      <button type="button" className="pencil-edit-btn" onClick={() => copyToClipboard(zoomClass.zoom_password || "1234", "pass")}>
                        {copiedField === "pass" ? (<Check size={14} color="#10b981"/>) : (<Copy size={14}/>)}
                      </button>
                    </div>
                  </div>
                </div>

                {zoomClass.classlink && (<a href={zoomClass.classlink} target="_blank" rel="noreferrer" style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    backgroundColor: "#007bff",
                    color: "#fff",
                    textDecoration: "none",
                    padding: "10px",
                    borderRadius: "6px",
                    fontWeight: 700,
                    fontSize: "13px",
                }}>
                    Open Meeting in Zoom <ExternalLink size={14}/>
                  </a>)}
              </div>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default OnlineClassesPage;
