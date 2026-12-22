import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Receipt,
  Printer,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  ArrowUpRight,
  Copy,
  Check,
  RefreshCw,
  Building2,
  Package,
  History,
  FileText,
  BookOpen,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
  UIInput,
  UITabs,
  UIKeyValueList,
  UISkeleton,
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
import creditNoteService from "../services/creditNoteService";
import {
  printCreditNoteSlip,
  extractCreditNoteItemDiscounts,
} from "../utils/printCreditNoteSlip";

const cleanBatchNo = (val) =>
  String(val || "")
    .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
    .trim();

const resolveStatusMeta = (status, isApproved = false) => {
  if (status === "APPROVED" || (isApproved && status === "ACTIVE")) {
    return { label: "Approved", color: "success" };
  }
  switch (status) {
    case "ACTIVE":
      return { label: "Active", color: "success" };
    case "PARTIALLY_REDEEMED":
      return { label: "Partially Used", color: "warning" };
    case "FULLY_REDEEMED":
    case "REDEEMED":
      return { label: "Fully Redeemed", color: "info" };
    case "CANCELLED":
      return { label: "Cancelled", color: "error" };
    case "EXPIRED":
      return { label: "Expired", color: "warning" };
    default:
      return { label: status || "Active", color: "neutral" };
  }
};

const resolveSourceLabel = (source) => {
  switch (source) {
    case "PURCHASE_RETURN":
      return "Purchase Return";
    case "SALES_RETURN":
      return "Sales Return";
    case "MANUAL_ADJUSTMENT":
    case "MANUAL":
      return "Manual Adjustment";
    case "RATE_DIFFERENCE":
      return "Rate Difference";
    default:
      return source ? String(source).replace(/_/g, " ") : "Sales Return";
  }
};

const formatActor = (userObj, nameFallback, fallback = "System") => {
  if (nameFallback) return nameFallback;
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

const formatAddressText = (addr) => {
  if (!addr) return "—";
  if (typeof addr === "string") return addr || "—";
  const parts = [
    addr.addressLine1,
    addr.addressLine2,
    addr.city,
    addr.district,
    addr.state,
    addr.pincode,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
};

const CreditNoteDetailsContent = ({
  onClose,
  creditNote,
  creditNoteId,
  onCancelSuccess,
}) => {
  const navigate = useNavigate();
  const resolvedId = creditNoteId || creditNote?._id || creditNote?.id || "";

  const [fetchedState, setFetchedState] = useState({ id: null, data: null });
  const [activeTab, setActiveTab] = useState("overview");
  const [copiedKey, setCopiedKey] = useState("");
  const [feedback, setFeedback] = useState(null);

  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    creditNoteService
      .getCreditNoteById(resolvedId)
      .then((res) => {
        if (cancelled) return;
        const data = res?.data?.data || res?.data || null;
        setFetchedState({ id: resolvedId, data });
      })
      .catch((err) => {
        if (cancelled) return;
        setFeedback({
          type: "error",
          message: err.response?.data?.message || "Failed to load complete details.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const item = useMemo(() => {
    if (fetchedState.id === resolvedId && fetchedState.data) {
      return fetchedState.data;
    }
    return creditNote || {};
  }, [fetchedState, resolvedId, creditNote]);

  const isLoading = Boolean(resolvedId && fetchedState.id !== resolvedId && !creditNote);
  const noteNo = item.creditNoteNo || "Credit Note";
  const status = item.status || "ACTIVE";
  const statusMeta = resolveStatusMeta(status, item.isApproved);
  const issueTimestamp = item.issueDate || item.date || item.createdAt;
  const issueTimeText = formatISTTransactionTime(item.createdAt, issueTimestamp);

  const totalAmount = Number(item.totalAmount || 0);
  const redeemedAmount = Number(item.redeemedAmount || 0);
  const balanceAmount = Number(item.balanceAmount || 0);
  const isCancelled = status === "CANCELLED";
  const canCancel =
    (status === "ACTIVE" || status === "APPROVED" || status === "PARTIALLY_REDEEMED") &&
    redeemedAmount === 0 &&
    !isCancelled;

  const isSupplier =
    item.partyType === "SUPPLIER" ||
    Boolean(item.supplierId) ||
    item.source === "PURCHASE_RETURN";
  const customerObj = item.customerId && typeof item.customerId === "object" ? item.customerId : null;
  const supplierObj = item.supplierId && typeof item.supplierId === "object" ? item.supplierId : null;

  const partyName = isSupplier
    ? supplierObj?.businessName || item.supplierName || "Supplier"
    : customerObj?.name || item.customerName || "Walk-in Retail Customer";
  const partyCode = isSupplier ? "" : customerObj?.customerCode || "";
  const partyPhone = isSupplier
    ? supplierObj?.mobile || item.supplierPhone || supplierObj?.phone || ""
    : customerObj?.mobile || customerObj?.phone || item.customerPhone || "";
  const partyGst = isSupplier
    ? supplierObj?.gstNumber || item.supplierGst || ""
    : customerObj?.gstNumber || customerObj?.gst || item.customerGst || "";
  const partyAddress = isSupplier
    ? formatAddressText(supplierObj?.address)
    : formatAddressText(customerObj?.billingAddress);

  const branchObj = item.branchId && typeof item.branchId === "object" ? item.branchId : null;
  const branchName = branchObj?.name || "Main Branch";
  const companyObj = item.companyId && typeof item.companyId === "object" ? item.companyId : null;
  const companyName = companyObj?.legalName || companyObj?.name || "";
  const sourceReturnObj =
    item.sourceReturnId && typeof item.sourceReturnId === "object" ? item.sourceReturnId : null;
  const originalInvObj =
    item.originalInvoiceId && typeof item.originalInvoiceId === "object"
      ? item.originalInvoiceId
      : null;
  const shiftObj = item.shiftId && typeof item.shiftId === "object" ? item.shiftId : null;
  const businessDayObj =
    item.businessDayId && typeof item.businessDayId === "object" ? item.businessDayId : null;
  const periodObj =
    item.financialPeriodId && typeof item.financialPeriodId === "object"
      ? item.financialPeriodId
      : null;
  const jvObj =
    item.journalVoucherId && typeof item.journalVoucherId === "object"
      ? item.journalVoucherId
      : null;

  const sourceReturnNo = item.sourceReturnNo || sourceReturnObj?.returnNo || sourceReturnObj?.debitNoteNo || "";
  const originalInvoiceNo = item.originalInvoiceNo || originalInvObj?.invoiceNo || "";
  const redemptions = Array.isArray(item.redemptions) ? item.redemptions : [];
  const items = Array.isArray(item.items) ? item.items : [];

  const handleCopy = (key, value) => {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const handleConfirmCancel = async () => {
    if (!resolvedId || !cancelReason.trim()) return;
    setIsCancelling(true);
    setFeedback(null);
    try {
      const res = await creditNoteService.cancelCreditNote(resolvedId, cancelReason.trim());
      const updated = res?.data?.data || res?.data || null;
      if (updated) {
        setFetchedState({ id: resolvedId, data: updated });
      }
      setFeedback({
        type: "success",
        message: "Credit note has been cancelled and reversed.",
      });
      setIsCancelConfirmOpen(false);
      setCancelReason("");
      onCancelSuccess?.(resolvedId);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.message || err.message || "Failed to cancel credit note.",
      });
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>
            {isSupplier ? "Supplier Credit Note" : "Customer Credit Note"}
          </UIModalTitle>
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
            {noteNo}
          </span>
          <UIBadge size="xs" color={statusMeta.color} variant="dot">
            {statusMeta.label}
          </UIBadge>
          {item.billingMode && (
            <UIBadge size="xs" color="neutral" variant="outline">
              {item.billingMode}
            </UIBadge>
          )}
          <UIBadge size="xs" color="info" variant="soft">
            {resolveSourceLabel(item.source)}
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${partyName}${partyCode ? ` (${partyCode})` : ""} · ${formatISTDate(issueTimestamp)}${
            issueTimeText ? ` ${issueTimeText}` : ""
          } · ${branchName}${companyName ? ` · ${companyName}` : ""}`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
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
                    <Receipt className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-text truncate leading-snug" title={partyName}>
                      {partyName}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                        {noteNo}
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
                      Source
                    </div>
                    <div className="font-semibold text-text truncate mt-0.5">
                      {resolveSourceLabel(item.source)}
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
                      Return Ref
                    </div>
                    <div className="font-mono font-semibold text-text truncate mt-0.5">
                      {sourceReturnNo || "Direct Issue"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Expiry
                    </div>
                    <div className="font-mono font-medium text-text truncate mt-0.5">
                      {item.expiryDate ? formatISTDate(item.expiryDate) : "No Expiry"}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-text-muted">
                      Usable Balance
                    </span>
                    <span
                      className={cn(
                        "text-base font-bold font-mono tabular-nums shrink-0",
                        balanceAmount > 0 ? "text-success" : "text-text"
                      )}
                    >
                      {formatCurrency(balanceAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px] text-text-muted">
                    <span>
                      Total <strong className="font-mono text-text">{formatCurrency(totalAmount)}</strong>
                    </span>
                    <span>
                      Used <strong className="font-mono text-info">{formatCurrency(redeemedAmount)}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Taxable Subtotal</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                    {formatCurrency(item.subtotal ?? totalAmount)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Total GST</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                    {formatCurrency(item.tax || 0)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                  Quick Copy & Links
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.creditNoteNo && (
                    <button
                      type="button"
                      onClick={() => handleCopy("cn", item.creditNoteNo)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "cn" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{item.creditNoteNo}</strong>
                    </button>
                  )}
                  {sourceReturnNo && (
                    <button
                      type="button"
                      onClick={() => handleCopy("ret", sourceReturnNo)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "ret" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{sourceReturnNo}</strong>
                    </button>
                  )}
                  {originalInvoiceNo && (
                    <button
                      type="button"
                      onClick={() => handleCopy("inv", originalInvoiceNo)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "inv" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{originalInvoiceNo}</strong>
                    </button>
                  )}
                </div>

                {isSupplier && (item.supplierId?._id || item.supplierId) && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="outline"
                    fullWidth
                    endIcon={<ArrowUpRight className="size-3.5" />}
                    onClick={() => {
                      const suppId = item.supplierId?._id || item.supplierId;
                      onClose?.();
                      navigate(`/finance/reports/supplier-ledger?supplierId=${suppId}`);
                    }}
                  >
                    Open Supplier Ledger
                  </UIButton>
                )}

                {jvObj?._id && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    fullWidth
                    startIcon={<BookOpen className="size-3.5" />}
                    endIcon={<ArrowUpRight className="size-3.5" />}
                    onClick={() => {
                      onClose?.();
                      navigate(`/finance/journal-vouchers/${jvObj._id}`);
                    }}
                  >
                    JV {jvObj.voucherNumber}
                  </UIButton>
                )}
              </div>
            </>
          )}
        </aside>

        {/* Right Detail Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {feedback && (
            <div
              className={cn(
                "shrink-0 rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2",
                feedback.type === "success"
                  ? "border-success/30 bg-success-soft text-success"
                  : "border-error/30 bg-error-soft text-error"
              )}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {isCancelled && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <XCircle className="size-4 shrink-0" />
                <span>
                  <strong>Cancelled:</strong> {item.cancelReason || "No reason specified"}
                </span>
              </div>
              {item.cancelledAt && (
                <span className="font-mono text-[11px]">{formatISTDateTime(item.cancelledAt)}</span>
              )}
            </div>
          )}

          {isCancelConfirmOpen && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-error text-xs font-bold">
                <AlertCircle className="size-4 shrink-0" />
                <span>Confirm Credit Note Cancellation (Reverses {formatCurrency(balanceAmount)})</span>
              </div>
              <UIInput
                type="text"
                placeholder="Reason for cancellation (required)..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                size="sm"
              />
              <div className="flex items-center justify-end gap-2">
                <UIButton
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setIsCancelConfirmOpen(false)}
                  disabled={isCancelling}
                >
                  Abort
                </UIButton>
                <UIButton
                  type="button"
                  variant="destructive"
                  size="xs"
                  onClick={handleConfirmCancel}
                  disabled={isCancelling || !cancelReason.trim()}
                  startIcon={
                    isCancelling ? (
                      <RefreshCw className="size-3 animate-spin" />
                    ) : (
                      <XCircle className="size-3.5" />
                    )
                  }
                >
                  {isCancelling ? "Cancelling..." : "Confirm Cancel"}
                </UIButton>
              </div>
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
                  label: "Overview, Taxes & Audit",
                  icon: <FileText className="size-3.5" />,
                },
                {
                  id: "items",
                  label: "Credited Items",
                  icon: <Package className="size-3.5" />,
                  badge: items.length || undefined,
                },
                {
                  id: "redemptions",
                  label: "Redemption History",
                  icon: <History className="size-3.5" />,
                  badge: redemptions.length || undefined,
                },
              ]}
            />
          </div>

          {activeTab === "overview" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UIKeyValueList
                  title={isSupplier ? "Supplier & Source Document" : "Customer & Source Document"}
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Party Type", value: item.partyType || (isSupplier ? "SUPPLIER" : "CUSTOMER") },
                    { label: isSupplier ? "Supplier Name" : "Customer Name", value: partyName },
                    { label: "Mobile / Contact", value: partyPhone || "—", mono: Boolean(partyPhone) },
                    { label: "GSTIN", value: partyGst || "—", mono: Boolean(partyGst) },
                    { label: "Address", value: partyAddress },
                    { label: "Source Return #", value: sourceReturnNo || "—", mono: Boolean(sourceReturnNo) },
                    { label: "Original Invoice #", value: originalInvoiceNo || "—", mono: Boolean(originalInvoiceNo) },
                  ]}
                />

                <UIKeyValueList
                  title="Monetary & GST Breakdown"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Taxable Subtotal", value: formatCurrency(item.subtotal ?? totalAmount), mono: true },
                    { label: "Total Discount", value: formatCurrency(item.discount || 0), mono: true },
                    { label: "CGST", value: formatCurrency(item.cgst || 0), mono: true },
                    { label: "SGST", value: formatCurrency(item.sgst || 0), mono: true },
                    { label: "IGST", value: formatCurrency(item.igst || 0), mono: true },
                    { label: "Round Off", value: formatCurrency(item.roundOff || 0), mono: true },
                    { label: "Credit Note Total", value: formatCurrency(totalAmount), mono: true },
                    { label: "Redeemed / Balance", value: `${formatCurrency(redeemedAmount)} / ${formatCurrency(balanceAmount)}`, mono: true },
                  ]}
                />

                <UIKeyValueList
                  title="Accounting, Approval & Audit Trail"
                  layout="bordered"
                  size="sm"
                  className="xl:col-span-2"
                  items={[
                    {
                      label: "Branch & Company",
                      value: [
                        branchName,
                        branchObj?.branchCode ? `(${branchObj.branchCode})` : "",
                        companyName ? `· ${companyName}` : "",
                      ]
                        .filter(Boolean)
                        .join(" "),
                    },
                    {
                      label: "Issue Timestamp (IST)",
                      value: `${formatISTDate(issueTimestamp)}${issueTimeText ? ` at ${issueTimeText}` : ""}`,
                      mono: true,
                    },
                    {
                      label: "POS Shift & Business Day",
                      value:
                        [
                          shiftObj?.shiftNo || shiftObj?.shiftNumber ? `Shift ${shiftObj.shiftNo || shiftObj.shiftNumber}` : "",
                          businessDayObj?.businessDayNo ? `Day ${businessDayObj.businessDayNo}` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—",
                    },
                    {
                      label: "Financial Period & JV",
                      value:
                        [
                          periodObj?.name || periodObj?.periodCode || "",
                          jvObj?.voucherNumber ? `JV ${jvObj.voucherNumber} (${jvObj.status || "POSTED"})` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—",
                    },
                    {
                      label: "Created By",
                      value: formatActor(item.createdBy, item.createdByName),
                    },
                    {
                      label: "Approval Status",
                      value: item.isApproved || status === "APPROVED"
                        ? `Approved by ${formatActor(item.approvedBy, item.approvedByName, "Manager")}${
                            item.approvedAt ? ` (${formatISTDateTime(item.approvedAt)})` : ""
                          }`
                        : "Auto-Issued / Standard",
                    },
                    {
                      label: "Approval / General Notes",
                      value: item.approvalNote || item.notes || "—",
                    },
                    ...(isCancelled
                      ? [
                          {
                            label: "Cancelled By & At",
                            value: `${formatActor(item.cancelledBy, null, "Authorized User")}${
                              item.cancelledAt ? ` · ${formatISTDateTime(item.cancelledAt)}` : ""
                            }`,
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            </div>
          ) : activeTab === "items" ? (
            <UIScrollableTableCard
              className="flex-1 min-h-0"
              header={
                <>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Package className="size-3.5 text-primary" />
                    <span>Returned / Credited Line Items</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-text">
                    {items.length} line(s)
                  </span>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Item / Product</UITableHead>
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Batch &amp; Exp</UITableHead>
                  <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Qty</UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Rate</UITableHead>
                  <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Discounts</UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">GST</UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Net Value</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {items.length === 0 ? (
                  <UITableEmpty
                    colSpan={7}
                    icon={<Package className="size-8 text-text-muted/60" />}
                    title="No item lines stored"
                    description="Manual adjustment or lump-sum credit note without product line breakdown."
                  />
                ) : (
                  items.map((it, idx) => {
                    const { schemePct, tradePct, condPct, flatDisc } =
                      extractCreditNoteItemDiscounts(it);
                    const hasAnyDisc =
                      schemePct > 0 || tradePct > 0 || condPct > 0 || flatDisc > 0;
                    const cleanBatch = cleanBatchNo(it.batchNo || it.batchNumber || it.batch || "");
                    const rawExp = it.expiry || it.expiryDate || "";
                    const expDisplay =
                      typeof rawExp === "string" && (rawExp.includes("/") || rawExp.includes("-"))
                        ? rawExp
                        : rawExp
                          ? formatISTDate(rawExp)
                          : "";

                    return (
                      <UITableRow key={it._id || idx}>
                        <UITableCell className="py-2.5 px-4 text-xs font-medium text-text">
                          <div>{it.productName || it.name || "Product Item"}</div>
                          {(it.pack || it.purchaseBillNo) && (
                            <div className="text-[10.5px] text-text-muted font-normal flex items-center gap-2">
                              {it.pack && <span>{it.pack}</span>}
                              {it.purchaseBillNo && (
                                <span className="font-mono text-primary">
                                  Bill #{it.purchaseBillNo}
                                </span>
                              )}
                            </div>
                          )}
                        </UITableCell>
                        <UITableCell className="py-2.5 px-4 text-[11px] font-mono whitespace-nowrap">
                          <div className="font-semibold text-text">{cleanBatch || "—"}</div>
                          {expDisplay && expDisplay !== "—" && (
                            <div className="text-[10px] text-text-muted">Exp: {expDisplay}</div>
                          )}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 font-bold text-xs">
                          {it.quantity || it.qty || it.returnQty || 1}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs tabular-nums whitespace-nowrap">
                          {formatCurrency(it.unitPrice || it.rate || 0)}
                        </UITableCell>
                        <UITableCell align="center" className="py-2.5 px-4">
                          {hasAnyDisc ? (
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              {schemePct > 0 && (
                                <UIBadge size="xs" color="info" variant="soft">
                                  Sch {schemePct}%
                                </UIBadge>
                              )}
                              {tradePct > 0 && (
                                <UIBadge size="xs" color="success" variant="soft">
                                  Disc {tradePct}%
                                </UIBadge>
                              )}
                              {condPct > 0 && (
                                <UIBadge size="xs" color="warning" variant="soft">
                                  Cond {condPct}%
                                </UIBadge>
                              )}
                              {flatDisc > 0 &&
                                schemePct === 0 &&
                                tradePct === 0 &&
                                condPct === 0 && (
                                  <UIBadge size="xs" color="neutral" variant="outline">
                                    -{formatCurrency(flatDisc)}
                                  </UIBadge>
                                )}
                            </div>
                          ) : (
                            <span className="text-text-muted font-mono">—</span>
                          )}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap">
                          {it.gstRate || it.taxRate || it.gstPct || 0}%
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 font-bold text-xs text-text tabular-nums whitespace-nowrap">
                          {formatCurrency(it.totalAmount || it.total || 0)}
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
            </UIScrollableTableCard>
          ) : (
            <UIScrollableTableCard
              className="flex-1 min-h-0"
              header={
                <>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <History className="size-3.5 text-primary" />
                    <span>Invoice Redemption History</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-text">
                    {redemptions.length} redemption(s)
                  </span>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Invoice No</UITableHead>
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Redeemed At (IST)</UITableHead>
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Shift / Cashier</UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                    Amount
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {redemptions.length === 0 ? (
                  <UITableEmpty
                    colSpan={4}
                    icon={<Clock className="size-8 text-text-muted/60" />}
                    title="No redemptions recorded yet"
                    description="Full balance remains available for upcoming invoices or bill adjustments."
                  />
                ) : (
                  redemptions.map((r, idx) => {
                    const invRef =
                      r.invoiceId && typeof r.invoiceId === "object" ? r.invoiceId : null;
                    const rShift =
                      r.shiftId && typeof r.shiftId === "object" ? r.shiftId : null;
                    return (
                      <UITableRow key={r._id || idx}>
                        <UITableCell mono className="py-2.5 px-4 font-semibold text-xs text-primary whitespace-nowrap">
                          {r.invoiceNo || invRef?.invoiceNo || "Invoice"}
                        </UITableCell>
                        <UITableCell mono className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap">
                          {formatISTDateTime(r.redeemedAt)}
                        </UITableCell>
                        <UITableCell className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap">
                          {[
                            rShift?.shiftNo ? `Shift ${rShift.shiftNo}` : "",
                            formatActor(r.createdBy, null, ""),
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 font-bold text-xs text-info tabular-nums whitespace-nowrap">
                          {formatCurrency(r.amount)}
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
              {redemptions.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                    <td colSpan={3} className="py-2.5 px-4 text-text">
                      Total Redeemed Against Invoices
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-info">
                      {formatCurrency(redeemedAmount)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </UIScrollableTableCard>
          )}
        </div>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => printCreditNoteSlip(item)}
            startIcon={<Printer className="size-3.5" />}
          >
            Print Slip
          </UIButton>
          {canCancel && !isCancelConfirmOpen && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              className="text-error border-error/40 hover:bg-error-soft"
              onClick={() => setIsCancelConfirmOpen(true)}
              startIcon={<XCircle className="size-3.5" />}
            >
              Cancel Note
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

export const CreditNoteDetailsDialog = ({
  isOpen,
  open,
  onClose,
  creditNote,
  creditNoteId,
  onCancelSuccess,
}) => {
  const isVisible = Boolean(isOpen ?? open);
  const resolvedId = creditNoteId || creditNote?._id || creditNote?.id || "credit-note";

  return (
    <UIModal
      isOpen={isVisible}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isVisible && (
        <CreditNoteDetailsContent
          key={String(resolvedId)}
          onClose={onClose}
          creditNote={creditNote}
          creditNoteId={creditNoteId}
          onCancelSuccess={onCancelSuccess}
        />
      )}
    </UIModal>
  );
};

export default CreditNoteDetailsDialog;
