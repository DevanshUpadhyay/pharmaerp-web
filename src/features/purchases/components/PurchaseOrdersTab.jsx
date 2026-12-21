// src/features/purchases/components/PurchaseOrdersTab.jsx

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Search,
  Plus,
  ClipboardList,
  Clock,
  CheckCircle2,
  CreditCard,
  Eye,
  RefreshCw,
  RotateCcw,
  Link2,
  Pencil,
  Send,
  Printer,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIInfiniteScroll,
  UITableScrollArea,
  PermissionGate,
} from "@/components/ui";
import { BranchFilterSelect, BranchBadge } from "@/components/shared";
import { useBranchFilter } from "@/hooks";
import useCompany from "@/features/company/hooks/useCompany";
import { cn } from "@/lib/utils";
import { CreatePurchaseOrderModal } from "./CreatePurchaseOrderModal";
import { PurchaseOrderDetailsModal } from "./PurchaseOrderDetailsModal";
import purchaseBillService from "../services/purchaseBillService";
import { printPurchaseOrder } from "../utils/printPurchaseOrder";

const PAGE_LIMIT = 20;

const ORDER_STATUS_OPTIONS = [
  { label: "All Statuses", value: "all" },
  { label: "Draft", value: "DRAFT" },
  { label: "Pending Review", value: "PENDING" },
  { label: "Accepted", value: "ACCEPTED" },
  { label: "Partially Billed", value: "PARTIAL" },
  { label: "Billed", value: "BILLED" },
  { label: "Dispatched", value: "DISPATCHED" },
  { label: "Cancelled", value: "CANCELLED" },
];

const STATUS_BADGE_MAP = {
  DRAFT: { label: "Draft", color: "neutral" },
  PENDING: { label: "Pending Review", color: "warning" },
  ACCEPTED: { label: "Accepted", color: "info" },
  PARTIAL: { label: "Partially Billed", color: "warning" },
  BILLED: { label: "Billed", color: "success" },
  DISPATCHED: { label: "Dispatched", color: "success" },
  CANCELLED: { label: "Cancelled", color: "error" },
};

const formatCurrency = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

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

export const PurchaseOrdersTab = ({ onNotify }) => {
  const { currentCompany } = useCompany();
  const { isBusinessLevel, selectedBranchId, setSelectedBranchId, queryBranchId } =
    useBranchFilter();
  const tableContainerRef = useRef(null);
  const [scrollRootEl, setScrollRootEl] = useState(null);

  const attachTableRef = useCallback((el) => {
    tableContainerRef.current = el;
    setScrollRootEl(el);
  }, []);

  const [orders, setOrders] = useState([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [stats, setStats] = useState({
    total: 0,
    draft: 0,
    pending: 0,
    inProgress: 0,
    billed: 0,
    totalValue: 0,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPO, setEditingPO] = useState(null);
  const [selectedPO, setSelectedPO] = useState(null);
  const [sendingId, setSendingId] = useState("");

  const fetchInitialOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page: 1,
        limit: PAGE_LIMIT,
      };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedStatus !== "all") params.status = selectedStatus;
      if (queryBranchId) params.branchId = queryBranchId;

      const res = await purchaseBillService.getPurchaseOrders(params);
      const data = res?.data?.data || {};
      const list = Array.isArray(data.orders) ? data.orders : [];

      setOrders(list);
      setTotalOrders(data.total ?? list.length);
      setHasMore(Boolean(data.hasMore));
      setCurrentPage(1);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      console.error("Failed to fetch purchase orders", err);
      onNotify?.(
        err?.response?.data?.message || "Failed to load purchase orders"
      );
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, selectedStatus, queryBranchId, onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInitialOrders();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchInitialOrders]);

  const handleLoadMore = useCallback(async () => {
    if (isLoading || isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    const nextPage = currentPage + 1;

    try {
      const params = {
        page: nextPage,
        limit: PAGE_LIMIT,
      };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedStatus !== "all") params.status = selectedStatus;
      if (queryBranchId) params.branchId = queryBranchId;

      const res = await purchaseBillService.getPurchaseOrders(params);
      const data = res?.data?.data || {};
      const nextList = Array.isArray(data.orders) ? data.orders : [];

      if (nextList.length > 0) {
        setOrders((prev) => {
          const seen = new Set(prev.map((o) => o.id));
          return [...prev, ...nextList.filter((o) => !seen.has(o.id))];
        });
        setCurrentPage(nextPage);
        setHasMore(Boolean(data.hasMore));
      } else {
        setHasMore(false);
      }
    } catch {
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoading, isLoadingMore, hasMore, currentPage, searchQuery, selectedStatus, queryBranchId]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedStatus("all");
  };

  const handleCreated = (createdPO) => {
    onNotify?.(`Draft PO ${createdPO.poNumber} saved. Edit or send when ready.`);
    fetchInitialOrders();
  };

  const handleUpdated = (updatedPO) => {
    setEditingPO(null);
    onNotify?.(`Draft PO ${updatedPO.poNumber} updated`);
    fetchInitialOrders();
  };

  const handleEditPO = (po) => {
    setEditingPO(po);
    setIsCreateOpen(true);
  };

  const handleSendPO = async (orderId) => {
    setSendingId(orderId);
    try {
      const res = await purchaseBillService.sendPurchaseOrder(orderId);
      const updated = res?.data?.data;
      if (updated) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      }
      onNotify?.(
        updated?.isSyncedToPanel
          ? `PO ${updated.poNumber} sent to ${updated.supplier?.businessName || "supplier"}'s Sales Orders`
          : `PO ${updated?.poNumber || ""} marked as Sent`
      );
      fetchInitialOrders();
    } catch (err) {
      onNotify?.(
        err?.response?.data?.message || err?.message || "Failed to send purchase order"
      );
    } finally {
      setSendingId("");
    }
  };

  const handleCancelPO = async (orderId) => {
    try {
      const res = await purchaseBillService.cancelPurchaseOrder(orderId);
      const updated = res?.data?.data;
      if (updated) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      }
      onNotify?.(`PO ${updated?.poNumber || ""} cancelled`);
      fetchInitialOrders();
    } catch (err) {
      onNotify?.(
        err?.response?.data?.message || err?.message || "Failed to cancel purchase order"
      );
    }
  };

  return (
    <>
      {/* ── 1. Compact 4-Card Statistics Grid ─────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-info-soft text-info flex items-center justify-center shrink-0">
            <ClipboardList className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">
              Draft POs
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {stats.draft || 0}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {stats.total} total orders
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
            <Clock className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-warning truncate">
              Pending Review
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {stats.pending}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              Awaiting supplier response
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-success truncate">
              Accepted / Billed
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {stats.inProgress + stats.billed}
            </div>
            <div className="text-[10px] text-primary font-mono truncate mt-0.5">
              {stats.billed} billed / dispatched
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <CreditCard className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-primary truncate">
              Order Value
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              ₹{formatCurrency(stats.totalValue)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              Active PO estimate
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Single-Row Filter Toolbar ──────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <div className="w-[240px] sm:w-[280px] lg:w-[320px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search PO #, SO #, supplier or product..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => setSearchQuery("")}
            className="w-full"
          />
        </div>

        <BranchFilterSelect
          value={selectedBranchId}
          onChange={setSelectedBranchId}
          size="md"
          className="w-[180px] sm:w-[200px]"
        />

        <div className="w-[170px] sm:w-[190px]">
          <UISelect
            value={selectedStatus}
            onChange={(val) => setSelectedStatus(val)}
            options={ORDER_STATUS_OPTIONS}
            placeholder="All Statuses"
            size="md"
          />
        </div>

        {(searchQuery || selectedStatus !== "all") && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={handleResetFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-2 text-xs text-text-muted hover:text-text"
          >
            Reset
          </UIButton>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            disabled={isLoading}
            onClick={fetchInitialOrders}
            className="h-10 w-10 p-0 text-text-muted hover:text-text"
            title="Refresh purchase orders"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary"
              )}
            />
          </UIButton>

          <PermissionGate
            permission="purchase:create"
            fallback={
              <UIButton variant="primary" size="md" disabled className="h-10 px-3.5 text-xs font-semibold">
                Create PO
              </UIButton>
            }
          >
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-3.5" />}
              onClick={() => setIsCreateOpen(true)}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs"
            >
              Create PO
            </UIButton>
          </PermissionGate>
        </div>
      </div>

      {/* ── 3. Constrained-Height Table with Sticky Header ────────────── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative">
        <UITableScrollArea containerRef={attachTableRef} className="divide-y divide-border/60">
          <UITable
            stickyHeader
            containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
            className="w-full text-xs font-sans"
          >
            <UITableHeader sticky className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs">
              <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
                <UITableHead sticky className="min-w-[160px]">PO / SO Number</UITableHead>
                {isBusinessLevel && (
                  <UITableHead sticky className="min-w-[120px]">Branch</UITableHead>
                )}
                <UITableHead sticky className="min-w-[230px]">Supplier</UITableHead>
                <UITableHead sticky className="min-w-[130px]">Order Date</UITableHead>
                <UITableHead sticky className="min-w-[120px]">Expected</UITableHead>
                <UITableHead sticky align="center" className="min-w-[80px]">Items</UITableHead>
                <UITableHead sticky align="right" className="min-w-[140px]">Order Total</UITableHead>
                <UITableHead sticky align="center" className="min-w-[140px]">Status</UITableHead>
                <UITableHead sticky align="right" className="min-w-[210px]">Actions</UITableHead>
              </UITableRow>
            </UITableHeader>

            <UITableBody>
              {isLoading ? (
                <UITableLoading colSpan={isBusinessLevel ? 9 : 8} rows={6} />
              ) : orders.length === 0 ? (
                <UITableEmpty
                  colSpan={isBusinessLevel ? 9 : 8}
                  title="No purchase orders yet"
                  description={
                    searchQuery || selectedStatus !== "all"
                      ? "No purchase orders match your active filters."
                      : "Create a Purchase Order and it will appear directly in the connected supplier's Sales Orders panel."
                  }
                  action={
                    searchQuery || selectedStatus !== "all" ? (
                      <UIButton variant="secondary" size="sm" onClick={handleResetFilters}>
                        Clear Filters
                      </UIButton>
                    ) : (
                      <PermissionGate permission="purchase:create">
                        <UIButton
                          variant="primary"
                          size="sm"
                          startIcon={<Plus className="size-3.5" />}
                          onClick={() => setIsCreateOpen(true)}
                        >
                          Create First PO
                        </UIButton>
                      </PermissionGate>
                    )
                  }
                />
              ) : (
                orders.map((po) => {
                  const statusMeta = STATUS_BADGE_MAP[po.status] || {
                    label: po.status,
                    color: "neutral",
                  };
                  return (
                    <UITableRow
                      key={po.id}
                      onClick={() => setSelectedPO(po)}
                      className="cursor-pointer hover:bg-surface-hover/70 transition-colors"
                    >
                      <UITableCell className="whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-bold text-primary font-mono text-[13px] tracking-tight">
                            {po.poNumber}
                          </span>
                          {po.orderNo && po.orderNo !== po.poNumber && (
                            <span className="text-[10px] font-mono text-text-muted">
                              SO: {po.orderNo}
                            </span>
                          )}
                        </div>
                      </UITableCell>

                      {isBusinessLevel && (
                        <UITableCell className="whitespace-nowrap">
                          <BranchBadge branch={po.branch} />
                        </UITableCell>
                      )}

                      <UITableCell>
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-text truncate">
                            {po.supplier?.businessName || "Supplier"}
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {po.status === "DRAFT" ? (
                              <span className="text-[10px] font-medium text-text-muted">
                                Draft — not sent yet
                              </span>
                            ) : po.isSyncedToPanel ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                                <Link2 className="size-2.5" />
                                Supplier Panel synced
                              </span>
                            ) : po.connectionStatus === "PENDING" ? (
                              <span className="text-[10px] font-medium text-warning">
                                Pending invite acceptance
                              </span>
                            ) : po.connectionStatus === "MIGRATED_TO_ERP" ? (
                              <span className="text-[10px] font-medium text-info">
                                Uses PharmaERP
                              </span>
                            ) : (
                              <span className="text-[10px] text-text-muted">
                                ERP only
                              </span>
                            )}
                          </div>
                        </div>
                      </UITableCell>

                      <UITableCell className="whitespace-nowrap text-text-muted font-medium">
                        {formatDate(po.orderDate)}
                      </UITableCell>

                      <UITableCell className="whitespace-nowrap text-text-muted">
                        {formatDate(po.expectedDelivery)}
                      </UITableCell>

                      <UITableCell align="center" className="font-mono font-semibold text-text tabular-nums">
                        {po.itemCount || po.items?.length || 0}
                      </UITableCell>

                      <UITableCell align="right" className="font-mono font-bold text-text tabular-nums text-sm">
                        ₹{formatCurrency(po.totals?.grandTotal)}
                      </UITableCell>

                      <UITableCell align="center" className="whitespace-nowrap">
                        <UIBadge variant="soft" color={statusMeta.color}>
                          {statusMeta.label}
                        </UIBadge>
                      </UITableCell>

                      <UITableCell align="right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {po.status === "DRAFT" && (
                            <PermissionGate permission="purchase:update">
                              <UIButton
                                variant="ghost"
                                size="xs"
                                onClick={() => handleEditPO(po)}
                                startIcon={<Pencil className="size-3.5" />}
                                className="text-text-muted hover:text-primary"
                              >
                                Edit
                              </UIButton>
                              <UIButton
                                variant="primary"
                                size="xs"
                                loading={sendingId === po.id}
                                disabled={sendingId === po.id}
                                onClick={() => handleSendPO(po.id)}
                                startIcon={<Send className="size-3" />}
                              >
                                Send
                              </UIButton>
                            </PermissionGate>
                          )}
                          <UIButton
                            variant="ghost"
                            size="xs"
                            onClick={() => printPurchaseOrder(po, currentCompany)}
                            startIcon={<Printer className="size-3.5" />}
                            className="text-text-muted hover:text-primary"
                            title="Print Purchase Order"
                          >
                            Print
                          </UIButton>
                          <UIButton
                            variant="ghost"
                            size="xs"
                            onClick={() => setSelectedPO(po)}
                            startIcon={<Eye className="size-3.5" />}
                            className="text-text-muted hover:text-primary"
                          >
                            View
                          </UIButton>
                        </div>
                      </UITableCell>
                    </UITableRow>
                  );
                })
              )}
            </UITableBody>
          </UITable>

          {!isLoading && orders.length > 0 && (
            <UIInfiniteScroll
              onLoadMore={handleLoadMore}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              rootRef={{ current: scrollRootEl }}
              rootMargin="160px"
              endMessage={
                !hasMore && orders.length > 0 ? (
                  <span className="font-mono text-[11px] text-text-muted select-none">
                    ✓ All {totalOrders} purchase orders loaded
                  </span>
                ) : null
              }
            />
          )}
        </UITableScrollArea>
      </div>

      {/* Create / Edit Draft PO Modal */}
      <CreatePurchaseOrderModal
        isOpen={isCreateOpen}
        editingPO={editingPO}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingPO(null);
        }}
        onCreated={handleCreated}
        onUpdated={handleUpdated}
      />

      {/* PO Details Modal */}
      <PurchaseOrderDetailsModal
        po={selectedPO}
        isOpen={Boolean(selectedPO)}
        onClose={() => setSelectedPO(null)}
        onEditPO={handleEditPO}
        onSendPO={handleSendPO}
        onCancelPO={handleCancelPO}
      />
    </>
  );
};

export default PurchaseOrdersTab;
