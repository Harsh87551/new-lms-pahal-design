import React, { useState, useEffect, useCallback } from "react";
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
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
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
  const fetchReceivedFees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await crmAPI.getReceivedFees({
        search,
        course: selectedCourse,
        payment_mode: selectedPaymentMode,
        page,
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
    setPage(1);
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
    if (!rawDate) return "01 Jan 1970";
    try {
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return String(rawDate).slice(0, 11) || "01 Jan 1970";
      return d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "01 Jan 1970";
    }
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
        <div className="received-metrics-row">
          {/* Card 1: Total Received Revenue */}
          <div className="received-metric-card" style={{ borderTop: "4px solid #16a34a" }}>
            <div className="received-metric-lbl" style={{ color: "#16a34a" }}>
              <PiggyBank size={14} style={{ color: "#16a34a" }} /> Total Received Revenue
            </div>
            <div className="received-metric-val" style={{ color: "#16a34a" }}>
              ₹ {stats.totalReceivedRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Card 2: Collections Count */}
          <div className="received-metric-card" style={{ borderTop: "4px solid #0284c7" }}>
            <div className="received-metric-lbl" style={{ color: "#0284c7" }}>
              <Users size={14} style={{ color: "#0284c7" }} /> Collections Count
            </div>
            <div className="received-metric-val" style={{ color: "#0284c7" }}>
              {stats.collectionsCount.toLocaleString("en-IN")}
            </div>
          </div>

          {/* Card 3: Total Net Fees */}
          <div className="received-metric-card" style={{ borderTop: "4px solid #4f46e5" }}>
            <div className="received-metric-lbl" style={{ color: "#4f46e5" }}>
              <DollarSign size={14} style={{ color: "#4f46e5" }} /> Total Net Fees
            </div>
            <div className="received-metric-val" style={{ color: "#4f46e5" }}>
              ₹ {stats.totalNetFees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Card 4: Remaining Dues */}
          <div className="received-metric-card" style={{ borderTop: "4px solid #d97706" }}>
            <div className="received-metric-lbl" style={{ color: "#d97706" }}>
              <Clock size={14} style={{ color: "#d97706" }} /> Remaining Dues
            </div>
            <div className="received-metric-val" style={{ color: "#d97706" }}>
              ₹ {stats.remainingDues.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Filter Panel */}
        <div className="received-filter-card">
          <form onSubmit={handleApplyFilter}>
            <div className="received-filter-row">
              {/* Search */}
              <div>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Search Student / Ref
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type="text"
                    className="received-form-control"
                    placeholder="Name, ID, Mobile, Ref..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  <Search size={15} style={{ position: "absolute", right: "14px", top: "13px", color: "#94a3b8" }} />
                </div>
              </div>

              {/* Payment Mode */}
              <div style={{ minWidth: "180px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Payment Mode
                </label>
                <Select
                  options={paymentModeFilterOptions}
                  value={paymentModeFilterOptions.find((opt) => opt.value === selectedPaymentMode) || paymentModeFilterOptions[0]}
                  onChange={(opt) => {
                    setSelectedPaymentMode(opt ? opt.value : "");
                    setPage(1);
                  }}
                  isSearchable
                  styles={standard38SelectStyles}
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                />
              </div>

              {/* Course */}
              <div style={{ minWidth: "180px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Course
                </label>
                <Select
                  options={courseFilterOptions}
                  value={courseFilterOptions.find((opt) => opt.value === selectedCourse) || courseFilterOptions[0]}
                  onChange={(opt) => {
                    setSelectedCourse(opt ? opt.value : "");
                    setPage(1);
                  }}
                  isSearchable
                  styles={standard38SelectStyles}
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                />
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="submit" className="btn-received-apply">
                  <Filter size={14} /> Apply
                </button>
                <button type="button" className="btn-received-reset" onClick={handleResetFilter}>
                  <RefreshCw size={14} /> Reset
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Action Bar Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
            {selectedIds.length > 0 && (
              <div className="received-bulk-bar">
                <button
                  type="button"
                  style={{ color: "#d9534f", fontSize: "13px", fontWeight: "bold", background: "none", border: "none", cursor: "pointer", padding: "0 2px" }}
                  title="Delete Selected"
                  onClick={() => handleBulkAction("Delete")}
                >
                  ✕ Delete
                </button>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <button
                  type="button"
                  style={{ color: "#5cb85c", fontSize: "13px", fontWeight: "bold", background: "none", border: "none", cursor: "pointer", padding: "0 2px" }}
                  title="Mark Active"
                  onClick={() => handleBulkAction("ON")}
                >
                  ● Active
                </button>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <button
                  type="button"
                  style={{ color: "#d9534f", fontSize: "13px", fontWeight: "bold", background: "none", border: "none", cursor: "pointer", padding: "0 2px" }}
                  title="Mark Inactive"
                  onClick={() => handleBulkAction("OFF")}
                >
                  ● Inactive
                </button>
              </div>
            )}
            <div style={{ fontWeight: "bold", fontSize: "14px", textAlign: selectedIds.length > 0 ? "center" : "left", flex: selectedIds.length > 0 ? 1 : "none" }}>
              Record = {total.toLocaleString()}
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            {totalPages > 1 && (
              <div className="pagination">
                <span
                  onClick={() => page > 1 && setPage(page - 1)}
                  style={{ opacity: page <= 1 ? 0.5 : 1, cursor: page <= 1 ? "default" : "pointer" }}
                >
                  &laquo; Prev
                </span>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <span key={p} className={page === p ? "current" : ""} onClick={() => setPage(p)}>
                    {p}
                  </span>
                ))}
                <span
                  onClick={() => page < totalPages && setPage(page + 1)}
                  style={{ opacity: page >= totalPages ? 0.5 : 1, cursor: page >= totalPages ? "default" : "pointer" }}
                >
                  Next &raquo;
                </span>
              </div>
            )}
          </div>
        </div>

        {/* COMPACT DATA TABLE CONTAINER */}
        <div className="received-table-wrap">
          <table className="received-table compact-table">
            <thead>
              <tr className="received-theader">
                <th style={{ width: "65px", textAlign: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                    <input
                      type="checkbox"
                      title="Select All"
                      checked={fees.length > 0 && selectedIds.length === fees.length}
                      onChange={handleSelectAll}
                      style={{ cursor: "pointer" }}
                    />
                    <span>#</span>
                  </div>
                </th>
                <th style={{ textAlign: "left" }}>STUDENT DETAILS</th>
                <th style={{ width: "220px", textAlign: "left" }}>COURSE &amp; BATCH</th>
                <th style={{ width: "170px", textAlign: "right" }}>PAID REVENUE</th>
                <th style={{ width: "160px", textAlign: "left" }}>PAYMENT &amp; DATE</th>
                <th style={{ width: "155px", textAlign: "center" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "35px", color: "#64748b" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
                      <RefreshCw size={18} className="cv-spinning" /> Loading fee receipts from MySQL...
                    </div>
                  </td>
                </tr>
              ) : fees.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "35px", color: "#64748b", fontSize: "13px", fontWeight: "bold" }}>
                    <AlertCircle size={22} style={{ color: "#059669", marginBottom: "8px" }} />
                    <br />
                    No received fee transactions found matching filter criteria!
                  </td>
                </tr>
              ) : (
                fees.map((row) => {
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
                    <tr key={row.ID} className="received-tcontent compact-row">
                      {/* ID & Checkbox */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(row.ID)}
                            onChange={() => handleToggleSelect(row.ID)}
                            style={{ cursor: "pointer" }}
                          />
                          <span style={{ fontWeight: 700, color: "#64748b" }}>{row.ID}</span>
                        </div>
                      </td>

                      {/* Student Details (Avatar + Name + Student Code + Phone) */}
                      <td>
                        <div
                          style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}
                          onClick={() => handleOpenReport(row)}
                          title="Click to view full payment report"
                        >
                          <div
                            style={{
                              width: "34px",
                              height: "34px",
                              borderRadius: "50%",
                              background: avatar.bg,
                              color: avatar.color,
                              border: `1.5px solid ${avatar.border}`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 800,
                              fontSize: "12px",
                              flexShrink: 0,
                            }}
                          >
                            {initials}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13px" }}>
                              {stuName}
                            </div>
                            <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                              <span style={{ background: "#f1f5f9", padding: "1px 6px", borderRadius: "4px", fontWeight: 600 }}>
                                {stuId}
                              </span>
                              {stuContact !== "-" && (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                                  <Phone size={10} /> {stuContact}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Course & Batch */}
                      <td style={{ maxWidth: "220px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px", fontWeight: 700, color: "#1e293b", fontSize: "12.5px" }}>
                          <Layers size={12} style={{ color: "#4f46e5", flexShrink: 0 }} />
                          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={btchName && btchName !== "-" ? btchName : crsName}>
                            {btchName && btchName !== "-" ? btchName : `${crsName} Batch`}
                          </span>
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "4px" }}>
                          <BookOpen size={10} />
                          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={crsName}>
                            {crsName}
                          </span>
                        </div>
                      </td>

                      {/* Paid Revenue & Net Fee */}
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#16a34a" }}>
                          ₹ {paidNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          Net: ₹ {netNum.toLocaleString("en-IN")}
                          {dueNum <= 0 ? (
                            <span style={{ marginLeft: "5px", color: "#0284c7", fontWeight: 700 }}>• Cleared</span>
                          ) : (
                            <span style={{ marginLeft: "5px", color: "#dc2626", fontWeight: 700 }}>
                              • Due: ₹{dueNum.toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Payment Mode & Date */}
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px", fontWeight: 700, color: "#334155", fontSize: "12px" }}>
                          <CreditCard size={12} style={{ color: "#0284c7" }} />
                          <span>{pmode}</span>
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "4px" }}>
                          <Calendar size={10} /> {admDateFmt}
                        </div>
                      </td>

                      {/* Action */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                          <button
                            type="button"
                            className="btn-received-receipt"
                            onClick={() => handleOpenReport(row)}
                            title="View Full Fee Receipt & Report"
                            style={{ background: "#059669", borderColor: "#059669" }}
                          >
                            <Eye size={12} /> Report
                          </button>
                          <button
                            type="button"
                            className="btn-received-edit"
                            onClick={() => handleOpenEdit(row)}
                            title="Edit Student Fee Details"
                          >
                            <Edit2 size={11} />
                          </button>
                          {cleanMobile && (
                            <a
                              href={`https://wa.me/${fullMobile}?text=${waMsg}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-received-whatsapp"
                              title="Send WhatsApp Receipt"
                            >
                              <MessageCircle size={12} />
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

        {/* Table Footer Pagination */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
            Showing page {page} of {Math.max(1, totalPages)}
          </div>
          <div style={{ textAlign: "right" }}>
            {totalPages > 1 && (
              <div className="pagination">
                <span
                  onClick={() => page > 1 && setPage(page - 1)}
                  style={{ opacity: page <= 1 ? 0.5 : 1, cursor: page <= 1 ? "default" : "pointer" }}
                >
                  &laquo; Prev
                </span>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <span key={p} className={page === p ? "current" : ""} onClick={() => setPage(p)}>
                    {p}
                  </span>
                ))}
                <span
                  onClick={() => page < totalPages && setPage(page + 1)}
                  style={{ opacity: page >= totalPages ? 0.5 : 1, cursor: page >= totalPages ? "default" : "pointer" }}
                >
                  Next &raquo;
                </span>
              </div>
            )}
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
