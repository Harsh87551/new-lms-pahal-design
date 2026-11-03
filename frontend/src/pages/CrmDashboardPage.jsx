import React, { useState, useEffect } from "react";
import { dashboardAPI } from "../services/api";
import Scoreboard from "../components/Scoreboard";
import FunnelChart from "../components/FunnelChart";
import TopChannels from "../components/TopChannels";
import LeadDrilldownModal from "../components/LeadDrilldownModal";
import CustomDatePicker from "../components/common/CustomDatePicker";
import "./Dashboard.css";

export const CrmDashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Default dates matching CRM standard: 20-01-2025 to 22-09-2026
  const defaultFrom = "20-01-2025";
  const defaultTo = "22-09-2026";
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);

  // Drilldown modal state
  const [drilldownFilter, setDrilldownFilter] = useState(null);

  const fetchData = async (fromVal, toVal) => {
    setLoading(true);
    setError("");
    try {
      const res = await dashboardAPI.getStats(
        fromVal || defaultFrom,
        toVal || defaultTo
      );
      if (res.data?.success) {
        setData(res.data);
      } else {
        setError("Failed to load dashboard data");
      }
    } catch (e) {
      setError("Error loading data: " + (e?.message || "Unknown error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(fromDate, toDate);
  }, []);

  const handleGo = () => {
    fetchData(fromDate, toDate);
  };

  return (
    <div className="crm-dashboard-container">
      {/* Top Filter Bar */}
      <div
        className="date-filter-group"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: "8px",
          marginBottom: "16px",
        }}
      >
        <div style={{ width: "140px" }}>
          <CustomDatePicker
            value={fromDate}
            onChange={(val) => setFromDate(val)}
            placeholder="DD-MM-YYYY"
            id="fromDate"
          />
        </div>

        <div style={{ width: "140px" }}>
          <CustomDatePicker
            value={toDate}
            onChange={(val) => setToDate(val)}
            placeholder="DD-MM-YYYY"
            id="toDate"
          />
        </div>

        <button id="goBtn" className="dash-go-btn" onClick={handleGo}>
          Go
        </button>
      </div>

      {error && <div className="dash-error">{error}</div>}

      {loading && (
        <div className="dash-loading">
          <div className="loading-spinner" />
          <p>Loading CRM dashboard data...</p>
        </div>
      )}

      {!loading && data && (
        <>
          <Scoreboard
            data={data}
            fromDate={fromDate}
            toDate={toDate}
            onDrilldown={setDrilldownFilter}
          />

          <div className="bottom-grid" style={{ marginTop: "16px" }}>
            <TopChannels
              channels={data.topChannels}
              fromDate={fromDate}
              toDate={toDate}
              onDrilldown={setDrilldownFilter}
            />
            <FunnelChart
              funnel={data.funnel}
              totalLeads={data.totalLeads}
              fromDate={fromDate}
              toDate={toDate}
              onDrilldown={setDrilldownFilter}
            />
          </div>
        </>
      )}

      {/* Drilldown modal */}
      <LeadDrilldownModal
        filter={drilldownFilter}
        onClose={() => setDrilldownFilter(null)}
      />
    </div>
  );
};

export default CrmDashboardPage;
