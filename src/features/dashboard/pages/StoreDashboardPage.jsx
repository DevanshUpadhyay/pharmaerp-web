// src/features/dashboard/pages/StoreDashboardPage.jsx

import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import {
  ShoppingCart,
  Receipt,
  RotateCcw,
  Truck,
  Wallet,
  Clock,
  ArrowRight,
  Lock,
  User,
  UserPlus,
  Zap,
  Building2,
} from "lucide-react";

import { ROUTES } from "@/constants";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import { useActiveShift } from "@/features/operations/shifts/hooks/useActiveShift";
import { fetchBranchCash } from "@/features/finance/treasury/cash-management/branch-cash/store/branchCashThunk";
import branchCashService from "@/features/finance/treasury/cash-management/branch-cash/services/branchCashService";
import {
  selectRunningCash,
  selectFrozenCash,
  selectCurrentBranchCash,
  selectAllBranchCash,
} from "@/features/finance/treasury/cash-management/branch-cash/store/branchCashSelector";
import invoiceService from "@/features/sales/services/invoiceService";
import {
  CreateShiftDialog,
  CloseShiftDialog,
} from "@/features/operations/shifts/components";
import CustomerDialog from "@/features/parties/customers/components/CustomerDialog";

import { useBranchDashboardData } from "../hooks";
import {
  BranchDashboardHeader,
  BranchKpiGrid,
  BranchSalesTrendCard,
  BranchPaymentBreakdownCard,
  BranchCurrentShiftCard,
  BranchLowStockCard,
  BranchNearExpiryCard,
  BranchPurchaseReceiptsCard,
  BranchRecentSalesCard,
  BranchInterBranchTransfersCard,
} from "../components/branch";

const formatINR = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const sumDenoms = (denominations = []) =>
  (Array.isArray(denominations) ? denominations : []).reduce(
    (s, d) =>
      s +
      (Number(d.denomination) || 0) *
        (Number(d.quantity) || Number(d.count) || 0),
    0,
  );

const resolveCashFromObject = (obj) => {
  if (!obj) return null;
  const runningDenoms =
    obj.denominationBalance?.runningDenominations ||
    obj.balance?.runningDenominations ||
    [];
  const frozenDenoms =
    obj.denominationBalance?.frozenDenominations ||
    obj.balance?.frozenDenominations ||
    [];

  const runningSum = sumDenoms(runningDenoms);
  const frozenSum = sumDenoms(frozenDenoms);

  const running =
    runningSum > 0
      ? runningSum
      : typeof obj.denominationBalance?.runningTotal === "number"
        ? obj.denominationBalance.runningTotal
        : typeof obj.balance?.runningTotal === "number"
          ? obj.balance.runningTotal
          : typeof obj.runningCash === "number"
            ? obj.runningCash
            : typeof obj.runningTotal === "number"
              ? obj.runningTotal
              : typeof obj.runningCashTotal === "number"
                ? obj.runningCashTotal
                : 0;

  const frozen =
    frozenSum > 0
      ? frozenSum
      : typeof obj.denominationBalance?.frozenTotal === "number"
        ? obj.denominationBalance.frozenTotal
        : typeof obj.balance?.frozenTotal === "number"
          ? obj.balance.frozenTotal
          : typeof obj.frozenCash === "number"
            ? obj.frozenCash
            : typeof obj.frozenTotal === "number"
              ? obj.frozenTotal
              : typeof obj.frozenCashTotal === "number"
                ? obj.frozenCashTotal
                : 0;

  const total =
    running + frozen > 0
      ? running + frozen
      : typeof obj.totalVault === "number"
        ? obj.totalVault
        : typeof obj.totalCash === "number"
          ? obj.totalCash
          : 0;

  return { running, frozen, total };
};

export const StoreDashboardPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { switchToBusiness, canAscendToBusiness } = useNavigationPipeline();
  const { currentBranch } = useBranch();
  const branchId = currentBranch?._id || currentBranch?.id || null;

  const [selectedDate, setSelectedDate] = useState("Today");
  const {
    data,
    isLoading: isDashboardLoading,
    refresh: refreshDashboard,
  } = useBranchDashboardData(selectedDate);

  const { activeShift, refetch: refetchShift } = useActiveShift(branchId);
  const reduxRunningCash = useSelector(selectRunningCash);
  const reduxFrozenCash = useSelector(selectFrozenCash);
  const currentBranchCash = useSelector(selectCurrentBranchCash);
  const allBranchCash = useSelector(selectAllBranchCash);

  const [liveBranchCash, setLiveBranchCash] = useState(null);
  const [salesSummary, setSalesSummary] = useState({
    totalSales: 0,
    totalInvoices: 0,
    cashSales: 0,
    upiSales: 0,
    isLoaded: false,
  });

  const [isCreateShiftOpen, setIsCreateShiftOpen] = useState(false);
  const [isCloseShiftOpen, setIsCloseShiftOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

  const fetchLiveOperationalStats = useCallback(async () => {
    if (!branchId) return;
    refetchShift();
    dispatch(fetchBranchCash(branchId));

    branchCashService
      .getBranchCash(branchId)
      .then((res) => {
        const payload = res?.data?.data ?? res?.data;
        if (payload) setLiveBranchCash(payload);
      })
      .catch(() => null);

    try {
      const now = new Date();
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
        0,
      ).toISOString();
      const end = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      ).toISOString();

      const res = await invoiceService.getAllCustomerSales({
        branchId,
        startDate: start,
        endDate: end,
        limit: 1,
      });

      const resData = res.data?.data || {};
      const summary = resData.summary || {};
      const totalCount =
        resData.meta?.total ??
        (Array.isArray(resData.data) ? resData.data.length : 0);

      setSalesSummary({
        totalSales: Number(summary.totalAmount || 0),
        totalInvoices: Number(summary.totalInvoices ?? totalCount ?? 0),
        cashSales: Number(summary.cashAmount || 0),
        upiSales: Number(summary.upiAmount || 0),
        isLoaded: true,
      });
    } catch {
      setSalesSummary((prev) => ({ ...prev, isLoaded: true }));
    }
  }, [branchId, dispatch, refetchShift]);

  useEffect(() => {
    fetchLiveOperationalStats();
  }, [fetchLiveOperationalStats]);

  const handleRefresh = useCallback(() => {
    refreshDashboard();
    fetchLiveOperationalStats();
  }, [refreshDashboard, fetchLiveOperationalStats]);

  const isShiftOpen = Boolean(
    activeShift && activeShift.status === "open",
  );
  const isShiftClosing = Boolean(
    activeShift && activeShift.status === "closing",
  );

  // Hotkeys for rapid retail pharmacy counter flow (Alt+N/M/R/P/S)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!e.altKey) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || e.target?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "n") {
        e.preventDefault();
        navigate(ROUTES.SALES);
      } else if (key === "m") {
        e.preventDefault();
        navigate(ROUTES.BILLING);
      } else if (key === "r") {
        e.preventDefault();
        navigate(ROUTES.SALES_RETURNS);
      } else if (key === "p") {
        e.preventDefault();
        navigate(ROUTES.PURCHASES);
      } else if (key === "s") {
        e.preventDefault();
        if (isShiftOpen) {
          setIsCloseShiftOpen(true);
        } else {
          setIsCreateShiftOpen(true);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate, isShiftOpen]);

  const shiftTitle = useMemo(() => {
    if (!activeShift) return "No Active Shift";
    if (activeShift.shiftName?.trim()) return activeShift.shiftName.trim();
    if (activeShift.shiftNo) return `Shift #${activeShift.shiftNo}`;
    return "Active Counter Shift";
  }, [activeShift]);

  const cashierName =
    activeShift?.cashierName || activeShift?.openedBy?.fullName || "Counter Live";

  const cashMetrics = useMemo(() => {
    const fromLive = resolveCashFromObject(liveBranchCash);
    if (fromLive && (fromLive.total > 0 || fromLive.running > 0)) {
      return fromLive;
    }
    const fromCurrent = resolveCashFromObject(currentBranchCash);
    if (fromCurrent && (fromCurrent.total > 0 || fromCurrent.running > 0)) {
      return fromCurrent;
    }
    if (Array.isArray(allBranchCash) && branchId) {
      const matched = allBranchCash.find(
        (b) => String(b.branchId?._id || b.branchId || "") === String(branchId),
      );
      const fromAll = resolveCashFromObject(matched);
      if (fromAll && (fromAll.total > 0 || fromAll.running > 0)) {
        return fromAll;
      }
    }
    if (reduxRunningCash > 0 || reduxFrozenCash > 0) {
      return {
        running: reduxRunningCash,
        frozen: reduxFrozenCash,
        total: reduxRunningCash + reduxFrozenCash,
      };
    }
    if (activeShift?.openingFloat) {
      const floatAmt = Number(activeShift.openingFloat || 0) + Number(salesSummary.cashSales || 0);
      return { running: floatAmt, frozen: 0, total: floatAmt };
    }
    return { running: 0, frozen: 0, total: 0 };
  }, [
    liveBranchCash,
    currentBranchCash,
    allBranchCash,
    branchId,
    reduxRunningCash,
    reduxFrozenCash,
    activeShift,
    salesSummary.cashSales,
  ]);

  const tillCashBalance =
    cashMetrics.running > 0
      ? cashMetrics.running
      : cashMetrics.total > 0
        ? cashMetrics.total
        : 0;

  const COUNTER_CARDS = useMemo(
    () => [
      {
        id: "pos-billing",
        title: "POS Counter Billing",
        subtitle: "Instant retail checkout",
        icon: ShoppingCart,
        hotkey: "Alt + N",
        path: ROUTES.SALES,
        isPrimary: true,
        accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
      },
      {
        id: "sale-invoices",
        title: "Sale Invoices",
        subtitle: "Receipts & credit dues",
        icon: Receipt,
        hotkey: "Alt + M",
        path: ROUTES.BILLING,
        accent: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25",
      },
      {
        id: "sales-returns",
        title: "Returns & Refunds",
        subtitle: "Medicine returns & CN",
        icon: RotateCcw,
        hotkey: "Alt + R",
        path: ROUTES.SALES_RETURNS,
        accent: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25",
      },
      {
        id: "purchases",
        title: "Purchase Inward",
        subtitle: "Distributor bills & GRN",
        icon: Truck,
        hotkey: "Alt + P",
        path: ROUTES.PURCHASES,
        accent: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
      },
    ],
    [],
  );

  return (
    <section className="min-h-[100dvh] w-full bg-bg px-3 sm:px-5 py-4 font-sans text-text dashboard-no-scrollbar">
      <div className="max-w-[1600px] mx-auto space-y-3.5">
        {/* 1. Store Header with Today/Yesterday + Switch to Business HQ */}
        <div className="flex flex-col gap-2">
          <BranchDashboardHeader
            branchInfo={
              data?.branchInfo || {
                branchName: currentBranch?.name,
                branchCode: currentBranch?.code,
                isShiftActive: isShiftOpen,
                shiftName: shiftTitle,
              }
            }
            selectedDate={selectedDate}
            onDateSelect={setSelectedDate}
            onRefresh={handleRefresh}
            isLoading={isDashboardLoading}
          />
        </div>

        {/* 2. Live Shift & Counter Command Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-xl bg-surface border border-border/90 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
              {isShiftOpen ? (
                <Clock className="size-4.5" />
              ) : (
                <Lock className="size-4.5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-text flex items-center gap-1.5">
                  <User className="size-3.5 text-text-muted" />
                  {cashierName}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isShiftOpen
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : isShiftClosing
                        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        : "bg-surface-alt text-text-muted"
                  }`}
                >
                  {isShiftOpen
                    ? `${shiftTitle} • LIVE`
                    : isShiftClosing
                      ? "SHIFT CLOSING"
                      : "SHIFT NOT OPEN"}
                </span>
                <span className="text-xs font-mono font-semibold text-text bg-surface-alt px-2 py-0.5 rounded border border-border/70">
                  Till Cash: {formatINR(tillCashBalance)}
                </span>
              </div>
              <p className="text-[11px] text-text-muted mt-0.5 truncate">
                {isShiftOpen
                  ? `Today's Counter: ${salesSummary.totalInvoices} bills (${formatINR(salesSummary.totalSales)}) • Float: ${formatINR(activeShift?.openingFloat || 0)}`
                  : "Start a cashier shift (Alt + S) to record counter billing and track drawer cash."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate(ROUTES.SALES)}
              className="h-8.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer"
            >
              <ShoppingCart className="size-3.5" />
              <span>Open POS Counter</span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-mono leading-none">
                Alt+N
              </kbd>
            </button>

            <button
              type="button"
              onClick={() =>
                isShiftOpen ? setIsCloseShiftOpen(true) : setIsCreateShiftOpen(true)
              }
              className="h-8.5 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span>{isShiftOpen ? "Close Shift" : "Start Shift"}</span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.2 rounded bg-black/20 text-[10px] font-mono leading-none">
                Alt+S
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsCustomerModalOpen(true)}
              className="h-8.5 px-2.5 rounded-lg bg-surface-alt hover:bg-surface-hover border border-border text-xs font-medium text-text flex items-center gap-1.5 transition-all cursor-pointer"
              title="Register Customer"
            >
              <UserPlus className="size-3.5 text-text-muted" />
              <span className="hidden sm:inline">New Customer</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(ROUTES.BRANCH_CASH)}
              className="h-8.5 px-2.5 rounded-lg bg-surface-alt hover:bg-surface-hover border border-border text-xs font-medium text-text flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Wallet className="size-3.5 text-text-muted" />
              <span className="hidden md:inline">Till Cash</span>
            </button>

            {canAscendToBusiness && (
              <button
                type="button"
                onClick={() => switchToBusiness()}
                className="h-8.5 px-2.5 rounded-lg bg-surface border border-border hover:border-primary/50 text-xs font-semibold text-text-muted hover:text-primary flex items-center gap-1.5 transition-all cursor-pointer"
                title="Switch back to Business Head Office"
              >
                <Building2 className="size-3.5" />
                <span className="hidden xl:inline">Business HQ</span>
              </button>
            )}
          </div>
        </div>

        {/* 3. 4-Card Counter Operations Launchpad */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {COUNTER_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => navigate(card.path)}
                className={`group flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface border text-left transition-all cursor-pointer shadow-2xs hover:shadow-sm active:scale-[0.99] ${
                  card.isPrimary
                    ? "border-emerald-500/40 hover:border-emerald-500/80 bg-gradient-to-br from-emerald-500/[0.04] to-transparent"
                    : "border-border/90 hover:border-primary/50"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`size-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.accent}`}
                  >
                    <Icon className="size-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-text group-hover:text-primary truncate transition-colors">
                        {card.title}
                      </span>
                      {card.isPrimary && (
                        <Zap className="size-3 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <span className="text-[11px] text-text-muted block truncate">
                      {card.subtitle}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <kbd className="px-1.5 py-0.5 rounded bg-surface-alt border border-border text-[10px] font-mono text-text-muted">
                    {card.hotkey}
                  </kbd>
                  <ArrowRight className="size-3.5 text-text-muted group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>

        {/* 4. Store Analytics & Inventory Alerts */}
        <BranchKpiGrid kpis={data?.kpis} isLoading={isDashboardLoading} />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3.5 items-start">
          <div className="md:col-span-2 lg:col-span-5 flex flex-col min-w-0">
            <BranchSalesTrendCard
              salesTrend={data?.salesTrend}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
          <div className="md:col-span-1 lg:col-span-4 flex flex-col min-w-0">
            <BranchPaymentBreakdownCard
              paymentData={data?.paymentBreakdown}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
          <div className="md:col-span-1 lg:col-span-3 flex flex-col min-w-0">
            <BranchCurrentShiftCard
              shiftData={data?.currentShift}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-start">
          <div className="flex flex-col min-w-0">
            <BranchLowStockCard
              items={data?.lowStockItems}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
          <div className="flex flex-col min-w-0">
            <BranchNearExpiryCard
              items={data?.nearExpiryItems}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
          <div className="flex flex-col min-w-0">
            <BranchPurchaseReceiptsCard
              receipts={data?.recentPurchases}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
          <div className="flex flex-col min-w-0">
            <BranchRecentSalesCard
              sales={data?.recentSales}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
          <div className="flex flex-col min-w-0">
            <BranchInterBranchTransfersCard
              transfers={data?.interBranchTransfers}
              className="h-fit"
              isLoading={isDashboardLoading}
            />
          </div>
        </div>
      </div>

      {/* Operational Dialogs */}
      <CreateShiftDialog
        isOpen={isCreateShiftOpen}
        onClose={() => {
          setIsCreateShiftOpen(false);
          handleRefresh();
        }}
      />

      {activeShift && (
        <CloseShiftDialog
          isOpen={isCloseShiftOpen}
          shift={activeShift}
          onClose={() => {
            setIsCloseShiftOpen(false);
            handleRefresh();
          }}
        />
      )}

      <CustomerDialog
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        mode="create"
        customerData={null}
        onSuccess={handleRefresh}
      />
    </section>
  );
};

export default StoreDashboardPage;
