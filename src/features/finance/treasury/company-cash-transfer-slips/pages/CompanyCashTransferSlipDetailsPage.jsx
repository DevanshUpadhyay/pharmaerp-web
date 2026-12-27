import { useEffect, useState, useCallback, useMemo } from "react";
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
  RotateCcw,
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
import { formatCurrency, formatISTDate, formatISTDateTime } from "@/utils";
import { useCompanyFilter } from "@/hooks";
import useCompanyCashTransferSlip from "../hooks/useCompanyCashTransferSlip";
import { printCompanyCashTransferSlip } from "../utils/printCompanyCashTransferSlip";
import {
  ConfirmCompanyReceiptModal,
  RejectCompanySlipModal,
  CancelCompanySlipModal,
} from "../components/CompanyCashTransferSlipActionModals";

const STATUS_META = {
  PREPARED: { color: "warning", label: "In Transit to HQ" },
  RECEIVED: { color: "success", label: "Received at HQ" },
  REJECTED: { color: "error", label: "Rejected & Returned" },
  CANCELLED: { color: "error", label: "Cancelled" },
};

const formatActor = (u, fallback = "—") => {
  if (!u) return fallback;
  if (typeof u === "string") return u;
  return u.fullName || u.name || u.email || fallback;
};

export const CompanyCashTransferSlipDetailsPage = () => {
  const { slipId } = useParams();
  const navigate = useNavigate();
  const { isBusinessLevel } = useCompanyFilter();
  const {
    currentSlip,
    detailStatus,
    confirmStatus,
    rejectStatus,
    cancelStatus,
    error,
    loadSlipById,
    confirmReceipt,
    rejectSlip,
    cancelSlip,
  } = useCompanyCashTransferSlip();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const fetchDetails = useCallback(() => {
    if (slipId) {
      loadSlipById(slipId).catch(() => {});
    }
  }, [slipId, loadSlipById]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const slip = currentSlip;
  const isLoading = detailStatus === API_STATUS.LOADING && !slip;

  const denominations = useMemo(() => {
    const raw = Array.isArray(slip?.denominations) ? slip.denominations : [];
    return [...raw].sort((a, b) => Number(b.denomination) - Number(a.denomination));
  }, [slip]);

  const totalNotes = denominations.reduce(
    (sum, d) => sum + (Number(d.quantity) || 0),
    0,
  );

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
          title="Company Cash Transfer Slip Not Found"
          description={error || "Unable to load details for this branch-to-company cash slip."}
        />
        <UIButton
          variant="outline"
          size="sm"
          startIcon={<ArrowLeft className="size-4" />}
          onClick={() => navigate(ROUTES.COMPANY_CASH_TRANSFER_SLIPS)}
        >
          Back to Company Cash Slips
        </UIButton>
      </div>
    );
  }

  const statusMeta = STATUS_META[slip.status] || {
    color: "info",
    label: slip.status || "PREPARED",
  };
  const isPrepared = slip.status === "PREPARED";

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
  const receiptCct =
    slip.receiptCompanyCashTransactionId && typeof slip.receiptCompanyCashTransactionId === "object"
      ? slip.receiptCompanyCashTransactionId
      : null;

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-5 space-y-4 text-text font-sans">
      {/* Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <UIButton
            variant="ghost"
            size="sm"
            onClick={() => navigate(ROUTES.COMPANY_CASH_TRANSFER_SLIPS)}
            className="p-2"
          >
            <ArrowLeft className="size-4" />
          </UIButton>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold font-mono text-text">{slip.slipNumber}</h1>
              <UIBadge size="xs" color={statusMeta.color} variant="dot">
                {statusMeta.label}
              </UIBadge>
              <UIBadge size="xs" color="info" variant="soft">
                Reserve → Company Cash
              </UIBadge>
            </div>
            <p className="text-xs text-text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>{slip.fromBranchId?.name || "Sending Branch"} (Reserve Safe)</span>
              <ArrowRight className="size-3" />
              <span className="font-semibold text-text">Company Cash Vault (Unified HQ Pool)</span>
              <span>· {formatISTDate(slip.slipDate || slip.createdAt)}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            variant="outline"
            size="sm"
            startIcon={<Printer className="size-3.5" />}
            onClick={() => printCompanyCashTransferSlip(slip)}
          >
            Print Slip
          </UIButton>

          {isPrepared && (
            <PermissionGate permission="company-cash-transfer:update">
              <>
                <UIButton
                  variant="outline"
                  size="sm"
                  className="text-error border-error/40 hover:bg-error-soft"
                  startIcon={<RotateCcw className="size-3.5" />}
                  onClick={() => setCancelOpen(true)}
                >
                  Cancel
                </UIButton>
                {isBusinessLevel && (
                  <>
                    <UIButton
                      variant="outline"
                      size="sm"
                      className="text-error border-error/40 hover:bg-error-soft"
                      startIcon={<XCircle className="size-3.5" />}
                      onClick={() => setRejectOpen(true)}
                    >
                      Reject
                    </UIButton>
                    <UIButton
                      variant="primary"
                      size="sm"
                      startIcon={<CheckCircle2 className="size-3.5" />}
                      onClick={() => setConfirmOpen(true)}
                    >
                      Confirm into HQ Cash
                    </UIButton>
                  </>
                )}
              </>
            </PermissionGate>
          )}
        </div>
      </div>

      {/* Dispatch & HQ Receipt Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <UIKeyValueList
          title="Dispatch Details (Branch Reserve Safe)"
          layout="bordered"
          size="sm"
          items={[
            { label: "From Branch", value: slip.fromBranchId?.name || "—" },
            { label: "Source Partition", value: "FROZEN RESERVE SAFE" },
            { label: "Dispatched By", value: formatActor(slip.createdBy) },
            { label: "Created At (IST)", value: formatISTDateTime(slip.createdAt), mono: true },
            { label: "Carrier Name", value: slip.carrierName || "—" },
            {
              label: "Bag / Seal Ref",
              value: slip.bagSealReference || "—",
              mono: Boolean(slip.bagSealReference),
            },
            { label: "Narration", value: slip.narration || "—" },
          ]}
        />

        <UIKeyValueList
          title="HQ Receipt Details (Unified Company Cash)"
          layout="bordered"
          size="sm"
          items={[
            { label: "Destination Vault", value: "Company Cash Pool (CCASH)" },
            { label: "Pool Architecture", value: "Single Unified Pool (No Running/Reserve Split)" },
            { label: "Amount", value: formatCurrency(slip.amount || 0), mono: true },
            { label: "Confirmed By (HQ)", value: formatActor(slip.receivedBy, "Pending") },
            {
              label: "Received At (IST)",
              value: slip.receivedAt ? formatISTDateTime(slip.receivedAt) : "In Transit",
              mono: Boolean(slip.receivedAt),
            },
            {
              label:
                slip.status === "REJECTED"
                  ? "Rejection Reason"
                  : slip.status === "CANCELLED"
                    ? "Cancel Reason"
                    : "HQ Receipt Note",
              value:
                slip.rejectionReason || slip.cancellationReason || slip.receiptNote || "—",
            },
          ]}
        />
      </div>

      {/* Sealed Currency Breakdown */}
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

      {/* Accounting Links */}
      {(dispatchJv || receiptJv || reversalJv || dispatchCashTx || receiptCct || reversalCashTx) && (
        <div className="rounded-2xl border border-border bg-surface p-4 flex flex-wrap gap-3 items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted inline-flex items-center gap-2">
            <BookOpen className="size-4 text-primary" />
            Ledger Journal Vouchers &amp; Cash Transactions
          </span>
          <div className="flex flex-wrap gap-2">
            {dispatchCashTx?.transactionNumber && (
              <UIBadge size="xs" color="info" variant="outline">
                Branch Out Tx: {dispatchCashTx.transactionNumber} ({dispatchCashTx.status || "POSTED"})
              </UIBadge>
            )}
            {reversalCashTx?.transactionNumber && (
              <UIBadge size="xs" color="warning" variant="outline">
                Branch Return Tx: {reversalCashTx.transactionNumber} ({reversalCashTx.status || "POSTED"})
              </UIBadge>
            )}
            {receiptCct?.transactionNumber && (
              <UIBadge size="xs" color="success" variant="outline">
                Company Cash Tx: {receiptCct.transactionNumber} ({receiptCct.direction || "CREDIT"})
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
                HQ Receipt JV: {receiptJv.voucherNumber}
              </UIButton>
            )}
          </div>
        </div>
      )}

      <ConfirmCompanyReceiptModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        slip={slip}
        isLoading={confirmStatus === API_STATUS.LOADING}
        onConfirm={async (id, payload) => {
          await confirmReceipt(id, payload);
          uiToast.success("Confirmed into unified Company Cash pool");
          fetchDetails();
        }}
      />
      <RejectCompanySlipModal
        isOpen={rejectOpen}
        onClose={() => setRejectOpen(false)}
        slip={slip}
        isLoading={rejectStatus === API_STATUS.LOADING}
        onConfirm={async (id, payload) => {
          await rejectSlip(id, payload);
          fetchDetails();
        }}
      />
      <CancelCompanySlipModal
        isOpen={cancelOpen}
        onClose={() => setCancelOpen(false)}
        slip={slip}
        isLoading={cancelStatus === API_STATUS.LOADING}
        onConfirm={async (id, payload) => {
          await cancelSlip(id, payload);
          fetchDetails();
        }}
      />
    </div>
  );
};

export default CompanyCashTransferSlipDetailsPage;
