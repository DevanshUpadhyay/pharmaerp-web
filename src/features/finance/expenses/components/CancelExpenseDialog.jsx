import React, { useEffect, useState } from "react";
import { Ban, ShieldAlert, AlertCircle } from "lucide-react";
import { UIModal, UIButton, uiToast } from "@/components/ui";
import { formatCurrency } from "@/utils";
import useExpenses from "../hooks/useExpenses";

export const CancelExpenseDialog = ({
  isOpen,
  onClose,
  expense,
  onSuccess,
  onCancelSubmit,
  isSubmittingExternal = false,
  modalTitle,
}) => {
  const { cancelExpense, isMutating } = useExpenses();
  const isBusy = Boolean(isMutating || isSubmittingExternal);
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setReason("");
      setLocalError("");
    }
  }, [isOpen, expense?._id]);

  if (!expense) return null;

  const isBlocked = expense.canCancel === false && expense.cancelBlockReason;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    if (reason.trim().length < 2) {
      setLocalError("Please enter a brief cancellation reason.");
      return;
    }

    try {
      const submitFn = onCancelSubmit || cancelExpense;
      const updated = await submitFn(expense._id, reason.trim());
      uiToast.success(
        modalTitle ? "Voucher Cancelled" : "Expense Cancelled",
        `${expense.expenseNumber} reversed cleanly with compensating journal entry.`
      );
      onSuccess?.(updated);
      onClose();
    } catch (err) {
      setLocalError(typeof err === "string" ? err : err?.message || "Failed to cancel expense.");
    }
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle || `Cancel Expense — ${expense.expenseNumber}`}
      subtitle={`${expense.title} · ${formatCurrency(expense.totalAmount)}`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {isBlocked && (
          <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning flex items-start gap-2">
            <ShieldAlert className="size-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Cancellation Blocked</div>
              <div className="mt-0.5">{expense.cancelBlockReason}</div>
            </div>
          </div>
        )}

        {localError && (
          <div className="rounded-lg border border-error/30 bg-error-soft p-2.5 text-xs text-error flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{localError}</span>
          </div>
        )}

        {!isBlocked && (
          <>
            <p className="text-xs text-text-muted leading-relaxed">
              Cancelling this expense creates an immutable reversing Journal Voucher in the General
              Ledger and restores any open-shift Cash Drawer notes atomically. Original audit logs
              remain preserved.
            </p>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-text">
                Cancellation Reason <span className="text-error">*</span>
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Duplicate entry, wrong amount, bill withdrawn..."
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                required
              />
            </div>
          </>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <UIButton type="button" variant="outline" onClick={onClose} disabled={isBusy}>
            Close
          </UIButton>
          {!isBlocked && (
            <UIButton
              type="submit"
              isLoading={isBusy}
              loadingText="Reversing..."
              className="border-error/40 bg-error-soft text-error hover:bg-error-soft/80 font-semibold"
              startIcon={<Ban className="size-4" />}
            >
              Confirm Cancel & Reverse
            </UIButton>
          )}
        </div>
      </form>
    </UIModal>
  );
};

export default CancelExpenseDialog;
