import React from "react";
import PropTypes from "prop-types";
import { ChevronLeft, ChevronRight, Users, RotateCw } from "lucide-react";
import Select from "react-select";
import { paginationSelectStyles } from "./ReactSelectStyles";
import "./GlobalTable.css";

/**
 * GlobalTable - The Central Master Table Component for the entire LMS
 * Modeled after the Student Management Table Reference Design.
 * 
 * Features:
 * - Master Top Control Bar (Red X action/reset, Green & Red status toggles, Record count, Top pagination)
 * - Authority Light-Gray Header (#cbd5e1 with 700 bold typography)
 * - Row hover and row selection states
 * - Master Loading Skeleton & Empty State
 * - Universal Bottom Pagination Footer with Per-Page Selector
 */
const GlobalTable = ({
  columns = [],
  data = [],
  loading = false,
  totalRecords = 0,
  recordLabel = "records",

  // Top Bar Props
  showTopBar = true,
  onResetFilters,
  onBulkDelete,
  selectedCount = 0,
  showStatusDots = true,
  activeStatusFilter = "", // "1", "0", or ""
  onToggleStatusFilter,
  customTopLeft,
  customTopRight,

  // Selection Props
  selectable = false,
  isAllSelected = false,
  onSelectAll,
  isRowSelected = () => false,
  onToggleSelect,

  // Pagination Props
  pagination = false,
  currentPage = 1,
  pageSize = 15,
  totalPages = 1,
  onPageChange = () => {},
  onPageSizeChange = () => {},
  pageSizeOptions = [10, 15, 25, 50, 100],
  showTopPagination = true,
  showBottomPagination = true,

  // Empty State Props
  emptyIcon: EmptyIcon = Users,
  emptyTitle = "No Records Found",
  emptySubtitle = "Try adjusting your search keywords, dates, center, course, or status filters.",

  // Row Identification
  rowKey = (row, idx) => row.ID || row.id || row.student_id || idx,
  className = "",
  tableClassName = "",
  children,
}) => {
  const displayTotal = totalRecords || data.length;

  // Render Top Pagination Numbers
  const renderTopPageNumbers = () => {
    if (totalPages <= 1) return null;
    const pages = [];
    if (totalPages <= 20) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      for (let i = 1; i <= 15; i++) pages.push(i);
      pages.push("...");
      pages.push(totalPages - 1);
      pages.push(totalPages);
    }
    return pages.map((item, idx) =>
      item === "..." ? (
        <span key={`top-ell-${idx}`} className="global-top-page-ellipsis">
          ...
        </span>
      ) : (
        <button
          key={`top-page-${item}`}
          type="button"
          onClick={() => onPageChange(item)}
          className={`global-top-page-btn ${currentPage === item ? "is-active" : ""}`}
        >
          {item}
        </button>
      )
    );
  };

  // Render Bottom Pagination Numbers
  const renderBottomPageNumbers = () => {
    if (totalPages <= 1) return null;
    return Array.from({ length: totalPages }, (_, i) => i + 1)
      .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
      .reduce((acc, p, i, arr) => {
        if (i > 0 && p - arr[i - 1] > 1) acc.push("...");
        acc.push(p);
        return acc;
      }, [])
      .map((item, idx) =>
        item === "..." ? (
          <span key={`bot-ell-${idx}`} className="global-page-ellipsis">
            …
          </span>
        ) : (
          <button
            key={`bot-page-${item}`}
            type="button"
            className={`global-page-btn ${currentPage === item ? "is-active" : ""}`}
            onClick={() => onPageChange(item)}
          >
            {item}
          </button>
        )
      );
  };

  // Calculate Column Count
  const totalColSpan = (selectable ? 1 : 0) + columns.length;

  return (
    <div className={`global-table-card ${className}`}>
      {/* 1. TOP CONTROL BAR */}
      {showTopBar && (
        <div className="global-table-topbar">
          {customTopLeft ? (
            customTopLeft
          ) : (
            <div className="global-topbar-left">
              {/* Red X Button */}
              {(onBulkDelete || onResetFilters) && (
                <button
                  type="button"
                  className="global-topbar-close"
                  onClick={() => {
                    if (selectedCount > 0 && onBulkDelete) {
                      onBulkDelete();
                    } else if (onResetFilters) {
                      onResetFilters();
                    }
                  }}
                  title={
                    selectedCount > 0
                      ? `Delete ${selectedCount} selected record(s)`
                      : "Reset all filters"
                  }
                >
                  ✕
                </button>
              )}

              {/* Green Dot (Filter Active) */}
              {showStatusDots && onToggleStatusFilter && (
                <button
                  type="button"
                  className={`global-dot-active ${activeStatusFilter === "1" ? "is-active" : ""}`}
                  onClick={() =>
                    onToggleStatusFilter(activeStatusFilter === "1" ? "" : "1")
                  }
                  title={
                    activeStatusFilter === "1"
                      ? "Active filter applied (click to show all)"
                      : "Filter Active only"
                  }
                />
              )}

              {/* Red Dot (Filter Inactive) */}
              {showStatusDots && onToggleStatusFilter && (
                <button
                  type="button"
                  className={`global-dot-inactive ${activeStatusFilter === "0" ? "is-active" : ""}`}
                  onClick={() =>
                    onToggleStatusFilter(activeStatusFilter === "0" ? "" : "0")
                  }
                  title={
                    activeStatusFilter === "0"
                      ? "Inactive filter applied (click to show all)"
                      : "Filter Inactive only"
                  }
                />
              )}

              {/* Record Count */}
              <span className="global-record-count">
                Record = <b>{displayTotal}</b>
              </span>
            </div>
          )}

          {/* Top Pagination Controls */}
          {customTopRight ? (
            customTopRight
          ) : (
            pagination &&
            showTopPagination &&
            totalPages > 1 &&
            pageSize !== "all" && (
              <div className="global-top-pagination">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                  className="global-top-page-btn"
                >
                  Previous
                </button>

                {renderTopPageNumbers()}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                  className="global-top-page-btn"
                >
                  Next
                </button>
              </div>
            )
          )}
        </div>
      )}

      {/* 2. TABLE BODY */}
      <div className="global-table-responsive">
        <table className={`global-table ${tableClassName}`}>
          <thead>
            <tr>
              {selectable && (
                <th className="cv-td-select">
                  <input
                    type="checkbox"
                    className="cv-checkbox"
                    checked={isAllSelected}
                    onChange={onSelectAll}
                    aria-label="Select all rows on current page"
                    title="Select all on this page"
                  />
                </th>
              )}

              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  style={{
                    width: col.width,
                    minWidth: col.minWidth,
                    textAlign: col.align || "left",
                  }}
                >
                  {typeof col.header === "function"
                    ? col.header({ isAllSelected, onSelectAll })
                    : col.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={totalColSpan} className="cv-loading-cell">
                  <div className="cv-skeleton-loader">
                    <div className="cv-skeleton-row" />
                    <div className="cv-skeleton-row" />
                    <div className="cv-skeleton-row" />
                    <div className="cv-skeleton-row" />
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={totalColSpan} className="cv-empty-cell">
                  <div className="cv-empty-state">
                    <div className="cv-empty-icon-wrapper">
                      <EmptyIcon size={36} className="cv-empty-icon" />
                    </div>
                    <h4>{emptyTitle}</h4>
                    <p>{emptySubtitle}</p>
                    {onResetFilters && (
                      <button
                        type="button"
                        className="cv-btn-reset-filters"
                        onClick={onResetFilters}
                      >
                        <RotateCw size={13} />
                        <span>Reset All Filters</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => {
                const isSelected = isRowSelected(row, idx);
                const snNumber =
                  pageSize === "all"
                    ? displayTotal - idx
                    : displayTotal - ((currentPage - 1) * pageSize + idx);

                return (
                  <tr
                    key={rowKey(row, idx)}
                    className={isSelected ? "is-selected cv-row-selected" : ""}
                  >
                    {selectable && (
                      <td className="cv-td-select">
                        <input
                          type="checkbox"
                          className="cv-checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelect && onToggleSelect(row, idx)}
                          aria-label={`Select row ${idx + 1}`}
                        />
                      </td>
                    )}

                    {columns.map((col, cIdx) => (
                      <td
                        key={col.key || cIdx}
                        style={{
                          textAlign: col.align || "left",
                          width: col.width,
                          minWidth: col.minWidth,
                        }}
                      >
                        {col.render
                          ? col.render(row, idx, snNumber)
                          : row[col.key] !== undefined && row[col.key] !== null
                          ? String(row[col.key])
                          : "—"}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}

            {children}
          </tbody>
        </table>
      </div>

      {/* 3. UNIVERSAL TABLE PAGINATION FOOTER */}
      {pagination && showBottomPagination && !loading && displayTotal > 0 && (
        <div className="global-table-footer">
          <div className="global-footer-left">
            <span>
              Showing{" "}
              <b>
                {(currentPage - 1) * (pageSize === "all" ? displayTotal : pageSize) +
                  1}
              </b>{" "}
              to{" "}
              <b>
                {pageSize === "all"
                  ? displayTotal
                  : Math.min(currentPage * pageSize, displayTotal)}
              </b>{" "}
              of <b>{displayTotal}</b> {recordLabel}
            </span>

            <div className="global-page-size-selector">
              <span>Per page:</span>
              <Select
                styles={paginationSelectStyles}
                menuPortalTarget={
                  typeof document !== "undefined" ? document.body : undefined
                }
                isSearchable={false}
                options={pageSizeOptions.map((opt) => ({
                  value: opt,
                  label: String(opt),
                }))}
                value={{ value: pageSize, label: String(pageSize) }}
                onChange={(opt) => {
                  if (opt) {
                    const val = opt.value === "all" ? "all" : Number(opt.value);
                    onPageSizeChange(val);
                    onPageChange(1);
                  }
                }}
              />
            </div>
          </div>

          {pageSize !== "all" && totalPages > 1 && (
            <div className="global-pagination">
              <button
                type="button"
                className="global-page-btn"
                disabled={currentPage === 1}
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                title="Previous page"
              >
                <ChevronLeft size={15} /> Prev
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                {renderBottomPageNumbers()}
              </div>

              <button
                type="button"
                className="global-page-btn"
                disabled={currentPage >= totalPages}
                onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                title="Next page"
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

GlobalTable.propTypes = {
  columns: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string,
      header: PropTypes.oneOfType([PropTypes.node, PropTypes.func]).isRequired,
      width: PropTypes.string,
      minWidth: PropTypes.string,
      align: PropTypes.oneOf(["left", "center", "right"]),
      render: PropTypes.func,
    })
  ).isRequired,
  data: PropTypes.array.isRequired,
  loading: PropTypes.bool,
  totalRecords: PropTypes.number,
  recordLabel: PropTypes.string,
  showTopBar: PropTypes.bool,
  onResetFilters: PropTypes.func,
  onBulkDelete: PropTypes.func,
  selectedCount: PropTypes.number,
  showStatusDots: PropTypes.bool,
  activeStatusFilter: PropTypes.string,
  onToggleStatusFilter: PropTypes.func,
  customTopLeft: PropTypes.node,
  customTopRight: PropTypes.node,
  selectable: PropTypes.bool,
  isAllSelected: PropTypes.bool,
  onSelectAll: PropTypes.func,
  isRowSelected: PropTypes.func,
  onToggleSelect: PropTypes.func,
  pagination: PropTypes.bool,
  currentPage: PropTypes.number,
  pageSize: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  totalPages: PropTypes.number,
  onPageChange: PropTypes.func,
  onPageSizeChange: PropTypes.func,
  pageSizeOptions: PropTypes.array,
  showTopPagination: PropTypes.bool,
  showBottomPagination: PropTypes.bool,
  emptyIcon: PropTypes.elementType,
  emptyTitle: PropTypes.string,
  emptySubtitle: PropTypes.string,
  rowKey: PropTypes.func,
  className: PropTypes.string,
  tableClassName: PropTypes.string,
  children: PropTypes.node,
};

export default GlobalTable;
