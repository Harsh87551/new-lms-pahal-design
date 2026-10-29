import React, { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle, AlertTriangle, PlusCircle, Users, Search, Filter, RefreshCw, CreditCard, Phone, Edit2, MessageCircle, X, DollarSign, AlertCircle, PiggyBank, Clock, CheckSquare, Layers, BookOpen } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./ReceivedFeePage.css";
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
    const courseFilterOptions = coursesList.length > 0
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
    // Load courses for filter dropdown
    useEffect(() => {
        const loadSettings = async () => {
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
        }
        catch (err) {
            console.error("Failed to fetch received fees:", err);
        }
        finally {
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
            showWarning("Please select at least one record to perform action.");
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
                fetchReceivedFees();
            }
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to execute bulk action");
        }
    };
    // Open Edit Modal
    const handleOpenEdit = (rec) => {
        setEditingRecord(rec);
        setEditTotalFee(String(rec.calc_net_fee || rec.net_fee || rec.total_fee || "0"));
        setEditPaidAmount(String(rec.calc_paid_amount || rec.paid_amount || "0"));
        setEditPaymentMode(rec.payment_mode || "Cash");
        setEditTransactionId(rec.transaction_id || "");
        setEditStatus(rec.paymentstatus || "Paid");
        setShowEditModal(true);
    };
    // Submit Edit
    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editingRecord)
            return;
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
                alert("Fee details updated successfully!");
                setShowEditModal(false);
                fetchReceivedFees();
            }
            else {
                alert(res.data?.message || "Failed to update record.");
            }
        }
        catch (err) {
            alert(err.response?.data?.message || "Error updating fee details.");
        }
        finally {
            setSavingEdit(false);
        }
    };
    // Date formatter
    const formatDateDisplay = (rec) => {
        const rawDate = rec.admission_date || rec.register_date || rec.date || rec.createdon;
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
              <PiggyBank size={14} style={{ color: "#16a34a" }}/> Total Received Revenue
            </div>
            <div className="received-metric-val" style={{ color: "#16a34a" }}>
              ₹ {stats.totalReceivedRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Card 2: Collections Count */}
          <div className="received-metric-card" style={{ borderTop: "4px solid #0284c7" }}>
            <div className="received-metric-lbl" style={{ color: "#0284c7" }}>
              <Users size={14} style={{ color: "#0284c7" }}/> Collections Count
            </div>
            <div className="received-metric-val" style={{ color: "#0284c7" }}>
              {stats.collectionsCount.toLocaleString("en-IN")}
            </div>
          </div>

          {/* Card 3: Total Net Fees */}
          <div className="received-metric-card" style={{ borderTop: "4px solid #4f46e5" }}>
            <div className="received-metric-lbl" style={{ color: "#4f46e5" }}>
              <DollarSign size={14} style={{ color: "#4f46e5" }}/> Total Net Fees
            </div>
            <div className="received-metric-val" style={{ color: "#4f46e5" }}>
              ₹ {stats.totalNetFees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Card 4: Remaining Dues */}
          <div className="received-metric-card" style={{ borderTop: "4px solid #d97706" }}>
            <div className="received-metric-lbl" style={{ color: "#d97706" }}>
              <Clock size={14} style={{ color: "#d97706" }}/> Remaining Dues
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
                  <input type="text" className="received-form-control" placeholder="Name, ID, Mobile, Ref..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)}/>
                  <Search size={15} style={{ position: "absolute", right: "14px", top: "13px", color: "#94a3b8" }}/>
                </div>
              </div>

              {/* Payment Mode */}
              <div style={{ minWidth: "180px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Payment Mode
                </label>
                <Select options={paymentModeFilterOptions} value={paymentModeFilterOptions.find((opt) => opt.value === selectedPaymentMode) || paymentModeFilterOptions[0]} onChange={(opt) => {
            setSelectedPaymentMode(opt ? opt.value : "");
            setPage(1);
        }} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
              </div>

              {/* Course */}
              <div style={{ minWidth: "180px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Course
                </label>
                <Select options={courseFilterOptions} value={courseFilterOptions.find((opt) => opt.value === selectedCourse) || courseFilterOptions[0]} onChange={(opt) => {
            setSelectedCourse(opt ? opt.value : "");
            setPage(1);
        }} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="submit" className="btn-received-apply">
                  <Filter size={14}/> Apply
                </button>
                <button type="button" className="btn-received-reset" onClick={handleResetFilter}>
                  <RefreshCw size={14}/> Reset
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Action Bar Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
            {selectedIds.length > 0 && (<div className="received-bulk-bar">
                <button type="button" style={{ color: "#d9534f", fontSize: "13px", fontWeight: "bold", background: "none", border: "none", cursor: "pointer", padding: "0 2px" }} title="Delete Selected" onClick={() => handleBulkAction("Delete")}>
                  ✕ Delete
                </button>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <button type="button" style={{ color: "#5cb85c", fontSize: "13px", fontWeight: "bold", background: "none", border: "none", cursor: "pointer", padding: "0 2px" }} title="Mark Active" onClick={() => handleBulkAction("ON")}>
                  ● Active
                </button>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <button type="button" style={{ color: "#d9534f", fontSize: "13px", fontWeight: "bold", background: "none", border: "none", cursor: "pointer", padding: "0 2px" }} title="Mark Inactive" onClick={() => handleBulkAction("OFF")}>
                  ● Inactive
                </button>
              </div>)}
            <div style={{ fontWeight: "bold", fontSize: "14px", textAlign: selectedIds.length > 0 ? "center" : "left", flex: selectedIds.length > 0 ? 1 : "none" }}>
              Record = {total.toLocaleString()}
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            {totalPages > 1 && (<div className="pagination">
                <span onClick={() => page > 1 && setPage(page - 1)} style={{ opacity: page <= 1 ? 0.5 : 1, cursor: page <= 1 ? "default" : "pointer" }}>
                  &laquo; Prev
                </span>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (<span key={p} className={page === p ? "current" : ""} onClick={() => setPage(p)}>
                    {p}
                  </span>))}
                <span onClick={() => page < totalPages && setPage(page + 1)} style={{ opacity: page >= totalPages ? 0.5 : 1, cursor: page >= totalPages ? "default" : "pointer" }}>
                  Next &raquo;
                </span>
              </div>)}
          </div>
        </div>

        {/* Data Table Container */}
        <div className="received-table-wrap">
          <table className="received-table">
            <thead>
              <tr className="received-theader">
                <th style={{ width: "45px", textAlign: "center" }}>ID</th>
                <th style={{ width: "35px", textAlign: "center" }}>
                  <input type="checkbox" title="Select All" checked={fees.length > 0 && selectedIds.length === fees.length} onChange={handleSelectAll} style={{ cursor: "pointer" }}/>
                </th>
                <th style={{ textAlign: "left" }}>Student Details</th>
                <th style={{ width: "200px", textAlign: "left" }}>Batch</th>
                <th style={{ width: "110px", textAlign: "right" }}>Net Fee</th>
                <th style={{ width: "110px", textAlign: "right" }}>Paid Revenue</th>
                <th style={{ width: "140px", textAlign: "left" }}>Payment Mode &amp; Ref</th>
                <th style={{ width: "120px", textAlign: "center" }}>Balance Status</th>
                <th style={{ width: "135px", textAlign: "center" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (<tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Loading fee receipts from database...
                  </td>
                </tr>) : fees.length === 0 ? (<tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "30px", color: "#64748b", fontSize: "13px", fontWeight: "bold" }}>
                    <AlertCircle size={20} style={{ color: "#059669", marginBottom: "8px" }}/>
                    <br />
                    No received fee transactions found matching filter criteria!
                  </td>
                </tr>) : (fees.map((row) => {
            const netNum = Number(row.calc_net_fee || 0);
            const paidNum = Number(row.calc_paid_amount || 0);
            const dueNum = Number(row.calc_due_amount || 0);
            const stuName = row.name || "Unknown Student";
            const stuId = row.student_id || "-";
            const stuContact = row.contact || "-";
            const crsName = row.course || "General Course";
            const btchName = row.batchname || "-";
            const pmode = row.payment_mode || "Cash";
            const txnId = row.transaction_id || "-";
            const admDateFmt = formatDateDisplay(row);
            // Clean contact no for WhatsApp
            const cleanMobile = (stuContact || "").replace(/[^0-9]/g, "");
            const fullMobile = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
            const waMsg = encodeURIComponent(`FEE PAYMENT RECEIPT\nDear ${stuName},\nThank you for your fee payment of ₹ ${paidNum.toLocaleString("en-IN", { minimumFractionDigits: 2 })} for '${crsName}'.\nPayment Mode: ${pmode}\nRef No: ${txnId}\nRemaining Balance: ₹ ${dueNum.toLocaleString("en-IN", { minimumFractionDigits: 2 })}.\nReceipt Date: ${admDateFmt}.`);
            return (<tr key={row.ID} className="received-tcontent">
                      {/* ID */}
                      <td style={{ textAlign: "center", fontWeight: "bold", whiteSpace: "nowrap" }}>
                        {row.ID}
                      </td>

                      {/* Checkbox */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <input type="checkbox" checked={selectedIds.includes(row.ID)} onChange={() => handleToggleSelect(row.ID)} style={{ cursor: "pointer" }}/>
                      </td>

                      {/* Student Details */}
                      <td style={{ whiteSpace: "nowrap" }}>
                        <span style={{ fontWeight: 600, color: "#1e293b" }}>{stuName}</span>
                        <div style={{ fontSize: "11px", color: "#64748b", display: "flex", alignItems: "center", gap: "4px" }}>
                          <CreditCard size={11}/> ID: <b>{stuId}</b> | <Phone size={11}/> {stuContact}
                        </div>
                      </td>

                      {/* Batch (Course on Hover) */}
                      <td style={{ fontWeight: "bold", color: "#1e293b", whiteSpace: "nowrap", maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", cursor: "default" }} title={`Course: ${crsName}`}>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                          <Layers size={12} style={{ color: "#4f46e5", flexShrink: 0 }} />
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{btchName && btchName !== "-" ? btchName : (crsName ? `${crsName} Batch` : "General Batch")}</span>
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: "normal", display: "flex", alignItems: "center", gap: "4px" }}>
                          <BookOpen size={11}/> {crsName}
                        </div>
                      </td>

                      {/* Net Fee */}
                      <td style={{ textAlign: "right", fontWeight: "bold", color: "#475569", whiteSpace: "nowrap" }}>
                        ₹ {netNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Paid Revenue */}
                      <td style={{ textAlign: "right", fontWeight: "bold", color: "#5cb85c", whiteSpace: "nowrap" }}>
                        ₹ {paidNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Payment Mode & Ref */}
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "12px", display: "flex", alignItems: "center", gap: "4px" }}>
                          <CreditCard size={12}/> {pmode}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          Ref: <b>{txnId}</b>
                        </div>
                      </td>

                      {/* Balance Status */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        {dueNum <= 0 ? (<span style={{ color: "#0369a1", fontWeight: "bold", display: "inline-flex", alignItems: "center", gap: "3px" }}>
                            <CheckSquare size={12}/> Cleared
                          </span>) : (<span style={{ color: "#d9534f", fontWeight: "bold", display: "inline-flex", alignItems: "center", gap: "3px" }}>
                            <AlertCircle size={12}/> Due: ₹ {dueNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>)}
                      </td>

                      {/* Action */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: "4px" }}>
                          <button type="button" className="btn-received-edit" onClick={() => handleOpenEdit(row)} title="Edit Student Fee Details">
                            <Edit2 size={11}/> Edit
                          </button>
                          {cleanMobile && (<a href={`https://wa.me/${fullMobile}?text=${waMsg}`} target="_blank" rel="noreferrer" className="btn-received-receipt" title="Send WhatsApp Fee Receipt">
                              <MessageCircle size={11}/> Receipt
                            </a>)}
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        {/* Table Footer Pagination */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
            Showing page {page} of {Math.max(1, totalPages)}
          </div>
          <div style={{ textAlign: "right" }}>
            {totalPages > 1 && (<div className="pagination">
                <span onClick={() => page > 1 && setPage(page - 1)} style={{ opacity: page <= 1 ? 0.5 : 1, cursor: page <= 1 ? "default" : "pointer" }}>
                  &laquo; Prev
                </span>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (<span key={p} className={page === p ? "current" : ""} onClick={() => setPage(p)}>
                    {p}
                  </span>))}
                <span onClick={() => page < totalPages && setPage(page + 1)} style={{ opacity: page >= totalPages ? 0.5 : 1, cursor: page >= totalPages ? "default" : "pointer" }}>
                  Next &raquo;
                </span>
              </div>)}
          </div>
        </div>

        {/* EDIT FEE RECORD MODAL */}
        {showEditModal && editingRecord && (<div className="receipt-modal-overlay">
            <div className="receipt-modal-box">
              <div className="receipt-modal-header" style={{ background: "linear-gradient(135deg, #0288d1 0%, #01579b 100%)" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700 }}>Edit Fee Transaction</h3>
                <button type="button" style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }} onClick={() => setShowEditModal(false)}>
                  <X size={18}/>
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
                      <input type="number" className="received-form-control" value={editTotalFee} onChange={(e) => setEditTotalFee(e.target.value)}/>
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Paid Revenue (₹) *</label>
                      <input type="number" className="received-form-control" required value={editPaidAmount} onChange={(e) => setEditPaidAmount(e.target.value)}/>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Mode</label>
                      <Select options={editPaymentModeOptions} value={editPaymentModeOptions.find((opt) => opt.value === editPaymentMode) || editPaymentModeOptions[0]} onChange={(opt) => setEditPaymentMode(opt ? opt.value : "Cash")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Payment Status</label>
                      <Select options={editStatusOptions} value={editStatusOptions.find((opt) => opt.value === editStatus) || editStatusOptions[0]} onChange={(opt) => setEditStatus(opt ? opt.value : "Paid")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", display: "block", marginBottom: "4px" }}>Transaction / Ref No.</label>
                    <input type="text" className="received-form-control" value={editTransactionId} onChange={(e) => setEditTransactionId(e.target.value)} placeholder="e.g. UPI Ref / Cheque No."/>
                  </div>
                </div>

                <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button type="button" style={{ background: "#fff", border: "1px solid #cbd5e1", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }} onClick={() => setShowEditModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" style={{ background: "#0288d1", color: "#fff", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }} disabled={savingEdit}>
                    {savingEdit ? "Updating..." : "Update Fee Record"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default ReceivedFeePage;
