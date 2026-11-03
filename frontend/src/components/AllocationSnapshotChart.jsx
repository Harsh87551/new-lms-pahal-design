import React from "react";
import { Info } from "lucide-react";

const AllocationSnapshotChart = ({ totalLeads }) => {
  const chartHeight = 310;
  const chartWidth = 550;
  const paddingLeft = 85;
  const paddingRight = 60;
  const paddingTop = 40;
  const paddingBottom = 40;
  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;
  const maxVal = 16000;
  const xTicks = [
    { label: "0", val: 0 },
    { label: "1k", val: 1000 },
    { label: "2k", val: 2000 },
    { label: "3k", val: 3000 },
    { label: "4k", val: 4000 },
    { label: "5k", val: 5000 },
    { label: "6k", val: 6000 },
    { label: "7k", val: 7000 },
    { label: "8k", val: 8000 },
    { label: "9k", val: 9000 },
    { label: "10k", val: 10000 },
    { label: "11k", val: 11000 },
    { label: "12k", val: 12000 },
    { label: "13k", val: 13000 },
    { label: "14k", val: 14000 },
    { label: "15k", val: 15000 },
    { label: "16k", val: 16000 },
  ];
  const barWidth = Math.min(innerWidth, ((totalLeads || 0) / maxVal) * innerWidth);
  const barY = paddingTop + innerHeight / 2 - 35;
  const barHeight = 70;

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
        Allocation Snapshot <Info size={15} color="#999999" />
      </p>

      <div
        style={{
          height: "340px",
          padding: "10px 14px",
          display: "flex",
          alignItems: "center",
        }}
      >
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
                  y1={paddingTop - 10}
                  x2={x}
                  y2={paddingTop + innerHeight}
                  stroke="#f0f2f5"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={paddingTop + innerHeight + 18}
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

          <text
            x={paddingLeft - 10}
            y={barY + barHeight / 2 + 4}
            textAnchor="end"
            fontSize="12.5"
            fill="#555555"
            fontWeight="500"
          >
            Total Leads
          </text>

          <rect
            x={paddingLeft}
            y={barY}
            width={barWidth}
            height={barHeight}
            fill="#ffc107"
            stroke="#e0a800"
            strokeWidth="1"
          />

          <text
            x={paddingLeft + barWidth + 8}
            y={barY + barHeight / 2 + 5}
            textAnchor="start"
            fontSize="14"
            fontWeight="bold"
            fill="#000000"
          >
            {totalLeads ?? 0}
          </text>
        </svg>
      </div>
    </div>
  );
};

export default AllocationSnapshotChart;
