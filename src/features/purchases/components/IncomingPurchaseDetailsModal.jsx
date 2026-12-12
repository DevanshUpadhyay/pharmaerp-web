import {
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Receipt,
  XCircle,
} from "lucide-react";
import {
  UIAlert,
  UIButton,
  UIModal,
  UIModalBody,
  UIModalDescription,
  UIModalFooter,
  UIModalHeader,
  UIModalTitle,
  UITable,
  UITableBody,
  UITableCell,
  UITableHead,
  UITableHeader,
  UITableRow,
} from "@/components/ui";
import { IncomingPaymentBadge, IncomingStatusBadge } from "./IncomingStatusBadge";

const formatCurrency = (val) => {
  if (val === undefined || val === null || Number.isNaN(Number(val))) return "0.00";
  return Number(val).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDate = (val) => {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const IncomingPurchaseDetailsModal = ({
  incomingPurchase,
  isOpen,
  onClose,
  onAccept,
  onReject,
  onViewPurchaseBill,
  isAccepting = false,
  isViewingBill = false,
}) => {
  if (!isOpen || !incomingPurchase) return null;

  const status = String(incomingPurchase.inwardStatus || "PENDING").toUpperCase();
  const isPending = status === "PENDING";
  const isAccepted = status === "ACCEPTED";
  const isRejected = status === "REJECTED";
  const items = Array.isArray(incomingPurchase.cartItems) && incomingPurchase.cartItems.length > 0
    ? incomingPurchase.cartItems
    : (incomingPurchase.items || []);

  const supplierName =
    incomingPurchase.supplier?.businessName ||
    incomingPurchase.supplier?.name ||
    incomingPurchase.originCompany?.name ||
    "-";

  const sellerCompanyName = incomingPurchase.originCompany?.name || "-";

  return (
    <UIModal isOpen={isOpen} onClose={onClose} size="3xl">
      <UIModalHeader>
        <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0 border border-primary/20">
              <Receipt className="size-5" />
            </div>
            <div className="min-w-0">
              <UIModalTitle className="flex items-center gap-2 flex-wrap">
                <span>Incoming Purchase Details</span>
                <IncomingStatusBadge status={status} />
                <IncomingPaymentBadge
                  paymentStatus={incomingPurchase.paymentStatus}
                  paymentMode={incomingPurchase.paymentMode}
                />
              </UIModalTitle>
              <UIModalDescription className="truncate">
                Inter-company sale bill from {sellerCompanyName} ({incomingPurchase.invoiceNo || "-"})
              </UIModalDescription>
            </div>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="space-y-4">
        {isRejected && incomingPurchase.inwardRejectionReason && (
          <UIAlert
            intent="danger"
            title="Rejected Incoming Purchase"
            description={`Reason: ${incomingPurchase.inwardRejectionReason}${
              incomingPurchase.inwardRejectedAt
                ? ` (${formatDate(incomingPurchase.inwardRejectedAt)})`
                : ""
            }`}
          />
        )}

        {/* Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-3.5 rounded-2xl border border-border bg-surface-alt/60 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
              <Calendar className="size-3" /> Purchase Date
            </span>
            <span className="font-mono font-bold text-text mt-1 block">
              {formatDate(incomingPurchase.date || incomingPurchase.createdAt)}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
              <Building2 className="size-3" /> Supplier Name
            </span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 mt-1 block truncate">
              {supplierName}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
              <FileText className="size-3" /> Supplier Inv #
            </span>
            <span className="font-mono font-bold text-primary mt-1 block truncate">
              {incomingPurchase.invoiceNo || "-"}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
              Company / Seller
            </span>
            <span className="font-semibold text-text mt-1 block truncate">
              {sellerCompanyName}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
              Tax Amount
            </span>
            <span className="font-mono font-bold text-text mt-1 block tabular-nums">
              ₹{formatCurrency(incomingPurchase.tax)}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
              Total Amount
            </span>
            <span className="font-mono font-extrabold text-primary text-sm mt-0.5 block tabular-nums">
              ₹{formatCurrency(incomingPurchase.grandTotal)}
            </span>
            {Number(incomingPurchase.paidAmount) > 0 && (
              <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                Paid ₹{formatCurrency(incomingPurchase.paidAmount)} · Due ₹{formatCurrency(incomingPurchase.amountDue ?? 0)}
              </span>
            )}
          </div>
        </div>

        {/* Line Items Table */}
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          <div className="max-h-[340px] overflow-auto">
            <UITable
              containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent"
              className="w-full text-xs"
            >
              <UITableHeader className="bg-surface-alt/90 sticky top-0 z-10">
                <UITableRow className="text-[10px] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  <UITableHead>Medicine / Item</UITableHead>
                  <UITableHead>Batch</UITableHead>
                  <UITableHead>Expiry</UITableHead>
                  <UITableHead align="center">Qty</UITableHead>
                  <UITableHead align="center">Free</UITableHead>
                  <UITableHead align="right">Sch %</UITableHead>
                  <UITableHead align="right">Rate</UITableHead>
                  <UITableHead align="right">MRP</UITableHead>
                  <UITableHead align="right">GST %</UITableHead>
                  <UITableHead align="right">Amount</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {items.map((it, idx) => (
                  <UITableRow key={it.id || it._id || idx}>
                    <UITableCell>
                      <div className="font-semibold text-text">
                        {it.name || it.productName || "Medicine"}
                      </div>
                      {it.pack && (
                        <div className="text-[10px] text-text-muted">{it.pack}</div>
                      )}
                    </UITableCell>
                    <UITableCell className="font-mono text-text-muted">
                      {it.batch || it.batchNo || "-"}
                    </UITableCell>
                    <UITableCell className="font-mono text-text-muted">
                      {it.expiry || it.expDate || "-"}
                    </UITableCell>
                    <UITableCell align="center" className="font-mono font-semibold tabular-nums">
                      {it.qty ?? it.quantity ?? 0}
                    </UITableCell>
                    <UITableCell align="center" className="font-mono text-text-muted tabular-nums">
                      {it.freeQty || 0}
                    </UITableCell>
                    <UITableCell align="right" className="font-mono text-text-muted tabular-nums">
                      {Number(it.schPct || it.saleScheme || it.schemeDiscountPercent || 0).toFixed(1)}%
                    </UITableCell>
                    <UITableCell align="right" className="font-mono tabular-nums">
                      ₹{formatCurrency(it.rate ?? it.unitPrice ?? it.price ?? 0)}
                    </UITableCell>
                    <UITableCell align="right" className="font-mono text-text-muted tabular-nums">
                      ₹{formatCurrency(it.mrp ?? 0)}
                    </UITableCell>
                    <UITableCell align="right" className="font-mono text-text-muted tabular-nums">
                      {Number(it.gst ?? it.gstRate ?? 0)}%
                    </UITableCell>
                    <UITableCell align="right" className="font-mono font-bold text-text tabular-nums">
                      ₹{formatCurrency(it.amount ?? it.total ?? 0)}
                    </UITableCell>
                  </UITableRow>
                ))}
              </UITableBody>
            </UITable>
          </div>
        </div>

        {/* Summary Totals */}
        <div className="flex flex-wrap items-center justify-end gap-6 px-4 py-3 rounded-xl border border-border bg-surface-alt/40 text-xs">
          <div>
            <span className="text-text-muted mr-1.5">Subtotal:</span>
            <span className="font-mono font-semibold tabular-nums">
              ₹{formatCurrency(incomingPurchase.subtotal)}
            </span>
          </div>
          {Number(incomingPurchase.discount || 0) > 0 && (
            <div>
              <span className="text-text-muted mr-1.5">Discount:</span>
              <span className="font-mono font-semibold text-amber-600 tabular-nums">
                -₹{formatCurrency(incomingPurchase.discount)}
              </span>
            </div>
          )}
          <div>
            <span className="text-text-muted mr-1.5">Tax Amount:</span>
            <span className="font-mono font-semibold tabular-nums">
              ₹{formatCurrency(incomingPurchase.tax)}
            </span>
          </div>
          <div className="text-sm">
            <span className="font-bold text-text mr-1.5">Total Amount:</span>
            <span className="font-mono font-extrabold text-primary tabular-nums">
              ₹{formatCurrency(incomingPurchase.grandTotal)}
            </span>
          </div>
        </div>
      </UIModalBody>

      <UIModalFooter className="flex flex-wrap items-center justify-between gap-2">
        <UIButton variant="ghost" onClick={onClose}>
          Close
        </UIButton>

        <div className="flex items-center gap-2">
          {isAccepted && incomingPurchase.inwardPurchaseBillId && (
            <UIButton
              variant="primary"
              startIcon={<Eye className="size-4" />}
              onClick={() => onViewPurchaseBill?.(incomingPurchase)}
              isLoading={isViewingBill}
              loadingText="Loading Bill..."
            >
              View Purchase Bill
              {incomingPurchase.inwardPurchaseBillNo
                ? ` (${incomingPurchase.inwardPurchaseBillNo})`
                : ""}
            </UIButton>
          )}

          {isPending && (
            <>
              <UIButton
                variant="outline"
                startIcon={<XCircle className="size-4 text-error" />}
                className="border-error/40 text-error hover:bg-error-soft"
                onClick={() => onReject?.(incomingPurchase)}
                disabled={isAccepting}
              >
                Reject
              </UIButton>
              <UIButton
                variant="success"
                startIcon={<CheckCircle2 className="size-4" />}
                onClick={() => onAccept?.(incomingPurchase)}
                isLoading={isAccepting}
                loadingText="Opening..."
              >
                Accept &amp; Create Bill
              </UIButton>
            </>
          )}
        </div>
      </UIModalFooter>
    </UIModal>
  );
};

export default IncomingPurchaseDetailsModal;
