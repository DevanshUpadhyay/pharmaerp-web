import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Printer,
  CheckCircle2,
  XCircle,
  Banknote,
  BookOpen,
  ExternalLink,
} from "lucide-react";
import {
  UIButton,
  UIBadge,
  UIAlert,
  UIKeyValueList,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UISkeleton,
  PermissionGate,
  uiToast,
} from "@/components/ui";
import { API_STATUS, ROUTES } from "@/constants";
import {
  formatCurrency,
  formatISTDate,
  formatISTDateTime,
} from "@/utils";
import { useNavigationPipeline } from "@/contexts";
import useBranch from "@/features/branch/hooks/useBranch";
import { extractEntityId } from "@/features/employees/constants/employee.constant";

import useCashTransferSlip from "../hooks/useCashTransferSlip";
import { printCashTransferSlip } from "../utils/printCashTransferSlip";
import {
  ConfirmReceiptModal,
  RejectSlipModal,
  CancelSlipModal,
} from "../components/CashTransferSlipActionModals";

const STATUS_META = {
  PREPARED: { color: "warning", label: "In Transit" },
  RECEIVED: { color: "success", label: "Received" },
  REJECTED: { color: "error", label: "Rejected" },
  CANCELLED: { color: "error", label: "Cancelled" },
};

const formatActor = (u, fallback = "—") => {
  if (!u) return fallback;
  if (typeof u === "string") return u;
  return u.fullName || u.name || u.email || fallback;
};

const CashTransferSlipDetailsPage = () => {
  const { slipId } = useParams();
  const navigate = useNavigate();
  const { isBusinessLevel } = useNavigationPipeline();
  const { currentBranch } = useBranch();

  const {
    managedCashTransferSlip,
    getCashTransferSlipById,
    confirmCashTransferReceipt,
    rejectCashTransferSlip,
    cancelCashTransferSlip,
    getByIdStatus,
    confirmReceiptStatus,
    rejectStatus,
    cancelStatus,
    error,
    clearManagedCashTransferSlip,
    clearError,
  } = useCashTransferSlip();

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  const fetchDetails = useCallback(() => {
    if (slipId) {
      getCashTransferSlipById(slipId).catch(() => {});
    }
  }, [slipId, getCashTransferSlipById]);

  useEffect(() => {
    fetchDetails();
    return () => {
      clearManagedCashTransferSlip();
      clearError();
    };
  }, [fetchDetails, clearManagedCashTransferSlip, clearError]);

  const slip = managedCashTransferSlip;
  const isLoading = getByIdStatus === API_STATUS.LOADING && !slip;
  const myBranchId = extractEntityId(currentBranch);
  const fromBranchId = extractEntityId(slip?.fromBranchId);
  const toBranchId = extractEntityId(slip?.toBranchId);

  const isPrepared = slip?.status === "PREPARED";
  const canConfirmOrReject =
    isPrepared && (isBusinessLevel || String(myBranchId) === String(toBranchId));
  const canCancel =
    isPrepared && (isBusinessLevel || String(myBranchId) === String(fromBranchId));

  const denominations = useMemo(() => {
    const raw = Array.isArray(slip?.denominations) ? slip.denominations : [];
    return [...raw].sort((a, b) => Number(b.denomination) - Number(a.denomination));
  }, [slip]);

  const totalNotes = denominations.reduce(
    (sum, d) => sum + (Number(d.quantity) || 0),
    0,
  );

  const handleConfirm = async (payload) => {
    try {
      await confirmCashTransferReceipt(slipId, payload);
      uiToast.success(
        "Cash Receipt Confirmed",
        "Cash added to active shift running counter drawer.",
      );
      setIsConfirmModalOpen(false);
      fetchDetails();
    } catch (err) {
      uiToast.error("Confirmation Failed", typeof err === "string" ? err : err?.message);
    }
  };

  const handleReject = async (payload) => {
    try {
      await rejectCashTransferSlip(slipId, payload);
      uiToast.warning(
        "Cash Slip Rejected",
        "Transit JV reversed and cash restored to sender frozen reserve.",
      );
      setIsRejectModalOpen(false);
      fetchDetails();
    } catch (err) {
      uiToast.error("Rejection Failed", typeof err === "string" ? err : err?.message);
    }
  };

  const handleCancel = async (payload) => {
    try {
      await cancelCashTransferSlip(slipId, payload);
      uiToast.warning(
        "Cash Slip Cancelled",
        "Cash returned to sender branch frozen reserve.",
      );
      setIsCancelModalOpen(false);
      fetchDetails();
    } catch (err) {
      uiToast.error("Cancellation Failed", typeof err === "string" ? err : err?.message);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-5xl mx-auto w-full space-y-4">
        <UISkeleton className="h-16 rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <UISkeleton className="h-48 rounded-2xl" />
          <UISkeleton className="h-48 rounded-2xl" />
        </div>
        <UISkeleton className="h-56 rounded-2xl" />
      </div>
    );
  }

  if (!slip) {
    return (
      <div className="p-6 max-w-3xl mx-auto w-full space-y-4">
        <UIAlert
          intent="danger"
          title="Cash Transfer Slip Not Found"
          description={error || "Unable to load details for this cash transfer slip."}
        />
        <UIButton
          variant="outline"
          size="sm"
          startIcon={<ArrowLeft className="size-4" />}
          onClick={() => navigate(ROUTES.CASH_TRANSFER_SLIPS)}
        >
          Back to Cash Transfer Slips
        </UIButton>
      </div>
    );
  }

  const statusMeta = STATUS_META[slip.status] || {
    color: "info",
    label: slip.status || "PREPARED",
  };
  const dispatchJv =
    slip.dispatchJournalVoucherId && typeof slip.dispatchJournalVoucherId === "object"
      ? slip.dispatchJournalVoucherId
      : null;
  const receiptJv =
    slip.receiptJournalVoucherId && typeof slip.receiptJournalVoucherId === "object"
      ? slip.receiptJournalVoucherId
      : null;
  const reversalJv =
    slip.reversalJournalVoucherId && typeof slip.reversalJournalVoucherId === "object"
      ? slip.reversalJournalVoucherId
      : null;
  const dispatchCashTx =
    slip.dispatchCashTransactionId && typeof slip.dispatchCashTransactionId === "object"
      ? slip.dispatchCashTransactionId
      : null;
  const reversalCashTx =
    slip.reversalCashTransactionId && typeof slip.reversalCashTransactionId === "object"
      ? slip.reversalCashTransactionId
      : null;
  const receiptCashTx =
    slip.receiptCashTransactionId && typeof slip.receiptCashTransactionId === "object"
      ? slip.receiptCashTransactionId
      : null;

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-5 space-y-4 text-text font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <UIButton
            variant="ghost"
            size="sm"
            onClick={() => navigate(ROUTES.CASH_TRANSFER_SLIPS)}
            className="p-2"
          >
            <ArrowLeft className="size-4" />
          </UIButton>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold font-mono text-text">
                {slip.slipNumber}
              </h1>
              <UIBadge size="xs" color={statusMeta.color} variant="dot">
                {statusMeta.label}
              </UIBadge>
              <UIBadge size="xs" color="info" variant="soft">
                Frozen → Running
              </UIBadge>
            </div>
            <p className="text-xs text-text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>{slip.fromBranchId?.name || "Sending Branch"}</span>
              <ArrowRight className="size-3" />
              <span className="font-semibold text-text">
                {slip.toBranchId?.name || "Receiving Branch"}
              </span>
              <span>· {formatISTDate(slip.slipDate || slip.createdAt)}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            variant="outline"
            size="sm"
            startIcon={<Printer className="size-3.5" />}
            onClick={() => printCashTransferSlip(slip)}
          >
            Print Slip
          </UIButton>

          {isPrepared && (
            <PermissionGate permission="cash-transfer-slip:update">
              <>
                {canCancel && (
                  <UIButton
                    variant="outline"
                    size="sm"
                    className="text-error border-error/40 hover:bg-error-soft"
                    startIcon={<XCircle className="size-3.5" />}
                    onClick={() => setIsCancelModalOpen(true)}
                  >
                    Cancel
                  </UIButton>
                )}
                {canConfirmOrReject && (
                  <>
                    <UIButton
                      variant="outline"
                      size="sm"
                      className="text-error border-error/40 hover:bg-error-soft"
                      startIcon={<XCircle className="size-3.5" />}
                      onClick={() => setIsRejectModalOpen(true)}
                    >
                      Reject
                    </UIButton>
                    <UIButton
                      variant="primary"
                      size="sm"
                      startIcon={<CheckCircle2 className="size-3.5" />}
                      onClick={() => setIsConfirmModalOpen(true)}
                    >
                      Confirm Receipt
                    </UIButton>
                  </>
                )}
              </>
            </PermissionGate>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <UIKeyValueList
          title="Dispatch Details (Frozen Vault Reserve)"
          layout="bordered"
          size="sm"
          items={[
            { label: "From Branch", value: slip.fromBranchId?.name || "—" },
            { label: "Source Partition", value: "FROZEN RESERVE" },
            { label: "Prepared By", value: formatActor(slip.createdBy) },
            { label: "Created At (IST)", value: formatISTDateTime(slip.createdAt), mono: true },
            { label: "Carrier Name", value: slip.carrierName || "—" },
            { label: "Bag / Seal Ref", value: slip.bagSealReference || "—", mono: Boolean(slip.bagSealReference) },
            { label: "Narration", value: slip.narration || "—" },
          ]}
        />

        <UIKeyValueList
          title="Receipt Details (Open-Shift Running Counter)"
          layout="bordered"
          size="sm"
          items={[
            { label: "To Branch", value: slip.toBranchId?.name || "—" },
            { label: "Target Partition", value: "RUNNING COUNTER" },
            { label: "Amount", value: formatCurrency(slip.amount || 0), mono: true },
            {
              label: "Target Shift",
              value: slip.toShiftId?.shiftNo
                ? `${slip.toShiftId.shiftNo} ${slip.toShiftId.shiftName || ""}`.trim()
                : "Pending open shift receipt",
              mono: Boolean(slip.toShiftId?.shiftNo),
            },
            { label: "Received By", value: formatActor(slip.receivedBy, "Pending") },
            {
              label: "Received At (IST)",
              value: slip.receivedAt ? formatISTDateTime(slip.receivedAt) : "In Transit",
              mono: Boolean(slip.receivedAt),
            },
            {
              label: slip.status === "REJECTED" ? "Rejection Reason" : slip.status === "CANCELLED" ? "Cancel Reason" : "Receipt Note",
              value:
                slip.rejectionReason ||
                slip.cancellationReason ||
                slip.receiptNote ||
                "—",
            },
          ]}
        />
      </div>

      <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-border bg-surface-alt/50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
            <Banknote className="size-4 text-primary" />
            <span>Sealed Currency Breakdown</span>
          </div>
          <span className="font-mono text-xs font-bold text-primary">
            {totalNotes} notes · {formatCurrency(slip.amount || 0)}
          </span>
        </div>
        <UITable>
          <UITableHeader>
            <UITableRow>
              <UITableHead>Denomination</UITableHead>
              <UITableHead align="center">Quantity</UITableHead>
              <UITableHead align="right">Subtotal</UITableHead>
            </UITableRow>
          </UITableHeader>
          <UITableBody>
            {denominations.map((d, idx) => {
              const note = Number(d.denomination) || 0;
              const qty = Number(d.quantity) || 0;
              return (
                <UITableRow key={`${note}-${idx}`}>
                  <UITableCell mono className="font-bold">
                    ₹{note}
                  </UITableCell>
                  <UITableCell align="center" mono>
                    × {qty}
                  </UITableCell>
                  <UITableCell align="right" mono className="font-bold">
                    {formatCurrency(d.subtotal ?? note * qty)}
                  </UITableCell>
                </UITableRow>
              );
            })}
          </UITableBody>
        </UITable>
      </div>

      {(dispatchJv || receiptJv || reversalJv || dispatchCashTx || receiptCashTx || reversalCashTx) && (
        <div className="rounded-2xl border border-border bg-surface p-4 flex flex-wrap gap-3 items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted inline-flex items-center gap-2">
            <BookOpen className="size-4 text-primary" />
            Ledger Journal Vouchers &amp; Cash Transactions
          </span>
          <div className="flex flex-wrap gap-2">
            {dispatchCashTx?.transactionNumber && (
              <UIBadge size="xs" color="info" variant="outline">
                Send Cash Tx (Outward): {dispatchCashTx.transactionNumber} ({dispatchCashTx.status || "POSTED"})
              </UIBadge>
            )}
            {reversalCashTx?.transactionNumber && (
              <UIBadge size="xs" color="warning" variant="outline">
                Return Cash Tx (Inward): {reversalCashTx.transactionNumber} ({reversalCashTx.status || "POSTED"})
              </UIBadge>
            )}
            {receiptCashTx?.transactionNumber && (
              <UIBadge size="xs" color="success" variant="outline">
                Receive Cash Tx (Inward): {receiptCashTx.transactionNumber}
              </UIBadge>
            )}
            {dispatchJv?._id && (
              <UIButton
                size="xs"
                variant="outline"
                endIcon={<ExternalLink className="size-3" />}
                onClick={() => navigate(`/finance/journal-vouchers/${dispatchJv._id}`)}
              >
                Dispatch JV: {dispatchJv.voucherNumber}
              </UIButton>
            )}
            {reversalJv?._id && (
              <UIButton
                size="xs"
                variant="outline"
                endIcon={<ExternalLink className="size-3" />}
                onClick={() => navigate(`/finance/journal-vouchers/${reversalJv._id}`)}
              >
                Reversal JV: {reversalJv.voucherNumber}
              </UIButton>
            )}
            {receiptJv?._id && (
              <UIButton
                size="xs"
                variant="outline"
                endIcon={<ExternalLink className="size-3" />}
                onClick={() => navigate(`/finance/journal-vouchers/${receiptJv._id}`)}
              >
                Receipt JV: {receiptJv.voucherNumber}
              </UIButton>
            )}
          </div>
        </div>
      )}

      <ConfirmReceiptModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        slip={slip}
        isLoading={confirmReceiptStatus === API_STATUS.LOADING}
        onConfirm={handleConfirm}
      />
      <RejectSlipModal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        slip={slip}
        isLoading={rejectStatus === API_STATUS.LOADING}
        onConfirm={handleReject}
      />
      <CancelSlipModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        slip={slip}
        isLoading={cancelStatus === API_STATUS.LOADING}
        onConfirm={handleCancel}
      />
    </div>
  );
};

export default CashTransferSlipDetailsPage;
