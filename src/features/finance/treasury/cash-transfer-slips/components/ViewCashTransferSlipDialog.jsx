import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  FileText,
  Banknote,
  BookOpen,
  Printer,
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Clock,
  ArrowRight,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
  UIKeyValueList,
  UITabs,
  UISkeleton,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UIScrollableTableCard,
  PermissionGate,
} from "@/components/ui";
import {
  formatCurrency,
  formatISTDate,
  formatISTDateTime,
  formatISTTransactionTime,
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
} from "./CashTransferSlipActionModals";

const STATUS_META = {
  PREPARED: { color: "warning", label: "In Transit" },
  RECEIVED: { color: "success", label: "Received" },
  REJECTED: { color: "error", label: "Rejected" },
  CANCELLED: { color: "error", label: "Cancelled" },
};

const formatActor = (userObj, fallback = "Staff") => {
  if (!userObj) return fallback;
  if (typeof userObj === "string") return userObj;
  return userObj.fullName || userObj.name || userObj.email || fallback;
};

const ViewCashTransferSlipContent = ({
  onClose,
  slip,
  slipId,
  onConfirmReceipt,
  onRejectSlip,
  onCancelSlip,
  confirmReceiptLoading = false,
  rejectLoading = false,
  cancelLoading = false,
  onSuccess,
}) => {
  const navigate = useNavigate();
  const { isBusinessLevel } = useNavigationPipeline();
  const { currentBranch } = useBranch();
  const { getCashTransferSlipById } = useCashTransferSlip();

  const [detailDoc, setDetailDoc] = useState(slip || null);
  const [isLoading, setIsLoading] = useState(Boolean(!slip && slipId));
  const [activeTab, setActiveTab] = useState("overview");
  const [copiedKey, setCopiedKey] = useState(null);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  const resolvedId = slipId || slip?._id || slip?.id;

  const refreshDoc = async () => {
    if (!resolvedId) return;
    try {
      const fresh = await getCashTransferSlipById(resolvedId);
      if (fresh?._id) setDetailDoc(fresh);
    } catch {
      // ignore refresh error
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!resolvedId) return;
      if (!slip) setIsLoading(true);
      try {
        const fresh = await getCashTransferSlipById(resolvedId);
        if (active && fresh?._id) setDetailDoc(fresh);
      } catch {
        // fallback to list row slip
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [resolvedId, slip, getCashTransferSlipById]);

  const doc = detailDoc || slip || {};
  const fromBranch = doc.fromBranchId && typeof doc.fromBranchId === "object" ? doc.fromBranchId : null;
  const toBranch = doc.toBranchId && typeof doc.toBranchId === "object" ? doc.toBranchId : null;
  const fromBranchId = extractEntityId(doc.fromBranchId);
  const toBranchId = extractEntityId(doc.toBranchId);
  const myBranchId = extractEntityId(currentBranch);

  const isPrepared = doc.status === "PREPARED";
  const isReceived = doc.status === "RECEIVED";
  const isRejected = doc.status === "REJECTED";
  const isCancelled = doc.status === "CANCELLED";

  const statusMeta = STATUS_META[doc.status] || {
    color: "info",
    label: doc.status || "Prepared",
  };

  const canConfirmOrReject =
    isPrepared && (isBusinessLevel || String(myBranchId) === String(toBranchId));
  const canCancel =
    isPrepared && (isBusinessLevel || String(myBranchId) === String(fromBranchId));

  const denominations = useMemo(() => {
    const raw = Array.isArray(doc.denominations) ? doc.denominations : [];
    return [...raw].sort((a, b) => Number(b.denomination) - Number(a.denomination));
  }, [doc.denominations]);

  const totalNotes = denominations.reduce(
    (sum, d) => sum + (Number(d.quantity) || 0),
    0,
  );

  const dispatchJv =
    doc.dispatchJournalVoucherId && typeof doc.dispatchJournalVoucherId === "object"
      ? doc.dispatchJournalVoucherId
      : null;
  const receiptJv =
    doc.receiptJournalVoucherId && typeof doc.receiptJournalVoucherId === "object"
      ? doc.receiptJournalVoucherId
      : null;
  const reversalJv =
    doc.reversalJournalVoucherId && typeof doc.reversalJournalVoucherId === "object"
      ? doc.reversalJournalVoucherId
      : null;
  const shiftObj =
    doc.toShiftId && typeof doc.toShiftId === "object" ? doc.toShiftId : null;
  const dayObj =
    doc.toBusinessDayId && typeof doc.toBusinessDayId === "object"
      ? doc.toBusinessDayId
      : null;
  const dispatchCashTx =
    doc.dispatchCashTransactionId && typeof doc.dispatchCashTransactionId === "object"
      ? doc.dispatchCashTransactionId
      : null;
  const reversalCashTx =
    doc.reversalCashTransactionId && typeof doc.reversalCashTransactionId === "object"
      ? doc.reversalCashTransactionId
      : null;
  const cashTxObj =
    doc.receiptCashTransactionId && typeof doc.receiptCashTransactionId === "object"
      ? doc.receiptCashTransactionId
      : null;

  const timeText = formatISTTransactionTime(doc.createdAt, doc.slipDate);

  const handleCopy = (key, text) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleConfirmSubmit = async (payload) => {
    await onConfirmReceipt?.(doc._id || resolvedId, payload);
    setIsConfirmModalOpen(false);
    await refreshDoc();
    onSuccess?.();
  };

  const handleRejectSubmit = async (payload) => {
    await onRejectSlip?.(doc._id || resolvedId, payload);
    setIsRejectModalOpen(false);
    await refreshDoc();
    onSuccess?.();
  };

  const handleCancelSubmit = async (payload) => {
    await onCancelSlip?.(doc._id || resolvedId, payload);
    setIsCancelModalOpen(false);
    await refreshDoc();
    onSuccess?.();
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Branch Cash Transfer Slip</UIModalTitle>
          {doc.slipNumber && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {doc.slipNumber}
            </span>
          )}
          <UIBadge size="xs" color={statusMeta.color} variant="dot">
            {statusMeta.label}
          </UIBadge>
          <UIBadge size="xs" color="info" variant="soft">
            Frozen Reserve → Running Counter
          </UIBadge>
        </div>
        <UIModalDescription className="flex items-center gap-1.5 flex-wrap">
          <span>{fromBranch?.name || "Sending Branch"}</span>
          <ArrowRight className="size-3 text-text-muted" />
          <span className="font-semibold text-text">{toBranch?.name || "Receiving Branch"}</span>
          <span>
            · {formatISTDate(doc.slipDate)}
            {timeText ? ` ${timeText}` : ""}
          </span>
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              <UISkeleton className="h-44 rounded-2xl" />
              <div className="grid grid-cols-2 gap-2.5">
                <UISkeleton className="h-16 rounded-xl" />
                <UISkeleton className="h-16 rounded-xl" />
              </div>
              <UISkeleton className="h-24 rounded-xl" />
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                    <ArrowLeftRight className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-text truncate leading-snug">
                      {fromBranch?.name || "From Branch"} → {toBranch?.name || "To Branch"}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                        {doc.slipNumber || "CSL"}
                      </span>
                      <UIBadge variant="dot" size="xs" color={statusMeta.color}>
                        {statusMeta.label}
                      </UIBadge>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Source Partition
                    </div>
                    <div className="font-mono font-semibold text-warning truncate mt-0.5 uppercase">
                      {doc.sourcePartition || "frozen"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Target Partition
                    </div>
                    <div className="font-mono font-semibold text-primary truncate mt-0.5 uppercase">
                      {doc.destinationPartition || "running"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Bag Seal Ref
                    </div>
                    <div className="font-mono font-medium text-text truncate mt-0.5">
                      {doc.bagSealReference || "—"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Carrier
                    </div>
                    <div className="font-medium text-text truncate mt-0.5">
                      {doc.carrierName || "—"}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-text-muted">
                    Total Cash Value
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-primary shrink-0">
                    {formatCurrency(doc.amount || 0)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Total Notes</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                    {totalNotes} pcs
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Denominations</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-primary">
                    {denominations.length} types
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                  Quick Copy &amp; Accounting
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {doc.slipNumber && (
                    <button
                      type="button"
                      onClick={() => handleCopy("slip", doc.slipNumber)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "slip" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{doc.slipNumber}</strong>
                    </button>
                  )}
                  {doc.bagSealReference && (
                    <button
                      type="button"
                      onClick={() => handleCopy("seal", doc.bagSealReference)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "seal" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{doc.bagSealReference}</strong>
                    </button>
                  )}
                </div>

                {dispatchJv?._id && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    fullWidth
                    startIcon={<BookOpen className="size-3.5" />}
                    endIcon={<ExternalLink className="size-3.5" />}
                    onClick={() => {
                      onClose?.();
                      navigate(`/finance/journal-vouchers/${dispatchJv._id}`);
                    }}
                  >
                    Step 1 JV: {dispatchJv.voucherNumber}
                  </UIButton>
                )}
                {receiptJv?._id && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    fullWidth
                    startIcon={<BookOpen className="size-3.5" />}
                    endIcon={<ExternalLink className="size-3.5" />}
                    onClick={() => {
                      onClose?.();
                      navigate(`/finance/journal-vouchers/${receiptJv._id}`);
                    }}
                  >
                    Step 2 JV: {receiptJv.voucherNumber}
                  </UIButton>
                )}
                {reversalJv?._id && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    fullWidth
                    startIcon={<BookOpen className="size-3.5" />}
                    endIcon={<ExternalLink className="size-3.5" />}
                    onClick={() => {
                      onClose?.();
                      navigate(`/finance/journal-vouchers/${reversalJv._id}`);
                    }}
                  >
                    Reversal JV: {reversalJv.voucherNumber}
                  </UIButton>
                )}
              </div>
            </>
          )}
        </aside>

        {/* Right Detail Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {(isRejected || isCancelled) && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <XCircle className="size-4 shrink-0" />
                <span>
                  <strong>{isRejected ? "Rejected:" : "Cancelled:"}</strong>{" "}
                  {doc.rejectionReason ||
                    doc.cancellationReason ||
                    "Transit JV reversed and cash restored to sender frozen reserve"}
                </span>
              </div>
              {(doc.rejectedAt || doc.cancelledAt) && (
                <span className="font-mono text-[11px]">
                  {formatISTDateTime(doc.rejectedAt || doc.cancelledAt)}
                </span>
              )}
            </div>
          )}

          {isReceived && (
            <div className="shrink-0 rounded-xl border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs text-success flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>
                  <strong>Received into Running Counter</strong>
                  {shiftObj?.shiftNo ? ` · Shift ${shiftObj.shiftNo}` : ""}
                  {doc.receivedBy ? ` · Confirmed by ${formatActor(doc.receivedBy)}` : ""}
                </span>
              </div>
              {doc.receivedAt && (
                <span className="font-mono text-[11px]">
                  {formatISTDateTime(doc.receivedAt)}
                </span>
              )}
            </div>
          )}

          <div className="shrink-0">
            <UITabs
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
              tabs={[
                {
                  id: "overview",
                  label: "Transfer Parties & Audit",
                  icon: <FileText className="size-3.5" />,
                },
                {
                  id: "denominations",
                  label: "Sealed Denominations",
                  icon: <Banknote className="size-3.5" />,
                  badge: denominations.length || undefined,
                },
                {
                  id: "accounting",
                  label: "Journals & Shift Settlement",
                  icon: <ShieldCheck className="size-3.5" />,
                },
              ]}
            />
          </div>

          {activeTab === "overview" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UIKeyValueList
                  title="Sending Branch (Frozen Reserve Vault)"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Slip Number", value: doc.slipNumber || "—", mono: true },
                    { label: "Status", value: statusMeta.label },
                    {
                      label: "From Branch",
                      value: fromBranch?.name
                        ? `${fromBranch.name}${fromBranch.branchCode ? ` (${fromBranch.branchCode})` : ""}`
                        : "—",
                    },
                    { label: "Source Partition", value: "Frozen Vault Reserve (Shift Independent)" },
                    { label: "Prepared By", value: formatActor(doc.createdBy) },
                    {
                      label: "Frozen Timestamp (IST)",
                      value: formatISTDateTime(doc.createdAt),
                      mono: true,
                    },
                    { label: "Carrier Name", value: doc.carrierName || "—" },
                    {
                      label: "Bag / Seal Reference",
                      value: doc.bagSealReference || "—",
                      mono: Boolean(doc.bagSealReference),
                    },
                  ]}
                />

                <UIKeyValueList
                  title="Receiving Branch (Open-Shift Running Counter)"
                  layout="bordered"
                  size="sm"
                  items={[
                    {
                      label: "To Branch",
                      value: toBranch?.name
                        ? `${toBranch.name}${toBranch.branchCode ? ` (${toBranch.branchCode})` : ""}`
                        : "—",
                    },
                    { label: "Target Partition", value: "Running Counter Drawer (Open Shift Required)" },
                    {
                      label: "Slip Date (IST)",
                      value: formatISTDate(doc.slipDate),
                      mono: true,
                    },
                    { label: "Total Amount", value: formatCurrency(doc.amount || 0), mono: true },
                    {
                      label: "Received By",
                      value: doc.receivedBy ? formatActor(doc.receivedBy) : "Pending receipt",
                    },
                    {
                      label: "Received At (IST)",
                      value: doc.receivedAt ? formatISTDateTime(doc.receivedAt) : "In Transit",
                      mono: Boolean(doc.receivedAt),
                    },
                    { label: "Receipt Note", value: doc.receiptNote || "—" },
                    { label: "Narration", value: doc.narration || "—" },
                  ]}
                />
              </div>
            </div>
          ) : activeTab === "denominations" ? (
            <UIScrollableTableCard
              className="flex-1 min-h-0"
              header={
                <>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Banknote className="size-3.5 text-primary" />
                    <span>Sealed Denomination Breakdown</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-text">
                    {denominations.length} denom(s) · {totalNotes} notes
                  </span>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Note</UITableHead>
                  <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                    Count / Pieces
                  </UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                    Subtotal
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {denominations.length === 0 ? (
                  <UITableEmpty
                    colSpan={3}
                    icon={<Banknote className="size-8 text-text-muted/60" />}
                    title="No denomination breakdown recorded"
                  />
                ) : (
                  denominations.map((d, idx) => {
                    const noteVal = Number(d.denomination || 0);
                    const count = Number(d.quantity || 0);
                    const sub = Number(d.subtotal ?? noteVal * count);
                    return (
                      <UITableRow key={`${noteVal}-${idx}`}>
                        <UITableCell mono className="py-2.5 px-4 text-xs font-bold text-text">
                          ₹{noteVal}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 text-xs text-text-muted">
                          × {count}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-text tabular-nums">
                          {formatCurrency(sub)}
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
              {denominations.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                    <td className="py-2.5 px-4 text-text">Total Bagged Notes</td>
                    <td className="py-2.5 px-4 text-center font-mono">{totalNotes} pcs</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-primary">
                      {formatCurrency(doc.amount || 0)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </UIScrollableTableCard>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5 space-y-4">
              <UIKeyValueList
                title="Double-Entry Ledger & Shift Integration"
                layout="bordered"
                size="sm"
                items={[
                  {
                    label: "Dispatch Cash Tx (Frozen Vault · Direct Ledger)",
                    value: dispatchCashTx?.transactionNumber
                      ? `${dispatchCashTx.transactionNumber} (${dispatchCashTx.status || "POSTED"} · ${dispatchCashTx.settlementStatus || "DIRECT"})`
                      : "—",
                    mono: Boolean(dispatchCashTx?.transactionNumber),
                  },
                  {
                    label: "Step 1 Dispatch JV (DR SYS-BRANCH-CASH-TRANSIT / CR Sender Cash)",
                    value: dispatchJv
                      ? `${dispatchJv.voucherNumber} (${dispatchJv.status || "POSTED"})`
                      : "—",
                    mono: Boolean(dispatchJv),
                  },
                  {
                    label: "Step 2 Receipt JV (DR Counter Cash / CR SYS-BRANCH-CASH-TRANSIT)",
                    value: receiptJv
                      ? `${receiptJv.voucherNumber} (${receiptJv.status || "POSTED"})`
                      : isPrepared
                        ? "Pending receipt confirmation at destination branch"
                        : "Not posted",
                    mono: Boolean(receiptJv),
                  },
                  {
                    label: "Destination Active Shift",
                    value: shiftObj
                      ? `${shiftObj.shiftNo || ""} ${shiftObj.shiftName || ""}`.trim()
                      : "—",
                    mono: Boolean(shiftObj),
                  },
                  {
                    label: "Destination Business Day",
                    value: dayObj
                      ? `${dayObj.businessDayNo || ""} (${formatISTDate(dayObj.businessDate)})`
                      : "—",
                    mono: Boolean(dayObj),
                  },
                  {
                    label: "Receipt Cash Tx (Running Counter)",
                    value: cashTxObj?.transactionNumber
                      ? `${cashTxObj.transactionNumber} (${cashTxObj.settlementStatus || "POSTED"})`
                      : "—",
                    mono: Boolean(cashTxObj),
                  },
                  ...(reversalCashTx?.transactionNumber
                    ? [
                        {
                          label: "Return Cash Tx (Inward · Frozen Vault)",
                          value: `${reversalCashTx.transactionNumber} (${reversalCashTx.status || "POSTED"} · ${reversalCashTx.direction || "CREDIT"} · ${reversalCashTx.settlementStatus || "DIRECT"})`,
                          mono: true,
                        },
                      ]
                    : []),
                  ...(reversalJv
                    ? [
                        {
                          label: "Reversal Return JV (DR Sender Cash / CR Transit)",
                          value: `${reversalJv.voucherNumber} (${reversalJv.status || "POSTED"})`,
                          mono: true,
                        },
                      ]
                    : []),
                ]}
              />

              {(isRejected || isCancelled) && (
                <UIKeyValueList
                  title={isRejected ? "Rejection Audit" : "Cancellation Audit"}
                  layout="bordered"
                  size="sm"
                  items={[
                    {
                      label: isRejected ? "Rejected By" : "Cancelled By",
                      value: formatActor(doc.rejectedBy || doc.cancelledBy),
                    },
                    {
                      label: "Timestamp (IST)",
                      value: formatISTDateTime(doc.rejectedAt || doc.cancelledAt),
                      mono: true,
                    },
                    {
                      label: "Reason",
                      value: doc.rejectionReason || doc.cancellationReason || "—",
                    },
                  ]}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => printCashTransferSlip(doc)}
            startIcon={<Printer className="size-3.5" />}
          >
            Print Slip
          </UIButton>

          {isPrepared && (
            <PermissionGate permission="cash-transfer-slip:update">
              <>
                {canCancel && (
                  <UIButton
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-error border-error/40 hover:bg-error-soft"
                    onClick={() => setIsCancelModalOpen(true)}
                  >
                    Cancel Slip
                  </UIButton>
                )}
                {canConfirmOrReject && (
                  <>
                    <UIButton
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-error border-error/40 hover:bg-error-soft"
                      onClick={() => setIsRejectModalOpen(true)}
                    >
                      Reject
                    </UIButton>
                    <UIButton
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setIsConfirmModalOpen(true)}
                      startIcon={<Clock className="size-3.5" />}
                    >
                      Confirm Receipt
                    </UIButton>
                  </>
                )}
              </>
            </PermissionGate>
          )}
        </div>

        <UIButton type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>

      <ConfirmReceiptModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmSubmit}
        isLoading={confirmReceiptLoading}
        slip={doc}
      />

      <RejectSlipModal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        onConfirm={handleRejectSubmit}
        isLoading={rejectLoading}
        slip={doc}
      />

      <CancelSlipModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirm={handleCancelSubmit}
        isLoading={cancelLoading}
        slip={doc}
      />
    </>
  );
};

export const ViewCashTransferSlipDialog = ({
  isOpen,
  onClose,
  slip,
  slipId,
  onConfirmReceipt,
  onRejectSlip,
  onCancelSlip,
  confirmReceiptLoading = false,
  rejectLoading = false,
  cancelLoading = false,
  onSuccess,
}) => {
  const resolvedId = slipId || slip?._id || slip?.id || "csl";

  return (
    <UIModal
      isOpen={isOpen && Boolean(slip || slipId)}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (slip || slipId) && (
        <ViewCashTransferSlipContent
          key={String(resolvedId)}
          onClose={onClose}
          slip={slip}
          slipId={slipId}
          onConfirmReceipt={onConfirmReceipt}
          onRejectSlip={onRejectSlip}
          onCancelSlip={onCancelSlip}
          confirmReceiptLoading={confirmReceiptLoading}
          rejectLoading={rejectLoading}
          cancelLoading={cancelLoading}
          onSuccess={onSuccess}
        />
      )}
    </UIModal>
  );
};

export default ViewCashTransferSlipDialog;
