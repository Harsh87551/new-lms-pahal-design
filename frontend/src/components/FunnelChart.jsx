import React from "react";

const STAGES = [
  {
    label: "Total Leads",
    statusKey: "TOTAL",
    fallbackCount: 17389,
    bg: "#1976d2",
    textColor: "#ffffff",
  },
  {
    label: "Hot Lead",
    statusKey: "Hot",
    fallbackCount: 127,
    bg: "#0288d1",
    textColor: "#ffffff",
  },
  {
    label: "Warm Lead",
    statusKey: "Warm",
    fallbackCount: 538,
    bg: "#fbc02d",
    textColor: "#ffffff",
  },
  {
    label: "Untouched Lead",
    statusKey: "Untouched",
    fallbackCount: 1709,
    bg: "#008000",
    textColor: "#ffffff",
  },
  {
    label: "Cold Lead",
    statusKey: "Cold",
    fallbackCount: 2518,
    bg: "#673ab7",
    textColor: "#ffffff",
  },
  {
    label: "Admission Done",
    statusKey: "Admission Done",
    fallbackCount: 3902,
    bg: "#00b074",
    textColor: "#ffffff",
  },
  {
    label: "Next Year",
    statusKey: "Next Year",
    fallbackCount: 16,
    bg: "#ff0000",
    textColor: "#ffffff",
  },
];

const formatDateStr = (dStr) => {
  if (!dStr || dStr === "All Time") return "20/01/2025";
  const parts = dStr.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dStr;
};

const FunnelChart = ({
  funnel,
  totalLeads,
  fromDate,
  toDate,
  onDrilldown,
}) => {
  const getCount = (stage) => {
    if (stage.statusKey === "TOTAL") return totalLeads || stage.fallbackCount;
    const found = funnel?.find(
      (f) =>
        f.leadstatus &&
        f.leadstatus.toLowerCase() === stage.statusKey.toLowerCase()
    );
    return found ? Number(found.count) : stage.fallbackCount;
  };

  const handleStageClick = (stage) => {
    if (onDrilldown) {
      if (stage.statusKey === "TOTAL") {
        onDrilldown({
          title: "All Leads",
          from: fromDate,
          to: toDate,
        });
      } else {
        onDrilldown({
          title: `Leads Status: ${stage.label}`,
          status: stage.statusKey,
          from: fromDate,
          to: toDate,
        });
      }
    }
  };

  const svgWidth = 440;
  const svgHeight = 290;
  const stageCount = STAGES.length;
  const gap = 2;
  const rowHeight = (svgHeight - (stageCount - 1) * gap) / stageCount;
  const topWidthRatio = 0.94;
  const bottomWidthRatio = 0.36;

  return (
    <div className="card funnel-card">
      <div className="card-header">
        <h3 className="card-title">Funnel</h3>
        <span className="card-sub">
          Date Range: {formatDateStr(fromDate)} to {formatDateStr(toDate)}
        </span>
      </div>

      <div className="funnel-container">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="funnel-svg"
          preserveAspectRatio="xMidYMid meet"
        >
          {STAGES.map((stage, idx) => {
            const y1 = idx * (rowHeight + gap);
            const y2 = y1 + rowHeight;
            const t1 = idx / (stageCount - 1);
            const t2 = (idx + 1) / (stageCount - 1);

            let widthRatio1 =
              topWidthRatio - t1 * (topWidthRatio - bottomWidthRatio);
            let widthRatio2 =
              topWidthRatio - t2 * (topWidthRatio - bottomWidthRatio);

            if (idx === stageCount - 1) {
              widthRatio1 = bottomWidthRatio;
              widthRatio2 = bottomWidthRatio;
            }

            const w1 = svgWidth * widthRatio1;
            const w2 = svgWidth * widthRatio2;
            const x1Top = (svgWidth - w1) / 2;
            const x2Top = x1Top + w1;
            const x1Bottom = (svgWidth - w2) / 2;
            const x2Bottom = x1Bottom + w2;

            const points = `${x1Top},${y1} ${x2Top},${y1} ${x2Bottom},${y2} ${x1Bottom},${y2}`;
            const count = getCount(stage);
            const textY = y1 + rowHeight / 2;

            return (
              <g
                key={stage.label}
                className="funnel-stage"
                onClick={() => handleStageClick(stage)}
                style={{ cursor: "pointer" }}
              >
                <polygon
                  points={points}
                  fill={stage.bg}
                  className="funnel-polygon"
                >
                  <title>{`Click to view ${stage.label} (${count.toLocaleString()} leads)`}</title>
                </polygon>
                <text
                  x={svgWidth / 2}
                  y={textY - 4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={stage.textColor}
                  fontSize="12.5"
                  fontWeight="600"
                  fontFamily="var(--crm-font-family)"
                  pointerEvents="none"
                >
                  {stage.label}
                </text>
                <text
                  x={svgWidth / 2}
                  y={textY + 8}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={stage.textColor}
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="var(--crm-font-family)"
                  pointerEvents="none"
                >
                  {count.toLocaleString()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export default FunnelChart;
