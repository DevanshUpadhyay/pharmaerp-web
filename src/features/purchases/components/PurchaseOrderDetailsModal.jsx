// src/features/purchases/components/PurchaseOrderDetailsModal.jsx

import { useCallback, useRef, useState } from "react";
import {
  Printer,
  Truck,
  Link2,
  Clock,
  Trash2,
  Pencil,
  Send,
} from "lucide-react";
import {
  UIModal,
  UIButton,
  UIBadge,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableScrollArea,
  UIInfiniteScroll,
} from "@/components/ui";
import { PermissionGate } from "@/components/common/PermissionGate";
import useCompany from "@/features/company/hooks/useCompany";
import { printPurchaseOrder } from "../utils/printPurchaseOrder";

const ITEMS_CHUNK = 25;

const STATUS_BADGE_MAP = {
  DRAFT: { label: "Draft", color: "neutral" },
  PENDING: { label: "Pending Review", color: "warning" },
  ACCEPTED: { label: "Accepted", color: "info" },
  PARTIAL: { label: "Partially Billed", color: "warning" },
  BILLED: { label: "Billed", color: "success" },
  DISPATCHED: { label: "Dispatched", color: "success" },
  CANCELLED: { label: "Cancelled", color: "error" },
};

const formatCurrency = (val) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const PurchaseOrderDetailsModal = ({
  po,
  isOpen,
  onClose,
  onEditPO,
  onSendPO,
  onCancelPO,
}) => {
  if (!isOpen || !po) return null;

  return (
    <PurchaseOrderDetailsModalContent
      key={po.id || po.poNumber}
      po={po}
      onClose={onClose}
      onEditPO={onEditPO}
      onSendPO={onSendPO}
      onCancelPO={onCancelPO}
    />
  );
};

function PurchaseOrderDetailsModalContent({
  po,
  onClose,
  onEditPO,
  onSendPO,
  onCancelPO,
}) {
  const { currentCompany } = useCompany();
  const itemsScrollRef = useRef(null);
  const [scrollRootEl, setScrollRootEl] = useState(null);
  const [visibleCount, setVisibleCount] = useState(ITEMS_CHUNK);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const attachScrollRef = useCallback((el) => {
    itemsScrollRef.current = el;
    setScrollRootEl(el);
  }, []);

  const allItems = Array.isArray(po.items) ? po.items : [];
  const visibleItems = allItems.slice(0, visibleCount);
  const hasMoreItems = visibleItems.length < allItems.length;

  const handleLoadMoreItems = useCallback(() => {
    setVisibleCount((prev) => Math.min(allItems.length, prev + ITEMS_CHUNK));
  }, [allItems.length]);

  const statusMeta = STATUS_BADGE_MAP[po.status] || { label: po.status, color: "neutral" };
  const isDraft = po.status === "DRAFT";
  const canCancel = !["BILLED", "DISPATCHED", "CANCELLED"].includes(po.status);
  const supplierName = po.supplier?.businessName || "Supplier";
  const supplierPhone = po.supplier?.mobile || "";
  const supplierGst = po.supplier?.gstNumber || "";
  const totals = po.totals || { subtotal: 0, gstAmount: 0, grandTotal: 0 };

  const handleCancel = async () => {
    if (!onCancelPO) return;
    setIsCancelling(true);
    try {
      await onCancelPO(po.id);
      onClose();
    } finally {
      setIsCancelling(false);
    }
  };

  const handleSend = async () => {
    if (!onSendPO) return;
    setIsSending(true);
    try {
      await onSendPO(po.id);
      onClose();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <UIModal isOpen onClose={onClose} size="lg">
      <div className="p-5 sm:p-6 font-sans space-y-4 text-xs">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Truck className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold font-mono text-text">{po.poNumber}</h2>
                {po.orderNo && po.orderNo !== po.poNumber && (
                  <span className="text-[11px] font-mono text-text-muted">
                    SO: {po.orderNo}
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                {isDraft ? "Draft created" : "Ordered on"} {formatDate(po.orderDate)}
                {po.expectedDelivery ? ` • Expected ${formatDate(po.expectedDelivery)}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <UIBadge variant="soft" color={statusMeta.color} size="sm">
              {statusMeta.label}
            </UIBadge>
            {po.isSyncedToPanel ? (
              <UIBadge variant="soft" color="success" size="sm" className="inline-flex items-center gap-1">
                <Link2 className="size-3" />
                Panel Synced
              </UIBadge>
            ) : (
              <UIBadge variant="soft" color="neutral" size="sm" className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {isDraft ? "Not Sent Yet" : po.connectionStatus === "PENDING" ? "Pending Invite" : "ERP Only"}
              </UIBadge>
            )}
          </div>
        </div>

        {/* Supplier & Sync Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-alt/50 border border-border/70">
          <div>
            <span className="text-[10.5px] font-semibold text-text-muted uppercase tracking-wider">
              Supplier
            </span>
            <p className="font-bold text-text text-sm mt-0.5">{supplierName}</p>
            {(supplierPhone || supplierGst) && (
              <p className="text-text-muted font-mono mt-0.5 text-[11px]">
                {[supplierPhone, supplierGst ? `GST: ${supplierGst}` : ""].filter(Boolean).join(" • ")}
              </p>
            )}
          </div>
          <div>
            <span className="text-[10.5px] font-semibold text-text-muted uppercase tracking-wider">
              Supplier Panel Sync
            </span>
            <p className="font-semibold text-text mt-0.5">
              {isDraft
                ? "Draft — not visible to supplier yet"
                : po.isSyncedToPanel
                  ? "Visible in supplier's Sales Orders"
                  : po.connectionStatus === "PENDING"
                    ? "Waiting for supplier to accept invite"
                    : po.connectionStatus === "MIGRATED_TO_ERP"
                      ? "Supplier uses PharmaERP"
                      : "Not connected to Supplier Panel"}
            </p>
            {po.linkedBillIds?.length > 0 && (
              <p className="text-success font-mono text-[11px] mt-0.5">
                {po.linkedBillIds.length} supplier bill{po.linkedBillIds.length === 1 ? "" : "s"} linked
              </p>
            )}
          </div>
        </div>

        {/* Scrollable Sticky-Header Line Items Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-[11px] uppercase tracking-wider text-text-muted">
              Ordered Line Items ({allItems.length})
            </h3>
            {hasMoreItems && (
              <span className="font-mono text-[11px] text-primary">
                Showing {visibleItems.length} of {allItems.length} — scroll to load more
              </span>
            )}
          </div>

          <div className="h-[260px] rounded-xl border border-border/80 bg-surface overflow-hidden flex flex-col relative">
            <UITableScrollArea containerRef={attachScrollRef} className="divide-y divide-border/60">
              <UITable
                stickyHeader
                containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
                className="w-full text-xs font-sans"
              >
                <UITableHeader sticky className="sticky top-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-xs">
                  <UITableRow className="border-b border-border text-[10.5px] font-semibold uppercase tracking-wider text-text-muted bg-surface-alt">
                    <UITableHead sticky className="min-w-[180px]">Medicine / Product</UITableHead>
                    <UITableHead sticky className="min-w-[75px]">Pack</UITableHead>
                    <UITableHead sticky align="right" className="w-20">Ordered</UITableHead>
                    <UITableHead sticky align="right" className="w-18">Billed</UITableHead>
                    <UITableHead sticky align="right" className="w-24">Rate</UITableHead>
                    <UITableHead sticky align="right" className="w-28">Line Total</UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {visibleItems.map((item, idx) => (
                    <UITableRow key={`${item.sku || item.productName}-${idx}`}>
                      <UITableCell className="font-semibold text-text">
                        {item.productName}
                      </UITableCell>
                      <UITableCell className="text-text-muted">{item.pack || "—"}</UITableCell>
                      <UITableCell align="right" className="font-mono text-text tabular-nums">
                        {item.orderedQty}
                      </UITableCell>
                      <UITableCell align="right" className="font-mono tabular-nums text-text-muted">
                        {item.billedQty || 0}
                      </UITableCell>
                      <UITableCell align="right" className="font-mono text-text-muted tabular-nums">
                        ₹{formatCurrency(item.rate)}
                      </UITableCell>
                      <UITableCell align="right" className="font-mono font-bold text-text tabular-nums">
                        ₹{formatCurrency(item.lineTotal)}
                      </UITableCell>
                    </UITableRow>
                  ))}
                </UITableBody>
              </UITable>

              {allItems.length > 0 && (
                <UIInfiniteScroll
                  onLoadMore={handleLoadMoreItems}
                  hasMore={hasMoreItems}
                  rootRef={{ current: scrollRootEl }}
                  rootMargin="80px"
                  endMessage={
                    allItems.length > ITEMS_CHUNK ? (
                      <span className="font-mono text-[11px] text-text-muted select-none">
                        ✓ All {allItems.length} items shown
                      </span>
                    ) : null
                  }
                />
              )}
            </UITableScrollArea>
          </div>
        </div>

        {po.notes && (
          <div className="rounded-xl border border-border/70 bg-surface-alt/40 px-3.5 py-2.5">
            <span className="text-[10.5px] font-semibold text-text-muted uppercase tracking-wider block mb-0.5">
              Notes
            </span>
            <p className="text-text">{po.notes}</p>
          </div>
        )}

        {/* Totals */}
        <div className="p-3.5 rounded-xl border border-border bg-surface-alt/60 flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
          <span className="text-text-muted">Estimated Total:</span>
          <span className="text-base font-extrabold text-primary">
            ₹{formatCurrency(totals.grandTotal)}
          </span>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-border">
          <div className="flex items-center gap-2">
            <UIButton
              variant="outline"
              size="sm"
              onClick={() => printPurchaseOrder(po, currentCompany)}
              startIcon={<Printer className="size-3.5" />}
            >
              Print PO
            </UIButton>

            {canCancel && onCancelPO && (
              <PermissionGate permission="purchase:update">
                <UIButton
                  variant="outline"
                  size="sm"
                  loading={isCancelling}
                  disabled={isCancelling || isSending}
                  onClick={handleCancel}
                  className="text-error hover:bg-error-soft hover:border-error/30"
                  startIcon={<Trash2 className="size-3.5" />}
                >
                  Cancel PO
                </UIButton>
              </PermissionGate>
            )}
          </div>

          <div className="flex items-center gap-2">
            <UIButton variant="outline" size="sm" onClick={onClose} disabled={isSending}>
              Close
            </UIButton>

            {isDraft && onEditPO && (
              <PermissionGate permission="purchase:update">
                <UIButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEditPO(po);
                  }}
                  startIcon={<Pencil className="size-3.5" />}
                >
                  Edit
                </UIButton>
              </PermissionGate>
            )}

            {isDraft && onSendPO && (
              <PermissionGate permission="purchase:update">
                <UIButton
                  variant="primary"
                  size="sm"
                  loading={isSending}
                  disabled={isSending || isCancelling}
                  onClick={handleSend}
                  startIcon={<Send className="size-3.5" />}
                >
                  Send to Supplier
                </UIButton>
              </PermissionGate>
            )}
          </div>
        </div>
      </div>
    </UIModal>
  );
}

export default PurchaseOrderDetailsModal;
