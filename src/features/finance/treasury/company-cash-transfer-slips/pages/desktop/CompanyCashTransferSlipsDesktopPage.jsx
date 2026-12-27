import { useRef } from "react";
import {
  ArrowUpFromLine,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  RotateCcw,
  Plus,
  MoreVertical,
  Eye,
  Printer,
  Banknote,
  ArrowRight,
  Building2,
  ExternalLink,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UIDatePicker,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UITableScrollArea,
  UIInfiniteScroll,
  UIDropdown,
  UIDropdownTrigger,
  UIDropdownMenu,
  UIDropdownItem,
  UIDropdownDivider,
  PermissionGate,
} from "@/components/ui";
import { usePermission } from "@/hooks";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import { BranchBadge } from "@/components/shared";
import { printCompanyCashTransferSlip } from "../../utils/printCompanyCashTransferSlip";

const STATUS_SELECT_OPTIONS = [
  { label: "All Statuses", value: "all" },
  { label: "In Transit to HQ", value: "PREPARED" },
  { label: "Received at HQ", value: "RECEIVED" },
  { label: "Rejected", value: "REJECTED" },
  { label: "Cancelled", value: "CANCELLED" },
];

export const CompanyCashTransferSlipsDesktopPage = ({
  slips = [],
  total = 0,
  summary = {},
  hasMore = false,
  isLoading = false,
  branchName = "Active Branch",
  searchQuery = "",
  onSearchChange,
  statusFilter = "all",
  onStatusChange,
  dateFilter = "",
  onDateChange,
  onResetFilters,
  onRefresh,
  onLoadMore,
  onOpenCreate,
  onViewSlip,
  onOpenDetailsPage,
  onCancelSlip,
}) => {
  const { can } = usePermission();
  const tableContainerRef = useRef(null);

  const canUpdateSlip = can("company-cash-transfer:update");

  const isFiltered = Boolean(
    searchQuery || (statusFilter && statusFilter !== "all") || dateFilter,
  );

  const totalCount = summary.totalSlips ?? total ?? slips.length;
  const preparedAmount = summary.preparedAmount || 0;
  const preparedCount = summary.preparedCount || 0;
  const receivedAmount = summary.receivedAmount || 0;
  const receivedCount = summary.receivedCount || 0;
  const returnedCount = (summary.rejectedCount || 0) + (summary.cancelledCount || 0);
  const returnedAmount = (summary.rejectedAmount || 0) + (summary.cancelledAmount || 0);

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── Tier 1: Compact 4-Card Statistics Grid ─────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        {/* Card 1: Total Slips */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-info-soft text-info flex items-center justify-center shrink-0">
            <ArrowUpFromLine className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">
              Total Company Slips
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {totalCount}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {formatCurrency(summary.totalAmount || 0)} total dispatch volume
            </div>
          </div>
        </div>

        {/* Card 2: In Transit to HQ */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
            <Clock className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-warning truncate">
              In Transit to HQ
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {formatCurrency(preparedAmount)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {preparedCount} awaiting HQ confirmation
            </div>
          </div>
        </div>

        {/* Card 3: Received at HQ */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-success truncate">
              Received into Company Cash
            </div>
            <div className="text-xl sm:text-[22px] font-bold leading-tight font-mono tabular-nums text-primary">
              {formatCurrency(receivedAmount)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {receivedCount} credited to unified HQ pool
            </div>
          </div>
        </div>

        {/* Card 4: Rejected / Cancelled */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-error-soft text-error flex items-center justify-center shrink-0">
            <XCircle className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-error truncate">
              Rejected / Cancelled
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {returnedCount}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {formatCurrency(returnedAmount)} restored to branch reserve
            </div>
          </div>
        </div>
      </div>

      {/* ── Tier 2: Streamlined Single-Row Filter Toolbar ──────────────────── */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {/* Search Input (Flush-Left) */}
        <div className="flex-1 min-w-[200px] sm:min-w-[230px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchQuery || ""}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search slip #, bag seal, carrier..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => onSearchChange?.("")}
            className="w-full"
          />
        </div>

        {/* Status Dropdown */}
        <div className="w-[155px] sm:w-[170px] shrink-0">
          <UISelect
            value={statusFilter || "all"}
            onChange={(val) => onStatusChange?.(val)}
            options={STATUS_SELECT_OPTIONS}
            placeholder="Status"
            size="md"
          />
        </div>

        {/* Date Filter */}
        <div className="w-[140px] sm:w-[155px] shrink-0">
          <UIDatePicker
            value={dateFilter || ""}
            onChange={(val) => onDateChange?.(val || "")}
            placeholder="Select date"
            size="md"
            isClearable
          />
        </div>

        {/* Reset Filter Button */}
        {isFiltered && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={onResetFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-2 text-xs text-text-muted hover:text-text shrink-0"
            title="Reset all filters"
          >
            Reset
          </UIButton>
        )}

        {/* Action Cluster (Right Aligned) */}
        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            disabled={isLoading}
            onClick={onRefresh}
            className="h-10 w-10 p-0 text-text-muted hover:text-text"
            title="Refresh company cash transfer slips"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary",
              )}
            />
          </UIButton>

          <PermissionGate permission="company-cash-transfer:create">
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-3.5" />}
              onClick={onOpenCreate}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs"
            >
              Send to Company
            </UIButton>
          </PermissionGate>
        </div>
      </div>

      {/* ── Tier 3: Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col">
        <UITableScrollArea containerRef={tableContainerRef}>
          <UIInfiniteScroll
            onLoadMore={onLoadMore}
            hasMore={hasMore}
            isLoading={isLoading && slips.length > 0}
            rootRef={tableContainerRef}
            endMessage={
              slips.length > 0
                ? `Showing all ${total || slips.length} company cash transfer slip(s)`
                : null
            }
          >
            <UITable
              stickyHeader
              containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
              className="w-full"
            >
              <UITableHeader
                sticky
                className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs border-b border-border"
              >
                <UITableRow className="border-b border-border text-[11px] font-semibold text-text-muted uppercase tracking-wider bg-surface-alt/70 h-10">
                  <UITableHead sticky className="min-w-[170px]">
                    Slip # &amp; Date
                  </UITableHead>
                  <UITableHead sticky className="min-w-[270px]">
                    Route (Reserve → Company Cash)
                  </UITableHead>
                  <UITableHead sticky className="min-w-[175px]">
                    Prepared By &amp; Carrier
                  </UITableHead>
                  <UITableHead sticky align="center" className="min-w-[120px]">
                    Denominations
                  </UITableHead>
                  <UITableHead sticky align="right" className="min-w-[140px]">
                    Transfer Amount
                  </UITableHead>
                  <UITableHead sticky align="center" className="min-w-[135px]">
                    Status
                  </UITableHead>
                  <UITableHead sticky align="right" className="min-w-[80px]">
                    Actions
                  </UITableHead>
                </UITableRow>
              </UITableHeader>

              <UITableBody>
                {isLoading && slips.length === 0 ? (
                  <UITableLoading colSpan={7} rows={8} />
                ) : slips.length === 0 ? (
                  <UITableEmpty
                    colSpan={7}
                    title="No branch-to-company cash slips found"
                    description={
                      isFiltered
                        ? "No cash slips match your active filter criteria. Try clearing search or resetting filters."
                        : `Dispatch cash directly from ${branchName} Frozen Reserve Safe into the unified Company Cash pool.`
                    }
                    action={
                      isFiltered ? (
                        <UIButton variant="secondary" size="sm" onClick={onResetFilters}>
                          Clear Filters
                        </UIButton>
                      ) : (
                        <PermissionGate permission="company-cash-transfer:create">
                          <UIButton
                            variant="primary"
                            size="sm"
                            startIcon={<Plus className="size-4" />}
                            onClick={onOpenCreate}
                          >
                            Send First Cash Slip to HQ
                          </UIButton>
                        </PermissionGate>
                      )
                    }
                  />
                ) : (
                  slips.map((slip) => {
                    const isPrepared = slip.status === "PREPARED";
                    const isReceived = slip.status === "RECEIVED";
                    const isRejected = slip.status === "REJECTED";
                    const isCancelled = slip.status === "CANCELLED";

                    const canCancel = isPrepared && canUpdateSlip;

                    const noteCount = (slip.denominations || []).reduce(
                      (sum, d) => sum + (Number(d.quantity) || 0),
                      0,
                    );

                    return (
                      <UITableRow
                        key={slip._id}
                        tabIndex={0}
                        onClick={() => onViewSlip?.(slip)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onViewSlip?.(slip);
                          }
                        }}
                        className="group cursor-pointer transition-colors hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0 focus:outline-none focus:bg-surface-hover"
                      >
                        {/* 1. Slip # & Date */}
                        <UITableCell className="py-2.5">
                          <div className="flex flex-col min-w-0">
                            <span className="font-mono font-bold text-xs sm:text-sm text-text group-hover:text-primary transition-colors">
                              {slip.slipNumber || "—"}
                            </span>
                            <span className="text-[11px] text-text-muted mt-0.5">
                              {formatISTDate(slip.slipDate || slip.createdAt)}
                            </span>
                          </div>
                        </UITableCell>

                        {/* 2. Route */}
                        <UITableCell className="py-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <BranchBadge branch={slip.fromBranchId} />
                            <ArrowRight className="size-3 text-text-muted shrink-0" />
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-alt text-text border border-border">
                              <Building2 className="size-3 shrink-0 text-primary" />
                              <span>Company Cash (HQ)</span>
                            </span>
                          </div>
                        </UITableCell>

                        {/* 3. Prepared By & Carrier */}
                        <UITableCell className="py-2">
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-medium text-text truncate">
                              {slip.createdBy?.fullName ||
                                slip.createdBy?.name ||
                                "Vault Staff"}
                            </span>
                            <span className="text-[11px] text-text-muted font-mono truncate mt-0.5">
                              {slip.carrierName || slip.bagSealReference
                                ? [
                                    slip.carrierName,
                                    slip.bagSealReference
                                      ? `Seal: ${slip.bagSealReference}`
                                      : "",
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")
                                : "Direct Handover"}
                            </span>
                          </div>
                        </UITableCell>

                        {/* 4. Denominations */}
                        <UITableCell align="center" className="whitespace-nowrap py-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-surface-alt border border-border/70 text-text">
                            <Banknote className="size-3 text-text-muted" />
                            <span>{noteCount} notes</span>
                          </span>
                        </UITableCell>

                        {/* 5. Transfer Amount */}
                        <UITableCell
                          align="right"
                          className="whitespace-nowrap font-mono tabular-nums text-xs py-2"
                        >
                          <span className="font-bold text-xs sm:text-sm text-primary">
                            {formatCurrency(slip.amount || 0)}
                          </span>
                        </UITableCell>

                        {/* 6. Status */}
                        <UITableCell align="center" className="whitespace-nowrap py-2">
                          <div className="inline-flex flex-col items-center gap-0.5 max-w-[175px]">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase border tracking-wider",
                                isReceived
                                  ? "bg-success-soft text-success border-success/30"
                                  : isRejected || isCancelled
                                    ? "bg-error-soft text-error border-error/30"
                                    : "bg-warning-soft text-warning border-warning/30",
                              )}
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  isReceived
                                    ? "bg-success"
                                    : isRejected || isCancelled
                                      ? "bg-error"
                                      : "bg-warning",
                                )}
                              />
                              <span>
                                {isPrepared
                                  ? "IN TRANSIT"
                                  : isReceived
                                    ? "RECEIVED AT HQ"
                                    : slip.status}
                              </span>
                            </span>
                            {(isRejected || isCancelled) &&
                              (slip.rejectionReason || slip.cancellationReason) && (
                                <span
                                  className="text-[10.5px] text-error truncate max-w-[170px]"
                                  title={slip.rejectionReason || slip.cancellationReason}
                                >
                                  {slip.rejectionReason || slip.cancellationReason}
                                </span>
                              )}
                          </div>
                        </UITableCell>

                        {/* 7. Actions */}
                        <UITableCell
                          align="right"
                          className="py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <UIDropdown>
                            <UIDropdownTrigger asChild>
                              <UIButton
                                variant="ghost"
                                size="sm"
                                className="size-8 p-0 text-text-muted hover:text-text cursor-pointer"
                                title="Actions"
                              >
                                <MoreVertical className="size-4" />
                              </UIButton>
                            </UIDropdownTrigger>
                            <UIDropdownMenu align="end" className="w-48">
                              <UIDropdownItem
                                icon={<Eye className="size-4 text-text-muted shrink-0" />}
                                onClick={() => onViewSlip?.(slip)}
                              >
                                View Slip Dialog
                              </UIDropdownItem>
                              <UIDropdownItem
                                icon={<ExternalLink className="size-4 text-text-muted shrink-0" />}
                                onClick={() => onOpenDetailsPage?.(slip._id)}
                              >
                                Open Details Page
                              </UIDropdownItem>
                              <UIDropdownItem
                                icon={<Printer className="size-4 text-text-muted shrink-0" />}
                                onClick={() => printCompanyCashTransferSlip(slip)}
                              >
                                Print Cash Slip
                              </UIDropdownItem>

                              {canCancel && <UIDropdownDivider />}

                              {canCancel && (
                                <UIDropdownItem
                                  destructive
                                  icon={<XCircle className="size-4 text-error shrink-0" />}
                                  onClick={() => onCancelSlip?.(slip)}
                                >
                                  Cancel Slip
                                </UIDropdownItem>
                              )}
                            </UIDropdownMenu>
                          </UIDropdown>
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
            </UITable>
          </UIInfiniteScroll>
        </UITableScrollArea>
      </div>
    </div>
  );
};

export default CompanyCashTransferSlipsDesktopPage;
