import React, { useState, useEffect } from "react";
import { Pencil, X } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import CustomDatePicker from "../components/common/CustomDatePicker";
import { useAuth } from "../context/AuthContext";
import { crmAPI } from "../services/api";
import { showConfirm, showSuccess, showError, showWarning } from "../utils/sweetalert";
import "./LeadManagerPage.css";
import "./CollegeLeadsPage.css";
const CollegeLeadsPage = () => {
    const { user, isImpersonating } = useAuth();
    const userRole = (user?.role || "").toLowerCase().trim();
    const userDesig = (user?.designation || "").toLowerCase().trim();
    const userType = (user?.type || "").toLowerCase().trim();
    // Super Admin, Admin, and Manager have full privileged access to view all leads and allocate colleges
    const isPrivileged = !isImpersonating &&
        (Number(user?.admin) === 1 ||
            userRole.includes("super admin") ||
            userRole.includes("superadmin") ||
            userType.includes("super admin") ||
            userType.includes("superadmin") ||
            userDesig.includes("super admin") ||
            userDesig.includes("superadmin") ||
            userRole.includes("admin") ||
            userDesig.includes("admin") ||
            userType.includes("admin") ||
            userRole.includes("manager") ||
            userDesig.includes("manager") ||
            userType.includes("manager"));
    const showAllottedCollege = isPrivileged;
    const isManager = isPrivileged;
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(250);
    const [total, setTotal] = useState(0);
    const [selectedIds, setSelectedIds] = useState([]);
    // Format today's date as DD-MM-YYYY
    const getTodayFormatted = () => {
        const d = new Date();
        const day = String(d.getDate()).padStart(2, "0");
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
    };
    // Date Range Filters (Start Date: 01-01-2025, End Date: DD-MM-YYYY)
    const [startDate, setStartDate] = useState("01-01-2025");
    const [endDate, setEndDate] = useState(getTodayFormatted);
    // Colleges matching system list from 25_admin_sr
    const defaultColleges = [
        { id: 21, name: "Nalanda College" },
        { id: 22, name: "The Design Village Noida" },
        { id: 23, name: "World University of Design" },
        { id: 24, name: "FLAME University" },
        { id: 25, name: "KRMU, Gurugram" },
    ];
    const [availableColleges, setAvailableColleges] = useState(defaultColleges);
    const [selectedCollegesToAssign, setSelectedCollegesToAssign] = useState([]);
    const [assigning, setAssigning] = useState(false);
    // Edit / Allot College Popup Modal for individual lead
    const [editingCollegeLead, setEditingCollegeLead] = useState(null);
    const [modalSelectedColleges, setModalSelectedColleges] = useState([]);
    const [updatingCollege, setUpdatingCollege] = useState(false);
    // Load dynamic metadata from backend
    useEffect(() => {
        const loadMetadata = async () => {
            try {
                const res = await crmAPI.getOperationalSettings();
                if (res.data && res.data.success) {
                    const d = res.data;
                    if (Array.isArray(d.branches) && d.branches.length > 0) {
                        const extra = d.branches.map((b) => ({
                            id: b.id || b.branchid || b.name,
                            name: b.branchname || b.name,
                        })).filter((b) => Boolean(b.name));
                        setAvailableColleges((prev) => {
                            const map = new Map();
                            prev.forEach((c) => map.set(String(c.id), c));
                            extra.forEach((c) => {
                                if (!map.has(String(c.id)))
                                    map.set(String(c.id), c);
                            });
                            return Array.from(map.values());
                        });
                    }
                }
            }
            catch (err) {
                console.error("Error loading college metadata:", err);
            }
        };
        loadMetadata();
    }, []);
    // Fetch dynamic leads from API / Database
    const fetchLeads = async () => {
        setLoading(true);
        try {
            const res = await crmAPI.getCollegeLeads({
                startDate,
                endDate,
                page,
                limit: pageSize,
            });
            if (res.data && res.data.success) {
                setLeads(Array.isArray(res.data.leads) ? res.data.leads : []);
                setTotal(Number(res.data.total || 0));
                if (Array.isArray(res.data.colleges) && res.data.colleges.length > 0) {
                    const fetchedCols = res.data.colleges.map((c) => ({
                        id: c.id,
                        name: c.name,
                    }));
                    setAvailableColleges(fetchedCols);
                }
            }
        }
        catch (e) {
            console.error("Failed to fetch college leads:", e);
            setLeads([]);
            setTotal(0);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchLeads();
    }, [page]);
    const handleApplyFilter = () => {
        setPage(1);
        fetchLeads();
    };
    // Handle select all checkbox in main table
    const toggleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(leads.map((l) => l.ID));
        }
        else {
            setSelectedIds([]);
        }
    };
    const toggleSelectRow = (id) => {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
    };
    // Toggle assigned college checkbox (Top bar)
    const toggleTopCollegeCheckbox = (collegeIdStr) => {
        setSelectedCollegesToAssign((prev) => prev.includes(collegeIdStr)
            ? prev.filter((c) => c !== collegeIdStr)
            : [...prev, collegeIdStr]);
    };
    // Execute bulk Assign College
    const handleBulkAssignSubmit = async () => {
        if (selectedIds.length === 0) {
            showWarning("Please select at least one lead from the table first!");
            return;
        }
        if (selectedCollegesToAssign.length === 0) {
            showWarning("Please select at least one college from ASSIGNED COLLEGE list!");
            return;
        }
        const confirmed = await showConfirm(`Are you sure you want to assign the selected college(s) to ${selectedIds.length} lead(s)?`, {
            title: "Confirm Assignment",
            confirmButtonText: "Yes, Assign",
            isDanger: false,
        });
        if (!confirmed)
            return;
        setAssigning(true);
        try {
            const collegesStr = selectedCollegesToAssign.join(",");
            const res = await crmAPI.bulkAssignColleges(selectedIds, collegesStr);
            showSuccess(res.data.message || `Assigned to ${selectedIds.length} leads successfully!`);
            setSelectedIds([]);
            setSelectedCollegesToAssign([]);
            fetchLeads();
        }
        catch (err) {
            showError(err.response?.data?.message || "Failed to assign colleges.");
        }
        finally {
            setAssigning(false);
        }
    };
    // Open single lead college edit popup modal
    const openSingleCollegeEdit = (lead) => {
        setEditingCollegeLead(lead);
        const existing = lead.collegelist || "";
        const parsed = existing
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        setModalSelectedColleges(parsed);
    };
    // Toggle college checkbox inside the popup modal
    const toggleModalCollege = (collegeId) => {
        const idStr = String(collegeId).trim();
        const matched = availableColleges.find((c) => String(c.id) === idStr);
        const nameStr = matched ? matched.name.toLowerCase() : "";
        setModalSelectedColleges((prev) => {
            const isAlreadyChecked = prev.some((p) => String(p).trim() === idStr || (nameStr && String(p).trim().toLowerCase() === nameStr));
            if (isAlreadyChecked) {
                return prev.filter((p) => String(p).trim() !== idStr && (!nameStr || String(p).trim().toLowerCase() !== nameStr));
            }
            else {
                return [...prev, idStr];
            }
        });
    };
    // Submit Update College in popup modal
    const handleSaveModalColleges = async (e) => {
        e.preventDefault();
        if (!editingCollegeLead)
            return;
        setUpdatingCollege(true);
        // Normalize to standard college IDs
        const normalizedIds = modalSelectedColleges
            .map((sel) => {
            const selTrim = String(sel).trim();
            const found = availableColleges.find((c) => String(c.id) === selTrim || c.name.toLowerCase() === selTrim.toLowerCase());
            return found ? String(found.id) : selTrim;
        })
            .filter(Boolean);
        const collegeValue = Array.from(new Set(normalizedIds)).join(",");
        try {
            await crmAPI.allotCollegeLead(editingCollegeLead.ID, collegeValue);
            setEditingCollegeLead(null);
            fetchLeads();
        }
        catch (err) {
            alert(err.response?.data?.message || "Failed to update college.");
        }
        finally {
            setUpdatingCollege(false);
        }
    };
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    // Generate pagination page list matching screenshot
    const renderPaginationButtons = () => {
        const pages = [];
        if (totalPages <= 25) {
            for (let i = 1; i <= totalPages; i++)
                pages.push(i);
        }
        else {
            const maxFirstBlock = Math.min(23, totalPages - 2);
            for (let i = 1; i <= maxFirstBlock; i++) {
                pages.push(i);
            }
            if (totalPages > 25) {
                pages.push("...");
                pages.push(totalPages - 1);
                pages.push(totalPages);
            }
        }
        return (<div className="college-pagination">
        {/* Previous button « */}
        <button type="button" className="college-page-btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} title="Previous Page">
          &laquo;
        </button>

        {pages.map((p, idx) => p === "..." ? (<span key={`dots-${idx}`} className="college-page-dots">
              ...
            </span>) : (<button key={`page-${p}-${idx}`} type="button" className={`college-page-btn ${page === Number(p) ? "active" : ""}`} onClick={() => setPage(Number(p))}>
              {p}
            </button>))}

        {/* Next button » */}
        <button type="button" className="college-page-btn" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} title="Next Page">
          &raquo;
        </button>
      </div>);
    };
    const handleExportData = () => {
        if (leads.length === 0) {
            alert("No records to export!");
            return;
        }
        const headers = showAllottedCollege
            ? ["ID", "Registered Name", "Registered Email", "Mobile No", "State", "City", "College Id"]
            : ["ID", "Registered Name", "Registered Email", "Mobile No", "State", "City"];
        const rows = leads.map((l) => {
            const base = [
                l.ID,
                `"${(l.name || "").replace(/"/g, '""')}"`,
                `"${l.email || ""}"`,
                `"${l.contact || ""}"`,
                `"${l.state || ""}"`,
                `"${l.city || ""}"`,
            ];
            if (showAllottedCollege) {
                base.push(`"${l.collegelist || ""}"`);
            }
            return base;
        });
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `College_Leads_${startDate}_to_${endDate}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    const handleImportData = () => {
        alert("Import feature triggered. Select CSV file to upload leads.");
    };
    return (<AdminLayout pageName="Lead Details" onImportData={handleImportData} onExportData={handleExportData}>
      <div className="college-lead-container">
        {/* Date Range Filter Bar matching Screenshot */}
        <div className="college-filter-card">
          <div className="college-filter-grid">
            <div className="college-field-floating">
              <label>Start Date</label>
              <CustomDatePicker value={startDate} onChange={setStartDate} placeholder="01-01-2025"/>
            </div>
            <div className="college-field-floating">
              <label>End Date</label>
              <CustomDatePicker value={endDate} onChange={setEndDate} placeholder={getTodayFormatted()}/>
            </div>
            <button type="button" className="btn-college-apply" onClick={handleApplyFilter}>
              Apply
            </button>
          </div>
        </div>

        {/* Top Count & Numeric Pagination Row */}
        <div className="college-top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <div className="college-top-left" style={{ display: 'flex', alignItems: 'center', minHeight: '30px' }}>
            {selectedIds.length > 0 ? (<div style={{ display: "flex", gap: "10px" }}>
                <button type="button" onClick={async () => {
                const confirmed = await showConfirm(`Are you sure you want to delete ${selectedIds.length} lead(s)?`, {
                    title: "Confirm Delete",
                    confirmButtonText: "Yes, Delete",
                    isDanger: true,
                });
                if (confirmed) {
                    try {
                        await crmAPI.bulkLeads(selectedIds, "Delete");
                        showSuccess(`Deleted ${selectedIds.length} lead(s) successfully.`);
                        setSelectedIds([]);
                        fetchLeads();
                    }
                    catch (err) {
                        showError(err.response?.data?.message || "Failed to delete leads.");
                    }
                }
            }} style={{ background: "#FF0000", border: "1px solid #FF0000", cursor: "pointer", padding: "4px 12px", color: "#FFFFFF", fontWeight: 500, borderRadius: "2px", fontSize: "12px" }}>
                  Delete
                </button>
              </div>) : (<div className="college-all-records" style={{ fontWeight: 600 }}>All Records : {total}</div>)}
          </div>

          <div className="college-top-right" style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            {selectedIds.length > 0 && (<div className="college-all-records" style={{ fontWeight: 600 }}>All Records : {total}</div>)}
            {renderPaginationButtons()}
          </div>
        </div>

        {/* ASSIGNED COLLEGE Toolbar Row - Only shown to users with Manager role (or Admin) */}
        {isManager && (<div className="assigned-college-bar" style={{ padding: "4px 0 10px 0", fontSize: "12px", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <span className="assigned-college-label" style={{ marginRight: "4px", fontWeight: 600 }}>ASSIGNED COLLEGE :</span>

            {availableColleges.map((col) => {
                const colIdStr = String(col.id);
                return (<label key={colIdStr} className="assigned-college-checkbox-item" style={{ display: "inline-flex", alignItems: "center", gap: "4px", cursor: "pointer" }}>
                  <input type="checkbox" checked={selectedCollegesToAssign.includes(colIdStr)} onChange={() => toggleTopCollegeCheckbox(colIdStr)}/>
                  <span>{col.name} ({col.id})</span>
                </label>);
            })}

            <button type="button" className="btn-college-assign-submit" onClick={handleBulkAssignSubmit} disabled={assigning}>
              {assigning ? "Assigning..." : "Assigned"}
            </button>
          </div>)}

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

        {/* Exact Table matching screenshot */}
        <div style={{ overflowX: "auto" }}>
          {loading ? (<div style={{ textAlign: "center", padding: "50px", color: "#666" }}>
              Loading Lead Details from MySQL database...
            </div>) : leads.length === 0 ? (<div className="nodata" style={{ textAlign: "center", paddingTop: "100px", paddingBottom: "50px" }}>
              <p style={{ fontSize: "15px", color: "#777" }}>No lead records available.</p>
            </div>) : (<table width="100%" border={0} cellPadding={0} cellSpacing={0} align="center" id="tblData" className="lead-table">
              <thead>
                <tr className="theader">
                  <td className="col-check" style={{ width: "44px", textAlign: "center", position: "relative" }}>
                    <input type="checkbox" id="selectall" className="cv-checkbox" title="Select All" style={{ cursor: "pointer" }} checked={leads.length > 0 && selectedIds.length === leads.length} onChange={toggleSelectAll}/>
                  </td>
                  <td className="col-sn" style={{ width: "45px", textAlign: "center" }}>SN</td>
                  <td className="col-name">Name</td>
                  <td className="col-email">Email</td>
                  <td className="col-mobile">Mobile</td>
                  <td className="col-state">State</td>
                  <td className="col-city">City</td>
                  {showAllottedCollege && <td className="col-college" style={{ width: "120px" }}>College Id</td>}
                </tr>
              </thead>
              <tbody>
                {leads.map((row, idx) => {
                const snNumber = total - ((page - 1) * pageSize + idx);
                const collegeIdVal = row.collegelist || "";
                const isUntouched = String(row.status) === "0" || !row.status || (row.leadstatus || "").toLowerCase() === "untouched";
                return (<tr key={row.ID || idx} className={`tcontent ${isUntouched ? "untouched" : "touched"}`}>
                      <td className="col-check" style={{ width: "44px", textAlign: "center", position: "relative" }}>
                        <span
                          className="cv-row-status-strip"
                          style={{
                            backgroundColor: isUntouched ? "#ef4444" : "#10b981",
                          }}
                          title={isUntouched ? "Status: Untouched" : "Status: Touched"}
                        />
                        <input type="checkbox" className="td cv-checkbox" style={{ cursor: "pointer" }} checked={selectedIds.includes(row.ID)} onChange={() => toggleSelectRow(row.ID)}/>
                      </td>
                      <td className="col-sn" style={{ width: "45px", textAlign: "center" }}>
                        <b>{snNumber}</b>
                      </td>
                      <td className="col-name">
                        <span style={{ color: "#337ab7", fontWeight: 500, cursor: isManager ? "pointer" : "default" }} onClick={() => {
                        if (isManager)
                            openSingleCollegeEdit(row);
                    }} title={isManager ? `Click to view/edit college allotment (Assigned: ${row.collegeNames || 'None'})` : ""}>
                          {row.name || "N/A"}
                        </span>
                      </td>
                      <td className="col-email">{row.email || "N/A"}</td>
                      <td className="col-mobile">{row.contact || "N/A"}</td>
                      <td className="col-state">{row.state || ""}</td>
                      <td className="col-city">{row.city || ""}</td>
                      {showAllottedCollege && (<td className="col-college">
                          <div className="college-id-cell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span style={{ fontSize: '12.5px', fontWeight: collegeIdVal ? 600 : 400, color: collegeIdVal ? '#111' : '#999' }} title={row.collegeNames ? `Assigned Colleges: ${row.collegeNames}` : "No college assigned"}>
                              {collegeIdVal || "-"}
                            </span>
                            {isManager && (<button type="button" onClick={() => openSingleCollegeEdit(row)} title={`Edit College Allotment (${row.collegeNames || 'None'})`} style={{ background: 'none', border: 'none', color: '#17a2b8', cursor: 'pointer', padding: '2px', display: 'inline-flex', alignItems: 'center' }}>
                                <Pencil size={13} color="#17a2b8"/>
                              </button>)}
                          </div>
                        </td>)}
                    </tr>);
            })}
              </tbody>
            </table>)}
        </div>

        {/* ================= EXACT POPUP: COLLEGE DETAILS MODAL ================= */}
        {editingCollegeLead && (<div className="college-modal-overlay" onClick={() => setEditingCollegeLead(null)}>
            <div className="college-modal-box" onClick={(e) => e.stopPropagation()}>
              {/* Dark Navy Blue Banner Header */}
              <div className="college-modal-header">
                <div>
                  <h3 style={{ margin: 0, fontSize: "15px" }}>College Details</h3>
                  <div style={{ fontSize: "11px", color: "#ddd", marginTop: "2px" }}>
                    Lead: <b>{editingCollegeLead.name}</b> (ID: {editingCollegeLead.ID})
                  </div>
                </div>
                <button type="button" className="college-modal-close-btn" onClick={() => setEditingCollegeLead(null)} title="Close">
                  <X size={16}/>
                </button>
              </div>

              {/* Modal Table matching screenshot */}
              <form onSubmit={handleSaveModalColleges}>
                <div className="college-modal-table-wrap">
                  <table className="college-modal-table">
                    <thead>
                      <tr>
                        <th className="center" style={{ width: "45px" }}>
                          SN
                        </th>
                        <th className="center" style={{ width: "45px" }}>
                          #
                        </th>
                        <th>College Name</th>
                        <th style={{ width: "85px", textAlign: "center" }}>College ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availableColleges.map((col, index) => {
                const colIdStr = String(col.id).trim();
                const isChecked = modalSelectedColleges.some((sel) => String(sel).trim() === colIdStr ||
                    String(sel).trim().toLowerCase() === col.name.toLowerCase());
                return (<tr key={colIdStr} onClick={() => toggleModalCollege(col.id)} style={{ cursor: "pointer", background: isChecked ? "#f0f8ff" : undefined }}>
                            <td className="col-sn center">{index + 1}</td>
                            <td className="col-check center" onClick={(e) => e.stopPropagation()}>
                              <input type="checkbox" checked={isChecked} onChange={() => toggleModalCollege(col.id)}/>
                            </td>
                            <td className="col-name" style={{ fontWeight: isChecked ? 600 : 400, color: isChecked ? "#0066cc" : "inherit" }}>
                              {col.name}
                            </td>
                            <td style={{ textAlign: "center", fontWeight: 600, color: "#555" }}>
                              {col.id}
                            </td>
                          </tr>);
            })}
                    </tbody>
                  </table>
                </div>

                {/* Centered Update College Button */}
                <div className="college-modal-footer">
                  <button type="submit" className="btn-update-college-submit" disabled={updatingCollege}>
                    {updatingCollege ? "Updating..." : "Update College"}
                  </button>
                </div>
              </form>
            </div>
          </div>)}
      </div>
    </AdminLayout>);
};
export default CollegeLeadsPage;
