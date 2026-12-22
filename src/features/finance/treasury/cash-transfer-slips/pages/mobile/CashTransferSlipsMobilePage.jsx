import { FiPlus, FiSearch, FiChevronRight } from "react-icons/fi";
import { ArrowRight } from "lucide-react";
import { AppText, AppEmptyState } from "@/components";
import { BranchFilterSelect, BranchBadge } from "@/components/shared";
import { PermissionGate, UIButton } from "@/components/ui";
import { usePermission } from "@/hooks";
import { formatCurrency, formatISTDate } from "@/utils";
import { extractEntityId } from "@/features/employees/constants/employee.constant";

const getStatusColor = (status) => {
  switch (status) {
    case "PREPARED":
      return "text-warning bg-warning-soft border-warning/20";
    case "RECEIVED":
      return "text-success bg-success-soft border-success/20";
    case "REJECTED":
    case "CANCELLED":
      return "text-error bg-error-soft border-error/20";
    default:
      return "text-text-muted bg-surface-alt border-border";
  }
};

export const CashTransferSlipsMobilePage = ({
  cashTransferSlips = [],
  searchParams = {},
  isLoading = false,
  hasMore = false,
  onLoadMore,
  handleSearchChange,
  handleFilterChange,
  handleViewDetails,
  handleOpenConfirmModal,
  handleOpenRejectModal,
  handleOpenCancelModal,
  handleCreateNew,
  isBusinessLevel = false,
  currentBranchId = "",
  selectedBranchId = "all",
  setSelectedBranchId,
}) => {
  const { can } = usePermission();
  const canUpdateSlip = can("cash-transfer-slip:update");

  return (
    <div className="h-full flex flex-col bg-surface-alt">
      <div className="flex-none px-4 py-4 bg-surface border-b border-border shadow-sm z-10 space-y-3">
        <div className="flex items-center justify-between">
          <AppText variant="h6" className="font-bold text-text">
            Cash Transfer Slips
          </AppText>
          <PermissionGate permission="cash-transfer-slip:create">
            <button
              type="button"
              onClick={handleCreateNew}
              className="w-8 h-8 flex items-center justify-center bg-primary text-primary-contrast rounded-full shadow-md"
              title="Send Cash Slip"
            >
              <FiPlus size={20} />
            </button>
          </PermissionGate>
        </div>

        {isBusinessLevel && (
          <BranchFilterSelect
            value={selectedBranchId}
            onChange={setSelectedBranchId}
            placeholder="All Branches"
            className="w-full"
          />
        )}

        <div className="relative">
          <FiSearch
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            size={16}
          />
          <input
            type="text"
            placeholder="Search slip #, seal ref, carrier..."
            value={searchParams.search || ""}
            onChange={(e) => handleSearchChange?.(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-surface-alt border border-border rounded-xl text-[14px] text-text outline-none focus:border-primary transition"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={searchParams.direction || "all"}
            onChange={(e) => handleFilterChange?.("direction", e.target.value)}
            className="px-2.5 py-2 bg-surface-alt border border-border rounded-xl text-xs text-text"
          >
            <option value="all">All Directions</option>
            <option value="incoming">Incoming</option>
            <option value="outgoing">Outgoing</option>
          </select>
          <select
            value={searchParams.status || "all"}
            onChange={(e) => handleFilterChange?.("status", e.target.value)}
            className="px-2.5 py-2 bg-surface-alt border border-border rounded-xl text-xs text-text"
          >
            <option value="all">All Statuses</option>
            <option value="PREPARED">In Transit</option>
            <option value="RECEIVED">Received</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 flex flex-col gap-3">
        {isLoading && cashTransferSlips.length === 0 ? (
          <div className="flex items-center justify-center p-10">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : cashTransferSlips.length === 0 ? (
          <div className="bg-surface rounded-xl p-6 shadow-sm border border-border mt-4">
            <AppEmptyState
              title="No cash transfer slips"
              description="Seal frozen vault cash to transfer to another branch."
              actionLabel="Send Cash Slip"
              onAction={handleCreateNew}
            />
          </div>
        ) : (
          <>
            {cashTransferSlips.map((slip) => {
              const isPrepared = slip.status === "PREPARED";
              const isRejected = slip.status === "REJECTED";
              const isCancelled = slip.status === "CANCELLED";
              const fromId = extractEntityId(slip.fromBranchId);
              const toId = extractEntityId(slip.toBranchId);

              const canConfirmOrReject =
                isPrepared &&
                canUpdateSlip &&
                (isBusinessLevel || String(toId) === String(currentBranchId));
              const canCancel =
                isPrepared &&
                canUpdateSlip &&
                (isBusinessLevel || String(fromId) === String(currentBranchId));

              return (
                <div
                  key={slip._id}
                  onClick={() => handleViewDetails?.(slip)}
                  className="bg-surface rounded-xl p-4 shadow-sm border border-border flex flex-col gap-3 active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <AppText variant="subtitle2" className="font-bold font-mono text-text">
                        {slip.slipNumber}
                      </AppText>
                      <AppText variant="body2" className="text-[12px] text-text-muted mt-0.5">
                        {formatISTDate(slip.slipDate || slip.createdAt)}
                      </AppText>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 border rounded-full text-[10px] font-bold uppercase tracking-wider ${getStatusColor(slip.status)}`}
                    >
                      {slip.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap py-1">
                    <BranchBadge branch={slip.fromBranchId} />
                    <ArrowRight className="size-3 text-text-muted" />
                    <BranchBadge branch={slip.toBranchId} />
                  </div>

                  <div className="flex items-center justify-between py-2 border-y border-border/50">
                    <div>
                      <p className="text-[11px] text-text-muted">Slip Amount</p>
                      <p className="text-[15px] font-bold font-mono text-primary mt-0.5">
                        {formatCurrency(slip.amount || 0)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-text-muted">Carrier / Seal</p>
                      <p className="text-[12px] font-mono text-text mt-0.5">
                        {slip.bagSealReference || slip.carrierName || "Direct"}
                      </p>
                    </div>
                  </div>

                  {(isRejected || isCancelled) && (
                    <div className="text-[11px] text-error bg-error-soft/70 border border-error/25 rounded-lg px-2.5 py-1.5">
                      <strong>{isRejected ? "Rejected:" : "Cancelled:"}</strong>{" "}
                      {slip.rejectionReason ||
                        slip.cancellationReason ||
                        "Returned to sender frozen vault"}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      {canConfirmOrReject && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenConfirmModal?.(slip)}
                            className="px-3 py-1.5 bg-primary text-primary-contrast text-[12px] font-medium rounded-lg"
                          >
                            Confirm Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenRejectModal?.(slip)}
                            className="px-3 py-1.5 bg-error-soft text-error text-[12px] font-medium rounded-lg"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {canCancel && !canConfirmOrReject && (
                        <button
                          type="button"
                          onClick={() => handleOpenCancelModal?.(slip)}
                          className="px-3 py-1.5 bg-error-soft text-error text-[12px] font-medium rounded-lg"
                        >
                          Cancel Slip
                        </button>
                      )}
                    </div>
                    <FiChevronRight className="text-text-muted ml-auto" size={18} />
                  </div>
                </div>
              );
            })}

            {hasMore && (
              <UIButton
                variant="outline"
                size="sm"
                onClick={onLoadMore}
                isLoading={isLoading}
                className="w-full"
              >
                Load More Slips
              </UIButton>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default CashTransferSlipsMobilePage;
