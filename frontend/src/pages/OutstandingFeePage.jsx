import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, PlusCircle, CheckCircle, Users, Search, Filter, RefreshCw, CreditCard, Phone, MessageCircle, X, DollarSign, Layers, BookOpen } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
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
        setPage(1);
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
    const feeActions = (
      <div className="lead-header-actions">
        <Link to="/fees" className="btn-dash-refresh">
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
      <AdminLayout actions={feeActions}>
        <div className="outstanding-php-container">
          {/* Dynamic KPI Metric Summary Cards */}
        <div className="metrics-row">
          <div className="metric-card" style={{ borderTop: "4px solid #dc2626" }}>
            <div className="metric-lbl">
              <AlertTriangle size={14} style={{ color: "#dc2626" }}/> Total Outstanding Due
            </div>
            <div className="metric-val" style={{ color: "#dc2626" }}>
              ₹ {stats.totalOutstandingDue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="metric-card" style={{ borderTop: "4px solid #d97706" }}>
            <div className="metric-lbl">
              <Users size={14} style={{ color: "#d97706" }}/> Pending Students
            </div>
            <div className="metric-val" style={{ color: "#d97706" }}>
              {stats.pendingStudents.toLocaleString("en-IN")}
            </div>
          </div>

          <div className="metric-card" style={{ borderTop: "4px solid #4f46e5" }}>
            <div className="metric-lbl">
              <DollarSign size={14} style={{ color: "#4f46e5" }}/> Total Net Fees
            </div>
            <div className="metric-val" style={{ color: "#4f46e5" }}>
              ₹ {stats.totalNetFees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="metric-card" style={{ borderTop: "4px solid #16a34a" }}>
            <div className="metric-lbl">
              <CheckCircle size={14} style={{ color: "#16a34a" }}/> Amount Collected
            </div>
            <div className="metric-val" style={{ color: "#16a34a" }}>
              ₹ {stats.amountCollected.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Filter Panel */}
        <div className="filter-card">
          <form onSubmit={handleApplyFilter}>
            <div className="filter-row">
              <div>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Search Student
                </label>
                <div style={{ position: "relative" }}>
                  <input type="text" className="custom-form-control" placeholder="Student Name, ID, Mobile..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)}/>
                  <Search size={15} style={{ position: "absolute", right: "14px", top: "13px", color: "#94a3b8" }}/>
                </div>
              </div>

              <div style={{ minWidth: "180px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Filter by Course
                </label>
                <Select options={courseFilterOptions} value={courseFilterOptions.find((opt) => opt.value === selectedCourse) || courseFilterOptions[0]} onChange={(opt) => {
            setSelectedCourse(opt ? opt.value : "");
            setPage(1);
        }} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
              </div>

              <div style={{ minWidth: "180px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px", display: "block" }}>
                  Filter by Branch
                </label>
                <Select options={branchFilterOptions} value={branchFilterOptions.find((opt) => opt.value === selectedBranch) || branchFilterOptions[0]} onChange={(opt) => {
            setSelectedBranch(opt ? opt.value : "");
            setPage(1);
        }} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button type="submit" className="btn-filter-danger">
                  <Filter size={14}/> Filter
                </button>
                <button type="button" className="btn-filter-default" onClick={handleResetFilter}>
                  <RefreshCw size={14}/> Reset
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Action Bar Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
            {selectedIds.length > 0 && (<div className="bulk-actions-container">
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
        <div className="php-table-wrap">
          <table className="exact-php-tbl">
            <thead>
              <tr className="theader">
                <th style={{ width: "45px", textAlign: "center" }}>ID</th>
                <th style={{ width: "35px", textAlign: "center" }}>
                  <input type="checkbox" title="Select All" checked={students.length > 0 && selectedIds.length === students.length} onChange={handleSelectAll} style={{ cursor: "pointer" }}/>
                </th>
                <th style={{ textAlign: "left" }}>Student Details</th>
                <th style={{ width: "200px", textAlign: "left" }}>Batch</th>
                <th style={{ width: "110px", textAlign: "right" }}>Net Fee</th>
                <th style={{ width: "100px", textAlign: "right" }}>Paid Amount</th>
                <th style={{ width: "125px", textAlign: "right" }}>Balance Due</th>
                <th style={{ width: "110px", textAlign: "center" }}>Reg / Adm Date</th>
                <th style={{ width: "145px", textAlign: "center" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (<tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Loading outstanding fees from database...
                  </td>
                </tr>) : students.length === 0 ? (<tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "30px", color: "#64748b", fontSize: "13px", fontWeight: "bold" }}>
                    <CheckCircle size={22} style={{ color: "#16a34a", marginBottom: "8px" }}/>
                    <br />
                    No outstanding fees pending! All student fees are fully cleared.
                  </td>
                </tr>) : (students.map((row) => {
            const netNum = Number(row.calc_net_fee || 0);
            const paidNum = Number(row.calc_paid_amount || 0);
            const dueNum = Number(row.calc_due_amount || 0);
            const stuName = row.name || "Unknown Student";
            const stuId = row.student_id || "-";
            const stuContact = row.contact || "-";
            const crsName = row.course || "General Course";
            const btchName = row.batchname || "-";
            const admDateFmt = formatDateDisplay(row);
            // Clean contact no for WhatsApp
            const cleanMobile = (stuContact || "").replace(/[^0-9]/g, "");
            const fullMobile = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
            const waMsg = encodeURIComponent(`Dear ${stuName},\nReminder regarding your course fee (${crsName}). Your outstanding balance due is ₹ ${dueNum.toLocaleString("en-IN", { minimumFractionDigits: 2 })}. Kindly clear the payment at your earliest convenience. Thank you!`);
            return (<tr key={row.ID} className="tcontent">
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

                      {/* Paid Amount */}
                      <td style={{ textAlign: "right", fontWeight: "bold", color: "#5cb85c", whiteSpace: "nowrap" }}>
                        ₹ {paidNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Balance Due */}
                      <td style={{ textAlign: "right", fontWeight: "bold", color: "#d9534f", whiteSpace: "nowrap" }}>
                        ₹ {dueNum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Reg / Adm Date */}
                      <td style={{ textAlign: "center", fontSize: "11px", color: "#555", whiteSpace: "nowrap" }}>
                        {admDateFmt}
                      </td>

                      {/* Action */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: "4px" }}>
                          <button type="button" className="btn-xs-pay" onClick={() => handleOpenPayModal(row)} title="Record Fee Payment">
                            <CreditCard size={11}/> Pay Fee
                          </button>
                          {cleanMobile && (<a href={`https://wa.me/${fullMobile}?text=${waMsg}`} target="_blank" rel="noreferrer" className="btn-xs-remind" title="Send WhatsApp Fee Reminder">
                              <MessageCircle size={11}/> Remind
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
