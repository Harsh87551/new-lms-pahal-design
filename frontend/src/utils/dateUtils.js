/**
 * Unified Date and Time Formatter for CRM and LMS Tables
 * Supports DD/MM/YYYY hh:mm:ss, ISO strings, MySQL timestamps, and epoch dates.
 */

export function parseCustomDate(val) {
  if (!val) return null;
  const str = String(val).trim();
  if (
    !str ||
    str === "0000-00-00" ||
    str === "0000-00-00 00:00:00" ||
    str === "1970-01-01" ||
    str === "01 Jan 1970" ||
    str === "null" ||
    str === "undefined"
  ) {
    return null;
  }

  // 1. Format: DD/MM/YYYY, hh:mm:ss AM/PM or DD-MM-YYYY
  const ddmmyyyyMatch = str.match(
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i
  );
  if (ddmmyyyyMatch) {
    const day = parseInt(ddmmyyyyMatch[1], 10);
    const month = parseInt(ddmmyyyyMatch[2], 10) - 1;
    const year = parseInt(ddmmyyyyMatch[3], 10);
    let hour = ddmmyyyyMatch[4] ? parseInt(ddmmyyyyMatch[4], 10) : 0;
    const min = ddmmyyyyMatch[5] ? parseInt(ddmmyyyyMatch[5], 10) : 0;
    const sec = ddmmyyyyMatch[6] ? parseInt(ddmmyyyyMatch[6], 10) : 0;
    const ampm = ddmmyyyyMatch[7] ? ddmmyyyyMatch[7].toUpperCase() : null;

    if (ampm === "PM" && hour < 12) hour += 12;
    if (ampm === "AM" && hour === 12) hour = 0;

    const d = new Date(year, month, day, hour, min, sec);
    if (!isNaN(d.getTime())) {
      return { date: d, hasTime: Boolean(ddmmyyyyMatch[4]) };
    }
  }

  // 2. YYYY-MM-DD (date only)
  const yyyymmddMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (yyyymmddMatch) {
    const d = new Date(
      parseInt(yyyymmddMatch[1], 10),
      parseInt(yyyymmddMatch[2], 10) - 1,
      parseInt(yyyymmddMatch[3], 10)
    );
    if (!isNaN(d.getTime())) {
      return { date: d, hasTime: false };
    }
  }

  // 3. MySQL YYYY-MM-DD HH:mm:ss or ISO strings
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const hasTime = str.includes(":") || str.includes("T");
    return { date: d, hasTime };
  }

  return null;
}

/**
 * Format date & time: "DD Mon YYYY, hh:mm A" (or "DD Mon YYYY" if time not present)
 */
export function formatDateTime(val) {
  if (!val) return "—";
  const parsed = parseCustomDate(val);
  if (!parsed) return "—";

  const { date, hasTime } = parsed;
  const datePart = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  if (hasTime) {
    const timePart = date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    return `${datePart}, ${timePart}`;
  }

  return datePart;
}

/**
 * Format date only: "DD Mon YYYY" (e.g. "20 Jul 2025")
 */
export function formatDateDisplay(val) {
  if (!val) return "—";
  const parsed = parseCustomDate(val);
  if (!parsed) return "—";

  return parsed.date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const formatDate = formatDateDisplay;
