import React, { useState } from "react";
import {
    TrendingUp,
    Award,
    CalendarCheck,
    CreditCard,
    BookOpen,
    CheckCircle2,
    Clock,
    AlertCircle,
    HelpCircle,
    ChevronRight,
} from "lucide-react";

/**
 * Interactive SVG Donut Chart with animated segments, center label, and interactive legend
 */
export const InteractiveDonutChart = ({
    title,
    subtitle,
    badge,
    centerValue,
    centerLabel,
    data = [],
    footerText,
    footerRate,
}) => {
    const [hoveredIdx, setHoveredIdx] = useState(null);

    // Calculate total
    const total = data.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0);

    // SVG Geometry Constants
    const size = 180;
    const strokeWidth = 24;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    // Compute stroke offsets
    let accumulatedPercent = 0;
    const segments = data.map((item, idx) => {
        const val = Number(item.value) || 0;
        const percent = total > 0 ? (val / total) * 100 : 0;
        const strokeDasharray = `${(percent / 100) * circumference} ${circumference}`;
        const strokeDashoffset = -((accumulatedPercent / 100) * circumference);
        accumulatedPercent += percent;

        return {
            ...item,
            percent: Math.round(percent),
            strokeDasharray,
            strokeDashoffset,
            idx,
        };
    });

    return (
        <div className="dash-chart-card">
            {/* Header */}
            <div className="dash-chart-header">
                <div>
                    <div className="dash-chart-title-wrap">
                        <h4 className="dash-chart-title">{title}</h4>
                        {badge && <span className="dash-badge">{badge}</span>}
                    </div>
                    {subtitle && <p className="dash-chart-sub">{subtitle}</p>}
                </div>
            </div>

            {/* Main Chart + Legend Body */}
            <div className="dash-donut-body">
                {/* Left: SVG Donut */}
                <div className="dash-donut-svg-wrap">
                    <svg
                        width={size}
                        height={size}
                        viewBox={`0 0 ${size} ${size}`}
                        className="dash-donut-svg"
                    >
                        {/* Background Base Ring */}
                        <circle
                            cx={size / 2}
                            cy={size / 2}
                            r={radius}
                            fill="none"
                            stroke="var(--dash-ring-bg, rgba(226, 232, 240, 0.4))"
                            strokeWidth={strokeWidth}
                        />

                        {/* If total is 0, render empty subtle ring */}
                        {total === 0 ? (
                            <circle
                                cx={size / 2}
                                cy={size / 2}
                                r={radius}
                                fill="none"
                                stroke="var(--dash-ring-empty, #cbd5e1)"
                                strokeWidth={strokeWidth}
                                strokeDasharray="4 4"
                            />
                        ) : (
                            segments.map((seg) => {
                                const isHovered = hoveredIdx === seg.idx;
                                return (
                                    <circle
                                        key={seg.label}
                                        cx={size / 2}
                                        cy={size / 2}
                                        r={radius}
                                        fill="none"
                                        stroke={seg.color}
                                        strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                                        strokeDasharray={seg.strokeDasharray}
                                        strokeDashoffset={seg.strokeDashoffset}
                                        strokeLinecap={segments.length === 1 ? "round" : "butt"}
                                        className="dash-donut-segment"
                                        style={{
                                            transform: isHovered ? "scale(1.02)" : "scale(1)",
                                            transformOrigin: "center",
                                            filter: isHovered
                                                ? `drop-shadow(0 0 6px ${seg.color}88)`
                                                : "none",
                                            transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                                            cursor: "pointer",
                                        }}
                                        onMouseEnter={() => setHoveredIdx(seg.idx)}
                                        onMouseLeave={() => setHoveredIdx(null)}
                                    />
                                );
                            })
                        )}
                    </svg>

                    {/* Center Hole Text Overlay */}
                    <div className="dash-donut-center">
                        <span className="dash-donut-center-val">
                            {hoveredIdx !== null ? segments[hoveredIdx].value : centerValue}
                        </span>
                        <span className="dash-donut-center-lbl">
                            {hoveredIdx !== null ? segments[hoveredIdx].label : centerLabel}
                        </span>
                        {hoveredIdx !== null && (
                            <span className="dash-donut-center-pct">
                                {segments[hoveredIdx].percent}%
                            </span>
                        )}
                    </div>
                </div>

                {/* Right: Interactive Legend */}
                <div className="dash-donut-legend">
                    {segments.map((seg) => {
                        const isHovered = hoveredIdx === seg.idx;
                        return (
                            <div
                                key={seg.label}
                                className={`dash-legend-item ${isHovered ? "active" : ""}`}
                                onMouseEnter={() => setHoveredIdx(seg.idx)}
                                onMouseLeave={() => setHoveredIdx(null)}
                            >
                                <div className="dash-legend-left">
                                    <span
                                        className="dash-legend-dot"
                                        style={{ backgroundColor: seg.color }}
                                    />
                                    <span className="dash-legend-label">{seg.label}</span>
                                </div>
                                <div className="dash-legend-right">
                                    <span className="dash-legend-val">
                                        {typeof seg.value === "number"
                                            ? seg.value.toLocaleString("en-IN")
                                            : seg.value}
                                    </span>
                                    <span className="dash-legend-pct">({seg.percent}%)</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Footer Rate Bar */}
            {(footerText || footerRate) && (
                <div className="dash-chart-footer">
                    <div className="dash-footer-text">
                        <span>{footerText}</span>
                        <strong className="dash-footer-rate">{footerRate}</strong>
                    </div>
                    {footerRate && (
                        <div className="dash-footer-progress-track">
                            <div
                                className="dash-footer-progress-bar"
                                style={{
                                    width: `${Math.min(
                                        100,
                                        parseInt(footerRate.replace("%", "")) || 100
                                    )}%`,
                                }}
                            />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

/**
 * 7-Day Velocity & Engagement Area Graph (Interactive SVG Curved Chart)
 * Fully responsive with SVG-aligned axes, dynamic tab filtering, and interactive tooltips
 */
export const LearningVelocityChart = ({
    title = "Weekly Study Activity",
    subtitle = "Daily activity across classes, study materials, and tests",
    badge = "LAST 7 DAYS",
    data,
}) => {
    const [activeTab, setActiveTab] = useState("all");
    const [hoveredIdx, setHoveredIdx] = useState(null);

    // Multi-category dataset for tab filtering
    const tabDatasets = {
        all: data || [
            { day: "Mon", count: 5, label: "Mon", classes: 1, materials: 4, fullDay: "Monday" },
            { day: "Tue", count: 8, label: "Tue", classes: 2, materials: 6, fullDay: "Tuesday" },
            { day: "Wed", count: 14, label: "Wed", classes: 3, materials: 11, fullDay: "Wednesday" },
            { day: "Thu", count: 22, label: "Thu", classes: 4, materials: 18, fullDay: "Thursday" },
            { day: "Fri", count: 16, label: "Fri", classes: 3, materials: 13, fullDay: "Friday" },
            { day: "Sat", count: 9, label: "Sat", classes: 2, materials: 7, fullDay: "Saturday" },
            { day: "Today", count: 15, label: "Today", classes: 3, materials: 12, fullDay: "Today" },
        ],
        classes: [
            { day: "Mon", count: 1, label: "Mon", fullDay: "Monday", sub: "1 Lecture attended" },
            { day: "Tue", count: 2, label: "Tue", fullDay: "Tuesday", sub: "2 Lectures attended" },
            { day: "Wed", count: 3, label: "Wed", fullDay: "Wednesday", sub: "3 Lectures attended" },
            { day: "Thu", count: 4, label: "Thu", fullDay: "Thursday", sub: "4 Lectures attended" },
            { day: "Fri", count: 3, label: "Fri", fullDay: "Friday", sub: "3 Lectures attended" },
            { day: "Sat", count: 2, label: "Sat", fullDay: "Saturday", sub: "2 Lectures attended" },
            { day: "Today", count: 3, label: "Today", fullDay: "Today", sub: "3 Lectures scheduled" },
        ],
        materials: [
            { day: "Mon", count: 4, label: "Mon", fullDay: "Monday", sub: "4 Notes & Sheets read" },
            { day: "Tue", count: 6, label: "Tue", fullDay: "Tuesday", sub: "6 Notes & Sheets read" },
            { day: "Wed", count: 11, label: "Wed", fullDay: "Wednesday", sub: "11 Notes & Sheets read" },
            { day: "Thu", count: 18, label: "Thu", fullDay: "Thursday", sub: "18 Notes & Sheets read" },
            { day: "Fri", count: 13, label: "Fri", fullDay: "Friday", sub: "13 Notes & Sheets read" },
            { day: "Sat", count: 7, label: "Sat", fullDay: "Saturday", sub: "7 Notes & Sheets read" },
            { day: "Today", count: 12, label: "Today", fullDay: "Today", sub: "12 Notes & Sheets read" },
        ],
    };

    const currentData = tabDatasets[activeTab] || tabDatasets.all;

    // SVG Geometry Constants
    const width = 700;
    const height = 220;
    const paddingLeft = 48;
    const paddingRight = 32;
    const paddingTop = 26;
    const paddingBottom = 38;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const areaBottom = paddingTop + plotHeight;

    const counts = currentData.map((d) => d.count);
    const maxVal = Math.max(...counts, 8);
    // Round up to clean interval (multiple of 4)
    const yMax = Math.ceil(maxVal / 4) * 4;

    const total = counts.reduce((sum, c) => sum + c, 0);
    const avg = Math.round((total / (currentData.length || 1)) * 10) / 10;
    const peak = Math.max(...counts);
    const peakDay = currentData.find((d) => d.count === peak)?.day || "Thu";
    const todayVal = currentData[currentData.length - 1]?.count || 0;
    const todayShare = total > 0 ? Math.round((todayVal / total) * 100) : 0;

    // Y Grid Levels (4 intervals: 0, 25%, 50%, 75%, 100%)
    const yGridLevels = [0, Math.round(yMax * 0.25), Math.round(yMax * 0.5), Math.round(yMax * 0.75), yMax];

    // Compute coordinate points
    const stepX = plotWidth / (currentData.length - 1);
    const points = currentData.map((d, i) => {
        const x = paddingLeft + i * stepX;
        const y = areaBottom - (d.count / yMax) * plotHeight;
        return { x, y, ...d, idx: i };
    });

    // Build Smooth Bezier Path
    const buildSmoothPath = (pts) => {
        if (pts.length === 0) return "";
        let path = `M ${pts[0].x} ${pts[0].y}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i];
            const p1 = pts[i + 1];
            const cx = (p0.x + p1.x) / 2;
            path += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
        }
        return path;
    };

    const linePath = buildSmoothPath(points);
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${areaBottom} L ${points[0].x} ${areaBottom} Z`;

    // Active theme colors according to tab
    const tabColors = {
        all: {
            lineStroke: "#059669",
            gradientIdLine: "lineGradAll",
            gradientIdArea: "areaGradAll",
            pointColor: "#10b981",
        },
        classes: {
            lineStroke: "#2563eb",
            gradientIdLine: "lineGradClasses",
            gradientIdArea: "areaGradClasses",
            pointColor: "#3b82f6",
        },
        materials: {
            lineStroke: "#7c3aed",
            gradientIdLine: "lineGradMaterials",
            gradientIdArea: "areaGradMaterials",
            pointColor: "#8b5cf6",
        },
    };
    const activeColor = tabColors[activeTab] || tabColors.all;

    return (
        <div className="dash-chart-card dash-velocity-card">
            {/* Top Header */}
            <div className="dash-chart-header">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div className="dash-icon-box-emerald">
                        <TrendingUp size={18} />
                    </div>
                    <div>
                        <div className="dash-chart-title-wrap">
                            <h4 className="dash-chart-title">{title}</h4>
                            <span className="dash-badge dash-badge-emerald">{badge}</span>
                        </div>
                        <p className="dash-chart-sub">{subtitle}</p>
                    </div>
                </div>

                {/* Tab Pills */}
                <div className="dash-chart-tabs">
                    <button
                        type="button"
                        className={`dash-tab-btn ${activeTab === "all" ? "active" : ""}`}
                        onClick={() => { setActiveTab("all"); setHoveredIdx(null); }}
                    >
                        All Activity
                    </button>
                    <button
                        type="button"
                        className={`dash-tab-btn ${activeTab === "classes" ? "active" : ""}`}
                        onClick={() => { setActiveTab("classes"); setHoveredIdx(null); }}
                    >
                        Live Classes
                    </button>
                    <button
                        type="button"
                        className={`dash-tab-btn ${activeTab === "materials" ? "active" : ""}`}
                        onClick={() => { setActiveTab("materials"); setHoveredIdx(null); }}
                    >
                        Study Materials
                    </button>
                </div>
            </div>

            {/* 4 Stats KPI Metrics Strip */}
            <div className="dash-velocity-stats-strip">
                <div className="dash-velocity-stat">
                    <span className="dash-vstat-lbl">THIS WEEK</span>
                    <span className="dash-vstat-val">{total}</span>
                </div>
                <div className="dash-velocity-stat">
                    <span className="dash-vstat-lbl">DAILY AVERAGE</span>
                    <span className="dash-vstat-val">{avg} <span className="dash-vstat-unit">/day</span></span>
                </div>
                <div className="dash-velocity-stat">
                    <span className="dash-vstat-lbl">TOP DAY</span>
                    <span className="dash-vstat-val">{peak} <span className="dash-vstat-unit">({peakDay})</span></span>
                </div>
                <div className="dash-velocity-stat">
                    <span className="dash-vstat-lbl">TODAY</span>
                    <span className="dash-vstat-val">{todayVal} <span className="dash-vstat-unit">({todayShare}%)</span></span>
                </div>
            </div>

            {/* Interactive SVG Canvas */}
            <div className="dash-velocity-canvas-wrap">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    className="dash-velocity-svg"
                    preserveAspectRatio="xMidYMid meet"
                >
                    <defs>
                        <filter id="shadowFilter" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.35" />
                        </filter>

                        {/* All Activity Gradients */}
                        <linearGradient id="areaGradAll" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
                            <stop offset="85%" stopColor="#10b981" stopOpacity="0.04" />
                            <stop offset="100%" stopColor="#10b981" stopOpacity="0.00" />
                        </linearGradient>
                        <linearGradient id="lineGradAll" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#059669" />
                            <stop offset="50%" stopColor="#10b981" />
                            <stop offset="100%" stopColor="#34d399" />
                        </linearGradient>

                        {/* Classes Gradients */}
                        <linearGradient id="areaGradClasses" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.32" />
                            <stop offset="85%" stopColor="#3b82f6" stopOpacity="0.04" />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.00" />
                        </linearGradient>
                        <linearGradient id="lineGradClasses" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#1d4ed8" />
                            <stop offset="50%" stopColor="#3b82f6" />
                            <stop offset="100%" stopColor="#60a5fa" />
                        </linearGradient>

                        {/* Materials Gradients */}
                        <linearGradient id="areaGradMaterials" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.32" />
                            <stop offset="85%" stopColor="#8b5cf6" stopOpacity="0.04" />
                            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.00" />
                        </linearGradient>
                        <linearGradient id="lineGradMaterials" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#6d28d9" />
                            <stop offset="50%" stopColor="#8b5cf6" />
                            <stop offset="100%" stopColor="#a78bfa" />
                        </linearGradient>
                    </defs>

                    {/* Horizontal Y Gridlines & Numeric Labels */}
                    {yGridLevels.map((val) => {
                        const yPos = areaBottom - (val / yMax) * plotHeight;
                        return (
                            <g key={val}>
                                <line
                                    x1={paddingLeft}
                                    y1={yPos}
                                    x2={width - paddingRight}
                                    y2={yPos}
                                    stroke="var(--border-color, #e2e8f0)"
                                    strokeDasharray={val === 0 ? "none" : "3 4"}
                                    strokeOpacity={val === 0 ? "0.9" : "0.5"}
                                    strokeWidth={val === 0 ? "1.2" : "1"}
                                />
                                <text
                                    x={paddingLeft - 10}
                                    y={yPos + 4}
                                    textAnchor="end"
                                    fill="var(--text-muted, #94a3b8)"
                                    fontSize="11"
                                    fontWeight="600"
                                >
                                    {val}
                                </text>
                            </g>
                        );
                    })}

                    {/* Area Fill */}
                    <path d={areaPath} fill={`url(#${activeColor.gradientIdArea})`} />

                    {/* Stroke Line */}
                    <path
                        d={linePath}
                        fill="none"
                        stroke={`url(#${activeColor.gradientIdLine})`}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />

                    {/* Interactive Vertical Guide Line on Hover */}
                    {hoveredIdx !== null && (
                        <line
                            x1={points[hoveredIdx].x}
                            y1={paddingTop}
                            x2={points[hoveredIdx].x}
                            y2={areaBottom}
                            stroke={activeColor.pointColor}
                            strokeDasharray="3 3"
                            strokeWidth="1.5"
                            opacity="0.8"
                        />
                    )}

                    {/* Data Points */}
                    {points.map((pt) => {
                        const isHovered = hoveredIdx === pt.idx;
                        return (
                            <g
                                key={pt.day}
                                style={{ cursor: "pointer" }}
                                onMouseEnter={() => setHoveredIdx(pt.idx)}
                                onMouseLeave={() => setHoveredIdx(null)}
                            >
                                {/* Invisible larger touch/hover hit zone */}
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={18}
                                    fill="transparent"
                                />

                                {/* Glow ring on hover */}
                                {isHovered && (
                                    <circle
                                        cx={pt.x}
                                        cy={pt.y}
                                        r={10}
                                        fill={activeColor.pointColor}
                                        opacity="0.3"
                                    />
                                )}

                                {/* Main point circle */}
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isHovered ? 6 : 4.5}
                                    fill="#ffffff"
                                    stroke={activeColor.pointColor}
                                    strokeWidth={isHovered ? "3" : "2.5"}
                                    style={{ transition: "r 0.15s ease" }}
                                />
                            </g>
                        );
                    })}

                    {/* X-Axis Day Labels aligned exactly with each data point */}
                    {points.map((pt) => {
                        const isHovered = hoveredIdx === pt.idx;
                        const isToday = pt.day === "Today";
                        return (
                            <g
                                key={pt.day}
                                style={{ cursor: "pointer" }}
                                onMouseEnter={() => setHoveredIdx(pt.idx)}
                                onMouseLeave={() => setHoveredIdx(null)}
                            >
                                {(isToday || isHovered) && (
                                    <rect
                                        x={pt.x - 22}
                                        y={height - 25}
                                        width={44}
                                        height={18}
                                        rx={9}
                                        fill={isHovered ? "rgba(16, 185, 129, 0.16)" : "var(--bg-card-subtle, #f1f5f9)"}
                                        stroke={isHovered ? activeColor.pointColor : "transparent"}
                                        strokeWidth="1"
                                    />
                                )}
                                <text
                                    x={pt.x}
                                    y={height - 12}
                                    textAnchor="middle"
                                    fill={
                                        isHovered
                                            ? activeColor.pointColor
                                            : isToday
                                            ? "var(--text-main, #0f172a)"
                                            : "var(--text-muted, #94a3b8)"
                                    }
                                    fontSize={isToday || isHovered ? "11.5" : "11"}
                                    fontWeight={isToday || isHovered ? "800" : "600"}
                                >
                                    {pt.label}
                                </text>
                            </g>
                        );
                    })}

                    {/* Floating SVG Tooltip */}
                    {hoveredIdx !== null && (
                        <g transform={`translate(${points[hoveredIdx].x}, ${Math.max(34, points[hoveredIdx].y - 36)})`}>
                            <rect
                                x="-56"
                                y="-22"
                                width="112"
                                height="32"
                                rx="7"
                                fill="#0f172a"
                                filter="url(#shadowFilter)"
                            />
                            <polygon
                                points="-5,10 0,15 5,10"
                                fill="#0f172a"
                            />
                            <text
                                x="0"
                                y="-7"
                                textAnchor="middle"
                                fill="#94a3b8"
                                fontSize="10"
                                fontWeight="600"
                            >
                                {points[hoveredIdx].fullDay || points[hoveredIdx].day}
                            </text>
                            <text
                                x="0"
                                y="6"
                                textAnchor="middle"
                                fill="#ffffff"
                                fontSize="11"
                                fontWeight="800"
                            >
                                {points[hoveredIdx].count} {activeTab === "classes" ? "Classes" : activeTab === "materials" ? "Materials" : "Activities"}
                            </text>
                        </g>
                    )}
                </svg>
            </div>
        </div>
    );
};
