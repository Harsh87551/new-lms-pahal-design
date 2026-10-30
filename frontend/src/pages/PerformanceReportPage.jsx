import React, { useState, useEffect, useRef } from "react";
import {
  Calendar,
  Search as SearchIcon,
  Download,
  UserCheck,
  RefreshCw,
  X,
  CheckCircle,
  Activity,
  Clock,
  Save,
  FileText,
  Printer,
  Phone,
  Mail,
  Shield,
  Briefcase,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import UserNavTabs from "../components/common/UserNavTabs";
import { crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./PerformanceReportPage.css";

const getTodayFormatted = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${day}-${month}-${year}`;
};

const getFirstOfMonthFormatted = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `01-${month}-${year}`;
};

const PerformanceReportPage = () => {
  const [startDate, setStartDate] = useState(getFirstOfMonthFormatted());
  const [endDate, setEndDate] = useState(getTodayFormatted());
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);
  const [presentOnlyFilter, setPresentOnlyFilter] = useState(false);

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [presentCount, setPresentCount] = useState(0);
  const [absentCount, setAbsentCount] = useState(0);
  const [totalActivitiesCount, setTotalActivitiesCount] = useState(0);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);

  // Modal State: Record Attendance / Present In
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [attendanceStaff, setAttendanceStaff] = useState("");
  const [attendanceInTime, setAttendanceInTime] = useState("09:30 AM");
  const [attendanceOutTime, setAttendanceOutTime] = useState("06:30 PM");
  const [attendanceLocation, setAttendanceLocation] = useState("Head Office");
  const [attendanceWorkReport, setAttendanceWorkReport] = useState("");
  const [attendanceRemarks, setAttendanceRemarks] = useState("");

  // Modal State: Dedicated Staff Performance & Daily Report Modal
  const [selectedReport, setSelectedReport] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const fetchPerformanceReport = async () => {
    setLoading(true);
    try {
      let isoStartDate = startDate;
      if (startDate.includes("-") && startDate.split("-")[0].length === 2) {
        const [d, m, y] = startDate.split("-");
        isoStartDate = `${y}-${m}-${d}`;
      }
      let isoEndDate = endDate;
      if (endDate.includes("-") && endDate.split("-")[0].length === 2) {
        const [d, m, y] = endDate.split("-");
        isoEndDate = `${y}-${m}-${d}`;
      }

      const res = await crmAPI.getPerformanceReport({
        startDate: isoStartDate,
        endDate: isoEndDate,
        search: debouncedSearchQuery.trim() || undefined,
        presentOnly: presentOnlyFilter || undefined,
        page,
        limit: pageSize,
      });

      if (res.data?.success) {
        setReports(res.data.reports || []);
        setTotal(res.data.total || 0);
        setPresentCount(res.data.presentCount || 0);
        setAbsentCount(res.data.absentCount || 0);
        setTotalActivitiesCount(res.data.totalActivitiesCount || 0);
      }
    } catch (err) {
      console.error("Error fetching performance report:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [debouncedSearchQuery]);

  useEffect(() => {
    fetchPerformanceReport();
  }, [page, presentOnlyFilter, debouncedSearchQuery]);

  const handleSearch = () => {
    setPage(1);
    fetchPerformanceReport();
  };

  const togglePresentFilter = () => {
    setPresentOnlyFilter((prev) => !prev);
    setPage(1);
  };

  const handleSaveAttendance = async (e) => {
    e.preventDefault();
    try {
      const res = await crmAPI.recordAttendance({
        username: attendanceStaff || "Staff",
        attendancein: attendanceInTime,
        attendanceout: attendanceOutTime,
        locationin: attendanceLocation,
        workreport: attendanceWorkReport,
        remarks: attendanceRemarks,
      });
      if (res.data?.success) {
        showSuccess("Attendance & Daily Report logged successfully!");
        setShowAttendanceModal(false);
        fetchPerformanceReport();
      } else {
        showError(res.data?.message || "Failed to log attendance");
      }
    } catch (err) {
      console.error("Error recording attendance:", err);
      showError(err.response?.data?.message || "Failed to log attendance");
    }
  };

  const handleExportCSV = () => {
    if (reports.length === 0) {
      showWarning("No performance report data available to export!");
      return;
    }

    let csv =
      "ID,Staff Name,Email,Contact,Designation,Status,Attendance In,Attendance Out,Leads Touched,Total Activities,Stage Updates,Work Report\n";
    reports.forEach((r) => {
      csv += `"${r.id}","${(r.username || "").replace(/"/g, '""')}","${r.email || ""}","${r.contact || ""}","${r.designation || ""}","${r.status}","${r.attendanceIn}","${r.attendanceOut}","${r.leadsTouched}","${r.totalActivities}","${r.stageChanges}","${(r.workReport || "").replace(/"/g, '""')}"\n`;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Staff_Performance_Report_${getTodayFormatted()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintReport = () => {
    window.print();
  };

  const reportActions = (
    <div className="lead-header-actions">
      <button
        type="button"
        className="btn-dash-create"
        onClick={() => {
          setAttendanceStaff(reports[0]?.username || "Staff Member");
          setShowAttendanceModal(true);
        }}
      >
        <UserCheck size={14} />
        <span>Present In</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      title="Staff Daily Performance Report"
      subtitle="Comprehensive analytics on center revenues, counselor conversions, and lead velocity."
      actions={reportActions}
    >
      <div className="hrm-wrapper pr-page-container">
        <div className="hrm-tabs-card">
          <UserNavTabs activeTab="daily-report" />

          <div className="hrm-tab-body">
            {/* Top Action Bar (PRESENT IN button + Search input) */}
            <div className="pr-action-bar">
              <button
                type="button"
                className="btn-pr-present"
                onClick={() => {
                  setAttendanceStaff(reports[0]?.username || "Staff Member");
                  setShowAttendanceModal(true);
                }}
              >
                <UserCheck size={16} />
                <span>PRESENT IN</span>
              </button>

              <div className="pr-search-box">
                <input
                  type="text"
                  placeholder="Search staff, role, designation..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
                <SearchIcon className="pr-search-icon" size={16} />
              </div>
            </div>

            {/* Filter Box (Date Pickers + Search button) */}
            <div className="pr-filter-box">
              <div className="pr-date-group">
                <input
                  type="text"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                />
                <Calendar className="pr-date-icon" size={16} />
              </div>

              <div className="pr-date-group">
                <input
                  type="text"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  placeholder="DD-MM-YYYY"
                />
                <Calendar className="pr-date-icon" size={16} />
              </div>

              <button type="button" className="btn-pr-search" onClick={handleSearch}>
                <SearchIcon size={14} /> Search
              </button>

              <button
                type="button"
                className="btn-pr-search"
                style={{
                  backgroundColor: presentOnlyFilter ? "#00a65a" : "#777",
                  backgroundImage: "none",
                  borderColor: presentOnlyFilter ? "#008d4c" : "#666",
                }}
                onClick={togglePresentFilter}
              >
                {presentOnlyFilter ? "Showing Present Staff" : "Show All Staff"}
              </button>

              <button
                type="button"
                className="btn-pr-search"
                style={{ backgroundColor: "#f39c12", backgroundImage: "none", borderColor: "#e08e0b" }}
                onClick={fetchPerformanceReport}
              >
                <RefreshCw size={14} /> Refresh
              </button>

              <button
                type="button"
                className="btn-pr-search"
                style={{ backgroundColor: "#00a65a", backgroundImage: "none", borderColor: "#008d4c" }}
                onClick={handleExportCSV}
              >
                <Download size={14} /> Export CSV
              </button>
            </div>

            {/* KPI Metrics Summary Row */}
            <div className="pr-kpi-row">
              <div className="pr-kpi-card">
                <div className="pr-kpi-val">{total}</div>
                <div className="pr-kpi-lbl">Total Staff Members</div>
              </div>
              <div className="pr-kpi-card green">
                <div className="pr-kpi-val">{presentCount}</div>
                <div className="pr-kpi-lbl">Present Today</div>
              </div>
              <div className="pr-kpi-card red">
                <div className="pr-kpi-val">{absentCount}</div>
                <div className="pr-kpi-lbl">Absent / Off</div>
              </div>
              <div className="pr-kpi-card orange">
                <div className="pr-kpi-val">{totalActivitiesCount}</div>
                <div className="pr-kpi-lbl">Total Daily Activities</div>
              </div>
            </div>

            {/* Compact Performance Table */}
            {loading ? (
              <div className="pr-empty-container">
                <div style={{ color: "#3c8dbc", fontSize: "16px", fontWeight: "600" }}>
                  Loading Staff Performance & Daily Report from MySQL...
                </div>
              </div>
            ) : reports.length === 0 ? (
              <div className="pr-empty-container">
                <div className="pr-empty-text">No data available...</div>
                <div className="pr-empty-author">- Admin</div>
              </div>
            ) : (
              <div className="pr-table-box">
                <div className="pr-table-wrapper" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
                  <table className="pr-table compact-pr-table">
                    <thead>
                      <tr>
                        <th style={{ width: "50px", textAlign: "center" }}>SN</th>
                        <th>STAFF MEMBER</th>
                        <th style={{ width: "100px", textAlign: "center" }}>STATUS</th>
                        <th style={{ width: "160px" }}>ATTENDANCE</th>
                        <th style={{ width: "180px" }}>KEY METRICS</th>
                        <th style={{ width: "140px", textAlign: "center" }}>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.map((row, idx) => {
                        const sn = (page - 1) * pageSize + idx + 1;
                        return (
                          <tr key={row.id} className="compact-pr-row">
                            {/* SN */}
                            <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>
                              {sn}
                            </td>

                            {/* Staff Member */}
                            <td>
                              <div className="pr-user-cell">
                                <div className="pr-avatar">
                                  {row.pic ? (
                                    <img src={row.pic} alt={row.username} />
                                  ) : (
                                    row.username?.substring(0, 1).toUpperCase()
                                  )}
                                </div>
                                <div style={{ overflow: "hidden" }}>
                                  <div
                                    className="pr-user-name"
                                    onClick={() => {
                                      setSelectedReport(row);
                                      setShowDetailsModal(true);
                                    }}
                                    style={{ cursor: "pointer" }}
                                    title="Click to view full performance report"
                                  >
                                    {row.username}
                                  </div>
                                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
                                    <span className="compact-role-badge">{row.role || "Staff"}</span>
                                    {row.designation && (
                                      <span style={{ fontSize: "11px", color: "#64748b" }}>
                                        {row.designation}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Status */}
                            <td style={{ textAlign: "center" }}>
                              <span className={`pr-badge ${row.status.toLowerCase()}`}>
                                {row.status}
                              </span>
                            </td>

                            {/* Attendance In/Out */}
                            <td>
                              <div style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "11.5px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#166534" }}>
                                  <Clock size={11} color="#16a34a" />
                                  <span>In: <b>{row.attendanceIn || "—"}</b></span>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#991b1b" }}>
                                  <Clock size={11} color="#dc2626" />
                                  <span>Out: <b>{row.attendanceOut || "—"}</b></span>
                                </div>
                              </div>
                            </td>

                            {/* Key Metrics */}
                            <td>
                              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                                <span className="metric-tag blue" title="Leads Touched">
                                  L: <b>{row.leadsTouched || 0}</b>
                                </span>
                                <span className="metric-tag orange" title="Calls & Activities">
                                  A: <b>{row.totalActivities || 0}</b>
                                </span>
                                <span className="metric-tag green" title="Stage Transitions">
                                  S: <b>{row.stageChanges || 0}</b>
                                </span>
                              </div>
                            </td>

                            {/* Action Buttons */}
                            <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                              <div style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}>
                                <button
                                  type="button"
                                  className="btn-pr-report"
                                  onClick={() => {
                                    setSelectedReport(row);
                                    setShowDetailsModal(true);
                                  }}
                                  title="View Full Staff Performance Statement & Work Report"
                                >
                                  <FileText size={12} />
                                  <span>Report</span>
                                </button>

                                <button
                                  type="button"
                                  className="btn-pr-log-in"
                                  onClick={() => {
                                    setAttendanceStaff(row.username);
                                    setAttendanceInTime(row.attendanceIn !== "-" ? row.attendanceIn : "09:30 AM");
                                    setAttendanceOutTime(row.attendanceOut !== "-" ? row.attendanceOut : "06:30 PM");
                                    setAttendanceWorkReport(row.workReport !== "No activity recorded" ? row.workReport : "");
                                    setShowAttendanceModal(true);
                                  }}
                                  title="Log In/Out Attendance for this staff"
                                >
                                  <UserCheck size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                <div className="pr-pagination-box">
                  <div>
                    Showing {reports.length > 0 ? (page - 1) * pageSize + 1 : 0} to{" "}
                    {Math.min(page * pageSize, total)} of {total} staff records
                  </div>
                  <div className="pr-page-btns">
                    <button
                      type="button"
                      className="pr-page-btn"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </button>
                    <button type="button" className="pr-page-btn active">
                      {page}
                    </button>
                    <button
                      type="button"
                      className="pr-page-btn"
                      disabled={page * pageSize >= total}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal 1: Record Attendance / Present In */}
        <div
          className={`pr-modal-overlay ${showAttendanceModal ? "show" : ""}`}
          onClick={() => setShowAttendanceModal(false)}
        >
          <div
            className={`pr-modal-content ${showAttendanceModal ? "show" : ""}`}
            style={{ maxWidth: "540px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pr-modal-header">
              <h4>Record Attendance & Daily Log: {attendanceStaff}</h4>
              <button className="pr-modal-close" onClick={() => setShowAttendanceModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveAttendance}>
              <div className="pr-modal-body">
                <div className="pr-form-group">
                  <label>Staff Username / Name</label>
                  <input
                    type="text"
                    value={attendanceStaff}
                    onChange={(e) => setAttendanceStaff(e.target.value)}
                    required
                  />
                </div>

                <div className="pr-form-row">
                  <div className="pr-form-group">
                    <label>In Time</label>
                    <input
                      type="text"
                      value={attendanceInTime}
                      onChange={(e) => setAttendanceInTime(e.target.value)}
                      placeholder="e.g. 09:30 AM"
                      required
                    />
                  </div>
                  <div className="pr-form-group">
                    <label>Out Time</label>
                    <input
                      type="text"
                      value={attendanceOutTime}
                      onChange={(e) => setAttendanceOutTime(e.target.value)}
                      placeholder="e.g. 06:30 PM"
                    />
                  </div>
                </div>

                <div className="pr-form-group">
                  <label>Office Location / Branch</label>
                  <input
                    type="text"
                    value={attendanceLocation}
                    onChange={(e) => setAttendanceLocation(e.target.value)}
                  />
                </div>

                <div className="pr-form-group">
                  <label>Daily Work Summary / Accomplishments</label>
                  <textarea
                    rows={3}
                    value={attendanceWorkReport}
                    onChange={(e) => setAttendanceWorkReport(e.target.value)}
                    placeholder="Summarize daily calls, follow-ups, admissions..."
                  />
                </div>

                <div className="pr-form-group">
                  <label>Supervisor Remarks</label>
                  <input
                    type="text"
                    value={attendanceRemarks}
                    onChange={(e) => setAttendanceRemarks(e.target.value)}
                    placeholder="Optional notes or remarks"
                  />
                </div>
              </div>

              <div className="pr-modal-footer">
                <button
                  type="button"
                  className="btn-pr-cancel"
                  onClick={() => setShowAttendanceModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-pr-save">
                  <Save size={14} style={{ display: "inline", marginRight: "4px" }} /> Submit Attendance
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Modal 2: DEDICATED STAFF PERFORMANCE & DAILY REPORT MODAL */}
        <div
          className={`pr-modal-overlay ${showDetailsModal ? "show" : ""}`}
          onClick={() => setShowDetailsModal(false)}
        >
          <div
            className={`pr-modal-content ${showDetailsModal ? "show" : ""}`}
            style={{ maxWidth: "680px", borderRadius: "12px", overflow: "hidden" }}
            onClick={(e) => e.stopPropagation()}
          >
            {selectedReport && (
              <>
                <div
                  className="pr-modal-header"
                  style={{
                    background: "linear-gradient(135deg, #1e3a8a 0%, #1e293b 100%)",
                    color: "#ffffff",
                    padding: "16px 20px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Activity size={20} color="#38bdf8" />
                    <div>
                      <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "#fff" }}>
                        Staff Performance & Daily Report
                      </h4>
                      <div style={{ fontSize: "11.5px", color: "#93c5fd" }}>
                        Official Daily Statement &bull; Date: {startDate} to {endDate}
                      </div>
                    </div>
                  </div>
                  <button
                    className="pr-modal-close"
                    style={{ color: "#fff" }}
                    onClick={() => setShowDetailsModal(false)}
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="pr-modal-body" style={{ padding: "20px" }}>
                  {/* Staff Profile Card */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "16px",
                      background: "#f8fafc",
                      padding: "14px",
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      className="pr-avatar"
                      style={{
                        width: "52px",
                        height: "52px",
                        fontSize: "22px",
                        background: "#2563eb",
                        boxShadow: "0 2px 8px rgba(37,99,235,0.3)",
                      }}
                    >
                      {selectedReport.pic ? (
                        <img src={selectedReport.pic} alt={selectedReport.username} />
                      ) : (
                        selectedReport.username?.substring(0, 1).toUpperCase()
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "17px", fontWeight: 800, color: "#0f172a" }}>
                          {selectedReport.username}
                        </span>
                        <span className={`pr-badge ${selectedReport.status.toLowerCase()}`}>
                          {selectedReport.status}
                        </span>
                      </div>
                      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                        <b>{selectedReport.role}</b> &bull; {selectedReport.designation || "Executive"} &bull; {selectedReport.city || "Head Office"}
                      </div>
                      <div style={{ display: "flex", gap: "12px", marginTop: "6px", fontSize: "11.5px" }}>
                        {selectedReport.contact && (
                          <a
                            href={`https://wa.me/${selectedReport.contact.replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              color: "#16a34a",
                              fontWeight: 700,
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <Phone size={12} /> {selectedReport.contact}
                          </a>
                        )}
                        {selectedReport.email && (
                          <span style={{ color: "#475569", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <Mail size={12} /> {selectedReport.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Attendance & Shift Times Grid */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "12px",
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      style={{
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        padding: "12px",
                        borderRadius: "8px",
                      }}
                    >
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>
                        Punch In Time
                      </div>
                      <div
                        style={{
                          fontSize: "16px",
                          fontWeight: 800,
                          color: "#15803d",
                          marginTop: "2px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <Clock size={16} />
                        {selectedReport.attendanceIn || "Not Punched"}
                      </div>
                      <div style={{ fontSize: "11px", color: "#166534", marginTop: "3px" }}>
                        Location: {selectedReport.locationin || "Branch Office"}
                      </div>
                    </div>

                    <div
                      style={{
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        padding: "12px",
                        borderRadius: "8px",
                      }}
                    >
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                        Punch Out Time
                      </div>
                      <div
                        style={{
                          fontSize: "16px",
                          fontWeight: 800,
                          color: "#b91c1c",
                          marginTop: "2px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <Clock size={16} />
                        {selectedReport.attendanceOut || "Not Punched"}
                      </div>
                      <div style={{ fontSize: "11px", color: "#991b1b", marginTop: "3px" }}>
                        Shift Duration: {selectedReport.attendanceIn !== "-" && selectedReport.attendanceOut !== "-" ? "Completed" : "In Progress"}
                      </div>
                    </div>
                  </div>

                  {/* Key Activity Metrics Grid */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: "12px",
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      style={{
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        padding: "10px",
                        borderRadius: "8px",
                        textAlign: "center",
                      }}
                    >
                      <div style={{ fontSize: "11px", color: "#1e40af", fontWeight: 700, textTransform: "uppercase" }}>
                        Leads Touched
                      </div>
                      <div style={{ fontSize: "20px", fontWeight: 800, color: "#2563eb", marginTop: "2px" }}>
                        {selectedReport.leadsTouched || 0}
                      </div>
                    </div>

                    <div
                      style={{
                        background: "#fffbeb",
                        border: "1px solid #fde68a",
                        padding: "10px",
                        borderRadius: "8px",
                        textAlign: "center",
                      }}
                    >
                      <div style={{ fontSize: "11px", color: "#92400e", fontWeight: 700, textTransform: "uppercase" }}>
                        Activities Logged
                      </div>
                      <div style={{ fontSize: "20px", fontWeight: 800, color: "#d97706", marginTop: "2px" }}>
                        {selectedReport.totalActivities || 0}
                      </div>
                    </div>

                    <div
                      style={{
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        padding: "10px",
                        borderRadius: "8px",
                        textAlign: "center",
                      }}
                    >
                      <div style={{ fontSize: "11px", color: "#166534", fontWeight: 700, textTransform: "uppercase" }}>
                        Stage Changes
                      </div>
                      <div style={{ fontSize: "20px", fontWeight: 800, color: "#16a34a", marginTop: "2px" }}>
                        {selectedReport.stageChanges || 0}
                      </div>
                    </div>
                  </div>

                  {/* Daily Work Summary / Accomplishments */}
                  <div style={{ marginBottom: "16px" }}>
                    <div
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "#0f172a",
                        marginBottom: "6px",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <Briefcase size={14} color="#2563eb" />
                      Daily Work Summary & Accomplishments:
                    </div>
                    <div
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        padding: "12px 14px",
                        borderRadius: "8px",
                        fontSize: "13px",
                        color: "#334155",
                        lineHeight: 1.6,
                        minHeight: "60px",
                      }}
                    >
                      {selectedReport.workReport || "No daily activity remarks recorded for this period."}
                    </div>
                  </div>

                  {/* Supervisor Remarks */}
                  {selectedReport.remarks && (
                    <div
                      style={{
                        background: "#fff7ed",
                        border: "1px solid #fed7aa",
                        padding: "10px 14px",
                        borderRadius: "8px",
                        fontSize: "12.5px",
                        color: "#9a3412",
                        marginBottom: "12px",
                      }}
                    >
                      <b>Supervisor Remarks:</b> {selectedReport.remarks}
                    </div>
                  )}
                </div>

                <div
                  className="pr-modal-footer"
                  style={{
                    background: "#f8fafc",
                    borderTop: "1px solid #e2e8f0",
                    padding: "12px 20px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <button
                    type="button"
                    className="btn-pr-cancel"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    onClick={handlePrintReport}
                  >
                    <Printer size={14} /> Print Statement
                  </button>

                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      type="button"
                      className="btn-pr-cancel"
                      onClick={() => setShowDetailsModal(false)}
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      className="btn-pr-save"
                      onClick={() => {
                        setShowDetailsModal(false);
                        setAttendanceStaff(selectedReport.username);
                        setAttendanceInTime(
                          selectedReport.attendanceIn !== "-" ? selectedReport.attendanceIn : "09:30 AM"
                        );
                        setAttendanceOutTime(
                          selectedReport.attendanceOut !== "-" ? selectedReport.attendanceOut : "06:30 PM"
                        );
                        setAttendanceWorkReport(
                          selectedReport.workReport !== "No activity recorded" ? selectedReport.workReport : ""
                        );
                        setShowAttendanceModal(true);
                      }}
                    >
                      <UserCheck size={14} style={{ display: "inline", marginRight: "4px" }} />
                      Edit Attendance
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default PerformanceReportPage;
