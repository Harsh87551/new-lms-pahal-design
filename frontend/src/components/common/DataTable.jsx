import React, { useState, useEffect, useMemo } from "react";
import Select from "react-select";
import { Search, Download, Printer, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from "lucide-react";
import useDebounce from "../../hooks/useDebounce";
import "./DataTable.css";
const pageSizeOptions = [
    { value: "10", label: "10" },
    { value: "15", label: "15" },
    { value: "25", label: "25" },
    { value: "50", label: "50" },
    { value: "100", label: "100" },
];
const lengthSelectStyles = {
    container: (base) => ({
        ...base,
        width: "70px",
        display: "inline-block",
        margin: "0 6px",
        verticalAlign: "middle",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "30px",
        height: "30px",
        borderRadius: "3px",
        borderColor: state.isFocused ? "#0284c7" : "#d2d6de",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(2, 132, 199, 0.2)" : "none",
        fontSize: "13px",
        backgroundColor: "#ffffff",
        "&:hover": {
            borderColor: state.isFocused ? "#0284c7" : "#a3a8b0",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        height: "30px",
        padding: "0 6px",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "13px",
        color: "#333333",
        fontWeight: 500,
    }),
    input: (base) => ({
        ...base,
        margin: 0,
        padding: 0,
        fontSize: "13px",
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "30px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "0 4px",
        color: "#666666",
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
    menu: (base) => ({
        ...base,
        fontSize: "13px",
        zIndex: 99999,
        minWidth: "70px",
        boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)",
    }),
    menuList: (base) => ({
        ...base,
        padding: "2px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "13px",
        padding: "4px 8px",
        backgroundColor: state.isSelected ? "#0284c7" : state.isFocused ? "#f0f9ff" : "transparent",
        color: state.isSelected ? "#ffffff" : "#1e293b",
        cursor: "pointer",
    }),
};
export function DataTable({ columns, data, loading = false, totalRecords, serverSide = false, page = 1, pageSize = 15, totalPages = 1, onPageChange, onPageSizeChange, onSearchChange, searchValue = "", showExport = true, title = "Records", emptyMessage = "No matching records found in database", }) {
    const [localSearch, setLocalSearch] = useState("");
    const debouncedSearch = useDebounce(localSearch, 300);
    const [localPage, setLocalPage] = useState(1);
    const [localPageSize, setLocalPageSize] = useState(15);
    const [sortKey, setSortKey] = useState(null);
    const [sortOrder, setSortOrder] = useState("asc");
    // Sync serverSide onSearchChange with debounced value
    useEffect(() => {
        if (serverSide && onSearchChange) {
            onSearchChange(debouncedSearch);
        }
    }, [serverSide, onSearchChange, debouncedSearch]);
    // Handle client-side search & sort
    const processedData = useMemo(() => {
        if (serverSide)
            return data;
        let result = [...data];
        // Filter
        const query = (debouncedSearch || searchValue).trim().toLowerCase();
        if (query) {
            result = result.filter((row) => Object.values(row).some((val) => val !== null && val !== undefined && String(val).toLowerCase().includes(query)));
        }
        // Sort
        if (sortKey) {
            result.sort((a, b) => {
                const valA = a[sortKey];
                const valB = b[sortKey];
                if (valA === valB)
                    return 0;
                if (valA === null || valA === undefined)
                    return 1;
                if (valB === null || valB === undefined)
                    return -1;
                if (typeof valA === "number" && typeof valB === "number") {
                    return sortOrder === "asc" ? valA - valB : valB - valA;
                }
                return sortOrder === "asc"
                    ? String(valA).localeCompare(String(valB))
                    : String(valB).localeCompare(String(valA));
            });
        }
        return result;
    }, [data, serverSide, debouncedSearch, searchValue, sortKey, sortOrder]);
    const currentPage = serverSide ? page : localPage;
    const currentPageSize = serverSide ? pageSize : localPageSize;
    const currentTotal = serverSide ? (totalRecords ?? data.length) : processedData.length;
    const calculatedTotalPages = serverSide
        ? totalPages
        : Math.max(1, Math.ceil(processedData.length / currentPageSize));
    const paginatedData = useMemo(() => {
        if (serverSide)
            return data;
        const start = (currentPage - 1) * currentPageSize;
        return processedData.slice(start, start + currentPageSize);
    }, [serverSide, data, processedData, currentPage, currentPageSize]);
    const handleSort = (colKey, sortable) => {
        if (sortable === false)
            return;
        if (sortKey === colKey) {
            setSortOrder(sortOrder === "asc" ? "desc" : "asc");
        }
        else {
            setSortKey(colKey);
            setSortOrder("asc");
        }
    };
    const handleSearchInput = (e) => {
        const val = e.target.value;
        setLocalSearch(val);
        setLocalPage(1);
    };
    const handleLengthChange = (opt) => {
        if (!opt)
            return;
        const newSize = Number(opt.value);
        if (serverSide) {
            onPageSizeChange?.(newSize);
        }
        else {
            setLocalPageSize(newSize);
            setLocalPage(1);
        }
    };
    const handlePageSelect = (p) => {
        if (p < 1 || p > calculatedTotalPages)
            return;
        if (serverSide) {
            onPageChange?.(p);
        }
        else {
            setLocalPage(p);
        }
    };
    // Export to CSV
    const exportToCSV = () => {
        const exportRows = serverSide ? data : processedData;
        if (!exportRows.length)
            return;
        const headers = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(",");
        const rows = exportRows.map((row) => columns
            .map((c) => {
            let val = typeof c.accessor === "string" ? row[c.accessor] : row[c.key];
            if (val === null || val === undefined)
                val = "";
            return `"${String(val).replace(/"/g, '""')}"`;
        })
            .join(","));
        const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `${title.toLowerCase().replace(/\s+/g, "_")}_export.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    const startEntry = currentTotal === 0 ? 0 : (currentPage - 1) * currentPageSize + 1;
    const endEntry = Math.min(currentPage * currentPageSize, currentTotal);
    // Generate page numbers for pagination
    const renderPaginationButtons = () => {
        const btns = [];
        const maxButtons = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
        let endPage = Math.min(calculatedTotalPages, startPage + maxButtons - 1);
        if (endPage - startPage + 1 < maxButtons) {
            startPage = Math.max(1, endPage - maxButtons + 1);
        }
        for (let p = startPage; p <= endPage; p++) {
            btns.push(<button key={p} onClick={() => handlePageSelect(p)} className={`dt-page-btn ${p === currentPage ? "active" : ""}`}>
          {p}
        </button>);
        }
        return btns;
    };
    return (<div className="datatable-container">
      {/* Top Toolbar */}
      <div className="datatable-header-toolbar">
        <div className="datatable-length">
          <label style={{ display: "inline-flex", alignItems: "center" }}>
            Show
            <Select options={pageSizeOptions} value={pageSizeOptions.find((opt) => opt.value === String(currentPageSize)) || {
            value: String(currentPageSize),
            label: String(currentPageSize),
        }} onChange={handleLengthChange} styles={lengthSelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined} isSearchable={false}/>
            entries
          </label>
        </div>

        <div className="datatable-actions-group">
          {showExport && (<>
              <button onClick={exportToCSV} className="datatable-btn" title="Export CSV">
                <Download size={13}/> CSV
              </button>
              <button onClick={() => window.print()} className="datatable-btn" title="Print Table">
                <Printer size={13}/> Print
              </button>
            </>)}

          <div className="datatable-filter">
            <span>Search:</span>
            <div className="datatable-filter-input-wrap">
              <input type="text" value={serverSide ? searchValue : localSearch} onChange={handleSearchInput} placeholder="Filter records..."/>
              <Search size={13} className="datatable-search-icon"/>
            </div>
          </div>
        </div>
      </div>

      {/* Table Body */}
      <div className="datatable-table-wrap">
        {loading ? (<div className="dash-loading">
            <div className="loading-spinner"/>
            <p>Fetching dynamic records from MySQL...</p>
          </div>) : paginatedData.length === 0 ? (<div className="datatable-empty">{emptyMessage}</div>) : (<table className="datatable-table">
            <thead>
              <tr>
                {columns.map((col) => {
                const isSorted = sortKey === (typeof col.accessor === "string" ? col.accessor : col.key);
                const isSortable = col.sortable !== false;
                return (<th key={col.key} style={{ width: col.width, textAlign: col.align || "left" }} className={isSortable ? "sortable" : ""} onClick={() => handleSort(typeof col.accessor === "string" ? col.accessor : col.key, col.sortable)}>
                      <div className="th-content" style={{ justifyContent: col.align === "right" ? "flex-end" : col.align === "center" ? "center" : "space-between" }}>
                        <span>{col.header}</span>
                        {isSortable && (<span className={`sort-icon ${isSorted ? "active" : ""}`}>
                            {isSorted ? (sortOrder === "asc" ? (<ArrowUp size={12}/>) : (<ArrowDown size={12}/>)) : (<ArrowUpDown size={12}/>)}
                          </span>)}
                      </div>
                    </th>);
            })}
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((row, rowIdx) => (<tr key={row.ID || row.id || rowIdx}>
                  {columns.map((col) => {
                    let cellValue;
                    if (typeof col.accessor === "function") {
                        cellValue = col.accessor(row);
                    }
                    else if (typeof col.accessor === "string") {
                        cellValue = row[col.accessor];
                    }
                    else {
                        cellValue = row[col.key];
                    }
                    return (<td key={col.key} style={{ textAlign: col.align || "left" }}>
                        {col.render ? col.render(cellValue, row) : (cellValue ?? "-")}
                      </td>);
                })}
                </tr>))}
            </tbody>
          </table>)}
      </div>

      {/* Bottom Footer & Pagination */}
      <div className="datatable-footer">
        <div className="datatable-info">
          Showing {startEntry} to {endEntry} of {currentTotal.toLocaleString()} entries
        </div>

        <div className="datatable-pagination">
          <button disabled={currentPage <= 1} onClick={() => handlePageSelect(currentPage - 1)} className="dt-page-btn" title="Previous Page">
            <ChevronLeft size={13}/>
          </button>

          {renderPaginationButtons()}

          <button disabled={currentPage >= calculatedTotalPages} onClick={() => handlePageSelect(currentPage + 1)} className="dt-page-btn" title="Next Page">
            <ChevronRight size={13}/>
          </button>
        </div>
      </div>
    </div>);
}
export default DataTable;
