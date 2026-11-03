import React, { useState, useEffect } from "react";
import { X, Search, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { dashboardAPI } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";

const LeadDrilldownModal = ({ filter, onClose }) => {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 12;

  const fetchLeadsData = async () => {
    if (!filter) return;
    setLoading(true);
    try {
      const params = {
        source: filter.source,
        status: filter.status,
        verified: filter.verified,
        from: filter.from === "All Time" ? undefined : filter.from,
        to: filter.to === "All Time" ? undefined : filter.to,
        branchid: filter.branchid,
        search: debouncedSearch.trim() || undefined,
        page,
        limit,
      };
      const res = await dashboardAPI.getLeads(params);
      if (res.data?.success) {
        setLeads(res.data.leads || []);
        setTotal(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (e) {
      console.error("Failed to fetch drilldown leads:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [filter, debouncedSearch]);

  useEffect(() => {
    if (filter) {
      fetchLeadsData();
    }
  }, [filter, page, debouncedSearch]);

  if (!filter) return null;

  const handleExportCSV = () => {
    if (!leads.length) return;
    const headers = [
      "ID",
      "Name",
      "Contact",
      "Email",
      "City",
      "Course",
      "Status",
      "Source",
      "Date",
    ];
    const rows = leads.map((l) => [
      l.ID,
      `"${(l.name || "").replace(/"/g, '""')}"`,
      `"${l.contact || ""}"`,
      `"${l.email || ""}"`,
      `"${l.city || ""}"`,
      `"${(l.course || "").replace(/"/g, '""')}"`,
      `"${l.leadstatus || ""}"`,
      `"${l.utm_source || "Not Mapped"}"`,
      `"${l.createdon || l.rd || ""}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `leads_${filter.title.toLowerCase().replace(/[^a-z0-9]/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{filter.title}</h3>
            <p className="modal-sub">
              Showing {leads.length} of {total.toLocaleString()} total matching
              leads
            </p>
          </div>
          <div className="modal-actions">
            <button
              className="export-btn"
              onClick={handleExportCSV}
              title="Export current page to CSV"
            >
              <Download size={15} /> Export CSV
            </button>
            <button className="close-btn" onClick={onClose} aria-label="Close">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="modal-search-bar">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search leads by name, contact, course, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="clear-search" onClick={() => setSearch("")}>
              ✕
            </button>
          )}
        </div>

        <div className="modal-body">
          {loading ? (
            <div className="modal-loading">
              <div className="loading-spinner" />
              <p>Loading leads data...</p>
            </div>
          ) : leads.length === 0 ? (
            <div className="modal-empty">
              <p>No leads found matching criteria.</p>
            </div>
          ) : (
            <div className="modal-table-wrap">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Contact</th>
                    <th>Email</th>
                    <th>City</th>
                    <th>Course</th>
                    <th>Status</th>
                    <th>Source</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.ID}>
                      <td>#{l.ID}</td>
                      <td className="lead-name-cell">
                        <strong>{l.name || "N/A"}</strong>
                      </td>
                      <td>{l.contact || "-"}</td>
                      <td className="lead-email-cell">{l.email || "-"}</td>
                      <td>{l.city || "-"}</td>
                      <td className="lead-course-cell">{l.course || "-"}</td>
                      <td>
                        <span
                          className={`status-tag status-${(
                            l.leadstatus || "default"
                          )
                            .toLowerCase()
                            .replace(/[^a-z0-9]/g, "-")}`}
                        >
                          {l.leadstatus || "Untouched"}
                        </span>
                      </td>
                      <td>
                        <span className="source-tag">
                          {l.utm_source || "Not Mapped"}
                        </span>
                      </td>
                      <td className="lead-date-cell">
                        {l.createdon || l.rd || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <span className="page-info">
            Page {page} of {totalPages}
          </span>
          <div className="pagination-controls">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
              className="page-btn"
            >
              <ChevronLeft size={16} /> Prev
            </button>
            <button
              disabled={page >= totalPages || loading}
              onClick={() => setPage(page + 1)}
              className="page-btn"
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LeadDrilldownModal;
