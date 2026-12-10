// src/features/sales/credit-notes/components/CreditNoteDetailsDialog.jsx

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Receipt,
  Calendar,
  Printer,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  ArrowUpRight,
  Copy,
  Check,
  RefreshCw,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIBadge,
  UIInput,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import creditNoteService from "../services/creditNoteService";
import {
  printCreditNoteSlip,
  extractCreditNoteItemDiscounts,
} from "../utils/printCreditNoteSlip";

const formatCurrency = (val) => {
  if (val === undefined || val === null || Number.isNaN(Number(val))) return "0.00";
  return Number(val).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (val) => {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const cleanBatchNo = (val) =>
  String(val || "")
    .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
    .trim();

const getStatusBadge = (status, isApproved = false) => {
  if (status === "APPROVED" || (isApproved && status === "ACTIVE")) {
    return (
      <UIBadge variant="soft" color="success" size="xs" className="font-semibold inline-flex items-center gap-1">
        <CheckCircle2 className="size-3" /> Approved
      </UIBadge>
    );
  }
  switch (status) {
    case "ACTIVE":
      return (
        <UIBadge variant="soft" color="success" size="xs" className="font-semibold inline-flex items-center gap-1">
          <CheckCircle2 className="size-3" /> Active
        </UIBadge>
      );
    case "PARTIALLY_REDEEMED":
      return (
        <UIBadge variant="soft" color="warning" size="xs" className="font-semibold inline-flex items-center gap-1">
          <Clock className="size-3" /> Partially Used
        </UIBadge>
      );
    case "FULLY_REDEEMED":
      return (
        <UIBadge variant="soft" color="info" size="xs" className="font-semibold inline-flex items-center gap-1">
          <CheckCircle2 className="size-3" /> Fully Redeemed
        </UIBadge>
      );
    case "CANCELLED":
      return (
        <UIBadge variant="soft" color="error" size="xs" className="font-semibold inline-flex items-center gap-1">
          <XCircle className="size-3" /> Cancelled
        </UIBadge>
      );
    default:
      return (
        <UIBadge variant="soft" color="neutral" size="xs" className="font-semibold">
          {status || "ACTIVE"}
        </UIBadge>
      );
  }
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
  const navigate = useNavigate();
  const resolvedId = creditNoteId || creditNote?._id || creditNote?.id;

  const [fetchedItem, setFetchedItem] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Cancellation State
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (!isVisible || !resolvedId) return;

    let cancelled = false;
    creditNoteService
      .getCreditNoteById(resolvedId)
      .then((res) => {
        if (cancelled) return;
        const data = res?.data?.data || res?.data;
        if (data) setFetchedItem(data);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to load credit note details:", err);
        setFeedback({
          type: "error",
          message: err.response?.data?.message || "Failed to load complete details.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [isVisible, resolvedId]);

  const handleClose = () => {
    setFeedback(null);
    setIsCancelConfirmOpen(false);
    setCancelReason("");
    onClose?.();
  };

  if (!isVisible) return null;

  const item =
    (fetchedItem && String(fetchedItem._id || fetchedItem.id) === String(resolvedId)
      ? fetchedItem
      : creditNote) || {};
  const noteNo = item.creditNoteNo || "Credit Note";
  const status = item.status || "ACTIVE";
  const issueTimestamp = item.issueDate || item.date || item.createdAt;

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
  const customer = item.customerId;
  const partyName = isSupplier
    ? item.supplierId?.businessName || item.supplierName || "Supplier"
    : (typeof customer === "object" ? customer?.name : null) ||
      item.customerName ||
      "Walk-in Retail Customer";
  const partyPhone = isSupplier
    ? item.supplierId?.mobile || item.supplierPhone || item.supplierId?.phone || ""
    : (typeof customer === "object" ? customer?.mobile || customer?.phone : null) ||
      item.customerPhone ||
      "";
  const partyGst = isSupplier
    ? item.supplierId?.gstNumber || item.supplierGst || ""
    : (typeof customer === "object" ? customer?.gstNumber || customer?.gst : null) ||
      item.customerGst ||
      "";

  const branch = item.branchId;
  const branchName = typeof branch === "object" ? branch?.name : "Main Branch";

  const redemptions = Array.isArray(item.redemptions) ? item.redemptions : [];
  const items = Array.isArray(item.items) ? item.items : [];

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handlePrint = () => {
    printCreditNoteSlip(item);
  };

  const handleConfirmCancel = async () => {
    if (!resolvedId || !cancelReason.trim()) return;
    setIsCancelling(true);
    setFeedback(null);
    try {
      const res = await creditNoteService.cancelCreditNote(resolvedId, cancelReason.trim());
      const updated = res?.data?.data || res?.data;
      if (updated) {
        setFetchedItem(updated);
      }
      setFeedback({
        type: "success",
        message: "Credit note has been cancelled and reversed.",
      });
      setIsCancelConfirmOpen(false);
      setCancelReason("");
      if (typeof onCancelSuccess === "function") {
        onCancelSuccess(resolvedId);
      }
    } catch (err) {
      console.error("Failed to cancel credit note:", err);
      setFeedback({
        type: "error",
        message: err.response?.data?.message || err.message || "Failed to cancel credit note.",
      });
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <UIModal
      isOpen={isVisible}
      onClose={isCancelling ? undefined : handleClose}
      closeOnBackdrop={!isCancelling}
      closeOnEsc={!isCancelling}
      showCloseButton={!isCancelling}
      size="xl"
    >
      {/* ── 1. Compact Header ── */}
      <UIModalHeader className="px-5 pt-4 pb-3 border-b border-border">
        <div className="flex items-start gap-3">
          <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
            <Receipt className="size-4.5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <UIModalTitle className="text-base sm:text-lg font-extrabold font-mono text-text tracking-tight">
                {noteNo}
              </UIModalTitle>
              {getStatusBadge(status, item.isApproved)}
              {item.billingMode && (
                <UIBadge variant="soft" color="neutral" size="xs" className="font-semibold">
                  {item.billingMode}
                </UIBadge>
              )}
            </div>
            <UIModalDescription className="text-xs text-text-muted flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleCopyCode(noteNo)}
                className="inline-flex items-center gap-1 hover:text-text transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="size-3 text-emerald-600" />
                ) : (
                  <Copy className="size-3" />
                )}
                <span>{copiedCode ? "Copied" : "Copy"}</span>
              </button>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3" />
                {formatDate(issueTimestamp)}
                {formatTime(issueTimestamp) ? ` ${formatTime(issueTimestamp)}` : ""}
              </span>
              {item.approvedByName && (
                <>
                  <span>·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    Approved by {item.approvedByName}
                  </span>
                </>
              )}
            </UIModalDescription>
          </div>
        </div>
      </UIModalHeader>

      {/* ── 2. Clean Unboxy Body ── */}
      <UIModalBody className="px-5 py-3.5 space-y-3.5 max-h-[72vh] overflow-y-auto">
        {feedback && (
          <div
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium",
              feedback.type === "success"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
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
          <div className="px-3 py-2 rounded-lg bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
            <span>
              <strong>Cancelled:</strong> {item.cancelReason || "No reason specified"}
            </span>
            {item.cancelledAt && (
              <span className="font-mono text-[11px] opacity-80 shrink-0">
                {formatDate(item.cancelledAt)}
              </span>
            )}
          </div>
        )}

        {/* Flat Financial Strip (No 4 stacked boxes) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-3.5 py-2.5 rounded-lg bg-surface-alt/50">
          <div>
            <span className="text-[11px] text-text-muted block">Total Value</span>
            <span className="text-base font-bold font-mono text-text tabular-nums">
              ₹{formatCurrency(totalAmount)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-text-muted block">Redeemed</span>
            <span className="text-base font-bold font-mono text-blue-700 dark:text-blue-300 tabular-nums">
              ₹{formatCurrency(redeemedAmount)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-text-muted block">Usable Balance</span>
            <span className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
              ₹{formatCurrency(balanceAmount)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-text-muted block">Validity</span>
            <span className="text-sm font-semibold text-text block mt-0.5">
              {item.expiryDate ? formatDate(item.expiryDate) : "No Expiry"}
            </span>
          </div>
        </div>

        {/* Simple Two-Column Metadata Row (No outer card boxes) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-border/60 text-xs">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-text-muted">
                {isSupplier ? "Supplier" : "Customer"}
              </span>
              {isSupplier && (item.supplierId?._id || item.supplierId) && (
                <button
                  type="button"
                  onClick={() => {
                    const suppId = item.supplierId?._id || item.supplierId;
                    handleClose();
                    navigate(`/finance/reports/supplier-ledger?supplierId=${suppId}`);
                  }}
                  className="text-[11px] text-primary hover:underline font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  View Ledger <ArrowUpRight className="size-3" />
                </button>
              )}
            </div>
            <div className="font-bold text-text truncate">{partyName}</div>
            {(partyPhone || partyGst) && (
              <div className="text-[11px] text-text-muted flex flex-wrap gap-x-3">
                {partyPhone && <span className="font-mono">{partyPhone}</span>}
                {partyGst && <span className="font-mono">GSTIN: {partyGst}</span>}
              </div>
            )}
          </div>

          <div className="space-y-0.5 min-w-0">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-text-muted block">
              Reference &amp; Branch
            </span>
            <div className="font-semibold text-text">
              {item.source === "PURCHASE_RETURN"
                ? "Purchase Return"
                : item.source === "MANUAL_ADJUSTMENT" || item.source === "MANUAL"
                ? "Manual Adjustment"
                : "Sales Return"}
              <span className="text-text-muted font-normal"> · {branchName}</span>
            </div>
            <div className="text-[11px] text-text-muted flex flex-wrap gap-x-3 font-mono">
              {item.sourceReturnNo && (
                <span>
                  Voucher: <strong className="text-primary">{item.sourceReturnNo}</strong>
                </span>
              )}
              {item.originalInvoiceNo && <span>Inv: {item.originalInvoiceNo}</span>}
            </div>
          </div>
        </div>

        {/* Optional Note (Inline, no heavy box) */}
        {(item.approvalNote || item.notes) && (
          <p className="text-[11.5px] text-text-muted leading-snug">
            <strong className="text-text">{item.approvalNote ? "Approval Note:" : "Notes:"}</strong>{" "}
            {item.approvalNote || item.notes}
          </p>
        )}

        {/* Returned Items Table */}
        {items.length > 0 && (
          <div className="rounded-lg border border-border overflow-hidden">
            <UITable containerClassName="rounded-none border-0 shadow-none">
              <UITableHeader className="bg-surface-alt/60">
                <UITableRow className="border-b border-border text-[10.5px] font-semibold text-text-muted uppercase">
                  <UITableHead className="py-2 px-2.5">Item / Product</UITableHead>
                  <UITableHead className="py-2 px-2.5">Batch &amp; Exp</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-center">Qty</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-right">Rate</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-center">Discounts</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-right">GST</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-right">Net Value</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {items.map((it, idx) => {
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
                      ? formatDate(rawExp)
                      : "";

                  return (
                    <UITableRow key={it._id || idx} className="hover:bg-surface-alt/30">
                      <UITableCell className="py-2 px-2.5 text-xs font-medium text-text">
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
                      <UITableCell className="py-2 px-2.5 text-[11px] font-mono whitespace-nowrap">
                        <div className="font-semibold text-text">{cleanBatch || "—"}</div>
                        {expDisplay && expDisplay !== "—" && (
                          <div className="text-[10px] text-text-muted">Exp: {expDisplay}</div>
                        )}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-center font-mono font-bold text-xs">
                        {it.quantity || it.qty || it.returnQty || 1}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-right font-mono text-xs">
                        ₹{formatCurrency(it.unitPrice || it.rate || 0)}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-center">
                        {hasAnyDisc ? (
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            {schemePct > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 font-mono text-[10px] font-semibold">
                                Sch {schemePct}%
                              </span>
                            )}
                            {tradePct > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-semibold">
                                Disc {tradePct}%
                              </span>
                            )}
                            {condPct > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold">
                                Cond {condPct}%
                              </span>
                            )}
                            {flatDisc > 0 &&
                              schemePct === 0 &&
                              tradePct === 0 &&
                              condPct === 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-surface-alt text-text font-mono text-[10px] font-semibold">
                                  -₹{formatCurrency(flatDisc)}
                                </span>
                              )}
                          </div>
                        ) : (
                          <span className="text-text-muted font-mono">—</span>
                        )}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-right font-mono text-xs text-text-muted">
                        {it.gstRate || it.taxRate || it.gstPct || 0}%
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-right font-mono font-bold text-xs text-text">
                        ₹{formatCurrency(it.totalAmount || it.total || 0)}
                      </UITableCell>
                    </UITableRow>
                  );
                })}
              </UITableBody>
            </UITable>
          </div>
        )}

        {/* Redemption History (Only shown when redemptions exist) */}
        {redemptions.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider block">
              Redemptions ({redemptions.length})
            </span>
            <div className="rounded-lg border border-border overflow-hidden">
              <UITable containerClassName="rounded-none border-0 shadow-none">
                <UITableBody>
                  {redemptions.map((r, i) => (
                    <UITableRow key={r._id || i}>
                      <UITableCell className="py-1.5 px-2.5 font-mono font-semibold text-xs text-primary">
                        {r.invoiceNo || "Invoice"}
                      </UITableCell>
                      <UITableCell className="py-1.5 px-2.5 text-text-muted font-mono text-[11px]">
                        {formatDate(r.redeemedAt)} {formatTime(r.redeemedAt)}
                      </UITableCell>
                      <UITableCell className="py-1.5 px-2.5 text-right font-mono font-bold text-xs text-blue-700 dark:text-blue-300">
                        ₹{formatCurrency(r.amount)}
                      </UITableCell>
                    </UITableRow>
                  ))}
                </UITableBody>
              </UITable>
            </div>
          </div>
        )}

        {/* Cancel Confirmation Sub-Panel */}
        {isCancelConfirmOpen && (
          <div className="p-3 rounded-lg bg-rose-500/10 space-y-2">
            <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300 text-xs font-bold">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>Confirm Cancellation (Reverses ₹{formatCurrency(balanceAmount)})</span>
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
                variant="ghost"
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
      </UIModalBody>

      {/* ── 3. Clean Footer ── */}
      <UIModalFooter className="px-5 py-3 border-t border-border bg-surface-alt/30">
        <div className="flex items-center justify-between gap-2 w-full">
          <div>
            {canCancel && !isCancelConfirmOpen && (
              <UIButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsCancelConfirmOpen(true)}
                className="text-rose-600 hover:bg-rose-500/10"
                startIcon={<XCircle className="size-3.5" />}
              >
                Cancel Note
              </UIButton>
            )}
          </div>
          <div className="flex items-center gap-2">
            <UIButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClose}
            >
              Close
            </UIButton>
            <UIButton
              type="button"
              variant="primary"
              size="sm"
              onClick={handlePrint}
              startIcon={<Printer className="size-3.5" />}
            >
              Print Slip
            </UIButton>
          </div>
        </div>
      </UIModalFooter>
    </UIModal>
  );
};

export default CreditNoteDetailsDialog;
