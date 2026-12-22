import { useState } from "react";
import {
  QrCode,
  Landmark,
  Copy,
  Check,
  ExternalLink,
  Receipt,
  Banknote,
  CreditCard,
  Building2,
  FileText,
  Layers,
  User,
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

const resolveSourceMeta = (sourceType) => {
  switch (sourceType) {
    case "INVOICE":
      return { label: "Sale Invoice", color: "primary", icon: Receipt };
    case "CREDIT_SETTLEMENT":
      return { label: "Credit Settlement", color: "warning", icon: CreditCard };
    case "ADVANCE_RECEIPT":
      return { label: "Advance Receipt", color: "success", icon: Banknote };
    default:
      return { label: sourceType || "UPI Collection", color: "neutral", icon: QrCode };
  }
};

const resolveStatusColor = (status = "") => {
  const s = String(status).toUpperCase();
  if (s === "CANCELLED" || s === "FAILED") return "error";
  if (s === "PENDING" || s === "PARTIAL") return "warning";
  return "success";
};

const UpiTransactionDetailsContent = ({
  onClose,
  transaction,
  onOpenInvoiceDrawer,
}) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [copiedKey, setCopiedKey] = useState("");
  const [copiedSummary, setCopiedSummary] = useState(false);

  const {
    id,
    sourceType,
    referenceNo,
    branchId,
    date,
    upiAmount,
    totalAmount,
    isSplit,
    paymentMethod,
    paymentQr,
    customer,
    shift,
    narration,
    status,
    details = {},
  } = transaction || {};

  const sourceMeta = resolveSourceMeta(sourceType);
  const providerLabel = String(paymentQr?.provider || "UPI").toUpperCase();
  const branchName = branchId?.name || "Store Counter";
  const branchCode = branchId?.branchCode || "";
  const timeText = formatISTTransactionTime(date, details?.billDate || details?.settledDate);

  const invoiceItems = Array.isArray(details?.items) ? details.items : [];
  const invoicePayments = Array.isArray(details?.payments) ? details.payments : [];

  const handleCopy = (key, value) => {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const handleCopySummary = () => {
    if (!navigator?.clipboard) return;
    const lines = [
      `UPI Collection Record: ${referenceNo || id}`,
      `UPI Amount: ${formatCurrency(upiAmount)}`,
      isSplit ? `Total Document Value: ${formatCurrency(totalAmount)}` : null,
      `UPI VPA: ${paymentQr?.upiId || "N/A"} (${providerLabel})`,
      `Customer: ${customer?.name || "Walk-in"}${customer?.mobile ? ` (${customer.mobile})` : ""}`,
      `Timestamp (IST): ${formatISTDate(date)}${timeText ? ` ${timeText}` : ""}`,
      `Source: ${sourceMeta.label}`,
      branchName ? `Branch: ${branchName}` : null,
      paymentQr?.bankAccount?.accountName
        ? `Settlement Bank: ${paymentQr.bankAccount.accountName}`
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
          <UIModalTitle>UPI Collection Record</UIModalTitle>
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
            {referenceNo || id || "UPI-TXN"}
          </span>
          <UIBadge size="xs" color="info" variant="outline">
            {providerLabel}
          </UIBadge>
          <UIBadge size="xs" color={sourceMeta.color} variant="soft">
            {sourceMeta.label}
          </UIBadge>
          <UIBadge size="xs" color={resolveStatusColor(status)} variant="dot">
            {status || "Settled"}
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${customer?.name || "Walk-in Retail Customer"}${
            customer?.customerCode ? ` (${customer.customerCode})` : ""
          } · ${formatISTDate(date)}${timeText ? ` ${timeText}` : ""} · ${branchName}`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                <QrCode className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm font-bold text-text truncate leading-snug font-mono"
                  title={paymentQr?.upiId || referenceNo}
                >
                  {paymentQr?.upiId || referenceNo || "UPI VPA"}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                    {providerLabel}
                  </span>
                  <UIBadge size="xs" color={sourceMeta.color} variant="soft">
                    {sourceMeta.label}
                  </UIBadge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Channel
                </div>
                <div className="font-semibold text-text truncate mt-0.5">
                  {isSplit ? "Split UPI Part" : paymentMethod || "100% UPI"}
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
                  POS Shift
                </div>
                <div className="font-mono font-medium text-text truncate mt-0.5">
                  {shift?.shiftName || (shift?.shiftNo ? `Shift #${shift.shiftNo}` : "—")}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Customer
                </div>
                <div className="font-medium text-text truncate mt-0.5">
                  {customer?.name || "Walk-in"}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-muted">Verified UPI</span>
                <span className="text-base font-bold font-mono tabular-nums text-success shrink-0">
                  {formatCurrency(upiAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px] text-text-muted">
                <span>Document Total</span>
                <span className="font-mono font-semibold text-text tabular-nums">
                  {formatCurrency(totalAmount || upiAmount)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">QR Nickname</div>
              <div className="mt-1 text-xs font-bold text-text truncate">
                {paymentQr?.label || "Primary Desk"}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Settlement Bank</div>
              <div className="mt-1 text-xs font-bold text-text truncate">
                {paymentQr?.bankAccount?.accountName ||
                  paymentQr?.bankAccount?.bankName ||
                  "Corporate Bank"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
              Quick Copy & Actions
            </div>
            <div className="flex flex-wrap gap-1.5">
              {referenceNo && (
                <button
                  type="button"
                  onClick={() => handleCopy("ref", referenceNo)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "ref" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{referenceNo}</strong>
                </button>
              )}
              {paymentQr?.upiId && (
                <button
                  type="button"
                  onClick={() => handleCopy("vpa", paymentQr.upiId)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer max-w-full"
                >
                  {copiedKey === "vpa" ? (
                    <Check className="size-3 text-success shrink-0" />
                  ) : (
                    <Copy className="size-3 shrink-0" />
                  )}
                  <strong className="font-mono text-text truncate">{paymentQr.upiId}</strong>
                </button>
              )}
            </div>

            {sourceType === "INVOICE" && onOpenInvoiceDrawer && (
              <UIButton
                type="button"
                variant="outline"
                size="xs"
                fullWidth
                endIcon={<ExternalLink className="size-3.5" />}
                onClick={() => onOpenInvoiceDrawer(transaction)}
              >
                Open Full Sales Invoice
              </UIButton>
            )}
          </div>
        </aside>

        {/* Right Tabbed Body */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          <div className="shrink-0">
            <UITabs
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
              tabs={[
                {
                  id: "overview",
                  label: "VPA, Bank & Source Details",
                  icon: <FileText className="size-3.5" />,
                },
                {
                  id: "breakdown",
                  label:
                    sourceType === "INVOICE"
                      ? "Invoice Items & Split"
                      : "Allocation & Balance",
                  icon: <Layers className="size-3.5" />,
                  badge:
                    sourceType === "INVOICE" && invoiceItems.length > 0
                      ? invoiceItems.length
                      : undefined,
                },
              ]}
            />
          </div>

          {activeTab === "overview" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UIKeyValueList
                  title="UPI Terminal & Settlement Bank"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "UPI VPA", value: paymentQr?.upiId || "—", mono: Boolean(paymentQr?.upiId) },
                    { label: "Provider App / Gateway", value: providerLabel },
                    {
                      label: "QR Counter Label",
                      value: paymentQr?.label || "—",
                      badge: paymentQr?.isPrimary ? (
                        <UIBadge size="xs" color="info" variant="soft">
                          Primary
                        </UIBadge>
                      ) : undefined,
                    },
                    { label: "QR Status", value: paymentQr?.status ? String(paymentQr.status).toUpperCase() : "ACTIVE" },
                    { label: "Settlement Bank Name", value: paymentQr?.bankAccount?.bankName || "—" },
                    { label: "Bank Account Title", value: paymentQr?.bankAccount?.accountName || "—" },
                    { label: "Masked Account #", value: paymentQr?.bankAccount?.accountNumber || "—", mono: Boolean(paymentQr?.bankAccount?.accountNumber) },
                    { label: "IFSC Code", value: paymentQr?.bankAccount?.ifscCode || "—", mono: Boolean(paymentQr?.bankAccount?.ifscCode) },
                  ]}
                />

                <UIKeyValueList
                  title="Customer, Branch & Timestamp (IST)"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Customer Name", value: customer?.name || "Walk-in Retail Customer" },
                    { label: "Customer Code", value: customer?.customerCode || "—", mono: Boolean(customer?.customerCode) },
                    { label: "Customer Mobile", value: customer?.mobile || "—", mono: Boolean(customer?.mobile) },
                    {
                      label: "Branch",
                      value: branchCode ? `${branchName} (${branchCode})` : branchName,
                    },
                    {
                      label: "POS Shift",
                      value:
                        [
                          shift?.shiftName || (shift?.shiftNo ? `Shift #${shift.shiftNo}` : ""),
                          shift?.status ? `(${shift.status})` : "",
                        ]
                          .filter(Boolean)
                          .join(" ") || "—",
                    },
                    {
                      label: "Actual Execution (IST)",
                      value: formatISTDateTime(date),
                      mono: true,
                    },
                    ...(details?.billDate || details?.settledDate
                      ? [
                          {
                            label: sourceType === "INVOICE" ? "Invoice Date (IST)" : "Settled Date (IST)",
                            value: formatISTDate(details.billDate || details.settledDate),
                            mono: true,
                          },
                        ]
                      : []),
                    { label: "Recorded By", value: details?.createdByName || "Cashier" },
                    { label: "Narration", value: narration || "—" },
                  ]}
                />

                {sourceType === "INVOICE" && (
                  <UIKeyValueList
                    title="Invoice Financial Summary"
                    layout="bordered"
                    size="sm"
                    className="xl:col-span-2"
                    items={[
                      { label: "Invoice #", value: referenceNo || "—", mono: true },
                      { label: "Subtotal", value: formatCurrency(details.subtotal || 0), mono: true },
                      { label: "Discount", value: formatCurrency(details.discount || 0), mono: true },
                      { label: "Tax (GST)", value: formatCurrency(details.tax || 0), mono: true },
                      { label: "Invoice Grand Total", value: formatCurrency(totalAmount), mono: true },
                      { label: "UPI Collection Share", value: formatCurrency(upiAmount), mono: true },
                    ]}
                  />
                )}

                {sourceType === "CREDIT_SETTLEMENT" && (
                  <UIKeyValueList
                    title="Credit Settlement Ledger Breakdown"
                    layout="bordered"
                    size="sm"
                    className="xl:col-span-2"
                    items={[
                      { label: "Original Invoice #", value: details.invoiceNo || "—", mono: true },
                      { label: "Original Bill Total", value: formatCurrency(details.invoiceAmount || 0), mono: true },
                      { label: "Settled via UPI Now", value: formatCurrency(details.settledAmount ?? upiAmount), mono: true },
                      { label: "Remaining Credit Due", value: formatCurrency(details.balanceDue || 0), mono: true },
                    ]}
                  />
                )}

                {sourceType === "ADVANCE_RECEIPT" && (
                  <UIKeyValueList
                    title="Customer Advance Wallet Receipt"
                    layout="bordered"
                    size="sm"
                    className="xl:col-span-2"
                    items={[
                      { label: "Receipt Reference #", value: details.referenceNumber || referenceNo || "—", mono: true },
                      { label: "Reference Type", value: details.referenceType || "RECEIPT" },
                      { label: "Advance Credited (UPI)", value: formatCurrency(upiAmount), mono: true },
                      { label: "Closing Wallet Balance", value: formatCurrency(details.balanceAfter ?? upiAmount), mono: true },
                    ]}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
              {sourceType === "INVOICE" ? (
                <>
                  {invoicePayments.length > 0 && (
                    <div className="shrink-0 rounded-xl border border-border bg-surface p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-bold text-text flex items-center gap-1.5">
                        <Landmark className="size-3.5 text-primary" />
                        <span>Invoice Payment Allocation ({isSplit ? "Split Mode" : "Single UPI"})</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {invoicePayments.map((p, idx) => {
                          const modeLabel =
                            p.paymentType || p.paymentMode || p.mode || p.type || "Payment";
                          const isUpiPmt = String(modeLabel).toUpperCase().includes("UPI");
                          return (
                            <UIBadge
                              key={idx}
                              size="xs"
                              color={isUpiPmt ? "primary" : "neutral"}
                              variant={isUpiPmt ? "soft" : "outline"}
                            >
                              {modeLabel}: {formatCurrency(p.amount)}
                            </UIBadge>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <UIScrollableTableCard
                    className="flex-1 min-h-0"
                    header={
                      <>
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                          <Receipt className="size-3.5 text-primary" />
                          <span>Linked Invoice Line Items</span>
                        </div>
                        <span className="text-xs font-mono font-semibold text-text">
                          {invoiceItems.length} item(s)
                        </span>
                      </>
                    }
                  >
                    <UITableHeader sticky>
                      <UITableRow hoverable={false} className="border-b-0">
                        <UITableHead className="py-2.5 px-4 text-[10.5px]">Product / Item</UITableHead>
                        <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Qty</UITableHead>
                        <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Rate</UITableHead>
                        <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">GST</UITableHead>
                        <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Total</UITableHead>
                      </UITableRow>
                    </UITableHeader>
                    <UITableBody>
                      {invoiceItems.length === 0 ? (
                        <UITableEmpty
                          colSpan={5}
                          icon={<Receipt className="size-8 text-text-muted/60" />}
                          title="Invoice items not loaded inline"
                          description="Use Open Full Sales Invoice to inspect complete item batch & tax details."
                        />
                      ) : (
                        invoiceItems.map((it, idx) => (
                          <UITableRow key={it._id || idx}>
                            <UITableCell className="py-2.5 px-4 text-xs font-medium text-text">
                              <div>{it.productName || it.name || "Product Item"}</div>
                              {it.batchNo && (
                                <div className="text-[10.5px] font-mono text-text-muted">
                                  Batch: {it.batchNo}
                                </div>
                              )}
                            </UITableCell>
                            <UITableCell align="center" mono className="py-2.5 px-4 font-bold text-xs">
                              {it.quantity || it.qty || 1}
                            </UITableCell>
                            <UITableCell align="right" mono className="py-2.5 px-4 text-xs tabular-nums">
                              {formatCurrency(it.unitPrice || it.rate || it.mrp || 0)}
                            </UITableCell>
                            <UITableCell align="right" mono className="py-2.5 px-4 text-xs text-text-muted">
                              {it.gstRate || it.taxRate || 0}%
                            </UITableCell>
                            <UITableCell align="right" mono className="py-2.5 px-4 font-bold text-xs text-text tabular-nums">
                              {formatCurrency(
                                it.total || it.totalAmount || (Number(it.quantity || 1) * Number(it.unitPrice || 0))
                              )}
                            </UITableCell>
                          </UITableRow>
                        ))
                      )}
                    </UITableBody>
                  </UIScrollableTableCard>
                </>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5 space-y-4">
                  <UIKeyValueList
                    title={
                      sourceType === "CREDIT_SETTLEMENT"
                        ? "Credit Invoice Reconciliation"
                        : "Customer Advance Deposit Summary"
                    }
                    layout="bordered"
                    size="sm"
                    items={
                      sourceType === "CREDIT_SETTLEMENT"
                        ? [
                            { label: "Credit Reference", value: referenceNo || "—", mono: true },
                            { label: "Original Sales Invoice", value: details.invoiceNo || "—", mono: true },
                            { label: "Original Bill Amount", value: formatCurrency(details.invoiceAmount || 0), mono: true },
                            { label: "Settled Via UPI Now", value: formatCurrency(details.settledAmount ?? upiAmount), mono: true },
                            { label: "Balance Still Due", value: formatCurrency(details.balanceDue || 0), mono: true },
                          ]
                        : [
                            { label: "Advance Reference", value: details.referenceNumber || referenceNo || "—", mono: true },
                            { label: "Customer", value: customer?.name || "Customer" },
                            { label: "Deposited Via UPI", value: formatCurrency(upiAmount), mono: true },
                            { label: "Customer Wallet Balance After", value: formatCurrency(details.balanceAfter ?? upiAmount), mono: true },
                          ]
                    }
                  />
                  <div className="rounded-xl border border-border bg-surface p-4 text-xs text-text-muted flex items-center gap-2.5">
                    <User className="size-4 text-primary shrink-0" />
                    <span>
                      Collected by <strong>{details?.createdByName || "Cashier"}</strong> on{" "}
                      <span className="font-mono">{formatISTDateTime(date)}</span> against VPA{" "}
                      <strong className="font-mono text-text">{paymentQr?.upiId || "—"}</strong>.
                    </span>
                  </div>
                </div>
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
            onClick={handleCopySummary}
            startIcon={copiedSummary ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          >
            {copiedSummary ? "Copied Summary" : "Copy Tally Text"}
          </UIButton>
          {sourceType === "INVOICE" && onOpenInvoiceDrawer && (
            <UIButton
              type="button"
              variant="primary"
              size="sm"
              endIcon={<ExternalLink className="size-3.5" />}
              onClick={() => onOpenInvoiceDrawer(transaction)}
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

export const UpiTransactionDetailsDialog = ({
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
        <UpiTransactionDetailsContent
          key={String(transaction.id || transaction.rawId || transaction.referenceNo || "upi")}
          onClose={onClose}
          transaction={transaction}
          onOpenInvoiceDrawer={onOpenInvoiceDrawer}
        />
      )}
    </UIModal>
  );
};

export default UpiTransactionDetailsDialog;
