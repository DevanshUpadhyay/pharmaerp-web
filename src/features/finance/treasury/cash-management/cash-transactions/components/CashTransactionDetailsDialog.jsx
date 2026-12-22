import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Banknote,
  Copy,
  Check,
  ExternalLink,
  Receipt,
  FileText,
  Landmark,
  Coins,
  Building2,
  XCircle,
  BookOpen,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIBadge,
  UIButton,
  UITabs,
  UIKeyValueList,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UIScrollableTableCard,
} from "@/components/ui";
import {
  formatCurrency,
  formatISTDate,
  formatISTDateTime,
  formatISTTransactionTime,
} from "@/utils";
import { cn } from "@/lib/utils";
import cashTransactionService from "../services/cashTransactionService";

const SETTLEMENT_BADGE_MAP = {
  DIRECT: { label: "Direct Ledger", color: "info" },
  SETTLED: { label: "Day Settled", color: "success" },
  PENDING_DAY_CLOSE: { label: "Pending Day Close", color: "warning" },
};

const STATUS_BADGE_MAP = {
  POSTED: { label: "Posted", color: "success" },
  DRAFT: { label: "Draft", color: "warning" },
  CANCELLED: { label: "Cancelled", color: "error" },
};

const formatActor = (userObj, fallback = "System") => {
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

const CashTransactionDetailsContent = ({
  onClose,
  transaction,
  onOpenInvoiceDrawer,
}) => {
  const navigate = useNavigate();
  const txId = transaction?._id || transaction?.id || "";

  const [fetchedState, setFetchedState] = useState({ id: null, data: null });
  const [activeTab, setActiveTab] = useState("overview");
  const [copiedKey, setCopiedKey] = useState("");
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    if (!txId || !/^[0-9a-fA-F]{24}$/.test(String(txId))) return;
    let cancelled = false;
    cashTransactionService
      .getCashTransactionById(txId)
      .then((res) => {
        if (cancelled) return;
        const data = res?.data?.data || res?.data || null;
        if (data) setFetchedState({ id: txId, data });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [txId]);

  const tx = useMemo(() => {
    if (fetchedState.id === txId && fetchedState.data) {
      return { ...transaction, ...fetchedState.data };
    }
    return transaction || {};
  }, [fetchedState, txId, transaction]);

  const {
    transactionNumber,
    transactionType,
    direction,
    amount,
    cashPartition,
    transactionDate,
    createdAt,
    sourceType,
    referenceNumber,
    narration,
    status,
    settlementStatus,
    settledAt,
    counterpartyAccountId,
    cashLedgerAccountId,
    journalVoucherId,
    dayClosingVoucherId,
    cashDenominationId,
    denominations: directDenominations,
    invoice,
    branchId,
    companyId,
    shiftId,
    businessDayId,
    createdBy,
    postedAt,
    postedBy,
    cancelledAt,
    cancelledBy,
    cancellationReason,
  } = tx;

  const isCredit =
    String(direction || "").toUpperCase() === "CREDIT" ||
    String(transactionType || "").toUpperCase() === "CASH_IN";
  const isCancelled = String(status || "").toUpperCase() === "CANCELLED";

  const statusMeta =
    STATUS_BADGE_MAP[String(status || "POSTED").toUpperCase()] || STATUS_BADGE_MAP.POSTED;
  const settleMeta =
    SETTLEMENT_BADGE_MAP[String(settlementStatus || "").toUpperCase()] || {
      label: settlementStatus || "Standard",
      color: "neutral",
    };

  const timeText = formatISTTransactionTime(createdAt, transactionDate);
  const branchName = branchId?.name || "Store Branch";
  const companyName = companyId?.legalName || companyId?.name || "";

  const denominationsList =
    cashDenominationId?.denominations || directDenominations || [];
  const activeDenoms = (Array.isArray(denominationsList) ? denominationsList : []).filter(
    (d) => Number(d.quantity || 0) > 0
  );
  const totalNotes = activeDenoms.reduce((s, d) => s + Number(d.quantity || 0), 0);
  const denomSum = activeDenoms.reduce(
    (s, d) => s + Number(d.subtotal ?? Number(d.denomination || 0) * Number(d.quantity || 0)),
    0
  );

  const hasInvoice = Boolean(
    invoice ||
      sourceType === "SALES_INVOICE" ||
      (referenceNumber && /^(INV|BILL|CTB|P[0-9]|SALE)/i.test(referenceNumber)) ||
      (narration && /Invoice/i.test(narration))
  );

  const invoiceNo = invoice?.invoiceNo || referenceNumber;
  const invoiceCustomer = invoice?.customerId?.name || counterpartyAccountId?.accountName;
  const invoiceCustomerCode =
    invoice?.customerId?.customerCode || invoice?.customerId?.code || counterpartyAccountId?.accountCode;
  const invoiceCustomerPhone = invoice?.customerId?.mobile || invoice?.customerId?.phone;
  const invoiceItems = Array.isArray(invoice?.items) ? invoice.items : [];
  const invoicePayments = Array.isArray(invoice?.payments) ? invoice.payments : [];

  const handleCopy = (key, value) => {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const handleCopySummary = () => {
    if (!navigator?.clipboard) return;
    const lines = [
      `Cash Transaction: ${transactionNumber}`,
      `Amount: ${isCredit ? "+" : "-"} ${formatCurrency(amount)} (${
        isCredit ? "Inward / Credit" : "Outward / Debit"
      })`,
      `Type: ${transactionType} | Partition: ${cashPartition === "frozen" ? "Frozen Vault" : "Running Drawer"}`,
      `Settlement: ${settleMeta.label} | Status: ${statusMeta.label}`,
      `Timestamp (IST): ${formatISTDate(transactionDate)}${timeText ? ` ${timeText}` : ""}`,
      referenceNumber ? `Ref / Bill: ${referenceNumber}` : null,
      counterpartyAccountId
        ? `Offset Account: ${
            counterpartyAccountId.accountCode ? `${counterpartyAccountId.accountCode} - ` : ""
          }${counterpartyAccountId.accountName}`
        : null,
      narration ? `Narration: ${narration}` : null,
    ].filter(Boolean);

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Cash Drawer Transaction</UIModalTitle>
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
            {transactionNumber || "CASH-TXN"}
          </span>
          <UIBadge size="xs" color={isCredit ? "success" : "error"} variant="soft">
            {isCredit ? "Inward (Credit)" : "Outward (Debit)"}
          </UIBadge>
          <UIBadge size="xs" color={cashPartition === "frozen" ? "warning" : "info"} variant="outline">
            {cashPartition === "frozen" ? "Frozen Vault" : "Running Drawer"}
          </UIBadge>
          <UIBadge size="xs" color={statusMeta.color} variant="dot">
            {statusMeta.label}
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${transactionType || "CASH"} · ${formatISTDate(transactionDate)}${
            timeText ? ` ${timeText}` : ""
          } · ${branchName}${companyName ? ` · ${companyName}` : ""}`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                <Banknote className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-text truncate leading-snug">
                  {counterpartyAccountId?.accountName ||
                    invoiceCustomer ||
                    transactionType ||
                    "Cash Entry"}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                    {transactionType || "CASH"}
                  </span>
                  <UIBadge size="xs" color={statusMeta.color} variant="dot">
                    {statusMeta.label}
                  </UIBadge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Partition
                </div>
                <div className="font-semibold text-text truncate mt-0.5">
                  {cashPartition === "frozen" ? "Frozen Reserve" : "Running Drawer"}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Branch
                </div>
                <div className="inline-flex items-center gap-1 font-medium text-text truncate max-w-full mt-0.5">
                  <Building2 className="size-3 shrink-0 text-text-muted" />
                  <span className="truncate">{branchName}</span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Source
                </div>
                <div className="font-mono font-medium text-text truncate mt-0.5">
                  {sourceType ? String(sourceType).replace(/_/g, " ") : "DIRECT"}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Cashier
                </div>
                <div className="font-medium text-text truncate mt-0.5">
                  {formatActor(createdBy, "Staff")}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-muted">Drawer Impact</span>
                <span
                  className={cn(
                    "text-base font-bold font-mono tabular-nums shrink-0",
                    isCredit ? "text-success" : "text-error"
                  )}
                >
                  {isCredit ? "+" : "-"} {formatCurrency(amount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
                <span className="text-text-muted">Ledger Sync</span>
                <UIBadge size="xs" color={settleMeta.color} variant="soft">
                  {settleMeta.label}
                </UIBadge>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Notes Counted</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {totalNotes > 0 ? `${totalNotes} pcs` : "Lump Sum"}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Voucher Ref</div>
              <div className="mt-1 text-xs font-bold font-mono text-text truncate">
                {journalVoucherId?.voucherNumber || referenceNumber || "—"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
              Quick Copy & Links
            </div>
            <div className="flex flex-wrap gap-1.5">
              {transactionNumber && (
                <button
                  type="button"
                  onClick={() => handleCopy("txn", transactionNumber)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "txn" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{transactionNumber}</strong>
                </button>
              )}
              {referenceNumber && (
                <button
                  type="button"
                  onClick={() => handleCopy("ref", referenceNumber)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "ref" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{referenceNumber}</strong>
                </button>
              )}
            </div>

            {hasInvoice && onOpenInvoiceDrawer && (
              <UIButton
                type="button"
                variant="outline"
                size="xs"
                fullWidth
                endIcon={<ExternalLink className="size-3.5" />}
                onClick={() => onOpenInvoiceDrawer(tx)}
              >
                Open Sale Invoice {invoiceNo || ""}
              </UIButton>
            )}

            {journalVoucherId?._id && (
              <UIButton
                type="button"
                variant="ghost"
                size="xs"
                fullWidth
                startIcon={<BookOpen className="size-3.5" />}
                endIcon={<ExternalLink className="size-3.5" />}
                onClick={() => {
                  onClose?.();
                  navigate(`/finance/journal-vouchers/${journalVoucherId._id}`);
                }}
              >
                JV {journalVoucherId.voucherNumber || "Voucher"}
              </UIButton>
            )}
          </div>
        </aside>

        {/* Right Tabbed Body */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {isCancelled && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <XCircle className="size-4 shrink-0" />
                <span>
                  <strong>Cancelled:</strong> {cancellationReason || "Voided & reversed"}
                </span>
              </div>
              {cancelledAt && <span className="font-mono text-[11px]">{formatISTDateTime(cancelledAt)}</span>}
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
                  label: "Ledger, Settlement & Audit",
                  icon: <FileText className="size-3.5" />,
                },
                {
                  id: "denominations",
                  label: "Denominations",
                  icon: <Coins className="size-3.5" />,
                  badge: activeDenoms.length || undefined,
                },
                ...(hasInvoice
                  ? [
                      {
                        id: "invoice",
                        label: "Linked Sale Invoice",
                        icon: <Receipt className="size-3.5" />,
                        badge: invoiceItems.length || undefined,
                      },
                    ]
                  : []),
              ]}
            />
          </div>

          {activeTab === "overview" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UIKeyValueList
                  title="Cash Movement & Account Mapping"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Transaction #", value: transactionNumber || "—", mono: true },
                    { label: "Type & Direction", value: `${transactionType} (${isCredit ? "Credit / In" : "Debit / Out"})` },
                    { label: "Cash Partition", value: cashPartition === "frozen" ? "Frozen Cash Reserve" : "Running Cash Drawer" },
                    { label: "Source Module", value: sourceType || "LEGACY_UNCLASSIFIED" },
                    {
                      label: "Cash Ledger Account",
                      value: cashLedgerAccountId
                        ? `${cashLedgerAccountId.accountCode ? `${cashLedgerAccountId.accountCode} · ` : ""}${cashLedgerAccountId.accountName}`
                        : "—",
                    },
                    {
                      label: "Offset Counterparty",
                      value: counterpartyAccountId
                        ? `${counterpartyAccountId.accountCode ? `${counterpartyAccountId.accountCode} · ` : ""}${counterpartyAccountId.accountName}`
                        : invoiceCustomer || "Store / Counter",
                    },
                    { label: "Reference / Bill #", value: referenceNumber || "—", mono: Boolean(referenceNumber) },
                    { label: "Narration", value: narration || "—" },
                  ]}
                />

                <UIKeyValueList
                  title="Settlement, Shift & Audit Trail"
                  layout="bordered"
                  size="sm"
                  items={[
                    {
                      label: "Branch & Company",
                      value: [
                        branchName,
                        branchId?.branchCode ? `(${branchId.branchCode})` : "",
                        companyName ? `· ${companyName}` : "",
                      ]
                        .filter(Boolean)
                        .join(" "),
                    },
                    {
                      label: "Timestamp (IST)",
                      value: `${formatISTDate(transactionDate)}${timeText ? ` at ${timeText}` : ""}`,
                      mono: true,
                    },
                    { label: "Status", value: statusMeta.label },
                    {
                      label: "Settlement Status",
                      value: `${settleMeta.label}${settledAt ? ` (${formatISTDateTime(settledAt)})` : ""}`,
                    },
                    {
                      label: "Linked Journal Voucher",
                      value: journalVoucherId
                        ? `${journalVoucherId.voucherNumber} (${journalVoucherId.status || "POSTED"})`
                        : dayClosingVoucherId?.voucherNumber
                          ? `Day Close ${dayClosingVoucherId.voucherNumber}`
                          : "—",
                      mono: Boolean(journalVoucherId || dayClosingVoucherId),
                    },
                    {
                      label: "POS Shift & Business Day",
                      value:
                        [
                          shiftId?.shiftName || (shiftId?.shiftNo ? `Shift #${shiftId.shiftNo}` : ""),
                          businessDayId?.businessDayNo ? `Day ${businessDayId.businessDayNo}` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—",
                    },
                    {
                      label: "Created / Posted By",
                      value: [
                        formatActor(createdBy, "System"),
                        postedBy ? `Posted: ${formatActor(postedBy)}` : "",
                        postedAt ? formatISTDateTime(postedAt) : "",
                      ]
                        .filter(Boolean)
                        .join(" · "),
                    },
                    ...(isCancelled
                      ? [
                          {
                            label: "Cancelled By & Reason",
                            value: `${formatActor(cancelledBy, "User")}${
                              cancellationReason ? ` — ${cancellationReason}` : ""
                            }`,
                          },
                        ]
                      : []),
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
                    <Coins className="size-3.5 text-primary" />
                    <span>Cash Note Denomination Breakdown</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-text">
                    {activeDenoms.length} denom(s) · {totalNotes} notes
                  </span>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Currency Note</UITableHead>
                  <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                    Quantity
                  </UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                    Subtotal (₹)
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {activeDenoms.length === 0 ? (
                  <UITableEmpty
                    colSpan={3}
                    icon={<Coins className="size-8 text-text-muted/60" />}
                    title="No physical denomination breakdown"
                    description="Recorded as a scalar lump-sum cash adjustment without per-note counts."
                  />
                ) : (
                  activeDenoms.map((d) => {
                    const lineSub = Number(
                      d.subtotal ?? Number(d.denomination || 0) * Number(d.quantity || 0)
                    );
                    return (
                      <UITableRow key={d.denomination}>
                        <UITableCell mono className="py-2.5 px-4 text-xs font-bold text-text">
                          ₹{d.denomination}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 text-xs font-semibold text-text">
                          × {d.quantity}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-text tabular-nums">
                          {formatCurrency(lineSub)}
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
              {activeDenoms.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                    <td className="py-2.5 px-4 text-text">Total Counted Notes</td>
                    <td className="py-2.5 px-4 text-center font-mono">{totalNotes} pcs</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-text">
                      {formatCurrency(denomSum)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </UIScrollableTableCard>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
              <div className="shrink-0">
                <UIKeyValueList
                  title={`Sale Bill ${invoiceNo || ""}`}
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Customer", value: invoiceCustomer || "Walk-in Retail Customer" },
                    {
                      label: "Customer Code / Phone",
                      value: [invoiceCustomerCode, invoiceCustomerPhone].filter(Boolean).join(" · ") || "—",
                      mono: Boolean(invoiceCustomerCode || invoiceCustomerPhone),
                    },
                    {
                      label: "Bill Total & Method",
                      value: `${formatCurrency(invoice?.grandTotal || amount)} (${
                        invoice?.paymentMethod || "CASH"
                      })`,
                      mono: true,
                    },
                    ...(invoicePayments.length > 1
                      ? [
                          {
                            label: "Split Breakdown",
                            value: invoicePayments
                              .map((p) => `${p.paymentType || p.mode || "Pay"}: ${formatCurrency(p.amount)}`)
                              .join(" | "),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>

              <UIScrollableTableCard
                className="flex-1 min-h-0"
                header={
                  <>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Receipt className="size-3.5 text-primary" />
                      <span>Invoice Items ({invoiceItems.length})</span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-text">
                      Bill #{invoiceNo || "—"}
                    </span>
                  </>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0">
                    <UITableHead className="py-2.5 px-4 text-[10.5px]">Product / Item</UITableHead>
                    <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Qty</UITableHead>
                    <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Rate</UITableHead>
                    <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Total</UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {invoiceItems.length === 0 ? (
                    <UITableEmpty
                      colSpan={4}
                      icon={<Landmark className="size-8 text-text-muted/60" />}
                      title="Invoice items not loaded inline"
                      description="Use Open Full Invoice to inspect full bill line details and taxes."
                    />
                  ) : (
                    invoiceItems.map((it, idx) => (
                      <UITableRow key={it._id || idx}>
                        <UITableCell className="py-2.5 px-4 text-xs font-medium text-text">
                          {it.productName || it.name || "Item"}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 font-bold text-xs">
                          {it.quantity || it.qty || 1}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs tabular-nums">
                          {formatCurrency(it.unitPrice || it.rate || 0)}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 font-bold text-xs text-text tabular-nums">
                          {formatCurrency(
                            it.total || it.totalAmount || Number(it.quantity || 1) * Number(it.unitPrice || 0)
                          )}
                        </UITableCell>
                      </UITableRow>
                    ))
                  )}
                </UITableBody>
              </UIScrollableTableCard>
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
            onClick={handleCopySummary}
            startIcon={copiedSummary ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          >
            {copiedSummary ? "Copied Summary" : "Copy Tally Text"}
          </UIButton>
          {hasInvoice && onOpenInvoiceDrawer && (
            <UIButton
              type="button"
              variant="primary"
              size="sm"
              endIcon={<ExternalLink className="size-3.5" />}
              onClick={() => onOpenInvoiceDrawer(tx)}
            >
              View Full Invoice
            </UIButton>
          )}
        </div>

        <UIButton type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const CashTransactionDetailsDialog = ({
  isOpen,
  onClose,
  transaction,
  onOpenInvoiceDrawer,
}) => {
  if (!transaction && !isOpen) return null;

  return (
    <UIModal
      isOpen={isOpen && Boolean(transaction)}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && transaction && (
        <CashTransactionDetailsContent
          key={String(transaction._id || transaction.id || transaction.transactionNumber || "cash-txn")}
          onClose={onClose}
          transaction={transaction}
          onOpenInvoiceDrawer={onOpenInvoiceDrawer}
        />
      )}
    </UIModal>
  );
};

export default CashTransactionDetailsDialog;
