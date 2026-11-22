import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CheckCircle,
  AlertTriangle,
  PlusCircle,
  Users,
  Search,
  Filter,
  RefreshCw,
  CreditCard,
  Phone,
  Edit2,
  MessageCircle,
  X,
  DollarSign,
  AlertCircle,
  PiggyBank,
  Clock,
  CheckSquare,
  Layers,
  BookOpen,
  FileText,
  Printer,
  Download,
  Receipt,
  Eye,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Hash,
  Building2,
  RotateCw,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles, toolbarFilterSelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import { formatDate } from "../utils/dateUtils";
import "./CoursesView.css";
import "./ReceivedFeePage.css";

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

const ReceivedFeePage = () => {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") || searchParams.get("student_id") || "";
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalReceivedRevenue: 0,
    collectionsCount: 0,
    totalNetFees: 0,
    remainingDues: 0,
  });

  // Filters
  const [searchInput, setSearchInput] = useState(initialSearch);
  const debouncedSearch = useDebounce(searchInput, 400);
  const [search, setSearch] = useState(initialSearch);
  const [selectedPaymentMode, setSelectedPaymentMode] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [coursesList, setCoursesList] = useState([]);

  // React Select Options
  const paymentModeFilterOptions = [
    { value: "", label: "All Payment Modes" },
    { value: "Cash", label: "Cash" },
    { value: "UPI / GPay / PhonePe", label: "UPI / GPay / PhonePe" },
    { value: "Net Banking / NEFT", label: "Net Banking / NEFT" },
    { value: "Credit / Debit Card", label: "Credit / Debit Card" },
    { value: "Cheque", label: "Cheque" },
  ];

  const courseFilterOptions =
    coursesList.length > 0
      ? [{ value: "", label: "All Courses" }, ...coursesList.map((c) => ({ value: c.name, label: c.name }))]
      : [{ value: "", label: "All Courses" }];

  const editPaymentModeOptions = [
    { value: "Cash", label: "Cash" },
    { value: "UPI / GPay / PhonePe", label: "UPI / GPay / PhonePe" },
    { value: "Net Banking / NEFT", label: "Net Banking / NEFT" },
    { value: "Credit / Debit Card", label: "Credit / Debit Card" },
    { value: "Cheque", label: "Cheque" },
  ];

  const editStatusOptions = [
    { value: "Paid", label: "Paid" },
    { value: "Partial", label: "Partial" },
    { value: "Unpaid", label: "Unpaid" },
  ];

  // Pagination & selection
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  // Derived live KPI stats with full safety fallbacks
  const displayTotalRevenue = useMemo(() => {
    if (Number(stats.totalReceivedRevenue) > 0) return Number(stats.totalReceivedRevenue);
    return fees.reduce((sum, f) => sum + (parseFloat(f.calc_paid_amount || f.paid_amount || f.amount) || 0), 0);
  }, [stats.totalReceivedRevenue, fees]);

  const displayCollectionsCount = useMemo(() => {
    if (Number(stats.collectionsCount) > 0) return Number(stats.collectionsCount);
    return total || fees.length;
  }, [stats.collectionsCount, total, fees.length]);

  const displayTotalNetFees = useMemo(() => {
    if (Number(stats.totalNetFees) > 0) return Number(stats.totalNetFees);
    return fees.reduce((sum, f) => sum + (parseFloat(f.calc_net_fee || f.net_fee || f.total_fee) || 0), 0);
  }, [stats.totalNetFees, fees]);

  const displayRemainingDues = useMemo(() => {
    if (Number(stats.remainingDues) > 0) return Number(stats.remainingDues);
    return fees.reduce((sum, f) => sum + (parseFloat(f.calc_due_amount) || 0), 0);
  }, [stats.remainingDues, fees]);

  // Edit Fee Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [editTotalFee, setEditTotalFee] = useState("");
  const [editPaidAmount, setEditPaidAmount] = useState("");
  const [editPaymentMode, setEditPaymentMode] = useState("Cash");
  const [editTransactionId, setEditTransactionId] = useState("");
  const [editStatus, setEditStatus] = useState("Paid");
  const [savingEdit, setSavingEdit] = useState(false);

  // Dedicated Fee Receipt / Transaction Report Modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportRecord, setReportRecord] = useState(null);

  // Load courses for filter dropdown
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await crmAPI.getOperationalSettings();
        if (res.data?.success && Array.isArray(res.data.courses)) {
          setCoursesList(
            res.data.courses.map((c) => ({
              id: c.ID,
              name: c.coursename || c.name || `Course #${c.ID}`,
            }))
          );
        }
      } catch (err) {
        console.error("Failed to load course settings:", err);
      }
    };
    loadSettings();
  }, []);

  // Fetch received fees
  const fetchReceivedFees = useCallback(async (overrideParams = null) => {
    setLoading(true);
    try {
      const searchVal = overrideParams && overrideParams.search !== undefined ? overrideParams.search : search;
      const courseVal = overrideParams && overrideParams.course !== undefined ? overrideParams.course : selectedCourse;
      const modeVal = overrideParams && overrideParams.payment_mode !== undefined ? overrideParams.payment_mode : selectedPaymentMode;
      const pageVal = overrideParams && overrideParams.page !== undefined ? overrideParams.page : page;

      const res = await crmAPI.getReceivedFees({
        search: searchVal,
        course: courseVal,
        payment_mode: modeVal,
        page: pageVal,
        limit,
      });
      if (res.data?.success) {
        setFees(res.data.fees || []);
        setTotal(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
        if (res.data.stats) {
          setStats({
            totalReceivedRevenue: Number(res.data.stats.totalReceivedRevenue || 0),
            collectionsCount: Number(res.data.stats.collectionsCount || 0),
            totalNetFees: Number(res.data.stats.totalNetFees || 0),
            remainingDues: Number(res.data.stats.remainingDues || 0),
          });
        }
      }
    } catch (err) {
      console.error("Failed to fetch received fees:", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCourse, selectedPaymentMode, page, limit]);

  useEffect(() => {
    fetchReceivedFees();
  }, [fetchReceivedFees]);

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
    setSelectedPaymentMode("");
    setSelectedCourse("");
    setSelectedIds([]);
    setPage(1);
    fetchReceivedFees({ search: "", course: "", payment_mode: "", page: 1 });
  };

  // Checkbox handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(fees.map((f) => f.ID));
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
      showWarning("Please select at least one record to perform action.");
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
      `Are you sure you want to ${actionText} ${selectedIds.length} selected record(s)?`,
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
        showSuccess(`Successfully executed ${actionText} on ${selectedIds.length} records.`);
        setSelectedIds([]);
        fetchReceivedFees();
      } else {
        showError(res.data?.message || "Failed to process bulk action.");
      }
    } catch (err) {
      showError(err.response?.data?.message || "Error processing bulk action.");
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (rec) => {
    setEditingRecord(rec);
    setEditTotalFee(rec.calc_net_fee ?? rec.total_fee ?? "");
    setEditPaidAmount(rec.calc_paid_amount ?? rec.paid_amount ?? "");
    setEditPaymentMode(rec.payment_mode || "Cash");
    setEditTransactionId(rec.transaction_id || "");
    setEditStatus(rec.paymentstatus || "Paid");
    setShowEditModal(true);
  };

  // Submit Edit
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingRecord) return;
    setSavingEdit(true);
    try {
      const res = await crmAPI.updateFeeRecord(editingRecord.ID, {
        total_fee: editTotalFee,
        paid_amount: editPaidAmount,
        payment_mode: editPaymentMode,
        transaction_id: editTransactionId,
        paymentstatus: editStatus,
      });
      if (res.data?.success) {
        showSuccess("Fee details updated successfully!");
        setShowEditModal(false);
        fetchReceivedFees();
        if (reportRecord && reportRecord.ID === editingRecord.ID) {
          setReportRecord((prev) => ({
            ...prev,
            calc_net_fee: editTotalFee,
            calc_paid_amount: editPaidAmount,
            calc_due_amount: Math.max(0, Number(editTotalFee) - Number(editPaidAmount)),
            payment_mode: editPaymentMode,
            transaction_id: editTransactionId,
            paymentstatus: editStatus,
          }));
        }
      } else {
        showError(res.data?.message || "Failed to update record.");
      }
    } catch (err) {
      showError(err.response?.data?.message || "Error updating fee details.");
    } finally {
      setSavingEdit(false);
    }
  };

  // Open Report Modal
  const handleOpenReport = (rec) => {
    setReportRecord(rec);
    setShowReportModal(true);
  };

  // Date formatter
  const formatDateDisplay = (rec) => {
    const rawDate = rec?.admission_date || rec?.register_date || rec?.date || rec?.createdon;
    return rawDate ? formatDate(rawDate) : "—";
  };

  const feeActions = (
    <div className="lead-header-actions">
      <Link to="/outstanding-fee" className="btn-dash-refresh">
        <AlertTriangle size={13} />
        <span>Outstanding Fees</span>
      </Link>
      <Link to="/add-student" className="btn-dash-create">
        <PlusCircle size={14} />
        <span>New Enrolment</span>
      </Link>
    </div>
  );

  return (
    <AdminLayout actions={feeActions}>
      <div className="received-fee-page">
        {/* Dynamic KPI Metric Summary Cards */}
        <div className="cv-kpi-grid">
          {/* Card 1: Total Received Revenue */}
          <div className="cv-kpi-card cv-card-green">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">TOTAL RECEIVED REVENUE</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-green">
                ₹ {displayTotalRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="cv-kpi-icon-box cv-box-green">
                <PiggyBank size={20} />
              </div>
            </div>
          </div>

          {/* Card 2: Collections Count */}
          <div className="cv-kpi-card cv-card-blue">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">COLLECTIONS COUNT</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value">
                {displayCollectionsCount.toLocaleString("en-IN")}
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
                ₹ {displayTotalNetFees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="cv-kpi-icon-box cv-box-purple">
                <DollarSign size={20} />
              </div>
            </div>
          </div>

          {/* Card 4: Remaining Dues */}
          <div className="cv-kpi-card cv-card-orange">
            <div className="cv-kpi-title-row">
              <span className="cv-kpi-label">REMAINING DUES</span>
            </div>
            <div className="cv-kpi-bottom-row">
              <div className="cv-kpi-value cv-val-orange">
                ₹ {displayRemainingDues.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="cv-kpi-icon-box cv-box-orange">
                <Clock size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar matching CoursesView */}
        <div className="cv-toolbar-card">
          <div className="cv-controls-group">
            {/* Payment Mode Filter */}
            <div className="cv-select-wrap">
              <CreditCard size={13} className="cv-select-lead-icon cv-lead-blue" />
              <Select
                styles={toolbarFilterSelectStyles}
                menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                isSearchable={false}
                options={paymentModeFilterOptions}
                value={paymentModeFilterOptions.find((opt) => opt.value === selectedPaymentMode) || paymentModeFilterOptions[0]}
                onChange={(opt) => {
                  setSelectedPaymentMode(opt ? opt.value : "");
                  setPage(1);
                }}
              />
            </div>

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

            {/* Refresh & Reset Button */}
            <button
              type="button"
              className={`cv-btn-icon-refresh ${loading ? "cv-spinning" : ""}`}
              onClick={handleResetFilter}
              title="Refresh received fees & reset all filters"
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
              placeholder="Search by student name, contact, login ID, ref..."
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
                  setSelectedPaymentMode("");
                  setSelectedCourse("");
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
                title="Active Transactions"
              />
              <button
                type="button"
                className="global-dot-inactive"
                title="Inactive Transactions"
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
                      <span key={`rf-top-ell-${idx}`} className="global-top-page-ellipsis">
                        ...
                      </span>
                    ) : (
                      <button
                        key={`rf-top-p-${item}`}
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
                      checked={fees.length > 0 && selectedIds.length === fees.length}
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
                      PAID REVENUE
                    </span>
                  </th>
                  <th style={{ width: "180px", minWidth: "160px" }}>
                    <span className="cv-th-content">
                      PAYMENT &amp; DATE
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
                ) : fees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="cv-empty-cell">
                      <div className="cv-empty-state">
                        <div className="cv-empty-icon-wrapper">
                          <Receipt size={36} className="cv-empty-icon" />
                        </div>
                        <h4>No Received Fees Found</h4>
                        <p>No received fee transactions found matching your filter criteria.</p>
                        {(search || selectedPaymentMode || selectedCourse) && (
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
                  fees.map((row, idx) => {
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
                    const pmode = row.payment_mode || "Cash";
                    const txnId = row.transaction_id || "-";
                    const admDateFmt = formatDateDisplay(row);
                    const avatar = getAvatarStyle(stuName, row.ID);
                    const initials = getInitials(stuName);
                    const snNumber = total - ((page - 1) * limit + idx);

                    // Clean contact no for WhatsApp
                    const cleanMobile = (stuContact || "").replace(/[^0-9]/g, "");
                    const fullMobile = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
                    const waMsg = encodeURIComponent(
                      `FEE PAYMENT RECEIPT\nDear ${stuName},\nThank you for your fee payment of ₹ ${paidNum.toLocaleString(
                        "en-IN",
                        { minimumFractionDigits: 2 }
                      )} for '${crsName}'.\nPayment Mode: ${pmode}\nRef No: ${txnId}\nRemaining Balance: ₹ ${dueNum.toLocaleString(
                        "en-IN",
                        { minimumFractionDigits: 2 }
                      )}.\nReceipt Date: ${admDateFmt}.`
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
                            aria-label={`Select transaction ${row.ID}`}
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
                                  title="Click to view full payment report"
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
                              title="View Full Fee Receipt & Report"
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              className="cv-action-btn cv-action-edit"
                              onClick={() => handleOpenEdit(row)}
                              title="Edit Student Fee Details"
                            >
                              <Edit2 size={13} />
                            </button>
                            {cleanMobile && (
                              <a
                                href={`https://wa.me/${fullMobile}?text=${waMsg}`}
                                target="_blank"
                                rel="noreferrer"
                                className="cv-action-btn cv-action-whatsapp"
                                title="Send WhatsApp Receipt"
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

                        {/* Paid Revenue */}
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                            <span style={{ fontSize: "14px", fontWeight: 800, color: "#15803d", letterSpacing: "-0.01em" }}>
                              ₹ {paidNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px" }}>
                              <span style={{ color: "#64748b" }}>Net: ₹{netNum.toLocaleString("en-IN")}</span>
                              {dueNum <= 0 ? (
                                <span style={{ color: "#0284c7", fontWeight: 700, background: "#f0f9ff", border: "1px solid #bae6fd", padding: "0 5px", borderRadius: "4px", fontSize: "10px" }}>
                                  ✓ Full Paid
                                </span>
                              ) : (
                                <span style={{ color: "#b45309", fontWeight: 700, background: "#fffbeb", border: "1px solid #fde68a", padding: "0 5px", borderRadius: "4px", fontSize: "10px" }}>
                                  Due: ₹{dueNum.toLocaleString("en-IN")}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Payment Mode & Date */}
                        <td style={{ whiteSpace: "nowrap" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "#f1f5f9", border: "1px solid #e2e8f0", color: "#334155", padding: "1px 6px", borderRadius: "4px", fontSize: "11px", fontWeight: 600 }}>
                                <CreditCard size={11} style={{ color: "#0284c7" }} />
                                {pmode}
                              </span>
                              {txnId && txnId !== "-" && (
                                <span style={{ fontSize: "10.5px", color: "#64748b", fontFamily: "monospace" }} title={`Ref: ${txnId}`}>
                                  #{txnId.slice(0, 10)}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "4px" }}>
                              <Calendar size={10} style={{ opacity: 0.7 }} />
                              {admDateFmt}
                            </div>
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
              Showing <b>{fees.length > 0 ? (page - 1) * limit + 1 : 0}</b> to{" "}
              <b>{Math.min(page * limit, total)}</b> of <b>{total.toLocaleString()}</b> transactions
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

        {/* DEDICATED COMPREHENSIVE FEE RECEIPT & REPORT MODAL */}
        {showReportModal && reportRecord && (
          <div className="receipt-modal-overlay" onClick={() => setShowReportModal(false)}>
            <div className="receipt-modal-box report-dialog-box" onClick={(e) => e.stopPropagation()}>
              {/* Modal Header */}
              <div className="receipt-modal-header" style={{ background: "linear-gradient(135deg, #059669 0%, #047857 100%)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Receipt size={20} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>Fee Receipt &amp; Payment Report</h3>
                    <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.85)" }}>
                      Receipt ID: #{reportRecord.ID} &bull; Reg Date: {formatDateDisplay(reportRecord)}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="modal-icon-btn"
                    title="Print Receipt"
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

              {/* Modal Body / Official Receipt Voucher */}
              <div className="receipt-modal-body print-area">
                <div className="receipt-paper">
                  {/* Institution Watermark & Header */}
                  <div className="receipt-header-row">
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "28px", height: "28px", borderRadius: "6px", background: "#059669", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "14px" }}>
                          P
                        </div>
                        <div>
                          <div style={{ fontWeight: 900, fontSize: "16px", color: "#0f172a", letterSpacing: "-0.3px" }}>
                            PAHAL DESIGN EDUCATION
                          </div>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>
                            National Premier Design, Architecture &amp; Fine Arts Coaching
                          </div>
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 800, color: "#059669", fontSize: "14px" }}>
                        FEE RECEIPT
                      </div>
                      <div style={{ fontSize: "11px", color: "#475569" }}>
                        Voucher: <b>REC-{reportRecord.ID}</b>
                      </div>
                      <div style={{ fontSize: "11px", color: "#475569" }}>
                        Date: {formatDateDisplay(reportRecord)}
                      </div>
                    </div>
                  </div>

                  {/* Student & Enrollment Info Card */}
                  <div className="receipt-info-grid">
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>STUDENT NAME</div>
                      <div style={{ fontWeight: 800, fontSize: "14px", color: "#0f172a" }}>{reportRecord.name || "Student"}</div>
                      <div style={{ fontSize: "11px", color: "#475569" }}>ID: <b>{reportRecord.student_id || `#${reportRecord.ID}`}</b></div>
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>CONTACT NUMBER</div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>{reportRecord.contact || "-"}</div>
                      <div style={{ fontSize: "11px", color: "#475569" }}>Email: {reportRecord.email || "N/A"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>ENROLLED COURSE</div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>{reportRecord.course || "General"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", color: "#64748b", fontWeight: 700 }}>BATCH &amp; CAMPUS</div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>
                        {reportRecord.batchname || "Regular Batch"} {reportRecord.city ? `(${reportRecord.city})` : ""}
                      </div>
                    </div>
                  </div>

                  {/* Payment Financial Breakdown Table */}
                  <table className="receipt-items-tbl">
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left" }}>Fee Description</th>
                        <th style={{ textAlign: "right", width: "140px" }}>Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <strong>Agreed Total Course Package Fee</strong>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>Comprehensive curriculum, test series &amp; study materials</div>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 600 }}>
                          ₹ {Number(reportRecord.total_fee || reportRecord.calc_net_fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                      {Number(reportRecord.discount || 0) > 0 && (
                        <tr>
                          <td style={{ color: "#059669" }}>
                            <strong>Scholarship / Fee Concession</strong>
                            <div style={{ fontSize: "11px" }}>{reportRecord.discount_reason || "Merit scholarship discount applied"}</div>
                          </td>
                          <td style={{ textAlign: "right", fontWeight: 600, color: "#059669" }}>
                            - ₹ {Number(reportRecord.discount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      )}
                      <tr style={{ background: "#f8fafc" }}>
                        <td>
                          <strong>Net Payable Tuition Fee</strong>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 800, color: "#0f172a" }}>
                          ₹ {Number(reportRecord.calc_net_fee || reportRecord.net_fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                      <tr style={{ background: "#ecfdf5" }}>
                        <td style={{ color: "#047857" }}>
                          <strong>AMOUNT RECEIVED / REALIZED IN THIS RECEIPT</strong>
                          <div style={{ fontSize: "11px" }}>Mode: {reportRecord.payment_mode || "Cash"} &bull; Ref: {reportRecord.transaction_id || "N/A"}</div>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 900, color: "#047857", fontSize: "15px" }}>
                          ₹ {Number(reportRecord.calc_paid_amount || reportRecord.paid_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ color: Number(reportRecord.calc_due_amount || 0) > 0 ? "#b91c1c" : "#0284c7" }}>
                          <strong>REMAINING BALANCE DUE</strong>
                          <div style={{ fontSize: "11px" }}>
                            {Number(reportRecord.calc_due_amount || 0) > 0 ? "Kindly clear the pending balance by next installment date" : "Course fees fully cleared"}
                          </div>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 800, color: Number(reportRecord.calc_due_amount || 0) > 0 ? "#b91c1c" : "#0284c7" }}>
                          ₹ {Number(reportRecord.calc_due_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Transaction Metadata Footer */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", background: "#f8fafc", padding: "12px", borderRadius: "6px", fontSize: "11.5px", marginTop: "12px" }}>
                    <div>
                      <div><strong>Payment Mode:</strong> {reportRecord.payment_mode || "Cash"}</div>
                      <div><strong>Transaction / Bank Ref:</strong> {reportRecord.transaction_id || "N/A"}</div>
                      <div><strong>Payment Status:</strong> {reportRecord.paymentstatus || (Number(reportRecord.calc_due_amount || 0) <= 0 ? "Cleared" : "Partial")}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div><strong>Counselor / Center:</strong> {reportRecord.counselor_id || "Admin Lead"}</div>
                      <div style={{ marginTop: "16px", fontStyle: "italic", color: "#64748b" }}>
                        Authorized Signature / Computer-Generated Receipt
                      </div>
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
                      handleOpenEdit(reportRecord);
                    }}
                    style={{ background: "#ffffff", border: "1px solid #cbd5e1", padding: "8px 14px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px" }}
                  >
                    <Edit2 size={13} /> Edit Record
                  </button>
                  {reportRecord.contact && (
                    <a
                      href={`https://wa.me/${reportRecord.contact.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                        `PAHAL DESIGN FEE RECEIPT: Received ₹ ${Number(reportRecord.calc_paid_amount || 0).toLocaleString("en-IN")} for ${reportRecord.course}. Ref: ${reportRecord.transaction_id || reportRecord.ID}. Remaining Due: ₹ ${Number(reportRecord.calc_due_amount || 0).toLocaleString("en-IN")}.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ background: "#16a34a", color: "#fff", textDecoration: "none", padding: "8px 14px", borderRadius: "8px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px" }}
                    >
                      <MessageCircle size={13} /> Send on WhatsApp
                    </a>
                  )}
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{ background: "#059669", color: "#ffffff", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px" }}
                  >
                    <Printer size={13} /> Print Official Receipt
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

        {/* EDIT FEE RECORD MODAL */}
        {showEditModal && editingRecord && (
          <div className="receipt-modal-overlay">
            <div className="receipt-modal-box">
              <div className="receipt-modal-header" style={{ background: "linear-gradient(135deg, #0288d1 0%, #01579b 100%)" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>Edit Fee Transaction</h3>
                <button
                  type="button"
                  style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}
                  onClick={() => setShowEditModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit}>
                <div className="receipt-modal-body">
                  <div style={{ background: "#f1f5f9", borderLeft: "4px solid #0288d1", padding: "10px 14px", borderRadius: "4px", marginBottom: "16px", fontSize: "13px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span><strong>Student:</strong> {editingRecord.name}</span>
                      <span><strong>ID:</strong> {editingRecord.student_id || editingRecord.ID}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span><strong>Course:</strong> {editingRecord.course || "General"}</span>
                      <span><strong>Contact:</strong> {editingRecord.contact || "-"}</span>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Net / Total Course Fee (₹)</label>
                      <input type="number" className="received-form-control" value={editTotalFee} onChange={(e) => setEditTotalFee(e.target.value)} />
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Paid Revenue (₹) *</label>
                      <input type="number" className="received-form-control" required value={editPaidAmount} onChange={(e) => setEditPaidAmount(e.target.value)} />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Mode</label>
                      <Select
                        options={editPaymentModeOptions}
                        value={editPaymentModeOptions.find((opt) => opt.value === editPaymentMode) || editPaymentModeOptions[0]}
                        onChange={(opt) => setEditPaymentMode(opt ? opt.value : "Cash")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Status</label>
                      <Select
                        options={editStatusOptions}
                        value={editStatusOptions.find((opt) => opt.value === editStatus) || editStatusOptions[0]}
                        onChange={(opt) => setEditStatus(opt ? opt.value : "Paid")}
                        isSearchable
                        styles={standard38SelectStyles}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Transaction / Ref No.</label>
                    <input
                      type="text"
                      className="received-form-control"
                      value={editTransactionId}
                      onChange={(e) => setEditTransactionId(e.target.value)}
                      placeholder="e.g. UPI Ref / Cheque No."
                    />
                  </div>
                </div>

                <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button
                    type="button"
                    style={{ background: "#fff", border: "1px solid #cbd5e1", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }}
                    onClick={() => setShowEditModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{ background: "#0288d1", color: "#fff", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }}
                    disabled={savingEdit}
                  >
                    {savingEdit ? "Updating..." : "Update Fee Record"}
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

export default ReceivedFeePage;
