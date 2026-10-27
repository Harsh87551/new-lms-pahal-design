import React, { useState, useEffect } from "react";
import { List, PlusSquare, Edit, Trash2, X, ChevronLeft, ChevronRight } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import useDebounce from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./PageStructure.css";
import "./ReceivedFeePage.css";

const FeeDetailsPage = () => {
    const [fees, setFees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 400);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(25);
    const [total, setTotal] = useState(0);
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingFee, setEditingFee] = useState(null);
    // Form states
    const [formName, setFormName] = useState("");
    const [formStudentId, setFormStudentId] = useState("");
    const [formCourse, setFormCourse] = useState("");
    const [formTotalFee, setFormTotalFee] = useState("50000");
    const [formPaidAmount, setFormPaidAmount] = useState("25000");
    const [formPaymentMode, setFormPaymentMode] = useState("UPI / Online");
    const [formStatus, setFormStatus] = useState("Paid");
    const paymentModeOptions = [
        { value: "UPI / Online", label: "UPI / Online" },
        { value: "Cash", label: "Cash" },
        { value: "Bank Transfer", label: "Bank Transfer / NEFT" },
        { value: "Cheque / DD", label: "Cheque / Demand Draft" },
    ];
    const feeStatusOptions = [
        { value: "Paid", label: "Paid (Full or Partial)" },
        { value: "Unpaid", label: "Unpaid / Due" },
    ];
    const fetchFees = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getFees({ search: debouncedSearch, page, limit: pageSize });
            if (res.data.success) {
                setFees(res.data.fees || []);
                setTotal(res.data.total || 0);
            }
        }
        catch (e) {
            console.error(e);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchFees();
    }, [page, debouncedSearch]);
    const totalPaidSum = fees.reduce((acc, f) => acc + Number(f.paid_amount || 0), 0);
    const totalNetSum = fees.reduce((acc, f) => acc + Number(f.net_fee || f.total_fee || 0), 0);
    const totalPendingSum = Math.max(0, totalNetSum - totalPaidSum);
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(fees.map((f) => f.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelect = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    const handleBatch = async (action) => {
        if (selectedIds.length === 0) {
            showWarning("Please select records first!");
            return;
        }
        const confirmed = await showConfirm(`Are you sure you want to perform action "${action}" on ${selectedIds.length} fee transaction(s)?`, {
            title: "Confirm Action",
            confirmButtonText: "Yes, Proceed",
            isDanger: false,
        });
        if (!confirmed)
            return;
        showSuccess(`Batch action: ${action} on ${selectedIds.length} fee transaction(s).`);
        setSelectedIds([]);
    };
    const handleDeleteFee = async (id) => {
        const confirmed = await showConfirm("Are you sure you want to clear fee balance for this student?", {
            title: "Confirm Delete",
            confirmButtonText: "Yes, Clear",
            isDanger: true,
        });
        if (!confirmed)
            return;
        try {
            await crmAPI.deleteFeeRecord(id);
            showSuccess("Fee record cleared successfully!");
            fetchFees();
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to clear fee record.");
        }
    };
    const openAddModal = () => {
        setEditingFee(null);
        setFormName("");
        setFormStudentId(`STU${Date.now().toString().slice(-5)}`);
        setFormCourse("NIFT Regular");
        setFormTotalFee("50000");
        setFormPaidAmount("25000");
        setFormPaymentMode("UPI / Online");
        setFormStatus("Paid");
        setShowAddModal(true);
    };
    const openEditModal = (fee) => {
        setEditingFee(fee);
        setFormName(fee.name || "");
        setFormStudentId(fee.student_id || "");
        setFormCourse(fee.course || "");
        setFormTotalFee(fee.total_fee || "0");
        setFormPaidAmount(fee.paid_amount || "0");
        setFormPaymentMode(fee.payment_mode || "UPI / Online");
        setFormStatus(fee.paymentstatus || "Paid");
        setShowAddModal(true);
    };
    const handleSaveFee = async (e) => {
        e.preventDefault();
        if (!formStudentId.trim() || !formPaidAmount) {
            alert("Student ID and amount required");
            return;
        }
        try {
            if (editingFee) {
                await crmAPI.updateFeeRecord(editingFee.ID, {
                    total_fee: formTotalFee,
                    paid_amount: formPaidAmount,
                    paymentstatus: formStatus,
                    payment_mode: formPaymentMode,
                });
                alert("Fee transaction updated successfully!");
            }
            else {
                await crmAPI.recordFeeReceipt({
                    student_id: formStudentId,
                    amount: formPaidAmount,
                    payment_mode: formPaymentMode,
                    transaction_date: new Date().toISOString().slice(0, 10),
                });
                alert("Fee receipt recorded successfully!");
            }
            setShowAddModal(false);
            fetchFees();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to save fee record.");
        }
    };
    const totalPages = Math.ceil(total / pageSize) || 1;

    const feeActions = (
      <div className="lead-header-actions">
        <button
          type="button"
          className="btn-dash-create"
          onClick={openAddModal}
        >
          <PlusSquare size={13} />
          <span>Record New Fee Receipt</span>
        </button>
      </div>
    );

    return (<AdminLayout actions={feeActions}>
      <div className="content-wrapper">
        {/* Main Content */}
        <section className="content-original">
          <div className="row">
            <div className="col-xs-12">
              <div className="nav-tabs-custom">
                <div className="tab-content">
                  {/* Toolbar */}
                  <div className="box-header-toolbar">
                    <table width="100%" border={0}>
                      <tbody>
                        <tr>
                          <td>
                            <button type="button" className="btn-add-page" onClick={openAddModal}>
                              <PlusSquare size={13}/> RECORD NEW FEE RECEIPT
                            </button>
                          </td>
                          <td align="right" style={{ fontSize: "12px" }}>
                            <input type="text" className="toolbar-search-input" placeholder="Student ID, name, contact..." value={search} onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
        }}/>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Metric Cards */}
                  <div className="small-boxes-row">
                    <div className="small-box-col">
                      <div className="small-box bg-green-gradient">
                        <div className="inner">
                          Collected Fees : <b>₹{totalPaidSum.toLocaleString()}</b>
                        </div>
                      </div>
                    </div>
                    <div className="small-box-col">
                      <div className="small-box bg-yellow-gradient">
                        <div className="inner">
                          Outstanding Balances : <b>₹{totalPendingSum.toLocaleString()}</b>
                        </div>
                      </div>
                    </div>
                    <div className="small-box-col">
                      <div className="small-box bg-red-gradient">
                        <div className="inner">
                          Net Course Revenue : <b>₹{totalNetSum.toLocaleString()}</b>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Batch Actions Bar */}
                  {selectedIds.length > 0 && (<div style={{
                background: "#fafafa",
                padding: "8px 12px",
                border: "1px solid #e1e4e8",
                borderRadius: "3px",
                marginBottom: "12px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
            }}>
                      <span style={{ fontSize: "12px", fontWeight: "bold", color: "#555" }}>
                        Batch Action ({selectedIds.length} selected):
                      </span>
                      <button type="button" onClick={() => handleBatch("Mark Reviewed")} style={{
                padding: "3px 10px",
                fontSize: "11px",
                background: "#00a65a",
                color: "#fff",
                border: "none",
                borderRadius: "3px",
                cursor: "pointer",
            }}>
                        Acknowledge Selected
                      </button>
                    </div>)}

                  {/* Table */}
                  {loading ? (<div style={{ textAlign: "center", padding: "40px", color: "#666" }}>
                      Loading fee transactions from MySQL...
                    </div>) : fees.length === 0 ? (<div style={{
                textAlign: "center",
                padding: "40px",
                color: "#0000FF",
                fontWeight: "bold",
            }}>
                      No fee transactions found in MySQL database.
                    </div>) : (<div className="table-responsive" style={{ overflowX: "auto", width: "100%", WebkitOverflowScrolling: "touch" }}><table className="exact-php-table" id="tblData" cellPadding={1} cellSpacing={1}>
                      <thead>
                        <tr className="header-row">
                          <th style={{ width: "40px" }}>ID</th>
                          <th style={{ width: "30px" }}>
                            <input type="checkbox" style={{ cursor: "pointer" }} checked={fees.length > 0 && selectedIds.length === fees.length} onChange={toggleSelectAll}/>
                          </th>
                          <th style={{ width: "95px" }}>Student ID</th>
                          <th style={{ width: "90px", textAlign: "left", paddingLeft: "10px" }}>
                            Payment Status
                          </th>
                          <th style={{ textAlign: "left", paddingLeft: "10px" }}>
                            Student Name
                          </th>
                          <th style={{ width: "115px", textAlign: "left", paddingLeft: "10px" }}>
                            Contact
                          </th>
                          <th style={{ width: "135px", textAlign: "left", paddingLeft: "10px" }}>
                            Course
                          </th>
                          <th style={{ width: "105px", textAlign: "right", paddingRight: "10px" }}>
                            Total Fee
                          </th>
                          <th style={{ width: "105px", textAlign: "right", paddingRight: "10px" }}>
                            Net Fee
                          </th>
                          <th style={{ width: "115px", textAlign: "right", paddingRight: "10px" }}>
                            Paid Amount
                          </th>
                          <th style={{ width: "105px", textAlign: "left", paddingLeft: "10px" }}>
                            Payment Mode
                          </th>
                          <th style={{ width: "65px" }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fees.map((row, idx) => (<tr key={row.ID} className={idx % 2 === 0 ? "row-white" : "row-ghost"} style={{ height: "30px", textAlign: "center" }}>
                            <td>
                              <b>{row.ID}</b>
                            </td>
                            <td>
                              <input type="checkbox" style={{ cursor: "pointer" }} checked={selectedIds.includes(row.ID)} onChange={() => toggleSelect(row.ID)}/>
                            </td>
                            <td style={{ fontSize: "11px", color: "#555" }}>
                              {row.student_id || `#${row.ID}`}
                            </td>
                            <td align="left" style={{ paddingLeft: "10px" }}>
                              <span className="status-pill">
                                <span className={row.paymentstatus === "Unpaid" ? "dot-red" : "dot-green"}/>
                                <span className={row.paymentstatus === "Unpaid" ? "txt-red" : "txt-green"}>
                                  {row.paymentstatus || "Paid"}
                                </span>
                              </span>
                            </td>
                            <td align="left" style={{ paddingLeft: "10px", fontWeight: 600 }}>
                              <span style={{ color: "#1976d2" }}>{row.name}</span>
                            </td>
                            <td align="left" style={{ paddingLeft: "10px" }}>
                              {row.contact || "-"}
                            </td>
                            <td align="left" style={{ paddingLeft: "10px" }}>
                              {row.course || "General"}
                            </td>
                            <td align="right" style={{ paddingRight: "10px" }}>
                              ₹{Number(row.total_fee || 0).toLocaleString()}
                            </td>
                            <td align="right" style={{ paddingRight: "10px" }}>
                              ₹{Number(row.net_fee || row.total_fee || 0).toLocaleString()}
                            </td>
                            <td align="right" style={{ paddingRight: "10px", color: "#009900", fontWeight: 600 }}>
                              ₹{Number(row.paid_amount || 0).toLocaleString()}
                            </td>
                            <td align="left" style={{ paddingLeft: "10px", fontSize: "11px", color: "#555" }}>
                              {row.payment_mode || "Online"}
                            </td>
                            <td>
                              <div style={{ display: "flex", justifyContent: "center", gap: "6px" }}>
                                <span className="page-edit-img-link" title="Edit Fee Record" onClick={() => openEditModal(row)} style={{ cursor: "pointer" }}>
                                  <Edit size={13} style={{ color: "#3c8dbc" }}/>
                                </span>
                                <span className="page-edit-img-link" title="Reset/Clear Fee" onClick={() => handleDeleteFee(row.ID)} style={{ cursor: "pointer" }}>
                                  <Trash2 size={13} style={{ color: "#dd4b39" }}/>
                                </span>
                              </div>
                            </td>
                          </tr>))}
                      </tbody>
                    </table></div>)}

                  {/* Footer / Pagination Table */}
                  <table className="exact-footer-table">
                    <tbody>
                      <tr style={{ height: "30px" }}>
                        <td className="pagination-links">
                          {totalPages > 1 && (
                            <div style={{ display: "inline-flex", gap: "5px", alignItems: "center" }}>
                              <button
                                disabled={page <= 1}
                                onClick={() => setPage(page - 1)}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  height: "32px",
                                  minWidth: "32px",
                                  padding: "0 8px",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  border: "1px solid #e2e8f0",
                                  borderRadius: "7px",
                                  background: "#ffffff",
                                  color: "#334155",
                                  cursor: page <= 1 ? "not-allowed" : "pointer",
                                  opacity: page <= 1 ? 0.4 : 1,
                                  transition: "all 0.15s ease",
                                }}
                                title="Previous page"
                              >
                                <ChevronLeft size={15} />
                              </button>
                              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => i + 1).map((p) => (
                                <button
                                  key={p}
                                  onClick={() => setPage(p)}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    height: "32px",
                                    minWidth: "32px",
                                    padding: "0 10px",
                                    fontSize: "12.5px",
                                    fontWeight: page === p ? 700 : 600,
                                    border: page === p ? "1px solid #2563eb" : "1px solid #e2e8f0",
                                    borderRadius: "7px",
                                    background: page === p ? "linear-gradient(135deg, #2563eb, #4f46e5)" : "#ffffff",
                                    color: page === p ? "#ffffff" : "#334155",
                                    boxShadow: page === p ? "0 2px 6px rgba(37, 99, 235, 0.3)" : "none",
                                    cursor: "pointer",
                                    transition: "all 0.15s ease",
                                  }}
                                >
                                  {p}
                                </button>
                              ))}
                              <button
                                disabled={page >= totalPages}
                                onClick={() => setPage(page + 1)}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  height: "32px",
                                  minWidth: "32px",
                                  padding: "0 8px",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  border: "1px solid #e2e8f0",
                                  borderRadius: "7px",
                                  background: "#ffffff",
                                  color: "#334155",
                                  cursor: page >= totalPages ? "not-allowed" : "pointer",
                                  opacity: page >= totalPages ? 0.4 : 1,
                                  transition: "all 0.15s ease",
                                }}
                                title="Next page"
                              >
                                <ChevronRight size={15} />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="record-count-text">
                          Record = {total}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Modal for Add / Edit Fee */}
        {showAddModal && (<div className="exact-modal-overlay">
            <div className="exact-modal-box">
              <div className="exact-modal-header">
                <h3>{editingFee ? "Edit Fee Details" : "Record Fee Receipt"}</h3>
                <button type="button" className="exact-modal-close" onClick={() => setShowAddModal(false)}>
                  <X size={16}/>
                </button>
              </div>

              <form onSubmit={handleSaveFee}>
                <div className="exact-modal-body">
                  <div className="exact-form-grid-2">
                    <div className="exact-form-group">
                      <label>Student ID *</label>
                      <input type="text" className="exact-form-control" value={formStudentId} onChange={(e) => setFormStudentId(e.target.value)} required placeholder="e.g. 260309101"/>
                    </div>
                    <div className="exact-form-group">
                      <label>Student Name</label>
                      <input type="text" className="exact-form-control" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Candidate Name"/>
                    </div>
                  </div>

                  <div className="exact-form-grid-2">
                    <div className="exact-form-group">
                      <label>Course Name</label>
                      <input type="text" className="exact-form-control" value={formCourse} onChange={(e) => setFormCourse(e.target.value)}/>
                    </div>
                    <div className="exact-form-group">
                      <label>Payment Mode</label>
                      <Select options={paymentModeOptions} value={paymentModeOptions.find((opt) => opt.value === formPaymentMode) || paymentModeOptions[0]} onChange={(opt) => setFormPaymentMode(opt ? opt.value : "UPI / Online")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                    </div>
                  </div>

                  <div className="exact-form-grid-2">
                    <div className="exact-form-group">
                      <label>Total / Net Fee (₹)</label>
                      <input type="number" className="exact-form-control" value={formTotalFee} onChange={(e) => setFormTotalFee(e.target.value)}/>
                    </div>
                    <div className="exact-form-group">
                      <label>Amount Received (₹) *</label>
                      <input type="number" className="exact-form-control" value={formPaidAmount} onChange={(e) => setFormPaidAmount(e.target.value)} required/>
                    </div>
                  </div>

                  <div className="exact-form-group">
                    <label>Payment Status</label>
                    <Select options={feeStatusOptions} value={feeStatusOptions.find((opt) => opt.value === formStatus) || feeStatusOptions[0]} onChange={(opt) => setFormStatus(opt ? opt.value : "Paid")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                  </div>
                </div>

                <div className="exact-modal-footer">
                  <button type="button" className="modal-btn-cancel" onClick={() => setShowAddModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="modal-btn-save">
                    {editingFee ? "Update Fee Record" : "Save Receipt to MySQL"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default FeeDetailsPage;
