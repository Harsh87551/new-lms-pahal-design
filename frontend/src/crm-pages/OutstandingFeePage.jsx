import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, PlusCircle, CheckCircle, Users, Search, Filter, RefreshCw, CreditCard, Phone, MessageCircle, X, DollarSign, ChevronLeft, ChevronRight, Hash, Building2, RotateCw, BookOpen, Layers, Clock, PiggyBank, Eye, Calendar } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles, toolbarFilterSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "../pages/CoursesView.css";
import "../pages/ReceivedFeePage.css";
import "./OutstandingFeePage.css";
const OutstandingFeePage = () => {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalOutstandingDue: 0,
        pendingStudents: 0,
        totalNetFees: 0,
        amountCollected: 0,
    });
    // Filters
    const [searchInput, setSearchInput] = useState("");
    const debouncedSearch = useDebounce(searchInput, 400);
    const [search, setSearch] = useState("");
    const [selectedCourse, setSelectedCourse] = useState("");
    const [selectedBranch, setSelectedBranch] = useState("");
    const [coursesList, setCoursesList] = useState([]);
    const [branchesList, setBranchesList] = useState([]);
    // React Select Options
    const courseFilterOptions = coursesList.length > 0
        ? [{ value: "", label: "All Courses" }, ...coursesList.map((c) => ({ value: c.name, label: c.name }))]
        : [{ value: "", label: "All Courses" }];
    const branchFilterOptions = branchesList.length > 0
        ? [{ value: "", label: "All Branches" }, ...branchesList.map((b) => ({ value: String(b.id), label: b.name }))]
        : [{ value: "", label: "All Branches" }];
    const payPaymentModeOptions = [
        { value: "UPI / Online", label: "UPI / Online" },
        { value: "Cash", label: "Cash" },
        { value: "Bank Transfer", label: "Bank Transfer / NEFT" },
        { value: "Cheque / DD", label: "Cheque / Demand Draft" },
    ];
    // Pagination & selection
    const [page, setPage] = useState(1);
    const [limit] = useState(50);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedIds, setSelectedIds] = useState([]);
    // Pay Fee Modal
    const [showPayModal, setShowPayModal] = useState(false);
    const [payStudent, setPayStudent] = useState(null);
    const [payAmount, setPayAmount] = useState("");
    const [paymentMode, setPaymentMode] = useState("UPI / Online");
    const [transactionId, setTransactionId] = useState("");
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
    const [paymentRemarks, setPaymentRemarks] = useState("");
    const [savingPayment, setSavingPayment] = useState(false);
    // Load courses & branches for filter dropdowns
    useEffect(() => {
        const loadSettings = async () => {
            try {
                const res = await crmAPI.getOperationalSettings();
                if (res.data?.success) {
                    if (Array.isArray(res.data.courses)) {
                        setCoursesList(res.data.courses.map((c) => ({
                            id: c.ID,
                            name: c.coursename || c.name || `Course #${c.ID}`,
                        })));
                    }
                    if (Array.isArray(res.data.branches)) {
                        setBranchesList(res.data.branches.map((b) => ({
                            id: b.ID,
                            name: b.branchname || b.name || `Branch #${b.ID}`,
                        })));
                    }
                }
            }
            catch (err) {
                console.error("Failed to load settings for filters:", err);
            }
        };
        loadSettings();
    }, []);
    // Fetch outstanding fees data
    const fetchOutstandingFees = useCallback(async (overrideParams = null) => {
        setLoading(true);
        try {
            const searchVal = overrideParams && overrideParams.search !== undefined ? overrideParams.search : search;
            const courseVal = overrideParams && overrideParams.course !== undefined ? overrideParams.course : selectedCourse;
            const branchVal = overrideParams && overrideParams.branchid !== undefined ? overrideParams.branchid : selectedBranch;
            const pageVal = overrideParams && overrideParams.page !== undefined ? overrideParams.page : page;

            const res = await crmAPI.getOutstandingFees({
                search: searchVal,
                course: courseVal,
                branchid: branchVal,
                page: pageVal,
                limit,
            });
            if (res.data?.success) {
                setStudents(res.data.students || []);
                setTotal(res.data.total || 0);
                setTotalPages(res.data.totalPages || 1);
                if (res.data.stats) {
                    setStats({
                        totalOutstandingDue: Number(res.data.stats.totalOutstandingDue || 0),
                        pendingStudents: Number(res.data.stats.pendingStudents || 0),
                        totalNetFees: Number(res.data.stats.totalNetFees || 0),
                        amountCollected: Number(res.data.stats.amountCollected || 0),
                    });
                }
            }
        }
        catch (err) {
            console.error("Failed to fetch outstanding fees:", err);
        }
        finally {
            setLoading(false);
        }
    }, [search, selectedCourse, selectedBranch, page, limit]);
    useEffect(() => {
        fetchOutstandingFees();
    }, [fetchOutstandingFees]);
    useEffect(() => {
        setSearch(debouncedSearch);
        setPage(1);
    }, [debouncedSearch]);
    // Filter handlers
    const handleApplyFilter = (e) => {
        e.preventDefault();
        setSearch(searchInput);
        setPage(1);
    };
    const handleResetFilter = () => {
        setSearchInput("");
        setSearch("");
        setSelectedCourse("");
        setSelectedBranch("");
        setSelectedIds([]);
        setPage(1);
        fetchOutstandingFees({ search: "", course: "", branchid: "", page: 1 });
    };
    // Checkbox selection
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(students.map((s) => s.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const handleToggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Bulk Actions
    const handleBulkAction = async (action) => {
        if (selectedIds.length === 0) {
            showWarning("Please select at least one student record to perform action.");
            return;
        }
        const actionText = action === "Delete"
            ? "delete"
            : action === "ON"
                ? "set to Active"
                : action === "OFF"
                    ? "set to Inactive"
                    : action;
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
        const confirmed = await showConfirm(`Are you sure you want to ${actionText} ${selectedIds.length} selected record(s)?`, {
            title,
            confirmButtonText,
            isDanger: action !== "ON",
        });
        if (!confirmed) {
            return;
        }
        try {
            const res = await crmAPI.bulkStudents(selectedIds, action);
            if (res.data?.success) {
                showSuccess(res.data.message || `Action completed successfully`);
                setSelectedIds([]);
                fetchOutstandingFees();
            }
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to execute bulk action");
        }
    };
    // Open Pay Fee modal
    const handleOpenPayModal = (stu) => {
        setPayStudent(stu);
        const balance = Number(stu.calc_due_amount || 0);
        setPayAmount(String(balance > 0 ? balance : ""));
        setPaymentMode("UPI / Online");
        setTransactionId("");
        setPaymentDate(new Date().toISOString().slice(0, 10));
        setPaymentRemarks(`Fee balance settlement for ${stu.name}`);
        setShowPayModal(true);
    };
    // Submit payment
    const handleSavePayment = async (e) => {
        e.preventDefault();
        if (!payStudent || !payAmount || Number(payAmount) <= 0) {
            alert("Please enter a valid payment amount.");
            return;
        }
        setSavingPayment(true);
        try {
            const res = await crmAPI.recordFeeReceipt({
                student_id: payStudent.student_id,
                student_pk_id: payStudent.ID,
                amount: Number(payAmount),
                payment_mode: paymentMode,
                transaction_id: transactionId,
                remarks: paymentRemarks,
                transaction_date: paymentDate,
            });
            if (res.data?.success) {
                alert("Payment recorded successfully!");
                setShowPayModal(false);
                fetchOutstandingFees();
            }
            else {
                alert(res.data?.message || "Failed to record payment.");
            }
        }
        catch (err) {
            alert(err.response?.data?.message || "Error submitting payment.");
        }
        finally {
            setSavingPayment(false);
        }
    };
    // Date formatter
    const formatDateDisplay = (stu) => {
        const rawDate = stu.admission_date || stu.register_date || stu.date || stu.createdon;
        if (!rawDate)
            return "01 Jan 1970";
        try {
            const d = new Date(rawDate);
            if (isNaN(d.getTime()))
                return rawDate.slice(0, 11) || "01 Jan 1970";
            return d.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            });
        }
        catch {
            return "01 Jan 1970";
        }
    };
    return (<AdminLayout>
      <div className="outstanding-php-container">
        {/* Hero Banner Header */}
        <div className="app-hero-header">
          <div>
            <h2 className="app-hero-title">
              <AlertTriangle size={24}/> Outstanding Fees Management
            </h2>
            <p className="app-hero-subtitle">
              Real-time outstanding balance tracking and fee recovery management
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link to="/admissions" className="btn-hero-action">
              <PlusCircle size={14}/> New Admission
            </Link>
            <Link to="/fees" className="btn-hero-action">
              <CheckCircle size={14}/> Received Fees
            </Link>
          </div>
        </div>

        {/* Dynamic KPI Metric Summary Cards matching Received Fees */}
        <div className="cv-kpi-grid">
          {/* Card 1: Total Outstanding Dues */}
          <div className="cv-kpi-card cv-card-orange">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL OUTSTANDING DUES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-orange">
                ₹ {stats.totalOutstandingDue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="cv-kpi-icon-box cv-box-orange">
                <Clock size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Pending Students */}
          <div className="cv-kpi-card cv-card-blue">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">PENDING STUDENTS</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">
                {stats.pendingStudents.toLocaleString("en-IN")}
              </div>
              <div className="cv-kpi-icon-box cv-box-blue">
                <Users size={20} />
              </div>
            </div>
          </div>

          {/* Card 3: Total Net Fees */}
          <div className="cv-kpi-card cv-card-purple">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL NET FEES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-purple">
                ₹ {stats.totalNetFees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <DollarSign size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Amount Collected */}
          <div className="cv-kpi-card cv-card-green">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">AMOUNT COLLECTED</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">
                ₹ {stats.amountCollected.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="cv-kpi-icon-box cv-box-green">
                <PiggyBank size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar matching Received Fees & Courses */}
        <div className="cv-toolbar-card">
          <div className="cv-controls-group">
            {/* Course Filter */}
            <div className="cv-select-wrap">
              <BookOpen size={13} className="cv-select-lead-icon cv-lead-amber" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={true}
                options={courseFilterOptions}
                value={courseFilterOptions.find((opt) => opt.value === selectedCourse) || courseFilterOptions[0]}
                onChange={(opt) => {
                  setSelectedCourse(opt ? opt.value : "");
                  setPage(1);
                }}
              />
            </div>

            {/* Branch / Campus Filter */}
            <div className="cv-select-wrap">
              <Building2 size={13} className="cv-select-lead-icon cv-lead-purple" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={true}
                options={branchFilterOptions}
                value={branchFilterOptions.find((opt) => opt.value === selectedBranch) || branchFilterOptions[0]}
                onChange={(opt) => {
                  setSelectedBranch(opt ? opt.value : "");
                  setPage(1);
                }}
              />
            </div>

            {/* Refresh & Reset Button */}
            <button
              type="button"
              className={`cv-btn-icon-refresh ${loading ? "cv-spinning" : ""}`}
              onClick={handleResetFilter}
              title="Refresh outstanding fees & reset all filters"
            >
              <RotateCw size={16} />
            </button>
          </div>

          {/* Right: Search Box matching CoursesView */}
          <div className="cv-search-container">
            <Search size={16} className="cv-search-magnifier" />
            <input
              type="text"
              className="cv-search-control"
              placeholder="Search by student name, contact, login ID, course..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput ? (
              <button
                type="button"
                className="cv-search-clear"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                }}
                title="Clear search"
              >
                <X size={14} />
              </button>
            ) : (
              <span className="cv-search-badge">Search</span>
            )}
          </div>
        </div>

        {/* Main Table Card with Rich Courses-style Modern Design */}
        <div className="cv-table-card">
          {/* Status Legend Bar & Action Bar */}
          <div className="cv-status-legend-bar">
            <div className="cv-legend-container" style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <span className="cv-legend-title">STATUS:</span>
              <span className="cv-legend-item">
                <span className="cv-legend-dot cv-legend-dot-active" /> Active
              </span>
              <span className="cv-legend-item">
                <span className="cv-legend-dot cv-legend-dot-disabled" /> Inactive
              </span>

              {selectedIds.length > 0 && (
                <div className="cv-bulk-buttons" style={{ display: "inline-flex", alignItems: "center", gap: "6px", marginLeft: "12px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#1e40af" }}>
                    {selectedIds.length} selected:
                  </span>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-active"
                    onClick={() => handleBulkAction("ON")}
                    title="Mark Active"
                  >
                    ● Active
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-inactive"
                    onClick={() => handleBulkAction("OFF")}
                    title="Mark Inactive"
                  >
                    ● Inactive
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk cv-btn-bulk-delete"
                    onClick={() => handleBulkAction("Delete")}
                    title="Delete Selected"
                  >
                    ✕ Delete
                  </button>
                  <button
                    type="button"
                    className="cv-btn-bulk-clear"
                    onClick={() => setSelectedIds([])}
                    title="Clear Selection"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            <div className="cv-table-total-count">
              Total: <b>{total.toLocaleString()}</b> pending accounts
            </div>
          </div>

          <div className="cv-table-responsive" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
            <table className="cv-modern-table">
              <thead>
                <tr>
                  <th className="cv-th-select" style={{ width: "44px" }}>
                    <input
                      type="checkbox"
                      className="cv-checkbox"
                      title="Select all on this page"
                      checked={students.length > 0 && selectedIds.length === students.length}
                      onChange={handleSelectAll}
                      aria-label="Select all transactions"
                    />
                  </th>
                  <th className="cv-th-sn" style={{ width: "65px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      SN
                    </span>
                  </th>
                  <th className="cv-th-course-info" style={{ minWidth: "240px" }}>
                    <span className="cv-th-content">
                      STUDENT DETAILS
                    </span>
                  </th>
                  <th style={{ width: "210px", minWidth: "185px" }}>
                    <span className="cv-th-content">
                      COURSE &amp; BATCH
                    </span>
                  </th>
                  <th style={{ width: "190px", minWidth: "170px" }}>
                    <span className="cv-th-content" style={{ justifyContent: "flex-end" }}>
                      OUTSTANDING DUE
                    </span>
                  </th>
                  <th style={{ width: "160px", minWidth: "140px" }}>
                    <span className="cv-th-content">
                      REG DATE
                    </span>
                  </th>
                  <th className="cv-th-actions" style={{ width: "155px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      ACTIONS
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="cv-loading-cell">
                      <div className="cv-skeleton-loader">
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                        <div className="cv-skeleton-row" />
                      </div>
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <CheckCircle size={36} className="cv-empty-icon" style={{ color: "#16a34a" }} />
                        </div>
                        <h4>No Outstanding Fees Pending</h4>
                        <p>All student fee accounts are fully cleared or match your filter criteria.</p>
                        {(search || selectedCourse || selectedBranch) && (
                          <button
                            type="button"
                            className="cv-btn-reset-filters"
                            onClick={handleResetFilter}
                          >
                            <RotateCw size={13} />
                            <span>Reset All Filters</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  students.map((row, idx) => {
                    const isSelected = selectedIds.includes(row.ID);
                    const isActive = Number(row.status) === 1 || row.status === "1" || row.status === undefined;
                    const netNum = Number(row.calc_net_fee || 0);
                    const paidNum = Number(row.calc_paid_amount || 0);
                    const dueNum = Number(row.calc_due_amount || 0);
                    const stuName = row.name || "Unknown Student";
                    const stuId = row.student_id || `#${row.ID}`;
                    const stuContact = row.contact || "-";
                    const crsName = row.course || "General Course";
                    const btchName = row.batchname || "-";
                    const admDateFmt = formatDateDisplay(row);
                    const snNumber = total - ((page - 1) * limit + idx);

                    // Clean contact no for WhatsApp
                    const cleanMobile = (stuContact || "").replace(/[^0-9]/g, "");
                    const fullMobile = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
                    const waMsg = encodeURIComponent(
                      `FEE PAYMENT REMINDER\nDear ${stuName},\nThis is a friendly reminder regarding your outstanding balance for '${crsName}'.\nTotal Net Fee: ₹ ${netNum.toLocaleString(
                        "en-IN"
                      )}\nAmount Paid: ₹ ${paidNum.toLocaleString(
                        "en-IN"
                      )}\nBalance Due: ₹ ${dueNum.toLocaleString(
                        "en-IN"
                      )}\nKindly clear the remaining fee at your earliest convenience. Thank you!`
                    );

                    return (
                      <tr
                        key={row.ID}
                        className={`cv-table-row ${isSelected ? "cv-row-selected" : ""}`}
                      >
                        {/* Checkbox with Status Color Strip */}
                        <td className="cv-td-select" style={{ position: "relative" }}>
                          <span
                            className="cv-row-status-strip"
                            style={{
                              backgroundColor: isActive ? "#10b981" : "#ef4444",
                            }}
                            title={isActive ? "Status: Active" : "Status: Inactive"}
                          />
                          <input
                            type="checkbox"
                            className="cv-checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelect(row.ID)}
                            aria-label={`Select student ${row.ID}`}
                          />
                        </td>

                        {/* SN Column */}
                        <td className="cv-td-sn">
                          <span className="cv-serial-no">{snNumber}</span>
                        </td>

                        {/* Student Details */}
                        <td className="cv-td-course-info">
                          <div className="cv-student-info-wrap" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div className="cv-student-details" style={{ minWidth: 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                <span
                                  className="cv-course-name"
                                  style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}
                                >
                                  {stuName}
                                  <sup className={`cv-status-sup ${isActive ? "cv-sup-active" : "cv-sup-inactive"}`}>
                                    {isActive ? "Active" : "Inactive"}
                                  </sup>
                                </span>
                                <span className="student-login-id-pill" title="Student Unique ID" style={{ display: "inline-flex", alignItems: "center", gap: "3px", background: "#f1f5f9", padding: "1px 6px", borderRadius: "4px", fontSize: "11px", fontWeight: 600, color: "#475569" }}>
                                  <Hash size={10} style={{ opacity: 0.7 }} />
                                  {stuId}
                                </span>
                                {row.branchname && (
                                  <span className="student-campus-badge" title={`Center Campus: ${row.branchname}`} style={{ display: "inline-flex", alignItems: "center", gap: "3px", background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", padding: "1px 6px", borderRadius: "4px", fontSize: "10.5px", fontWeight: 600 }}>
                                    <Building2 size={10} />
                                    {row.branchname}
                                  </span>
                                )}
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "3px", fontSize: "11.5px" }}>
                                {stuContact !== "-" && (
                                  <a
                                    href={`https://wa.me/${fullMobile}?text=${waMsg}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ color: "#16a34a", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "3px", fontWeight: 600 }}
                                    title={`WhatsApp ${stuName}`}
                                  >
                                    <Phone size={11} />
                                    {stuContact}
                                  </a>
                                )}
                                {row.email && (
                                  <span style={{ color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "160px" }} title={row.email}>
                                    {row.email}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Course & Batch */}
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <BookOpen size={12} style={{ color: "#4f46e5", flexShrink: 0 }} />
                              <span style={{ fontWeight: 600, fontSize: "12.5px", color: "#1e293b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "180px" }} title={crsName}>
                                {crsName}
                              </span>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                              <span className="student-batch-chip" style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "#f5f3ff", color: "#4f46e5", border: "1px solid #e0e7ff", padding: "2px 7px", borderRadius: "5px", fontSize: "11px", fontWeight: 600, maxWidth: "160px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={`Batch: ${btchName}`}>
                                <Layers size={10} />
                                {btchName && btchName !== "-" ? btchName : "General Batch"}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Outstanding Due */}
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                            <span style={{ fontSize: "14px", fontWeight: 800, color: "#dc2626", letterSpacing: "-0.01em" }}>
                              ₹ {dueNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "#64748b" }}>
                              <span>Net: ₹{netNum.toLocaleString("en-IN")}</span>
                              <span>•</span>
                              <span style={{ color: "#16a34a", fontWeight: 600 }}>Paid: ₹{paidNum.toLocaleString("en-IN")}</span>
                            </div>
                          </div>
                        </td>

                        {/* Registration Date */}
                        <td style={{ whiteSpace: "nowrap" }}>
                          <div style={{ fontSize: "12px", color: "#475569", display: "flex", alignItems: "center", gap: "5px" }}>
                            <Calendar size={12} style={{ opacity: 0.7 }} />
                            <span>{admDateFmt}</span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                          <div className="cv-actions-row" style={{ justifyContent: "center", display: "inline-flex", gap: "5px", alignItems: "center" }}>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-pay"
                              onClick={() => handleOpenPayModal(row)}
                              title="Record Fee Payment"
                              style={{ background: "#ecfdf5", borderColor: "#a7f3d0", color: "#059669" }}
                            >
                              <CreditCard size={13} />
                            </button>
                            {cleanMobile && (
                              <a
                                href={`https://wa.me/${fullMobile}?text=${waMsg}`}
                                target="_blank"
                                rel="noreferrer"
                                className="cv-action-btn cv-action-whatsapp"
                                title="Send WhatsApp Fee Reminder"
                                style={{ background: "#f0fdf4", borderColor: "#bbf7d0", color: "#16a34a", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                              >
                                <MessageCircle size={13} />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="cv-pagination-bar">
            <div className="cv-pagination-info">
              Showing <b>{students.length > 0 ? (page - 1) * limit + 1 : 0}</b> to{" "}
              <b>{Math.min(page * limit, total)}</b> of <b>{total.toLocaleString()}</b> pending accounts
            </div>

            <div className="cv-pagination-nav">
              <button
                type="button"
                className="cv-page-btn"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                title="Previous Page"
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - page) <= 1,
                )
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  return (
                    <div
                      key={p}
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      {prev && p - prev > 1 && (
                        <span className="cv-page-ellipsis">...</span>
                      )}
                      <button
                        type="button"
                        className={`cv-page-btn ${page === p ? "cv-page-btn-active" : ""}`}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </button>
                    </div>
                  );
                })}
              <button
                type="button"
                className="cv-page-btn"
                disabled={page === totalPages || totalPages === 0}
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                title="Next Page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* PAY FEE MODAL */}
        {showPayModal && payStudent && (<div style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                backdropFilter: "blur(2px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
                padding: "16px"
            }}>
            <div style={{
                background: "#ffffff",
                borderRadius: "12px",
                width: "100%",
                maxWidth: "500px",
                boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
                overflow: "hidden"
            }}>
              <div style={{
                background: "linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)",
                color: "#ffffff",
                padding: "16px 20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
            }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>Record Fee Payment</h3>
                <button type="button" style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }} onClick={() => setShowPayModal(false)}>
                  <X size={18}/>
                </button>
              </div>

              <form onSubmit={handleSavePayment}>
                <div style={{ padding: "20px" }}>
                  <div style={{ background: "#f1f5f9", borderLeft: "4px solid #0073b7", padding: "10px 14px", borderRadius: "4px", marginBottom: "16px", fontSize: "13px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span><strong>Student:</strong> {payStudent.name}</span>
                      <span><strong>ID:</strong> {payStudent.student_id || payStudent.ID}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span><strong>Course:</strong> {payStudent.course || "General"}</span>
                      <span><strong>Batch:</strong> {payStudent.batchname || "-"}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px dashed #cbd5e1", paddingTop: "6px", marginTop: "6px" }}>
                      <span><strong>Net Fee:</strong> ₹ {Number(payStudent.calc_net_fee || 0).toLocaleString()}</span>
                      <span style={{ color: "#d9534f" }}><strong>Balance Due:</strong> ₹ {Number(payStudent.calc_due_amount || 0).toLocaleString()}</span>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Amount Received (₹) *</label>
                      <input type="number" className="custom-form-control" required min="1" step="any" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="Enter amount"/>
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Mode *</label>
                      <Select options={payPaymentModeOptions} value={payPaymentModeOptions.find((opt) => opt.value === paymentMode) || payPaymentModeOptions[0]} onChange={(opt) => setPaymentMode(opt ? opt.value : "UPI / Online")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Transaction / Ref No.</label>
                      <input type="text" className="custom-form-control" value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="UPI ref / Cheque no"/>
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Date *</label>
                      <CustomDatePicker required value={paymentDate} onChange={(val) => setPaymentDate(val)} placeholder="DD-MM-YYYY"/>
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Remarks</label>
                    <input type="text" className="custom-form-control" value={paymentRemarks} onChange={(e) => setPaymentRemarks(e.target.value)} placeholder="Receipt notes..."/>
                  </div>
                </div>

                <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button type="button" style={{ background: "#fff", border: "1px solid #cbd5e1", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }} onClick={() => setShowPayModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" style={{ background: "#0073b7", color: "#fff", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }} disabled={savingPayment}>
                    {savingPayment ? "Saving..." : "Save Receipt"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default OutstandingFeePage;
