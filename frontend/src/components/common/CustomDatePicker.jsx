import React, { useState, useRef, useEffect, useMemo } from "react";
import "./CustomDatePicker.css";
const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];
const WEEK_DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
// Helper to format Date into DD-MM-YYYY
export const formatDateToDDMMYYYY = (date) => {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
};
export const getTodayFormatted = () => {
    return formatDateToDDMMYYYY(new Date());
};
// Helper to parse DD-MM-YYYY or YYYY-MM-DD into a Date
export const parseDate = (str) => {
    if (!str || typeof str !== "string")
        return null;
    const trimmed = str.trim();
    if (!trimmed)
        return null;
    if (trimmed.includes("-")) {
        const parts = trimmed.split("-");
        if (parts[0].length === 2 && parts[1] && parts[2]) {
            // DD-MM-YYYY
            const d = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10) - 1;
            const y = parseInt(parts[2], 10);
            if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
                return new Date(y, m, d);
            }
        }
        else if (parts[0].length === 4 && parts[1] && parts[2]) {
            // YYYY-MM-DD
            const y = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10) - 1;
            const d = parseInt(parts[2], 10);
            if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
                return new Date(y, m, d);
            }
        }
    }
    else if (trimmed.includes("/")) {
        const parts = trimmed.split("/");
        if (parts[0].length === 2 && parts[1] && parts[2]) {
            const d = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10) - 1;
            const y = parseInt(parts[2], 10);
            if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
                return new Date(y, m, d);
            }
        }
    }
    const fallback = new Date(str);
    return isNaN(fallback.getTime()) ? null : fallback;
};
export const CustomDatePicker = ({ value, onChange, placeholder = "DD-MM-YYYY", className = "", disabled = false, id, name, required = false, style, }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [showMonthYearPicker, setShowMonthYearPicker] = useState(false);
    const containerRef = useRef(null);
    const popupRef = useRef(null);

    // Auto-adjust position so calendar never bleeds off screen edges
    useEffect(() => {
        if (isOpen && popupRef.current) {
            const rect = popupRef.current.getBoundingClientRect();
            if (rect.right > window.innerWidth - 8) {
                popupRef.current.style.left = "auto";
                popupRef.current.style.right = "0px";
            } else if (rect.left < 8) {
                popupRef.current.style.left = "0px";
                popupRef.current.style.right = "auto";
            }
        }
    }, [isOpen]);
    const selectedDate = useMemo(() => parseDate(value), [value]);
    // Current viewing month & year
    const [viewYear, setViewYear] = useState(() => {
        const d = parseDate(value) || new Date();
        return d.getFullYear();
    });
    const [viewMonth, setViewMonth] = useState(() => {
        const d = parseDate(value) || new Date();
        return d.getMonth();
    });
    // Sync view when value changes from outside
    useEffect(() => {
        const d = parseDate(value);
        if (d) {
            setViewYear(d.getFullYear());
            setViewMonth(d.getMonth());
        }
    }, [value]);
    // Close popup when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
                setShowMonthYearPicker(false);
            }
        };
        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen]);
    // Prev / Next Month
    const handlePrevMonth = () => {
        if (viewMonth === 0) {
            setViewMonth(11);
            setViewYear((y) => y - 1);
        }
        else {
            setViewMonth((m) => m - 1);
        }
    };
    const handleNextMonth = () => {
        if (viewMonth === 11) {
            setViewMonth(0);
            setViewYear((y) => y + 1);
        }
        else {
            setViewMonth((m) => m + 1);
        }
    };
    // Select a day
    const handleSelectDay = (day, monthOffset = 0) => {
        let targetYear = viewYear;
        let targetMonth = viewMonth + monthOffset;
        if (targetMonth < 0) {
            targetMonth = 11;
            targetYear -= 1;
        }
        else if (targetMonth > 11) {
            targetMonth = 0;
            targetYear += 1;
        }
        const d = new Date(targetYear, targetMonth, day);
        onChange(formatDateToDDMMYYYY(d));
        setIsOpen(false);
        setShowMonthYearPicker(false);
    };
    // Clear date
    const handleClear = () => {
        onChange("");
        setIsOpen(false);
        setShowMonthYearPicker(false);
    };
    // Today
    const handleToday = () => {
        const now = new Date();
        onChange(formatDateToDDMMYYYY(now));
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
        setIsOpen(false);
        setShowMonthYearPicker(false);
    };
    // Generate calendar days grid (Monday start)
    const calendarDays = useMemo(() => {
        const days = [];
        const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
        // Monday is index 0: (firstDayIndex + 6) % 7
        const startDayOffset = (firstDayIndex + 6) % 7;
        const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
        const today = new Date();
        // 1. Previous month trailing days
        for (let i = startDayOffset - 1; i >= 0; i--) {
            const d = daysInPrevMonth - i;
            days.push({
                day: d,
                isCurrentMonth: false,
                monthOffset: -1,
                isToday: false,
                isSelected: false,
            });
        }
        // 2. Current month days
        for (let d = 1; d <= daysInCurrentMonth; d++) {
            const isToday = today.getDate() === d &&
                today.getMonth() === viewMonth &&
                today.getFullYear() === viewYear;
            const isSelected = !!selectedDate &&
                selectedDate.getDate() === d &&
                selectedDate.getMonth() === viewMonth &&
                selectedDate.getFullYear() === viewYear;
            days.push({
                day: d,
                isCurrentMonth: true,
                monthOffset: 0,
                isToday,
                isSelected,
            });
        }
        // 3. Next month leading days (to fill 42 cells or 35 cells)
        const remaining = (7 - (days.length % 7)) % 7;
        const totalNeeded = days.length + remaining < 35 ? 35 - days.length : remaining;
        for (let d = 1; d <= totalNeeded; d++) {
            days.push({
                day: d,
                isCurrentMonth: false,
                monthOffset: 1,
                isToday: false,
                isSelected: false,
            });
        }
        return days;
    }, [viewYear, viewMonth, selectedDate]);
    return (<div className={`custom-datepicker-container ${className}`} style={style} ref={containerRef}>
      <div className="custom-datepicker-input-wrap">
        <input type="text" id={id} name={name} required={required} className="custom-datepicker-input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} onClick={() => !disabled && setIsOpen(true)} disabled={disabled}/>
        <button type="button" className="custom-datepicker-toggle-btn" onClick={() => !disabled && setIsOpen((prev) => !prev)} title="Open Calendar" disabled={disabled}>
          📅
        </button>
      </div>

      {isOpen && (<div className="custom-datepicker-popup" ref={popupRef}>
          {/* Header */}
          <div className="custom-datepicker-header">
            <div className="custom-datepicker-month-year" onClick={() => setShowMonthYearPicker((prev) => !prev)} title="Click to select month/year">
              <span>
                {MONTH_NAMES[viewMonth]}, {viewYear}
              </span>
              <span className="custom-datepicker-caret">▾</span>
            </div>

            <div className="custom-datepicker-nav-arrows">
              <button type="button" className="custom-datepicker-nav-btn" onClick={handlePrevMonth} title="Previous Month">
                ↑
              </button>
              <button type="button" className="custom-datepicker-nav-btn" onClick={handleNextMonth} title="Next Month">
                ↓
              </button>
            </div>
          </div>

          {/* Optional Month/Year Dropdown Panel */}
          {showMonthYearPicker && (<div className="custom-datepicker-selector-panel">
              {MONTH_NAMES.map((name, idx) => (<div key={name} className={`custom-datepicker-selector-item ${viewMonth === idx ? "active" : ""}`} onClick={() => {
                        setViewMonth(idx);
                        setShowMonthYearPicker(false);
                    }}>
                  {name.slice(0, 3)}
                </div>))}
            </div>)}

          {/* Weekdays Row (Mo Tu We Th Fr Sa Su) */}
          <div className="custom-datepicker-weekdays">
            {WEEK_DAYS.map((w) => (<div key={w} className="custom-datepicker-weekday">
                {w}
              </div>))}
          </div>

          {/* Days Grid */}
          <div className="custom-datepicker-days">
            {calendarDays.map((item, idx) => {
                const cellClasses = [
                    "custom-datepicker-day-cell",
                    !item.isCurrentMonth ? "other-month" : "",
                    item.isToday ? "today" : "",
                    item.isSelected ? "selected" : "",
                ]
                    .filter(Boolean)
                    .join(" ");
                return (<button type="button" key={idx} className={cellClasses} onClick={() => handleSelectDay(item.day, item.monthOffset)}>
                  {item.day}
                </button>);
            })}
          </div>

          {/* Footer (Clear | Today) */}
          <div className="custom-datepicker-footer">
            <button type="button" className="custom-datepicker-footer-link" onClick={handleClear}>
              Clear
            </button>
            <button type="button" className="custom-datepicker-footer-link" onClick={handleToday}>
              Today
            </button>
          </div>
        </div>)}
    </div>);
};
export default CustomDatePicker;
