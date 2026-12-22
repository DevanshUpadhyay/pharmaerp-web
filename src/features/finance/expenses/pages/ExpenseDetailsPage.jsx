import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CreditCard,
  Printer,
  Edit3,
  Ban,
  Send,
  BookOpen,
  Calendar,
  Building2,
  User,
  FileText,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { UIButton, UIConfirmDialog, uiToast } from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency, formatISTDate, formatISTDateTime } from "@/utils";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import { cn } from "@/lib/utils";
import useExpenses from "../hooks/useExpenses";
import {
  EXPENSE_STATUS_BADGE_MAP,
  EXPENSE_PAYMENT_STATUS_BADGE_MAP,
} from "../constants/expense.constant";
import {
  ExpenseCategoryIcon,
  PayExpenseDialog,
  CancelExpenseDialog,
} from "../components";
import { printExpenseVoucher } from "../utils/printExpenseVoucher";

export const ExpenseDetailsPage = () => {
  const { expenseId } = useParams();
  const navigate = useNavigate();
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel = currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const {
    currentExpense,
    isLoadingDetail,
    isMutating,
    loadExpenseById,
    postExpense,
    deleteDraftExpense,
  } = useExpenses();

  const [showPay, setShowPay] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [showPostConfirm, setShowPostConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    loadExpenseById(expenseId);
  }, [expenseId, loadExpenseById]);

  const reload = () => loadExpenseById(expenseId);

  if (isLoadingDetail && (!currentExpense || String(currentExpense._id) !== String(expenseId))) {
    return <div className="p-8 text-center text-xs text-text-muted">Loading expense voucher...</div>;
  }

  if (!currentExpense) {
    return (
      <div className="p-8 text-center space-y-3">
        <div className="text-sm font-semibold text-text">Expense not found</div>
        <UIButton variant="outline" size="sm" onClick={() => navigate(ROUTES.EXPENSES)}>
          Back to Expenses
        </UIButton>
      </div>
    );
  }

  const exp = currentExpense;
  const isDraft = exp.status === "DRAFT";
  const isPosted = exp.status === "POSTED";
  const isCancelled = exp.status === "CANCELLED";
  const canPay = isPosted && Number(exp.dueAmount) > 0.005;
  const payments = Array.isArray(exp.payments) ? exp.payments : [];
  const jvs = Array.isArray(exp.journalVouchers) ? exp.journalVouchers : [];

  const handlePostDraft = async () => {
    try {
      await postExpense(exp._id, { settlementMode: "UNPAID" });
      uiToast.success("Expense Posted", `${exp.expenseNumber} posted to General Ledger.`);
      setShowPostConfirm(false);
      reload();
    } catch (err) {
      uiToast.error("Post Failed", typeof err === "string" ? err : err?.message);
    }
  };

  const handleDeleteDraft = async () => {
    try {
      await deleteDraftExpense(exp._id);
      uiToast.success("Draft Deleted", `${exp.expenseNumber} removed.`);
      navigate(ROUTES.EXPENSES);
    } catch (err) {
      uiToast.error("Delete Failed", typeof err === "string" ? err : err?.message);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 pb-10 space-y-4 text-text">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            startIcon={<ArrowLeft className="size-4" />}
            onClick={() => navigate(ROUTES.EXPENSES)}
          >
            Back
          </UIButton>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold font-mono text-text">{exp.expenseNumber}</h2>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[10.5px] font-semibold border",
                  EXPENSE_STATUS_BADGE_MAP[exp.status] || "bg-surface-alt border-border"
                )}
              >
                {exp.status}
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[10.5px] font-semibold border",
                  EXPENSE_PAYMENT_STATUS_BADGE_MAP[exp.paymentStatus] ||
                    "bg-surface-alt border-border"
                )}
              >
                {exp.paymentStatus}
              </span>
            </div>
            <p className="text-xs text-text-muted truncate">{exp.title}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            startIcon={<Printer className="size-3.5" />}
            onClick={() => printExpenseVoucher(exp)}
          >
            Print
          </UIButton>
          {isBusinessLevel && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              startIcon={<BookOpen className="size-3.5" />}
              onClick={() => {
                const acc = exp.expenseAccountId;
                const accId = acc && typeof acc === "object" ? acc._id : acc;
                if (accId) {
                  const nature = (typeof acc === "object" && acc.accountNature) || "EXPENSE";
                  const rawGroup = typeof acc === "object" ? acc.accountGroupId : null;
                  const groupId =
                    (rawGroup && typeof rawGroup === "object" ? rawGroup._id : rawGroup) || "all";
                  navigate(ROUTES.LEDGER_ACCOUNT_ENTRIES(nature, groupId, accId));
                } else {
                  navigate(ROUTES.LEDGER_TYPE_GROUPS("EXPENSE"));
                }
              }}
            >
              General Ledger
            </UIButton>
          )}
          {!isCancelled && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              startIcon={<Edit3 className="size-3.5" />}
              onClick={() => navigate(ROUTES.EXPENSE_EDIT(exp._id))}
            >
              Edit
            </UIButton>
          )}
          {isDraft && (
            <>
              <UIButton
                type="button"
                size="sm"
                startIcon={<Send className="size-3.5" />}
                onClick={() => setShowPostConfirm(true)}
              >
                Post to Ledger
              </UIButton>
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                className="text-error border-error/30 hover:bg-error-soft"
                startIcon={<Trash2 className="size-3.5" />}
                onClick={() => setShowDeleteConfirm(true)}
              >
                Delete
              </UIButton>
            </>
          )}
          {canPay && (
            <UIButton
              type="button"
              size="sm"
              startIcon={<CreditCard className="size-3.5" />}
              onClick={() => setShowPay(true)}
            >
              Pay Due ({formatCurrency(exp.dueAmount)})
            </UIButton>
          )}
          {!isCancelled && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              className="text-error border-error/30 hover:bg-error-soft"
              startIcon={<Ban className="size-3.5" />}
              onClick={() => setShowCancel(true)}
            >
              Cancel
            </UIButton>
          )}
        </div>
      </div>

      {/* Cancel Blocked Notice */}
      {isPosted && exp.canCancel === false && exp.cancelBlockReason && (
        <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning flex items-start gap-2">
          <ShieldAlert className="size-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Settled / Closed Period Protection</div>
            <div className="mt-0.5">{exp.cancelBlockReason}</div>
          </div>
        </div>
      )}

      {/* Cancellation Banner */}
      {isCancelled && (
        <div className="rounded-xl border border-error/30 bg-error-soft p-3 text-xs text-error">
          <strong>Cancelled on {formatISTDateTime(exp.cancelledAt)}</strong>
          {exp.cancelledByName ? ` by ${exp.cancelledByName}` : ""}
          {exp.cancelReason ? ` — Reason: ${exp.cancelReason}` : ""}
        </div>
      )}

      {/* Top Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-3">
          <div className="text-[11px] text-text-muted">Taxable Value</div>
          <div className="text-lg font-bold font-mono text-text mt-0.5">
            {formatCurrency(exp.taxableAmount)}
          </div>
          <div className="text-[10.5px] text-text-muted">
            {exp.gstAmount > 0
              ? `GST ${exp.gstRate}%: ${formatCurrency(exp.gstAmount)}`
              : "No GST applied"}
          </div>
        </div>
        <div className="bg-surface border border-border rounded-xl p-3">
          <div className="text-[11px] text-text-muted">Total Expense</div>
          <div className="text-lg font-bold font-mono text-text mt-0.5">
            {formatCurrency(exp.totalAmount)}
          </div>
          {Math.abs(exp.roundOffAmount || 0) >= 0.01 && (
            <div className="text-[10.5px] text-text-muted">
              Round off: {formatCurrency(exp.roundOffAmount)}
            </div>
          )}
        </div>
        <div className="bg-surface border border-border rounded-xl p-3">
          <div className="text-[11px] text-text-muted">Paid Amount</div>
          <div className="text-lg font-bold font-mono text-success mt-0.5">
            {formatCurrency(exp.paidAmount)}
          </div>
          <div className="text-[10.5px] text-text-muted">{payments.length} payment record(s)</div>
        </div>
        <div className="bg-surface border border-border rounded-xl p-3">
          <div className="text-[11px] text-text-muted">Balance Due</div>
          <div
            className={cn(
              "text-lg font-bold font-mono mt-0.5",
              Number(exp.dueAmount) > 0.005 ? "text-error" : "text-text-muted"
            )}
          >
            {formatCurrency(exp.dueAmount)}
          </div>
        </div>
      </div>

      {/* Metadata Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface border border-border rounded-xl p-4 space-y-2.5 text-xs shadow-2xs">
          <div className="font-bold text-text flex items-center gap-2">
            <ExpenseCategoryIcon iconKey={exp.categoryId?.iconKey} className="size-4 text-primary" />
            <span>Voucher Classification</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <div className="text-[10.5px] text-text-muted">Category</div>
              <div className="font-semibold text-text">{exp.categoryNameSnapshot}</div>
            </div>
            <div>
              <div className="text-[10.5px] text-text-muted">Ledger Account</div>
              <div className="font-semibold text-text">
                {exp.expenseAccountNameSnapshot}
                <span className="block font-mono text-[10px] text-text-muted">
                  {exp.expenseAccountCodeSnapshot}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-text-muted flex items-center gap-1">
                <Calendar className="size-3" /> Expense Date
              </div>
              <div className="font-semibold text-text">{formatISTDate(exp.expenseDate)}</div>
            </div>
            <div>
              <div className="text-[10.5px] text-text-muted flex items-center gap-1">
                <Building2 className="size-3" /> Branch
              </div>
              <div className="font-semibold text-text">{exp.branchId?.name || "Head Office"}</div>
            </div>
          </div>
          {exp.notes && (
            <div className="pt-2 border-t border-border/60">
              <div className="text-[10.5px] text-text-muted">Notes</div>
              <div className="text-text mt-0.5 whitespace-pre-wrap">{exp.notes}</div>
            </div>
          )}
        </div>

        <div className="bg-surface border border-border rounded-xl p-4 space-y-2.5 text-xs shadow-2xs">
          <div className="font-bold text-text flex items-center gap-2">
            <User className="size-4 text-primary" />
            <span>Payee & Reference</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <div className="text-[10.5px] text-text-muted">Payee / Vendor</div>
              <div className="font-semibold text-text">{exp.payeeName || "—"}</div>
            </div>
            <div>
              <div className="text-[10.5px] text-text-muted">Phone</div>
              <div className="font-mono text-text">{exp.payeePhone || "—"}</div>
            </div>
            <div>
              <div className="text-[10.5px] text-text-muted">GSTIN</div>
              <div className="font-mono text-text">{exp.payeeGstin || "—"}</div>
            </div>
            <div>
              <div className="text-[10.5px] text-text-muted flex items-center gap-1">
                <FileText className="size-3" /> Bill Ref #
              </div>
              <div className="font-mono text-text">{exp.billReferenceNumber || "—"}</div>
            </div>
            {exp.periodMeta?.forMonth && (
              <div>
                <div className="text-[10.5px] text-text-muted">Period Month</div>
                <div className="font-mono font-semibold text-text">{exp.periodMeta.forMonth}</div>
              </div>
            )}
            <div>
              <div className="text-[10.5px] text-text-muted">Created By</div>
              <div className="text-text">
                {exp.createdByName || "Staff"} ({exp.createdFromLevel})
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Settlements Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="text-xs font-bold text-text">Payment Settlements ({payments.length})</div>
          {canPay && (
            <UIButton size="sm" variant="outline" onClick={() => setShowPay(true)}>
              Record Payment
            </UIButton>
          )}
        </div>
        {payments.length === 0 ? (
          <div className="p-6 text-center text-xs text-text-muted">
            No payments recorded yet. This expense is accrued as Unpaid.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-alt/70 border-b border-border text-text-muted">
                <tr>
                  <th className="py-2 px-3 text-left">Paid At</th>
                  <th className="py-2 px-3 text-left">Source</th>
                  <th className="py-2 px-3 text-left">Mode</th>
                  <th className="py-2 px-3 text-left">Account / Ref</th>
                  <th className="py-2 px-3 text-left">JV #</th>
                  <th className="py-2 px-3 text-center">Status</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {payments.map((p, i) => (
                  <tr key={p._id || i}>
                    <td className="py-2 px-3 whitespace-nowrap">{formatISTDateTime(p.paidAt)}</td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {p.sourceType === "CASH_COUNTER"
                        ? `Cash Counter (${p.cashPartition || "running"})`
                        : p.bankAccountSnapshot?.accountName || "Bank Account"}
                    </td>
                    <td className="py-2 px-3 font-semibold">{p.paymentMode}</td>
                    <td className="py-2 px-3 font-mono text-text-muted">
                      {p.bankAccountSnapshot?.maskedAccountNumber ||
                        p.chequeNumber ||
                        p.referenceNumber ||
                        "—"}
                    </td>
                    <td className="py-2 px-3 font-mono">{p.journalVoucherNumber || "—"}</td>
                    <td className="py-2 px-3 text-center">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                          p.status === "CANCELLED"
                            ? "bg-error-soft text-error border-error/20"
                            : "bg-success-soft text-success border-success/20"
                        )}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold">
                      {formatCurrency(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Linked Journal Vouchers (Double-Entry Audit Trail) */}
      {jvs.length > 0 && (
        <div className="space-y-3">
          {jvs.map((jv) => (
            <div
              key={jv._id}
              className="bg-surface border border-border rounded-xl overflow-hidden shadow-2xs"
            >
              <div className="px-4 py-2.5 border-b border-border bg-surface-alt/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-text">{jv.voucherNumber}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold border border-border bg-surface">
                    {jv.voucherType}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold border border-border bg-surface">
                    {jv.status}
                  </span>
                </div>
                <span className="text-text-muted">{formatISTDate(jv.voucherDate)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-surface-alt/40 border-b border-border text-text-muted">
                    <tr>
                      <th className="py-2 px-3 text-left">Ledger Account</th>
                      <th className="py-2 px-3 text-left">Narration</th>
                      <th className="py-2 px-3 text-right">Debit</th>
                      <th className="py-2 px-3 text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(jv.lines || []).map((l, idx) => (
                      <tr key={l._id || idx}>
                        <td className="py-2 px-3">
                          <div className="font-medium text-text">
                            {l.accountId?.accountName || "—"}
                          </div>
                          <div className="text-[10px] font-mono text-text-muted">
                            {l.accountId?.accountCode || ""}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-text-muted">{l.narration || "—"}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {l.debit > 0 ? formatCurrency(l.debit) : "—"}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {l.credit > 0 ? formatCurrency(l.credit) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      <PayExpenseDialog
        isOpen={showPay}
        onClose={() => setShowPay(false)}
        expense={exp}
        isBusinessLevel={isBusinessLevel}
        onSuccess={reload}
      />

      <CancelExpenseDialog
        isOpen={showCancel}
        onClose={() => setShowCancel(false)}
        expense={exp}
        onSuccess={reload}
      />

      <UIConfirmDialog
        isOpen={showPostConfirm}
        onClose={() => setShowPostConfirm(false)}
        onConfirm={handlePostDraft}
        title="Post Draft Expense"
        message={`Post ${exp.expenseNumber} (${formatCurrency(exp.totalAmount)}) as Unpaid to the General Ledger?`}
        confirmLabel={isMutating ? "Posting..." : "Post to Ledger"}
      />

      <UIConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteDraft}
        title="Delete Draft Expense"
        message={`Permanently delete draft ${exp.expenseNumber}?`}
        confirmLabel="Delete Draft"
        variant="danger"
      />
    </div>
  );
};

export default ExpenseDetailsPage;
