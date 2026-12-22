import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  RefreshCw,
  ArrowRight,
  ExternalLink,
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
  UIBadge,
  UICheckbox,
} from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import shiftService from "@/features/operations/shifts/services/shiftService";
import businessDayService from "@/features/operations/business-days/services/businessDayService";

const ConfirmReceiptModalContent = ({
  onClose,
  onConfirm,
  isLoading,
  slip,
}) => {
  const navigate = useNavigate();
  const [receiptNote, setReceiptNote] = useState("");
  const [verifiedCountMatch, setVerifiedCountMatch] = useState(true);

  const toBranchId = extractEntityId(slip?.toBranchId);
  const toBranchName =
    slip?.toBranchId?.name || "Receiving Branch";
  const fromBranchName =
    slip?.fromBranchId?.name || "Sending Branch";

  const [checkingShift, setCheckingShift] = useState(Boolean(toBranchId));
  const [openShift, setOpenShift] = useState(null);
  const [openBusinessDay, setOpenBusinessDay] = useState(null);

  const checkDestinationSession = useCallback(async () => {
    if (!toBranchId) {
      setOpenShift(null);
      setOpenBusinessDay(null);
      setCheckingShift(false);
      return;
    }

    setCheckingShift(true);
    try {
      const [shiftRes, dayRes] = await Promise.allSettled([
        shiftService.getOpenShift({ branchId: toBranchId }),
        businessDayService.getOpenBusinessDay(toBranchId),
      ]);

      const resolvedShift =
        shiftRes.status === "fulfilled"
          ? shiftRes.value?.data?.data || null
          : null;
      const resolvedDay =
        dayRes.status === "fulfilled"
          ? dayRes.value?.data?.data || null
          : null;

      setOpenShift(resolvedShift);
      setOpenBusinessDay(resolvedDay);
    } finally {
      setCheckingShift(false);
    }
  }, [toBranchId]);

  useEffect(() => {
    if (!toBranchId) return undefined;
    let active = true;
    Promise.allSettled([
      shiftService.getOpenShift({ branchId: toBranchId }),
      businessDayService.getOpenBusinessDay(toBranchId),
    ])
      .then(([shiftRes, dayRes]) => {
        if (!active) return;
        setOpenShift(
          shiftRes.status === "fulfilled"
            ? shiftRes.value?.data?.data || null
            : null,
        );
        setOpenBusinessDay(
          dayRes.status === "fulfilled"
            ? dayRes.value?.data?.data || null
            : null,
        );
      })
      .finally(() => {
        if (active) setCheckingShift(false);
      });
    return () => {
      active = false;
    };
  }, [toBranchId]);

  const isDayClosing = openBusinessDay?.status === "closing";
  const isDayOpen = openBusinessDay?.status === "open";
  const isShiftOpen = openShift?.status === "open";
  const isShiftReady = Boolean(isDayOpen && isShiftOpen && !isDayClosing);

  const denominations = Array.isArray(slip?.denominations)
    ? slip.denominations.filter((d) => Number(d?.quantity) > 0)
    : [];

  const handleConfirm = (e) => {
    e?.preventDefault();
    if (!isShiftReady || !verifiedCountMatch) return;

    onConfirm?.({
      receivedDenominations: denominations.map((d) => ({
        denomination: Number(d.denomination),
        quantity: Number(d.quantity),
      })),
      receiptNote: receiptNote.trim() || undefined,
      shiftId: openShift?._id || undefined,
    });
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2 pr-8">
          <UIModalTitle>Confirm Cash Receipt</UIModalTitle>
          {slip?.slipNumber && (
            <UIBadge size="xs" color="info" variant="outline">
              {slip.slipNumber}
            </UIBadge>
          )}
        </div>
        <UIModalDescription className="flex items-center gap-1.5 flex-wrap">
          <span>{fromBranchName}</span>
          <ArrowRight className="size-3 text-text-muted" />
          <span className="font-semibold text-text">{toBranchName}</span>
          <span>· Running Counter Drawer</span>
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="confirm-csl-action-form" onSubmit={handleConfirm} className="space-y-4">
          <div className="rounded-xl border border-success/30 bg-success-soft px-4 py-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-success inline-flex items-center gap-2">
              <CheckCircle2 className="size-4 shrink-0" />
              Amount Entering Running Drawer
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-success">
              {formatCurrency(slip?.amount ?? 0)}
            </span>
          </div>

          {checkingShift ? (
            <div className="rounded-xl border border-border bg-surface-alt/60 p-3.5 text-xs text-text-muted flex items-center gap-2.5">
              <RefreshCw className="size-4 animate-spin text-primary shrink-0" />
              <span>Checking active open shift &amp; business day on {toBranchName}...</span>
            </div>
          ) : isShiftReady ? (
            <div className="rounded-xl border border-primary/25 bg-primary-soft/40 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-primary inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" />
                  Active Open Shift Verified
                </span>
                <UIBadge size="xs" color="success" variant="soft">
                  {openShift.shiftNo || "OPEN"}
                </UIBadge>
              </div>
              <p className="text-text-muted text-[11px]">
                Cash will post directly into <strong className="text-text">{openShift.shiftName || openShift.shiftNo}</strong> running drawer and include in shift expected closing cash.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-warning/40 bg-warning-soft p-3.5 text-xs space-y-2.5">
              <div className="flex items-start gap-2.5 text-warning">
                <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    {isDayClosing
                      ? `${toBranchName} Business Day Is Closing`
                      : `Open Today's Shift First on ${toBranchName}`}
                  </p>
                  <p className="text-text-muted text-[11px] leading-relaxed">
                    {isDayClosing
                      ? "Receiving cash slips is blocked while the destination Business Day is closing. Cash stays safe in transit."
                      : "Receiving cash lands directly in the store's Running Counter Drawer, so today's Business Day and an active Shift must be open first. Your cash remains safely in transit until opened."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <UIButton
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={checkDestinationSession}
                  startIcon={<RefreshCw className="size-3" />}
                >
                  Re-check Shift
                </UIButton>
                <UIButton
                  type="button"
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    onClose?.();
                    navigate(ROUTES.SHIFTS);
                  }}
                  endIcon={<ExternalLink className="size-3" />}
                >
                  Go to Shifts
                </UIButton>
              </div>
            </div>
          )}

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
                Count mismatch? Cancel and use <strong className="text-text">Reject Slip</strong> so notes return cleanly to sender&apos;s Frozen Vault.
              </p>
            </div>
          )}

          <UICheckbox
            checked={verifiedCountMatch}
            onChange={(e) => setVerifiedCountMatch(Boolean(e?.target ? e.target.checked : e))}
            disabled={isLoading || !isShiftReady}
            label="I counted the physical sealed cash bag and confirm every note matches the slip"
          />

          <UIInput
            label="Receipt Remarks (Optional)"
            placeholder="e.g. Received bag sealed, counted at counter 1"
            size="sm"
            value={receiptNote}
            onChange={(e) => setReceiptNote(e.target.value.slice(0, 300))}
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
          form="confirm-csl-action-form"
          variant="primary"
          size="sm"
          isLoading={isLoading}
          loadingText="Confirming..."
          disabled={isLoading || checkingShift || !isShiftReady || !verifiedCountMatch}
          startIcon={<CheckCircle2 className="size-3.5" />}
        >
          Confirm into Running Counter
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const ConfirmReceiptModal = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
  slip,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="md"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <ConfirmReceiptModalContent
          key={String(slip?._id || "confirm-csl")}
          onClose={onClose}
          onConfirm={onConfirm}
          isLoading={isLoading}
          slip={slip}
        />
      )}
    </UIModal>
  );
};

const RejectSlipModalContent = ({ onClose, onConfirm, isLoading, slip }) => {
  const [reason, setReason] = useState("");
  const fromBranchName = slip?.fromBranchId?.name || "Sending Branch";

  const handleConfirm = (e) => {
    e?.preventDefault();
    if (reason.trim().length < 2) return;
    onConfirm?.({ reason: reason.trim() });
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center gap-2.5 pr-8">
          <UIModalTitle>Reject Cash Transfer Slip</UIModalTitle>
          <UIBadge size="xs" color="error" variant="soft">
            Returns to Frozen Reserve
          </UIBadge>
        </div>
        <UIModalDescription>
          Reject {slip?.slipNumber || "this slip"} and return all sealed cash back to {fromBranchName}&apos;s Frozen Vault.
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="reject-csl-action-form" onSubmit={handleConfirm} className="space-y-4">
          <div className="rounded-xl border border-error/30 bg-error-soft p-3.5 text-xs text-error flex items-start gap-2.5">
            <XCircle className="size-4 shrink-0 mt-0.5" />
            <span>
              Reverses Step-1 Transit Journal and restores{" "}
              <strong className="font-mono">{formatCurrency(slip?.amount ?? 0)}</strong> back to{" "}
              <strong>{fromBranchName}</strong>&apos;s Frozen Vault (works even if sender&apos;s shift is closed).
            </span>
          </div>

          <UIInput
            label="Rejection Reason *"
            placeholder="e.g. Bag seal broken / denomination mismatch / wrong store"
            size="sm"
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 300))}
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
          form="reject-csl-action-form"
          variant="destructive"
          size="sm"
          isLoading={isLoading}
          loadingText="Rejecting..."
          disabled={isLoading || reason.trim().length < 2}
        >
          Reject &amp; Return to Sender
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const RejectSlipModal = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
  slip,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="md"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <RejectSlipModalContent
          key={String(slip?._id || "reject-csl")}
          onClose={onClose}
          onConfirm={onConfirm}
          isLoading={isLoading}
          slip={slip}
        />
      )}
    </UIModal>
  );
};

const CancelSlipModalContent = ({ onClose, onConfirm, isLoading, slip }) => {
  const [reason, setReason] = useState("");
  const fromBranchName = slip?.fromBranchId?.name || "Sending Branch";

  const handleConfirm = (e) => {
    e?.preventDefault();
    onConfirm?.({ reason: reason.trim() || undefined });
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center gap-2.5 pr-8">
          <UIModalTitle>Cancel Cash Transfer Slip</UIModalTitle>
          <UIBadge size="xs" color="error" variant="soft">
            Reverses Transit JV
          </UIBadge>
        </div>
        <UIModalDescription>
          Void {slip?.slipNumber || "this cash slip"} before physical receipt and restore cash to {fromBranchName}&apos;s Frozen Vault.
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4">
        <form id="cancel-csl-action-form" onSubmit={handleConfirm} className="space-y-4">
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
            onChange={(e) => setReason(e.target.value.slice(0, 300))}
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
          form="cancel-csl-action-form"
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

export const CancelSlipModal = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
  slip,
}) => {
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
          key={String(slip?._id || "cancel-csl")}
          onClose={onClose}
          onConfirm={onConfirm}
          isLoading={isLoading}
          slip={slip}
        />
      )}
    </UIModal>
  );
};
