import { useState } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIInput,
  UIBadge,
} from "@/components/ui";
import { formatCurrency, getTodayISTString } from "@/utils";

const ConfirmDepositModalContent = ({ onClose, onConfirm, isLoading, slip }) => {
  const [bankReferenceNumber, setBankReferenceNumber] = useState("");
  const [depositConfirmedDate, setDepositConfirmedDate] = useState(() => getTodayISTString());

  const handleConfirm = (e) => {
    e?.preventDefault();
    onConfirm?.({
      bankReferenceNumber: bankReferenceNumber.trim() || undefined,
      depositConfirmedDate: depositConfirmedDate || undefined,
    });
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center gap-2.5 pr-8">
          <UIModalTitle>Confirm Bank Deposit</UIModalTitle>
          {slip?.slipNumber && (
            <UIBadge size="xs" color="info" variant="outline">
              {slip.slipNumber}
            </UIBadge>
          )}
        </div>
        <UIModalDescription>
          Mark this Cash-In-Transit slip as deposited &amp; cleared by the bank.
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="confirm-bds-action-form" onSubmit={handleConfirm} className="space-y-4">
          <div className="rounded-xl border border-success/30 bg-success-soft px-4 py-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-success inline-flex items-center gap-2">
              <CheckCircle2 className="size-4 shrink-0" />
              Net Deposit Amount
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-success">
              {formatCurrency(slip?.remainingAmount ?? slip?.amount ?? 0)}
            </span>
          </div>

          <UIInput
            label="Bank Reference / UTR # (Optional)"
            placeholder="UTR / Bank stamped receipt number"
            size="sm"
            value={bankReferenceNumber}
            onChange={(e) => setBankReferenceNumber(e.target.value)}
            disabled={isLoading}
          />

          <UIInput
            label="Deposit Confirmed Date (IST)"
            type="date"
            size="sm"
            value={depositConfirmedDate}
            onChange={(e) => setDepositConfirmedDate(e.target.value)}
            disabled={isLoading}
          />
        </form>
      </UIModalBody>

      <UIModalFooter className="shrink-0 justify-end gap-2">
        <UIButton variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
          Cancel
        </UIButton>
        <UIButton
          type="submit"
          form="confirm-bds-action-form"
          variant="primary"
          size="sm"
          isLoading={isLoading}
          loadingText="Confirming..."
          startIcon={<CheckCircle2 className="size-3.5" />}
        >
          Confirm Deposit
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const ConfirmDepositModal = ({ isOpen, onClose, onConfirm, isLoading, slip }) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="md"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <ConfirmDepositModalContent
          key={String(slip?._id || "confirm-bds")}
          onClose={onClose}
          onConfirm={onConfirm}
          isLoading={isLoading}
          slip={slip}
        />
      )}
    </UIModal>
  );
};

const CancelSlipModalContent = ({ onClose, onConfirm, isLoading }) => {
  const [reason, setReason] = useState("");

  const handleConfirm = (e) => {
    e?.preventDefault();
    onConfirm?.({ reason: reason.trim() || undefined });
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center gap-2.5 pr-8">
          <UIModalTitle>Cancel Deposit Slip</UIModalTitle>
          <UIBadge size="xs" color="error" variant="soft">
            Reverses Journal
          </UIBadge>
        </div>
        <UIModalDescription>
          Void this bank deposit slip and restore un-withdrawn cash back to Frozen Reserve.
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="cancel-bds-action-form" onSubmit={handleConfirm} className="space-y-4">
          <div className="rounded-xl border border-error/30 bg-error-soft p-3.5 text-xs text-error flex items-start gap-2.5">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>
              This reverses the transit journal voucher and returns remaining bagged notes to the branch&apos;s frozen cash reserve.
            </span>
          </div>

          <UIInput
            label="Cancellation Reason (Optional)"
            placeholder="Why is this slip being cancelled?"
            size="sm"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isLoading}
          />
        </form>
      </UIModalBody>

      <UIModalFooter className="shrink-0 justify-end gap-2">
        <UIButton variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
          Keep Slip
        </UIButton>
        <UIButton
          type="submit"
          form="cancel-bds-action-form"
          variant="destructive"
          size="sm"
          isLoading={isLoading}
          loadingText="Cancelling..."
        >
          Yes, Cancel Slip
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const CancelSlipModal = ({ isOpen, onClose, onConfirm, isLoading }) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="md"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <CancelSlipModalContent
          key="cancel-bds"
          onClose={onClose}
          onConfirm={onConfirm}
          isLoading={isLoading}
        />
      )}
    </UIModal>
  );
};
