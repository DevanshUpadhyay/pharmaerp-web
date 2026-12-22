import { useRef } from "react";
import {
  ArrowLeftRight,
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
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UIDatePicker,
  UIBadge,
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
import { BranchFilterSelect, BranchBadge } from "@/components/shared";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import { printCashTransferSlip } from "../../utils/printCashTransferSlip";

const STATUS_SELECT_OPTIONS = [
  { label: "All Statuses", value: "all" },
  { label: "In Transit", value: "PREPARED" },
  { label: "Received", value: "RECEIVED" },
  { label: "Rejected", value: "REJECTED" },
  { label: "Cancelled", value: "CANCELLED" },
];

const DIRECTION_SELECT_OPTIONS = [
  { label: "All Directions", value: "all" },
  { label: "Incoming Only", value: "incoming" },
  { label: "Outgoing Only", value: "outgoing" },
];

export const CashTransferSlipsDesktopPage = ({
  cashTransferSlips = [],
  total = 0,
  summary = {},
  searchParams = {},
  isLoading = false,
  hasMore = false,
  onLoadMore,
  handleSearchChange,
  handleFilterChange,
  handleClearFilters,
  handleViewDetails,
  handleOpenDetailsPage,
  handleOpenConfirmModal,
  handleOpenRejectModal,
  handleOpenCancelModal,
  handleCreateNew,
  handleRefresh,
  isBusinessLevel = false,
  currentBranchId = "",
  selectedBranchId = "all",
  setSelectedBranchId,
}) => {
  const { can } = usePermission();
  const tableContainerRef = useRef(null);

  const canUpdateSlip = can("cash-transfer-slip:update");

  const isFiltered = Boolean(
    searchParams.search ||
      (searchParams.status && searchParams.status !== "all") ||
      (searchParams.direction && searchParams.direction !== "all") ||
      searchParams.date ||
      (isBusinessLevel && selectedBranchId && selectedBranchId !== "all"),
  );

  const totalCount = summary.totalSlips ?? total ?? cashTransferSlips.length;
  const preparedAmount = summary.preparedAmount || 0;
  const preparedCount = summary.preparedCount || 0;
  const receivedAmount = summary.receivedAmount || 0;
  const receivedCount = summary.receivedCount || 0;
  const returnedCount = (summary.rejectedCount || 0) + (summary.cancelledCount || 0);
  const returnedAmount = (summary.rejectedAmount || 0) + (summary.cancelledAmount || 0);

  const colSpanCount = isBusinessLevel ? 7 : 8;

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden">
      {/* ── 1. Compact 4-Card Statistics Grid (Top of Page) ────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        {/* Card 1: Total Slips */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-info-soft text-info flex items-center justify-center shrink-0">
            <ArrowLeftRight className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">
              Total Cash Slips
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {totalCount}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {formatCurrency(summary.totalAmount || 0)} total transfer volume
            </div>
          </div>
        </div>

        {/* Card 2: In Transit (Pending Receipt) */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
            <Clock className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-warning truncate">
              In Transit (Pending)
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {formatCurrency(preparedAmount)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {preparedCount} awaiting receiver open shift
            </div>
          </div>
        </div>

        {/* Card 3: Received into Counter */}
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-success truncate">
              Received into Counter
            </div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums text-primary">
              {formatCurrency(receivedAmount)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {receivedCount} settled in open shifts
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
              {formatCurrency(returnedAmount)} restored to vault
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Streamlined Single-Row Filter Toolbar ─────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {/* Search Input (Flush-Left) */}
        <div className="flex-1 min-w-[200px] sm:min-w-[230px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchParams.search || ""}
            onChange={(e) => handleSearchChange?.(e.target.value)}
            placeholder="Search slip #, bag seal, carrier..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => handleSearchChange?.("")}
            className="w-full"
          />
        </div>

        {/* Branch Filter (Business Level Only) */}
        {isBusinessLevel && (
          <div className="w-[165px] sm:w-[185px] shrink-0">
            <BranchFilterSelect
              value={selectedBranchId}
              onChange={setSelectedBranchId}
              size="md"
              className="w-full"
            />
          </div>
        )}

        {/* Direction Filter */}
        <div className="w-[140px] sm:w-[155px] shrink-0">
          <UISelect
            value={searchParams.direction || "all"}
            onChange={(val) => handleFilterChange?.("direction", val)}
            options={DIRECTION_SELECT_OPTIONS}
            placeholder="Direction"
            size="md"
          />
        </div>

        {/* Status Dropdown */}
        <div className="w-[145px] sm:w-[165px] shrink-0">
          <UISelect
            value={searchParams.status || "all"}
            onChange={(val) => handleFilterChange?.("status", val)}
            options={STATUS_SELECT_OPTIONS}
            placeholder="Status"
            size="md"
          />
        </div>

        {/* Date Filter */}
        <div className="w-[140px] sm:w-[155px] shrink-0">
          <UIDatePicker
            value={searchParams.date || ""}
            onChange={(val) => handleFilterChange?.("date", val || "")}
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
            onClick={handleClearFilters}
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
            onClick={handleRefresh}
            className="h-10 w-10 p-0 text-text-muted hover:text-text"
            title="Refresh cash transfer slips"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary",
              )}
            />
          </UIButton>

          <PermissionGate permission="cash-transfer-slip:create">
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-3.5" />}
              onClick={handleCreateNew}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs"
            >
              Send Cash Slip
            </UIButton>
          </PermissionGate>
        </div>
      </div>

      {/* ── 3. Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col">
        <UITableScrollArea containerRef={tableContainerRef}>
          <UIInfiniteScroll
            onLoadMore={onLoadMore}
            hasMore={hasMore}
            isLoading={isLoading && cashTransferSlips.length > 0}
            rootRef={tableContainerRef}
            endMessage={
              cashTransferSlips.length > 0
                ? `Showing all ${total || cashTransferSlips.length} cash transfer slip(s)`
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
                  <UITableHead sticky className="min-w-[175px]">
                    Slip # &amp; Date
                  </UITableHead>
                  {!isBusinessLevel && (
                    <UITableHead sticky className="min-w-[120px]">
                      Direction
                    </UITableHead>
                  )}
                  <UITableHead sticky className="min-w-[260px]">
                    Route (Frozen → Running)
                  </UITableHead>
                  <UITableHead sticky className="min-w-[170px]">
                    Prepared By &amp; Carrier
                  </UITableHead>
                  <UITableHead sticky align="center" className="min-w-[120px]">
                    Denominations
                  </UITableHead>
                  <UITableHead sticky align="right" className="min-w-[140px]">
                    Transfer Amount
                  </UITableHead>
                  <UITableHead sticky align="center" className="min-w-[125px]">
                    Status
                  </UITableHead>
                  <UITableHead sticky align="right" className="min-w-[80px]">
                    Actions
                  </UITableHead>
                </UITableRow>
              </UITableHeader>

              <UITableBody>
                {isLoading && cashTransferSlips.length === 0 ? (
                  <UITableLoading colSpan={colSpanCount} rows={8} />
                ) : cashTransferSlips.length === 0 ? (
                  <UITableEmpty
                    colSpan={colSpanCount}
                    title="No cash transfer slips found"
                    description={
                      isFiltered
                        ? "No cash slips match your active filter criteria. Try clearing search or resetting filters."
                        : "Send frozen reserve vault cash cleanly between branches using physical Cash Transfer Slips."
                    }
                    action={
                      isFiltered ? (
                        <UIButton
                          variant="secondary"
                          size="sm"
                          onClick={handleClearFilters}
                        >
                          Clear Filters
                        </UIButton>
                      ) : (
                        <PermissionGate permission="cash-transfer-slip:create">
                          <UIButton
                            variant="primary"
                            size="sm"
                            startIcon={<Plus className="size-4" />}
                            onClick={handleCreateNew}
                          >
                            Create First Cash Slip
                          </UIButton>
                        </PermissionGate>
                      )
                    }
                  />
                ) : (
                  cashTransferSlips.map((slip) => {
                    const isPrepared = slip.status === "PREPARED";
                    const isReceived = slip.status === "RECEIVED";
                    const isRejected = slip.status === "REJECTED";
                    const isCancelled = slip.status === "CANCELLED";

                    const fromId = extractEntityId(slip.fromBranchId);
                    const toId = extractEntityId(slip.toBranchId);

                    const isIncoming =
                      !isBusinessLevel &&
                      currentBranchId &&
                      String(toId) === String(currentBranchId);
                    const isOutgoing =
                      !isBusinessLevel &&
                      currentBranchId &&
                      String(fromId) === String(currentBranchId);

                    const canConfirmOrReject =
                      isPrepared &&
                      canUpdateSlip &&
                      (isBusinessLevel || isIncoming);
                    const canCancel =
                      isPrepared &&
                      canUpdateSlip &&
                      (isBusinessLevel || isOutgoing);

                    const noteCount = (slip.denominations || []).reduce(
                      (sum, d) => sum + (Number(d.quantity) || 0),
                      0,
                    );

                    return (
                      <UITableRow
                        key={slip._id}
                        tabIndex={0}
                        onClick={() => handleViewDetails?.(slip)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleViewDetails?.(slip);
                          }
                        }}
                        className="group cursor-pointer transition-colors hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0 focus:outline-none focus:bg-surface-hover"
                      >
                        {/* 1. Slip Number & Date */}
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

                        {/* 2. Direction (Store Level) */}
                        {!isBusinessLevel && (
                          <UITableCell className="py-2 whitespace-nowrap">
                            {isIncoming ? (
                              <UIBadge
                                size="xs"
                                color="info"
                                variant="soft"
                                icon={<ArrowDownLeft className="size-3" />}
                              >
                                Incoming
                              </UIBadge>
                            ) : isOutgoing ? (
                              <UIBadge
                                size="xs"
                                color="warning"
                                variant="soft"
                                icon={<ArrowUpRight className="size-3" />}
                              >
                                Outgoing
                              </UIBadge>
                            ) : (
                              <UIBadge size="xs" variant="outline">
                                Transfer
                              </UIBadge>
                            )}
                          </UITableCell>
                        )}

                        {/* 3. Route */}
                        <UITableCell className="py-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <BranchBadge branch={slip.fromBranchId} />
                            <ArrowRight className="size-3 text-text-muted shrink-0" />
                            <BranchBadge branch={slip.toBranchId} />
                          </div>
                        </UITableCell>

                        {/* 4. Prepared By & Carrier */}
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

                        {/* 5. Denominations */}
                        <UITableCell align="center" className="whitespace-nowrap py-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-surface-alt border border-border/70 text-text">
                            <Banknote className="size-3 text-text-muted" />
                            <span>{noteCount} notes</span>
                          </span>
                        </UITableCell>

                        {/* 6. Transfer Amount */}
                        <UITableCell
                          align="right"
                          className="whitespace-nowrap font-mono tabular-nums text-xs py-2"
                        >
                          <span className="font-bold text-xs sm:text-sm text-primary">
                            {formatCurrency(slip.amount || 0)}
                          </span>
                        </UITableCell>

                        {/* 7. Status */}
                        <UITableCell align="center" className="whitespace-nowrap py-2">
                          <div className="inline-flex flex-col items-center gap-0.5 max-w-[165px]">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase border tracking-wider",
                                isReceived
                                  ? "bg-primary-soft text-primary border-primary/30"
                                  : isRejected || isCancelled
                                    ? "bg-error-soft text-error border-error/30"
                                    : "bg-warning-soft text-warning border-warning/30",
                              )}
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  isReceived
                                    ? "bg-primary"
                                    : isRejected || isCancelled
                                      ? "bg-error"
                                      : "bg-warning",
                                )}
                              />
                              <span>
                                {isPrepared
                                  ? "IN TRANSIT"
                                  : slip.status}
                              </span>
                            </span>
                            {(isRejected || isCancelled) &&
                              (slip.rejectionReason || slip.cancellationReason) && (
                                <span
                                  className="text-[10.5px] text-error truncate max-w-[160px]"
                                  title={
                                    slip.rejectionReason ||
                                    slip.cancellationReason
                                  }
                                >
                                  {slip.rejectionReason ||
                                    slip.cancellationReason}
                                </span>
                              )}
                          </div>
                        </UITableCell>

                        {/* 8. Actions */}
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
                                onClick={() => handleViewDetails?.(slip)}
                              >
                                View Slip Dialog
                              </UIDropdownItem>
                              <UIDropdownItem
                                icon={<ExternalLink className="size-4 text-text-muted shrink-0" />}
                                onClick={() => handleOpenDetailsPage?.(slip._id)}
                              >
                                Open Details Page
                              </UIDropdownItem>
                              <UIDropdownItem
                                icon={<Printer className="size-4 text-text-muted shrink-0" />}
                                onClick={() => printCashTransferSlip(slip)}
                              >
                                Print Cash Slip
                              </UIDropdownItem>

                              {(canConfirmOrReject || canCancel) && (
                                <UIDropdownDivider />
                              )}

                              {canConfirmOrReject && (
                                <>
                                  <UIDropdownItem
                                    icon={
                                      <CheckCircle2 className="size-4 text-primary shrink-0" />
                                    }
                                    onClick={() => handleOpenConfirmModal?.(slip)}
                                  >
                                    Confirm Receipt
                                  </UIDropdownItem>
                                  <UIDropdownItem
                                    destructive
                                    icon={<XCircle className="size-4 text-error shrink-0" />}
                                    onClick={() => handleOpenRejectModal?.(slip)}
                                  >
                                    Reject Slip
                                  </UIDropdownItem>
                                </>
                              )}

                              {canCancel && (
                                <UIDropdownItem
                                  destructive
                                  icon={<XCircle className="size-4 text-error shrink-0" />}
                                  onClick={() => handleOpenCancelModal?.(slip)}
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

export default CashTransferSlipsDesktopPage;
