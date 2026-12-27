import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpFromLine,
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
  ArrowRight,
  RotateCcw,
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
import { useCompanyFilter } from "@/hooks";
import useCompanyCashTransferSlip from "../hooks/useCompanyCashTransferSlip";
import { printCompanyCashTransferSlip } from "../utils/printCompanyCashTransferSlip";

const STATUS_META = {
  PREPARED: { color: "warning", label: "In Transit to HQ" },
  RECEIVED: { color: "success", label: "Received at HQ" },
  REJECTED: { color: "error", label: "Rejected & Returned" },
  CANCELLED: { color: "error", label: "Cancelled" },
};

const formatActor = (userObj, fallback = "Staff") => {
  if (!userObj) return fallback;
  if (typeof userObj === "string") return userObj;
  return userObj.fullName || userObj.name || userObj.email || fallback;
};

const ViewCompanyCashTransferSlipContent = ({
  onClose,
  slip,
  slipId,
  onConfirmReceipt,
  onRejectSlip,
  onCancelSlip,
}) => {
  const navigate = useNavigate();
  const { isBusinessLevel } = useCompanyFilter();
  const { loadSlipById } = useCompanyCashTransferSlip();

  const [detailDoc, setDetailDoc] = useState(slip || null);
  const [isLoading, setIsLoading] = useState(Boolean(!slip && slipId));
  const [activeTab, setActiveTab] = useState("overview");
  const [copiedKey, setCopiedKey] = useState(null);

  const resolvedId = slipId || slip?._id || slip?.id;

  useEffect(() => {
    let active = true;
    if (!resolvedId) return undefined;
    loadSlipById(resolvedId)
      .then((res) => {
        const fresh = res?.data ?? res;
        if (active && fresh?._id) setDetailDoc(fresh);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [resolvedId, loadSlipById]);

  const doc = detailDoc || slip || {};
  const fromBranch =
    doc.fromBranchId && typeof doc.fromBranchId === "object" ? doc.fromBranchId : null;

  const isPrepared = doc.status === "PREPARED";
  const isReceived = doc.status === "RECEIVED";
  const isRejected = doc.status === "REJECTED";
  const isCancelled = doc.status === "CANCELLED";

  const statusMeta = STATUS_META[doc.status] || {
    color: "info",
    label: doc.status || "PREPARED",
  };

  const denominations = useMemo(() => {
    const raw = Array.isArray(doc.denominations) ? doc.denominations : [];
    return [...raw].sort((a, b) => Number(b.denomination) - Number(a.denomination));
  }, [doc.denominations]);

  const totalNotes = denominations.reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);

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
  const dispatchCashTx =
    doc.dispatchCashTransactionId && typeof doc.dispatchCashTransactionId === "object"
      ? doc.dispatchCashTransactionId
      : null;
  const reversalCashTx =
    doc.reversalCashTransactionId && typeof doc.reversalCashTransactionId === "object"
      ? doc.reversalCashTransactionId
      : null;
  const receiptCct =
    doc.receiptCompanyCashTransactionId && typeof doc.receiptCompanyCashTransactionId === "object"
      ? doc.receiptCompanyCashTransactionId
      : null;

  const timeText = formatISTTransactionTime(doc.createdAt, doc.slipDate);

  const handleCopy = (key, text) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Branch → Company Cash Transfer Slip</UIModalTitle>
          {doc.slipNumber && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {doc.slipNumber}
            </span>
          )}
          <UIBadge size="xs" color={statusMeta.color} variant="dot">
            {statusMeta.label}
          </UIBadge>
          <UIBadge size="xs" color="info" variant="soft">
            Frozen Reserve → Company Cash (HQ)
          </UIBadge>
        </div>
        <UIModalDescription className="flex items-center gap-1.5 flex-wrap">
          <span>{fromBranch?.name || "Sending Branch"}</span>
          <ArrowRight className="size-3 text-text-muted" />
          <span className="font-semibold text-text">Company Cash Vault (Unified HQ Pool)</span>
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
                    <ArrowUpFromLine className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-text truncate leading-snug">
                      {fromBranch?.name || "From Branch"} → Company HQ
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                        {doc.slipNumber || "CCS"}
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
                      Source Pool
                    </div>
                    <div className="font-mono font-semibold text-warning truncate mt-0.5 uppercase">
                      {doc.sourcePartition || "frozen"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Target Pool
                    </div>
                    <div className="font-mono font-semibold text-primary truncate mt-0.5 uppercase">
                      COMPANY_CASH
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
                  <span className="text-[11px] font-medium text-text-muted">Total Cash Value</span>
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
                  <strong>Credited to Unified Company Cash Pool</strong>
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
                  label: "Journals & Vault Ledger",
                  icon: <ShieldCheck className="size-3.5" />,
                },
              ]}
            />
          </div>

          {activeTab === "overview" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UIKeyValueList
                  title="Sending Branch (Frozen Reserve Safe)"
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
                    { label: "Source Partition", value: "Frozen Reserve Vault (24/7)" },
                    { label: "Dispatched By", value: formatActor(doc.createdBy) },
                    {
                      label: "Dispatched At (IST)",
                      value: formatISTDateTime(doc.createdAt),
                      mono: true,
                    },
                    { label: "Carrier / Runner", value: doc.carrierName || "—" },
                    {
                      label: "Bag / Seal Reference",
                      value: doc.bagSealReference || "—",
                      mono: Boolean(doc.bagSealReference),
                    },
                  ]}
                />

                <UIKeyValueList
                  title="Company HQ Receipt (Unified Single Pool)"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Destination Vault", value: "Company Cash Pool (CCASH)" },
                    { label: "Pool Mode", value: "Single Unified Pool (No Running/Reserve Split)" },
                    {
                      label: "Slip Date (IST)",
                      value: formatISTDate(doc.slipDate),
                      mono: true,
                    },
                    { label: "Total Amount", value: formatCurrency(doc.amount || 0), mono: true },
                    {
                      label: "Confirmed By (HQ)",
                      value: doc.receivedBy ? formatActor(doc.receivedBy) : "Pending receipt",
                    },
                    {
                      label: "Received At (IST)",
                      value: doc.receivedAt ? formatISTDateTime(doc.receivedAt) : "In Transit",
                      mono: Boolean(doc.receivedAt),
                    },
                    { label: "HQ Receipt Note", value: doc.receiptNote || "—" },
                    { label: "Dispatch Narration", value: doc.narration || "—" },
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
                        <UITableCell
                          align="center"
                          mono
                          className="py-2.5 px-4 text-xs text-text-muted"
                        >
                          × {count}
                        </UITableCell>
                        <UITableCell
                          align="right"
                          mono
                          className="py-2.5 px-4 text-xs font-bold text-text tabular-nums"
                        >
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
                    <td className="py-2.5 px-4 text-text">Total Sealed Notes</td>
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
                title="Double-Entry Ledger & Transit Reconciliation"
                layout="bordered"
                size="sm"
                items={[
                  {
                    label: "Dispatch Cash Tx (Branch Frozen Vault)",
                    value: dispatchCashTx?.transactionNumber
                      ? `${dispatchCashTx.transactionNumber} (${dispatchCashTx.status || "POSTED"})`
                      : "—",
                    mono: Boolean(dispatchCashTx?.transactionNumber),
                  },
                  {
                    label: "Step 1 Dispatch JV (DR SYS-COMPANY-CASH-TRANSIT / CR Branch Cash)",
                    value: dispatchJv
                      ? `${dispatchJv.voucherNumber} (${dispatchJv.status || "POSTED"})`
                      : "—",
                    mono: Boolean(dispatchJv),
                  },
                  {
                    label: "Step 2 HQ Receipt JV (DR CCASH / CR SYS-COMPANY-CASH-TRANSIT)",
                    value: receiptJv
                      ? `${receiptJv.voucherNumber} (${receiptJv.status || "POSTED"})`
                      : isPrepared
                        ? "Pending receipt confirmation at HQ"
                        : "Not posted",
                    mono: Boolean(receiptJv),
                  },
                  {
                    label: "Company Cash Transaction (CCT Ref)",
                    value: receiptCct?.transactionNumber
                      ? `${receiptCct.transactionNumber} (${receiptCct.direction || "CREDIT"} · ${receiptCct.status || "POSTED"})`
                      : "Pending",
                    mono: Boolean(receiptCct?.transactionNumber),
                  },
                  ...(reversalCashTx?.transactionNumber
                    ? [
                        {
                          label: "Return Cash Tx (Inward · Branch Frozen Vault)",
                          value: `${reversalCashTx.transactionNumber} (${reversalCashTx.status || "POSTED"})`,
                          mono: true,
                        },
                      ]
                    : []),
                  ...(reversalJv
                    ? [
                        {
                          label: "Reversal Return JV (DR Branch Cash / CR HQ Transit)",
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
            onClick={() => printCompanyCashTransferSlip(doc)}
            startIcon={<Printer className="size-3.5" />}
          >
            Print Slip
          </UIButton>

          {isPrepared && (
            <PermissionGate permission="company-cash-transfer:update">
              <>
                {onCancelSlip && (
                  <UIButton
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-error border-error/40 hover:bg-error-soft"
                    startIcon={<RotateCcw className="size-3.5" />}
                    onClick={() => onCancelSlip(doc)}
                  >
                    Cancel Slip
                  </UIButton>
                )}
                {isBusinessLevel && onRejectSlip && (
                  <UIButton
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-error border-error/40 hover:bg-error-soft"
                    startIcon={<XCircle className="size-3.5" />}
                    onClick={() => onRejectSlip(doc)}
                  >
                    Reject
                  </UIButton>
                )}
                {isBusinessLevel && onConfirmReceipt && (
                  <UIButton
                    type="button"
                    variant="primary"
                    size="sm"
                    startIcon={<CheckCircle2 className="size-3.5" />}
                    onClick={() => onConfirmReceipt(doc)}
                  >
                    Confirm into HQ Cash
                  </UIButton>
                )}
              </>
            </PermissionGate>
          )}
        </div>

        <UIButton type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const ViewCompanyCashTransferSlipDialog = ({
  isOpen,
  onClose,
  slip,
  slipId,
  onConfirmReceipt,
  onRejectSlip,
  onCancelSlip,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (slip || slipId) && (
        <ViewCompanyCashTransferSlipContent
          key={String(slipId || slip?._id || "view-ccs")}
          onClose={onClose}
          slip={slip}
          slipId={slipId}
          onConfirmReceipt={onConfirmReceipt}
          onRejectSlip={onRejectSlip}
          onCancelSlip={onCancelSlip}
        />
      )}
    </UIModal>
  );
};

export default ViewCompanyCashTransferSlipDialog;
