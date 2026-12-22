import React from "react";
import {
  Plus,
  Search,
  Filter,
  Eye,
  CreditCard,
  Ban,
  BookOpen,
  Tag,
} from "lucide-react";
import { UIButton, UIInput, UIInfiniteScroll, UIEmptyState } from "@/components/ui";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import {
  EXPENSE_STATUS_BADGE_MAP,
  EXPENSE_PAYMENT_STATUS_BADGE_MAP,
} from "../../constants/expense.constant";
import { ExpenseCategoryIcon } from "../../components";

export const ExpensesMobilePage = ({
  expenses = [],
  summary = {},
  totalExpenses = 0,
  hasMore = false,
  isLoading = false,
  search = "",
  onSearchChange,
  onOpenFilters,
  onLoadMore,
  onCreate,
  onCategories,
  onLedger,
  onQuickView,
  onPay,
  onCancel,
  onOpenDetails,
  isBusinessLevel = false,
}) => {
  return (
    <div className="flex flex-col gap-3 p-3 pb-20 text-text bg-bg min-h-full">
      {/* Compact 2x2 Summary Grid */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Total Spend</div>
          <div className="text-sm font-bold font-mono text-text mt-0.5">
            {formatCurrency(summary.totalAmount || 0)}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Pending Due</div>
          <div className="text-sm font-bold font-mono text-error mt-0.5">
            {formatCurrency(summary.dueAmount || 0)}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Cash Paid</div>
          <div className="text-sm font-bold font-mono text-text mt-0.5">
            {formatCurrency(summary.cashPaid || 0)}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Bank Paid</div>
          <div className="text-sm font-bold font-mono text-text mt-0.5">
            {formatCurrency(summary.bankPaid || 0)}
          </div>
        </div>
      </div>

      {/* Search + Quick Actions */}
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <UIInput
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search expense, payee, ref..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="sm"
            isClearable
            onClear={() => onSearchChange("")}
          />
        </div>
        <UIButton
          variant="outline"
          size="sm"
          startIcon={<Filter className="size-3.5" />}
          onClick={onOpenFilters}
        >
          Filter
        </UIButton>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        <UIButton
          size="sm"
          startIcon={<Plus className="size-3.5" />}
          onClick={onCreate}
        >
          Record Expense
        </UIButton>
        {isBusinessLevel && (
          <UIButton
            variant="outline"
            size="sm"
            startIcon={<BookOpen className="size-3.5" />}
            onClick={onLedger}
          >
            General Ledger
          </UIButton>
        )}
        {isBusinessLevel && (
          <UIButton
            variant="outline"
            size="sm"
            startIcon={<Tag className="size-3.5" />}
            onClick={onCategories}
          >
            Categories
          </UIButton>
        )}
      </div>

      {/* Expense Cards */}
      {!isLoading && expenses.length === 0 ? (
        <UIEmptyState
          title="No expenses found"
          description="Record store rent, staff salary, electricity, or counter expenses."
          actionLabel="Record Expense"
          onAction={onCreate}
        />
      ) : (
        <div className="space-y-2.5">
          {expenses.map((exp) => {
            const canPay = exp.status === "POSTED" && Number(exp.dueAmount) > 0.005;
            return (
              <div
                key={exp._id}
                className="rounded-xl border border-border bg-surface p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="size-8 rounded-lg bg-primary-soft border border-primary/20 flex items-center justify-center text-primary shrink-0">
                      <ExpenseCategoryIcon iconKey={exp.categoryId?.iconKey} className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-xs font-bold text-text truncate cursor-pointer"
                        onClick={() => onOpenDetails(exp)}
                      >
                        {exp.title}
                      </div>
                      <div className="text-[11px] text-text-muted flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono">{exp.expenseNumber}</span>
                        <span>·</span>
                        <span>{formatISTDate(exp.expenseDate)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold font-mono text-text">
                      {formatCurrency(exp.totalAmount)}
                    </div>
                    {exp.dueAmount > 0.005 && (
                      <div className="text-[10px] font-mono text-error">
                        Due {formatCurrency(exp.dueAmount)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[10px] font-semibold border",
                      EXPENSE_STATUS_BADGE_MAP[exp.status] || "bg-surface-alt border-border"
                    )}
                  >
                    {exp.status}
                  </span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[10px] font-semibold border",
                      EXPENSE_PAYMENT_STATUS_BADGE_MAP[exp.paymentStatus] ||
                        "bg-surface-alt border-border"
                    )}
                  >
                    {exp.paymentStatus}
                  </span>
                  <span className="text-[10px] text-text-muted truncate">
                    {exp.categoryNameSnapshot}
                    {exp.payeeName ? ` · ${exp.payeeName}` : ""}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t border-border/60">
                  <UIButton
                    variant="ghost"
                    size="sm"
                    startIcon={<Eye className="size-3.5" />}
                    onClick={() => onQuickView(exp)}
                  >
                    View
                  </UIButton>
                  {canPay && (
                    <UIButton
                      variant="outline"
                      size="sm"
                      startIcon={<CreditCard className="size-3.5" />}
                      onClick={() => onPay(exp)}
                    >
                      Pay
                    </UIButton>
                  )}
                  {exp.status !== "CANCELLED" && (
                    <UIButton
                      variant="ghost"
                      size="sm"
                      className="text-error"
                      startIcon={<Ban className="size-3.5" />}
                      onClick={() => onCancel(exp)}
                    >
                      Cancel
                    </UIButton>
                  )}
                </div>
              </div>
            );
          })}
          <UIInfiniteScroll
            hasMore={hasMore}
            isLoading={isLoading}
            onLoadMore={onLoadMore}
            endMessage={
              expenses.length > 0 ? `Showing all ${totalExpenses || expenses.length} expenses` : null
            }
          />
        </div>
      )}
    </div>
  );
};

export default ExpensesMobilePage;
