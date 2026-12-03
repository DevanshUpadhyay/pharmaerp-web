import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  UIButton,
  UIModal,
  UIModalBody,
  UIModalDescription,
  UIModalFooter,
  UIModalHeader,
  UIModalTitle,
} from "@/components/ui";

const RejectIncomingPurchaseForm = ({
  incomingPurchase,
  onClose,
  onConfirmReject,
  isSubmitting,
}) => {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Rejection reason is required.");
      return;
    }
    setError("");
    await onConfirmReject?.(incomingPurchase, trimmed);
  };

  return (
    <form onSubmit={handleSubmit}>
      <UIModalHeader>
        <div className="flex items-center gap-3 pr-8">
          <div className="size-10 rounded-xl bg-error-soft text-error flex items-center justify-center shrink-0 border border-error/25">
            <AlertTriangle className="size-5" />
          </div>
          <div>
            <UIModalTitle>Reject Incoming Purchase</UIModalTitle>
            <UIModalDescription>
              Invoice {incomingPurchase.invoiceNo || "-"} from{" "}
              {incomingPurchase.originCompany?.name || "Seller"}
            </UIModalDescription>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="space-y-3">
        <div className="p-3 rounded-xl border border-border bg-surface-alt/60 text-xs flex items-center justify-between">
          <div>
            <div className="text-text-muted">Supplier / Seller</div>
            <div className="font-bold text-text mt-0.5">
              {incomingPurchase.supplier?.businessName ||
                incomingPurchase.originCompany?.name ||
                "-"}
            </div>
          </div>
          <div className="text-right">
            <div className="text-text-muted">Total Amount</div>
            <div className="font-mono font-bold text-text mt-0.5">
              ₹{Number(incomingPurchase.grandTotal || 0).toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-text block">
            Rejection Reason <span className="text-error">*</span>
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error && e.target.value.trim()) setError("");
            }}
            placeholder="Specify why this incoming purchase is being rejected (e.g., wrong batch, rate mismatch, damaged stock)..."
            maxLength={500}
            className="w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-y"
            autoFocus
          />
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-error font-medium">{error}</span>
            <span className="text-text-muted font-mono">{reason.length}/500</span>
          </div>
        </div>
      </UIModalBody>

      <UIModalFooter className="flex items-center justify-end gap-2">
        <UIButton
          type="button"
          variant="ghost"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </UIButton>
        <UIButton
          type="submit"
          variant="destructive"
          isLoading={isSubmitting}
          loadingText="Rejecting..."
          disabled={!reason.trim() || isSubmitting}
        >
          Confirm Reject
        </UIButton>
      </UIModalFooter>
    </form>
  );
};

export const RejectIncomingPurchaseModal = ({
  incomingPurchase,
  isOpen,
  onClose,
  onConfirmReject,
  isSubmitting = false,
}) => {
  if (!isOpen || !incomingPurchase) return null;

  return (
    <UIModal isOpen={isOpen} onClose={isSubmitting ? undefined : onClose} size="md">
      <RejectIncomingPurchaseForm
        key={incomingPurchase._id || incomingPurchase.invoiceNo || "reject"}
        incomingPurchase={incomingPurchase}
        onClose={onClose}
        onConfirmReject={onConfirmReject}
        isSubmitting={isSubmitting}
      />
    </UIModal>
  );
};

export default RejectIncomingPurchaseModal;
