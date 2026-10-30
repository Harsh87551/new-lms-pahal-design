import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Trash2,
  Database,
  Clock,
  Users,
  Filter,
  FileText,
  Globe,
  Eye,
  X,
  Calendar,
  Layers,
  Terminal,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import CustomDatePicker from "../components/common/CustomDatePicker";
import { crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import Select from "react-select";
import { standard38SelectStyles } from "../components/common/ReactSelectStyles";
import "./UserLogFilePage.css";

const UserLogFilePage = ({ isEmbedded = false }) => {
  // Format dates matching DD-MM-YYYY
  const getTodayFormatted = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const [startDate, setStartDate] = useState("01-10-2026");
  const [endDate, setEndDate] = useState(getTodayFormatted);
  const [selectedStaff, setSelectedStaff] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);

  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [loading, setLoading] = useState(false);

  const [stats, setStats] = useState({
    totalLogs: 27591,
    todayLogs: 2,
    activeUsers: 27,
  });

  const [staffList, setStaffList] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);

  // Dedicated Audit Log Report Modal State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportLog, setReportLog] = useState(null);

  const staffOptions = [
    { value: "", label: "-- All Staff Members --" },
    ...staffList.map((st) => ({
      value: String(st.id),
      label: `${st.name}${st.designation ? ` (${st.designation})` : ""}`,
    })),
  ];

  // Fetch dynamic logs & stats from backend
  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await crmAPI.getLogFiles({
        search: debouncedSearch.trim() || undefined,
        startDate,
        endDate,
        userId: selectedStaff,
        page,
        limit: pageSize,
      });

      if (res.data && res.data.success) {
        setLogs(res.data.logs || []);
        setTotal(Number(res.data.total || 0));
        if (res.data.stats) {
          setStats({
            totalLogs: Number(res.data.stats.totalLogs || 0),
            todayLogs: Number(res.data.stats.todayLogs || 0),
            activeUsers: Number(res.data.stats.activeUsers || 0),
          });
        }
        if (Array.isArray(res.data.staffList) && res.data.staffList.length > 0) {
          setStaffList(res.data.staffList);
        }
      }
    } catch (err) {
      console.error("Failed to fetch audit log files:", err);
      setLogs([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    fetchLogs();
  }, [page, debouncedSearch]);

  const handleApplyFilter = (e) => {
    if (e) e.preventDefault();
    setPage(1);
    fetchLogs();
  };

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchLogs();
  };

  // Clear system logs action
  const handleClearLogs = async () => {
    const isConfirmed = await showConfirm(
      "Are you sure you want to permanently clear audit log history?",
      {
        title: "Clear Audit Logs",
        confirmButtonText: "Yes, Clear Logs",
        isDanger: true,
      }
    );
    if (!isConfirmed) return;

    try {
      const res = await crmAPI.clearLogFiles({
        ids: selectedIds.length > 0 ? selectedIds : undefined,
      });
      if (res.data?.success) {
        showSuccess(res.data.message || "Audit logs cleared successfully.");
        setSelectedIds([]);
        fetchLogs();
      } else {
        showError(res.data?.message || "Failed to clear audit logs.");
      }
    } catch (err) {
      console.error("Clear logs error:", err);
      showError("An error occurred while clearing audit logs.");
    }
  };

  // Selection handlers
  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(logs.map((l) => l.ID));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const openReportModal = (log, index) => {
    setReportLog({ ...log, rowIndex: index });
    setShowReportModal(true);
  };

  const totalPages = Math.ceil(total / pageSize);

  const content = (
    <div className="audit-log-page">
      {/* 1. Header Toolbar */}
      <div className="audit-header-bar">
        <div className="audit-header-title-box">
          <ShieldCheck size={20} color="#059669" />
          <div>
            <h3>Audit Trails &amp; System Log Files</h3>
            <p>Real-time security auditing, user session access &amp; operational activity history</p>
          </div>
        </div>

        <div className="audit-header-actions">
          <button
            type="button"
            className="audit-btn-clear"
            onClick={handleClearLogs}
            title="Purge/Clear log files"
          >
            <Trash2 size={14} />
            <span>{selectedIds.length > 0 ? `Clear Selected (${selectedIds.length})` : "Clear System Logs"}</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards */}
      <div className="audit-kpi-grid">
        <div className="audit-kpi-card blue">
          <div className="audit-kpi-info">
            <span className="audit-kpi-num">{stats.totalLogs.toLocaleString()}</span>
            <span className="audit-kpi-label">TOTAL AUDIT LOGS IN DATABASE</span>
          </div>
          <div className="audit-kpi-icon-wrap">
            <Database size={24} color="#0284c7" />
          </div>
        </div>

        <div className="audit-kpi-card green">
          <div className="audit-kpi-info">
            <span className="audit-kpi-num">{stats.todayLogs.toLocaleString()}</span>
            <span className="audit-kpi-label">ACTIVITIES RECORDED TODAY</span>
          </div>
          <div className="audit-kpi-icon-wrap">
            <Clock size={24} color="#059669" />
          </div>
        </div>

        <div className="audit-kpi-card amber">
          <div className="audit-kpi-info">
            <span className="audit-kpi-num">{stats.activeUsers.toLocaleString()}</span>
            <span className="audit-kpi-label">ACTIVE STAFF MEMBERS</span>
          </div>
          <div className="audit-kpi-icon-wrap">
            <Users size={24} color="#d97706" />
          </div>
        </div>
      </div>

      {/* 3. Filter Controls Box */}
      <div className="audit-filter-card">
        <form onSubmit={handleApplyFilter} className="audit-filter-form">
          <div className="audit-filter-item">
            <label>Start Date</label>
            <CustomDatePicker value={startDate} onChange={setStartDate} placeholder="DD-MM-YYYY" />
          </div>

          <div className="audit-filter-item">
            <label>End Date</label>
            <CustomDatePicker value={endDate} onChange={setEndDate} placeholder="DD-MM-YYYY" />
          </div>

          <div className="audit-filter-item staff-select-item">
            <label>Filter by Staff</label>
            <Select
              options={staffOptions}
              value={staffOptions.find((opt) => opt.value === selectedStaff) || staffOptions[0]}
              onChange={(opt) => setSelectedStaff(opt ? opt.value : "")}
              isSearchable
              styles={standard38SelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
            />
          </div>

          <div className="audit-filter-actions">
            <button type="submit" className="audit-btn-apply">
              <Filter size={14} />
              <span>Apply Filter</span>
            </button>
          </div>
        </form>
      </div>

      {/* 4. Audit Log Trail Card */}
      <div className="audit-trail-card">
        <div className="audit-trail-header">
          <div className="audit-trail-title">
            <FileText size={17} color="#2563eb" />
            <span>Audit Log Trail ({total.toLocaleString()} records)</span>
          </div>

          <form onSubmit={handleSearchSubmit} className="audit-search-input-wrap">
            <input
              type="text"
              className="audit-search-input"
              placeholder="Search action, IP, user..."
              value={search}
              onChange={handleSearchChange}
            />
          </form>
        </div>

        {/* Compact Audit Log Table */}
        <div className="audit-log-table-wrap">
          <table className="audit-log-table compact-audit-table">
            <thead>
              <tr>
                <th style={{ width: "55px" }} className="col-center">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                    <input
                      type="checkbox"
                      checked={logs.length > 0 && selectedIds.length === logs.length}
                      onChange={toggleSelectAll}
                      style={{ cursor: "pointer" }}
                    />
                    <span>#</span>
                  </div>
                </th>
                <th style={{ width: "135px" }}>TIMESTAMP</th>
                <th style={{ width: "140px" }}>STAFF / USER</th>
                <th>ACTIVITY / MODULE ACTION</th>
                <th style={{ width: "130px" }}>IP ADDRESS</th>
                <th style={{ width: "95px", textAlign: "center" }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                    Loading audit trail from database...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "40px", color: "#64748b", fontWeight: 500 }}>
                    No audit log records found matching your filters.
                  </td>
                </tr>
              ) : (
                logs.map((row, idx) => {
                  const rowIndex = total - ((page - 1) * pageSize + idx);
                  const isChecked = selectedIds.includes(row.ID);
                  return (
                    <tr
                      key={row.ID || idx}
                      className="compact-audit-row"
                      style={{ backgroundColor: isChecked ? "#f0f7ff" : undefined }}
                    >
                      <td className="col-center" style={{ fontWeight: 600, color: "#475569" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectRow(row.ID)}
                            style={{ cursor: "pointer" }}
                          />
                          <span>{rowIndex}</span>
                        </div>
                      </td>

                      {/* Timestamp */}
                      <td>
                        <div className="audit-timestamp-cell">
                          <Clock size={12} className="audit-clock-icon" />
                          <span className="audit-timestamp-text">{row.logtime || row.rd || "—"}</span>
                        </div>
                      </td>

                      {/* Staff Member */}
                      <td>
                        <div className="audit-staff-cell" style={{ fontWeight: 700, color: "#1e293b", fontSize: "12.5px" }}>
                          {row.staffName || (row.userid ? `User #${row.userid}` : "System Admin")}
                        </div>
                      </td>

                      {/* Activity & Module */}
                      <td>
                        <div
                          style={{ cursor: "pointer" }}
                          onClick={() => openReportModal(row, rowIndex)}
                          title="Click to view full log payload"
                        >
                          <div
                            className="audit-desc-main"
                            style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "420px" }}
                            dangerouslySetInnerHTML={{
                              __html: row.remarks || `<b>${row.staffName || "User"}</b> visited system page`,
                            }}
                          />
                          {row.pageurl && (
                            <div className="audit-desc-module" style={{ display: "inline-flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                              <span style={{ background: "#f1f5f9", padding: "1px 6px", borderRadius: "3px", fontSize: "10.5px", color: "#475569" }}>
                                {row.pageurl}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* IP Address */}
                      <td>
                        <div className="audit-ip-cell">
                          <Globe size={12} className="audit-ip-icon" />
                          <span style={{ fontFamily: "monospace", fontSize: "11.5px" }}>{row.ip || "127.0.0.1"}</span>
                        </div>
                      </td>

                      {/* Action */}
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          className="btn-audit-report"
                          onClick={() => openReportModal(row, rowIndex)}
                          title="View Full Log Report & Details"
                        >
                          <Eye size={12} /> Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="audit-pagination-bar">
            <div className="audit-page-info">
              Showing {(page - 1) * pageSize + 1} to {Math.min(total, page * pageSize)} of {total} entries
            </div>

            <div className="audit-page-btn-group">
              <button
                type="button"
                className="audit-page-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                &laquo; Previous
              </button>

              {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                let p = i + 1;
                if (totalPages > 7) {
                  if (page > 4) {
                    p = page - 3 + i;
                    if (p > totalPages) p = totalPages - (6 - i);
                  }
                }
                return (
                  <button
                    key={p}
                    type="button"
                    className={`audit-page-btn ${page === p ? "active" : ""}`}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                );
              })}

              <button
                type="button"
                className="audit-page-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next &raquo;
              </button>
            </div>
          </div>
        )}
      </div>

      {/* DEDICATED AUDIT LOG REPORT MODAL */}
      {showReportModal && reportLog && (
        <div className="audit-modal-overlay" onClick={() => setShowReportModal(false)}>
          <div className="audit-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="audit-modal-header" style={{ background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)", color: "#fff" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Terminal size={18} color="#38bdf8" />
                <div>
                  <h4 style={{ margin: 0, fontSize: "15px", fontWeight: 800 }}>
                    Audit Log Entry #{reportLog.rowIndex || reportLog.ID}
                  </h4>
                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                    Logged: {reportLog.logtime || reportLog.rd || "N/A"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", padding: "4px" }}
                onClick={() => setShowReportModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="audit-modal-body" style={{ padding: "20px" }}>
              {/* Meta Cards Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Staff / User</div>
                  <div style={{ fontWeight: 800, color: "#0f172a", fontSize: "14px", marginTop: "2px" }}>
                    {reportLog.staffName || `User #${reportLog.userid || "System"}`}
                  </div>
                  <div style={{ fontSize: "11px", color: "#475569" }}>User ID: {reportLog.userid || "N/A"}</div>
                </div>

                <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Origin IP Address</div>
                  <div style={{ fontWeight: 800, color: "#0284c7", fontSize: "14px", fontFamily: "monospace", marginTop: "2px" }}>
                    {reportLog.ip || "127.0.0.1"}
                  </div>
                  <div style={{ fontSize: "11px", color: "#475569" }}>Session: Active Verified</div>
                </div>
              </div>

              {/* Target Module URL */}
              {reportLog.pageurl && (
                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "10px 14px", borderRadius: "8px", marginBottom: "16px", fontSize: "12.5px" }}>
                  <div style={{ fontWeight: 700, color: "#166534" }}>Target Module / Endpoint:</div>
                  <div style={{ fontFamily: "monospace", color: "#15803d", marginTop: "2px" }}>{reportLog.pageurl}</div>
                </div>
              )}

              {/* Full Unabridged Remarks */}
              <div>
                <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13px", marginBottom: "6px" }}>
                  Full Activity Description &amp; Event Payload:
                </div>
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    padding: "14px",
                    borderRadius: "8px",
                    fontSize: "13px",
                    color: "#334155",
                    lineHeight: "1.6",
                    maxHeight: "220px",
                    overflowY: "auto",
                  }}
                  dangerouslySetInnerHTML={{
                    __html: reportLog.remarks || "No additional event remarks recorded.",
                  }}
                />
              </div>
            </div>

            <div style={{ padding: "12px 20px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                style={{ background: "#1e293b", color: "#fff", border: "none", padding: "8px 18px", borderRadius: "6px", fontWeight: 700, cursor: "pointer", fontSize: "12px" }}
                onClick={() => setShowReportModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isEmbedded) {
    return content;
  }

  return <AdminLayout pageName="Audit Log Files">{content}</AdminLayout>;
};

export default UserLogFilePage;
