import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  Building2,
  Truck,
  Search,
  RefreshCw,
  RotateCcw,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ArrowRight,
  Eye,
  MoreVertical,
  Banknote,
  Coins,
  Table as TableIcon,
  BarChart2,
  BookOpen,
  Receipt,
  Users,
  ShoppingCart,
  Shield,
  Tag,
  BarChart3,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
import {
  UIButton,
  UIAlert,
  UIInput,
  UISelect,
  UIBadge,
  UITable,
  UITableHeader,
  UITableBody,
  UITableHead,
  UITableRow,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UITableScrollArea,
  UIInfiniteScroll,
  UIDropdown,
  UIDropdownTrigger,
  UIDropdownMenu,
  UIDropdownItem,
  UIDropdownDivider,
  PermissionGate,
} from "@/components/ui";
import { CompanyFilterSelect, BranchBadge } from "@/components/shared";
import { ROUTES } from "@/constants";
import { formatCurrency, formatISTDate, formatISTTime } from "@/utils";
import { cn } from "@/lib/utils";
import { COMPANY_CASH_SOURCE_LABELS } from "../../constants/companyCash.constant";

const DENOMINATIONS_CONFIG = [
  { note: 500, label: "₹ 500", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 200, label: "₹ 200", color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 100, label: "₹ 100", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 50, label: "₹ 50", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 20, label: "₹ 20", color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 10, label: "₹ 10", color: "bg-error-soft text-error border-error/25", icon: "P" },
  { note: 5, label: "₹ 5", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 2, label: "₹ 2", color: "bg-surface-alt text-text border-border", icon: "i" },
  { note: 1, label: "₹ 1", color: "bg-surface-alt text-text border-border", icon: "i" },
];

const DIRECTION_OPTIONS = [
  { label: "All Directions", value: "all" },
  { label: "Inward (Credit)", value: "CREDIT" },
  { label: "Outward (Debit)", value: "DEBIT" },
];

const SOURCE_OPTIONS = [
  { label: "All Sources", value: "all" },
  ...Object.entries(COMPANY_CASH_SOURCE_LABELS).map(([value, label]) => ({ value, label })),
];

export const CompanyCashDesktopPage = ({
  isInitialized = false,
  companyCash = null,
  activeCompany = null,
  totalBalance = 0,
  denominations = [],
  transactions = [],
  txMeta = {},
  incomingSlips = [],
  incomingTotal = 0,
  isIncomingLoading = false,
  error = null,
  isLoading = false,
  isTxLoading = false,
  hasError = false,
  selectedCompanyId = "all",
  onCompanyChange,
  searchQuery = "",
  onSearchChange,
  directionFilter = "all",
  onDirectionChange,
  sourceFilter = "all",
  onSourceChange,
  onResetTxFilters,
  onRefresh,
  onLoadMoreTx,
  onOpenInit,
  onOpenDeposit,
  onOpenWithdraw,
  onViewTx,
  onViewIncomingSlip,
  onConfirmIncomingSlip,
  onRejectIncomingSlip,
}) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("vault"); // "vault" | "matrix" | "incoming" | "transactions"
  const [matrixViewMode, setMatrixViewMode] = useState("matrix"); // "matrix" | "chart"
  const txScrollRef = useRef(null);

  const totalCredits = Number(txMeta?.summary?.totalCredits) || 0;
  const totalDebits = Number(txMeta?.summary?.totalDebits) || 0;
  const netFlow = Number(txMeta?.summary?.netFlow ?? totalCredits - totalDebits) || 0;
  const pendingCount = (incomingSlips || []).length;

  const denomMap = useMemo(
    () =>
      new Map(
        (denominations || []).map((d) => [Number(d.denomination), Number(d.quantity) || 0]),
      ),
    [denominations],
  );

  const matrixRows = useMemo(
    () =>
      DENOMINATIONS_CONFIG.map((d) => {
        const count = denomMap.get(d.note) || 0;
        const amount = count * d.note;
        const pct = totalBalance > 0 ? Number(((amount / totalBalance) * 100).toFixed(1)) : 0;
        return { ...d, count, amount, pct };
      }),
    [denomMap, totalBalance],
  );

  const totalNotesCount = useMemo(
    () => matrixRows.reduce((s, r) => s + r.count, 0),
    [matrixRows],
  );
  const activeDenomsCount = useMemo(
    () => matrixRows.filter((r) => r.count > 0).length,
    [matrixRows],
  );

  const hasTxFilters = Boolean(
    searchQuery?.trim() ||
      (directionFilter && directionFilter !== "all") ||
      (sourceFilter && sourceFilter !== "all"),
  );

  const companyName = activeCompany?.name || activeCompany?.legalName || "Head Office (Company)";
  const accountCode = companyCash?.ledgerAccountId?.accountCode || "CCASH";

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans select-none overflow-hidden">
      {/* ── 1. Compact 4-Card KPI Stat Grid (Strictly COMPANY_CASH) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Wallet className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">
              Company Cash Pool
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono text-primary leading-tight tabular-nums truncate">
              {formatCurrency(totalBalance)}
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 truncate">
              {isInitialized
                ? `Single HQ pool · ${activeDenomsCount}/9 denoms · ${totalNotesCount} notes`
                : "Not initialized yet · Single pool"}
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
            <ArrowDownLeft className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-success truncate">
              Total Inward (Credits)
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono text-text leading-tight tabular-nums truncate">
              {formatCurrency(totalCredits)}
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 truncate">
              {hasTxFilters ? "Filtered credits into HQ" : "Deposits & transfers received"}
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-error-soft text-error flex items-center justify-center shrink-0">
            <ArrowUpRight className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-error truncate">
              Total Outward (Debits)
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono text-text leading-tight tabular-nums truncate">
              {formatCurrency(totalDebits)}
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 truncate">
              {hasTxFilters ? "Filtered spend & withdrawals" : "Salaries, expenses & purchases"}
            </div>
          </div>
        </div>

        <div
          onClick={() => setActiveTab("incoming")}
          className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs hover:border-primary/40 cursor-pointer transition-colors"
        >
          <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
            <Truck className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-warning truncate">
              Incoming HQ Receipts
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono text-text leading-tight tabular-nums truncate">
              {formatCurrency(incomingTotal)}
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 truncate">
              {pendingCount > 0
                ? `${pendingCount} slip(s) awaiting HQ confirmation`
                : "No slips in transit to HQ"}
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Streamlined Toolbar: Company Scope, View Tabs & Actions ─────── */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <CompanyFilterSelect
            value={selectedCompanyId}
            onChange={onCompanyChange}
            size="md"
            className="w-[185px] sm:w-[215px] shrink-0"
          />

          <div className="flex items-center gap-1 bg-surface-alt/80 p-1 rounded-xl border border-border">
            {[
              { id: "vault", label: "Visual Vault", icon: Wallet },
              ...(isInitialized ? [{ id: "matrix", label: "Denomination Matrix", icon: TableIcon }] : []),
              {
                id: "incoming",
                label: `Incoming Receipts (${pendingCount})`,
                icon: Truck,
                badge: pendingCount > 0 ? pendingCount : null,
              },
              { id: "transactions", label: `Cash Ledger (${txMeta?.total || 0})`, icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                    active
                      ? "bg-surface text-primary shadow-2xs border border-border/80"
                      : "text-text-muted hover:text-text",
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading || isIncomingLoading}
            startIcon={
              <RefreshCw
                className={cn(
                  "size-3.5",
                  isLoading || isIncomingLoading ? "animate-spin text-primary" : "text-text-muted",
                )}
              />
            }
            className="h-9 px-3 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-alt shadow-2xs border-border text-text cursor-pointer"
          >
            Refresh
          </UIButton>

          {!isInitialized ? (
            <PermissionGate permission="company-cash:update">
              <UIButton
                type="button"
                size="sm"
                onClick={onOpenInit}
                startIcon={<Wallet className="size-3.5" />}
                className="h-9 px-4 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-primary-contrast shadow-xs cursor-pointer"
              >
                Initialize Cash
              </UIButton>
            </PermissionGate>
          ) : (
            <PermissionGate permission="company-cash:update">
              <UIButton
                type="button"
                size="sm"
                onClick={onOpenDeposit}
                disabled={isLoading}
                startIcon={<ArrowDownToLine className="size-3.5" />}
                className="h-9 px-3.5 rounded-xl text-xs font-bold bg-primary hover:bg-primary-hover text-primary-contrast shadow-xs cursor-pointer transition"
              >
                Deposit
              </UIButton>
              <UIButton
                type="button"
                size="sm"
                onClick={onOpenWithdraw}
                disabled={isLoading}
                startIcon={<ArrowUpFromLine className="size-3.5" />}
                className="h-9 px-3.5 rounded-xl text-xs font-bold bg-error hover:bg-error-hover text-error-contrast shadow-xs cursor-pointer transition"
              >
                Withdraw
              </UIButton>
            </PermissionGate>
          )}
        </div>
      </div>

      {/* ── Pending Incoming HQ Slips Banner (Receive directly on Company Cash) ── */}
      {pendingCount > 0 && activeTab !== "incoming" && (
        <div className="shrink-0 rounded-xl border border-info/30 bg-info-soft/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-7 rounded-lg bg-info/15 text-info flex items-center justify-center shrink-0">
              <Clock className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-text">
                {pendingCount} Cash Slip{pendingCount > 1 ? "s" : ""} Ready to Receive into
                Company Cash ({formatCurrency(incomingTotal)})
              </span>
              <span className="text-text-muted ml-2 hidden sm:inline">
                Verify sealed note counts and confirm receipt directly into the HQ Cash Pool.
              </span>
            </div>
          </div>

          <UIButton
            type="button"
            size="xs"
            variant="primary"
            startIcon={<CheckCircle2 className="size-3.5" />}
            onClick={() => setActiveTab("incoming")}
          >
            Review &amp; Receive ({pendingCount})
          </UIButton>
        </div>
      )}

      {/* ── Tier 3: Main Body Content ─────────────────────────────────────── */}
      {hasError && !companyCash ? (
        <div className="flex-1 min-h-0 flex items-center justify-center p-4">
          <div className="w-full max-w-lg space-y-3">
            <UIAlert
              intent="danger"
              title="Unable to Load Company Cash"
              description={
                typeof error === "string"
                  ? error
                  : "Failed to load company cash details. Please try refreshing."
              }
            />
            <div className="flex justify-end">
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefresh}
                startIcon={<RefreshCw className="size-3.5" />}
                className="rounded-xl text-xs font-semibold cursor-pointer"
              >
                Retry
              </UIButton>
            </div>
          </div>
        </div>
      ) : isLoading && !companyCash && activeTab === "vault" ? (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch overflow-hidden animate-pulse">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className={cn(
                idx === 0 ? "lg:col-span-5" : "lg:col-span-7",
                "bg-surface rounded-xl border border-border p-4 flex flex-col justify-between space-y-4 shadow-2xs",
              )}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-xl bg-surface-alt" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-4 w-36 bg-surface-alt rounded" />
                    <div className="h-3 w-48 bg-surface-alt rounded" />
                  </div>
                </div>
                <div className="h-7 w-40 bg-surface-alt rounded mt-2" />
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="h-14 bg-surface-alt rounded-xl" />
                  <div className="h-14 bg-surface-alt rounded-xl" />
                </div>
              </div>
              <div className="h-9 bg-surface-alt rounded-xl" />
            </div>
          ))}
        </div>
      ) : activeTab === "vault" && !isInitialized ? (
        /* ── Uninitialized Hero Screen ── */
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3">
          <div className="bg-surface rounded-2xl border border-border py-6 px-6 sm:py-8 sm:px-8 text-center shadow-xs flex flex-col items-center justify-center">
            <div className="relative w-32 h-24 sm:w-36 sm:h-28 mb-3 flex items-center justify-center">
              <svg
                viewBox="0 0 200 160"
                className="w-full h-full drop-shadow-sm"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <ellipse
                  cx="100"
                  cy="122"
                  rx="78"
                  ry="22"
                  fill="var(--app-color-surface-alt)"
                  fillOpacity="0.55"
                />
                <rect
                  x="42"
                  y="32"
                  width="116"
                  height="94"
                  rx="14"
                  fill="var(--app-color-surface-alt)"
                  stroke="var(--app-color-border-strong)"
                  strokeWidth="2.5"
                />
                <rect
                  x="54"
                  y="44"
                  width="92"
                  height="70"
                  rx="9"
                  fill="var(--app-color-surface)"
                  stroke="var(--app-color-border)"
                  strokeWidth="2"
                />
                <circle
                  cx="92"
                  cy="79"
                  r="18"
                  fill="var(--app-color-surface-alt)"
                  stroke="var(--app-color-border-strong)"
                  strokeWidth="2.5"
                />
                <circle cx="92" cy="79" r="6" fill="var(--app-color-primary)" />
                <line
                  x1="92"
                  y1="61"
                  x2="92"
                  y2="71"
                  stroke="var(--app-color-text-muted)"
                  strokeWidth="2"
                />
                <line
                  x1="110"
                  y1="79"
                  x2="100"
                  y2="79"
                  stroke="var(--app-color-text-muted)"
                  strokeWidth="2"
                />
                <circle cx="144" cy="96" r="22" fill="var(--app-color-primary)" />
                <path
                  d="M144 85 L144 97"
                  stroke="var(--app-color-primary-contrast)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle
                  cx="144"
                  cy="104"
                  r="2.2"
                  fill="var(--app-color-primary-contrast)"
                />
              </svg>
            </div>

            <h2 className="text-lg sm:text-xl font-black text-text tracking-tight mb-1.5">
              Company Cash Not Initialized
            </h2>
            <div className="max-w-xl text-xs text-text-muted space-y-1 leading-relaxed mb-4">
              <p>
                Company HQ Cash has not been initialized yet for{" "}
                <strong className="text-text">{companyName}</strong>.
              </p>
              <p>
                Company Cash is a <strong className="text-text">single unified pool</strong> (no
                running/reserve split) used to consolidate branch remittances and pay bulk
                purchases, staff salaries, and operating expenses.
              </p>
            </div>

            <PermissionGate permission="company-cash:update">
              <UIButton
                type="button"
                onClick={onOpenInit}
                startIcon={<Coins className="size-4" />}
                className="px-6 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-bold shadow-xs cursor-pointer"
              >
                Initialize Company Cash
              </UIButton>
            </PermissionGate>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Tag className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">Single Unified Pool</div>
                <p className="text-[11px] text-text-muted leading-snug">
                  One clean HQ cash vault with note-level tracking and no drawer split.
                </p>
              </div>
            </div>
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-info-soft text-info flex items-center justify-center shrink-0">
                <ArrowLeftRight className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">Receive Cash Slips</div>
                <p className="text-[11px] text-text-muted leading-snug">
                  Verify and credit sealed physical cash slips received directly at Head Office.
                </p>
              </div>
            </div>
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-success-soft text-success flex items-center justify-center shrink-0">
                <Shield className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">
                  Pay Salaries &amp; Expenses
                </div>
                <p className="text-[11px] text-text-muted leading-snug">
                  Disburse HQ staff payroll, rent, and operating vouchers directly from Company
                  Cash.
                </p>
              </div>
            </div>
            <div className="bg-surface rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-xs">
              <div className="size-8 rounded-xl bg-warning-soft text-warning flex items-center justify-center shrink-0">
                <BarChart3 className="size-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-text truncate">Bulk Supplier Payouts</div>
                <p className="text-[11px] text-text-muted leading-snug">
                  Pay bulk purchase invoices with full double-entry GL and note audit trail.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === "vault" ? (
        /* ── Tab 1: Visual Vault (Strictly COMPANY_CASH, 2 Clean Panels) ── */
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch overflow-hidden">
          {/* Left Panel (5 cols): Company HQ Cash Vault */}
          <div className="lg:col-span-5 bg-surface rounded-xl border border-border p-4 flex flex-col justify-between shadow-2xs overflow-y-auto">
            <div className="space-y-3.5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="size-10 rounded-xl bg-primary text-primary-contrast flex items-center justify-center shadow-2xs shrink-0">
                    <Wallet className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-text">Company Cash Vault</h3>
                    <p className="text-[11px] text-text-muted">
                      Unified HQ pool for {companyName}
                    </p>
                  </div>
                </div>
                <UIBadge variant="dot" color="success" size="xs">
                  Single Pool
                </UIBadge>
              </div>

              <div className="rounded-xl bg-surface-alt/50 border border-border/80 p-3.5">
                <div className="text-[11px] font-medium text-text-muted">
                  Available Company Cash Balance
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-primary mt-0.5 tabular-nums">
                  {formatCurrency(totalBalance)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-surface-alt/70 border border-border/80 rounded-xl p-2.5 flex items-center gap-2">
                  <Wallet className="size-3.5 text-text-muted shrink-0" />
                  <div>
                    <div className="text-[10px] text-text-muted">Denominations</div>
                    <div className="text-xs font-black font-mono text-text">
                      {activeDenomsCount} / 9
                    </div>
                  </div>
                </div>
                <div className="bg-surface-alt/70 border border-border/80 rounded-xl p-2.5 flex items-center gap-2">
                  <Coins className="size-3.5 text-text-muted shrink-0" />
                  <div>
                    <div className="text-[10px] text-text-muted">Total Notes / Coins</div>
                    <div className="text-xs font-black font-mono text-text">
                      {totalNotesCount}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Quick Company Cash Spend
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(ROUTES.SALARIES)}
                    className="flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border border-border bg-surface-alt/50 hover:bg-surface-hover text-[11px] font-semibold text-text cursor-pointer transition-colors"
                  >
                    <Users className="size-4 text-primary" />
                    <span>Salaries</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(ROUTES.EXPENSES)}
                    className="flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border border-border bg-surface-alt/50 hover:bg-surface-hover text-[11px] font-semibold text-text cursor-pointer transition-colors"
                  >
                    <Receipt className="size-4 text-primary" />
                    <span>Expenses</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(ROUTES.PURCHASES)}
                    className="flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border border-border bg-surface-alt/50 hover:bg-surface-hover text-[11px] font-semibold text-text cursor-pointer transition-colors"
                  >
                    <ShoppingCart className="size-4 text-primary" />
                    <span>Purchases</span>
                  </button>
                </div>
              </div>
            </div>

            <PermissionGate permission="company-cash:update">
              <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-border/60 mt-3">
                <UIButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenDeposit}
                  startIcon={<ArrowDownToLine className="size-3.5 text-primary" />}
                  className="w-full rounded-xl text-xs font-bold border-primary/25 text-primary hover:bg-primary-soft cursor-pointer"
                >
                  Deposit Cash
                </UIButton>
                <UIButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenWithdraw}
                  startIcon={<ArrowUpFromLine className="size-3.5 text-error" />}
                  className="w-full rounded-xl text-xs font-bold border-error/25 text-error hover:bg-error-soft cursor-pointer"
                >
                  Withdraw Cash
                </UIButton>
              </div>
            </PermissionGate>
          </div>

          {/* Right Panel (7 cols): HQ Cash Summary & Recent Activity */}
          <div className="lg:col-span-7 bg-surface rounded-xl border border-border p-4 flex flex-col justify-between shadow-2xs overflow-hidden">
            <div className="space-y-3 flex-1 min-h-0 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <BookOpen className="size-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-text">HQ Cash Ledger &amp; Audit</h3>
                    <p className="text-[11px] text-text-muted">
                      GL <span className="font-mono font-bold text-text">{accountCode}</span> ·
                      Single unified balance ({companyName})
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-surface-alt border border-border text-text">
                  {txMeta?.total || 0} Entries
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 shrink-0">
                <div className="rounded-xl border border-border bg-surface-alt/60 p-2.5">
                  <div className="text-[10px] font-medium text-text-muted">Total Credits</div>
                  <div className="font-mono font-bold text-sm text-success mt-0.5">
                    {formatCurrency(totalCredits)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface-alt/60 p-2.5">
                  <div className="text-[10px] font-medium text-text-muted">Total Debits</div>
                  <div className="font-mono font-bold text-sm text-error mt-0.5">
                    {formatCurrency(totalDebits)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface-alt/60 p-2.5">
                  <div className="text-[10px] font-medium text-text-muted">Net Flow</div>
                  <div
                    className={cn(
                      "font-mono font-bold text-sm mt-0.5",
                      netFlow >= 0 ? "text-primary" : "text-error",
                    )}
                  >
                    {netFlow >= 0 ? "+" : "-"}
                    {formatCurrency(Math.abs(netFlow))}
                  </div>
                </div>
              </div>

              <div className="flex-1 min-h-0 flex flex-col">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted mb-1.5 shrink-0">
                  Recent Company Cash Activity
                </div>
                {transactions.length === 0 ? (
                  <div className="flex-1 rounded-xl border border-dashed border-border flex items-center justify-center p-4 text-xs text-text-muted">
                    No company cash entries recorded yet.
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-border/60 rounded-xl border border-border bg-surface-alt/25">
                    {transactions.slice(0, 6).map((tx) => {
                      const isCredit = tx.direction === "CREDIT";
                      return (
                        <button
                          key={tx._id}
                          type="button"
                          onClick={() => onViewTx?.(tx)}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-hover/70 transition cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs text-text">
                                {tx.transactionNumber}
                              </span>
                              <UIBadge
                                variant="soft"
                                color={isCredit ? "success" : "info"}
                                size="xs"
                              >
                                {COMPANY_CASH_SOURCE_LABELS[tx.sourceType] || tx.sourceType}
                              </UIBadge>
                            </div>
                            <div className="text-[11px] text-text-muted truncate mt-0.5">
                              {tx.narration || formatISTDate(tx.transactionDate)}
                            </div>
                          </div>
                          <span
                            className={cn(
                              "font-mono text-xs font-bold tabular-nums shrink-0",
                              isCredit ? "text-success" : "text-error",
                            )}
                          >
                            {isCredit ? "+" : "-"}
                            {formatCurrency(tx.amount)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-border/60 mt-3 shrink-0">
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("matrix")}
                startIcon={<TableIcon className="size-3.5 text-text-muted" />}
                className="w-full rounded-xl text-xs font-bold cursor-pointer"
              >
                Notes Matrix
              </UIButton>
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("transactions")}
                startIcon={<BookOpen className="size-3.5 text-primary" />}
                className="w-full rounded-xl text-xs font-bold border-primary/25 text-primary hover:bg-primary-soft cursor-pointer"
              >
                Open Full Ledger
              </UIButton>
            </div>
          </div>
        </div>
      ) : activeTab === "matrix" ? (
        /* ── Tab 2: Denomination Matrix & Chart View ── */
        <div className="flex-1 min-h-0 bg-surface rounded-xl border border-border overflow-hidden shadow-2xs flex flex-col">
          <div className="shrink-0 px-4 py-2.5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface">
            <div className="flex items-center gap-2">
              <div className="size-7 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Banknote className="size-3.5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-text">
                Company HQ Cash Denomination Breakdown
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMatrixViewMode("matrix")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer",
                  matrixViewMode === "matrix"
                    ? "bg-primary text-primary-contrast shadow-2xs"
                    : "bg-surface-alt text-text-muted hover:text-text border border-border",
                )}
              >
                <TableIcon className="size-3.5" />
                Denomination Matrix
              </button>
              <button
                type="button"
                onClick={() => setMatrixViewMode("chart")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer",
                  matrixViewMode === "chart"
                    ? "bg-primary text-primary-contrast shadow-2xs"
                    : "bg-surface-alt text-text-muted hover:text-text border border-border",
                )}
              >
                <BarChart2 className="size-3.5" />
                Chart View
              </button>
            </div>
          </div>

          {matrixViewMode === "matrix" ? (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-2xs border-b border-border">
                  <tr className="text-[11px] font-bold text-text-muted uppercase tracking-wider bg-surface-alt/60">
                    <th className="py-2.5 px-4">Denomination</th>
                    <th className="py-2.5 px-4 text-center border-l border-border/60">
                      Notes / Coins Count
                    </th>
                    <th className="py-2.5 px-4 text-right border-l border-border/60">
                      Amount in Vault
                    </th>
                    <th className="py-2.5 px-4 border-l border-border/60">% of HQ Pool</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {matrixRows.map((row) => (
                    <tr key={row.note} className="hover:bg-surface-alt/30 transition">
                      <td className="py-2.5 px-4 font-bold text-text">
                        <div className="flex items-center gap-2">
                          <span
                            className={`size-5 rounded flex items-center justify-center text-[9px] font-bold border ${row.color}`}
                          >
                            {row.icon}
                          </span>
                          <span>{row.label}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono font-semibold text-text border-l border-border/40">
                        {row.count}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-text border-l border-border/40">
                        {formatCurrency(row.amount)}
                      </td>
                      <td className="py-2.5 px-4 border-l border-border/40 min-w-[220px]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-10 text-right font-mono font-semibold text-text-muted">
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
                <tfoot className="sticky bottom-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-2xs border-t-2 border-border">
                  <tr className="font-bold text-xs">
                    <td className="py-2.5 px-4 font-black text-text">Total Unified HQ Pool</td>
                    <td className="py-2.5 px-4 text-center font-mono font-black text-primary border-l border-border/40 bg-primary-soft">
                      {totalNotesCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-black text-primary border-l border-border/40 bg-primary-soft">
                      {formatCurrency(totalBalance)}
                    </td>
                    <td className="py-2.5 px-4 border-l border-border/40">
                      <div className="flex items-center gap-2.5">
                        <span className="w-10 text-right font-mono font-black text-text">
                          {totalBalance > 0 ? "100%" : "0%"}
                        </span>
                        <div
                          className={cn(
                            "flex-1 h-2 rounded-full",
                            totalBalance > 0 ? "bg-primary" : "bg-surface-alt",
                          )}
                        />
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
              <div className="text-xs font-semibold text-text-muted mb-1">
                Company HQ Vault Denomination Distribution
              </div>
              <div className="space-y-2.5">
                {matrixRows.map((row) => (
                  <div key={row.note} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-text">{row.label}</span>
                      <span className="font-mono text-text-muted">
                        {row.count} pcs · {formatCurrency(row.amount)} ({row.pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-3.5 rounded-lg bg-surface-alt overflow-hidden">
                      <div
                        className="bg-primary h-full transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : activeTab === "incoming" ? (
        /* ── Tab 3: Incoming Cash Slips to Receive into Company Cash ── */
        <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col">
          <UITableScrollArea>
            <UITable
              stickyHeader
              containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
              className="w-full"
            >
              <UITableHeader
                sticky
                className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs border-b border-border"
              >
                <UITableRow className="border-b border-border text-[11px] font-semibold text-text-muted uppercase tracking-wider bg-surface-alt/70 h-10">
                  <UITableHead sticky className="min-w-[165px]">
                    Slip # &amp; Date
                  </UITableHead>
                  <UITableHead sticky className="min-w-[260px]">
                    Remittance Route
                  </UITableHead>
                  <UITableHead sticky className="min-w-[175px]">
                    Carrier &amp; Seal Ref
                  </UITableHead>
                  <UITableHead sticky align="center" className="min-w-[115px]">
                    Denominations
                  </UITableHead>
                  <UITableHead sticky align="right" className="min-w-[135px]">
                    Amount
                  </UITableHead>
                  <UITableHead sticky align="right" className="min-w-[205px]">
                    Actions
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {isIncomingLoading && incomingSlips.length === 0 ? (
                  <UITableLoading colSpan={6} rows={6} />
                ) : incomingSlips.length === 0 ? (
                  <UITableEmpty
                    colSpan={6}
                    title="No incoming slips awaiting HQ receipt"
                    description="Cash transfer slips dispatched from store branches into Company Cash will appear here for HQ confirmation."
                  />
                ) : (
                  incomingSlips.map((slip) => {
                    const noteCount = (slip.denominations || []).reduce(
                      (sum, d) => sum + (Number(d.quantity) || 0),
                      0,
                    );
                    return (
                      <UITableRow
                        key={slip._id}
                        tabIndex={0}
                        onClick={() => onViewIncomingSlip?.(slip)}
                        className="group cursor-pointer hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                      >
                        <UITableCell className="py-2">
                          <div className="font-mono font-bold text-xs sm:text-sm text-text group-hover:text-primary transition-colors">
                            {slip.slipNumber}
                          </div>
                          <div className="text-[11px] text-text-muted mt-0.5">
                            {formatISTDate(slip.slipDate || slip.createdAt)}
                          </div>
                        </UITableCell>

                        <UITableCell className="py-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <BranchBadge branch={slip.fromBranchId} />
                            <ArrowRight className="size-3 text-text-muted shrink-0" />
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-alt text-text border border-border">
                              <Building2 className="size-3 shrink-0 text-primary" />
                              <span>Company Cash (HQ)</span>
                            </span>
                          </div>
                        </UITableCell>

                        <UITableCell className="py-2">
                          <div className="text-xs font-medium text-text truncate">
                            {slip.carrierName || "Direct Handover"}
                          </div>
                          <div className="text-[11px] font-mono text-text-muted truncate mt-0.5">
                            {slip.bagSealReference ? `Seal: ${slip.bagSealReference}` : "—"}
                          </div>
                        </UITableCell>

                        <UITableCell align="center" className="py-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-surface-alt border border-border/70 text-text">
                            <Banknote className="size-3 text-text-muted" />
                            <span>{noteCount} notes</span>
                          </span>
                        </UITableCell>

                        <UITableCell align="right" mono className="py-2 font-bold text-primary">
                          {formatCurrency(slip.amount || 0)}
                        </UITableCell>

                        <UITableCell
                          align="right"
                          className="py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <PermissionGate permission="company-cash-transfer:update">
                              <UIButton
                                type="button"
                                size="xs"
                                variant="primary"
                                startIcon={<CheckCircle2 className="size-3" />}
                                onClick={() => onConfirmIncomingSlip?.(slip)}
                              >
                                Receive
                              </UIButton>
                            </PermissionGate>
                            <UIDropdown>
                              <UIDropdownTrigger asChild>
                                <UIButton
                                  variant="ghost"
                                  size="sm"
                                  className="size-7 p-0 text-text-muted hover:text-text cursor-pointer"
                                  title="Slip Actions"
                                >
                                  <MoreVertical className="size-4" />
                                </UIButton>
                              </UIDropdownTrigger>
                              <UIDropdownMenu align="end" className="w-44">
                                <UIDropdownItem
                                  icon={<Eye className="size-4 text-text-muted shrink-0" />}
                                  onClick={() => onViewIncomingSlip?.(slip)}
                                >
                                  Inspect Slip
                                </UIDropdownItem>
                                <PermissionGate permission="company-cash-transfer:update">
                                  <>
                                    <UIDropdownDivider />
                                    <UIDropdownItem
                                      destructive
                                      icon={<XCircle className="size-4 text-error shrink-0" />}
                                      onClick={() => onRejectIncomingSlip?.(slip)}
                                    >
                                      Reject &amp; Return
                                    </UIDropdownItem>
                                  </>
                                </PermissionGate>
                              </UIDropdownMenu>
                            </UIDropdown>
                          </div>
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
            </UITable>
          </UITableScrollArea>
        </div>
      ) : (
        /* ── Tab 4: Company Cash Ledger ── */
        <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex-1 min-w-[210px] sm:min-w-[250px]">
              <UIInput
                type="text"
                isTableSearch
                value={searchQuery || ""}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Search CCT #, reference #, narration..."
                startIcon={<Search className="size-4 text-text-muted" />}
                size="md"
                variant="outline"
                isClearable
                onClear={() => onSearchChange?.("")}
                className="w-full"
              />
            </div>

            <div className="w-[155px] sm:w-[170px] shrink-0">
              <UISelect
                value={directionFilter || "all"}
                onChange={(val) => onDirectionChange?.(val)}
                options={DIRECTION_OPTIONS}
                size="md"
              />
            </div>

            <div className="w-[180px] sm:w-[205px] shrink-0">
              <UISelect
                value={sourceFilter || "all"}
                onChange={(val) => onSourceChange?.(val)}
                options={SOURCE_OPTIONS}
                size="md"
              />
            </div>

            {hasTxFilters && (
              <UIButton
                type="button"
                variant="ghost"
                size="md"
                onClick={onResetTxFilters}
                startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
                className="h-10 px-2.5 text-xs text-text-muted hover:text-text shrink-0"
              >
                Reset
              </UIButton>
            )}
          </div>

          <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col">
            <UITableScrollArea containerRef={txScrollRef}>
              <UIInfiniteScroll
                onLoadMore={onLoadMoreTx}
                hasMore={Boolean(txMeta?.hasMore)}
                isLoading={isTxLoading && transactions.length > 0}
                rootRef={txScrollRef}
                endMessage={
                  transactions.length > 0
                    ? `Showing all ${txMeta?.total || transactions.length} transaction(s)`
                    : null
                }
              >
                <UITable
                  stickyHeader
                  containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
                  className="w-full"
                >
                  <UITableHeader
                    sticky
                    className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs border-b border-border"
                  >
                    <UITableRow className="border-b border-border text-[11px] font-semibold text-text-muted uppercase tracking-wider bg-surface-alt/70 h-10">
                      <UITableHead sticky className="min-w-[165px]">
                        Txn # &amp; Date
                      </UITableHead>
                      <UITableHead sticky className="min-w-[170px]">
                        Source
                      </UITableHead>
                      <UITableHead sticky className="min-w-[170px]">
                        Origin / Reference
                      </UITableHead>
                      <UITableHead sticky className="min-w-[220px]">
                        Narration
                      </UITableHead>
                      <UITableHead sticky className="min-w-[130px]">
                        Direction
                      </UITableHead>
                      <UITableHead sticky align="right" className="min-w-[135px]">
                        Amount
                      </UITableHead>
                      <UITableHead sticky align="center" className="min-w-[100px]">
                        Status
                      </UITableHead>
                      <UITableHead sticky align="right" className="w-[70px]">
                        Actions
                      </UITableHead>
                    </UITableRow>
                  </UITableHeader>
                  <UITableBody>
                    {isTxLoading && transactions.length === 0 ? (
                      <UITableLoading colSpan={8} rows={8} />
                    ) : transactions.length === 0 ? (
                      <UITableEmpty
                        colSpan={8}
                        title="No company cash transactions found"
                        description={
                          hasTxFilters
                            ? "No cash entries match your active filters. Try resetting filters."
                            : "Receipts from branch cash slips, deposits, salaries, expenses, and purchase payments will appear here."
                        }
                        action={
                          hasTxFilters ? (
                            <UIButton variant="secondary" size="sm" onClick={onResetTxFilters}>
                              Clear Filters
                            </UIButton>
                          ) : null
                        }
                      />
                    ) : (
                      transactions.map((tx) => {
                        const isCredit = tx.direction === "CREDIT";
                        return (
                          <UITableRow
                            key={tx._id}
                            tabIndex={0}
                            onClick={() => onViewTx?.(tx)}
                            className="group cursor-pointer transition-colors hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                          >
                            <UITableCell className="py-2">
                              <div className="font-mono font-bold text-xs text-text group-hover:text-primary transition-colors">
                                {tx.transactionNumber}
                              </div>
                              <div className="text-[11px] text-text-muted mt-0.5">
                                {formatISTDate(tx.transactionDate)} ·{" "}
                                {formatISTTime(tx.transactionDate, {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </div>
                            </UITableCell>

                            <UITableCell className="py-2">
                              <UIBadge
                                variant="soft"
                                color={isCredit ? "success" : "info"}
                                size="xs"
                              >
                                {COMPANY_CASH_SOURCE_LABELS[tx.sourceType] || tx.sourceType}
                              </UIBadge>
                            </UITableCell>

                            <UITableCell className="py-2">
                              {tx.branchId?.name ? (
                                <BranchBadge branch={tx.branchId} />
                              ) : (
                                <span className="text-xs font-medium text-text">Company HQ</span>
                              )}
                              {tx.referenceNumber && (
                                <div className="text-[10.5px] font-mono text-text-muted mt-0.5">
                                  Ref: {tx.referenceNumber}
                                </div>
                              )}
                            </UITableCell>

                            <UITableCell className="py-2 max-w-[260px] truncate text-xs text-text-muted">
                              {tx.narration || "—"}
                            </UITableCell>

                            <UITableCell className="py-2">
                              <UIBadge
                                variant="soft"
                                color={isCredit ? "success" : "error"}
                                size="xs"
                                icon={
                                  isCredit ? (
                                    <ArrowDownLeft className="size-3 shrink-0" />
                                  ) : (
                                    <ArrowUpRight className="size-3 shrink-0" />
                                  )
                                }
                              >
                                {isCredit ? "Inward (Cr)" : "Outward (Dr)"}
                              </UIBadge>
                            </UITableCell>

                            <UITableCell
                              align="right"
                              mono
                              className={cn(
                                "py-2 font-bold text-xs sm:text-sm tabular-nums",
                                isCredit ? "text-success" : "text-error",
                              )}
                            >
                              {isCredit ? "+" : "-"}
                              {formatCurrency(tx.amount)}
                            </UITableCell>

                            <UITableCell align="center" className="py-2">
                              <UIBadge
                                variant="dot"
                                color={tx.status === "POSTED" ? "success" : "error"}
                                size="xs"
                              >
                                {tx.status}
                              </UIBadge>
                            </UITableCell>

                            <UITableCell
                              align="right"
                              className="py-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <UIDropdown>
                                <UIDropdownTrigger asChild>
                                  <UIButton
                                    variant="ghost"
                                    size="sm"
                                    className="size-8 p-0 text-text-muted hover:text-text cursor-pointer"
                                    title="Actions"
                                  >
                                    <MoreVertical className="size-4" />
                                  </UIButton>
                                </UIDropdownTrigger>
                                <UIDropdownMenu align="end" className="w-44">
                                  <UIDropdownItem
                                    icon={<Eye className="size-4 text-text-muted shrink-0" />}
                                    onClick={() => onViewTx?.(tx)}
                                  >
                                    View Transaction
                                  </UIDropdownItem>
                                </UIDropdownMenu>
                              </UIDropdown>
                            </UITableCell>
                          </UITableRow>
                        );
                      })
                    )}
                  </UITableBody>
                </UITable>
              </UIInfiniteScroll>
            </UITableScrollArea>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanyCashDesktopPage;
