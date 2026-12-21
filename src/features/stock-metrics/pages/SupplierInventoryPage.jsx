import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Boxes,
  Truck,
  PackageCheck,
  IndianRupee,
  RefreshCw,
  RotateCcw,
  Search,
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
  UITableLoading,
  UITableEmpty,
  UITableScrollArea,
  UIInfiniteScroll,
  UIAlert,
} from "@/components/ui";
import supplierService from "@/features/parties/suppliers/services/supplierService";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 40;

const formatCurrency = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatExpiry = (exp) => {
  if (!exp) return "—";
  const match = String(exp).match(/^(\d{4})-(\d{2})/);
  if (match) return `${match[2]}/${match[1].slice(-2)}`;
  return String(exp);
};

export function SupplierInventoryPage() {
  const navigate = useNavigate();
  const scrollContainerRef = useRef(null);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [suppliers, setSuppliers] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [stats, setStats] = useState({
    connectedSuppliers: 0,
    totalBatches: 0,
    totalUnits: 0,
    totalValue: 0,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [manufacturerFilter, setManufacturerFilter] = useState("all");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError("");

    supplierService
      .getPanelInventory({
        page: 1,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        supplierId: supplierFilter,
        manufacturer: manufacturerFilter,
      })
      .then((res) => {
        if (cancelled) return;
        const data = res?.data?.data || {};
        setItems(data.items || []);
        setTotal(data.total || 0);
        setHasMore(Boolean(data.hasMore));
        setPage(1);
        if (Array.isArray(data.suppliers)) setSuppliers(data.suppliers);
        if (Array.isArray(data.manufacturers)) setManufacturers(data.manufacturers);
        if (data.stats) setStats(data.stats);
        if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err?.response?.data?.message ||
              err?.message ||
              "Failed to load connected supplier inventory.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, supplierFilter, manufacturerFilter, reloadTick]);

  const loadMore = useCallback(() => {
    if (isLoading || isLoadingMore || !hasMore) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);

    supplierService
      .getPanelInventory({
        page: nextPage,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        supplierId: supplierFilter,
        manufacturer: manufacturerFilter,
      })
      .then((res) => {
        const data = res?.data?.data || {};
        setItems((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          const incoming = (data.items || []).filter((r) => !seen.has(r.id));
          return [...prev, ...incoming];
        });
        setTotal(data.total || 0);
        setHasMore(Boolean(data.hasMore));
        setPage(nextPage);
        if (data.stats) setStats(data.stats);
      })
      .catch(() => {
        // ignore transient pagination errors
      })
      .finally(() => setIsLoadingMore(false));
  }, [isLoading, isLoadingMore, hasMore, page, debouncedSearch, supplierFilter, manufacturerFilter]);

  const supplierOptions = useMemo(
    () => [
      { label: "All Connected Suppliers", value: "all" },
      ...suppliers.map((s) => ({
        label: s.supplierCode ? `${s.businessName} (${s.supplierCode})` : s.businessName,
        value: s.id,
      })),
    ],
    [suppliers],
  );

  const manufacturerOptions = useMemo(
    () => [
      { label: "All Manufacturers", value: "all" },
      ...manufacturers.map((m) => ({ label: m, value: m })),
    ],
    [manufacturers],
  );

  const hasActiveFilters =
    Boolean(debouncedSearch) || supplierFilter !== "all" || manufacturerFilter !== "all";

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden">
      {/* Tier 1: Compact 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5 shrink-0">
        <div className="h-[68px] sm:h-[72px] rounded-xl border border-border bg-surface px-3 py-2 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
            <Truck className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wide text-text-muted truncate">
              Connected Suppliers
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-text leading-tight">
              {stats.connectedSuppliers.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        <div className="h-[68px] sm:h-[72px] rounded-xl border border-border bg-surface px-3 py-2 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-info/10 text-info border border-info/20 flex items-center justify-center shrink-0">
            <Boxes className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wide text-text-muted truncate">
              Supplier Batches
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-text leading-tight">
              {stats.totalBatches.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        <div className="h-[68px] sm:h-[72px] rounded-xl border border-border bg-surface px-3 py-2 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-success/10 text-success border border-success/20 flex items-center justify-center shrink-0">
            <PackageCheck className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wide text-text-muted truncate">
              Available Units
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-text leading-tight">
              {stats.totalUnits.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        <div className="h-[68px] sm:h-[72px] rounded-xl border border-border bg-surface px-3 py-2 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-warning/10 text-warning border border-warning/20 flex items-center justify-center shrink-0">
            <IndianRupee className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wide text-text-muted truncate">
              Stock Value (PTR)
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-text leading-tight truncate">
              ₹{formatCurrency(stats.totalValue).replace(/\.00$/, "")}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="shrink-0">
          <UIAlert type="error" dismissible onDismiss={() => setError("")} title={error} />
        </div>
      )}

      {/* Tier 2: Single-Row Flush-Left Filter Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center gap-2 bg-surface border border-border/80 rounded-lg px-2.5 py-1.5 shadow-2xs">
        <div className="relative flex-1 min-w-[200px] max-w-xs sm:max-w-sm">
          <UIInput
            size="sm"
            placeholder="Search supplier medicine, batch, SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            startIcon={<Search className="size-3.5 text-text-muted" />}
            clearable
            onClear={() => setSearchQuery("")}
            className="h-8 text-xs"
          />
        </div>

        <div className="w-48 sm:w-56">
          <UISelect
            size="sm"
            value={supplierFilter}
            onChange={(val) => setSupplierFilter(val)}
            options={supplierOptions}
          />
        </div>

        <div className="w-40 sm:w-44 hidden md:block">
          <UISelect
            size="sm"
            value={manufacturerFilter}
            onChange={(val) => setManufacturerFilter(val)}
            options={manufacturerOptions}
          />
        </div>

        {hasActiveFilters && (
          <UIButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery("");
              setSupplierFilter("all");
              setManufacturerFilter("all");
            }}
            startIcon={<RotateCcw className="size-3.5" />}
            className="h-8 px-2 text-xs text-text-muted hover:text-text"
          >
            Reset
          </UIButton>
        )}

        <div className="flex items-center gap-2 ml-auto">
          <span className="hidden lg:inline text-[11px] font-mono text-text-muted">
            {items.length.toLocaleString("en-IN")} / {total.toLocaleString("en-IN")}
          </span>
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate("/inventory/stock-metrics")}
            startIcon={<ArrowLeft className="size-3.5" />}
            className="h-8 px-2.5 text-xs font-semibold"
          >
            Stock Metrics
          </UIButton>
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReloadTick((t) => t + 1)}
            className="h-8 w-8 p-0 flex items-center justify-center"
            title="Refresh supplier inventory"
          >
            <RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />
          </UIButton>
        </div>
      </div>

      {/* Tier 3: Fixed Viewport Scrollable Table with Infinite Scroll */}
      <UITableScrollArea
        containerRef={scrollContainerRef}
        className="flex-1 min-h-0 border border-border/80 rounded-lg bg-surface flex flex-col shadow-2xs overflow-auto"
      >
        <UITable containerClassName="rounded-none border-0 shadow-none overflow-visible" stickyHeader>
          <UITableHeader className="sticky top-0 z-20 bg-surface-alt/90 backdrop-blur-xs border-b border-border text-text-muted text-[11px] font-semibold uppercase tracking-wider">
            <UITableRow hoverable={false}>
              <UITableHead sticky>Product / SKU</UITableHead>
              <UITableHead sticky>Supplier</UITableHead>
              <UITableHead sticky>Company</UITableHead>
              <UITableHead sticky>Batch &amp; Exp</UITableHead>
              <UITableHead sticky>Pack / HSN</UITableHead>
              <UITableHead sticky align="right">MRP</UITableHead>
              <UITableHead sticky align="right">PTR / Rate</UITableHead>
              <UITableHead sticky align="right">GST</UITableHead>
              <UITableHead sticky align="right">Avail Qty</UITableHead>
            </UITableRow>
          </UITableHeader>
          <UITableBody>
            {isLoading ? (
              <UITableLoading colSpan={9} rows={8} />
            ) : items.length === 0 ? (
              <UITableEmpty
                colSpan={9}
                title={
                  stats.connectedSuppliers === 0
                    ? "No connected suppliers on Supplier Panel yet"
                    : "No matching supplier inventory batches"
                }
                description={
                  stats.connectedSuppliers === 0
                    ? "Send a Supplier Panel link from a supplier profile. Once they upload stock, it will appear live here."
                    : "Try clearing search or changing the supplier/manufacturer filter."
                }
              />
            ) : (
              items.map((row) => (
                <UITableRow key={row.id} className={row.isRecentlyUpdated ? "bg-primary-soft/15" : ""}>
                  <UITableCell>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-text">{row.productName}</span>
                      {row.isRecentlyUpdated && (
                        <UIBadge variant="soft" color="primary" size="xs">
                          New
                        </UIBadge>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-text-muted">{row.sku}</div>
                  </UITableCell>
                  <UITableCell>
                    <div className="text-xs font-semibold text-text">{row.supplierName}</div>
                    {row.supplierCode && (
                      <div className="text-[10.5px] font-mono text-text-muted">{row.supplierCode}</div>
                    )}
                  </UITableCell>
                  <UITableCell className="text-xs text-text-muted">
                    {row.manufacturer || "—"}
                  </UITableCell>
                  <UITableCell>
                    <div className="text-xs font-mono font-semibold text-text">{row.batchNo}</div>
                    <div className="text-[11px] font-mono text-text-muted">Exp {formatExpiry(row.expiry)}</div>
                  </UITableCell>
                  <UITableCell>
                    <div className="text-xs text-text">{row.pack}</div>
                    <div className="text-[10.5px] font-mono text-text-muted">HSN {row.hsn}</div>
                  </UITableCell>
                  <UITableCell align="right" className="font-mono text-xs tabular-nums text-text-muted">
                    ₹{formatCurrency(row.mrp)}
                  </UITableCell>
                  <UITableCell align="right" className="font-mono text-xs font-bold tabular-nums text-text">
                    ₹{formatCurrency(row.ptr)}
                  </UITableCell>
                  <UITableCell align="right" className="font-mono text-xs tabular-nums text-text-muted">
                    {row.gstPercent}%
                  </UITableCell>
                  <UITableCell align="right">
                    <div className="font-mono text-xs font-bold tabular-nums text-text">
                      {row.qty.toLocaleString("en-IN")}
                    </div>
                    {row.freeQty > 0 && (
                      <div className="text-[10.5px] font-mono text-success">+{row.freeQty} free</div>
                    )}
                  </UITableCell>
                </UITableRow>
              ))
            )}
          </UITableBody>
        </UITable>

        {!isLoading && items.length > 0 && (
          <UIInfiniteScroll
            onLoadMore={loadMore}
            hasMore={hasMore}
            isLoading={isLoadingMore}
            scrollContainerRef={scrollContainerRef}
            rootMargin="240px"
            endMessage={
              <span className="text-[11px] font-mono text-text-muted">
                Showing all {total.toLocaleString("en-IN")} supplier batches
              </span>
            }
          />
        )}
      </UITableScrollArea>
    </div>
  );
}

export default SupplierInventoryPage;

