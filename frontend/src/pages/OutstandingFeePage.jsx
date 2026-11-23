import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  PlusCircle,
  CheckCircle,
  Users,
  Search,
  Filter,
  RefreshCw,
  CreditCard,
  Phone,
  MessageCircle,
  X,
  DollarSign,
  Layers,
  BookOpen,
  Calendar,
  FileBarChart2,
  Printer,
  Receipt,
  Eye,
  Clock,
  PiggyBank,
  ChevronLeft,
  ChevronRight,
  Hash,
  Building2,
  RotateCw,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles, toolbarFilterSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import { formatDate } from "../utils/dateUtils";
import "./CoursesView.css";
import "./ReceivedFeePage.css";
import "./OutstandingFeePage.css";

// Diverse, harmonious color palettes for student avatar badges
const AVATAR_PALETTES = [
  { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" }, // Blue
  { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" }, // Green
  { bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" }, // Purple
  { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" }, // Orange
  { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" }, // Pink
  { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" }, // Teal
];

const getAvatarStyle = (name, id) => {
  let hash = Number(id) || 0;
  if (!hash && name) {
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
};

const getInitials = (name) => {
  if (!name) return "ST";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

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
  const courseFilterOptions =
    coursesList.length > 0
      ? [{ value: "", label: "All Courses" }, ...coursesList.map((c) => ({ value: c.name, label: c.name }))]
      : [{ value: "", label: "All Courses" }];

  const branchFilterOptions =
    branchesList.length > 0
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

  // Dedicated Outstanding Statement / Due Report Modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportStudent, setReportStudent] = useState(null);

  // Derived live KPI stats with full safety fallbacks
  const displayTotalDue = useMemo(() => {
    if (Number(stats.totalOutstandingDue) > 0) return Number(stats.totalOutstandingDue);
    return students.reduce((sum, s) => sum + (parseFloat(s.calc_due_amount) || 0), 0);
  }, [stats.totalOutstandingDue, students]);

  const displayPendingStudents = useMemo(() => {
    if (Number(stats.pendingStudents) > 0) return Number(stats.pendingStudents);
    return total || students.length;
  }, [stats.pendingStudents, total, students.length]);

  const displayTotalNet = useMemo(() => {
    if (Number(stats.totalNetFees) > 0) return Number(stats.totalNetFees);
    return students.reduce((sum, s) => sum + (parseFloat(s.calc_net_fee || s.net_fee || s.total_fee) || 0), 0);
  }, [stats.totalNetFees, students]);

  const displayAmountCollected = useMemo(() => {
    if (Number(stats.amountCollected) > 0) return Number(stats.amountCollected);
    return students.reduce((sum, s) => sum + (parseFloat(s.calc_paid_amount || s.paid_amount || s.amount) || 0), 0);
  }, [stats.amountCollected, students]);

  // Load courses & branches for filter dropdowns
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await crmAPI.getOperationalSettings();
        if (res.data?.success) {
          if (Array.isArray(res.data.courses)) {
            setCoursesList(
              res.data.courses.map((c) => ({
                id: c.ID,
                name: c.coursename || c.name || `Course #${c.ID}`,
              }))
            );
          }
          if (Array.isArray(res.data.branches)) {
            setBranchesList(
              res.data.branches.map((b) => ({
                id: b.ID,
                name: b.branchname || b.name || `Branch #${b.ID}`,
              }))
            );
          }
        }
      } catch (err) {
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
    } catch (err) {
      console.error("Failed to fetch outstanding fees:", err);
    } finally {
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
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  // Bulk Actions
  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) {
      showWarning("Please select at least one student to perform action.");
      return;
    }
    const actionText =
      action === "Delete"
        ? "delete"
        : action === "ON"
        ? "set to Active"
        : action === "OFF"
        ? "set to Inactive"
        : action;
    const confirmed = await showConfirm(
      `Are you sure you want to ${actionText} ${selectedIds.length} selected student(s)?`,
      {
        title: `Confirm ${actionText}`,
        confirmButtonText: "Yes, Confirm",
        isDanger: action === "Delete",
      }
    );
    if (!confirmed) return;

    try {
      const res = await crmAPI.bulkStudents(selectedIds, action);
      if (res.data?.success) {
        showSuccess(`Successfully executed ${actionText} on ${selectedIds.length} student(s).`);
        setSelectedIds([]);
        fetchOutstandingFees();
      } else {
        showError(res.data?.message || "Failed to process bulk action.");
      }
    } catch (err) {
      showError(err.response?.data?.message || "Error processing bulk action.");
    }
  };

  // Open Pay Modal
  const handleOpenPay = (student) => {
    setPayStudent(student);
    const due = Number(student.calc_due_amount || 0);
    setPayAmount(due > 0 ? String(due) : "");
    setPaymentMode("UPI / Online");
    setTransactionId("");
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setPaymentRemarks("");
    setShowPayModal(true);
  };

  // Open Report Modal
  const handleOpenReport = (student) => {
    setReportStudent(student);
    setShowReportModal(true);
  };

  // Submit Payment
  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (!payStudent || !payAmount) return;
    setSavingPayment(true);
    try {
      const res = await crmAPI.recordFeeReceipt({
        admission_id: payStudent.admission_id || payStudent.ID,
        student_id: payStudent.student_db_id || payStudent.student_id || payStudent.ID,
        amount: payAmount,
        payment_mode: paymentMode,
        transaction_id: transactionId,
        payment_date: paymentDate,
        course: payStudent.course,
        batchname: payStudent.batchname,
        name: payStudent.name,
        remarks: paymentRemarks,
      });
      if (res.data?.success) {
        showSuccess(`Fee receipt of ₹${Number(payAmount).toLocaleString("en-IN")} recorded successfully!`);
        setShowPayModal(false);
        fetchOutstandingFees();
        if (reportStudent && reportStudent.ID === payStudent.ID) {
          const newPaid = Number(reportStudent.calc_paid_amount || 0) + Number(payAmount);
          const newDue = Math.max(0, Number(reportStudent.calc_net_fee || 0) - newPaid);
          setReportStudent((prev) => ({
            ...prev,
            calc_paid_amount: newPaid,
            calc_due_amount: newDue,
          }));
        }
      } else {
        showError(res.data?.message || "Failed to record payment.");
      }
    } catch (err) {
      showError(err.response?.data?.message || "Error saving payment.");
    } finally {
      setSavingPayment(false);
    }
  };

  // Date formatter
  const formatDateDisplay = (student) => {
    const rawDate = student?.admission_date || student?.register_date || student?.date || student?.createdon;
    return rawDate ? formatDate(rawDate) : "—";
  };

  const outstandingActions = (
    <div className="lead-header-actions">
      <Link to="/received-fee" className="btn-dash-refresh">
        <CheckCircle size={13} />
        <span>Received Fees</span>
      </Link>
      <Link to="/add-student" className="btn-dash-create">
        <PlusCircle size={14} />
        <span>New Enrolment</span>
      </Link>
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
  );

  return (
    <AdminLayout actions={outstandingActions}>
      <div className="outstanding-php-container">
        {/* Dynamic KPI Metric Summary Cards matching Received Fees */}
        <div className="cv-kpi-grid">
          {/* Card 1: Total Outstanding Dues */}
          <div className="cv-kpi-card cv-card-orange">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL OUTSTANDING DUES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-orange">
                ₹ {Math.round(displayTotalDue).toLocaleString("en-IN")}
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
                {displayPendingStudents.toLocaleString("en-IN")}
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
                ₹ {Math.round(displayTotalNet).toLocaleString("en-IN")}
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
                ₹ {Math.round(displayAmountCollected).toLocaleString("en-IN")}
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
          {/* Global Master Table Top Control Bar */}
          <div className="global-table-topbar">
            <div className="global-topbar-left">
              <button
                type="button"
                className="global-topbar-close"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setSelectedCourse("");
                  setSelectedBranch("");
                  setSelectedIds([]);
                  setPage(1);
                }}
                title="Reset filters & selections"
              >
                ✕
              </button>
              <button
                type="button"
                className="global-dot-active"
                title="Active Accounts"
              />
              <button
                type="button"
                className="global-dot-inactive"
                title="Inactive Accounts"
              />
              <span className="global-record-count">
                Record = <b>{total.toLocaleString()}</b>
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

            {totalPages > 1 && (
              <div className="global-top-pagination">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="global-top-page-btn"
                >
                  Previous
                </button>
                {(() => {
                  const pages = [];
                  if (totalPages <= 20) {
                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                  } else {
                    for (let i = 1; i <= 15; i++) pages.push(i);
                    pages.push("...");
                    pages.push(totalPages - 1);
                    pages.push(totalPages);
                  }
                  return pages.map((item, idx) =>
                    item === "..." ? (
                      <span key={`of-top-ell-${idx}`} className="global-top-page-ellipsis">
                        ...
                      </span>
                    ) : (
                      <button
                        key={`of-top-p-${item}`}
                        type="button"
                        onClick={() => setPage(item)}
                        className={`global-top-page-btn ${page === item ? "is-active" : ""}`}
                      >
                        {item}
                      </button>
                    )
                  );
                })()}
                <button
                  type="button"
                  disabled={page === totalPages || totalPages === 0}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="global-top-page-btn"
                >
                  Next
                </button>
              </div>
            )}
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
                  <th className="cv-th-actions" style={{ width: "155px", textAlign: "center" }}>
                    <span className="cv-th-content" style={{ justifyContent: "center" }}>
                      ACTIONS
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
                    const avatar = getAvatarStyle(stuName, row.ID);
                    const initials = getInitials(stuName);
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

                        {/* Student Details (Avatar + Name + Status sup + ID Pill + Phone) */}
                        <td className="cv-td-course-info">
                          <div className="cv-student-info-wrap" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div
                              className="cv-avatar-badge"
                              style={{
                                backgroundColor: avatar.bg,
                                color: avatar.color,
                                borderColor: avatar.border,
                                width: "36px",
                                height: "36px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 800,
                                fontSize: "12px",
                                flexShrink: 0,
                              }}
                              title={stuName}
                            >
                              {initials}
                            </div>
                            <div className="cv-student-details" style={{ minWidth: 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                <span
                                  className="cv-course-name"
                                  title="Click to view full payment statement"
                                  onClick={() => handleOpenReport(row)}
                                  style={{ cursor: "pointer", fontWeight: 700, fontSize: "13px", color: "#0f172a" }}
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
                            {/* Actions */}
                        <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                          <div className="cv-actions-row" style={{ justifyContent: "center", display: "inline-flex", gap: "5px", alignItems: "center" }}>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-report"
                              onClick={() => handleOpenReport(row)}
                              title="View Full Fee Statement & Due Report"
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-pay"
                              onClick={() => handleOpenPay(row)}
                              title="Pay / Clear Outstanding Due"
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
                                title="Send WhatsApp Due Reminder"
                                style={{ background: "#f0fdf4", borderColor: "#bbf7d0", color: "#16a34a", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                              >
                                <MessageCircle size={13} />
                              </a>
                            )}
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

        {/* DEDICATED COMPREHENSIVE OUTSTANDING FEE STATEMENT & REPORT MODAL */}
        {showReportModal && reportStudent && (
          <div className="receipt-modal-overlay" onClick={() => setShowReportModal(false)}>
            <div className="receipt-modal-box report-dialog-box" onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div className="receipt-modal-header" style={{ background: "linear-gradient(135deg, #dc2626 0%, #991b1b 100%)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <FileBarChart2 size={20} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>Fee Statement &amp; Due Notice</h3>
                    <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.85)" }}>
                      Account ID: #{reportStudent.ID} &bull; Reg: {formatDateDisplay(reportStudent)}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="modal-icon-btn"
                    title="Print Statement"
                    style={{ background: "rgba(255,255,255,0.2)", border: "none", color: "#fff", padding: "6px 10px", borderRadius: "6px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: 700 }}
                  >
                    <Printer size={13} /> Print
                  </button>
                  <button
                    type="button"
                    style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", padding: "4px" }}
                    onClick={() => setShowReportModal(false)}
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Statement Body */}
              <div className="receipt-modal-body print-area">
                <div className="receipt-paper">
                  {/* Header */}
                  <div className="receipt-header-row">
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "28px", height: "28px", borderRadius: "6px", background: "#dc2626", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "14px" }}>
                          P
                        </div>
                        <div>
                          <div style={{ fontWeight: 900, fontSize: "16px", color: "#0f172a" }}>
                            PAHAL DESIGN EDUCATION
                          </div>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>
                            Official Student Fee Ledger &amp; Due Notice
                          </div>
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 800, color: "#dc2626", fontSize: "13px" }}>
                        FEE OVERDUE
                      </div>
                      <div style={{ fontSize: "11px", color: "#475569" }}>
                        Statement Date: {new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                      </div>
                    </div>
                  </div>

                  {/* Student Details Card */}
                  <div className="receipt-info-grid">
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>STUDENT NAME</div>
                      <div style={{ fontWeight: 800, fontSize: "14px", color: "#0f172a" }}>{reportStudent.name || "Student"}</div>
                      <div style={{ fontSize: "11px", color: "#475569" }}>ID: <b>{reportStudent.student_id || `#${reportStudent.ID}`}</b></div>
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>PRIMARY CONTACT</div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>{reportStudent.contact || "-"}</div>
                      <div style={{ fontSize: "11px", color: "#475569" }}>Email: {reportStudent.email || "N/A"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>ENROLLED PROGRAM</div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>{reportStudent.course || "General Course"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>BATCH &amp; CAMPUS</div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>
                        {reportStudent.batchname || "Regular Batch"} {reportStudent.city ? `(${reportStudent.city})` : ""}
                      </div>
                    </div>
                  </div>

                  {/* Financial Due Table */}
                  <table className="receipt-items-tbl">
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left" }}>Fee Item</th>
                        <th style={{ textAlign: "right", width: "140px" }}>Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <strong>Total Agreed Course Tuition Fee</strong>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>Academic lectures, studio sessions &amp; study packs</div>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 600 }}>
                          ₹ {Number(reportStudent.total_fee || reportStudent.calc_net_fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                      {Number(reportStudent.discount || 0) > 0 && (
                        <tr>
                          <td style={{ color: "#059669" }}>
                            <strong>Scholarship / Concession Applied</strong>
                            <div style={{ fontSize: "11px" }}>{reportStudent.discount_reason || "Fee concession"}</div>
                          </td>
                          <td style={{ textAlign: "right", fontWeight: 600, color: "#059669" }}>
                            - ₹ {Number(reportStudent.discount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      )}
                      <tr style={{ background: "#f8fafc" }}>
                        <td><strong>Net Payable Fee</strong></td>
                        <td style={{ textAlign: "right", fontWeight: 800, color: "#0f172a" }}>
                          ₹ {Number(reportStudent.calc_net_fee || reportStudent.net_fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                      <tr style={{ background: "#f0fdf4" }}>
                        <td style={{ color: "#047857" }}>
                          <strong>Total Fees Realized / Paid to Date</strong>
                          <div style={{ fontSize: "11px" }}>Verified via previous fee vouchers</div>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 900, color: "#047857", fontSize: "15px" }}>
                          ₹ {Number(reportStudent.calc_paid_amount || reportStudent.paid_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                      <tr style={{ background: "#fef2f2" }}>
                        <td style={{ color: "#b91c1c" }}>
                          <strong style={{ fontSize: "13px" }}>TOTAL OUTSTANDING BALANCE DUE</strong>
                          <div style={{ fontSize: "11px" }}>Payment overdue - immediate settlement required</div>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 900, color: "#b91c1c", fontSize: "16px" }}>
                          ₹ {Number(reportStudent.calc_due_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* WhatsApp Reminder Preview */}
                  <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "12px", borderRadius: "8px", marginTop: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, color: "#166534", fontSize: "12px", marginBottom: "4px" }}>
                      <MessageCircle size={14} /> WhatsApp Due Reminder Preview
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#15803d", fontStyle: "italic" }}>
                      "Dear {reportStudent.name}, Reminder from Pahal Design regarding your course fee for {reportStudent.course}. Outstanding balance due is ₹{Number(reportStudent.calc_due_amount || 0).toLocaleString("en-IN")}. Kindly clear the balance today. Thank you!"
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReportModal(false);
                      handleOpenPay(reportStudent);
                    }}
                    style={{ background: "#0284c7", color: "#fff", border: "none", padding: "8px 14px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px" }}
                  >
                    <CreditCard size={13} /> Clear / Pay Due Now
                  </button>
                  {reportStudent.contact && (
                    <a
                      href={`https://wa.me/${reportStudent.contact.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                        `Dear ${reportStudent.name}, reminder regarding your course fee (${reportStudent.course}). Your outstanding balance due is ₹${Number(reportStudent.calc_due_amount || 0).toLocaleString("en-IN")}. Kindly clear the payment at your earliest convenience. Thank you!`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ background: "#16a34a", color: "#fff", textDecoration: "none", padding: "8px 14px", borderRadius: "8px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px" }}
                    >
                      <MessageCircle size={13} /> Send WhatsApp Reminder
                    </a>
                  )}
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{ background: "#dc2626", color: "#ffffff", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px" }}
                  >
                    <Printer size={13} /> Print Notice
                  </button>
                  <button
                    type="button"
                    style={{ background: "#ffffff", border: "1px solid #cbd5e1", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer", fontSize: "12.5px" }}
                    onClick={() => setShowReportModal(false)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PAY FEE MODAL */}
        {showPayModal && payStudent && (
          <div className="receipt-modal-overlay">
            <div className="receipt-modal-box">
              <div className="receipt-modal-header" style={{ background: "linear-gradient(135deg, #0288d1 0%, #01579b 100%)" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>Record Fee Collection</h3>
                <button
                  type="button"
                  style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}
                  onClick={() => setShowPayModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSavePayment}>
                <div className="receipt-modal-body">
                  <div style={{ background: "#f1f5f9", borderLeft: "4px solid #0288d1", padding: "10px 14px", borderRadius: "4px", marginBottom: "16px", fontSize: "13px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span><strong>Student:</strong> {payStudent.name}</span>
                      <span><strong>ID:</strong> {payStudent.student_id || payStudent.ID}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span><strong>Course:</strong> {payStudent.course || "General"}</span>
                      <span><strong>Contact:</strong> {payStudent.contact || "-"}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span><strong>Net Fee:</strong> ₹{Number(payStudent.calc_net_fee || 0).toLocaleString("en-IN")}</span>
                      <span style={{ color: "#d9534f", fontWeight: "bold" }}>
                        Pending Due: ₹{Number(payStudent.calc_due_amount || 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Amount Collecting (₹) *</label>
                      <input
                        type="number"
                        className="custom-form-control"
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="Enter amount"
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Mode</label>
                      <Select
                        options={payPaymentModeOptions}
                        value={payPaymentModeOptions.find((opt) => opt.value === paymentMode) || payPaymentModeOptions[0]}
                        onChange={(opt) => setPaymentMode(opt ? opt.value : "UPI / Online")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Transaction / Ref ID</label>
                      <input
                        type="text"
                        className="custom-form-control"
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder="e.g. UPI Ref / Cheque No."
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Date</label>
                      <CustomDatePicker
                        value={paymentDate}
                        onChange={(val) => setPaymentDate(val)}
                        placeholder="YYYY-MM-DD"
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Remarks / Notes</label>
                    <input
                      type="text"
                      className="custom-form-control"
                      value={paymentRemarks}
                      onChange={(e) => setPaymentRemarks(e.target.value)}
                      placeholder="Optional remarks (installment no, bank name...)"
                    />
                  </div>
                </div>

                <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button
                    type="button"
                    style={{ background: "#fff", border: "1px solid #cbd5e1", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }}
                    onClick={() => setShowPayModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{ background: "#0288d1", color: "#fff", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }}
                    disabled={savingPayment}
                  >
                    {savingPayment ? "Saving..." : "Record Payment & Clear"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default OutstandingFeePage;
