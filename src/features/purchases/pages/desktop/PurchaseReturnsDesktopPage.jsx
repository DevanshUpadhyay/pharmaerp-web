// src/features/purchases/pages/desktop/PurchaseReturnsDesktopPage.jsx

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Undo2,
  RefreshCw,
  Eye,
  Trash2,
  Truck,
  Receipt,
  RotateCcw,
  CheckCircle2,
  Edit2,
} from "lucide-react";
import {
  UIStatCard,
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UIStatusIndicator,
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
  uiToast,
} from "@/components/ui";
import { BranchFilterSelect, BranchBadge } from "@/components/shared";
import { useBranchFilter } from "@/hooks";
import useBranch from "@/features/branch/hooks/useBranch";
import { cn } from "@/lib/utils";
import purchaseReturnService from "../../services/purchaseReturnService";
import { PurchaseReturnDetailsModal } from "../../components/PurchaseReturnDetailsModal";
import { isPurchaseReturnEditLocked } from "../../utils/purchaseReturnCalc";
import { ROUTES } from "@/constants";

const PAGE_LIMIT = 20;

const MOTIVE_OPTIONS = [
  { value: "all", label: "All Motives" },
  { value: "SELLABLE", label: "Sellable Shelf" },
  { value: "EXPIRED", label: "Expired Scrap" },
  { value: "BROKEN", label: "Broken Scrap" },
  { value: "MIXED", label: "Mixed Return" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "DRAFT", label: "Draft" },
  { value: "CANCELLED", label: "Cancelled" },
];

const DATE_RANGE_OPTIONS = [
  { value: "all", label: "All Time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7days", label: "Last 7 Days" },
  { value: "thisMonth", label: "This Month" },
];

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
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const buildDateRangeParams = (range) => {
  if (!range || range === "all") return {};
  const now = new Date();
  let start;
  let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (range === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  } else if (range === "yesterday") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
  } else if (range === "last7days") {
    start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    start.setHours(0, 0, 0, 0);
  } else if (range === "thisMonth") {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  } else {
    return {};
  }

  return {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
};

export const PurchaseReturnsDesktopPage = () => {
  const navigate = useNavigate();
  const tableContainerRef = useRef(null);
  const { activeBranchId } = useBranch();
  const { isCompanyLevel, selectedBranchId, setSelectedBranchId, queryBranchId } = useBranchFilter();

  // Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [returnMotive, setReturnMotive] = useState("all");
  const [status, setStatus] = useState("all");
  const [dateRange, setDateRange] = useState("all");

  // Debounce search by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Server-Side Pagination & KPI Summary State
  const [returns, setReturns] = useState([]);
  const [page, setPage] = useState(1);
  const [isExhausted, setIsExhausted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [serverSummary, setServerSummary] = useState(null);

  const hasMore = !isExhausted && returns.length < totalCount;

  // Modal State
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const buildQueryParams = useCallback(
    (targetPage = 1) => {
      const resolvedBranchId = isCompanyLevel
        ? queryBranchId || "all"
        : activeBranchId || undefined;

      return {
        page: targetPage,
        limit: PAGE_LIMIT,
        branchId: resolvedBranchId,
        direction: "outgoing",
        search: debouncedSearch || undefined,
        returnMotive: returnMotive !== "all" ? returnMotive : undefined,
        status: status !== "all" ? status : undefined,
        ...buildDateRangeParams(dateRange),
      };
    },
    [isCompanyLevel, queryBranchId, activeBranchId, debouncedSearch, returnMotive, status, dateRange]
  );

  // Fetch Initial Page (Page 1)
  const fetchInitialReturns = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = buildQueryParams(1);
      const res = await purchaseReturnService.getPurchaseReturns(params);
      const resData = res.data?.data || res.data || {};
      const list = Array.isArray(resData.data) ? resData.data : [];
      const total = Number(resData.total ?? list.length);

      setReturns(list);
      setTotalCount(total);
      setPage(1);
      setIsExhausted(
        typeof resData.hasMore === "boolean" ? !resData.hasMore : list.length >= total
      );
      setServerSummary(resData.summary || null);

      if (tableContainerRef.current) {
        tableContainerRef.current.scrollTop = 0;
      }
    } catch (err) {
      console.error("Failed to fetch purchase returns:", err);
      uiToast.error("Failed to load purchase returns");
      setReturns([]);
      setTotalCount(0);
      setIsExhausted(true);
    } finally {
      setIsLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInitialReturns();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchInitialReturns]);

  // Append Next Page on Scroll
  const handleLoadMore = useCallback(async () => {
    if (isLoading || isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    const nextPage = page + 1;

    try {
      const params = buildQueryParams(nextPage);
      const res = await purchaseReturnService.getPurchaseReturns(params);
      const resData = res.data?.data || res.data || {};
      const nextList = Array.isArray(resData.data) ? resData.data : [];
      const total = Number(resData.total ?? totalCount);

      if (nextList.length > 0) {
        setReturns((prev) => {
          const existingIds = new Set(prev.map((item) => String(item._id || item.id)));
          const newRows = nextList.filter((item) => !existingIds.has(String(item._id || item.id)));
          return [...prev, ...newRows];
        });
        setPage(nextPage);
        setTotalCount(total);
        if (typeof resData.hasMore === "boolean") {
          setIsExhausted(!resData.hasMore);
        }
      } else {
        setIsExhausted(true);
      }
    } catch (err) {
      console.warn("Failed to load more purchase returns:", err);
      setIsExhausted(true);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoading, isLoadingMore, hasMore, page, buildQueryParams, totalCount]);

  // Fallback scroll check for fast wheel scrolling or overlay thumb drags
  const handleTableScroll = useCallback(
    (e) => {
      if (isLoading || isLoadingMore || !hasMore) return;
      const el = e.currentTarget;
      if (!el) return;
      if (el.scrollHeight - el.scrollTop - el.clientHeight <= 180) {
        handleLoadMore();
      }
    },
    [isLoading, isLoadingMore, hasMore, handleLoadMore]
  );

  // KPI Metrics (Prefer server summary across all matching pages; fallback to loaded rows)
  const stats = useMemo(() => {
    if (serverSummary) {
      return serverSummary;
    }

    let totalDebitValue = 0;
    let inTransitCount = 0;
    let receivedCount = 0;
    let scrapCount = 0;
    let sellableCount = 0;
    let approvedCount = 0;

    for (const r of returns) {
      totalDebitValue += Number(r.grandTotal || 0);
      if (r.shippingDetails?.transitStatus === "IN_TRANSIT") inTransitCount += 1;
      if (r.shippingDetails?.transitStatus === "RECEIVED") receivedCount += 1;
      if (r.returnMotive === "EXPIRED" || r.returnMotive === "BROKEN") scrapCount += 1;
      if (r.returnMotive === "SELLABLE") sellableCount += 1;
      if (r.isApproved) approvedCount += 1;
    }

    return {
      totalDebitValue,
      inTransitCount,
      receivedCount,
      scrapCount,
      sellableCount,
      approvedCount,
    };
  }, [serverSummary, returns]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      returnMotive !== "all" ||
      status !== "all" ||
      dateRange !== "all" ||
      (isCompanyLevel && selectedBranchId !== "all")
  );

  const handleResetFilters = () => {
    setSearchQuery("");
    setReturnMotive("all");
    setStatus("all");
    setDateRange("all");
    if (isCompanyLevel) setSelectedBranchId("all");
  };

  const handleOpenPreview = (ret) => {
    setSelectedReturn(ret);
    setIsPreviewOpen(true);
  };

  const colSpan = isCompanyLevel ? 10 : 9;

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden">
      {/* ── 1. Compact 4-Card KPI Statistics Strip ─────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <UIStatCard
          density="compact"
          title="Total Debit Notes"
          value={totalCount}
          subtitle="Outgoing supplier returns"
          icon={<Undo2 className="size-4.5" />}
          color="primary"
          isLoading={isLoading}
        />

        <UIStatCard
          density="compact"
          title="Total Debit Value"
          value={formatCurrency(stats.totalDebitValue)}
          prefix="₹"
          subtitle="Claimed AP / credit note value"
          icon={<Receipt className="size-4.5" />}
          color="success"
          isLoading={isLoading}
        />

        <UIStatCard
          density="compact"
          title="Consignment Transit"
          value={stats.inTransitCount}
          subtitle={`${stats.receivedCount} marked received`}
          icon={<Truck className="size-4.5" />}
          color="warning"
          isLoading={isLoading}
        />

        <UIStatCard
          density="compact"
          title="Scrap Bin Returns"
          value={stats.scrapCount}
          subtitle={`${stats.sellableCount} sellable · ${stats.approvedCount} approved`}
          icon={<Trash2 className="size-4.5" />}
          color="purple"
          isLoading={isLoading}
        />
      </div>

      {/* ── 2. Streamlined Single-Row Filter Toolbar ──────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {/* Search Input */}
        <div className="flex-1 min-w-[220px] sm:max-w-[320px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search debit #, CN #, item, or supplier..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => setSearchQuery("")}
            className="w-full"
          />
        </div>

        {/* Branch Filter (Company Level Only) */}
        {isCompanyLevel && (
          <BranchFilterSelect
            value={selectedBranchId}
            onChange={setSelectedBranchId}
            size="md"
            className="w-[175px] sm:w-[195px]"
          />
        )}

        {/* Date Range Dropdown */}
        <div className="w-[130px] sm:w-[145px]">
          <UISelect
            value={dateRange}
            onChange={(val) => setDateRange(val)}
            options={DATE_RANGE_OPTIONS}
            placeholder="Date Range"
            size="md"
          />
        </div>

        {/* Motive Filter Dropdown */}
        <div className="w-[140px] sm:w-[160px]">
          <UISelect
            value={returnMotive}
            onChange={(val) => setReturnMotive(val)}
            options={MOTIVE_OPTIONS}
            placeholder="All Motives"
            size="md"
          />
        </div>

        {/* Status Dropdown */}
        <div className="w-[130px] sm:w-[150px]">
          <UISelect
            value={status}
            onChange={(val) => setStatus(val)}
            options={STATUS_OPTIONS}
            placeholder="All Statuses"
            size="md"
          />
        </div>

        {/* Reset Filter Button */}
        {hasActiveFilters && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={handleResetFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-2.5 text-xs text-text-muted hover:text-text"
            title="Reset all filters"
          >
            Reset
          </UIButton>
        )}

        {/* Right-Aligned Action Cluster */}
        <div className="flex items-center gap-1.5 ml-auto">
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            disabled={isLoading}
            onClick={fetchInitialReturns}
            className="h-10 w-10 p-0 text-text-muted hover:text-text"
            title="Refresh purchase returns"
            aria-label="Refresh purchase returns"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary"
              )}
            />
          </UIButton>

          <UIButton
            type="button"
            variant="primary"
            size="md"
            onClick={() => navigate(ROUTES.CREATE_PURCHASE_RETURN)}
            startIcon={<Plus className="size-3.5" />}
            className="h-10 px-3.5 text-xs font-semibold shadow-xs"
          >
            New Purchase Return
          </UIButton>
        </div>
      </div>

      {/* ── 3. Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative">
        <UITableScrollArea
          containerRef={tableContainerRef}
          onScroll={handleTableScroll}
          className="divide-y divide-border/60"
        >
          <UITable
            stickyHeader
            containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
            className="w-full text-xs font-sans"
          >
            <UITableHeader
              sticky
              className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
            >
              <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
                <UITableHead sticky className="min-w-[155px]">Debit Note #</UITableHead>
                {isCompanyLevel && (
                  <UITableHead sticky className="min-w-[130px]">Branch</UITableHead>
                )}
                <UITableHead sticky className="min-w-[115px]">Date</UITableHead>
                <UITableHead sticky className="min-w-[210px]">Supplier</UITableHead>
                <UITableHead sticky className="min-w-[110px]">Motive</UITableHead>
                <UITableHead sticky align="center" className="min-w-[75px]">Items</UITableHead>
                <UITableHead sticky align="right" className="min-w-[130px]">Debit Total</UITableHead>
                <UITableHead sticky align="center" className="min-w-[140px]">Transit Status</UITableHead>
                <UITableHead sticky align="center" className="min-w-[110px]">Status</UITableHead>
                <UITableHead sticky align="right" className="w-24">Action</UITableHead>
              </UITableRow>
            </UITableHeader>

            <UITableBody>
              {isLoading ? (
                <UITableLoading colSpan={colSpan} rows={8} />
              ) : returns.length === 0 ? (
                <UITableEmpty
                  colSpan={colSpan}
                  title="No purchase returns found"
                  description={
                    hasActiveFilters
                      ? "No purchase returns match your active filters. Try clearing filters."
                      : "Click 'New Purchase Return' to issue a supplier GST Debit Note."
                  }
                  action={
                    hasActiveFilters ? (
                      <UIButton variant="secondary" size="sm" onClick={handleResetFilters}>
                        Clear Filters
                      </UIButton>
                    ) : (
                      <UIButton
                        variant="primary"
                        size="sm"
                        startIcon={<Plus className="size-3.5" />}
                        onClick={() => navigate(ROUTES.CREATE_PURCHASE_RETURN)}
                      >
                        New Purchase Return
                      </UIButton>
                    )
                  }
                />
              ) : (
                returns.map((ret) => {
                  const supplier = ret.supplierId || {};
                  const shipping = ret.shippingDetails || {};
                  const itemCount = (ret.items || []).length;

                  return (
                    <UITableRow
                      key={ret._id || ret.id}
                      className="hover:bg-surface-hover/70 transition-colors cursor-pointer"
                      onClick={() => handleOpenPreview(ret)}
                    >
                      {/* Column 1: Ref */}
                      <UITableCell className="whitespace-nowrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[13px] tracking-tight text-primary">
                            {ret.debitNoteNo || ret.returnNo}
                          </span>
                          {ret.isApproved && (
                            <UIBadge
                              variant="soft"
                              color="success"
                              size="xs"
                              className="inline-flex items-center gap-0.5 text-[9.5px] font-bold"
                            >
                              <CheckCircle2 className="size-2.5" />
                              Approved
                            </UIBadge>
                          )}
                        </div>
                        {ret.creditNoteNo && (
                          <span className="block font-mono text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            CN: {ret.creditNoteNo}
                          </span>
                        )}
                        {ret.debitNoteNo && ret.returnNo !== ret.debitNoteNo && !ret.creditNoteNo && (
                          <span className="block text-[10.5px] text-text-muted font-mono mt-0.5">
                            Memo: {ret.returnNo}
                          </span>
                        )}
                      </UITableCell>

                      {/* Column 2 (Company Level Only): Branch */}
                      {isCompanyLevel && (
                        <UITableCell className="whitespace-nowrap">
                          <BranchBadge branch={ret.branchId} />
                        </UITableCell>
                      )}

                      {/* Column 3: Date */}
                      <UITableCell className="whitespace-nowrap text-xs text-text-muted font-medium">
                        {formatDate(ret.returnDate || ret.createdAt)}
                      </UITableCell>

                      {/* Column 4: Supplier */}
                      <UITableCell>
                        <div className="font-semibold text-xs text-text truncate max-w-56">
                          {supplier.businessName || "Unknown Supplier"}
                        </div>
                        {supplier.gstNumber && (
                          <div className="text-[10.5px] text-text-muted font-mono mt-0.5">
                            GST: {supplier.gstNumber}
                          </div>
                        )}
                      </UITableCell>

                      {/* Column 5: Motive */}
                      <UITableCell className="whitespace-nowrap">
                        <UIBadge
                          variant="soft"
                          color={
                            ret.returnMotive === "SELLABLE"
                              ? "primary"
                              : ret.returnMotive === "EXPIRED"
                              ? "warning"
                              : ret.returnMotive === "MIXED"
                              ? "info"
                              : "error"
                          }
                        >
                          {ret.returnMotive || "SELLABLE"}
                        </UIBadge>
                      </UITableCell>

                      {/* Column 6: Items Count */}
                      <UITableCell align="center" className="font-mono font-semibold text-text tabular-nums">
                        {itemCount}
                      </UITableCell>

                      {/* Column 7: Debit Total */}
                      <UITableCell align="right" className="font-mono font-bold text-sm text-text tabular-nums whitespace-nowrap">
                        ₹{formatCurrency(ret.grandTotal)}
                      </UITableCell>

                      {/* Column 8: Transit Status */}
                      <UITableCell align="center" className="whitespace-nowrap">
                        <UIBadge
                          variant="soft"
                          color={
                            shipping.transitStatus === "RECEIVED"
                              ? "success"
                              : shipping.transitStatus === "IN_TRANSIT"
                              ? shipping.destinationType === "SUPPLIER"
                                ? "primary"
                                : "warning"
                              : "neutral"
                          }
                          title={
                            shipping.courierName || shipping.trackingNo
                              ? [
                                  shipping.courierName ? `Courier: ${shipping.courierName}` : "",
                                  shipping.trackingNo ? `LR/AWB: ${shipping.trackingNo}` : "",
                                ]
                                  .filter(Boolean)
                                  .join(" • ")
                              : undefined
                          }
                        >
                          {shipping.transitStatus === "IN_TRANSIT"
                            ? shipping.destinationType === "SUPPLIER"
                              ? "Dispatched"
                              : "In Transit"
                            : shipping.transitStatus === "RECEIVED"
                            ? "Received"
                            : "Not Dispatched"}
                        </UIBadge>
                      </UITableCell>

                      {/* Column 9: Status */}
                      <UITableCell align="center" className="whitespace-nowrap">
                        <UIStatusIndicator
                          status={
                            ret.status === "CONFIRMED"
                              ? "success"
                              : ret.status === "CANCELLED"
                              ? "error"
                              : "draft"
                          }
                          label={ret.status}
                          variant="badge"
                          size="xs"
                          pulse={ret.status === "CONFIRMED"}
                        />
                      </UITableCell>

                      {/* Column 10: Action */}
                      <UITableCell align="right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1">
                          {!isPurchaseReturnEditLocked(ret) && (
                              <UIButton
                                variant="ghost"
                                size="xs"
                                onClick={() =>
                                  navigate(ROUTES.EDIT_PURCHASE_RETURN(ret._id), {
                                    state: { editReturn: ret },
                                  })
                                }
                                startIcon={<Edit2 className="size-3.5" />}
                                className="text-text-muted hover:text-primary"
                                title="Edit Purchase Return (allowed before approval)"
                              >
                                Edit
                              </UIButton>
                            )}
                          <UIButton
                            variant="ghost"
                            size="xs"
                            onClick={() => handleOpenPreview(ret)}
                            startIcon={<Eye className="size-3.5" />}
                            className="text-text-muted hover:text-primary"
                            title="View & Print Debit Note"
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

          {/* Server-Side Infinite Scroll Trigger */}
          {!isLoading && returns.length > 0 && (
            <UIInfiniteScroll
              onLoadMore={handleLoadMore}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              rootRef={tableContainerRef}
              rootMargin="160px"
              endMessage={
                !hasMore && returns.length > 0 ? (
                  <span className="font-mono text-[11px] text-text-muted select-none">
                    ✓ All {totalCount} matching purchase returns loaded
                  </span>
                ) : null
              }
            />
          )}
        </UITableScrollArea>
      </div>

      {/* Details & Printable Debit Note Modal */}
      <PurchaseReturnDetailsModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        purchaseReturn={selectedReturn}
        onUpdated={(updated) => {
          setSelectedReturn(updated);
          fetchInitialReturns();
        }}
      />
    </div>
  );
};

export default PurchaseReturnsDesktopPage;
