// src/features/purchases/pages/mobile/PurchaseReturnsMobilePage.jsx

import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Undo2,
  RefreshCw,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import {
  UIButton,
  UIBadge,
  UISelect,
  UIInfiniteScroll,
  UILoadingState,
  uiToast,
} from "@/components/ui";
import { BranchFilterSelect, BranchBadge } from "@/components/shared";
import { useBranchFilter } from "@/hooks";
import purchaseReturnService from "../../services/purchaseReturnService";
import { PurchaseReturnDetailsModal } from "../../components/PurchaseReturnDetailsModal";
import useBranch from "@/features/branch/hooks/useBranch";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";

const PAGE_LIMIT = 20;

const MOTIVE_PILLS = [
  { id: "all", label: "All" },
  { id: "SELLABLE", label: "Sellable" },
  { id: "EXPIRED", label: "Expired" },
  { id: "BROKEN", label: "Broken" },
  { id: "MIXED", label: "Mixed" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "DRAFT", label: "Draft" },
  { value: "CANCELLED", label: "Cancelled" },
];

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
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

export const PurchaseReturnsMobilePage = () => {
  const navigate = useNavigate();
  const { currentBranch, activeBranchId } = useBranch();
  const { isCompanyLevel, selectedBranchId, setSelectedBranchId, queryBranchId } = useBranchFilter();

  // Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [returnMotive, setReturnMotive] = useState("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Pagination & Server Summary State
  const [returns, setReturns] = useState([]);
  const [page, setPage] = useState(1);
  const [isExhausted, setIsExhausted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [serverSummary, setServerSummary] = useState(null);

  const hasMore = !isExhausted && returns.length < totalCount;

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
      };
    },
    [isCompanyLevel, queryBranchId, activeBranchId, debouncedSearch, returnMotive, status]
  );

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
    } catch (err) {
      console.error("Failed to load mobile purchase returns:", err);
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
      console.warn("Mobile load more error:", err);
      setIsExhausted(true);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoading, isLoadingMore, hasMore, page, buildQueryParams, totalCount]);

  const totalDebitValue = useMemo(() => {
    if (serverSummary) return Number(serverSummary.totalDebitValue || 0);
    return returns.reduce((acc, r) => acc + Number(r.grandTotal || 0), 0);
  }, [serverSummary, returns]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      returnMotive !== "all" ||
      status !== "all" ||
      (isCompanyLevel && selectedBranchId !== "all")
  );

  const handleResetFilters = () => {
    setSearchQuery("");
    setReturnMotive("all");
    setStatus("all");
    if (isCompanyLevel) setSelectedBranchId("all");
  };

  return (
    <div className="min-h-screen bg-bg pb-24 font-sans">
      {/* Top Sticky Header */}
      <div className="sticky top-0 z-30 bg-surface border-b border-border px-3.5 py-3 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0">
              <Undo2 className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-text truncate">Purchase Returns</h1>
              <p className="text-[11px] text-text-muted truncate">
                {currentBranch?.name || "Active Facility"} · {totalCount} records
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="p-1.5 rounded-lg border border-border text-text-muted hover:text-text"
                title="Reset filters"
              >
                <RotateCcw className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={fetchInitialReturns}
              disabled={isLoading}
              className="p-1.5 rounded-lg border border-border text-text-muted hover:text-text"
              title="Refresh"
            >
              <RefreshCw className={cn("size-4", isLoading && "animate-spin text-primary")} />
            </button>
          </div>
        </div>

        {/* Compact KPI Strip */}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2.5 rounded-xl border border-primary/20 bg-primary/5">
            <span className="text-[10px] font-bold text-primary uppercase block">
              Debit Notes
            </span>
            <span className="text-base font-bold text-primary font-mono mt-0.5 block tabular-nums">
              {totalCount}
            </span>
          </div>
          <div className="p-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase block">
              Total Value
            </span>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 block tabular-nums">
              {formatCurrency(totalDebitValue)}
            </span>
          </div>
        </div>

        {/* Branch Filter (Company Level Only) */}
        {isCompanyLevel && (
          <BranchFilterSelect
            value={selectedBranchId}
            onChange={setSelectedBranchId}
            size="sm"
            className="w-full"
          />
        )}

        {/* Search + Status Row */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search debit #, CN #, item, supplier..."
              className="w-full h-9 pl-9 pr-3 border border-border rounded-xl bg-bg text-xs text-text focus:outline-hidden focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="w-32 shrink-0">
            <UISelect
              value={status}
              onChange={(val) => setStatus(val)}
              options={STATUS_OPTIONS}
              size="sm"
            />
          </div>
        </div>

        {/* Motive Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {MOTIVE_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setReturnMotive(pill.id)}
              className={cn(
                "px-3 py-1 rounded-lg font-bold border shrink-0 text-[11px] transition-colors",
                returnMotive === pill.id
                  ? "bg-primary text-primary-contrast border-primary"
                  : "border-border bg-surface text-text-muted"
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Card List with Server-Side Infinite Scroll */}
      <div className="p-3.5 space-y-2.5">
        {isLoading ? (
          <UILoadingState text="Loading purchase returns..." />
        ) : returns.length === 0 ? (
          <div className="py-14 px-4 text-center text-text-muted border border-dashed border-border rounded-2xl bg-surface space-y-2">
            <Undo2 className="size-8 mx-auto text-text-muted/40" />
            <div className="text-sm font-semibold text-text">No purchase returns found</div>
            <p className="text-xs">
              {hasActiveFilters
                ? "No records match the current filters."
                : "Tap New Return below to issue a supplier debit note."}
            </p>
            {hasActiveFilters && (
              <div className="pt-1">
                <UIButton variant="secondary" size="xs" onClick={handleResetFilters}>
                  Clear Filters
                </UIButton>
              </div>
            )}
          </div>
        ) : (
          <>
            {returns.map((ret) => {
              const supplier = ret.supplierId || {};
              const itemCount = (ret.items || []).length;

              return (
                <div
                  key={ret._id || ret.id}
                  onClick={() => {
                    setSelectedReturn(ret);
                    setIsPreviewOpen(true);
                  }}
                  className="bg-surface border border-border rounded-xl p-3.5 shadow-2xs space-y-2 active:bg-surface-hover transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-sm text-primary">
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
                        <div className="font-mono text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                          CN: {ret.creditNoteNo}
                        </div>
                      )}
                      <div className="font-semibold text-xs text-text mt-0.5 truncate">
                        {supplier.businessName || "Unknown Supplier"}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-sm text-text tabular-nums">
                        {formatCurrency(ret.grandTotal)}
                      </div>
                      <div className="text-[11px] text-text-muted font-mono">
                        {formatDate(ret.returnDate || ret.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border/60 text-[11px]">
                    <div className="flex items-center gap-1.5 flex-wrap">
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
                      {isCompanyLevel && ret.branchId && <BranchBadge branch={ret.branchId} />}
                      <span className="text-text-muted font-mono">{itemCount} items</span>
                    </div>

                    <UIBadge
                      variant="soft"
                      color={
                        ret.status === "CONFIRMED"
                          ? "success"
                          : ret.status === "CANCELLED"
                          ? "error"
                          : "neutral"
                      }
                    >
                      {ret.status}
                    </UIBadge>
                  </div>
                </div>
              );
            })}

            <UIInfiniteScroll
              onLoadMore={handleLoadMore}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              rootMargin="160px"
              endMessage={
                !hasMore && returns.length > 0 ? (
                  <span className="font-mono text-[11px] text-text-muted select-none">
                    ✓ All {totalCount} matching purchase returns loaded
                  </span>
                ) : null
              }
            />
          </>
        )}
      </div>

      {/* Floating Add Action */}
      <div className="fixed bottom-6 right-4 z-40">
        <UIButton
          variant="primary"
          size="lg"
          onClick={() => navigate(ROUTES.CREATE_PURCHASE_RETURN)}
          startIcon={<Plus className="size-5" />}
          className="rounded-full shadow-lg font-bold h-12 px-5"
        >
          New Return
        </UIButton>
      </div>

      {/* Details Modal */}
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

export default PurchaseReturnsMobilePage;
