import React, { useState, useEffect } from "react";
import { Search, RefreshCw } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { crmAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import "./DownloadQuestionLeadPage.css";
const DownloadQuestionLeadPage = () => {
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(25);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const fetchLeads = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getDownloadQuestionLeads({
                search: debouncedSearch.trim() || undefined,
                page,
                limit: pageSize,
            });
            if (res.data && res.data.success) {
                setLeads(res.data.leads || []);
                setTotal(res.data.total || 0);
            }
        }
        catch (err) {
            console.error("Failed to fetch download question leads:", err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        setPage(1);
    }, [debouncedSearch]);
    useEffect(() => {
        fetchLeads();
    }, [page, debouncedSearch]);
    const handleSearchKeyDown = (e) => {
        if (e.key === "Enter") {
            setPage(1);
            fetchLeads();
        }
    };
    const handleSearchChange = (e) => {
        setSearch(e.target.value);
    };
    const formatDate = (rd, createdon) => {
        if (createdon && createdon.includes("/")) {
            return createdon.split(",")[0].trim();
        }
        if (rd && rd.includes("-")) {
            const parts = rd.split("-");
            if (parts.length === 3) {
                return `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
        }
        return rd || createdon || "-";
    };
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    // Render pagination buttons (e.g. 1 2 3 4 5 6 7)
    const renderPaginationButtons = () => {
        const pages = [];
        const maxVisible = 7;
        let startPage = Math.max(1, page - 3);
        let endPage = Math.min(totalPages, startPage + maxVisible - 1);
        if (endPage - startPage + 1 < maxVisible) {
            startPage = Math.max(1, endPage - maxVisible + 1);
        }
        for (let i = startPage; i <= endPage; i++) {
            pages.push(i);
        }
        return (<div className="dq-pagination">
        <button type="button" className="dq-page-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} title="Previous Page">
          &laquo;
        </button>
        {pages.map((p) => (<button key={p} type="button" className={`dq-page-btn ${p === page ? "active" : ""}`} onClick={() => setPage(p)}>
            {p}
          </button>))}
        <button type="button" className="dq-page-btn" disabled={page >= totalPages} onClick={() => setPage(page + 1)} title="Next Page">
          &raquo;
        </button>
      </div>);
    };
    return (<AdminLayout pageName="Download Question Lead Details">
      <div className="dq-page-container">
        {/* Main Content Box */}
        <div className="dq-main-box">
          {/* Box Header Line */}
          <div className="dq-box-header-line">
            <div className="dq-header-title">
              <span className="dq-header-title-icon">&#128073;</span>
              <span>DOWNLOAD QUESTION LEAD DEATILS</span>
            </div>
            <div className="dq-search-wrapper">
              <input type="text" className="dq-search-input" placeholder="Search" value={search} onChange={handleSearchChange} onKeyDown={handleSearchKeyDown}/>
              <Search size={14} className="dq-search-icon"/>
            </div>
          </div>

          {/* Sub Header Line */}
          <div className="dq-sub-header-line">
            <div className="dq-records-count">
              <b>All Records :</b> {total}
            </div>
            {totalPages > 1 && renderPaginationButtons()}
          </div>

          {/* LMS-Style Status Legend Bar */}
          <div className="lead-table-header-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", background: "#f8fafc", border: "1px solid #d2d6de", borderBottom: "none", borderRadius: "4px 4px 0 0", marginTop: "10px" }}>
            <div className="cv-legend-container">
              <span className="cv-legend-title">STATUS:</span>
              <span className="cv-legend-item">
                <span className="cv-legend-dot cv-legend-dot-active" /> Touched
              </span>
              <span className="cv-legend-item">
                <span className="cv-legend-dot cv-legend-dot-disabled" /> Untouched
              </span>
            </div>
            <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
              Total: <b style={{ color: "#1e293b" }}>{total}</b> Leads
            </div>
          </div>

          {/* Table Container */}
          <div className="dq-table-responsive">
            {loading ? (<div className="dq-state-msg">
                <RefreshCw size={22} className="dq-spin" style={{ marginBottom: "8px" }}/>
                <div>Loading Question Leads...</div>
              </div>) : leads.length === 0 ? (<div className="dq-state-msg">
                No question leads found.
              </div>) : (<table width="100%" border={1} cellPadding={1} cellSpacing={1} id="tblData" className="dq-table">
                <thead>
                  <tr className="theader" style={{ height: "33px", textAlign: "center" }}>
                    <td width="60" style={{ textAlign: "center" }}>SN</td>
                    <td width="100" style={{ textAlign: "left", paddingLeft: "10px" }}>Date</td>
                    <td style={{ textAlign: "left", paddingLeft: "10px" }}>Name</td>
                    <td width="400" style={{ textAlign: "left", paddingLeft: "10px" }}>Email ID</td>
                    <td width="110" style={{ textAlign: "center" }}>Phone No</td>
                    <td width="110" style={{ textAlign: "center" }}>Course</td>
                    <td width="220" style={{ textAlign: "left", paddingLeft: "10px" }}>Created On</td>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead, index) => {
                const sn = total - ((page - 1) * pageSize + index);
                const isEven = index % 2 === 1;
                const isUntouched = String(lead.status) === "0" || !lead.status || (lead.leadstatus || "").toLowerCase() === "untouched";
                return (<tr key={lead.ID || index} className={`tcontent ${isUntouched ? "untouched" : "touched"}`} style={{ backgroundColor: isEven ? "#F8F8FF" : "#ffffff" }}>
                        <td className="col-sn" style={{ textAlign: "center", position: "relative", width: "50px" }}>
                          <span
                            className="cv-row-status-strip"
                            style={{
                              backgroundColor: isUntouched ? "#ef4444" : "#10b981",
                            }}
                            title={isUntouched ? "Status: Untouched" : "Status: Touched"}
                          />
                          <b>{sn}</b>
                        </td>
                        <td className="col-date" style={{ textAlign: "left" }}>
                          {formatDate(lead.rd, lead.createdon)}
                        </td>
                        <td className="col-name" style={{ textAlign: "left", paddingLeft: "10px", lineHeight: "20px" }}>
                          <b>{lead.name || "-"}</b>
                        </td>
                        <td className="col-email" style={{ textAlign: "left", paddingLeft: "10px", lineHeight: "20px" }}>
                          {lead.email ? (<a href={`mailto:${lead.email}`} style={{ color: "#0000FF", textDecoration: "none" }}>
                              {lead.email}
                            </a>) : ("-")}
                        </td>
                        <td className="col-phone" style={{ textAlign: "center" }}>
                          {lead.contact || "-"}
                        </td>
                        <td className="col-course" style={{ textAlign: "center" }}>
                          {lead.course || "-"}
                        </td>
                        <td className="col-createdon" style={{ textAlign: "left", paddingLeft: "10px", lineHeight: "20px" }}>
                          {lead.createdon || lead.rd || "-"}
                        </td>
                      </tr>);
            })}
                </tbody>
              </table>)}
          </div>

          {/* Bottom Pagination */}
          {!loading && totalPages > 1 && (<div style={{ display: "flex", justifyContent: "flex-end", marginTop: "15px" }}>
              {renderPaginationButtons()}
            </div>)}
        </div>
      </div>
    </AdminLayout>);
};
export default DownloadQuestionLeadPage;
