import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDownLeft,
  CheckCircle2,
  Eye,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  UIBadge,
  UIButton,
  UICard,
  UIInfiniteScroll,
  UISectionHeader,
  UISelect,
  UITable,
  UITableBody,
  UITableCell,
  UITableEmpty,
  UITableHead,
  UITableHeader,
  UITableLoading,
  UITableRow,
  UITableScrollArea,
} from "@/components/ui";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import purchaseBillService from "../services/purchaseBillService";
import { IncomingPurchaseDetailsModal } from "./IncomingPurchaseDetailsModal";
import { IncomingPaymentBadge, IncomingStatusBadge } from "./IncomingStatusBadge";
import { PurchaseBillPreviewModal } from "./PurchaseBillPreviewModal";
import { RejectIncomingPurchaseModal } from "./RejectIncomingPurchaseModal";

const PAGE_LIMIT = 20;

const INCOMING_STATUS_OPTIONS = [
  { label: "All Incoming", value: "all" },
  { label: "Pending Acceptance", value: "PENDING" },
  { label: "Accepted", value: "ACCEPTED" },
  { label: "Rejected", value: "REJECTED" },
];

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

export const IncomingPurchasesSection = ({
  embedded = false,
  onNotify,
  onPendingCountChange,
  onChildModalChange,
}) => {
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [viewingBillId, setViewingBillId] = useState(null);
  const [isRejecting, setIsRejecting] = useState(false);

  const [viewItem, setViewItem] = useState(null);
  const [rejectItem, setRejectItem] = useState(null);
  const [previewBill, setPreviewBill] = useState(null);

  const desktopTableRef = useRef(null);
  const mobileListRef = useRef(null);

  useEffect(() => {
    onChildModalChange?.(Boolean(viewItem || rejectItem || previewBill));
  }, [viewItem, rejectItem, previewBill, onChildModalChange]);

  const fetchIncoming = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = { page: 1, limit: PAGE_LIMIT };
      if (statusFilter !== "all") params.status = statusFilter;

      const res = await purchaseBillService.getIncomingConsignments(params);
      const payload = res.data?.data || {};
      const list = Array.isArray(payload) ? payload : (payload.data || []);
      const total = payload.total ?? list.length;
      const totalPages = payload.totalPages;
      const nextPending =
        payload.pendingCount ??
        list.filter((r) => (r.inwardStatus || "PENDING") === "PENDING").length;

      setRows(list);
      setTotalCount(total);
      setCurrentPage(1);
      setHasMore(totalPages ? 1 < totalPages : list.length < total);
      setPendingCount(nextPending);
      onPendingCountChange?.(nextPending);

      if (desktopTableRef.current) desktopTableRef.current.scrollTop = 0;
      if (mobileListRef.current) mobileListRef.current.scrollTop = 0;
    } catch (err) {
      console.error("Failed to fetch incoming inter-company purchases:", err);
      onNotify?.("❌ Failed to load incoming inter-company purchases");
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, onNotify, onPendingCountChange]);

  const handleLoadMore = useCallback(async () => {
    if (isLoading || isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    try {
      const nextPage = currentPage + 1;
      const params = { page: nextPage, limit: PAGE_LIMIT };
      if (statusFilter !== "all") params.status = statusFilter;

      const res = await purchaseBillService.getIncomingConsignments(params);
      const payload = res.data?.data || {};
      const nextList = Array.isArray(payload) ? payload : (payload.data || []);
      const total = payload.total ?? totalCount;
      const totalPages = payload.totalPages;
      const nextPending = payload.pendingCount;

      if (typeof nextPending === "number") {
        setPendingCount(nextPending);
        onPendingCountChange?.(nextPending);
      }
      setTotalCount(total);

      if (nextList.length > 0) {
        let combinedLength = rows.length;
        setRows((prev) => {
          const existingIds = new Set(prev.map((r) => r._id || r.id));
          const newRows = nextList.filter((r) => !existingIds.has(r._id || r.id));
          const combined = [...prev, ...newRows];
          combinedLength = combined.length;
          return combined;
        });
        setCurrentPage(nextPage);
        setHasMore(totalPages ? nextPage < totalPages : combinedLength < total);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.warn("Failed to load more incoming inter-company purchases:", err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [
    currentPage,
    hasMore,
    isLoading,
    isLoadingMore,
    statusFilter,
    totalCount,
    rows.length,
    onPendingCountChange,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIncoming();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchIncoming]);

  const handleAccept = (item) => {
    if (!item?._id) return;
    setViewItem(null);
    navigate(ROUTES.CREATE_PURCHASE_BILL, {
      state: { incomingConsignment: item },
    });
  };

  const handleConfirmReject = async (item, reason) => {
    if (!item?._id || isRejecting) return;
    setIsRejecting(true);
    try {
      await purchaseBillService.rejectIncomingConsignment(item._id, { reason });
      setRejectItem(null);
      setViewItem(null);
      onNotify?.(`✅ Incoming invoice ${item.invoiceNo} rejected.`);
      await fetchIncoming();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to reject incoming purchase";
      onNotify?.(`❌ ${msg}`);
    } finally {
      setIsRejecting(false);
    }
  };

  const handleViewPurchaseBill = async (item) => {
    const billId = item?.inwardPurchaseBillId;
    if (!billId || viewingBillId) return;
    setViewingBillId(item._id || billId);
    try {
      const res = await purchaseBillService.getPurchaseBillById(billId);
      const bill = res.data?.data;
      if (bill) {
        setViewItem(null);
        setPreviewBill(bill);
      } else {
        onNotify?.("❌ Purchase bill details not found");
      }
    } catch (err) {
      console.error("Failed to load purchase bill details:", err);
      onNotify?.(
        `❌ ${err?.response?.data?.message || "Failed to load purchase bill details"}`,
      );
    } finally {
      setViewingBillId(null);
    }
  };

  const content = (
    <>
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border/70">
          <div className="flex items-center gap-2">
            {pendingCount > 0 ? (
              <UIBadge variant="dot" color="warning" size="sm">
                {pendingCount} Pending Acceptance
              </UIBadge>
            ) : (
              <UIBadge variant="soft" color="neutral" size="sm">
                {totalCount || rows.length} Records
              </UIBadge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="w-[180px]">
              <UISelect
                value={statusFilter}
                onChange={(val) => setStatusFilter(val)}
                options={INCOMING_STATUS_OPTIONS}
                size="sm"
              />
            </div>
            <UIButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={fetchIncoming}
              disabled={isLoading}
              className="h-8.5 w-8.5 p-0 text-text-muted hover:text-text"
              title="Refresh incoming purchases"
            >
              <RefreshCw
                className={cn(
                  "size-4",
                  isLoading && "animate-spin text-primary",
                )}
              />
            </UIButton>
          </div>
        </div>
      ) : (
        <div className="px-4 py-3 border-b border-border/70 bg-surface-alt/40">
          <UISectionHeader
            title="Incoming Purchases (Inter-Company)"
            description="Sale bills billed to your company by sister PharmaERP companies"
            icon={<ArrowDownLeft className="size-4 text-primary" />}
            badge={
              pendingCount > 0 ? (
                <UIBadge variant="dot" color="warning" size="sm">
                  {pendingCount} Pending
                </UIBadge>
              ) : (
                <UIBadge variant="soft" color="neutral" size="sm">
                  {totalCount || rows.length} Total
                </UIBadge>
              )
            }
            actions={
              <div className="flex items-center gap-2">
                <div className="w-[175px]">
                  <UISelect
                    value={statusFilter}
                    onChange={(val) => setStatusFilter(val)}
                    options={INCOMING_STATUS_OPTIONS}
                    size="sm"
                  />
                </div>
                <UIButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={fetchIncoming}
                  disabled={isLoading}
                  className="h-8.5 w-8.5 p-0 text-text-muted hover:text-text"
                  title="Refresh incoming purchases"
                >
                  <RefreshCw
                    className={cn(
                      "size-4",
                      isLoading && "animate-spin text-primary",
                    )}
                  />
                </UIButton>
              </div>
            }
          />
        </div>
      )}

      {/* Desktop Table View */}
      <div
        className={cn(
          "hidden md:flex flex-col overflow-hidden",
          embedded ? "rounded-xl border border-border" : "",
        )}
      >
        <UITableScrollArea
          containerRef={desktopTableRef}
          containerClassName="flex-none"
          className={cn(
            "flex-none overflow-x-hidden",
            embedded ? "max-h-[55vh]" : "max-h-[300px]",
          )}
        >
          <UITable
          stickyHeader
          containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
          className="w-full text-xs font-sans"
        >
          <UITableHeader
            sticky
            className="sticky top-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-2xs"
          >
            <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
              <UITableHead sticky>
                Invoice &amp; Date
              </UITableHead>
              <UITableHead sticky>
                Supplier &amp; Seller
              </UITableHead>
              <UITableHead sticky align="right">
                Total &amp; Tax
              </UITableHead>
              <UITableHead sticky align="center">
                Status
              </UITableHead>
              <UITableHead sticky align="right">
                Actions
              </UITableHead>
            </UITableRow>
          </UITableHeader>

          <UITableBody>
            {isLoading ? (
              <UITableLoading colSpan={5} rows={3} />
            ) : rows.length === 0 ? (
              <UITableEmpty
                colSpan={5}
                title="No incoming inter-company purchases"
                description={
                  statusFilter !== "all"
                    ? "No incoming purchases match the selected status filter."
                    : "When another PharmaERP company creates a sale bill for you, it will appear here."
                }
              />
            ) : (
              rows.map((item) => {
                const status = String(item.inwardStatus || "PENDING").toUpperCase();
                const isPending = status === "PENDING";
                const supplierName =
                  item.supplier?.businessName ||
                  item.supplier?.name ||
                  item.originCompany?.name ||
                  "-";
                const sellerName = item.originCompany?.name || "-";

                return (
                  <UITableRow
                    key={item._id}
                    onClick={() => setViewItem(item)}
                    className="cursor-pointer hover:bg-surface-hover/70 transition-colors"
                  >
                    <UITableCell className="whitespace-nowrap">
                      <div className="font-mono font-bold text-primary text-[13px]">
                        {item.invoiceNo || "-"}
                      </div>
                      <div className="text-[11px] text-text-muted font-medium mt-0.5">
                        {formatDate(item.date || item.createdAt)}
                      </div>
                    </UITableCell>

                    <UITableCell>
                      <div className="font-semibold text-text truncate max-w-[240px]">
                        {supplierName}
                      </div>
                      <div className="text-[11px] text-text-muted truncate max-w-[240px] mt-0.5">
                        Seller: {sellerName}
                      </div>
                    </UITableCell>

                    <UITableCell align="right" className="whitespace-nowrap">
                      <div className="font-mono font-bold text-text tabular-nums text-sm">
                        ₹{formatCurrency(item.grandTotal)}
                      </div>
                      <div className="text-[11px] font-mono text-text-muted tabular-nums mt-0.5">
                        Tax: ₹{formatCurrency(item.tax)}
                      </div>
                      {Number(item.paidAmount) > 0 && (
                        <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                          Paid: ₹{formatCurrency(item.paidAmount)}
                        </div>
                      )}
                    </UITableCell>

                    <UITableCell align="center" className="whitespace-nowrap">
                      <div className="flex flex-col items-center gap-1">
                        <IncomingStatusBadge status={status} />
                        <IncomingPaymentBadge
                          paymentStatus={item.paymentStatus}
                          paymentMode={item.paymentMode}
                        />
                      </div>
                    </UITableCell>

                    <UITableCell
                      align="right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        <UIButton
                          variant="ghost"
                          size="xs"
                          startIcon={<Eye className="size-3.5" />}
                          onClick={() => setViewItem(item)}
                          className="text-text-muted hover:text-primary"
                        >
                          View
                        </UIButton>

                        {isPending && (
                          <>
                            <UIButton
                              variant="success"
                              size="xs"
                              startIcon={<CheckCircle2 className="size-3.5" />}
                              onClick={() => handleAccept(item)}
                            >
                              Accept
                            </UIButton>
                            <UIButton
                              variant="outline"
                              size="xs"
                              startIcon={<XCircle className="size-3.5 text-error" />}
                              onClick={() => setRejectItem(item)}
                              className="border-error/40 text-error hover:bg-error-soft"
                            >
                              Reject
                            </UIButton>
                          </>
                        )}
                      </div>
                    </UITableCell>
                  </UITableRow>
                );
              })
            )}
          </UITableBody>
        </UITable>

          {!isLoading && rows.length > 0 && (
            <UIInfiniteScroll
              onLoadMore={handleLoadMore}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              rootRef={desktopTableRef}
              rootMargin="160px"
              endMessage={
                !hasMore && rows.length > 0 ? (
                  <span className="font-mono text-[11px] text-text-muted select-none">
                    ✓ All {totalCount || rows.length} incoming purchases loaded
                  </span>
                ) : null
              }
            />
          )}
        </UITableScrollArea>
      </div>

      {/* Mobile Cards View */}
      <div
        ref={mobileListRef}
        className={cn(
          "md:hidden p-3 space-y-2.5 overflow-y-auto",
          embedded ? "max-h-[55vh]" : "max-h-[380px]",
        )}
      >
        {isLoading ? (
          <div className="py-6 text-center text-xs text-text-muted">
            Loading incoming purchases...
          </div>
        ) : rows.length === 0 ? (
          <div className="py-6 text-center text-xs text-text-muted">
            No incoming inter-company purchases.
          </div>
        ) : (
          rows.map((item) => {
            const status = String(item.inwardStatus || "PENDING").toUpperCase();
            const isPending = status === "PENDING";

            return (
              <div
                key={item._id}
                onClick={() => setViewItem(item)}
                className="p-3 rounded-xl border border-border bg-surface-alt/40 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-primary text-xs block">
                      {item.invoiceNo || "-"}
                    </span>
                    <div className="font-bold text-xs text-text truncate mt-0.5">
                      {item.supplier?.businessName || item.originCompany?.name || "-"}
                    </div>
                    <div className="text-[11px] text-text-muted truncate">
                      Seller: {item.originCompany?.name || "-"} • {formatDate(item.date)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <IncomingStatusBadge status={status} />
                    <IncomingPaymentBadge
                      paymentStatus={item.paymentStatus}
                      paymentMode={item.paymentMode}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-border/60">
                  <div>
                    <span className="text-text-muted">Tax: </span>
                    <span className="font-mono font-semibold">
                      ₹{formatCurrency(item.tax)}
                    </span>
                    {Number(item.paidAmount) > 0 && (
                      <span className="ml-2 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                        Paid: ₹{formatCurrency(item.paidAmount)}
                      </span>
                    )}
                  </div>
                  <div className="font-mono font-extrabold text-text">
                    ₹{formatCurrency(item.grandTotal)}
                  </div>
                </div>

                <div
                  className="flex items-center justify-end gap-1.5 pt-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <UIButton
                    variant="ghost"
                    size="xs"
                    startIcon={<Eye className="size-3.5" />}
                    onClick={() => setViewItem(item)}
                  >
                    View
                  </UIButton>
                  {isPending && (
                    <>
                      <UIButton
                        variant="success"
                        size="xs"
                        startIcon={<CheckCircle2 className="size-3.5" />}
                        onClick={() => handleAccept(item)}
                      >
                        Accept
                      </UIButton>
                      <UIButton
                        variant="outline"
                        size="xs"
                        startIcon={<XCircle className="size-3.5 text-error" />}
                        onClick={() => setRejectItem(item)}
                        className="border-error/40 text-error hover:bg-error-soft"
                      >
                        Reject
                      </UIButton>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}

        {!isLoading && rows.length > 0 && (
          <UIInfiniteScroll
            onLoadMore={handleLoadMore}
            hasMore={hasMore}
            isLoading={isLoadingMore}
            rootRef={mobileListRef}
            rootMargin="160px"
            endMessage={
              !hasMore && rows.length > 0 ? (
                <span className="font-mono text-[11px] text-text-muted select-none">
                  ✓ All {totalCount || rows.length} incoming purchases loaded
                </span>
              ) : null
            }
          />
        )}
      </div>

      {/* View Details Modal */}
      <IncomingPurchaseDetailsModal
        incomingPurchase={viewItem}
        isOpen={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        onAccept={handleAccept}
        onReject={(item) => setRejectItem(item)}
        onViewPurchaseBill={handleViewPurchaseBill}
        isViewingBill={Boolean(viewingBillId && viewItem?._id === viewingBillId)}
      />

      {/* Detailed Purchase Bill Preview Modal (Created Bill) */}
      <PurchaseBillPreviewModal
        bill={previewBill}
        isOpen={Boolean(previewBill)}
        onClose={() => setPreviewBill(null)}
        onRefresh={fetchIncoming}
        hideEdit
      />

      {/* Reject Reason Modal */}
      <RejectIncomingPurchaseModal
        incomingPurchase={rejectItem}
        isOpen={Boolean(rejectItem)}
        onClose={() => setRejectItem(null)}
        onConfirmReject={handleConfirmReject}
        isSubmitting={isRejecting}
      />
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <UICard
      variant="default"
      className="rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden shrink-0"
    >
      {content}
    </UICard>
  );
};

export default IncomingPurchasesSection;
