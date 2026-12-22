import { Plus, Search, Printer, CreditCard } from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UIInfiniteScroll,
  UIEmptyState,
} from "@/components/ui";
import { formatCurrency, formatISTDate } from "@/utils";
import {
  SALARY_NATURE_BADGE_MAP,
  resolveSalaryDisplayStatus,
  formatSalaryMonthLabel,
} from "../../constants/salary.constant";
import { printSalarySlip } from "../../utils/printSalarySlip";

export const SalariesMobilePage = ({
  salaries = [],
  summary = {},
  hasMore = false,
  isLoading = false,
  search = "",
  month = "",
  defaultMonth = "",
  monthOptions = [],
  canCreate = false,
  canPay = false,
  onSearchChange,
  onMonthChange,
  onLoadMore,
  onCreate,
  onViewDetails,
  onPayDue,
}) => {
  return (
    <div className="flex flex-col gap-3 p-3 pb-20 text-text bg-bg min-h-full">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Disbursed</div>
          <div className="text-sm font-bold font-mono text-success mt-0.5">
            {formatCurrency(summary.totalPaidOut ?? summary.totalPaid ?? 0)}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Cash / Bank Split</div>
          <div className="text-xs font-bold font-mono text-text mt-1 truncate">
            {formatCurrency(summary.cashPaid || 0)} / {formatCurrency(summary.bankPaid || 0)}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <UIInput
            type="text"
            size="sm"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search staff or voucher #..."
            startIcon={<Search className="size-3.5 text-text-muted" />}
          />
        </div>
        <div className="w-[155px] shrink-0">
          <UISelect
            name="mobileSalaryMonth"
            size="sm"
            value={month || defaultMonth || "all"}
            onChange={(val) => onMonthChange(val)}
            options={monthOptions}
            placeholder="Month"
          />
        </div>
        {canCreate && (
          <UIButton
            type="button"
            size="sm"
            startIcon={<Plus className="size-3.5" />}
            onClick={onCreate}
          >
            Pay
          </UIButton>
        )}
      </div>

      <UIInfiniteScroll onLoadMore={onLoadMore} hasMore={hasMore} isLoading={isLoading}>
        {!isLoading && salaries.length === 0 ? (
          <UIEmptyState
            title={
              month && month !== "all"
                ? `No salaries for ${formatSalaryMonthLabel(month)}`
                : "No salary records"
            }
            description={
              month && month !== "all"
                ? "Switch to All Months or record a new salary payout."
                : "Pay monthly salary or cash advance for branch staff via Cash, Bank, or Split."
            }
            actionLabel={
              month && month !== "all"
                ? "Show All Months"
                : canCreate
                  ? "Record Salary"
                  : undefined
            }
            onAction={
              month && month !== "all"
                ? () => onMonthChange("all")
                : canCreate
                  ? onCreate
                  : undefined
            }
          />
        ) : (
          <div className="space-y-2.5">
            {salaries.map((sal) => {
              const meta = sal.salaryMeta || {};
              const empObj =
                sal.employeeId && typeof sal.employeeId === "object" ? sal.employeeId : {};
              const empName =
                meta.employeeNameSnapshot || empObj.fullName || sal.payeeName || "Staff";
              const natureMeta = SALARY_NATURE_BADGE_MAP[meta.paymentNature] || {
                label: "Salary",
                color: "neutral",
              };
              const displayStatus = resolveSalaryDisplayStatus(sal);

              return (
                <div
                  key={sal._id}
                  onClick={() => onViewDetails(sal)}
                  className="rounded-xl border border-border bg-surface p-3 space-y-2 active:bg-surface-alt/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-text truncate">{empName}</div>
                      <div className="text-[11px] font-mono text-text-muted">
                        {sal.expenseNumber} · {meta.payPeriodMonth || formatISTDate(sal.expenseDate)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <UIBadge size="xs" color={displayStatus.color} variant="dot">
                        {displayStatus.label}
                      </UIBadge>
                      <UIBadge size="xs" color={natureMeta.color} variant="soft">
                        {natureMeta.label}
                      </UIBadge>
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60 text-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div>
                      <span className="font-mono font-bold text-text">
                        {formatCurrency(sal.totalAmount || 0)}
                      </span>
                      {Number(sal.dueAmount || 0) > 0.005 && (
                        <span className="ml-2 text-[11px] text-error font-mono">
                          Due: {formatCurrency(sal.dueAmount)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <UIButton
                        size="xs"
                        variant="ghost"
                        startIcon={<Printer className="size-3" />}
                        onClick={() => printSalarySlip(sal)}
                      >
                        Slip
                      </UIButton>
                      {canPay && sal.status === "POSTED" && Number(sal.dueAmount || 0) > 0.005 && (
                        <UIButton
                          size="xs"
                          variant="primary"
                          startIcon={<CreditCard className="size-3" />}
                          onClick={() => onPayDue(sal)}
                        >
                          Pay Due
                        </UIButton>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </UIInfiniteScroll>
    </div>
  );
};

export default SalariesMobilePage;
