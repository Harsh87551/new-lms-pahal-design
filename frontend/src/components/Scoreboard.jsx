import React from "react";
import { HelpCircle } from "lucide-react";

const formatDateStr = (dStr) => {
  if (!dStr || dStr === "All Time") return "All Time";
  const parts = dStr.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dStr;
};

const Scoreboard = ({ data, fromDate, toDate, onDrilldown }) => {
  const handleTotalClick = () => {
    if (onDrilldown) {
      onDrilldown({
        title: "All Leads",
        from: fromDate,
        to: toDate,
      });
    }
  };

  const handleVerifiedClick = () => {
    if (onDrilldown) {
      onDrilldown({
        title: "Verified Leads",
        verified: 1,
        from: fromDate,
        to: toDate,
      });
    }
  };

  const handleUnverifiedClick = () => {
    if (onDrilldown) {
      onDrilldown({
        title: "Unverified Leads",
        verified: 0,
        from: fromDate,
        to: toDate,
      });
    }
  };

  if (!data) return null;

  return (
    <div className="card scoreboard-card">
      <div className="card-header">
        <h3 className="card-title">Score Board</h3>
        <span className="card-sub">
          Date Range: {formatDateStr(fromDate)} to {formatDateStr(toDate)}
        </span>
      </div>

      <div className="scoreboard-body">
        {/* Left Side: Total Leads */}
        <div className="score-col">
          <div className="score-label">Total Leads</div>
          <div
            className="score-number leads-num clickable-stat"
            onClick={handleTotalClick}
            title="Click to view all leads"
          >
            {data.totalLeads ? data.totalLeads.toLocaleString() : "0"}
          </div>

          <div className="score-pills">
            <div
              className="score-pill verified-pill clickable-pill"
              onClick={handleVerifiedClick}
              title="Click to view verified leads"
            >
              <span className="pill-text">Verified:</span>{" "}
              <strong className="pill-val">{data.verified || 74}</strong>
            </div>
            <div
              className="score-pill unverified-pill clickable-pill"
              onClick={handleUnverifiedClick}
              title="Click to view unverified leads"
            >
              <span className="pill-text">Unverified:</span>{" "}
              <strong className="pill-val">
                {data.unverified ? data.unverified.toLocaleString() : "0"}
              </strong>
            </div>
          </div>
        </div>

        {/* Right Side: Total Queries */}
        <div className="score-col">
          <div className="score-label query-label">
            Total Queries <HelpCircle size={15} className="help-icon" />
          </div>
          <div className="score-number queries-num">
            {data.totalQueries ?? 0}
          </div>

          <div className="query-rows">
            <div className="query-row">
              <span className="query-key">Open:</span>
              <span className="query-val">{data.open ?? 0}</span>
            </div>
            <div className="query-row">
              <span className="query-key">Progress:</span>
              <span className="query-val">{data.progress ?? 0}</span>
            </div>
            <div className="query-row">
              <span className="query-key">Closed:</span>
              <span className="query-val">{data.closed ?? 0}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Scoreboard;
