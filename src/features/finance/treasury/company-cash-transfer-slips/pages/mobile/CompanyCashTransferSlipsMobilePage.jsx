import { FiPlus, FiSearch, FiChevronRight } from "react-icons/fi";
import { ArrowRight, Building2 } from "lucide-react";
import { AppText, AppEmptyState } from "@/components";
import { BranchBadge } from "@/components/shared";
import { PermissionGate, UIButton } from "@/components/ui";
import { usePermission } from "@/hooks";
import { formatCurrency, formatISTDate } from "@/utils";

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

export const CompanyCashTransferSlipsMobilePage = ({
  slips = [],
  isLoading = false,
  hasMore = false,
  onLoadMore,
  branchName = "Active Branch",
  searchQuery = "",
  onSearchChange,
  statusFilter = "all",
  onStatusChange,
  onOpenCreate,
  onViewSlip,
  onCancelSlip,
}) => {
  const { can } = usePermission();
  const canUpdateSlip = can("company-cash-transfer:update");

  return (
    <div className="h-full flex flex-col bg-surface-alt">
      <div className="flex-none px-4 py-4 bg-surface border-b border-border shadow-sm z-10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <AppText variant="h6" className="font-bold text-text truncate">
              Send Cash to Company HQ
            </AppText>
            <p className="text-[11px] text-text-muted truncate">{branchName}</p>
          </div>
          <PermissionGate permission="company-cash-transfer:create">
            <button
              type="button"
              onClick={onOpenCreate}
              className="w-8 h-8 flex items-center justify-center bg-primary text-primary-contrast rounded-full shadow-md shrink-0"
              title="Send Cash to Company"
            >
              <FiPlus size={20} />
            </button>
          </PermissionGate>
        </div>

        <div className="relative">
          <FiSearch
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            size={16}
          />
          <input
            type="text"
            placeholder="Search slip #, seal ref, carrier..."
            value={searchQuery || ""}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-surface-alt border border-border rounded-xl text-[14px] text-text outline-none focus:border-primary transition"
          />
        </div>

        <select
          value={statusFilter || "all"}
          onChange={(e) => onStatusChange?.(e.target.value)}
          className="w-full px-2.5 py-2 bg-surface-alt border border-border rounded-xl text-xs text-text"
        >
          <option value="all">All Statuses</option>
          <option value="PREPARED">In Transit to HQ</option>
          <option value="RECEIVED">Received at HQ</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <div className="flex-1 overflow-auto p-4 flex flex-col gap-3">
        {isLoading && slips.length === 0 ? (
          <div className="flex items-center justify-center p-10">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : slips.length === 0 ? (
          <div className="bg-surface rounded-xl p-6 shadow-sm border border-border mt-4">
            <AppEmptyState
              title="No company cash transfer slips"
              description="Seal frozen vault cash to transfer to the Company HQ cash pool."
              actionLabel="Send Cash to HQ"
              onAction={onOpenCreate}
            />
          </div>
        ) : (
          <>
            {slips.map((slip) => {
              const isPrepared = slip.status === "PREPARED";
              const isRejected = slip.status === "REJECTED";
              const isCancelled = slip.status === "CANCELLED";
              const canCancel = isPrepared && canUpdateSlip;

              return (
                <div
                  key={slip._id}
                  onClick={() => onViewSlip?.(slip)}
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
                      {slip.status === "PREPARED" ? "IN TRANSIT" : slip.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap py-1">
                    <BranchBadge branch={slip.fromBranchId} />
                    <ArrowRight className="size-3 text-text-muted" />
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-alt text-text border border-border">
                      <Building2 className="size-3 text-primary" />
                      <span>Company HQ</span>
                    </span>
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
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => onCancelSlip?.(slip)}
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

export default CompanyCashTransferSlipsMobilePage;
