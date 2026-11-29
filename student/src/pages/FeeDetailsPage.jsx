import React, { useEffect, useState, useMemo } from "react";
import Header from "../components/Header";
import API from "../services/api";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertCircle,
  Layers,
  Receipt,
  Download,
  Calendar,
  Building,
  Printer,
  X,
  Search,
  ShieldCheck,
  HelpCircle,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import "./FeeDetailsPage.css";

const FeeDetailsPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [transactionSearch, setTransactionSearch] = useState("");
  const [selectedMode, setSelectedMode] = useState("ALL");

  useEffect(() => {
    fetchFees();
  }, []);

  const fetchFees = async () => {
    try {
      setLoading(true);
      const res = await API.get("/fees");
      if (res.data.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error("Fee fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const summary = data?.summary || {};
  const admissions = data?.admissions || [];
  const paymentHistory = data?.paymentHistory || [];

  // Filter transactions
  const filteredPayments = useMemo(() => {
    return paymentHistory.filter((p) => {
      const matchSearch =
        !transactionSearch.trim() ||
        (p.receipt_no && p.receipt_no.toLowerCase().includes(transactionSearch.toLowerCase())) ||
        (p.transaction_id && p.transaction_id.toLowerCase().includes(transactionSearch.toLowerCase())) ||
        (p.payment_mode && p.payment_mode.toLowerCase().includes(transactionSearch.toLowerCase())) ||
        (p.admission_course && p.admission_course.toLowerCase().includes(transactionSearch.toLowerCase()));

      const matchMode =
        selectedMode === "ALL" ||
        (p.payment_mode && p.payment_mode.toLowerCase().includes(selectedMode.toLowerCase()));

      return matchSearch && matchMode;
    });
  }, [paymentHistory, transactionSearch, selectedMode]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <>
        <Header title="Fee Details" subtitle="Loading your financial ledger..." />
        <div className="page-body">
          <div className="empty-box" style={{ padding: "60px 20px" }}>
            <div className="profile-loading-spinner" style={{ margin: "0 auto 12px auto" }} />
            <div style={{ color: "var(--text-muted)", fontSize: "14px", fontWeight: "600" }}>
              Loading your student fee ledger & receipts...
            </div>
          </div>
        </div>
      </>
    );
  }

  const isFullyPaid = summary.totalOutstandingFee === 0 && (summary.totalNetPayable || 0) > 0;
  const isPartial = summary.totalPaidAmount > 0 && summary.totalOutstandingFee > 0;
  const isPending = (summary.totalPaidAmount || 0) === 0 && (summary.totalOutstandingFee || 0) > 0;

  return (
    <>
      <Header
        title="Fee Details"
        subtitle="Check your course fees, payment breakdown, and official payment receipts"
      />

      <div className="page-body">
        {/* Top Scope & Financial Banner */}
        <div className="fees-scope-banner">
          <div className="fees-scope-left">
            <div className="fees-scope-icon">
              <CreditCard size={22} />
            </div>
            <div>
              <h3 className="fees-scope-title">Official Student Fee Statement</h3>
              <p className="fees-scope-desc">
                Authorized financial ledger showing course fees, applicable discounts, and verified transactions
              </p>
            </div>
          </div>

          <div className="fees-scope-pills">
            <span
              className={`fees-status-pill ${
                isFullyPaid
                  ? "status-pill-paid"
                  : isPartial
                  ? "status-pill-partial"
                  : "status-pill-unpaid"
              }`}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  backgroundColor: isFullyPaid ? "#10b981" : isPartial ? "#f59e0b" : "#ef4444",
                }}
              />
              <span>{summary.paymentStatus || "Pending Payment"}</span>
            </span>

            <span className="scope-pill scope-pill-batch">
              <Calendar size={13} />
              <span>Session 2026-27</span>
            </span>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="fees-kpi-grid">
          {/* Base Tuition Fee */}
          <div className="fees-kpi-card">
            <div className="fees-kpi-info">
              <span className="fees-kpi-label">Base Course Tuition</span>
              <span className="fees-kpi-val">
                ₹{(summary.totalCourseFee || 0).toLocaleString("en-IN")}
              </span>
              <span className="fees-kpi-sub">Total base program fees</span>
            </div>
            <div className="fees-kpi-icon-wrap fees-icon-blue">
              <CreditCard size={22} />
            </div>
          </div>

          {/* Final Net Payable */}
          <div className="fees-kpi-card">
            <div className="fees-kpi-info">
              <span className="fees-kpi-label">Final Net Payable</span>
              <span className="fees-kpi-val" style={{ color: "#4f46e5" }}>
                ₹{(summary.totalNetPayable || 0).toLocaleString("en-IN")}
              </span>
              <span className="fees-kpi-sub">
                {summary.totalAdditionalCharges > 0
                  ? `Incl. ₹${summary.totalAdditionalCharges.toLocaleString("en-IN")} kit/charges`
                  : summary.totalDiscount > 0
                  ? `Saved ₹${summary.totalDiscount.toLocaleString("en-IN")} discount`
                  : "Tuition + registration fees"}
              </span>
            </div>
            <div className="fees-kpi-icon-wrap fees-icon-purple">
              <Layers size={22} />
            </div>
          </div>

          {/* Total Paid Amount */}
          <div className="fees-kpi-card">
            <div className="fees-kpi-info">
              <span className="fees-kpi-label">Total Paid So Far</span>
              <span className="fees-kpi-val" style={{ color: "#059669" }}>
                ₹{(summary.totalPaidAmount || 0).toLocaleString("en-IN")}
              </span>
              <span className="fees-kpi-sub">
                {summary.percentPaid || 0}% of net fees cleared
              </span>
            </div>
            <div className="fees-kpi-icon-wrap fees-icon-green">
              <CheckCircle2 size={22} />
            </div>
          </div>

          {/* Outstanding Balance */}
          <div className="fees-kpi-card">
            <div className="fees-kpi-info">
              <span className="fees-kpi-label">Outstanding Balance</span>
              <span
                className="fees-kpi-val"
                style={{
                  color: (summary.totalOutstandingFee || 0) > 0 ? "#dc2626" : "#059669",
                }}
              >
                {(summary.totalOutstandingFee || 0) > 0
                  ? `₹${summary.totalOutstandingFee.toLocaleString("en-IN")}`
                  : "₹0 (Cleared)"}
              </span>
              <span className="fees-kpi-sub">
                {(summary.totalOutstandingFee || 0) > 0
                  ? "Due on student record"
                  : "All program dues cleared"}
              </span>
            </div>
            <div
              className={`fees-kpi-icon-wrap ${
                (summary.totalOutstandingFee || 0) > 0 ? "fees-icon-red" : "fees-icon-green"
              }`}
            >
              <AlertCircle size={22} />
            </div>
          </div>
        </div>

        {/* Overall Financial Progress Bar */}
        {(summary.totalNetPayable || 0) > 0 && (
          <div className="fees-progress-card">
            <div className="fees-progress-header">
              <div className="fees-progress-label">
                <CheckCircle2 size={16} color="#059669" />
                <span>Overall Fee Clearance Progress</span>
              </div>
              <div className="fees-progress-stat">
                Paid: <strong>₹{(summary.totalPaidAmount || 0).toLocaleString("en-IN")}</strong> of{" "}
                <strong>₹{(summary.totalNetPayable || 0).toLocaleString("en-IN")}</strong> (
                {summary.percentPaid || 0}%)
              </div>
            </div>
            <div className="fees-progress-bar-wrap">
              <div
                className={`fees-progress-bar-fill ${isFullyPaid ? "" : "pending"}`}
                style={{ width: `${summary.percentPaid || 0}%` }}
              />
            </div>
          </div>
        )}

        {/* Admission-Wise Fee Breakdown Cards */}
        <div style={{ marginBottom: "28px" }}>
          <h3 className="fees-section-heading">
            <Layers size={18} color="#4f46e5" />
            <span>Course-Wise Fee Breakdown ({admissions.length} Enrolled Program{admissions.length === 1 ? "" : "s"})</span>
          </h3>

          {admissions.length === 0 ? (
            <div className="empty-box">No course enrollment fee records found.</div>
          ) : (
            <div className="admission-card-grid">
              {admissions.map((adm) => {
                const isAdmPaid = adm.outstandingFee === 0;
                const isAdmPartial = adm.totalPaid > 0 && adm.outstandingFee > 0;

                return (
                  <div key={adm.admissionId} className="admission-fee-card">
                    <div>
                      {/* Top Header */}
                      <div className="adm-card-top">
                        <div>
                          <span className="adm-card-badge">{adm.admissionNo}</span>
                          <h4 className="adm-course-name">{adm.course}</h4>
                          <div className="adm-batch-meta">
                            Batch: <b>{adm.batchName}</b> • {adm.academicYear}
                          </div>
                        </div>

                        <span
                          className={`fees-status-pill ${
                            isAdmPaid
                              ? "status-pill-paid"
                              : isAdmPartial
                              ? "status-pill-partial"
                              : "status-pill-unpaid"
                          }`}
                        >
                          ● {adm.status}
                        </span>
                      </div>

                      {/* Calculations Table Box */}
                      <div className="adm-calc-box">
                        <div className="adm-calc-row adm-calc-row-muted">
                          <span>Base Program Tuition:</span>
                          <strong>₹{adm.baseCourseFee.toLocaleString("en-IN")}</strong>
                        </div>

                        {adm.additionalCharges > 0 && (
                          <div className="adm-calc-row adm-calc-row-addition">
                            <span>Study Material / Kit Charges:</span>
                            <span>+₹{adm.additionalCharges.toLocaleString("en-IN")}</span>
                          </div>
                        )}

                        {adm.discount > 0 && (
                          <div className="adm-calc-row adm-calc-row-discount">
                            <span>Institutional Discount {adm.discountReason ? `(${adm.discountReason})` : ""}:</span>
                            <span>-₹{adm.discount.toLocaleString("en-IN")}</span>
                          </div>
                        )}

                        <div className="adm-calc-divider" />

                        <div className="adm-calc-row adm-calc-payable">
                          <span>Final Net Payable Fee:</span>
                          <span className="val">₹{adm.finalPayable.toLocaleString("en-IN")}</span>
                        </div>

                        <div className="adm-calc-row adm-calc-paid">
                          <span>Payments Received:</span>
                          <span>₹{adm.totalPaid.toLocaleString("en-IN")}</span>
                        </div>

                        <div className="adm-calc-divider" />

                        <div className="adm-calc-row adm-calc-due">
                          <span>Remaining Balance:</span>
                          <span className={adm.outstandingFee > 0 ? "val-danger" : "val-cleared"}>
                            {adm.outstandingFee > 0
                              ? `₹${adm.outstandingFee.toLocaleString("en-IN")}`
                              : "₹0 (Cleared)"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="adm-card-footer">
                      <span>
                        Enrolled On:{" "}
                        {adm.admissionDate
                          ? new Date(adm.admissionDate).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "Active Session"}
                      </span>
                      <span>Payment Mode: {adm.paymentMode}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment History & Receipts Table */}
        <div className="fees-table-card">
          <div className="fees-table-header">
            <div className="fees-table-title">
              <Receipt size={18} color="#059669" />
              <span>Official Payment Receipts & Transaction Ledger</span>
              <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: "600" }}>
                ({paymentHistory.length} transaction{paymentHistory.length === 1 ? "" : "s"})
              </span>
            </div>

            <div className="fees-table-actions">
              <div className="classes-search-wrap" style={{ minWidth: "220px" }}>
                <Search size={14} className="classes-search-icon" />
                <input
                  type="text"
                  placeholder="Search receipt or txn..."
                  value={transactionSearch}
                  onChange={(e) => setTransactionSearch(e.target.value)}
                  className="classes-search-input"
                />
              </div>

              <select
                value={selectedMode}
                onChange={(e) => setSelectedMode(e.target.value)}
                className="classes-select-input"
              >
                <option value="ALL">All Modes</option>
                <option value="UPI">UPI / Online</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
                <option value="Bank">Bank Transfer</option>
              </select>
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="empty-box" style={{ padding: "40px 20px" }}>
              <Receipt size={36} className="empty-icon" />
              <div className="empty-title">No Transactions Found</div>
              <div className="empty-desc">
                {paymentHistory.length === 0
                  ? "As soon as you make a payment, your official digital receipt will be listed here."
                  : "No payment transactions match your search filter."}
              </div>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Receipt No</th>
                    <th>Course / Batch</th>
                    <th>Payment Date</th>
                    <th>Mode</th>
                    <th>Transaction Reference</th>
                    <th style={{ textAlign: "right" }}>Amount Paid</th>
                    <th>Status</th>
                    <th style={{ textAlign: "center" }}>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 800, color: "#2563eb" }}>
                        {p.receipt_no || `#RCP-${p.id}`}
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: "var(--text-main)" }}>
                          {p.admission_course || "Course Tuition"}
                        </span>
                        {p.admission_batch && (
                          <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                            Batch: {p.admission_batch}
                          </div>
                        )}
                      </td>
                      <td>
                        {p.payment_date
                          ? new Date(p.payment_date).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td>
                        <span className="badge badge-secondary">{p.payment_mode || "Online"}</span>
                      </td>
                      <td style={{ fontSize: "12px", fontFamily: "monospace", color: "var(--text-muted)" }}>
                        {p.transaction_id || "—"}
                      </td>
                      <td
                        style={{
                          textAlign: "right",
                          fontWeight: 800,
                          color: "#059669",
                          fontSize: "14.5px",
                        }}
                      >
                        ₹{Number(p.amount || 0).toLocaleString("en-IN")}
                      </td>
                      <td>
                        <span className="badge badge-success">● Verified</span>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          onClick={() => setSelectedReceipt(p)}
                          className="receipt-view-btn"
                          title="View Official Receipt"
                        >
                          <Receipt size={13} />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Accounts & Help Desk Strip */}
        <div className="fees-help-strip">
          <div className="fees-help-left">
            <div className="fees-help-icon">
              <HelpCircle size={20} />
            </div>
            <div className="fees-help-text">
              <strong>Need Fee Receipt Verification or Payment Assistance?</strong>
              <div>
                Payments made via UPI, Net Banking, or Demand Draft are updated within 24 hours. Contact the Accounts Desk at the center for any clarifications.
              </div>
            </div>
          </div>
        </div>

        {/* Official Printable Receipt Modal */}
        {selectedReceipt && (
          <div
            className="receipt-modal-backdrop"
            onClick={() => setSelectedReceipt(null)}
          >
            <div
              className="receipt-modal-container"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="receipt-printable-content">
                {/* Receipt Header */}
                <div className="receipt-banner-header">
                  <div>
                    <h2 className="receipt-brand-name">PAHAL DESIGN INSTITUTE</h2>
                    <span className="receipt-brand-tag">Student Fee Payment Receipt</span>
                  </div>
                  <div className="receipt-doc-title">
                    <h3>FEE RECEIPT</h3>
                    <span>{selectedReceipt.receipt_no || `#RCP-${selectedReceipt.id}`}</span>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="receipt-meta-grid">
                  <div className="receipt-meta-item">
                    <span>Student Name</span>
                    <strong>{selectedReceipt.student_name || "Demo"}</strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Payment Date</span>
                    <strong>
                      {selectedReceipt.payment_date
                        ? new Date(selectedReceipt.payment_date).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "24 Nov 2026"}
                    </strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Enrolled Course</span>
                    <strong>{selectedReceipt.admission_course || "Course Admission"}</strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Assigned Batch</span>
                    <strong>{selectedReceipt.admission_batch || "Regular Batch"}</strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Payment Mode</span>
                    <strong>{selectedReceipt.payment_mode || "Direct Payment"}</strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Transaction / Ref ID</span>
                    <strong style={{ fontFamily: "monospace" }}>
                      {selectedReceipt.transaction_id || "TXN-DIRECT"}
                    </strong>
                  </div>
                </div>

                {/* Amount Box */}
                <div className="receipt-amount-box">
                  <div className="receipt-amount-left">
                    <span>Amount Received</span>
                    <h2>₹{Number(selectedReceipt.amount || 0).toLocaleString("en-IN")}</h2>
                  </div>
                  <div className="receipt-watermark-seal">
                    <ShieldCheck size={16} />
                    <span>OFFICIALLY VERIFIED</span>
                  </div>
                </div>

                {selectedReceipt.remarks && (
                  <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "16px" }}>
                    <b>Notes / Remarks:</b> {selectedReceipt.remarks}
                  </div>
                )}
              </div>

              {/* Modal Footer Controls */}
              <div className="receipt-modal-footer">
                <button onClick={handlePrint} className="btn btn-secondary">
                  <Printer size={15} />
                  <span>Print Receipt</span>
                </button>
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="btn btn-primary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default FeeDetailsPage;
