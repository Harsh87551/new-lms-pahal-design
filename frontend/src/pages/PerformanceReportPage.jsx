import React, { useState, useEffect, useRef } from "react";
import { Calendar, Search as SearchIcon, Download, UserCheck, MoreVertical, RefreshCw, X, CheckCircle, Activity, Clock, Save, } from "lucide-react";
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
    const [activeDropdownId, setActiveDropdownId] = useState(null);
    const dropdownRef = useRef(null);
    // Modal State: Record Attendance / Present In
    const [showAttendanceModal, setShowAttendanceModal] = useState(false);
    const [attendanceStaff, setAttendanceStaff] = useState("");
    const [attendanceInTime, setAttendanceInTime] = useState("09:30 AM");
    const [attendanceOutTime, setAttendanceOutTime] = useState("06:30 PM");
    const [attendanceLocation, setAttendanceLocation] = useState("Head Office");
    const [attendanceWorkReport, setAttendanceWorkReport] = useState("");
    const [attendanceRemarks, setAttendanceRemarks] = useState("");
    // Modal State: View Activity Details
    const [selectedReport, setSelectedReport] = useState(null);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    // Close dropdown on click outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setActiveDropdownId(null);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);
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
        }
        catch (err) {
            console.error("Error fetching performance report:", err);
        }
        finally {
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
            }
            else {
                showError(res.data?.message || "Failed to log attendance");
            }
        }
        catch (err) {
            console.error("Error recording attendance:", err);
            showError(err.response?.data?.message || "Failed to log attendance");
        }
    };
    const handleExportCSV = () => {
        if (reports.length === 0) {
            showWarning("No performance report data available to export!");
            return;
        }
        let csv = "ID,Staff Name,Email,Contact,Designation,Status,Attendance In,Attendance Out,Leads Touched,Total Activities,Stage Updates,Work Report\n";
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
          <UserNavTabs activeTab="daily-report"/>

          <div className="hrm-tab-body">
            {/* Top Action Bar (PRESENT IN button + Search input) */}
            <div className="pr-action-bar">
          <button type="button" className="btn-pr-present" onClick={() => {
            setAttendanceStaff(reports[0]?.username || "Staff Member");
            setShowAttendanceModal(true);
        }}>
            <UserCheck size={16}/>
            PRESENT IN
          </button>

          <div className="pr-search-box">
            <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()}/>
            <SearchIcon className="pr-search-icon" size={16}/>
          </div>
        </div>

        {/* Filter Box (Date Pickers + Q Search button) */}
        <div className="pr-filter-box">
          <div className="pr-date-group">
            <input type="text" value={startDate} onChange={(e) => setStartDate(e.target.value)} placeholder="DD-MM-YYYY"/>
            <Calendar className="pr-date-icon" size={16}/>
          </div>

          <div className="pr-date-group">
            <input type="text" value={endDate} onChange={(e) => setEndDate(e.target.value)} placeholder="DD-MM-YYYY"/>
            <Calendar className="pr-date-icon" size={16}/>
          </div>

          <button type="button" className="btn-pr-search" onClick={handleSearch}>
            <SearchIcon size={14}/> Search
          </button>

          <button type="button" className="btn-pr-search" style={{
            backgroundColor: presentOnlyFilter ? "#00a65a" : "#777",
            backgroundImage: "none",
            borderColor: presentOnlyFilter ? "#008d4c" : "#666",
        }} onClick={togglePresentFilter}>
            {presentOnlyFilter ? "Showing Present Staff" : "Show All Staff"}
          </button>

          <button type="button" className="btn-pr-search" style={{ backgroundColor: "#f39c12", backgroundImage: "none", borderColor: "#e08e0b" }} onClick={fetchPerformanceReport}>
            <RefreshCw size={14}/> Refresh
          </button>

          <button type="button" className="btn-pr-search" style={{ backgroundColor: "#00a65a", backgroundImage: "none", borderColor: "#008d4c" }} onClick={handleExportCSV}>
            <Download size={14}/> Export CSV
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

        {/* Data Table / Empty State */}
        {loading ? (<div className="pr-empty-container">
            <div style={{ color: "#3c8dbc", fontSize: "16px", fontWeight: "600" }}>
              Loading Staff Performance & Daily Report from MySQL...
            </div>
          </div>) : reports.length === 0 ? (<div className="pr-empty-container">
            <div className="pr-empty-text">No data available...</div>
            <div className="pr-empty-author">- Admin</div>
          </div>) : (<div className="pr-table-box">
            <div className="pr-table-wrapper">
              <table className="pr-table">
                <thead>
                  <tr>
                    <th>SN</th>
                    <th>Staff Name & Contact</th>
                    <th>Role / Designation</th>
                    <th>Status</th>
                    <th>In Time</th>
                    <th>Out Time</th>
                    <th>Leads Touched</th>
                    <th>Calls / Activities</th>
                    <th>Stage Updates</th>
                    <th>Daily Work Report</th>
                    <th style={{ width: "60px", textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((row, idx) => {
                const sn = (page - 1) * pageSize + idx + 1;
                const isDropdownOpen = activeDropdownId === row.id;
                return (<tr key={row.id}>
                        <td>{sn}</td>
                        <td>
                          <div className="pr-user-cell">
                            <div className="pr-avatar">
                              {row.pic ? (<img src={row.pic} alt={row.username}/>) : (row.username?.substring(0, 1).toUpperCase())}
                            </div>
                            <div>
                              <div className="pr-user-name">{row.username}</div>
                              {row.contact ? (<a href={`https://wa.me/${row.contact.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" style={{
                            fontSize: "11px",
                            color: "#25D366",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                            textDecoration: "none",
                        }}>
                                  <i className="fa fa-whatsapp" style={{ color: "#25D366", fontSize: "12px" }}></i>
                                  {row.contact}
                                </a>) : (<div className="pr-user-email">{row.email || "-"}</div>)}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: "600" }}>{row.role}</div>
                          <div style={{ fontSize: "11px", color: "#777" }}>{row.designation}</div>
                        </td>
                        <td>
                          <span className={`pr-badge ${row.status.toLowerCase()}`}>
                            {row.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                            <Clock size={12} color="#00a65a"/>
                            {row.attendanceIn}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                            <Clock size={12} color="#dd4b39"/>
                            {row.attendanceOut}
                          </div>
                        </td>
                        <td style={{ fontWeight: "700", color: "#3c8dbc" }}>
                          {row.leadsTouched}
                        </td>
                        <td style={{ fontWeight: "700", color: "#f39c12" }}>
                          {row.totalActivities}
                        </td>
                        <td style={{ fontWeight: "700", color: "#00a65a" }}>
                          {row.stageChanges}
                        </td>
                        <td style={{ maxWidth: "220px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {row.workReport || "-"}
                        </td>
                        <td style={{ position: "relative", textAlign: "center" }}>
                          <button type="button" className="pr-btn-dots" onClick={() => setActiveDropdownId(isDropdownOpen ? null : row.id)}>
                            <MoreVertical size={14}/>
                          </button>

                          {isDropdownOpen && (<div className="pr-action-dropdown-menu" ref={dropdownRef}>
                              <button type="button" className="pr-action-dropdown-item" onClick={() => {
                            setSelectedReport(row);
                            setShowDetailsModal(true);
                            setActiveDropdownId(null);
                        }}>
                                <Activity size={14} color="#3c8dbc"/> View Activity Details
                              </button>
                              <button type="button" className="pr-action-dropdown-item" onClick={() => {
                            setAttendanceStaff(row.username);
                            setAttendanceInTime(row.attendanceIn !== "-" ? row.attendanceIn : "09:30 AM");
                            setAttendanceOutTime(row.attendanceOut !== "-" ? row.attendanceOut : "06:30 PM");
                            setAttendanceWorkReport(row.workReport !== "No activity recorded" ? row.workReport : "");
                            setShowAttendanceModal(true);
                            setActiveDropdownId(null);
                        }}>
                                <CheckCircle size={14} color="#00a65a"/> Record Attendance In/Out
                              </button>
                            </div>)}
                        </td>
                      </tr>);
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
                <button type="button" className="pr-page-btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </button>
                <button type="button" className="pr-page-btn active">
                  {page}
                </button>
                <button type="button" className="pr-page-btn" disabled={page * pageSize >= total} onClick={() => setPage((p) => p + 1)}>
                  Next
                </button>
              </div>
            </div>
          </div>)}
          </div>
        </div>

        {/* Drawer: PRESENT IN / Record Attendance */}
        <div className={`pr-modal-overlay ${showAttendanceModal ? "show" : ""}`} onClick={() => setShowAttendanceModal(false)}>
          <div className={`pr-modal-content ${showAttendanceModal ? "show" : ""}`} onClick={(e) => e.stopPropagation()}>
              <div className="pr-modal-header">
                <h4>Record Attendance & Daily Work Report</h4>
                <button className="pr-modal-close" onClick={() => setShowAttendanceModal(false)}>
                  <X size={18}/>
                </button>
              </div>
              <form onSubmit={handleSaveAttendance}>
                <div className="pr-modal-body">
                  <div className="pr-form-group">
                    <label>Staff Name *</label>
                    <input type="text" required value={attendanceStaff} onChange={(e) => setAttendanceStaff(e.target.value)}/>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div className="pr-form-group">
                      <label>In Time</label>
                      <input type="text" value={attendanceInTime} onChange={(e) => setAttendanceInTime(e.target.value)} placeholder="09:30 AM"/>
                    </div>
                    <div className="pr-form-group">
                      <label>Out Time</label>
                      <input type="text" value={attendanceOutTime} onChange={(e) => setAttendanceOutTime(e.target.value)} placeholder="06:30 PM"/>
                    </div>
                  </div>

                  <div className="pr-form-group">
                    <label>Office Location / Branch</label>
                    <input type="text" value={attendanceLocation} onChange={(e) => setAttendanceLocation(e.target.value)} placeholder="Head Office / Centre Name"/>
                  </div>

                  <div className="pr-form-group">
                    <label>Daily Work Summary / Accomplishments</label>
                    <textarea rows={3} value={attendanceWorkReport} onChange={(e) => setAttendanceWorkReport(e.target.value)} placeholder="Summarize daily calls, follow-ups, admissions..."/>
                  </div>

                  <div className="pr-form-group">
                    <label>Supervisor Remarks</label>
                    <input type="text" value={attendanceRemarks} onChange={(e) => setAttendanceRemarks(e.target.value)} placeholder="Optional notes or remarks"/>
                  </div>
                </div>

                <div className="pr-modal-footer">
                  <button type="button" className="btn-pr-cancel" onClick={() => setShowAttendanceModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-pr-save">
                    <Save size={14} style={{ display: "inline", marginRight: "4px" }}/> Submit Attendance
                  </button>
                </div>
              </form>
            </div>
          </div>

        {/* Drawer: View Staff Activity Details */}
        <div className={`pr-modal-overlay ${showDetailsModal ? "show" : ""}`} onClick={() => setShowDetailsModal(false)}>
          <div className={`pr-modal-content ${showDetailsModal ? "show" : ""}`} style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            {selectedReport && (<>
                <div className="pr-modal-header">
                  <h4>Staff Performance Details: {selectedReport.username}</h4>
                  <button className="pr-modal-close" onClick={() => setShowDetailsModal(false)}>
                    <X size={18}/>
                  </button>
                </div>
                <div className="pr-modal-body">
                  <div style={{ display: "flex", gap: "15px", marginBottom: "20px", borderBottom: "1px solid #eee", paddingBottom: "15px" }}>
                    <div className="pr-avatar" style={{ width: "50px", height: "50px", fontSize: "20px" }}>
                      {selectedReport.pic ? (<img src={selectedReport.pic} alt={selectedReport.username}/>) : (selectedReport.username?.substring(0, 1).toUpperCase())}
                  </div>
                  <div>
                    <div style={{ fontSize: "16px", fontWeight: "700" }}>{selectedReport.username}</div>
                    <div style={{ fontSize: "12px", color: "#666" }}>
                      {selectedReport.role} &bull; {selectedReport.designation} &bull; {selectedReport.city}
                    </div>
                    <div style={{ fontSize: "12px", color: "#888", marginTop: "3px" }}>
                      Contact: {selectedReport.contact || selectedReport.email || "N/A"}
                    </div>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
                  <div style={{ background: "#f8f9fa", padding: "10px", borderRadius: "4px" }}>
                    <div style={{ fontSize: "11px", color: "#777", textTransform: "uppercase" }}>Attendance In</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#00a65a" }}>{selectedReport.attendanceIn}</div>
                  </div>
                  <div style={{ background: "#f8f9fa", padding: "10px", borderRadius: "4px" }}>
                    <div style={{ fontSize: "11px", color: "#777", textTransform: "uppercase" }}>Attendance Out</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#dd4b39" }}>{selectedReport.attendanceOut}</div>
                  </div>
                  <div style={{ background: "#f8f9fa", padding: "10px", borderRadius: "4px" }}>
                    <div style={{ fontSize: "11px", color: "#777", textTransform: "uppercase" }}>Leads Touched</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#3c8dbc" }}>{selectedReport.leadsTouched}</div>
                  </div>
                  <div style={{ background: "#f8f9fa", padding: "10px", borderRadius: "4px" }}>
                    <div style={{ fontSize: "11px", color: "#777", textTransform: "uppercase" }}>Activities Logged</div>
                    <div style={{ fontSize: "14px", fontWeight: "700", color: "#f39c12" }}>{selectedReport.totalActivities}</div>
                  </div>
                </div>

                <div style={{ marginBottom: "15px" }}>
                  <div style={{ fontSize: "13px", fontWeight: "700", marginBottom: "5px" }}>Daily Work Summary:</div>
                  <div style={{ background: "#fafafa", border: "1px solid #eee", padding: "10px", borderRadius: "4px", fontSize: "13px", color: "#444" }}>
                    {selectedReport.workReport || "No detailed report logged."}
                  </div>
                </div>
              </div>

              <div className="pr-modal-footer">
                <button type="button" className="btn-pr-cancel" onClick={() => setShowDetailsModal(false)}>
                  Close
                </button>
              </div>
            </>)}
          </div>
        </div>
      </div>
    </AdminLayout>);
};
export default PerformanceReportPage;
