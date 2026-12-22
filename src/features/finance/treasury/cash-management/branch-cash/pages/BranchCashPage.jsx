// src/features/finance/treasury/cash-management/branch-cash/pages/BranchCashPage.jsx

import React, { useEffect, useState, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { API_STATUS, ROUTES } from "@/constants";
import {
  UIButton,
  UIAlert,
  UISkeleton,
  PermissionGate,
  uiToast,
} from "@/components/ui";
import { useBranchCash } from "../hooks/useBranchCash";
import useCashTransferSlip from "@/features/finance/treasury/cash-transfer-slips/hooks/useCashTransferSlip";
import CreateCashTransferSlipDialog from "@/features/finance/treasury/cash-transfer-slips/components/CreateCashTransferSlipDialog";
import { ConfirmReceiptModal } from "@/features/finance/treasury/cash-transfer-slips/components/CashTransferSlipActionModals";
import { deriveBranchCashViewState } from "../utils/branchCashViewState";
import useBranch from "@/features/branch/hooks/useBranch";
import { useBranchFilter } from "@/hooks";
import { BranchFilterSelect } from "@/components/shared";
import useActiveShift from "@/features/operations/shifts/hooks/useActiveShift";
import { getOpenBusinessDay } from "@/features/operations/business-days/store/businessDayThunk";
import { cn } from "@/lib/utils";
import {
  RefreshCw,
  Lock,
  Wallet,
  Banknote,
  Coins,
  Clock,
  ArrowDownToLine,
  ArrowUpFromLine,
  Tag,
  Shield,
  BarChart3,
  Layers,
  BarChart2,
  Table as TableIcon,
  Building2,
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import InitializeBranchCashModal from "../components/InitializeBranchCashModal";
import DepositModal from "../components/DepositModal";
import WithdrawModal from "../components/WithdrawModal";

const DENOMINATIONS_CONFIG = [
  { note: 500, label: "₹ 500", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 200, label: "₹ 200", color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 100, label: "₹ 100", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 50,  label: "₹ 50",  color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 20,  label: "₹ 20",  color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 10,  label: "₹ 10",  color: "bg-error-soft text-error border-error/25", icon: "P" },
  { note: 5,   label: "₹ 5",   color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 2,   label: "₹ 2",   color: "bg-surface-alt text-text border-border", icon: "i" },
  { note: 1,   label: "₹ 1",   color: "bg-surface-alt text-text border-border", icon: "i" },
];

const formatCurrency = (val) =>
  `₹ ${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const sumDenominations = (denominations = []) =>
  (denominations || []).reduce(
    (s, d) => s + (Number(d.denomination) || 0) * (Number(d.quantity) || Number(d.count) || 0),
    0
  );

const countNotes = (denominations = []) =>
  (denominations || []).reduce(
    (s, d) => s + (Number(d.quantity) || Number(d.count) || 0),
    0
  );

export const BranchCashPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentBranch } = useBranch();
  const {
    isBusinessLevel,
    selectedBranchId,
    setSelectedBranchId,
    queryBranchId,
    branches,
  } = useBranchFilter();

  const isAllBranches = isBusinessLevel && (!selectedBranchId || selectedBranchId === "all");

  const effectiveBranchId = !isBusinessLevel
    ? currentBranch?._id
    : (selectedBranchId !== "all" ? selectedBranchId : null);

  const {
    currentBranchCash,
    fetchBranchCash,
    fetchStatus,
    error,
    allBranchCash,
    listBranchCash,
    listStatus,
  } = useBranchCash();
  const { activeShift, refetch: refetchActiveShift } = useActiveShift(effectiveBranchId);
  const { openBusinessDay } = useSelector((state) => state.businessDay || {});

  const [activeTab, setActiveTab] = useState("drawers"); // "drawers" | "matrix"
  const [matrixViewMode, setMatrixViewMode] = useState("matrix"); // "matrix" | "chart"
  const [isInitModalOpen, setIsInitModalOpen] = useState(false);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isCashSlipCreateOpen, setIsCashSlipCreateOpen] = useState(false);
  const [incomingConfirmSlip, setIncomingConfirmSlip] = useState(null);

  const {
    pendingIncoming,
    getPendingIncoming,
    confirmCashTransferReceipt,
    confirmReceiptStatus,
  } = useCashTransferSlip();

  useEffect(() => {
    if (isAllBranches) {
      listBranchCash();
    } else if (effectiveBranchId) {
      fetchBranchCash(effectiveBranchId);
      dispatch(getOpenBusinessDay(effectiveBranchId));
      refetchActiveShift?.();
      getPendingIncoming?.({ branchId: effectiveBranchId }).catch(() => {});
    }
  }, [isAllBranches, effectiveBranchId, listBranchCash, fetchBranchCash, dispatch, refetchActiveShift, getPendingIncoming]);

  const {
    activeBranchCash,
    isLoading: singleIsLoading,
    isInitialized: singleIsInitialized,
    hasError: singleHasError,
  } = deriveBranchCashViewState({
    branchId: effectiveBranchId,
    currentBranchCash,
    fetchStatus,
    error,
  });

  // Aggregated multi-branch calculations when at Company level with "All Branches"
  const aggregatedData = useMemo(() => {
    if (!isAllBranches) return null;
    const list = Array.isArray(allBranchCash) ? allBranchCash : [];

    const runningMap = new Map();
    const frozenMap = new Map();
    DENOMINATIONS_CONFIG.forEach(({ note }) => {
      runningMap.set(note, 0);
      frozenMap.set(note, 0);
    });

    let totalRunning = 0;
    let totalFrozen = 0;

    list.forEach((b) => {
      const bRunningDenoms =
        b.denominationBalance?.runningDenominations ||
        b.balance?.runningDenominations ||
        [];
      const bFrozenDenoms =
        b.denominationBalance?.frozenDenominations ||
        b.balance?.frozenDenominations ||
        [];

      let bRunningSum = 0;
      bRunningDenoms.forEach((d) => {
        const val = Number(d.denomination);
        const qty = Number(d.quantity) || Number(d.count) || 0;
        if (runningMap.has(val)) {
          runningMap.set(val, runningMap.get(val) + qty);
        }
        bRunningSum += val * qty;
      });

      let bFrozenSum = 0;
      bFrozenDenoms.forEach((d) => {
        const val = Number(d.denomination);
        const qty = Number(d.quantity) || Number(d.count) || 0;
        if (frozenMap.has(val)) {
          frozenMap.set(val, frozenMap.get(val) + qty);
        }
        bFrozenSum += val * qty;
      });

      const bRunning = typeof b.runningCash === "number"
        ? b.runningCash
        : (typeof b.runningCashTotal === "number" ? b.runningCashTotal : bRunningSum);
      const bFrozen = typeof b.frozenCash === "number"
        ? b.frozenCash
        : (typeof b.frozenCashTotal === "number" ? b.frozenCashTotal : bFrozenSum);

      totalRunning += bRunning;
      totalFrozen += bFrozen;
    });

    const runningDenominations = DENOMINATIONS_CONFIG.map(({ note }) => ({
      denomination: note,
      quantity: runningMap.get(note) || 0,
      total: (runningMap.get(note) || 0) * note,
    }));

    const frozenDenominations = DENOMINATIONS_CONFIG.map(({ note }) => ({
      denomination: note,
      quantity: frozenMap.get(note) || 0,
      total: (frozenMap.get(note) || 0) * note,
    }));

    return {
      runningTotal: totalRunning,
      frozenTotal: totalFrozen,
      totalVault: totalRunning + totalFrozen,
      runningDenominations,
      frozenDenominations,
      isInitialized: list.length > 0 ? list.some((b) => b.isInitialized !== false) : true,
    };
  }, [isAllBranches, allBranchCash]);

  // Denominations lists
  const singleRunningDenominations =
    activeBranchCash?.denominationBalance?.runningDenominations || [];
  const singleFrozenDenominations =
    activeBranchCash?.denominationBalance?.frozenDenominations ||
    activeBranchCash?.balance?.frozenDenominations ||
    [];

  const runningDenominations = isAllBranches
    ? (aggregatedData?.runningDenominations || [])
    : singleRunningDenominations;
  const frozenDenominations = isAllBranches
    ? (aggregatedData?.frozenDenominations || [])
    : singleFrozenDenominations;

  const runningTotal = isAllBranches
    ? (aggregatedData?.runningTotal || 0)
    : sumDenominations(runningDenominations);
  const frozenTotal = isAllBranches
    ? (aggregatedData?.frozenTotal || 0)
    : sumDenominations(frozenDenominations);
  const totalVault = runningTotal + frozenTotal;

  const runningNotesCount = countNotes(runningDenominations);
  const frozenNotesCount = countNotes(frozenDenominations);
  const totalNotesCount = runningNotesCount + frozenNotesCount;

  const runningDenomsCount = runningDenominations.filter(
    (d) => (Number(d.quantity) || Number(d.count) || 0) > 0
  ).length;
  const frozenDenomsCount = frozenDenominations.filter(
    (d) => (Number(d.quantity) || Number(d.count) || 0) > 0
  ).length;

  const isLoading = isAllBranches
    ? listStatus === API_STATUS.LOADING
    : singleIsLoading;

  const isInitialized = isAllBranches
    ? (aggregatedData?.isInitialized ?? true)
    : singleIsInitialized;

  const hasError = isAllBranches
    ? (listStatus === API_STATUS.ERROR && (!allBranchCash || allBranchCash.length === 0))
    : singleHasError;

  // Initialization state is derived safely in deriveBranchCashViewState

  // Real Shift & Business Day Info (No hardcoded dummy fallbacks)
  const effectiveShift = activeShift || openBusinessDay?.currentOpenShift || null;
  const isShiftActive = Boolean(
    effectiveShift &&
      (effectiveShift.status === "open" || effectiveShift.status === undefined)
  );
  const isBusinessDayOpen = Boolean(
    openBusinessDay &&
      (openBusinessDay.status === "open" || openBusinessDay.businessDate)
  );

  const realShiftTitle = useMemo(() => {
    if (!effectiveShift) return null;
    const name = effectiveShift.shiftName?.trim();
    const no = effectiveShift.shiftNo;
    if (name && no) {
      if (name.toLowerCase().includes("shift")) {
        return name;
      }
      return `Shift #${no} • ${name}`;
    }
    if (name) return name;
    if (no) return `Shift #${no}`;
    if (effectiveShift.openPeriod) {
      const period =
        effectiveShift.openPeriod.charAt(0).toUpperCase() +
        effectiveShift.openPeriod.slice(1);
      return `${period} Shift`;
    }
    return "Active Shift";
  }, [effectiveShift]);

  const realShiftSubtext = useMemo(() => {
    if (!effectiveShift) return null;
    const cashier =
      effectiveShift.openedBy?.fullName ||
      effectiveShift.openedBy?.name ||
      effectiveShift.openedBy?.email;
    if (cashier) return `Cashier: ${cashier}`;
    if (effectiveShift.openedAt) {
      try {
        const timeStr = new Date(effectiveShift.openedAt).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        });
        return `Opened at ${timeStr}`;
      } catch {
        // ignore
      }
    }
    return "Active Shift Session";
  }, [effectiveShift]);

  const realBusinessDateDisplay = useMemo(() => {
    if (!openBusinessDay?.businessDate) return null;
    try {
      const d = new Date(openBusinessDay.businessDate);
      return d.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return String(openBusinessDay.businessDate);
    }
  }, [openBusinessDay]);

  const businessDateDisplay = realBusinessDateDisplay || "Today";

  const activeBranchObj = isBusinessLevel
    ? branches.find((b) => String(b._id) === String(effectiveBranchId))
    : currentBranch;
  const branchName = isAllBranches
    ? "All Branches (Company Vault)"
    : (activeBranchObj?.name || currentBranch?.name || "Branch Vault");


  // Denomination Matrix Rows
  const matrixRows = useMemo(() => {
    return DENOMINATIONS_CONFIG.map((d) => {
      const rItem = runningDenominations.find((item) => Number(item.denomination) === d.note);
      const fItem = frozenDenominations.find((item) => Number(item.denomination) === d.note);

      const rCount = rItem ? Number(rItem.quantity ?? rItem.count ?? 0) : 0;
      const rAmount = rCount * d.note;

      const fCount = fItem ? Number(fItem.quantity ?? fItem.count ?? 0) : 0;
      const fAmount = fCount * d.note;

      const totalCount = rCount + fCount;
      const totalAmount = rAmount + fAmount;

      const pct = totalVault > 0 ? ((totalAmount / totalVault) * 100).toFixed(1) : "0.0";

      return {
        ...d,
        rCount,
        rAmount,
        fCount,
        fAmount,
        totalCount,
        totalAmount,
        pct: Number(pct),
      };
    });
  }, [runningDenominations, frozenDenominations, totalVault]);

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans select-none overflow-hidden">
      {/* ── 1. Compact 4-Card Statistics Grid (Directly at Top of Page) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        {/* Card 1: Total Vault */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-info-soft text-info flex items-center justify-center shrink-0">
            <Wallet className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">Total Branch Vault</div>
            <div className="text-xl sm:text-[22px] font-bold font-mono text-text leading-tight tabular-nums">
              {formatCurrency(totalVault)}
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 truncate">
              Running + Frozen Vault
            </div>
          </div>
        </div>

        {/* Card 2: Running Cash Drawer */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
            <Banknote className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">Running Drawer</div>
            <div className="text-xl sm:text-[22px] font-bold font-mono text-primary leading-tight tabular-nums">
              {formatCurrency(runningTotal)}
            </div>
            <div className="text-[10px] text-primary font-mono mt-0.5 truncate">
              {runningDenomsCount} active denominations
            </div>
          </div>
        </div>

        {/* Card 3: Frozen Reserve Vault */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
            <Lock className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">Frozen Reserve</div>
            <div className="text-xl sm:text-[22px] font-bold font-mono text-warning leading-tight tabular-nums">
              {formatCurrency(frozenTotal)}
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 truncate">
              Locked & secured
            </div>
          </div>
        </div>

        {/* Card 4: Shift & Business Day (Live Real Status or Company Overview) */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div
            className={cn(
              "size-9 rounded-lg flex items-center justify-center shrink-0",
              isAllBranches
                ? "bg-primary/10 text-primary"
                : isShiftActive
                ? "bg-primary-soft text-primary"
                : isBusinessDayOpen
                ? "bg-warning-soft text-warning"
                : "bg-surface-alt text-text-muted"
            )}
          >
            {isAllBranches ? (
              <Building2 className="size-4.5 stroke-[1.8]" />
            ) : (
              <Clock className="size-4.5 stroke-[1.8]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11.5px] font-medium text-text-muted truncate flex items-center justify-between gap-1">
              <span>{isAllBranches ? "Consolidated Scope" : "Shift & Business Day"}</span>
              {isAllBranches ? (
                <span className="text-[10px] font-semibold text-primary px-1.5 py-0.2 rounded bg-primary/10 truncate font-mono">
                  {branches.length || (allBranchCash || []).length} Branches
                </span>
              ) : isBusinessDayOpen && realBusinessDateDisplay ? (
                <span className="text-[10px] font-semibold text-primary px-1.5 py-0.2 rounded bg-primary/10 truncate font-mono">
                  {realBusinessDateDisplay}
                </span>
              ) : null}
            </div>
            <div className="text-sm sm:text-base font-bold text-text leading-tight flex items-center gap-1.5 truncate mt-0.5">
              {isAllBranches ? (
                <span>All Company Branches</span>
              ) : (
                <>
                  <span
                    className={cn(
                      "size-2 rounded-full shrink-0",
                      isShiftActive
                        ? "bg-primary animate-pulse"
                        : isBusinessDayOpen
                        ? "bg-warning"
                        : "bg-text-muted/40"
                    )}
                  />
                  <span className="truncate">
                    {isShiftActive
                      ? realShiftTitle
                      : isBusinessDayOpen
                      ? "Shift Closed"
                      : "Business Day Closed"}
                  </span>
                </>
              )}
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 truncate">
              {isAllBranches
                ? `${totalNotesCount} notes in total across all vaults`
                : (isShiftActive
                  ? realShiftSubtext || (realBusinessDateDisplay ? `Day: ${realBusinessDateDisplay}` : "Shift Active")
                  : isBusinessDayOpen
                  ? `Business Day Open${openBusinessDay?.shifts?.length ? ` • ${openBusinessDay.shifts.length} shift${openBusinessDay.shifts.length === 1 ? "" : "s"} today` : " • Ready for shift"}`
                  : "No active business day")}
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Streamlined Toolbar: Navigation Tabs & Actions ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          {/* Branch Filter (Company Level Only) */}
          {isBusinessLevel && (
            <div className="w-[190px] sm:w-[220px] shrink-0">
              <BranchFilterSelect
                value={selectedBranchId}
                onChange={setSelectedBranchId}
                size="md"
                className="w-full"
              />
            </div>
          )}

          {isInitialized ? (
            <div className="flex items-center gap-1 bg-surface-alt/80 p-1 rounded-xl border border-border">
              <button
                type="button"
                onClick={() => setActiveTab("drawers")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "drawers"
                    ? "bg-surface text-primary shadow-2xs border border-border/80"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <Wallet className="size-3.5" />
                Visual Drawers
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("matrix")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "matrix"
                    ? "bg-surface text-primary shadow-2xs border border-border/80"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <TableIcon className="size-3.5" />
                Vault Denomination Matrix
              </button>
            </div>
          ) : (
            <div className="text-xs font-bold text-text-muted">Branch Cash Overview</div>
          )}
        </div>

        {/* Action Buttons Cluster */}
        <div className="flex items-center gap-2 ml-auto">
          {/* Refresh Button */}
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (isAllBranches) {
                listBranchCash();
              } else if (effectiveBranchId) {
                fetchBranchCash(effectiveBranchId);
                dispatch(getOpenBusinessDay(effectiveBranchId));
                refetchActiveShift?.();
                getPendingIncoming?.({ branchId: effectiveBranchId }).catch(() => {});
              }
            }}
            disabled={isLoading}
            startIcon={<RefreshCw className={`size-3.5 ${isLoading ? "animate-spin text-primary" : "text-text-muted"}`} />}
            className="h-9 px-3 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-alt shadow-2xs border-border text-text cursor-pointer"
            title="Refresh Vault Cash"
          >
            Refresh
          </UIButton>

          {/* Initialize Cash button: Only show when NOT initialized and at Branch level (branch context) */}
          {!isInitialized && !isBusinessLevel && (
            <UIButton
              type="button"
              size="sm"
              onClick={() => setIsInitModalOpen(true)}
              startIcon={<Lock className="size-3.5" />}
              className="h-9 px-4 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-primary-contrast shadow-xs cursor-pointer"
            >
              Initialize Cash
            </UIButton>
          )}

          {/* Deposit & Withdraw Buttons: Only shown when initialized, at Branch level, and shift is active */}
          {isInitialized && isShiftActive && !isBusinessLevel && (
            <>
              <UIButton
                type="button"
                size="sm"
                onClick={() => setIsDepositModalOpen(true)}
                disabled={isLoading}
                startIcon={<ArrowDownToLine className="size-3.5" />}
                className="h-9 px-3.5 rounded-xl text-xs font-bold bg-primary hover:bg-primary-hover text-primary-contrast shadow-xs cursor-pointer transition"
              >
                Deposit
              </UIButton>

              <UIButton
                type="button"
                size="sm"
                onClick={() => setIsWithdrawModalOpen(true)}
                disabled={isLoading}
                startIcon={<ArrowUpFromLine className="size-3.5" />}
                className="h-9 px-3.5 rounded-xl text-xs font-bold bg-error hover:bg-error-hover text-error-contrast shadow-xs cursor-pointer transition"
              >
                Withdraw
              </UIButton>
            </>
          )}
        </div>
      </div>

      {/* ── Incoming Pending Branch Cash Transfer Slips Banner ── */}
      {!isAllBranches && pendingIncoming?.count > 0 && (
        <div className="shrink-0 rounded-xl border border-info/30 bg-info-soft/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-7 rounded-lg bg-info/15 text-info flex items-center justify-center shrink-0">
              <ArrowLeftRight className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-text">
                {pendingIncoming.count} Incoming Cash Slip
                {pendingIncoming.count > 1 ? "s" : ""} Waiting in Transit (
                {formatCurrency(pendingIncoming.totalAmount)})
              </span>
              <span className="text-text-muted ml-2 hidden sm:inline">
                {isShiftActive
                  ? "Ready to count and receive into today's Running Drawer."
                  : "Open today's shift first before receiving into Running Drawer."}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isShiftActive && !isBusinessLevel && pendingIncoming?.slips?.[0] && (
              <PermissionGate permission="cash-transfer-slip:update">
                <UIButton
                  type="button"
                  size="xs"
                  variant="primary"
                  startIcon={<CheckCircle2 className="size-3.5" />}
                  onClick={() => setIncomingConfirmSlip(pendingIncoming.slips[0])}
                >
                  Receive First Slip
                </UIButton>
              </PermissionGate>
            )}
            {!isShiftActive && !isBusinessLevel && (
              <UIButton
                type="button"
                size="xs"
                variant="outline"
                onClick={() => navigate(ROUTES.SHIFTS)}
              >
                Open Shift First
              </UIButton>
            )}
            <UIButton
              type="button"
              size="xs"
              variant="outline"
              endIcon={<ExternalLink className="size-3" />}
              onClick={() =>
                navigate(`${ROUTES.CASH_TRANSFER_SLIPS}?direction=incoming`)
              }
            >
              View Slips
            </UIButton>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {isLoading && !activeBranchCash ? (
        activeTab === "drawers" ? (
          /* SKELETON FOR TAB 1: VISUAL DRAWERS */
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch overflow-hidden animate-pulse">
            {/* Card 1 Skeleton: Running Cash Drawer */}
            <div className="lg:col-span-4 bg-surface rounded-xl border border-border p-3.5 sm:p-4 flex flex-col justify-between shadow-2xs space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-xl bg-surface-alt" />
                    <div className="space-y-1.5">
                      <div className="h-4 w-32 bg-surface-alt rounded" />
                      <div className="h-3 w-44 bg-surface-alt rounded" />
                    </div>
                  </div>
                  <div className="h-5 w-14 bg-surface-alt rounded-full" />
                </div>
                <div className="pt-2 space-y-1.5">
                  <div className="h-3 w-20 bg-surface-alt rounded" />
                  <div className="h-7 w-36 bg-surface-alt rounded" />
                </div>
                <div className="flex gap-2">
                  <div className="h-5 w-24 bg-surface-alt rounded-md" />
                  <div className="h-5 w-20 bg-surface-alt rounded-md" />
                </div>
                <div className="space-y-2 pt-2 border-t border-border/50">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex justify-between items-center py-1">
                      <div className="h-5 w-14 bg-surface-alt rounded-md" />
                      <div className="h-4 w-12 bg-surface-alt rounded" />
                      <div className="h-4 w-16 bg-surface-alt rounded" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-border/60">
                <div className="h-8 w-full bg-surface-alt rounded-xl" />
              </div>
            </div>

            {/* Card 2 Skeleton: Frozen Reserve Vault */}
            <div className="lg:col-span-4 bg-surface rounded-xl border border-border p-3.5 sm:p-4 flex flex-col justify-between shadow-2xs space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-xl bg-surface-alt" />
                    <div className="space-y-1.5">
                      <div className="h-4 w-32 bg-surface-alt rounded" />
                      <div className="h-3 w-44 bg-surface-alt rounded" />
                    </div>
                  </div>
                  <div className="h-5 w-14 bg-surface-alt rounded-full" />
                </div>
                <div className="pt-2 space-y-1.5">
                  <div className="h-3 w-20 bg-surface-alt rounded" />
                  <div className="h-7 w-36 bg-surface-alt rounded" />
                </div>
                <div className="flex gap-2">
                  <div className="h-5 w-24 bg-surface-alt rounded-md" />
                  <div className="h-5 w-20 bg-surface-alt rounded-md" />
                </div>
                <div className="space-y-2 pt-2 border-t border-border/50">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex justify-between items-center py-1">
                      <div className="h-5 w-14 bg-surface-alt rounded-md" />
                      <div className="h-4 w-12 bg-surface-alt rounded" />
                      <div className="h-4 w-16 bg-surface-alt rounded" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-border/60">
                <div className="h-8 w-full bg-surface-alt rounded-xl" />
              </div>
            </div>

            {/* Card 3 Skeleton: Combined Summary */}
            <div className="lg:col-span-4 bg-surface rounded-xl border border-border p-3.5 sm:p-4 space-y-3 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-surface-alt" />
                <div className="h-4 w-36 bg-surface-alt rounded" />
              </div>
              <div className="space-y-2 py-2">
                <div className="flex justify-between">
                  <div className="h-3.5 w-32 bg-surface-alt rounded" />
                  <div className="h-3.5 w-20 bg-surface-alt rounded" />
                </div>
                <div className="flex justify-between">
                  <div className="h-3.5 w-32 bg-surface-alt rounded" />
                  <div className="h-3.5 w-20 bg-surface-alt rounded" />
                </div>
              </div>
              <div className="border-t border-border/80 pt-2.5 flex justify-between items-center">
                <div className="h-4 w-28 bg-surface-alt rounded" />
                <div className="h-6 w-28 bg-surface-alt rounded" />
              </div>
              <div className="border-t border-border/80 pt-2.5 space-y-2.5">
                <div className="flex justify-between">
                  <div className="h-3.5 w-24 bg-surface-alt rounded" />
                  <div className="h-3.5 w-16 bg-surface-alt rounded" />
                </div>
                <div className="flex justify-between">
                  <div className="h-3.5 w-24 bg-surface-alt rounded" />
                  <div className="h-3.5 w-28 bg-surface-alt rounded" />
                </div>
                <div className="flex justify-between">
                  <div className="h-3.5 w-20 bg-surface-alt rounded" />
                  <div className="h-3.5 w-24 bg-surface-alt rounded" />
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* SKELETON FOR TAB 2: VAULT DENOMINATION MATRIX */
          <div className="flex-1 min-h-0 bg-surface rounded-xl border border-border shadow-2xs overflow-hidden flex flex-col animate-pulse">
            {/* Header Bar */}
            <div className="shrink-0 px-4 py-2.5 border-b border-border flex items-center justify-between gap-2 bg-surface">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-lg bg-surface-alt" />
                <div className="h-4 w-40 bg-surface-alt rounded" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-7 w-36 bg-surface-alt rounded-lg" />
                <div className="h-7 w-24 bg-surface-alt rounded-lg" />
              </div>
            </div>
            {/* Table */}
            <div className="flex-1 min-h-0 overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-surface-alt/70">
                  <tr className="border-b border-border/80">
                    <th className="py-2.5 px-3 w-28"><div className="h-3.5 w-20 bg-surface-alt rounded" /></th>
                    <th colSpan={2} className="py-2.5 px-3 border-x border-border/60 text-center"><div className="h-3.5 w-32 bg-surface-alt rounded mx-auto" /></th>
                    <th colSpan={2} className="py-2.5 px-3 border-r border-border/60 text-center"><div className="h-3.5 w-32 bg-surface-alt rounded mx-auto" /></th>
                    <th colSpan={2} className="py-2.5 px-3 border-r border-border/60 text-center"><div className="h-3.5 w-20 bg-surface-alt rounded mx-auto" /></th>
                    <th className="py-2.5 px-3 text-left"><div className="h-3.5 w-16 bg-surface-alt rounded" /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="border-b border-border/40">
                      <td className="py-2.5 px-3"><div className="h-5 w-16 bg-surface-alt rounded-md" /></td>
                      <td className="py-2.5 px-3 border-l border-border/40 text-center"><div className="h-4 w-10 bg-surface-alt rounded mx-auto" /></td>
                      <td className="py-2.5 px-3 text-right"><div className="h-4 w-16 bg-surface-alt rounded ml-auto" /></td>
                      <td className="py-2.5 px-3 border-l border-border/40 text-center"><div className="h-4 w-10 bg-surface-alt rounded mx-auto" /></td>
                      <td className="py-2.5 px-3 text-right"><div className="h-4 w-16 bg-surface-alt rounded ml-auto" /></td>
                      <td className="py-2.5 px-3 border-l border-border/40 text-center"><div className="h-4 w-10 bg-surface-alt rounded mx-auto" /></td>
                      <td className="py-2.5 px-3 text-right"><div className="h-4 w-16 bg-surface-alt rounded ml-auto" /></td>
                      <td className="py-2.5 px-3"><div className="h-3 w-16 bg-surface-alt rounded" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : hasError && !activeBranchCash ? (
        <div className="flex-1 min-h-0 flex items-center justify-center p-4">
          <div className="w-full max-w-lg space-y-3">
            <UIAlert
              intent="danger"
              title="Unable to Load Branch Cash"
              description={
                typeof error === "string"
                  ? error
                  : "Failed to load branch cash details. Please try refreshing."
              }
            />
            <div className="flex justify-end">
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (isAllBranches) {
                    listBranchCash();
                  } else if (effectiveBranchId) {
                    fetchBranchCash(effectiveBranchId);
                  }
                }}
                startIcon={<RefreshCw className="size-3.5" />}
                className="rounded-xl text-xs font-semibold cursor-pointer"
              >
                Retry
              </UIButton>
            </div>
          </div>
        </div>
      ) : !isInitialized ? (
        /* ══════════════════════════════════════════════════════════════════
           SCREEN 4: BEFORE-INITIALIZATION SCREEN (Compact)
           ══════════════════════════════════════════════════════════════════ */
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3">
          {/* Center Hero Card */}
          <div className="bg-surface rounded-2xl border border-border py-6 px-6 sm:py-8 sm:px-8 text-center shadow-xs flex flex-col items-center justify-center">
            {/* Cash Box Illustration with coins & warning badge */}
            <div className="relative w-32 h-24 sm:w-36 sm:h-28 mb-3 flex items-center justify-center">
              <svg
                viewBox="0 0 200 160"
                className="w-full h-full drop-shadow-sm"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Soft backdrop blur ellipse */}
                <ellipse cx="100" cy="120" rx="80" ry="24" fill="var(--app-color-surface-alt)" fillOpacity="0.45" />

                {/* Cash drawer back lid */}
                <path
                  d="M48 68 L72 38 L148 38 L124 68 Z"
                  fill="var(--app-color-border)"
                  stroke="var(--app-color-border-strong)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />

                {/* Cash drawer main open box */}
                <path
                  d="M38 70 L136 70 L122 118 L24 118 Z"
                  fill="var(--app-color-surface-alt)"
                  stroke="var(--app-color-border-strong)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M136 70 L174 70 L160 118 L122 118 Z"
                  fill="var(--app-color-border)"
                  stroke="var(--app-color-border-strong)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />

                {/* Drawer front face */}
                <path
                  d="M24 118 L160 118 L152 136 L16 136 Z"
                  fill="var(--app-color-border-strong)"
                  stroke="var(--app-color-text-muted)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Drawer handle */}
                <rect x="76" y="124" width="32" height="4" rx="2" fill="var(--app-color-surface)" />

                {/* Coins Stacks on Left */}
                <ellipse cx="42" cy="112" rx="14" ry="5" fill="var(--app-color-surface-alt)" stroke="var(--app-color-border-strong)" strokeWidth="1.5" />
                <ellipse cx="42" cy="108" rx="14" ry="5" fill="var(--app-color-surface)" stroke="var(--app-color-border-strong)" strokeWidth="1.5" />
                <ellipse cx="42" cy="104" rx="14" ry="5" fill="var(--app-color-surface-alt)" stroke="var(--app-color-border-strong)" strokeWidth="1.5" />
                <ellipse cx="42" cy="100" rx="14" ry="5" fill="var(--app-color-surface)" stroke="var(--app-color-border-strong)" strokeWidth="1.5" />

                <ellipse cx="58" cy="116" rx="12" ry="4.5" fill="var(--app-color-surface-alt)" stroke="var(--app-color-border-strong)" strokeWidth="1.5" />
                <ellipse cx="58" cy="112" rx="12" ry="4.5" fill="var(--app-color-surface)" stroke="var(--app-color-border-strong)" strokeWidth="1.5" />

                {/* Circular warning badge with exclamation mark */}
                <g filter="url(#dropShadow)">
                  <circle cx="140" cy="98" r="24" fill="var(--app-color-primary)" />
                  <circle cx="140" cy="98" r="21" fill="var(--app-color-primary)" stroke="var(--app-color-primary-contrast)" strokeWidth="2.5" />
                  <path
                    d="M140 86 L140 98"
                    stroke="var(--app-color-primary-contrast)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <circle cx="140" cy="106" r="2.2" fill="var(--app-color-primary-contrast)" />
                </g>

                <defs>
                  <filter id="dropShadow" x="110" y="70" width="60" height="60" filterUnits="userSpaceOnUse">
                    <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.15" />
                  </filter>
                </defs>
              </svg>
            </div>

            <h2 className="text-lg sm:text-xl font-black text-text tracking-tight mb-1.5">
              Branch Cash Not Initialized
            </h2>

            <div className="max-w-lg text-xs text-text-muted space-y-1 leading-relaxed mb-4">
              <p>Branch cash has not been initialized for this branch yet.</p>
              <p>
                Set the initial cash balance (opening denominations) before starting cashier operations, sales, or deposits.
              </p>
            </div>

            {!isBusinessLevel ? (
              <UIButton
                type="button"
                onClick={() => setIsInitModalOpen(true)}
                startIcon={<Coins className="size-4" />}
                className="px-6 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-bold shadow-xs cursor-pointer"
              >
                Initialize Branch Cash
              </UIButton>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-warning-soft border border-warning/20 text-warning text-xs font-semibold">
                <span>Switch to Branch mode to initialize opening vault cash for this branch</span>
              </div>
            )}
          </div>

          {/* 4 Bottom Benefit Feature Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Feature 1 */}
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Tag className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">Set Opening Balance</div>
                <p className="text-[11px] text-text-muted leading-snug">
                  Enter denomination-wise opening cash available in branch.
                </p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Shield className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">Enable Cash Operations</div>
                <p className="text-[11px] text-text-muted leading-snug">
                  Process POS sales, drawer exchanges, deposits & withdrawals.
                </p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <BarChart3 className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">Track Cash Accuracy</div>
                <p className="text-[11px] text-text-muted leading-snug">
                  Maintain accurate records with note-level breakdown.
                </p>
              </div>
            </div>

            {/* Feature 4 */}
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-warning-soft text-warning flex items-center justify-center shrink-0">
                <Lock className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">Secure & Controlled</div>
                <p className="text-[11px] text-text-muted leading-snug">
                  Ensure strict compliance with full shift audit trail.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === "drawers" ? (
        /* ══════════════════════════════════════════════════════════════════
           SCREEN 1 - TAB 1: VISUAL DRAWERS (Image 1 - Top)
           ══════════════════════════════════════════════════════════════════ */
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch overflow-hidden">
          {/* ── CARD 1: Running Cash Drawer (4 Cols) ── */}
          <div className="lg:col-span-4 bg-surface rounded-xl border border-border p-3.5 sm:p-4 flex flex-col justify-between shadow-2xs overflow-y-auto">
            <div className="space-y-3">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-primary text-primary-contrast flex items-center justify-center shadow-2xs shrink-0">
                    <Banknote className="size-4.5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-text">Running Cash Drawer</h3>
                    <p className="text-[10px] sm:text-[11px] text-text-muted">Used for daily transactions (POS, sales, etc.)</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-soft text-primary shrink-0">
                  Active
                </span>
              </div>

              {/* Balance */}
              <div>
                <div className="text-[10px] sm:text-[11px] font-medium text-text-muted">Current Balance</div>
                <div className="text-xl sm:text-2xl font-black font-mono text-primary">
                  {formatCurrency(runningTotal)}
                </div>
              </div>

              {/* Metrics: Denominations & Total Notes */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-surface-alt/70 border border-border/80 rounded-xl p-2.5 flex items-center gap-2">
                  <Wallet className="size-3.5 text-text-muted shrink-0" />
                  <div>
                    <div className="text-[10px] text-text-muted">Denominations</div>
                    <div className="text-xs font-black font-mono text-text">
                      {runningDenomsCount} / 9
                    </div>
                  </div>
                </div>
                <div className="bg-surface-alt/70 border border-border/80 rounded-xl p-2.5 flex items-center gap-2">
                  <Coins className="size-3.5 text-text-muted shrink-0" />
                  <div>
                    <div className="text-[10px] text-text-muted">Total Notes/Coins</div>
                    <div className="text-xs font-black font-mono text-text">
                      {runningNotesCount}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions: Only show when shift is active and at Branch level */}
            {isShiftActive && !isBusinessLevel && (
              <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-border/60 mt-3">
                <UIButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsDepositModalOpen(true)}
                  startIcon={<ArrowDownToLine className="size-3.5 text-primary" />}
                  className="w-full rounded-xl text-xs font-bold border-primary/25 text-primary hover:bg-primary-soft cursor-pointer"
                >
                  Deposit Cash
                </UIButton>
                <UIButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsWithdrawModalOpen(true)}
                  startIcon={<ArrowUpFromLine className="size-3.5 text-error" />}
                  className="w-full rounded-xl text-xs font-bold border-error/25 text-error hover:bg-error-soft cursor-pointer"
                >
                  Withdraw Cash
                </UIButton>
              </div>
            )}
          </div>

          {/* ── CARD 2: Frozen Reserve Vault (4 Cols) ── */}
          <div className="lg:col-span-4 bg-surface rounded-xl border border-border p-3.5 sm:p-4 flex flex-col justify-between shadow-2xs overflow-y-auto">
            <div className="space-y-3">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-warning text-warning-contrast flex items-center justify-center shadow-2xs shrink-0">
                    <Lock className="size-4.5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-text">Frozen Reserve Vault</h3>
                    <p className="text-[10px] sm:text-[11px] text-text-muted">Reserved cash for security and future use</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-warning-soft text-warning shrink-0">
                  Locked
                </span>
              </div>

              {/* Balance */}
              <div>
                <div className="text-[10px] sm:text-[11px] font-medium text-text-muted">Current Balance</div>
                <div className="text-xl sm:text-2xl font-black font-mono text-warning">
                  {formatCurrency(frozenTotal)}
                </div>
              </div>

              {/* Metrics: Denominations & Total Notes */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-surface-alt/70 border border-border/80 rounded-xl p-2.5 flex items-center gap-2">
                  <Wallet className="size-3.5 text-text-muted shrink-0" />
                  <div>
                    <div className="text-[10px] text-text-muted">Denominations</div>
                    <div className="text-xs font-black font-mono text-text">
                      {frozenDenomsCount} / 9
                    </div>
                  </div>
                </div>
                <div className="bg-surface-alt/70 border border-border/80 rounded-xl p-2.5 flex items-center gap-2">
                  <Coins className="size-3.5 text-text-muted shrink-0" />
                  <div>
                    <div className="text-[10px] text-text-muted">Total Notes/Coins</div>
                    <div className="text-xs font-black font-mono text-text">
                      {frozenNotesCount}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action */}
            <div className={cn("pt-3 border-t border-border/60 mt-3 grid gap-2", !isAllBranches && frozenTotal > 0 ? "grid-cols-2" : "grid-cols-1")}>
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("matrix")}
                startIcon={<Lock className="size-3.5 text-warning" />}
                className="w-full rounded-xl text-xs font-bold border-warning/25 text-warning hover:bg-warning-soft cursor-pointer"
              >
                View Vault Details
              </UIButton>
              {!isAllBranches && frozenTotal > 0 && (
                <PermissionGate permission="cash-transfer-slip:create">
                  <UIButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsCashSlipCreateOpen(true)}
                    startIcon={<ArrowLeftRight className="size-3.5 text-primary" />}
                    className="w-full rounded-xl text-xs font-bold border-primary/25 text-primary hover:bg-primary-soft cursor-pointer"
                  >
                    Transfer Cash
                  </UIButton>
                </PermissionGate>
              )}
            </div>
          </div>

          {/* ── CARD 3: Combined Summary (4 Cols) ── */}
          <div className="lg:col-span-4 bg-surface rounded-xl border border-border p-3.5 sm:p-4 space-y-3 shadow-2xs overflow-y-auto">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Layers className="size-4.5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-text">Combined Summary</h3>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Running Cash (Drawer)</span>
                <span className="font-mono font-bold text-text">{formatCurrency(runningTotal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Frozen Cash (Vault)</span>
                <span className="font-mono font-bold text-text">{formatCurrency(frozenTotal)}</span>
              </div>
            </div>

            <div className="border-t border-border/80 pt-2.5 flex items-center justify-between">
              <span className="text-xs font-bold text-text">Total Branch Cash</span>
              <span className="text-base sm:text-lg font-black font-mono text-primary">
                {formatCurrency(totalVault)}
              </span>
            </div>

            <div className="border-t border-border/80 pt-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Shift Status</span>
                <span className="font-semibold text-text flex items-center gap-1.5">
                  <span className={`size-2 rounded-full ${isShiftActive ? "bg-primary" : "bg-text-muted/40"}`} />
                  {isShiftActive ? "Active" : "Closed"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Business Day</span>
                <div className="flex items-center gap-1.5 font-semibold text-text">
                  <span>{businessDateDisplay}</span>
                  <span className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full",
                    isBusinessDayOpen
                      ? "bg-primary-soft text-primary"
                      : "bg-surface-alt text-text-muted"
                  )}>
                    {isBusinessDayOpen ? "Open" : "Closed"}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Branch</span>
                <span className="font-semibold text-text truncate max-w-[160px]">{branchName}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ══════════════════════════════════════════════════════════════════
           SCREEN 1 - TAB 2: VAULT DENOMINATION MATRIX (Image 1 - Bottom)
           ══════════════════════════════════════════════════════════════════ */
        <div className="flex-1 min-h-0 bg-surface rounded-xl border border-border overflow-hidden shadow-2xs flex flex-col">
          {/* Header Bar */}
          <div className="shrink-0 px-4 py-2.5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface">
            <div className="flex items-center gap-2">
              <div className="size-7 rounded-lg bg-surface-alt text-text-muted flex items-center justify-center shrink-0">
                <Lock className="size-3.5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-text">Denomination Breakdown</h3>
            </div>

            {/* Toggle Buttons: Denomination Matrix vs Chart View */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMatrixViewMode("matrix")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  matrixViewMode === "matrix"
                    ? "bg-primary text-primary-contrast shadow-2xs"
                    : "bg-surface-alt text-text-muted hover:text-text border border-border"
                }`}
              >
                <TableIcon className="size-3.5" />
                Denomination Matrix
              </button>
              <button
                type="button"
                onClick={() => setMatrixViewMode("chart")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  matrixViewMode === "chart"
                    ? "bg-primary text-primary-contrast shadow-2xs"
                    : "bg-surface-alt text-text-muted hover:text-text border border-border"
                }`}
              >
                <BarChart2 className="size-3.5" />
                Chart View
              </button>
            </div>
          </div>

          {matrixViewMode === "matrix" ? (
            /* Table View */
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-2xs">
                  {/* Super Header */}
                  <tr className="border-b border-border/80 text-[11px] font-bold text-text">
                    <th className="py-2 px-3 bg-surface-alt/60">Denomination</th>
                    <th colSpan={2} className="py-2 px-3 text-center bg-primary-soft text-primary border-x border-border/60">
                      Running Cash Drawer
                    </th>
                    <th colSpan={2} className="py-2 px-3 text-center bg-warning-soft text-warning border-r border-border/60">
                      Frozen Reserve Vault
                    </th>
                    <th colSpan={2} className="py-2 px-3 text-center bg-primary-soft text-primary border-r border-border/60">
                      Total
                    </th>
                    <th className="py-2 px-3 bg-surface-alt/60 text-left">% of Total</th>
                  </tr>
                  {/* Sub Header */}
                  <tr className="border-b border-border text-[10px] font-bold text-text-muted uppercase tracking-wider bg-surface-alt/40">
                    <th className="py-1.5 px-3"></th>
                    <th className="py-1.5 px-2.5 text-center border-l border-border/60">Count</th>
                    <th className="py-1.5 px-3 text-right">Amount</th>
                    <th className="py-1.5 px-2.5 text-center border-l border-border/60">Count</th>
                    <th className="py-1.5 px-3 text-right">Amount</th>
                    <th className="py-1.5 px-2.5 text-center border-l border-border/60">Count</th>
                    <th className="py-1.5 px-3 text-right">Amount</th>
                    <th className="py-1.5 px-3 border-l border-border/60"></th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border/50">
                  {matrixRows.map((row) => (
                    <tr key={row.note} className="hover:bg-surface-alt/30 transition">
                      {/* Denomination badge */}
                      <td className="py-2 px-3 font-bold text-text">
                        <div className="flex items-center gap-2">
                          <span className={`size-5 rounded flex items-center justify-center text-[9px] font-bold border ${row.color}`}>
                            {row.icon}
                          </span>
                          <span>{row.label}</span>
                        </div>
                      </td>

                      {/* Running Count */}
                      <td className="py-2 px-2.5 text-center font-mono font-semibold text-text border-l border-border/40">
                        {row.rCount}
                      </td>
                      {/* Running Amount */}
                      <td className="py-2 px-3 text-right font-mono font-semibold text-text">
                        {formatCurrency(row.rAmount)}
                      </td>

                      {/* Frozen Count */}
                      <td className="py-2 px-2.5 text-center font-mono font-semibold text-text border-l border-border/40">
                        {row.fCount}
                      </td>
                      {/* Frozen Amount */}
                      <td className="py-2 px-3 text-right font-mono font-semibold text-text">
                        {formatCurrency(row.fAmount)}
                      </td>

                      {/* Total Count */}
                      <td className="py-2 px-2.5 text-center font-mono font-bold text-text border-l border-border/40">
                        {row.totalCount}
                      </td>
                      {/* Total Amount */}
                      <td className="py-2 px-3 text-right font-mono font-bold text-text">
                        {formatCurrency(row.totalAmount)}
                      </td>

                      {/* % of Total & Progress Bar */}
                      <td className="py-2 px-3 border-l border-border/40 min-w-[180px]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 text-right font-mono font-semibold text-text-muted">
                            {row.pct.toFixed(1)}%
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-surface-alt overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>

                {/* Footer Totals Row */}
                <tfoot className="sticky bottom-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-2xs border-t-2 border-border">
                  <tr className="font-bold text-xs">
                    <td className="py-2.5 px-3 font-black text-text">Total</td>
                    {/* Running Totals */}
                    <td className="py-2.5 px-2.5 text-center font-mono font-black text-primary border-l border-border/40 bg-primary-soft">
                      {runningNotesCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-primary bg-primary-soft">
                      {formatCurrency(runningTotal)}
                    </td>

                    {/* Frozen Totals */}
                    <td className="py-2.5 px-2.5 text-center font-mono font-black text-warning border-l border-border/40 bg-warning-soft">
                      {frozenNotesCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-warning bg-warning-soft">
                      {formatCurrency(frozenTotal)}
                    </td>

                    {/* Grand Totals */}
                    <td className="py-2.5 px-2.5 text-center font-mono font-black text-primary border-l border-border/40 bg-primary-soft">
                      {totalNotesCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-primary bg-primary-soft">
                      {formatCurrency(totalVault)}
                    </td>

                    {/* 100% Bar */}
                    <td className="py-2.5 px-3 border-l border-border/40">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 text-right font-mono font-black text-text">
                          {totalVault > 0 ? "100%" : "0%"}
                        </span>
                        <div
                          className={cn(
                            "flex-1 h-2 rounded-full",
                            totalVault > 0 ? "bg-primary" : "bg-surface-alt"
                          )}
                        />
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            /* Chart View */
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
              <div className="text-xs font-semibold text-text-muted mb-1">
                Denomination Value Distribution (Running vs Frozen Reserve)
              </div>
              <div className="space-y-2.5">
                {matrixRows.map((row) => (
                  <div key={row.note} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-text">{row.label}</span>
                      <span className="font-mono text-text-muted">
                        {formatCurrency(row.totalAmount)} ({row.pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-3.5 rounded-lg bg-surface-alt overflow-hidden flex">
                      <div
                        className="bg-primary h-full transition-all duration-300"
                        style={{
                          width: `${totalVault > 0 ? (row.rAmount / totalVault) * 100 : 0}%`,
                        }}
                        title={`Running: ${formatCurrency(row.rAmount)}`}
                      />
                      <div
                        className="bg-warning h-full transition-all duration-300"
                        style={{
                          width: `${totalVault > 0 ? (row.fAmount / totalVault) * 100 : 0}%`,
                        }}
                        title={`Frozen: ${formatCurrency(row.fAmount)}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Dialog Modals ── */}
      <InitializeBranchCashModal
        isOpen={isInitModalOpen}
        onClose={() => {
          setIsInitModalOpen(false);
          if (currentBranch?._id) fetchBranchCash(currentBranch._id);
        }}
      />
      <DepositModal
        isOpen={isDepositModalOpen}
        onClose={() => {
          setIsDepositModalOpen(false);
          if (currentBranch?._id) fetchBranchCash(currentBranch._id);
        }}
      />
      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => {
          setIsWithdrawModalOpen(false);
          if (currentBranch?._id) fetchBranchCash(currentBranch._id);
        }}
      />
      <CreateCashTransferSlipDialog
        isOpen={isCashSlipCreateOpen}
        onClose={() => setIsCashSlipCreateOpen(false)}
        defaultFromBranchId={effectiveBranchId}
        onSuccess={() => {
          if (effectiveBranchId) fetchBranchCash(effectiveBranchId);
        }}
      />
      <ConfirmReceiptModal
        isOpen={Boolean(incomingConfirmSlip)}
        onClose={() => setIncomingConfirmSlip(null)}
        slip={incomingConfirmSlip}
        isLoading={confirmReceiptStatus === API_STATUS.LOADING}
        onConfirm={async (payload) => {
          if (!incomingConfirmSlip?._id) return;
          try {
            await confirmCashTransferReceipt(incomingConfirmSlip._id, payload);
            uiToast.success(
              "Cash Received",
              "Cash slip added into active shift Running Drawer.",
            );
            setIncomingConfirmSlip(null);
            if (effectiveBranchId) {
              fetchBranchCash(effectiveBranchId);
              getPendingIncoming?.({ branchId: effectiveBranchId }).catch(() => {});
              refetchActiveShift?.();
            }
          } catch (err) {
            uiToast.error(
              "Confirmation Failed",
              typeof err === "string" ? err : err?.message,
            );
          }
        }}
      />
    </div>
  );
};

export default BranchCashPage;
