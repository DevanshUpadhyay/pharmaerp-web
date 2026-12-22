import { useRef } from "react";
import {
  Banknote,
  HandCoins,
  Users,
  Search,
  RotateCcw,
  RefreshCw,
  Plus,
  Eye,
  CreditCard,
  Printer,
  Ban,
  MoreVertical,
  Building2,
  Calendar,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIInfiniteScroll,
  UITableScrollArea,
  UIDropdown,
  UIDropdownTrigger,
  UIDropdownMenu,
  UIDropdownItem,
} from "@/components/ui";
import { CompanyFilterSelect, BranchFilterSelect } from "@/components/shared";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import { EXPENSE_PAYMENT_STATUS_OPTIONS } from "../../../expenses/constants/expense.constant";
import {
  SALARY_NATURE_OPTIONS,
  SALARY_NATURE_BADGE_MAP,
  resolveSalaryDisplayStatus,
  formatSalaryMonthLabel,
} from "../../constants/salary.constant";
import { printSalarySlip } from "../../utils/printSalarySlip";

export const SalariesDesktopPage = ({
  salaries = [],
  summary = {},
  total = 0,
  hasMore = false,
  isLoading = false,
  error = null,
  search = "",
  filters = {},
  defaultMonth = "",
  monthOptions = [],
  companyFilter,
  branchFilter,
  isBusinessLevel = false,
  canCreate = false,
  canPay = false,
  canCancel = false,
  onSearchChange,
  onFilterChange,
  onClearFilters,
  onLoadMore,
  onRefresh,
  onCreate,
  onViewDetails,
  onPayDue,
  onCancel,
}) => {
  const tableContainerRef = useRef(null);

  const isMonthNonDefault = Boolean(
    defaultMonth && filters.month && filters.month !== defaultMonth
  );
  const hasActiveFilters = Boolean(
    search?.trim() ||
      isMonthNonDefault ||
      (filters.paymentNature && filters.paymentNature !== "all") ||
      (filters.paymentStatus && filters.paymentStatus !== "all") ||
      (filters.status && filters.status !== "all") ||
      (isBusinessLevel && branchFilter?.selectedBranchId && branchFilter.selectedBranchId !== "all")
  );

  const statCards = [
    {
      id: "paid",
      title: "Salaries Disbursed",
      value: formatCurrency(summary.totalPaidOut ?? summary.totalPaid ?? 0),
      subtitle: `${summary.voucherCount || 0} salary & advance record(s)`,
      icon: Users,
      color: "text-primary",
      bg: "bg-primary-soft border-primary/20",
    },
    {
      id: "cash",
      title: "Cash Counter Paid",
      value: formatCurrency(summary.cashPaid || 0),
      subtitle: "Tracked in branch cash drawer",
      icon: Banknote,
      color: "text-success",
      bg: "bg-success-soft border-success/20",
    },
    {
      id: "bank",
      title: "Bank Account Paid",
      value: formatCurrency(summary.bankPaid || 0),
      subtitle: "Deducted from bank ledger",
      icon: CreditCard,
      color: "text-info",
      bg: "bg-info-soft border-info/20",
    },
    {
      id: "advances",
      title: "Staff Advances Held",
      value: formatCurrency(summary.totalAdvanceOutstanding || 0),
      subtitle: `${summary.activeStaffCount || 0} active staff · Rec: ${formatCurrency(
        summary.advancesRecovered || 0
      )}`,
      icon: HandCoins,
      color: "text-warning",
      bg: "bg-warning-soft border-warning/20",
    },
  ];

  const getPaymentSourceLabel = (item) => {
    const active = (item.payments || []).filter((p) => p.status !== "CANCELLED");
    if (active.length === 0) {
      return Number(item.salaryMeta?.advanceRecoveredAmount || 0) > 0
        ? { label: "Advance Adjusted", detail: "Zero cash/bank" }
        : { label: "Unpaid", detail: "SALARY-PAYABLE" };
    }
    if (active.length === 1) {
      const p = active[0];
      return {
        label:
          p.sourceType === "CASH_COUNTER"
            ? `Cash (${p.cashPartition || "running"})`
            : p.paymentMode || "Bank",
        detail: p.bankAccountSnapshot?.maskedAccountNumber || p.referenceNumber || "",
      };
    }
    const cashSum = active
      .filter((p) => p.sourceType === "CASH_COUNTER")
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const bankSum = active
      .filter((p) => p.sourceType === "BANK_ACCOUNT")
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    return {
      label: "Split: Cash + Bank",
      detail: `${formatCurrency(cashSum)} + ${formatCurrency(bankSum)}`,
    };
  };

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── Tier 1: Compact 4-Card KPI Statistics Grid (Matches Sales Invoice & Sales Return) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.id}
              className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors"
            >
              <div
                className={cn(
                  "size-9 rounded-lg flex items-center justify-center shrink-0 border",
                  stat.bg,
                  stat.color
                )}
              >
                <Icon className="size-4.5 stroke-[1.8]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11.5px] font-medium text-text-muted truncate">
                  {stat.title}
                </div>
                <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums truncate">
                  {stat.value}
                </div>
                <div className="text-[10px] text-text-muted truncate mt-0.5">
                  {stat.subtitle}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Tier 2: Single-Row Filter Toolbar (Exact size & spacing parity) ── */}
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="flex-1 min-w-[200px] sm:min-w-[240px]">
          <UIInput
            type="text"
            isTableSearch
            value={search || ""}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search employee, EMP code, SAL #, PR #..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => onSearchChange("")}
            className="w-full"
          />
        </div>

        <div className="w-[165px] sm:w-[180px]">
          <UISelect
            name="salaryMonth"
            value={filters.month || defaultMonth || "all"}
            onChange={(val) => onFilterChange("month", val)}
            options={monthOptions}
            placeholder="Select Month"
            size="md"
          />
        </div>

        <CompanyFilterSelect
          value={companyFilter?.selectedCompanyId || "all"}
          onChange={companyFilter?.setSelectedCompanyId}
          size="md"
          className="w-[165px]"
        />

        <BranchFilterSelect
          value={branchFilter?.selectedBranchId || "all"}
          onChange={branchFilter?.setSelectedBranchId}
          companyId={companyFilter?.queryCompanyId || companyFilter?.activeCompanyId}
          size="md"
          className="w-[175px]"
        />

        <div className="w-[140px] sm:w-[150px]">
          <UISelect
            name="paymentNature"
            value={filters.paymentNature || "all"}
            onChange={(val) => onFilterChange("paymentNature", val)}
            options={SALARY_NATURE_OPTIONS}
            placeholder="All Types"
            size="md"
          />
        </div>

        <div className="w-[125px] sm:w-[135px]">
          <UISelect
            name="paymentStatus"
            value={filters.paymentStatus || "all"}
            onChange={(val) => onFilterChange("paymentStatus", val)}
            options={EXPENSE_PAYMENT_STATUS_OPTIONS}
            placeholder="All Payment"
            size="md"
          />
        </div>

        {hasActiveFilters && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={onClearFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-3 text-text-muted hover:text-text shrink-0"
            title="Reset All Filters"
          >
            Reset
          </UIButton>
        )}

        <div className="flex items-center gap-2 ml-auto shrink-0">
          <UIButton
            type="button"
            variant="secondary"
            size="md"
            disabled={isLoading}
            onClick={onRefresh}
            startIcon={
              <RefreshCw className={cn("size-4 text-primary", isLoading && "animate-spin")} />
            }
            className="h-10 px-3.5 shrink-0"
            title="Refresh Salaries"
          >
            Refresh
          </UIButton>

          {canCreate && (
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-4" />}
              onClick={onCreate}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs shrink-0"
            >
              Record Salary
            </UIButton>
          )}
        </div>
      </div>

      {/* ── Tier 3: Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative">
        <UITableScrollArea containerRef={tableContainerRef} className="divide-y divide-border/60">
          <UIInfiniteScroll
            onLoadMore={onLoadMore}
            hasMore={hasMore}
            isLoading={isLoading && salaries.length > 0}
            rootRef={tableContainerRef}
            endMessage={
              salaries.length > 0
                ? `Showing all ${total || salaries.length} salary record(s)`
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
                className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
              >
                <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
                  <UITableHead sticky className="min-w-[140px]">Voucher #</UITableHead>
                  <UITableHead sticky className="min-w-[200px]">Employee & Branch</UITableHead>
                  <UITableHead sticky className="min-w-[145px]">Period & Nature</UITableHead>
                  <UITableHead sticky className="min-w-[135px]">Source</UITableHead>
                  <UITableHead sticky align="right" className="min-w-[115px]">Net Payable</UITableHead>
                  <UITableHead sticky align="right" className="min-w-[115px]">Paid / Adv. Adj.</UITableHead>
                  <UITableHead sticky align="right" className="min-w-[95px]">Due</UITableHead>
                  <UITableHead sticky align="center" className="min-w-[95px]">Status</UITableHead>
                  <UITableHead sticky align="center" className="w-[70px]">Actions</UITableHead>
                </UITableRow>
              </UITableHeader>

              <UITableBody>
                {isLoading && salaries.length === 0 ? (
                  <UITableLoading colSpan={9} rows={6} />
                ) : salaries.length === 0 ? (
                  <UITableEmpty
                    colSpan={9}
                    title={
                      error
                        ? "Unable to load salary records"
                        : hasActiveFilters
                          ? "No matching salary records found"
                          : filters.month && filters.month !== "all"
                            ? `No salary records for ${formatSalaryMonthLabel(filters.month)}`
                            : "No salary or advance records found"
                    }
                    description={
                      error
                        ? String(error)
                        : hasActiveFilters
                          ? "No salary vouchers match your selected filter criteria. Try clearing filters."
                          : filters.month && filters.month !== "all"
                            ? "No vouchers posted in this period yet. Show all months or record a new salary payout."
                            : "Pay monthly salaries or advances via Cash Counter, Bank Account, or Split (Cash + Bank)."
                    }
                    action={
                      hasActiveFilters ? (
                        <UIButton variant="secondary" size="sm" onClick={onClearFilters}>
                          Clear Filters
                        </UIButton>
                      ) : (
                        <div className="flex items-center justify-center gap-2">
                          {filters.month && filters.month !== "all" && (
                            <UIButton
                              variant="secondary"
                              size="sm"
                              onClick={() => onFilterChange("month", "all")}
                            >
                              Show All Months
                            </UIButton>
                          )}
                          {canCreate && (
                            <UIButton
                              variant="primary"
                              size="sm"
                              startIcon={<Plus className="size-4" />}
                              onClick={onCreate}
                            >
                              Record Salary
                            </UIButton>
                          )}
                        </div>
                      )
                    }
                  />
                ) : (
                  salaries.map((sal) => {
                    const meta = sal.salaryMeta || {};
                    const empObj =
                      sal.employeeId && typeof sal.employeeId === "object" ? sal.employeeId : {};
                    const empName =
                      meta.employeeNameSnapshot || empObj.fullName || sal.payeeName || "Staff";
                    const empCode = meta.employeeCodeSnapshot || empObj.employeeCode || "";
                    const branchName = sal.branchId?.name || "";
                    const natureMeta = SALARY_NATURE_BADGE_MAP[meta.paymentNature] || {
                      label: sal.categoryNameSnapshot || "Salary",
                      color: "neutral",
                    };
                    const paySource = getPaymentSourceLabel(sal);
                    const displayStatus = resolveSalaryDisplayStatus(sal);
                    const advRecovered = Number(meta.advanceRecoveredAmount || 0);
                    const canPayDueNow =
                      canPay && sal.status === "POSTED" && Number(sal.dueAmount || 0) > 0.005;
                    const canCancelNow = canCancel && sal.status !== "CANCELLED";

                    return (
                      <UITableRow
                        key={sal._id}
                        className="hover:bg-surface-hover/70 cursor-pointer transition-colors"
                        onClick={() => onViewDetails(sal)}
                      >
                        <UITableCell className="py-2.5 px-3 font-mono text-xs whitespace-nowrap">
                          <div className="font-semibold text-text">{sal.expenseNumber}</div>
                          <div className="text-[10px] text-text-muted">
                            {formatISTDate(sal.expenseDate)}
                          </div>
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3">
                          <div className="font-semibold text-xs text-text truncate max-w-[230px]">
                            {empName}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10.5px] text-text-muted truncate">
                            {empCode && <span className="font-mono">{empCode}</span>}
                            {branchName && (
                              <span className="inline-flex items-center gap-0.5 truncate">
                                {empCode ? "·" : ""}
                                <Building2 className="size-2.5 shrink-0" />
                                {branchName}
                              </span>
                            )}
                          </div>
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3">
                          <UIBadge size="xs" color={natureMeta.color} variant="soft">
                            {natureMeta.label}
                          </UIBadge>
                          <div className="mt-0.5 flex items-center gap-1 text-[10.5px] text-text-muted font-mono">
                            <Calendar className="size-2.5" />
                            {meta.payPeriodMonth || sal.periodMeta?.forMonth || "—"}
                          </div>
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 text-xs whitespace-nowrap">
                          <div className="font-medium text-text">{paySource.label}</div>
                          {paySource.detail && (
                            <div className="text-[10px] font-mono text-text-muted truncate max-w-[125px]">
                              {paySource.detail}
                            </div>
                          )}
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 text-right font-mono font-bold text-xs text-text tabular-nums whitespace-nowrap">
                          {formatCurrency(sal.totalAmount || 0)}
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          <div className="text-success font-semibold">
                            {formatCurrency(sal.paidAmount || 0)}
                          </div>
                          {advRecovered > 0 && (
                            <div className="text-[10px] text-warning">
                              Adv: -{formatCurrency(advRecovered)}
                            </div>
                          )}
                        </UITableCell>

                        <UITableCell
                          className={cn(
                            "py-2.5 px-3 text-right font-mono font-semibold text-xs tabular-nums whitespace-nowrap",
                            Number(sal.dueAmount || 0) > 0.005 ? "text-error" : "text-text-muted"
                          )}
                        >
                          {Number(sal.dueAmount || 0) > 0.005
                            ? formatCurrency(sal.dueAmount)
                            : "—"}
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 text-center">
                          <UIBadge
                            size="xs"
                            color={displayStatus.color}
                            variant="dot"
                          >
                            {displayStatus.label}
                          </UIBadge>
                        </UITableCell>

                        <UITableCell
                          className="py-2.5 px-3 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <UIDropdown>
                            <UIDropdownTrigger asChild>
                              <button
                                type="button"
                                className="p-1.5 rounded-lg hover:bg-surface-alt text-text-muted hover:text-text cursor-pointer"
                                title="Actions"
                              >
                                <MoreVertical className="size-4" />
                              </button>
                            </UIDropdownTrigger>
                            <UIDropdownMenu align="right">
                              <UIDropdownItem
                                icon={<Eye className="size-3.5" />}
                                onClick={() => onViewDetails(sal)}
                              >
                                View Voucher & Slip
                              </UIDropdownItem>

                              <UIDropdownItem
                                icon={<Printer className="size-3.5" />}
                                onClick={() => printSalarySlip(sal)}
                              >
                                Print Payslip (A4)
                              </UIDropdownItem>

                              {canPayDueNow && (
                                <UIDropdownItem
                                  icon={<CreditCard className="size-3.5" />}
                                  onClick={() => onPayDue(sal)}
                                >
                                  Pay Due ({formatCurrency(sal.dueAmount)})
                                </UIDropdownItem>
                              )}

                              {canCancelNow && (
                                <UIDropdownItem
                                  icon={<Ban className="size-3.5 text-error" />}
                                  className="text-error"
                                  onClick={() => onCancel(sal)}
                                >
                                  Cancel & Reverse
                                </UIDropdownItem>
                              )}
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
  );
};

export default SalariesDesktopPage;
