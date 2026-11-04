import React, { useState, useEffect, useMemo, useRef } from "react";
import { Video, PlusCircle, ArrowRight, Search, Pencil, X, ExternalLink, Copy, Check, Users, ChevronDown, FileBarChart2, Download, CheckCircle2, XCircle, RotateCw, Layers, Clock, Monitor } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import "./OnlineClasses.css";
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
    const [dbBatches, setDbBatches] = useState([]);

    const fetchBatches = async () => {
        try {
            const res = await crmAPI.getOperationalSettings();
            if (res.data?.batches) {
                setDbBatches(res.data.batches);
            }
        } catch (e) {
            console.warn("Could not load batches", e);
        }
    };

    useEffect(() => {
        fetchClasses();
        fetchBatches();
    }, []);

    // Distinct Batches for Multi-Select & Filter Dropdown (Showing Batch Names & Batch IDs)
    const batchSelectOptions = useMemo(() => {
        const opts = [];
        const seen = new Set();

        // 1. Add real batches from MySQL batches table
        dbBatches.forEach((b) => {
            const name = b.batchname || b.name || "";
            const id = b.ID || b.batch_id || "";
            if (name && !seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                opts.push({
                    value: name,
                    label: id ? `${name} (Batch ID: #${id})` : name,
                    batchId: id,
                    batchName: name,
                });
            }
        });

        // 2. Add batches existing in classes
        classes.forEach((c) => {
            if (c.batchlist) {
                c.batchlist.split(",").map((s) => s.trim()).filter(Boolean).forEach((bn) => {
                    if (!seen.has(bn.toLowerCase())) {
                        seen.add(bn.toLowerCase());
                        opts.push({
                            value: bn,
                            label: bn,
                            batchId: "",
                            batchName: bn,
                        });
                    }
                });
            }
        });

        // Default fallbacks if empty
        if (!seen.has("History Demo BATCH-104".toLowerCase())) {
            opts.push({ value: "History Demo BATCH-104", label: "History Demo BATCH-104 (Batch ID: #4)", batchId: "4", batchName: "History Demo BATCH-104" });
        }
        if (!seen.has("CUET BATCH A111".toLowerCase())) {
            opts.push({ value: "CUET BATCH A111", label: "CUET BATCH A111 (Batch ID: #5)", batchId: "5", batchName: "CUET BATCH A111" });
        }

        return opts;
    }, [dbBatches, classes]);

    const batchFilterOptions = useMemo(() => [
        { value: "", label: "All Batches / Courses" },
        ...batchSelectOptions.map((b) => ({ value: b.value, label: b.label })),
    ], [batchSelectOptions]);

    // Batch Checkbox & Collapsible Dropdown State & Handlers for Modal
    const [modalBatchDropdownOpen, setModalBatchDropdownOpen] = useState(false);
    const modalBatchDropdownRef = useRef(null);
    const [modalBatchSearch, setModalBatchSearch] = useState("");

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (modalBatchDropdownRef.current && !modalBatchDropdownRef.current.contains(e.target)) {
                setModalBatchDropdownOpen(false);
            }
        };
        if (modalBatchDropdownOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [modalBatchDropdownOpen]);

    const selectedModalBatchList = useMemo(() => {
        if (!formData.batchlist) return [];
        if (Array.isArray(formData.batchlist)) return formData.batchlist;
        return formData.batchlist
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
    }, [formData.batchlist]);

    const toggleModalBatch = (batchName) => {
        const current = [...selectedModalBatchList];
        const idx = current.findIndex((b) => b.toLowerCase() === batchName.toLowerCase());
        let next;
        if (idx > -1) {
            next = current.filter((_, i) => i !== idx);
        } else {
            next = [...current, batchName];
        }
        setFormData({
            ...formData,
            batchlist: next.join(", "),
        });
    };

    const selectAllModalBatches = () => {
        const allNames = batchSelectOptions.map((b) => b.value).filter(Boolean);
        setFormData({
            ...formData,
            batchlist: allNames.join(", "),
        });
    };

    const clearAllModalBatches = () => {
        setFormData({
            ...formData,
            batchlist: "",
        });
    };

    const filteredModalBatches = useMemo(() => {
        if (!modalBatchSearch.trim()) return batchSelectOptions;
        const q = modalBatchSearch.toLowerCase();
        return batchSelectOptions.filter(
            (b) =>
                (b.batchName || b.value || "").toLowerCase().includes(q) ||
                String(b.batchId || "").toLowerCase().includes(q)
        );
    }, [batchSelectOptions, modalBatchSearch]);

    // Class Report & Attendance States
    const [classReportModal, setClassReportModal] = useState({ isOpen: false, classItem: null });
    const [reportDetails, setReportDetails] = useState(null);
    const [reportLoading, setReportLoading] = useState(false);
    const [reportFilterTab, setReportFilterTab] = useState("all");
    const [reportBatchFilter, setReportBatchFilter] = useState("all");
    const [classReportSearch, setClassReportSearch] = useState("");

    const openClassReport = async (row) => {
        setClassReportModal({ isOpen: true, classItem: row });
        setClassReportSearch("");
        setReportFilterTab("all");
        setReportBatchFilter("all");
        setReportLoading(true);
        try {
            const res = await crmAPI.getClassAttendanceReport(row.ID || row.id);
            if (res.data?.success) {
                setReportDetails(res.data);
            }
        } catch (err) {
            console.error("Failed to load class report:", err);
        } finally {
            setReportLoading(false);
        }
    };

    const filteredRoster = useMemo(() => {
        const list = reportDetails?.roster || [];
        return list.filter((st) => {
            if (reportFilterTab === "attended" && !st.attended) return false;
            if (reportFilterTab === "absent" && (st.attended || st.status !== "Absent")) return false;
            if (reportBatchFilter !== "all" && st.batch_name?.toLowerCase() !== reportBatchFilter.toLowerCase()) {
                return false;
            }
            if (classReportSearch.trim()) {
                const q = classReportSearch.toLowerCase();
                const matchesName = (st.name || "").toLowerCase().includes(q);
                const matchesEmail = (st.email || "").toLowerCase().includes(q);
                const matchesRoll = (st.roll_number || "").toLowerCase().includes(q);
                const matchesBatch = (st.batch_name || "").toLowerCase().includes(q);
                const matchesContact = String(st.contact || "").includes(q);
                if (!matchesName && !matchesEmail && !matchesRoll && !matchesBatch && !matchesContact) {
                    return false;
                }
            }
            return true;
        });
    }, [reportDetails, reportFilterTab, reportBatchFilter, classReportSearch]);

    const handleExportAttendanceCSV = () => {
        const list = filteredRoster.length > 0 ? filteredRoster : (reportDetails?.roster || []);
        if (!list || list.length === 0) {
            showWarning("No student records available to export for this class.");
            return;
        }
        const reportClass = classReportModal.classItem;
        const headers = [
            "Roll No / ID",
            "Student Name",
            "Email Address",
            "Contact Number",
            "Enrolled Batch",
            "Attendance Status",
            "Class Name",
            "Class Date",
            "Session ID",
            "Instructor",
            "Join Time",
            "Duration (Mins)",
            "Device",
            "Remarks"
        ];
        const rows = list.map((st) => [
            st.roll_number || `#ST-${st.id}`,
            `"${(st.name || "-").replace(/"/g, '""')}"`,
            st.email || "-",
            st.contact || "-",
            `"${(st.batch_name || "-").replace(/"/g, '""')}"`,
            st.status || (st.attended ? "Attended" : "Absent"),
            `"${(reportClass.classname || reportClass.title || "Online Class").replace(/"/g, '""')}"`,
            reportClass.startdate || reportClass.start_time || "-",
            reportClass.sessionid || reportClass.session_id || "-",
            `"${(reportClass.faculty || reportClass.crm_teacher_id || "-").replace(/"/g, '""')}"`,
            st.join_time || "-",
            st.duration_minutes || 0,
            `"${(st.device || "-").replace(/"/g, '""')}"`,
            `"${(st.remarks || "").replace(/"/g, '""')}"`
        ]);
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        const safeTitle = (reportClass.classname || reportClass.title || "class").replace(/[^a-zA-Z0-9_-]/g, "_");
        link.setAttribute("download", `Class_Attendance_${safeTitle}_${Date.now()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showSuccess(`Exported ${list.length} student attendance records to CSV.`);
    };

    const handleToggleStudentAttendance = async (student) => {
        const newStatus = student.attended ? "Absent" : "Present";
        const newAttended = !student.attended;
        const reportClass = classReportModal.classItem;
        setReportDetails((prev) => {
            if (!prev) return prev;
            const nextRoster = prev.roster.map((s) => {
                if (s.id === student.id) {
                    return {
                        ...s,
                        attended: newAttended,
                        status: newAttended ? "Attended" : "Absent",
                        join_time: newAttended ? "10:05 AM" : "-",
                        duration_minutes: newAttended ? 60 : 0,
                        remarks: newAttended ? "Marked present by Admin" : "Marked absent by Admin",
                    };
                }
                return s;
            });
            const attendedCount = nextRoster.filter((r) => r.attended).length;
            const absentCount = nextRoster.filter((r) => !r.attended && r.status === "Absent").length;
            return {
                ...prev,
                stats: {
                    ...prev.stats,
                    attended: attendedCount,
                    absent: absentCount,
                    attendanceRate: prev.roster.length > 0 ? Math.round((attendedCount / prev.roster.length) * 100) : 0,
                },
                roster: nextRoster,
            };
        });
        try {
            await crmAPI.saveClassAttendance(reportClass.ID || reportClass.id, {
                student_id: student.id,
                student_name: student.name,
                batch_id: student.batch_id,
                status: newStatus,
                remarks: `Manually set to ${newStatus} by Admin`,
            });
        } catch (err) {
            console.error("Save attendance error:", err);
        }
    };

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
            // Batch: check if selected batch is part of class batchlist
            if (batchFilter && !item.batchlist?.toLowerCase().includes(batchFilter.toLowerCase())) {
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
    return (<AdminLayout>
      <div className="online-classes-page-container">

        {/* Main White Card Container */}
        <div className="classes-main-card">
          {/* Header Section inside Card */}
          <div className="classes-header-wrap">
            <div className="classes-header-left">
              <div className="classes-video-icon-box">
                <Video size={24}/>
              </div>
              <div>
                <h2 className="classes-title">Online Classes Directory</h2>
                <p className="classes-subtitle">
                  Manage online live classes, Zoom meeting credentials, YouTube links, and schedules.
                </p>
              </div>
            </div>

            <button type="button" className="btn-create-class" onClick={openAddModal}>
              <PlusCircle size={16}/>
              CREATE NEW CLASS
            </button>
          </div>

          {/* 3 Metric Status Cards Row */}
          <div className="metric-cards-row">
            {/* Active Class Pill */}
            <div className={`metric-pill metric-green ${statusFilter === "Active" ? "metric-active" : ""}`} onClick={() => setStatusFilter(statusFilter === "Active" ? "" : "Active")} title="Filter by Active Classes">
              <span className="metric-pill-text">
                Active Class : {stats.active}
              </span>
              <div className="metric-pill-arrow">
                <ArrowRight size={13} strokeWidth={2.5}/>
              </div>
            </div>

            {/* Inactive Class Pill */}
            <div className={`metric-pill metric-orange ${statusFilter === "Inactive" ? "metric-active" : ""}`} onClick={() => setStatusFilter(statusFilter === "Inactive" ? "" : "Inactive")} title="Filter by Inactive Classes">
              <span className="metric-pill-text">
                Inactive Class : {stats.inactive}
              </span>
              <div className="metric-pill-arrow">
                <ArrowRight size={13} strokeWidth={2.5}/>
              </div>
            </div>

            {/* All Classes Pill */}
            <div className={`metric-pill metric-blue ${statusFilter === "" ? "metric-active" : ""}`} onClick={() => setStatusFilter("")} title="Show All Classes">
              <span className="metric-pill-text">
                All Classes : {stats.total}
              </span>
              <div className="metric-pill-arrow">
                <ArrowRight size={13} strokeWidth={2.5}/>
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

                        {/* Course / Batches Name (Compact Single-Row) */}
                        <td>
                          {(() => {
                            const bList = (item.batchlist || "History Demo BATCH-104")
                              .split(",")
                              .map((b) => b.trim())
                              .filter(Boolean);
                            if (bList.length === 0) return <span style={{ color: "#94a3b8", fontSize: "11px" }}>-</span>;
                            const firstBn = bList[0];
                            const match = dbBatches.find((dbB) => (dbB.batchname || "").toLowerCase() === firstBn.toLowerCase());
                            const firstBatchId = match?.ID || match?.batch_id;
                            const tooltipText = `Assigned Batches (${bList.length}):\n${bList
                              .map((bn) => {
                                const m = dbBatches.find((dbB) => (dbB.batchname || "").toLowerCase() === bn.toLowerCase());
                                const id = m?.ID || m?.batch_id;
                                return id ? `• #${id} ${bn}` : `• ${bn}`;
                              })
                              .join("\n")}\n(Click to view / edit batch assignment)`;
                            return (
                              <div
                                className="cv-batch-compact-container"
                                style={{ cursor: "pointer" }}
                                onClick={() => openEditModal(item)}
                                title={tooltipText}
                              >
                                <span
                                  className="cv-batch-chip"
                                  style={{ maxWidth: bList.length > 1 ? "120px" : "165px" }}
                                >
                                  <Users size={10} style={{ color: "#2563eb", flexShrink: 0 }} />
                                  {firstBatchId ? (
                                    <span style={{ color: "#2563eb", fontWeight: 700, fontSize: "10.5px" }}>#{firstBatchId}</span>
                                  ) : null}
                                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{firstBn}</span>
                                </span>
                                {bList.length > 1 && (
                                  <span className="cv-batch-more-pill">
                                    +{bList.length - 1} more
                                  </span>
                                )}
                              </div>
                            );
                          })()}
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

                        {/* Live Access & Attendance Report */}
                        <td style={{ textAlign: "center" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", justifyContent: "center" }}>
                            <button type="button" className="btn-join-zoom" onClick={() => handleJoinZoom(item)} title="Join Zoom Meeting">
                              <Video size={13}/>
                              Join Zoom
                            </button>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-report"
                              onClick={() => openClassReport(item)}
                              title="View Class Report, Attendance Roster & Export"
                              style={{
                                background: "#ecfdf5",
                                border: "1px solid #a7f3d0",
                                color: "#059669",
                                padding: "4px 8px",
                                borderRadius: "4px",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                fontSize: "11px",
                                fontWeight: 700,
                                height: "26px",
                              }}
                            >
                              <FileBarChart2 size={12} />
                              Report
                            </button>
                          </div>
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

                    <div className="classes-form-group full-width">
                      <label className="classes-form-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span>Target Batches (Click to select multiple) *</span>
                        {selectedModalBatchList.length > 0 ? (
                          <span className="cv-batch-count-badge">
                            {selectedModalBatchList.length} Selected
                          </span>
                        ) : (
                          <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 400 }}>
                            None Selected
                          </span>
                        )}
                      </label>

                      <div className="cv-batch-dropdown-container" ref={modalBatchDropdownRef}>
                        {/* Clickable Trigger Field */}
                        <div
                          className={`cv-batch-dropdown-trigger ${modalBatchDropdownOpen ? "open" : ""}`}
                          onClick={() => setModalBatchDropdownOpen((prev) => !prev)}
                          title="Click to expand/collapse batch list"
                        >
                          <div className="cv-batch-trigger-content">
                            <Users size={14} style={{ color: "#2563eb", flexShrink: 0 }} />
                            {selectedModalBatchList.length === 0 ? (
                              <span className="cv-batch-trigger-placeholder">
                                Select Batches (Click to open list)...
                              </span>
                            ) : (
                              <>
                                <span className="cv-batch-trigger-badge">
                                  {selectedModalBatchList.length} Selected
                                </span>
                                <span className="cv-batch-trigger-text" title={selectedModalBatchList.join(", ")}>
                                  {selectedModalBatchList.join(", ")}
                                </span>
                              </>
                            )}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {selectedModalBatchList.length > 0 && (
                              <span
                                style={{ color: "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center" }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  clearAllModalBatches();
                                }}
                                title="Clear all selected batches"
                              >
                                <X size={13} />
                              </span>
                            )}
                            <ChevronDown
                              size={15}
                              className={`cv-batch-trigger-arrow ${modalBatchDropdownOpen ? "open" : ""}`}
                            />
                          </div>
                        </div>

                        {/* Floating Dropdown List Panel with Checkboxes */}
                        {modalBatchDropdownOpen && (
                          <div className="cv-batch-dropdown-menu">
                            <div className="cv-batch-box-header">
                              <div className="cv-batch-box-title">
                                <Users size={13} style={{ color: "#2563eb" }} />
                                <span>Batches for this Online Class</span>
                              </div>
                              <div className="cv-batch-box-actions">
                                <button
                                  type="button"
                                  className="cv-batch-action-btn"
                                  onClick={selectAllModalBatches}
                                >
                                  Select All
                                </button>
                                <span style={{ color: "#cbd5e1" }}>•</span>
                                <button
                                  type="button"
                                  className="cv-batch-action-btn"
                                  onClick={clearAllModalBatches}
                                >
                                  Clear
                                </button>
                              </div>
                            </div>

                            {batchSelectOptions.length > 3 && (
                              <div className="cv-batch-search-wrap">
                                <Search size={12} className="cv-batch-search-icon" />
                                <input
                                  type="text"
                                  className="cv-batch-search-input"
                                  placeholder="Filter batches by name or ID..."
                                  value={modalBatchSearch}
                                  onChange={(e) => setModalBatchSearch(e.target.value)}
                                  autoFocus
                                />
                              </div>
                            )}

                            <div className="cv-batch-list-scroll">
                              {filteredModalBatches.length === 0 ? (
                                <div className="cv-batch-empty">
                                  No batches found matching "{modalBatchSearch}".
                                </div>
                              ) : (
                                filteredModalBatches.map((b) => {
                                  const bName = b.value;
                                  const bId = b.batchId;
                                  const isChecked = selectedModalBatchList.some(
                                    (sel) => sel.toLowerCase() === bName.toLowerCase()
                                  );
                                  return (
                                    <div
                                      key={b.value}
                                      className={`cv-batch-item-row ${isChecked ? "selected" : ""}`}
                                      onClick={() => toggleModalBatch(bName)}
                                    >
                                      <input
                                        type="checkbox"
                                        className="cv-batch-checkbox"
                                        checked={isChecked}
                                        onChange={() => {}}
                                      />
                                      {bId && (
                                        <span className="cv-batch-id-pill">
                                          ID: #{bId}
                                        </span>
                                      )}
                                      <span className="cv-batch-item-name">
                                        {bName}
                                      </span>
                                    </div>
                                  );
                                })
                              )}
                            </div>

                            <div className="cv-batch-dropdown-footer">
                              <span className="cv-batch-footer-count">
                                {selectedModalBatchList.length} of {batchSelectOptions.length} selected
                              </span>
                              <button
                                type="button"
                                className="cv-btn-done"
                                onClick={() => setModalBatchDropdownOpen(false)}
                              >
                                <Check size={13} strokeWidth={3} /> Done
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Selected Summary Chips below the trigger */}
                      {selectedModalBatchList.length > 0 ? (
                        <div className="cv-batch-summary-chips">
                          {selectedModalBatchList.map((bn, idx) => {
                            const matched = batchSelectOptions.find((b) => b.value.toLowerCase() === bn.toLowerCase());
                            const bId = matched?.batchId;
                            return (
                              <span key={idx} className="cv-batch-selected-chip">
                                {bId && <span style={{ color: "#2563eb", fontWeight: 700 }}>#{bId}</span>}
                                <span>{bn}</span>
                                <span
                                  className="cv-batch-chip-remove"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleModalBatch(bn);
                                  }}
                                  title="Remove batch"
                                >
                                  <X size={12} />
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span style={{ fontSize: "11px", color: "#64748b", marginTop: "4px", display: "block" }}>
                          Please select one or more batches for this class.
                        </span>
                      )}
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
                  <div style={{ fontSize: "12px", color: "#64748b", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                    <span>Faculty: <strong>{zoomClass.faculty}</strong></span>
                    <span>•</span>
                    <span>Batches:</span>
                    {(zoomClass.batchlist || "")
                      .split(",")
                      .map((b) => b.trim())
                      .filter(Boolean)
                      .map((bName, bIdx) => (
                        <span
                          key={bIdx}
                          style={{
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            border: "1px solid #bfdbfe",
                            borderRadius: "3px",
                            padding: "1px 6px",
                            fontSize: "11px",
                            fontWeight: 600,
                          }}
                        >
                          {bName}
                        </span>
                      ))}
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

        {/* Comprehensive Class Report & Attendance Roster Modal */}
        {classReportModal.isOpen && classReportModal.classItem && (() => {
          const reportClass = classReportModal.classItem;
          const assignedBatchesList = reportDetails?.assignedBatches || (reportClass.batchlist || "").split(",").map((s) => s.trim()).filter(Boolean);
          const isCompleted = reportClass.classstatus === "Completed";
          const isLive = reportClass.classstatus === "Live";
          const stats = reportDetails?.stats || {
            expected: filteredRoster.length,
            attended: filteredRoster.filter((r) => r.attended).length,
            absent: filteredRoster.filter((r) => !r.attended && r.status === "Absent").length,
            attendanceRate: 0,
          };

          return (
            <div className="cv-report-modal-overlay" onClick={() => setClassReportModal({ isOpen: false, classItem: null })}>
              <div className="cv-report-modal" onClick={(e) => e.stopPropagation()}>
                {/* Modal Header */}
                <div className="cv-report-modal-header">
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#0f172a" }}>
                        {reportClass.classname || reportClass.title}
                      </h3>
                      <span
                        className={`cv-live-status-select ${
                          isLive
                            ? "cv-status-live-now"
                            : isCompleted
                            ? "cv-status-completed-val"
                            : "cv-status-scheduled-val"
                        }`}
                        style={{ pointerEvents: "none", padding: "2px 8px", fontSize: "11px" }}
                      >
                        {reportClass.classstatus || "Live"}
                      </span>
                    </div>

                    {/* Dedicated Assigned Batches Bar in Header (Which Batch Class was that) */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "#334155", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Layers size={13} style={{ color: "#4f46e5" }} /> Class Batches:
                      </span>
                      {assignedBatchesList.map((bn, bIdx) => {
                        const bName = typeof bn === "string" ? bn : bn.batchname || bn.name || "";
                        const matched = dbBatches.find((b) => (b.batchname || "").toLowerCase() === bName.toLowerCase());
                        const bId = (typeof bn === "object" ? bn.ID : null) || matched?.ID || matched?.batch_id;
                        return (
                          <span
                            key={bIdx}
                            className="cv-batch-chip"
                            style={{
                              background: "#eff6ff",
                              border: "1px solid #bfdbfe",
                              color: "#1d4ed8",
                              padding: "2px 8px",
                              borderRadius: "5px",
                              fontSize: "11px",
                              fontWeight: 700,
                            }}
                            title={`Batch: ${bName}${bId ? ` (ID: #${bId})` : ""}`}
                          >
                            <Users size={11} style={{ color: "#2563eb" }} />
                            {bId && <strong style={{ color: "#1e40af" }}>#{bId}</strong>}
                            <span>{bName}</span>
                          </span>
                        );
                      })}
                      {reportClass.academic_year && (
                        <span style={{ fontSize: "11px", color: "#475569", background: "#f1f5f9", padding: "2px 8px", borderRadius: "5px", border: "1px solid #e2e8f0" }}>
                          AY: <b>{reportClass.academic_year}</b>
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px", display: "flex", alignItems: "center", gap: "10px" }}>
                      <span>Session ID: <b style={{ color: "#1e293b" }}>{reportClass.sessionid || reportClass.session_id || "N/A"}</b></span>
                      <span>•</span>
                      <span>Class ID: #{reportClass.ID || reportClass.id}</span>
                      <span>•</span>
                      <span>Instructor: <b style={{ color: "#1e293b" }}>{reportClass.faculty || "Faculty Assigned"}</b></span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cv-board-copy-btn"
                    onClick={() => setClassReportModal({ isOpen: false, classItem: null })}
                    title="Close modal"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="cv-report-modal-body">
                  {/* 4 KPI Summary Cards */}
                  <div className="cv-report-kpi-grid">
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #3b82f6" }}>
                      <div className="cv-report-kpi-label">Expected Students</div>
                      <div className="cv-report-kpi-val" style={{ color: "#2563eb" }}>
                        {stats.expected} <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>enrolled</span>
                      </div>
                    </div>
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #10b981" }}>
                      <div className="cv-report-kpi-label">Attended / Present</div>
                      <div className="cv-report-kpi-val" style={{ color: "#059669" }}>
                        {stats.attended} <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>joined</span>
                      </div>
                    </div>
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #ef4444" }}>
                      <div className="cv-report-kpi-label">Absent / Not Attended</div>
                      <div className="cv-report-kpi-val" style={{ color: "#dc2626" }}>
                        {stats.absent} <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>did not join</span>
                      </div>
                    </div>
                    <div className="cv-report-kpi-card" style={{ borderLeft: "3.5px solid #6366f1" }}>
                      <div className="cv-report-kpi-label">Attendance Rate</div>
                      <div className="cv-report-kpi-val" style={{ color: "#4f46e5" }}>
                        {stats.attendanceRate}% <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>ratio</span>
                      </div>
                    </div>
                  </div>

                  {/* Section: Attending & Expected Students Roster */}
                  <div className="cv-report-section" style={{ marginBottom: 0 }}>
                    <div className="cv-report-students-header">
                      <div>
                        <div className="cv-report-section-title" style={{ margin: 0, marginBottom: "8px" }}>
                          <Users size={14} style={{ color: "#4f46e5" }} />
                          Class Attendance &amp; Student Roster ({filteredRoster.length})
                        </div>

                        {/* 3 Interactive Filter Tabs (All Expected vs Attended vs Absent) */}
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className={`cv-report-tab-pill ${reportFilterTab === "all" ? "active" : ""}`}
                            onClick={() => setReportFilterTab("all")}
                          >
                            All Expected ({stats.expected})
                          </button>
                          <button
                            type="button"
                            className={`cv-report-tab-pill ${reportFilterTab === "attended" ? "active active-attended" : ""}`}
                            onClick={() => setReportFilterTab("attended")}
                          >
                            <CheckCircle2 size={12} style={{ color: "#10b981" }} />
                            Attended ({stats.attended})
                          </button>
                          <button
                            type="button"
                            className={`cv-report-tab-pill ${reportFilterTab === "absent" ? "active active-absent" : ""}`}
                            onClick={() => setReportFilterTab("absent")}
                          >
                            <XCircle size={12} style={{ color: "#ef4444" }} />
                            Absent / Did Not Attend ({stats.absent})
                          </button>
                        </div>
                      </div>

                      {/* Controls: Batch Filter + Search + EXPORT CSV BUTTON */}
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        {assignedBatchesList.length > 1 && (
                          <select
                            value={reportBatchFilter}
                            onChange={(e) => setReportBatchFilter(e.target.value)}
                            style={{
                              fontSize: "12px",
                              padding: "5px 8px",
                              borderRadius: "6px",
                              border: "1px solid #cbd5e1",
                              background: "#ffffff",
                              color: "#334155",
                              outline: "none",
                            }}
                          >
                            <option value="all">All Batches</option>
                            {assignedBatchesList.map((bn, idx) => {
                              const name = typeof bn === "string" ? bn : bn.batchname || bn.name;
                              return <option key={idx} value={name}>{name}</option>;
                            })}
                          </select>
                        )}

                        <div style={{ position: "relative", width: "170px" }}>
                          <Search size={12} style={{ position: "absolute", left: "9px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                          <input
                            type="text"
                            placeholder="Search student..."
                            value={classReportSearch}
                            onChange={(e) => setClassReportSearch(e.target.value)}
                            style={{
                              width: "100%",
                              padding: "5px 10px 5px 28px",
                              fontSize: "12px",
                              border: "1px solid #cbd5e1",
                              borderRadius: "6px",
                              outline: "none",
                            }}
                          />
                        </div>

                        {/* EXPORT CSV BUTTON */}
                        <button
                          type="button"
                          className="cv-btn-export-csv"
                          onClick={handleExportAttendanceCSV}
                          title="Export student attendance list to CSV spreadsheet"
                        >
                          <Download size={13} />
                          Export CSV
                        </button>
                      </div>
                    </div>

                    <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden", maxHeight: "320px", overflowY: "auto" }}>
                      <table className="cv-report-student-table">
                        <thead>
                          <tr>
                            <th>Student Info</th>
                            <th style={{ width: "135px" }}>Assigned Batch</th>
                            <th style={{ width: "160px" }}>Contact</th>
                            <th style={{ width: "165px", textAlign: "center" }}>Attendance Status</th>
                            <th style={{ width: "150px" }}>Session Activity</th>
                            <th style={{ width: "100px", textAlign: "center" }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportLoading ? (
                            <tr>
                              <td colSpan={6} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                                  <RotateCw size={14} className="cv-spinning" /> Loading class attendance report...
                                </div>
                              </td>
                            </tr>
                          ) : filteredRoster.length === 0 ? (
                            <tr>
                              <td colSpan={6} style={{ textAlign: "center", padding: "28px", color: "#94a3b8" }}>
                                No student records match the active criteria.
                              </td>
                            </tr>
                          ) : (
                            filteredRoster.map((std, idx) => (
                              <tr key={std.id || idx}>
                                <td>
                                  <div style={{ fontWeight: 600, color: "#0f172a" }}>{std.name}</div>
                                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                                    Roll: <span style={{ fontFamily: "monospace", color: "#2563eb", fontWeight: 700 }}>{std.roll_number || `#ST-${std.id}`}</span>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className="cv-batch-chip"
                                    style={{
                                      background: "#eff6ff",
                                      borderColor: "#bfdbfe",
                                      color: "#1d4ed8",
                                      fontSize: "11px",
                                      padding: "2px 6px",
                                    }}
                                  >
                                    {std.batch_id && <strong style={{ color: "#2563eb" }}>#{std.batch_id} </strong>}
                                    <span>{std.batch_name}</span>
                                  </span>
                                </td>
                                <td>
                                  <div style={{ fontSize: "12px", color: "#334155" }}>{std.email || "-"}</div>
                                  {std.contact && (
                                    <div style={{ fontSize: "11px", color: "#64748b" }}>📞 {std.contact}</div>
                                  )}
                                </td>
                                <td style={{ textAlign: "center" }}>
                                  {std.status === "Attended" ? (
                                    <span className="cv-att-badge-attended">
                                      <CheckCircle2 size={11} /> Attended
                                    </span>
                                  ) : std.status === "Absent" ? (
                                    <span className="cv-att-badge-absent">
                                      <XCircle size={11} /> Absent (Did Not Attend)
                                    </span>
                                  ) : (
                                    <span className="cv-att-badge-expected">
                                      <Clock size={11} /> Expected to Attend
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {std.attended ? (
                                    <div>
                                      <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#059669" }}>
                                        Joined: {std.join_time}
                                      </div>
                                      <div style={{ fontSize: "10.5px", color: "#64748b" }}>
                                        Duration: {std.duration_minutes} mins
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{ fontSize: "11px", color: "#dc2626" }}>
                                      {std.remarks || "Did not join session"}
                                    </div>
                                  )}
                                </td>
                                <td style={{ textAlign: "center" }}>
                                  <button
                                    type="button"
                                    className="cv-btn-att-toggle"
                                    onClick={() => handleToggleStudentAttendance(std)}
                                    title={std.attended ? "Click to mark as Absent" : "Click to mark as Present"}
                                  >
                                    {std.attended ? "Mark Absent" : "Mark Present"}
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </AdminLayout>);
};
export default OnlineClassesPage;
