// scripts/testIstDate.mjs
import assert from "node:assert/strict";
import {
  IST_TIMEZONE,
  getTodayISTString,
  toISTDateString,
  getISTHour,
  getISTDayBoundsISO,
  getISTDateRangeBounds,
  getISTDateStringOffset,
  formatISTDate,
  formatISTTime,
  formatISTTransactionTime,
  formatISTDateTime,
  isDateOnlyOrUtcMidnight,
  getMsUntilNextISTMidnight,
} from "../src/utils/formatDate.js";

const run = () => {
  assert.equal(IST_TIMEZONE, "Asia/Kolkata");

  // 2026-12-18 23:59:59 IST == 2026-12-18T18:29:59.000Z
  const beforeMidnight = new Date("2026-12-18T18:29:59.000Z");
  // 2026-12-19 00:00:01 IST == 2026-12-18T18:30:01.000Z
  const afterMidnight = new Date("2026-12-18T18:30:01.000Z");

  assert.equal(toISTDateString(beforeMidnight), "2026-12-18");
  assert.equal(toISTDateString(afterMidnight), "2026-12-19");
  assert.equal(toISTDateString("2026-12-18"), "2026-12-18");
  assert.equal(getISTHour(beforeMidnight), 23);
  assert.equal(getISTHour(afterMidnight), 0);

  const bounds = getISTDayBoundsISO("2026-12-18", "2026-12-18");
  assert.equal(bounds.startISO, "2026-12-17T18:30:00.000Z");
  assert.equal(bounds.endISO, "2026-12-18T18:29:59.999Z");

  assert.ok(formatISTDate(afterMidnight).includes("19"));
  assert.match(formatISTTime(afterMidnight), /12:00/i);
  assert.ok(formatISTDateTime(afterMidnight).includes("19"));

  const today = getTodayISTString();
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);

  const ms = getMsUntilNextISTMidnight(beforeMidnight);
  assert.equal(ms, 1000);

  // Preset IST date range bounds at 00:05 AM IST (which is still previous day UTC)
  const postMidnightIST = new Date("2026-12-18T18:35:00.000Z"); // 2026-12-19 00:05 IST
  assert.equal(toISTDateString(postMidnightIST), "2026-12-19");

  const todayRange = getISTDateRangeBounds("today", null, null, { baseDate: postMidnightIST });
  assert.equal(todayRange.startDateStr, "2026-12-19");
  assert.equal(todayRange.endDateStr, "2026-12-19");
  assert.equal(todayRange.startISO, "2026-12-18T18:30:00.000Z");
  assert.equal(todayRange.endISO, "2026-12-19T18:29:59.999Z");

  const yesterdayRange = getISTDateRangeBounds("yesterday", null, null, { baseDate: postMidnightIST });
  assert.equal(yesterdayRange.startDateStr, "2026-12-18");
  assert.equal(yesterdayRange.startISO, "2026-12-17T18:30:00.000Z");

  const lastMonthRange = getISTDateRangeBounds("lastMonth", null, null, { baseDate: postMidnightIST });
  assert.equal(lastMonthRange.startDateStr, "2026-11-01");
  assert.equal(lastMonthRange.endDateStr, "2026-11-30");

  // Credit due date 15 days from 2026-12-19 IST -> 2027-01-03
  assert.equal(getISTDateStringOffset(15, "2026-12-19"), "2027-01-03");

  // Formatting live post-midnight IST timestamps does NOT regress to 05:30 AM
  assert.match(formatISTTime(postMidnightIST), /12:05\s*am/i);

  // Historical UTC-midnight bill dates use real createdAt clock time, never fake "05:30 am"
  const utcMidnightDate = "2026-11-15T00:00:00.000Z";
  const actualCreatedAt = "2026-11-15T11:15:22.000Z"; // 04:45 pm IST
  assert.equal(isDateOnlyOrUtcMidnight(utcMidnightDate), true);
  assert.equal(isDateOnlyOrUtcMidnight(actualCreatedAt), false);
  assert.match(formatISTTransactionTime(actualCreatedAt, utcMidnightDate), /04:45\s*pm/i);
  assert.equal(formatISTTransactionTime(null, utcMidnightDate), "");
  assert.match(formatISTTransactionTime(null, postMidnightIST), /12:05\s*am/i);

  console.log("testIstDate.mjs passed");
};

run();
