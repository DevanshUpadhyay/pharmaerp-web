import React from "react";
import {
  Printer,
  ExternalLink,
  CreditCard,
  Ban,
  Calendar,
  Building2,
  User,
  FileText,
} from "lucide-react";
import {
  UIModal,
  UIButton,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UIScrollableTableCard,
} from "@/components/ui";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import {
  EXPENSE_STATUS_BADGE_MAP,
  EXPENSE_PAYMENT_STATUS_BADGE_MAP,
} from "../constants/expense.constant";
import { printExpenseVoucher } from "../utils/printExpenseVoucher";

export const ExpenseQuickViewDialog = ({
  isOpen,
  onClose,
  expense,
  onOpenDetails,
  onPay,
  onCancel,
}) => {
  if (!expense) return null;

  const payments = Array.isArray(expense.payments) ? expense.payments : [];
  const jvs = Array.isArray(expense.journalVouchers) ? expense.journalVouchers : [];
  const canPay = expense.status === "POSTED" && Number(expense.dueAmount) > 0.005;
  const canCancel = expense.status !== "CANCELLED";

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={expense.expenseNumber || "Expense Voucher"}
      subtitle={expense.title}
      size="2xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-[11px] font-semibold border",
              EXPENSE_STATUS_BADGE_MAP[expense.status] || "bg-surface-alt border-border text-text"
            )}
          >
            {expense.status}
          </span>
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-[11px] font-semibold border",
              EXPENSE_PAYMENT_STATUS_BADGE_MAP[expense.paymentStatus] ||
                "bg-surface-alt border-border text-text"
            )}
          >
            {expense.paymentStatus}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-border bg-surface-alt text-text-muted">
            {expense.categoryNameSnapshot}
          </span>
          <span className="ml-auto font-mono text-[11px] text-text-muted">
            {expense.expenseAccountCodeSnapshot}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-lg border border-border bg-surface-alt/40 p-2.5">
            <div className="text-[11px] text-text-muted">Total Expense</div>
            <div className="text-base font-bold font-mono text-text mt-0.5">
              {formatCurrency(expense.totalAmount)}
            </div>
            {expense.gstAmount > 0 && (
              <div className="text-[10px] text-text-muted">
                Incl. GST {formatCurrency(expense.gstAmount)} ({expense.gstRate}%)
              </div>
            )}
          </div>
          <div className="rounded-lg border border-border bg-surface-alt/40 p-2.5">
            <div className="text-[11px] text-text-muted">Paid Amount</div>
            <div className="text-base font-bold font-mono text-success mt-0.5">
              {formatCurrency(expense.paidAmount)}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-surface-alt/40 p-2.5">
            <div className="text-[11px] text-text-muted">Balance Due</div>
            <div className="text-base font-bold font-mono text-error mt-0.5">
              {formatCurrency(expense.dueAmount)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-lg border border-border p-3 bg-surface">
          <div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <Calendar className="size-3" /> Date
            </div>
            <div className="font-semibold text-text mt-0.5">{formatISTDate(expense.expenseDate)}</div>
          </div>
          <div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <Building2 className="size-3" /> Branch
            </div>
            <div className="font-semibold text-text mt-0.5 truncate">
              {expense.branchId?.name || "Head Office"}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <User className="size-3" /> Payee
            </div>
            <div className="font-semibold text-text mt-0.5 truncate">
              {expense.payeeName || "—"}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <FileText className="size-3" /> Bill Ref
            </div>
            <div className="font-mono font-semibold text-text mt-0.5 truncate">
              {expense.billReferenceNumber || "—"}
            </div>
          </div>
        </div>

        {payments.length > 0 && (
          <UIScrollableTableCard
            bounded={false}
            scrollClassName="max-h-[240px]"
            className="rounded-xl"
            header={
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Payments ({payments.length})
              </span>
            }
          >
            <UITableHeader sticky>
              <UITableRow hoverable={false} className="border-b-0">
                <UITableHead className="py-1.5 px-2.5 text-[10.5px]">Date</UITableHead>
                <UITableHead className="py-1.5 px-2.5 text-[10.5px]">Source</UITableHead>
                <UITableHead className="py-1.5 px-2.5 text-[10.5px]">Mode / Ref</UITableHead>
                <UITableHead align="right" className="py-1.5 px-2.5 text-[10.5px]">Amount</UITableHead>
              </UITableRow>
            </UITableHeader>
            <UITableBody>
              {payments.map((p, idx) => (
                <UITableRow key={p._id || idx}>
                  <UITableCell className="py-1.5 px-2.5 text-[11px]">
                    {formatISTDate(p.paidAt)}
                  </UITableCell>
                  <UITableCell className="py-1.5 px-2.5 text-[11px]">
                    {p.sourceType === "CASH_COUNTER"
                      ? `Cash (${p.cashPartition || "running"})`
                      : p.bankAccountSnapshot?.accountName || "Bank Account"}
                  </UITableCell>
                  <UITableCell mono className="py-1.5 px-2.5 text-[11px]">
                    {p.paymentMode}{" "}
                    {p.bankAccountSnapshot?.maskedAccountNumber || p.referenceNumber || ""}
                  </UITableCell>
                  <UITableCell align="right" mono className="py-1.5 px-2.5 text-[11px] font-semibold">
                    {formatCurrency(p.amount)}
                  </UITableCell>
                </UITableRow>
              ))}
            </UITableBody>
          </UIScrollableTableCard>
        )}

        {jvs.length > 0 && (
          <div className="text-[11px] text-text-muted flex flex-wrap items-center gap-2">
            <span className="font-semibold text-text">Posted Journal Voucher(s):</span>
            {jvs.map((jv) => (
              <span
                key={jv._id}
                className="px-2 py-0.5 rounded bg-surface-alt border border-border font-mono"
              >
                {jv.voucherNumber} ({jv.status})
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-border">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            startIcon={<Printer className="size-3.5" />}
            onClick={() => printExpenseVoucher(expense)}
          >
            Print
          </UIButton>
          {onOpenDetails && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              startIcon={<ExternalLink className="size-3.5" />}
              onClick={() => {
                onClose();
                onOpenDetails(expense);
              }}
            >
              Full Details
            </UIButton>
          )}
          {canPay && onPay && (
            <UIButton
              type="button"
              size="sm"
              startIcon={<CreditCard className="size-3.5" />}
              onClick={() => {
                onClose();
                onPay(expense);
              }}
            >
              Pay Due
            </UIButton>
          )}
          {canCancel && onCancel && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              className="text-error border-error/30 hover:bg-error-soft"
              startIcon={<Ban className="size-3.5" />}
              onClick={() => {
                onClose();
                onCancel(expense);
              }}
            >
              Cancel
            </UIButton>
          )}
        </div>
      </div>
    </UIModal>
  );
};

export default ExpenseQuickViewDialog;
