import React from "react";
import { Info } from "lucide-react";

const LeadStageSegregationChart = ({ stages }) => {
  const chartHeight = 310;
  const chartWidth = 550;
  const paddingLeft = 140;
  const paddingRight = 55;
  const paddingTop = 20;
  const paddingBottom = 35;
  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;
  const maxVal = 7000;
  const xTicks = [
    { label: "0", val: 0 },
    { label: "1k", val: 1000 },
    { label: "2k", val: 2000 },
    { label: "3k", val: 3000 },
    { label: "4k", val: 4000 },
    { label: "5k", val: 5000 },
    { label: "6k", val: 6000 },
    { label: "7k", val: 7000 },
  ];

  const colorMap = {
    Hot: "#0076EC",
    Cold: "#6633CC",
    Warm: "#FFCC00",
    Submitted: "#e83e8c",
    Closed: "#007bff",
    "Not Reachable": "#ffc107",
    Untouched: "#28a745",
    "Admission Done": "#6c757d",
    "Next Year": "#17a2b8",
    "Admission done- Online": "#6610f2",
    "Admission done Online": "#6610f2",
  };

  const displayStages =
    stages && stages.length > 0
      ? stages
      : [
          { stage: "Not Reachable", count: 5169, color: "#ffc107" },
          { stage: "Closed", count: 3902, color: "#007bff" },
          { stage: "Cold", count: 2519, color: "#6633CC" },
          { stage: "Untouched", count: 1715, color: "#28a745" },
          { stage: "Warm", count: 539, color: "#FFCC00" },
          { stage: "Hot", count: 127, color: "#0076EC" },
          { stage: "Admission Done", count: 84, color: "#6c757d" },
          { stage: "Submitted", count: 32, color: "#e83e8c" },
          { stage: "Next Year", count: 16, color: "#17a2b8" },
          { stage: "Admission done Online", count: 14, color: "#6610f2" },
        ];

  const stageCount = displayStages.length || 1;
  const barHeight = Math.min(20, (innerHeight / stageCount) * 0.78);
  const stepY = innerHeight / stageCount;

  return (
    <div
      style={{
        background: "#FFFFFF",
        height: "400px",
        width: "100%",
        border: "1px solid #d2d6de",
        borderRadius: "3px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
        overflow: "hidden",
      }}
    >
      <p
        style={{
          padding: "10px 14px",
          fontWeight: 600,
          borderBottom: "1px solid #ccc",
          fontSize: "16px",
          margin: 0,
          display: "flex",
          alignItems: "center",
          gap: "6px",
          color: "#333",
        }}
      >
        Lead Stage Segregation <Info size={15} color="#999999" />
      </p>

      <div style={{ height: "340px", padding: "10px 14px" }}>
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          style={{ width: "100%", height: "100%", display: "block" }}
        >
          {xTicks.map((t, idx) => {
            const x = paddingLeft + (t.val / maxVal) * innerWidth;
            return (
              <g key={idx}>
                <line
                  x1={x}
                  y1={paddingTop - 5}
                  x2={x}
                  y2={paddingTop + innerHeight}
                  stroke="#f0f2f5"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={paddingTop + innerHeight + 16}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#777777"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          <line
            x1={paddingLeft}
            y1={paddingTop + innerHeight}
            x2={chartWidth - paddingRight}
            y2={paddingTop + innerHeight}
            stroke="#d2d6de"
            strokeWidth="1"
          />

          {displayStages.map((st, idx) => {
            const y = paddingTop + idx * stepY + (stepY - barHeight) / 2;
            const barW = Math.max(3, (st.count / maxVal) * innerWidth);
            const barColor = colorMap[st.stage] || st.color || "#007bff";
            return (
              <g key={idx}>
                <text
                  x={paddingLeft - 8}
                  y={y + barHeight / 2 + 3.5}
                  textAnchor="end"
                  fontSize="11"
                  fill="#444444"
                  fontWeight="normal"
                >
                  {st.stage}
                </text>

                <rect
                  x={paddingLeft}
                  y={y}
                  width={barW}
                  height={barHeight}
                  fill={barColor}
                />

                <text
                  x={paddingLeft + barW + 6}
                  y={y + barHeight / 2 + 4}
                  textAnchor="start"
                  fontSize="11.5"
                  fontWeight="bold"
                  fill="#000000"
                >
                  {st.count}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export default LeadStageSegregationChart;
