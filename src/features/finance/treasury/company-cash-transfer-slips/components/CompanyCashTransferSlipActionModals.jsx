import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIInput,
  UIAlert,
  UIBadge,
  UICheckbox,
  uiToast,
} from "@/components/ui";
import { formatCurrency } from "@/utils";
import {
  buildDenominationPayload,
  COMPANY_CASH_DENOMINATIONS,
} from "../../cash-management/company-cash/constants/companyCash.constant";

const buildInitMap = (slip) => {
  const map = Object.fromEntries(COMPANY_CASH_DENOMINATIONS.map((d) => [d, 0]));
  for (const d of slip?.denominations || []) {
    map[Number(d.denomination)] = Math.max(0, Number(d.quantity) || 0);
  }
  return map;
};

const ConfirmCompanyReceiptContent = ({
  onClose,
  onConfirm,
  slip,
  isLoading = false,
}) => {
  const [qtyMap] = useState(() => buildInitMap(slip));
  const [verifiedMatch, setVerifiedMatch] = useState(true);
  const [receiptNote, setReceiptNote] = useState("");
  const [formError, setFormError] = useState("");

  const fromBranchName = slip?.fromBranchId?.name || "Sending Branch";
  const denominations = Array.isArray(slip?.denominations)
    ? slip.denominations.filter((d) => Number(d?.quantity) > 0)
    : [];

  const handleConfirm = async (e) => {
    e?.preventDefault();
    setFormError("");
    if (!verifiedMatch) {
      setFormError("Please confirm physical note verification first.");
      return;
    }
    try {
      await onConfirm(slip._id, {
        receivedDenominations: buildDenominationPayload(qtyMap),
        receiptNote: receiptNote.trim() || null,
      });
      uiToast.success(`Confirmed ${formatCurrency(slip.amount)} into Company Cash`);
      onClose();
    } catch (err) {
      setFormError(typeof err === "string" ? err : err?.message || "Confirmation failed");
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2 pr-8">
          <UIModalTitle>Confirm Company Cash Receipt</UIModalTitle>
          {slip?.slipNumber && (
            <UIBadge size="xs" color="info" variant="outline">
              {slip.slipNumber}
            </UIBadge>
          )}
        </div>
        <UIModalDescription className="flex items-center gap-1.5 flex-wrap">
          <span>{fromBranchName} (Reserve Safe)</span>
          <ArrowRight className="size-3 text-text-muted" />
          <span className="font-semibold text-text">Company Cash Vault (Single HQ Pool)</span>
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="confirm-ccs-action-form" onSubmit={handleConfirm} className="space-y-4">
          {formError && (
            <UIAlert
              intent="danger"
              title="Receipt Error"
              description={formError}
              onClose={() => setFormError("")}
            />
          )}

          <div className="rounded-xl border border-success/30 bg-success-soft px-4 py-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-success inline-flex items-center gap-2">
              <CheckCircle2 className="size-4 shrink-0" />
              Amount Entering Company HQ Cash Pool
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-success">
              {formatCurrency(slip?.amount ?? 0)}
            </span>
          </div>

          <div className="rounded-xl border border-primary/25 bg-primary-soft/40 p-3.5 text-xs space-y-1">
            <div className="font-bold text-primary">
              Instant HQ Credit · No Open Shift Required
            </div>
            <p className="text-text-muted text-[11px]">
              Crediting a branch cash transfer posts immediately into the unified <strong className="text-text">Company Cash Pool (CCASH)</strong> and clears <strong className="text-text">SYS-COMPANY-CASH-TRANSIT</strong>.
            </p>
          </div>

          {denominations.length > 0 && (
            <div className="rounded-xl border border-border bg-surface-alt/50 p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Sealed Notes to Count &amp; Verify
              </div>
              <div className="flex flex-wrap gap-1.5">
                {denominations.map((d) => (
                  <span
                    key={d.denomination}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 font-mono text-[11px] text-text"
                  >
                    <strong>₹{d.denomination}</strong>
                    <span className="text-text-muted">× {d.quantity}</span>
                  </span>
                ))}
              </div>
              <p className="text-[10.5px] text-text-muted">
                Count mismatch? Cancel and choose <strong className="text-text">Reject &amp; Return</strong> so exact notes return to {fromBranchName}&apos;s Frozen Vault.
              </p>
            </div>
          )}

          <UICheckbox
            checked={verifiedMatch}
            onChange={(e) => setVerifiedMatch(Boolean(e?.target ? e.target.checked : e))}
            disabled={isLoading}
            label="I physically counted the sealed cash bag and confirm every note matches the transfer slip"
          />

          <UIInput
            label="HQ Receipt Remarks (Optional)"
            placeholder="e.g. Received bag sealed, counted at HQ safe"
            size="sm"
            value={receiptNote}
            onChange={(e) => setReceiptNote(e.target.value.slice(0, 500))}
            disabled={isLoading}
          />
        </form>
      </UIModalBody>

      <UIModalFooter className="shrink-0 justify-end gap-2">
        <UIButton variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
          Close
        </UIButton>
        <UIButton
          type="submit"
          form="confirm-ccs-action-form"
          variant="primary"
          size="sm"
          isLoading={isLoading}
          loadingText="Confirming..."
          disabled={isLoading || !verifiedMatch}
          startIcon={<CheckCircle2 className="size-3.5" />}
        >
          Confirm into Company Cash
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const ConfirmCompanyReceiptModal = ({
  isOpen,
  onClose,
  onConfirm,
  slip,
  isLoading = false,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="md"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && slip && (
        <ConfirmCompanyReceiptContent
          key={`confirm-ccs-${slip._id}`}
          onClose={onClose}
          onConfirm={onConfirm}
          slip={slip}
          isLoading={isLoading}
        />
      )}
    </UIModal>
  );
};

const RejectCompanySlipContent = ({ onClose, onConfirm, slip, isLoading = false }) => {
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const fromBranchName = slip?.fromBranchId?.name || "Sending Branch";

  const handleConfirm = async (e) => {
    e?.preventDefault();
    setFormError("");
    if (reason.trim().length < 2) {
      setFormError("Please enter a rejection reason (minimum 2 characters).");
      return;
    }
    try {
      await onConfirm(slip._id, { reason: reason.trim() });
      uiToast.warning("Transfer rejected and returned to branch reserve safe");
      onClose();
    } catch (err) {
      setFormError(typeof err === "string" ? err : err?.message || "Rejection failed");
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center gap-2.5 pr-8">
          <UIModalTitle>Reject Company Cash Slip</UIModalTitle>
          <UIBadge size="xs" color="error" variant="soft">
            Returns to Frozen Reserve
          </UIBadge>
        </div>
        <UIModalDescription>
          Reject {slip?.slipNumber || "this slip"} and restore all sealed notes back to {fromBranchName}&apos;s Frozen Vault.
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="reject-ccs-action-form" onSubmit={handleConfirm} className="space-y-4">
          {formError && (
            <UIAlert
              intent="danger"
              title="Rejection Error"
              description={formError}
              onClose={() => setFormError("")}
            />
          )}

          <div className="rounded-xl border border-error/30 bg-error-soft p-3.5 text-xs text-error flex items-start gap-2.5">
            <XCircle className="size-4 shrink-0 mt-0.5" />
            <span>
              Reverses Step-1 Transit Journal and restores{" "}
              <strong className="font-mono">{formatCurrency(slip?.amount ?? 0)}</strong> back to{" "}
              <strong>{fromBranchName}</strong>&apos;s Frozen Reserve Vault.
            </span>
          </div>

          <UIInput
            label="Rejection Reason *"
            placeholder="e.g. Bag seal broken / denomination mismatch / wrong batch"
            size="sm"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value.slice(0, 500));
              setFormError("");
            }}
            disabled={isLoading}
          />
        </form>
      </UIModalBody>

      <UIModalFooter className="shrink-0 justify-end gap-2">
        <UIButton variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
          Back
        </UIButton>
        <UIButton
          type="submit"
          form="reject-ccs-action-form"
          variant="destructive"
          size="sm"
          isLoading={isLoading}
          loadingText="Returning..."
          disabled={isLoading || reason.trim().length < 2}
        >
          Reject &amp; Return to Branch
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const RejectCompanySlipModal = ({
  isOpen,
  onClose,
  onConfirm,
  slip,
  isLoading = false,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="md"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && slip && (
        <RejectCompanySlipContent
          key={`reject-ccs-${slip._id}`}
          onClose={onClose}
          onConfirm={onConfirm}
          slip={slip}
          isLoading={isLoading}
        />
      )}
    </UIModal>
  );
};

const CancelCompanySlipContent = ({ onClose, onConfirm, slip, isLoading = false }) => {
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const fromBranchName = slip?.fromBranchId?.name || "Sending Branch";

  const handleConfirm = async (e) => {
    e?.preventDefault();
    setFormError("");
    try {
      await onConfirm(slip._id, { reason: reason.trim() || null });
      uiToast.warning("Transfer cancelled and notes restored to branch reserve safe");
      onClose();
    } catch (err) {
      setFormError(typeof err === "string" ? err : err?.message || "Cancellation failed");
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center gap-2.5 pr-8">
          <UIModalTitle>Cancel Company Cash Slip</UIModalTitle>
          <UIBadge size="xs" color="error" variant="soft">
            Reverses Transit JV
          </UIBadge>
        </div>
        <UIModalDescription>
          Void {slip?.slipNumber || "this slip"} before HQ confirmation and restore cash to {fromBranchName}&apos;s Frozen Vault.
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="cancel-ccs-action-form" onSubmit={handleConfirm} className="space-y-4">
          {formError && (
            <UIAlert
              intent="danger"
              title="Cancellation Error"
              description={formError}
              onClose={() => setFormError("")}
            />
          )}

          <div className="rounded-xl border border-error/30 bg-error-soft p-3.5 text-xs text-error flex items-start gap-2.5">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>
              Restores{" "}
              <strong className="font-mono">{formatCurrency(slip?.amount ?? 0)}</strong> back into{" "}
              <strong>{fromBranchName}</strong>&apos;s Frozen Reserve Vault and reverses the dispatch transit journal entry.
            </span>
          </div>

          <UIInput
            label="Cancellation Reason (Optional)"
            placeholder="Why is this cash transfer slip being cancelled?"
            size="sm"
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 500))}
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
          form="cancel-ccs-action-form"
          variant="destructive"
          size="sm"
          isLoading={isLoading}
          loadingText="Cancelling..."
          startIcon={<RotateCcw className="size-3.5" />}
        >
          Yes, Cancel Slip
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const CancelCompanySlipModal = ({
  isOpen,
  onClose,
  onConfirm,
  slip,
  isLoading = false,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="md"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && slip && (
        <CancelCompanySlipContent
          key={`cancel-ccs-${slip._id}`}
          onClose={onClose}
          onConfirm={onConfirm}
          slip={slip}
          isLoading={isLoading}
        />
      )}
    </UIModal>
  );
};
