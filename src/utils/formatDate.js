/**
 * Canonical Indian Standard Time (IST, Asia/Kolkata, UTC+05:30) Frontend Utilities
 *
 * Ensures all dates, times, filters, and countdowns behave strictly in IST
 * regardless of the user's browser or OS timezone setting.
 */

export const IST_TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Converts a Date, ISO string, or YYYY-MM-DD string into a valid Date instant.
 * Date-only strings ("YYYY-MM-DD") map to 00:00:00.000+05:30 (IST midnight).
 */
export const toISTInstant = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    const match = trimmed.match(DATE_ONLY_REGEX);
    if (match) {
      return new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000+05:30`);
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/**
 * Returns IST calendar & clock parts for any Date/ISO input.
 */
export const getISTParts = (value = new Date()) => {
  if (typeof value === "string") {
    const match = value.trim().match(DATE_ONLY_REGEX);
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
        hour: 0,
        minute: 0,
        second: 0,
      };
    }
  }
  const instant = toISTInstant(value) || new Date();
  const shifted = new Date(instant.getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  };
};

/**
 * Converts any date/timestamp to YYYY-MM-DD in IST.
 */
export const toISTDateString = (value) => {
  if (!value) return "";
  if (typeof value === "string") {
    const match = value.trim().match(DATE_ONLY_REGEX);
    if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  }
  const instant = toISTInstant(value);
  if (!instant) return "";
  const { year, month, day } = getISTParts(instant);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

/**
 * Returns today's YYYY-MM-DD calendar date in IST.
 */
export const getTodayISTString = () => toISTDateString(new Date());

/**
 * Returns a YYYY-MM-DD calendar date in IST offset by `deltaDays` from today.
 */
export const getISTDateStringOffset = (deltaDays = 0, baseDate = new Date()) => {
  const { year, month, day } = getISTParts(baseDate);
  const target = new Date(Date.UTC(year, month - 1, day + deltaDays, 0, 0, 0, 0) - IST_OFFSET_MS);
  return toISTDateString(target);
};

/**
 * Returns the hour (0..23) in IST.
 */
export const getISTHour = (value = new Date()) => getISTParts(value).hour;

/**
 * Returns { startISO, endISO } in UTC ISO format corresponding to
 * startDateStr 00:00:00.000 IST .. endDateStr 23:59:59.999 IST.
 */
export const getISTDayBoundsISO = (startDateStr, endDateStr = startDateStr) => {
  const startParts = getISTParts(startDateStr || getTodayISTString());
  const endParts = getISTParts(endDateStr || startDateStr || getTodayISTString());
  const start = new Date(
    Date.UTC(startParts.year, startParts.month - 1, startParts.day, 0, 0, 0, 0) - IST_OFFSET_MS
  );
  const end = new Date(
    Date.UTC(endParts.year, endParts.month - 1, endParts.day, 23, 59, 59, 999) - IST_OFFSET_MS
  );
  return {
    startISO: start.toISOString(),
    endISO: end.toISOString(),
    start,
    end,
  };
};

/**
 * Formats a date in IST.
 */
export const formatISTDate = (value, options = {}, locale = "en-IN", fallback = "-") => {
  if (!value) return fallback;
  const instant = toISTInstant(value);
  if (!instant) return fallback;
  return instant.toLocaleDateString(locale, {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...options,
  });
};

/**
 * Returns true if the input represents an exact UTC midnight instant ("...T00:00:00.000Z")
 * or a date-only string ("YYYY-MM-DD") carrying a calendar date without a real clock time.
 */
export const isDateOnlyOrUtcMidnight = (value) => {
  if (!value) return false;
  if (typeof value === "string" && DATE_ONLY_REGEX.test(value.trim())) return true;
  const instant = toISTInstant(value);
  if (!instant) return false;
  return (
    instant.getUTCHours() === 0 &&
    instant.getUTCMinutes() === 0 &&
    instant.getUTCSeconds() === 0 &&
    instant.getUTCMilliseconds() === 0
  );
};

/**
 * Formats the real actual IST time for a transaction, preferring `createdAt` over
 * date fields so historical UTC-midnight business dates never render a fake "05:30 am".
 */
export const formatISTTransactionTime = (createdAt, fallbackDate, fallback = "") => {
  if (createdAt) {
    return formatISTTime(createdAt, {}, "en-IN", fallback);
  }
  if (fallbackDate && !isDateOnlyOrUtcMidnight(fallbackDate)) {
    return formatISTTime(fallbackDate, {}, "en-IN", fallback);
  }
  return fallback;
};

/**
 * Formats a time in IST.
 */
export const formatISTTime = (value, options = {}, locale = "en-IN", fallback = "") => {
  if (!value) return fallback;
  const instant = toISTInstant(value);
  if (!instant) return fallback;
  return instant.toLocaleTimeString(locale, {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    ...options,
  });
};

/**
 * Formats a date + time in IST.
 */
export const formatISTDateTime = (value, options = {}, locale = "en-IN", fallback = "-") => {
  if (!value) return fallback;
  const instant = toISTInstant(value);
  if (!instant) return fallback;
  return instant.toLocaleString(locale, {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    ...options,
  });
};

/**
 * Returns milliseconds remaining until the next 00:00:00.000 IST midnight.
 */
export const getMsUntilNextISTMidnight = (now = new Date()) => {
  const { end } = getISTDayBoundsISO(toISTDateString(now));
  return Math.max(0, end.getTime() + 1 - now.getTime());
};

/**
 * Builds UTC ISO boundaries and IST YYYY-MM-DD bounds for common UI date range presets.
 *
 * @param {string} preset - today | yesterday | last7days | thisWeek | thisMonth | lastMonth | custom | all
 * @param {string|Date} [customStart]
 * @param {string|Date} [customEnd]
 * @param {{ last7DaysOffset?: number, weekStartsOn?: 0|1, monthEnd?: "endOfMonth"|"today", baseDate?: Date }} [options]
 * @returns {{ startISO?: string, endISO?: string, startDateStr?: string, endDateStr?: string }}
 */
export const getISTDateRangeBounds = (
  preset,
  customStart = null,
  customEnd = null,
  {
    last7DaysOffset = -7,
    weekStartsOn = 0,
    monthEnd = "endOfMonth",
    baseDate = new Date(),
  } = {}
) => {
  if (!preset || preset === "all") return {};

  const { year, month } = getISTParts(baseDate);
  const todayStr = toISTDateString(baseDate);

  if (preset === "today") {
    const b = getISTDayBoundsISO(todayStr, todayStr);
    return { startISO: b.startISO, endISO: b.endISO, startDateStr: todayStr, endDateStr: todayStr };
  }

  if (preset === "yesterday") {
    const yestStr = getISTDateStringOffset(-1, baseDate);
    const b = getISTDayBoundsISO(yestStr, yestStr);
    return { startISO: b.startISO, endISO: b.endISO, startDateStr: yestStr, endDateStr: yestStr };
  }

  if (preset === "last7days") {
    const startDateStr = getISTDateStringOffset(last7DaysOffset, baseDate);
    const b = getISTDayBoundsISO(startDateStr, todayStr);
    return { startISO: b.startISO, endISO: b.endISO, startDateStr, endDateStr: todayStr };
  }

  if (preset === "thisWeek") {
    const weekday = new Date(`${todayStr}T00:00:00Z`).getUTCDay();
    const diff = weekStartsOn === 1 ? (weekday === 0 ? -6 : 1 - weekday) : -weekday;
    const startDateStr = getISTDateStringOffset(diff, baseDate);
    const b = getISTDayBoundsISO(startDateStr, todayStr);
    return { startISO: b.startISO, endISO: b.endISO, startDateStr, endDateStr: todayStr };
  }

  if (preset === "thisMonth") {
    const mm = String(month).padStart(2, "0");
    const startDateStr = `${year}-${mm}-01`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const endDateStr =
      monthEnd === "today" ? todayStr : `${year}-${mm}-${String(lastDay).padStart(2, "0")}`;
    const b = getISTDayBoundsISO(startDateStr, endDateStr);
    return { startISO: b.startISO, endISO: b.endISO, startDateStr, endDateStr };
  }

  if (preset === "lastMonth") {
    const prevFirst = new Date(Date.UTC(year, month - 2, 1));
    const lmYear = prevFirst.getUTCFullYear();
    const lmMonth = String(prevFirst.getUTCMonth() + 1).padStart(2, "0");
    const lmLastDay = new Date(Date.UTC(lmYear, Number(lmMonth), 0)).getUTCDate();
    const startDateStr = `${lmYear}-${lmMonth}-01`;
    const endDateStr = `${lmYear}-${lmMonth}-${String(lmLastDay).padStart(2, "0")}`;
    const b = getISTDayBoundsISO(startDateStr, endDateStr);
    return { startISO: b.startISO, endISO: b.endISO, startDateStr, endDateStr };
  }

  if (preset === "custom") {
    const startDateStr = customStart ? toISTDateString(customStart) : undefined;
    const endDateStr = customEnd ? toISTDateString(customEnd) : undefined;
    const startISO = startDateStr ? getISTDayBoundsISO(startDateStr, startDateStr).startISO : undefined;
    const endISO = endDateStr ? getISTDayBoundsISO(endDateStr, endDateStr).endISO : undefined;
    return { startISO, endISO, startDateStr, endDateStr };
  }

  return {};
};
