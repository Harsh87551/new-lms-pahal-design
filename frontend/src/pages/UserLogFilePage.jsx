import React, { useState, useEffect } from "react";
import { ShieldCheck, Trash2, Database, Clock, Users, Filter, FileText, Globe, RotateCw } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import CustomDatePicker from "../components/common/CustomDatePicker";
import { crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { showConfirm, showSuccess, showError } from "../utils/sweetalert";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
import "./UserLogFilePage.css";
const UserLogFilePage = ({ isEmbedded = false, embedded = false }) => {
    // Format dates matching DD-MM-YYYY
    const getTodayFormatted = () => {
        const d = new Date();
        const day = String(d.getDate()).padStart(2, "0");
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
    };
    const [startDate, setStartDate] = useState("11-11-2026");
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
    const staffOptions = [
        { value: "", label: "-- All Staff Members --" },
        ...staffList.map((st) => ({
            value: String(st.id),
            label: `${st.name}${st.designation ? ` (${st.designation})` : ""}`,
        })),
    ];
    // Fetch dynamic logs & stats from backend
    const fetchLogs = async (overrideParams = null) => {
        setLoading(true);
        try {
            const searchVal = overrideParams && overrideParams.search !== undefined
                ? overrideParams.search
                : (debouncedSearch.trim() || undefined);
            const startVal = overrideParams && overrideParams.startDate !== undefined
                ? overrideParams.startDate
                : startDate;
            const endVal = overrideParams && overrideParams.endDate !== undefined
                ? overrideParams.endDate
                : endDate;
            const userVal = overrideParams && overrideParams.userId !== undefined
                ? overrideParams.userId
                : selectedStaff;
            const pageVal = overrideParams && overrideParams.page !== undefined
                ? overrideParams.page
                : page;

            const res = await crmAPI.getLogFiles({
                search: searchVal,
                startDate: startVal,
                endDate: endVal,
                userId: userVal,
                page: pageVal,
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
        }
        catch (err) {
            console.error("Failed to fetch audit log files:", err);
            setLogs([]);
            setTotal(0);
        }
        finally {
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
        if (e)
            e.preventDefault();
        setPage(1);
        fetchLogs();
    };
    const handleResetFilter = () => {
        setStartDate("");
        setEndDate("");
        setSelectedStaff("");
        setSearch("");
        setSelectedIds([]);
        setPage(1);
        fetchLogs({
            search: undefined,
            startDate: "",
            endDate: "",
            userId: "",
            page: 1,
        });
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
        const isSelectedMode = selectedIds.length > 0;
        const msg = isSelectedMode
            ? `Are you sure you want to delete ${selectedIds.length} selected log record(s)?`
            : "Are you sure you want to clear system audit logs? This action cannot be undone.";
        const confirmed = await showConfirm(msg, {
            title: "Confirm Clear Logs",
            confirmButtonText: "Yes, Clear",
            isDanger: true,
        });
        if (confirmed) {
            try {
                const res = await crmAPI.clearLogFiles(isSelectedMode ? selectedIds : undefined);
                showSuccess(res.data?.message || "Logs cleared successfully.");
                setSelectedIds([]);
                fetchLogs();
            }
            catch (err) {
                showError(err.response?.data?.message || "Failed to clear logs.");
            }
        }
    };
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(logs.map((l) => l.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelectRow = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const isEmbed = Boolean(isEmbedded || embedded);
    const content = (<div className={`audit-log-page ${isEmbed ? "embedded-audit-page" : ""}`}>
      {/* 1. Header Banner */}
      <div className="audit-banner-card">
        <div className="audit-banner-left">
          <div className="audit-banner-icon">
            <ShieldCheck size={32} color="#60a5fa"/>
          </div>
          <div className="audit-banner-titles">
            <h2>System Activity & Audit Log Files</h2>
            <p>Track real-time staff activity, logins, data mutations, and security audit logs</p>
          </div>
        </div>

        <button type="button" className="btn-clear-logs" onClick={handleClearLogs}>
          <Trash2 size={15}/>
          <span>{selectedIds.length > 0 ? `Delete (${selectedIds.length}) Logs` : "Clear All System Logs"}</span>
        </button>
      </div>

      {/* 2. 3 Metric Stat Cards */}
      <div className="audit-stats-grid">
        {/* Total Logs */}
        <div className="audit-stat-card blue">
          <div className="audit-stat-info">
            <div className="stat-value">{stats.totalLogs.toLocaleString()}</div>
            <div className="stat-label">TOTAL SYSTEM LOGS RECORDED</div>
          </div>
          <div className="audit-stat-icon">
            <Database size={36}/>
          </div>
        </div>

        {/* Logs Today */}
        <div className="audit-stat-card green">
          <div className="audit-stat-info">
            <div className="stat-value">{stats.todayLogs}</div>
            <div className="stat-label">LOGS RECORDED TODAY</div>
          </div>
          <div className="audit-stat-icon">
            <Clock size={36}/>
          </div>
        </div>

        {/* Active Staff */}
        <div className="audit-stat-card purple">
          <div className="audit-stat-info">
            <div className="stat-value">{stats.activeUsers}</div>
            <div className="stat-label">ACTIVE STAFF & USERS</div>
          </div>
          <div className="audit-stat-icon">
            <Users size={36}/>
          </div>
        </div>
      </div>

      {/* 3. Filter Bar Card */}
      <div className="audit-filter-card">
        <form className="audit-filter-row" onSubmit={handleApplyFilter}>
          <div className="audit-field-group">
            <label>Start Date:</label>
            <CustomDatePicker value={startDate} onChange={setStartDate} placeholder="01-10-2026"/>
          </div>

          <div className="audit-field-group">
            <label>End Date:</label>
            <CustomDatePicker value={endDate} onChange={setEndDate} placeholder="07-10-2026"/>
          </div>

          <div className="audit-field-group" style={{ minWidth: "220px", flex: 1 }}>
            <label>Filter Staff / User:</label>
            <Select options={staffOptions} value={staffOptions.find((opt) => opt.value === String(selectedStaff)) || staffOptions[0]} onChange={(opt) => setSelectedStaff(opt ? opt.value : "")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
          </div>

          <button type="submit" className="btn-audit-apply">
            <Filter size={14}/>
            <span>Apply Filter</span>
          </button>
          <button type="button" className="btn-audit-reset" onClick={handleResetFilter}>
            <RotateCw size={14}/>
            <span>Reset</span>
          </button>
        </form>
      </div>

      {/* 4. Audit Log Trail Card */}
      <div className="audit-trail-card">
        <div className="audit-trail-header">
          <div className="audit-trail-title">
            <FileText size={17} color="#2563eb"/>
            <span>Audit Log Trail</span>
          </div>

          <form onSubmit={handleSearchSubmit} className="audit-search-input-wrap">
            <input type="text" className="audit-search-input" placeholder="Search action, IP, user..." value={search} onChange={handleSearchChange}/>
          </form>
        </div>

        {/* Audit Log Table */}
        <div className="audit-log-table-wrap">
          <table className="audit-log-table">
            <thead>
              <tr>
                <th style={{ width: "45px" }} className="col-center">#</th>
                <th style={{ width: "35px" }} className="col-center">
                  <input type="checkbox" checked={logs.length > 0 && selectedIds.length === logs.length} onChange={toggleSelectAll} style={{ cursor: "pointer" }}/>
                </th>
                <th style={{ width: "150px" }}>
                  TIMESTAMP<br />/ DATE
                </th>
                <th style={{ width: "140px" }}>
                  STAFF<br />MEMBER
                </th>
                <th>ACTIVITY / ACTION DESCRIPTION</th>
                <th style={{ width: "150px" }}>IP ADDRESS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (<tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "50px", color: "#64748b" }}>
                    Loading audit trail from database...
                  </td>
                </tr>) : logs.length === 0 ? (<tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "50px", color: "#64748b", fontWeight: 500 }}>
                    No audit log records found matching your filters.
                  </td>
                </tr>) : (logs.map((row, idx) => {
            const rowIndex = total - ((page - 1) * pageSize + idx);
            const isChecked = selectedIds.includes(row.ID);
            return (<tr key={row.ID || idx} style={{ backgroundColor: isChecked ? "#f0f7ff" : undefined }}>
                      <td className="col-center" style={{ fontWeight: 600, color: "#475569" }}>
                        {rowIndex}
                      </td>
                      <td className="col-center">
                        <input type="checkbox" checked={isChecked} onChange={() => toggleSelectRow(row.ID)} style={{ cursor: "pointer" }}/>
                      </td>
                      <td>
                        <div className="audit-timestamp-cell">
                          <Clock size={13} className="audit-clock-icon"/>
                          <span className="audit-timestamp-text">
                            {row.logtime || row.rd || "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="audit-staff-cell">
                          {row.staffName || (row.userid ? `User #${row.userid}` : "System Admin")}
                        </div>
                      </td>
                      <td>
                        <div className="audit-desc-box">
                          <div className="audit-desc-main" dangerouslySetInnerHTML={{
                    __html: row.remarks || `<b>${row.staffName || 'User'}</b> visited system page`,
                }}/>
                          {row.pageurl && (<div className="audit-desc-module">
                              <span style={{ color: "#94a3b8" }}>%</span> Module: {row.pageurl}
                            </div>)}
                        </div>
                      </td>
                      <td>
                        <div className="audit-ip-cell">
                          <Globe size={13} className="audit-ip-icon"/>
                          <span>{row.ip || "127.0.0.1"}</span>
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (<div className="audit-pagination-bar">
            <div className="audit-page-info">
              Showing {(page - 1) * pageSize + 1} to {Math.min(total, page * pageSize)} of {total} entries
            </div>

            <div className="audit-page-btn-group">
              <button type="button" className="audit-page-btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                &laquo; Previous
              </button>

              {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                let p = i + 1;
                if (totalPages > 7) {
                    if (page > 4) {
                        p = page - 3 + i;
                        if (p > totalPages)
                            p = totalPages - (6 - i);
                    }
                }
                return (<button key={p} type="button" className={`audit-page-btn ${page === p ? "active" : ""}`} onClick={() => setPage(p)}>
                    {p}
                  </button>);
            })}

              <button type="button" className="audit-page-btn" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                Next &raquo;
              </button>
            </div>
          </div>)}
      </div>
    </div>);
    if (isEmbed) {
        return content;
    }

    const logActions = (
      <div className="lead-header-actions">
        <button
          type="button"
          className="btn-dash-refresh"
          onClick={fetchLogs}
          disabled={loading}
          title="Refresh audit log entries"
        >
          <RotateCw size={14} className={loading ? "cv-spinning" : ""} style={{ color: "#059669" }} />
          <span>Refresh Logs</span>
        </button>
      </div>
    );

    return (<AdminLayout pageName="Audit Log Files" actions={logActions}>
      {content}
    </AdminLayout>);
};
export default UserLogFilePage;
