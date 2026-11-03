import React, { useState } from "react";

const CounselorLeadChart = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const chartHeight = 350;
  const chartWidth = 980;
  const paddingLeft = 65;
  const paddingRight = 30;
  const paddingTop = 40;
  const paddingBottom = 95;
  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;
  const maxVal = 3000;
  const yTicks = [
    0, 200, 400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400,
    2600, 2800, 3000,
  ];
  const barCount = (data && data.length) || 1;
  const step = innerWidth / barCount;
  const barWidth = Math.min(32, step * 0.7);

  if (!data || data.length === 0) return null;

  return (
    <div style={{ width: "100%", overflowX: "auto", padding: "10px 0" }}>
      <div style={{ textAlign: "center", marginBottom: "6px" }}>
        <div
          style={{
            fontSize: "13px",
            fontWeight: "bold",
            color: "#333333",
            marginBottom: "4px",
          }}
        >
          Counselor vs Lead Count
        </div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "12px",
            color: "#666",
          }}
        >
          <span
            style={{
              width: "25px",
              height: "12px",
              backgroundColor: "#36A2EB",
              border: "1px solid #1E88E5",
              display: "inline-block",
            }}
          />
          <span>Total Leads Assigned</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        style={{
          width: "100%",
          minWidth: "750px",
          height: "auto",
          display: "block",
        }}
      >
        <text
          x={-(paddingTop + innerHeight / 2)}
          y={18}
          transform="rotate(-90)"
          textAnchor="middle"
          fontSize="12"
          fill="#666666"
          fontWeight="500"
        >
          Lead Count
        </text>

        {yTicks.map((val) => {
          const y = paddingTop + innerHeight - (val / maxVal) * innerHeight;
          return (
            <g key={val}>
              <line
                x1={paddingLeft}
                y1={y}
                x2={chartWidth - paddingRight}
                y2={y}
                stroke="#eef1f5"
                strokeWidth="1"
              />
              <text
                x={paddingLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#777777"
              >
                {val.toLocaleString()}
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

        {data.map((item, idx) => {
          const barHeight = Math.min(
            innerHeight,
            (item.count / maxVal) * innerHeight
          );
          const x = paddingLeft + idx * step + (step - barWidth) / 2;
          const y = paddingTop + innerHeight - barHeight;
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                fill={isHovered ? "#1E88E5" : "#36A2EB"}
                stroke="#1E88E5"
                strokeWidth="1"
              />

              {isHovered && (
                <g>
                  <rect
                    x={x + barWidth / 2 - 25}
                    y={y - 22}
                    width={50}
                    height={18}
                    rx={2}
                    fill="#333333"
                  />
                  <text
                    x={x + barWidth / 2}
                    y={y - 9}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    fill="#ffffff"
                  >
                    {item.count}
                  </text>
                </g>
              )}

              <text
                x={x + barWidth / 2}
                y={paddingTop + innerHeight + 10}
                transform={`rotate(-45, ${x + barWidth / 2}, ${
                  paddingTop + innerHeight + 10
                })`}
                textAnchor="end"
                fontSize="10.5"
                fill="#444444"
                fontWeight="normal"
              >
                {item.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default CounselorLeadChart;
