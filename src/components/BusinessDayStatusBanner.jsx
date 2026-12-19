import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { getOpenBusinessDay } from "@/features/operations/business-days/store/businessDayThunk";
import useBranch from "@/features/branch/hooks/useBranch";
import { CalendarDays, Clock, AlertTriangle } from "lucide-react";
import {
  formatISTDate,
  getTodayISTString,
  toISTDateString,
  getISTParts,
  getMsUntilNextISTMidnight,
} from "@/utils";

/**
 * BusinessDayStatusBanner
 *
 * Persistent top-of-layout banner that shows the active Business Day status.
 * Renders on every page to give the pharmacist constant context on what
 * day they are operating in.
 *
 * Shows:
 *   - When a Business Day is OPEN: date, day number, active shift indicator
 *   - When NO Business Day is open: a soft warning to open one
 */
const BusinessDayStatusBanner = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentBranch } = useBranch();
  const { openBusinessDay } = useSelector((state) => state.businessDay);
  const activeShift = useSelector((state) => state.shift?.activeShift || state.shift?.currentShift);

  const [, setIstTick] = useState(0);

  useEffect(() => {
    if (currentBranch?._id) {
      dispatch(getOpenBusinessDay(currentBranch._id));
    }
  }, [currentBranch?._id, dispatch]);

  useEffect(() => {
    let midnightTimer = null;
    let warningTimer = null;

    const scheduleTimers = () => {
      const msUntilMidnight = getMsUntilNextISTMidnight();
      // Check ~15m before IST midnight to show the auto-close warning
      const msUntil2345 = msUntilMidnight - 15 * 60 * 1000;
      if (msUntil2345 > 0) {
        warningTimer = setTimeout(() => {
          setIstTick((t) => t + 1);
        }, msUntil2345 + 500);
      }

      midnightTimer = setTimeout(() => {
        setIstTick((t) => t + 1);
        if (currentBranch?._id) {
          dispatch(getOpenBusinessDay(currentBranch._id));
        }
        scheduleTimers();
      }, Math.max(1000, msUntilMidnight + 5000));
    };

    scheduleTimers();
    return () => {
      if (warningTimer) clearTimeout(warningTimer);
      if (midnightTimer) clearTimeout(midnightTimer);
    };
  }, [currentBranch?._id, dispatch]);

  if (!openBusinessDay) {
    return (
      <div
        className="flex items-center gap-2 px-4 py-2 bg-warning/6 border-b border-warning/15 text-xs cursor-pointer hover:bg-warning/10 transition-colors"
        onClick={() => navigate("/operations/business-days")}
        title="Click to open a Business Day"
      >
        <CalendarDays className="w-3.5 h-3.5 text-warning flex-shrink-0" />
        <span className="text-warning font-medium">No Business Day is open.</span>
        <span className="text-text-muted">Open a Business Day to start operations.</span>
        <span className="ml-auto text-warning underline text-xs">Open Now →</span>
      </div>
    );
  }

  const displayDate = formatISTDate(openBusinessDay.businessDate, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const todayIST = getTodayISTString();
  const sessionIST =
    openBusinessDay.istDate || toISTDateString(openBusinessDay.businessDate);
  const isExpired = Boolean(
    openBusinessDay.isExpired || (sessionIST && sessionIST !== todayIST)
  );
  const istParts = getISTParts();
  const isNearMidnight = !isExpired && istParts.hour === 23 && istParts.minute >= 45;

  if (isExpired) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-2 bg-error-soft border-b border-error/25 text-xs cursor-pointer hover:bg-error/15 transition-colors"
        onClick={() => navigate("/operations/business-days")}
        title="Previous IST Business Day is unclosed after midnight. Click to close and open today."
      >
        <AlertTriangle className="w-3.5 h-3.5 text-error flex-shrink-0" />
        <span className="font-semibold text-error">
          Session Expired at Midnight ({displayDate} IST)
        </span>
        <span className="text-error/80 font-mono">{openBusinessDay.businessDayNo}</span>
        <span className="ml-auto text-error font-semibold underline">
          Billing On Hold · Close &amp; Open Today →
        </span>
      </div>
    );
  }

  if (openBusinessDay.status === "closing") {
    return (
      <div
        className="flex items-center gap-3 px-4 py-2 bg-warning-soft border-b border-warning/25 text-xs cursor-pointer hover:bg-warning/15 transition-colors"
        onClick={() => navigate("/operations/business-days")}
        title="Business Day is currently closing. Click to review."
      >
        <span className="w-2 h-2 rounded-full bg-warning animate-ping flex-shrink-0" />
        <CalendarDays className="w-3.5 h-3.5 text-warning flex-shrink-0" />
        <span className="font-semibold text-warning">
          Business Day Closing in Progress ({displayDate})
        </span>
        <span className="text-warning/80 font-mono">{openBusinessDay.businessDayNo}</span>
        <span className="ml-auto text-warning font-medium">Operations Paused →</span>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-3 px-4 py-2 bg-primary/5 border-b border-primary/10 text-xs cursor-pointer hover:bg-primary/8 transition-colors"
      onClick={() => navigate("/operations/business-days")}
      title="Click to manage Business Day"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse flex-shrink-0" />
      <CalendarDays className="w-3.5 h-3.5 text-primary flex-shrink-0" />
      <span className="font-medium text-primary">{displayDate}</span>
      <span className="text-text-muted font-mono">{openBusinessDay.businessDayNo}</span>
      <span className="text-border mx-1">|</span>
      {activeShift?.status === "closing" ? (
        <>
          <Clock className="w-3.5 h-3.5 text-warning flex-shrink-0" />
          <span className="text-warning font-medium flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-warning animate-ping" />
            Shift Closing in Progress
          </span>
        </>
      ) : activeShift?.status === "open" ? (
        <>
          <Clock className="w-3.5 h-3.5 text-success flex-shrink-0" />
          <span className="text-success font-medium">Shift Active</span>
        </>
      ) : (
        <>
          <Clock className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />
          <span className="text-text-muted">No active shift</span>
        </>
      )}
      <span className="ml-auto flex items-center gap-2 text-text-muted">
        {isNearMidnight && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-soft text-warning border border-warning/30 font-semibold text-[11px]">
            Auto-closes at 12:00 AM IST
          </span>
        )}
        <span>
          {openBusinessDay.shifts?.length || 0} shift{openBusinessDay.shifts?.length === 1 ? "" : "s"} today
        </span>
      </span>
    </div>
  );
};

export default BusinessDayStatusBanner;
