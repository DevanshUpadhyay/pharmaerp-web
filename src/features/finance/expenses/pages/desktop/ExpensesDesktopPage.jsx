import React, { useRef } from "react";
import {
  Receipt,
  Wallet,
  Landmark,
  AlertCircle,
  Search,
  Filter,
  RotateCcw,
  RefreshCw,
  Plus,
  Eye,
  Edit3,
  CreditCard,
  Ban,
  Printer,
  Trash2,
  MoreVertical,
  BookOpen,
  Tag,
  ExternalLink,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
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
import { CompanyFilterSelect } from "@/components/shared";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import {
  EXPENSE_STATUS_OPTIONS,
  EXPENSE_PAYMENT_STATUS_OPTIONS,
  EXPENSE_SOURCE_FILTER_OPTIONS,
  EXPENSE_STATUS_BADGE_MAP,
  EXPENSE_PAYMENT_STATUS_BADGE_MAP,
} from "../../constants/expense.constant";
import { ExpenseCategoryIcon } from "../../components";
import { printExpenseVoucher } from "../../utils/printExpenseVoucher";

export const ExpensesDesktopPage = ({
  expenses = [],
  summary = {},
  totalExpenses = 0,
  hasMore = false,
  isLoading = false,
  filters = {},
  companyFilter,
  isBusinessLevel = false,
  onSearchChange,
  onFilterChange,
  onClearFilters,
  onOpenFilterModal,
  onLoadMore,
  onRefresh,
  onCreate,
  onCategories,
  onLedger,
  onViewAccountLedger,
  onQuickView,
  onOpenDetails,
  onEdit,
  onPay,
  onCancel,
  onDeleteDraft,
}) => {
  const tableContainerRef = useRef(null);

  const hasActiveFilters = Boolean(
    filters.search ||
      (filters.status && filters.status !== "all") ||
      (filters.paymentStatus && filters.paymentStatus !== "all") ||
      (filters.sourceType && filters.sourceType !== "all") ||
      (filters.categoryId && filters.categoryId !== "all") ||
      (filters.paymentMode && filters.paymentMode !== "all") ||
      filters.startDate ||
      filters.endDate ||
      filters.gstOnly === true ||
      filters.gstOnly === "true"
  );

  const statCards = [
    {
      id: "total",
      title: "Total Expenses",
      value: formatCurrency(summary.totalAmount || 0),
      subtitle: `${summary.count || 0} active voucher(s)`,
      icon: Receipt,
      color: "text-primary",
      bg: "bg-primary-soft",
      border: "border-primary/20",
    },
    {
      id: "cash",
      title: "Cash Paid",
      value: formatCurrency(summary.cashPaid || 0),
      subtitle: "Counter & branch vault",
      icon: Wallet,
      color: "text-info",
      bg: "bg-info-soft",
      border: "border-info/20",
    },
    {
      id: "bank",
      title: "Bank Paid",
      value: formatCurrency(summary.bankPaid || 0),
      subtitle: "UPI, NEFT, cheque & card",
      icon: Landmark,
      color: "text-success",
      bg: "bg-success-soft",
      border: "border-success/20",
    },
    {
      id: "due",
      title: "Pending Due",
      value: formatCurrency(summary.dueAmount || 0),
      subtitle: `${(summary.unpaidCount || 0) + (summary.partialCount || 0)} unpaid / partial`,
      icon: AlertCircle,
      color: Number(summary.dueAmount || 0) > 0 ? "text-error" : "text-text-muted",
      bg: Number(summary.dueAmount || 0) > 0 ? "bg-error-soft" : "bg-surface-alt",
      border: Number(summary.dueAmount || 0) > 0 ? "border-error/20" : "border-border",
    },
  ];

  const getPaymentSummary = (exp) => {
    const active = (exp.payments || []).filter((p) => p.status !== "CANCELLED");
    if (active.length === 0) return { label: "Unpaid", detail: "Accrued" };
    if (active.length === 1) {
      const p = active[0];
      return {
        label:
          p.sourceType === "COMPANY_CASH"
            ? "Company Cash (HQ)"
            : p.sourceType === "CASH_COUNTER"
              ? `Cash (${p.cashPartition || "running"})`
              : p.paymentMode || "Bank",
        detail: p.bankAccountSnapshot?.maskedAccountNumber || p.referenceNumber || "",
      };
    }
    return { label: `${active.length} payments`, detail: "Split settlement" };
  };

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── Tier 1: Compact 4-Card KPI Statistics Grid ─────────────────── */}
      <div className="shrink-0">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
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
                    stat.border,
                    stat.color
                  )}
                >
                  <Icon className="size-4.5 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11.5px] font-medium text-text-muted truncate">
                    {stat.title}
                  </div>
                  <div className="text-lg sm:text-xl font-bold text-text leading-tight font-mono tabular-nums truncate">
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
      </div>

      {/* ── Tier 2: Streamlined Single-Row Toolbar ─────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <div className="flex-1 min-w-[220px] sm:min-w-[260px]">
          <UIInput
            type="text"
            isTableSearch
            value={filters.search || ""}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search expense #, title, payee, bill ref..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => onSearchChange("")}
            className="w-full"
          />
        </div>

        <CompanyFilterSelect
          value={companyFilter?.selectedCompanyId || "all"}
          onChange={companyFilter?.setSelectedCompanyId}
          size="md"
          className="w-[170px] sm:w-[190px]"
        />

        <div className="w-[130px]">
          <UISelect
            name="status"
            value={filters.status || "all"}
            onChange={(val) => onFilterChange("status", val)}
            options={EXPENSE_STATUS_OPTIONS}
            placeholder="All Status"
            size="md"
          />
        </div>

        <div className="w-[135px]">
          <UISelect
            name="paymentStatus"
            value={filters.paymentStatus || "all"}
            onChange={(val) => onFilterChange("paymentStatus", val)}
            options={EXPENSE_PAYMENT_STATUS_OPTIONS}
            placeholder="All Payment"
            size="md"
          />
        </div>

        <div className="w-[140px]">
          <UISelect
            name="sourceType"
            value={filters.sourceType || "all"}
            onChange={(val) => onFilterChange("sourceType", val)}
            options={EXPENSE_SOURCE_FILTER_OPTIONS}
            placeholder="All Sources"
            size="md"
          />
        </div>

        <UIButton
          type="button"
          variant="outline"
          size="md"
          startIcon={<Filter className="size-3.5" />}
          onClick={onOpenFilterModal}
        >
          Filters
        </UIButton>

        {hasActiveFilters && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            startIcon={<RotateCcw className="size-3.5" />}
            onClick={onClearFilters}
          >
            Reset
          </UIButton>
        )}

        <UIButton
          type="button"
          variant="outline"
          size="md"
          onClick={onRefresh}
          title="Refresh"
          startIcon={<RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />}
        />

        {isBusinessLevel && (
          <UIButton
            type="button"
            variant="outline"
            size="md"
            startIcon={<BookOpen className="size-3.5" />}
            onClick={onLedger}
          >
            Ledger
          </UIButton>
        )}

        {isBusinessLevel && (
          <UIButton
            type="button"
            variant="outline"
            size="md"
            startIcon={<Tag className="size-3.5" />}
            onClick={onCategories}
          >
            Categories
          </UIButton>
        )}

        <UIButton
          type="button"
          size="md"
          startIcon={<Plus className="size-4" />}
          onClick={onCreate}
        >
          Record Expense
        </UIButton>
      </div>

      {/* ── Tier 3: Scrollable Table Container w/ Infinite Scroll ──────── */}
      <div className="flex-1 min-h-0 bg-surface rounded-xl border border-border overflow-hidden flex flex-col shadow-2xs">
        <UITableScrollArea containerRef={tableContainerRef}>
          <UIInfiniteScroll
            onLoadMore={onLoadMore}
            hasMore={hasMore}
            isLoading={isLoading && expenses.length > 0}
            rootRef={tableContainerRef}
            endMessage={
              expenses.length > 0
                ? `Showing all ${totalExpenses || expenses.length} expense(s)`
                : null
            }
          >
            <UITable stickyHeader className="w-full text-xs">
              <UITableHeader>
                <UITableRow>
                  <UITableHead className="w-[140px]">Voucher #</UITableHead>
                  <UITableHead className="w-[105px]">Date</UITableHead>
                  <UITableHead>Expense & Payee</UITableHead>
                  <UITableHead className="w-[165px]">Category / Account</UITableHead>
                  <UITableHead className="w-[145px]">Payment Source</UITableHead>
                  <UITableHead className="w-[115px] text-right">Amount</UITableHead>
                  <UITableHead className="w-[105px] text-right">Due</UITableHead>
                  <UITableHead className="w-[95px] text-center">Status</UITableHead>
                  <UITableHead className="w-[85px] text-center">Payment</UITableHead>
                  <UITableHead className="w-[56px] text-center">Actions</UITableHead>
                </UITableRow>
              </UITableHeader>

              <UITableBody>
                {isLoading && expenses.length === 0 ? (
                  <UITableLoading colSpan={10} rows={8} />
                ) : expenses.length === 0 ? (
                  <UITableEmpty
                    colSpan={10}
                    title="No expenses recorded"
                    description="Create rent, electricity, utility, or petty cash expenses to reflect automatically in your General Ledger."
                    actionLabel="Record Expense"
                    onAction={onCreate}
                  />
                ) : (
                  expenses.map((exp) => {
                    const payInfo = getPaymentSummary(exp);
                    const canPay = exp.status === "POSTED" && Number(exp.dueAmount) > 0.005;
                    const canDelete = exp.status === "DRAFT";
                    const canCancel = exp.status !== "CANCELLED";

                    return (
                      <UITableRow
                        key={exp._id}
                        className="hover:bg-surface-alt/50 cursor-pointer"
                        onClick={() => onQuickView(exp)}
                      >
                        <UITableCell className="font-mono font-semibold text-text whitespace-nowrap">
                          <div>{exp.expenseNumber}</div>
                          {exp.journalVoucherNumber && (
                            <div className="text-[10px] font-normal text-text-muted">
                              JV: {exp.journalVoucherNumber}
                            </div>
                          )}
                        </UITableCell>

                        <UITableCell className="whitespace-nowrap text-text-muted">
                          {formatISTDate(exp.expenseDate)}
                        </UITableCell>

                        <UITableCell>
                          <div className="font-semibold text-text truncate max-w-[260px]">
                            {exp.title}
                          </div>
                          <div className="text-[10.5px] text-text-muted truncate max-w-[260px]">
                            {exp.payeeName || "—"}
                            {exp.salaryMeta?.employeeCodeSnapshot
                              ? ` (${exp.salaryMeta.employeeCodeSnapshot})`
                              : ""}
                            {exp.branchId?.name ? ` · ${exp.branchId.name}` : ""}
                            {exp.billReferenceNumber ? ` · Ref: ${exp.billReferenceNumber}` : ""}
                          </div>
                        </UITableCell>

                        <UITableCell>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="size-6 rounded-md bg-primary-soft border border-primary/20 flex items-center justify-center text-primary shrink-0">
                              <ExpenseCategoryIcon
                                iconKey={exp.categoryId?.iconKey}
                                className="size-3.5"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="font-medium text-text truncate">
                                {exp.categoryNameSnapshot}
                              </div>
                              {isBusinessLevel && exp.expenseAccountId ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onViewAccountLedger?.(exp);
                                  }}
                                  className="text-[10px] font-mono text-primary hover:underline truncate cursor-pointer"
                                  title="View account history in General Ledger"
                                >
                                  {exp.expenseAccountCodeSnapshot}
                                </button>
                              ) : (
                                <div className="text-[10px] font-mono text-text-muted truncate">
                                  {exp.expenseAccountCodeSnapshot}
                                </div>
                              )}
                            </div>
                          </div>
                        </UITableCell>

                        <UITableCell className="whitespace-nowrap">
                          <div className="font-medium text-text">{payInfo.label}</div>
                          {payInfo.detail && (
                            <div className="text-[10px] font-mono text-text-muted truncate max-w-[130px]">
                              {payInfo.detail}
                            </div>
                          )}
                        </UITableCell>

                        <UITableCell className="text-right font-mono font-bold text-text tabular-nums whitespace-nowrap">
                          <div>{formatCurrency(exp.totalAmount)}</div>
                          {exp.gstAmount > 0 && (
                            <div className="text-[10px] font-normal text-text-muted">
                              GST {formatCurrency(exp.gstAmount)}
                            </div>
                          )}
                        </UITableCell>

                        <UITableCell
                          className={cn(
                            "text-right font-mono font-semibold tabular-nums whitespace-nowrap",
                            Number(exp.dueAmount) > 0.005 ? "text-error" : "text-text-muted"
                          )}
                        >
                          {Number(exp.dueAmount) > 0.005 ? formatCurrency(exp.dueAmount) : "—"}
                        </UITableCell>

                        <UITableCell className="text-center whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                              EXPENSE_STATUS_BADGE_MAP[exp.status] ||
                                "bg-surface-alt border-border text-text"
                            )}
                          >
                            {exp.status}
                          </span>
                        </UITableCell>

                        <UITableCell className="text-center whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                              EXPENSE_PAYMENT_STATUS_BADGE_MAP[exp.paymentStatus] ||
                                "bg-surface-alt border-border text-text"
                            )}
                          >
                            {exp.paymentStatus}
                          </span>
                        </UITableCell>

                        <UITableCell
                          className="text-center"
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
                                onClick={() => onQuickView(exp)}
                              >
                                Quick View
                              </UIDropdownItem>
                              <UIDropdownItem
                                icon={<ExternalLink className="size-3.5" />}
                                onClick={() => onOpenDetails(exp)}
                              >
                                Full Details
                              </UIDropdownItem>
                              {exp.status !== "CANCELLED" && (
                                <UIDropdownItem
                                  icon={<Edit3 className="size-3.5" />}
                                  onClick={() => onEdit(exp)}
                                >
                                  {exp.status === "DRAFT" ? "Edit Draft" : "Edit Notes / Ref"}
                                </UIDropdownItem>
                              )}
                              {canPay && (
                                <UIDropdownItem
                                  icon={<CreditCard className="size-3.5" />}
                                  onClick={() => onPay(exp)}
                                >
                                  Pay Due ({formatCurrency(exp.dueAmount)})
                                </UIDropdownItem>
                              )}
                              <UIDropdownItem
                                icon={<Printer className="size-3.5" />}
                                onClick={() => printExpenseVoucher(exp)}
                              >
                                Print Voucher
                              </UIDropdownItem>
                              {exp.expenseAccountId && (
                                <UIDropdownItem
                                  icon={<BookOpen className="size-3.5 text-primary" />}
                                  onClick={() => onViewAccountLedger?.(exp)}
                                >
                                  View Account Ledger
                                </UIDropdownItem>
                              )}
                              {canCancel && (
                                <UIDropdownItem
                                  icon={<Ban className="size-3.5 text-error" />}
                                  className="text-error"
                                  onClick={() => onCancel(exp)}
                                >
                                  Cancel & Reverse
                                </UIDropdownItem>
                              )}
                              {canDelete && (
                                <UIDropdownItem
                                  icon={<Trash2 className="size-3.5 text-error" />}
                                  className="text-error"
                                  onClick={() => onDeleteDraft(exp)}
                                >
                                  Delete Draft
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

export default ExpensesDesktopPage;
