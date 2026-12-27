import React, { useEffect, useState } from "react";
import { CreditCard, AlertCircle } from "lucide-react";
import { UIModal, UIButton, UIInput, uiToast } from "@/components/ui";
import { formatCurrency } from "@/utils";
import { round2, EXPENSE_PAYMENT_SOURCE_TYPE } from "../constants/expense.constant";
import { ExpensePaymentSourcePicker } from "./ExpensePaymentSourcePicker";
import useExpenses from "../hooks/useExpenses";

export const PayExpenseDialog = ({
  isOpen,
  onClose,
  expense,
  isBusinessLevel = false,
  onSuccess,
  onPaySubmit,
  isSubmittingExternal = false,
  modalTitle,
}) => {
  const { paymentSources, isLoadingPaymentSources, loadPaymentSources, payExpense, isMutating } =
    useExpenses();
  const isBusy = Boolean(isMutating || isSubmittingExternal);

  const dueAmount = round2(expense?.dueAmount || 0);
  const [amount, setAmount] = useState(dueAmount ? String(dueAmount) : "");
  const [payment, setPayment] = useState({
    sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER,
    cashPartition: "running",
    paymentMode: "CASH",
    bankAccountId: "",
    denominations: [],
    referenceNumber: "",
    chequeNumber: "",
    chequeDate: "",
    note: "",
  });
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!isOpen || !expense) return;
    setAmount(dueAmount > 0 ? String(dueAmount) : "");
    setLocalError("");
    const branchId = expense.branchId?._id || expense.branchId || undefined;
    loadPaymentSources(branchId ? { branchId } : {});
  }, [isOpen, expense?._id, dueAmount, loadPaymentSources]);

  if (!expense) return null;

  const numericAmt = round2(amount);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");

    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      setLocalError("Enter a payment amount greater than zero.");
      return;
    }
    if (numericAmt > dueAmount + 0.005) {
      setLocalError(`Payment cannot exceed balance due (${formatCurrency(dueAmount)}).`);
      return;
    }
    if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT && !payment.bankAccountId) {
      setLocalError("Select a company bank account.");
      return;
    }
    if (
      payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER ||
      payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH
    ) {
      const denomSum = (payment.denominations || []).reduce(
        (s, d) => s + Number(d.denomination) * Number(d.quantity),
        0
      );
      if (Math.abs(denomSum - numericAmt) >= 0.01) {
        setLocalError(
          `Cash denomination total (${formatCurrency(denomSum)}) must equal payment amount (${formatCurrency(numericAmt)}).`
        );
        return;
      }
    }

    try {
      const isCashSource =
        payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER ||
        payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH;
      const submitFn = onPaySubmit || payExpense;
      const updated = await submitFn(expense._id, {
        amount: numericAmt,
        sourceType: payment.sourceType,
        cashPartition:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
            ? payment.cashPartition
            : null,
        paymentMode: isCashSource ? "CASH" : payment.paymentMode,
        branchId:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH
            ? expense.branchId?._id || expense.branchId || undefined
            : expense.branchId?._id || expense.branchId || payment.branchId || undefined,
        bankAccountId:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT
            ? payment.bankAccountId
            : undefined,
        denominations: isCashSource ? payment.denominations : [],
        referenceNumber: payment.referenceNumber || "",
        chequeNumber: payment.chequeNumber || "",
        chequeDate: payment.chequeDate || null,
        note: payment.note || "",
      });
      uiToast.success("Payment Recorded", `${formatCurrency(numericAmt)} paid for ${expense.expenseNumber}.`);
      onSuccess?.(updated);
      onClose();
    } catch (err) {
      setLocalError(typeof err === "string" ? err : err?.message || "Failed to record payment.");
    }
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle || `Pay Expense — ${expense.expenseNumber}`}
      subtitle={`${expense.title} · Due: ${formatCurrency(dueAmount)}`}
      size="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Inline error banner (UIToastContainer sits behind modals) */}
        {localError && (
          <div className="rounded-lg border border-error/30 bg-error-soft p-2.5 text-xs text-error flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{localError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <UIInput
            type="number"
            step="0.01"
            min="0.01"
            max={dueAmount}
            label="Payment Amount (₹)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <div className="flex items-center gap-2 pb-0.5">
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAmount(String(dueAmount))}
            >
              Full Due ({formatCurrency(dueAmount)})
            </UIButton>
            {dueAmount >= 2 && (
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAmount(String(round2(dueAmount / 2)))}
              >
                50%
              </UIButton>
            )}
          </div>
        </div>

        <ExpensePaymentSourcePicker
          paymentSources={paymentSources}
          loading={isLoadingPaymentSources}
          amount={numericAmt}
          value={payment}
          onChange={setPayment}
          isBusinessLevel={isBusinessLevel}
          allowDirectRunningCash={
            expense?.categoryKind === "SALARY" || Boolean(expense?.employeeId)
          }
        />

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <UIButton type="button" variant="outline" onClick={onClose} disabled={isBusy}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            isLoading={isBusy}
            loadingText="Recording..."
            startIcon={<CreditCard className="size-4" />}
          >
            Confirm Payment
          </UIButton>
        </div>
      </form>
    </UIModal>
  );
};

export default PayExpenseDialog;
