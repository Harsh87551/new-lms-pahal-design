import React, { useState, useEffect, useCallback } from "react";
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
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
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
  const fetchOutstandingFees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await crmAPI.getOutstandingFees({
        search,
        course: selectedCourse,
        branchid: selectedBranch,
        page,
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
    setPage(1);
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
        student_id: payStudent.ID,
        amount: payAmount,
        payment_mode: paymentMode,
        transaction_id: transactionId,
        payment_date: paymentDate,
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
    </div>
  );

  return (
    <AdminLayout actions={outstandingActions}>
      <div className="outstanding-php-container">
        {/* Metric Summary Cards */}
        <div className="metrics-row">
          {/* Card 1: Total Outstanding Dues */}
          <div className="metric-card" style={{ borderTop: "4px solid #ef4444" }}>
            <div className="metric-lbl" style={{ color: "#ef4444" }}>
              <Clock size={14} style={{ color: "#ef4444" }} /> Total Outstanding Dues
            </div>
            <div className="metric-val" style={{ color: "#ef4444" }}>
              ₹ {stats.totalOutstandingDue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Card 2: Pending Students */}
          <div className="metric-card" style={{ borderTop: "4px solid #f97316" }}>
            <div className="metric-lbl" style={{ color: "#f97316" }}>
              <Users size={14} style={{ color: "#f97316" }} /> Pending Students
            </div>
            <div className="metric-val" style={{ color: "#f97316" }}>
              {stats.pendingStudents.toLocaleString("en-IN")}
            </div>
          </div>

          {/* Card 3: Total Net Fees */}
          <div className="metric-card" style={{ borderTop: "4px solid #4f46e5" }}>
            <div className="metric-lbl" style={{ color: "#4f46e5" }}>
              <DollarSign size={14} style={{ color: "#4f46e5" }} /> Total Net Fees
            </div>
            <div className="metric-val" style={{ color: "#4f46e5" }}>
              ₹ {stats.totalNetFees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Card 4: Amount Collected */}
          <div className="metric-card" style={{ borderTop: "4px solid #10b981" }}>
            <div className="metric-lbl" style={{ color: "#10b981" }}>
              <PiggyBank size={14} style={{ color: "#10b981" }} /> Amount Collected
            </div>
            <div className="metric-val" style={{ color: "#10b981" }}>
              ₹ {stats.amountCollected.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Filter Panel */}
        <div className="filter-card">
          <form onSubmit={handleApplyFilter}>
            <div className="filter-row">
              {/* Search */}
              <div>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Search Student
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type="text"
                    className="custom-form-control"
                    placeholder="Name, ID, Mobile, Course..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  <Search size={15} style={{ position: "absolute", right: "14px", top: "13px", color: "#94a3b8" }} />
                </div>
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

              {/* Branch */}
              <div style={{ minWidth: "180px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Branch / Campus
                </label>
                <Select
                  options={branchFilterOptions}
                  value={branchFilterOptions.find((opt) => opt.value === selectedBranch) || branchFilterOptions[0]}
                  onChange={(opt) => {
                    setSelectedBranch(opt ? opt.value : "");
                    setPage(1);
                  }}
                  isSearchable
                  styles={standard38SelectStyles}
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                />
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="submit" className="btn-filter-danger">
                  <Filter size={14} /> Apply
                </button>
                <button type="button" className="btn-filter-default" onClick={handleResetFilter}>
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
              <div className="bulk-actions-container">
                <button type="button" className="bulk-btn-del" title="Delete Selected" onClick={() => handleBulkAction("Delete")}>
                  ✕ Delete
                </button>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <button type="button" className="bulk-btn-act" title="Mark Active" onClick={() => handleBulkAction("ON")}>
                  ● Active
                </button>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <button type="button" className="bulk-btn-inact" title="Mark Inactive" onClick={() => handleBulkAction("OFF")}>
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
        <div className="php-table-wrap">
          <table className="exact-php-tbl compact-table">
            <thead>
              <tr className="theader">
                <th style={{ width: "65px", textAlign: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                    <input
                      type="checkbox"
                      title="Select All"
                      checked={students.length > 0 && selectedIds.length === students.length}
                      onChange={handleSelectAll}
                      style={{ cursor: "pointer" }}
                    />
                    <span>#</span>
                  </div>
                </th>
                <th style={{ textAlign: "left" }}>STUDENT DETAILS</th>
                <th style={{ width: "220px", textAlign: "left" }}>COURSE &amp; BATCH</th>
                <th style={{ width: "170px", textAlign: "right" }}>OUTSTANDING DUE</th>
                <th style={{ width: "140px", textAlign: "center" }}>REG DATE</th>
                <th style={{ width: "165px", textAlign: "center" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "35px", color: "#64748b" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
                      <RefreshCw size={18} className="cv-spinning" /> Loading pending fee accounts...
                    </div>
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "35px", color: "#64748b", fontSize: "13px", fontWeight: "bold" }}>
                    <CheckCircle size={24} style={{ color: "#16a34a", marginBottom: "8px" }} />
                    <br />
                    No outstanding fees pending! All student accounts are fully cleared.
                  </td>
                </tr>
              ) : (
                students.map((row) => {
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
                    <tr key={row.ID} className="tcontent compact-row">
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
                          title="Click to view full statement"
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

                      {/* Outstanding Due & Net Fee */}
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ fontSize: "13.5px", fontWeight: 900, color: "#dc2626" }}>
                          ₹ {dueNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          Net: ₹ {netNum.toLocaleString("en-IN")} | Paid: ₹ {paidNum.toLocaleString("en-IN")}
                        </div>
                      </td>

                      {/* Registration Date */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap", fontSize: "12px", color: "#475569" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <Calendar size={11} style={{ color: "#64748b" }} /> {admDateFmt}
                        </div>
                      </td>

                      {/* Actions */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                          <button
                            type="button"
                            className="btn-xs-report"
                            onClick={() => handleOpenReport(row)}
                            title="View Full Fee Statement & Due Report"
                          >
                            <Eye size={12} /> Statement
                          </button>
                          <button
                            type="button"
                            className="btn-xs-pay"
                            onClick={() => handleOpenPay(row)}
                            title="Pay / Clear Outstanding Due"
                          >
                            <CreditCard size={11} /> Pay
                          </button>
                          {cleanMobile && (
                            <a
                              href={`https://wa.me/${fullMobile}?text=${waMsg}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-xs-remind"
                              title="Send WhatsApp Reminder"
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
