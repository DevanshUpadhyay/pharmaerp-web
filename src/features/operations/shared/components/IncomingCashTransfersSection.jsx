import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  Clock,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { UIBadge } from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency, formatISTDateTime } from "@/utils";

const formatActor = (u, fallback = "Staff") => {
  if (!u) return fallback;
  if (typeof u === "string") return u;
  return u.fullName || u.name || u.email || fallback;
};

export const IncomingCashTransfersSection = ({
  title = "Incoming Branch Cash Transfers",
  subtitle = "Frozen-to-Running cash slips received into this shift counter drawer",
  receivedSlips = [],
  totalAmount = 0,
  totalCount = 0,
  pendingSlips = [],
  pendingAmount = 0,
  pendingCount = 0,
  showShiftColumn = false,
  showPendingBanner = false,
  emptyMessage = "No incoming branch cash transfer slips received yet.",
  compact = false,
}) => {
  const safeReceivedSlips = Array.isArray(receivedSlips) ? receivedSlips : [];
  const safePendingSlips = Array.isArray(pendingSlips) ? pendingSlips : [];
  const resolvedCount = Number(totalCount) || safeReceivedSlips.length;
  const resolvedTotal = Number(totalAmount) || 0;
  const resolvedPendingCount = Number(pendingCount) || safePendingSlips.length;
  const resolvedPendingTotal = Number(pendingAmount) || 0;

  return (
    <div
      className={`bg-surface rounded-xl border border-border/80 ${
        compact ? "p-3 space-y-2.5" : "p-4 space-y-3"
      } shadow-xs`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/60">
        <div className="flex items-center gap-2 min-w-0">
          <div className="size-7 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <ArrowLeftRight className="size-3.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-text leading-tight">
              {title}
            </h3>
            <p className="text-[10.5px] text-text-muted leading-tight mt-0.5 truncate">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {showPendingBanner && resolvedPendingCount > 0 && (
            <Link
              to={`${ROUTES.CASH_TRANSFER_SLIPS}?direction=incoming&status=PREPARED`}
              className="inline-flex items-center gap-1 rounded-full bg-warning-soft border border-warning/30 px-2.5 py-0.5 text-[10px] font-bold text-warning hover:opacity-85 transition"
              title="View waiting incoming cash slips"
            >
              <Clock className="size-3" />
              <span>
                Waiting: {resolvedPendingCount} ({formatCurrency(resolvedPendingTotal)})
              </span>
              <ExternalLink className="size-2.5" />
            </Link>
          )}
          <UIBadge
            variant="soft"
            color={resolvedTotal > 0 ? "success" : "info"}
            className="text-[10px] font-bold font-mono"
          >
            Received: +{formatCurrency(resolvedTotal)} · {resolvedCount}{" "}
            {resolvedCount === 1 ? "slip" : "slips"}
          </UIBadge>
        </div>
      </div>

      {/* Summary 3-Card Mini Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded-lg border border-primary/20 bg-primary-soft/50 p-2.5">
          <div className="text-[10px] uppercase font-bold text-primary">
            Cash Received in Drawer
          </div>
          <div className="text-sm font-bold font-mono text-text mt-0.5 tabular-nums">
            +{formatCurrency(resolvedTotal)}
          </div>
          <div className="text-[10px] text-text-muted mt-0.5">
            Credited to running counter
          </div>
        </div>

        <div className="rounded-lg border border-border/70 bg-surface-alt/40 p-2.5">
          <div className="text-[10px] uppercase font-bold text-text-muted">
            Slips Settled
          </div>
          <div className="text-sm font-bold font-mono text-text mt-0.5 tabular-nums">
            {resolvedCount} {resolvedCount === 1 ? "Slip" : "Slips"}
          </div>
          <div className="text-[10px] text-text-muted mt-0.5">
            Confirmed with exact notes
          </div>
        </div>

        <div
          className={`rounded-lg border p-2.5 ${
            showPendingBanner && resolvedPendingCount > 0
              ? "border-warning/35 bg-warning-soft/50"
              : "border-border/70 bg-surface-alt/40"
          }`}
        >
          <div
            className={`text-[10px] uppercase font-bold ${
              showPendingBanner && resolvedPendingCount > 0
                ? "text-warning"
                : "text-text-muted"
            }`}
          >
            Incoming Waiting in Transit
          </div>
          <div className="text-sm font-bold font-mono text-text mt-0.5 tabular-nums">
            {showPendingBanner
              ? `${resolvedPendingCount} · ${formatCurrency(resolvedPendingTotal)}`
              : "0 · ₹0.00"}
          </div>
          <div className="text-[10px] text-text-muted mt-0.5">
            {showPendingBanner && resolvedPendingCount > 0
              ? "Ready to receive while shift is open"
              : "No unconfirmed incoming slips"}
          </div>
        </div>
      </div>

      {/* Pending Waiting Alert Strip (when active session has awaiting slips) */}
      {showPendingBanner && resolvedPendingCount > 0 && (
        <div className="rounded-lg border border-warning/35 bg-warning-soft/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="size-3.5 text-warning shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-bold text-text">
                {resolvedPendingCount} incoming cash slip
                {resolvedPendingCount > 1 ? "s" : ""} waiting for confirmation:
              </span>{" "}
              <span className="text-text-muted">
                {safePendingSlips
                  .slice(0, 3)
                  .map(
                    (s) =>
                      `${s.slipNumber} (${s.fromBranchId?.name || "Sender"} · ${formatCurrency(s.amount || 0)})`,
                  )
                  .join(", ")}
                {safePendingSlips.length > 3
                  ? ` +${safePendingSlips.length - 3} more`
                  : ""}
              </span>
            </div>
          </div>
          <Link
            to={`${ROUTES.CASH_TRANSFER_SLIPS}?direction=incoming&status=PREPARED`}
            className="text-[11px] font-bold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Receive Now <ExternalLink className="size-3" />
          </Link>
        </div>
      )}

      {/* Received Slips Table */}
      {safeReceivedSlips.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface-alt/60 border-b border-border/60 text-text-muted font-semibold text-[10.5px] uppercase tracking-wider">
                <th className="py-2 px-3">Slip #</th>
                <th className="py-2 px-3">From Branch</th>
                {showShiftColumn && <th className="py-2 px-3">Received Shift</th>}
                <th className="py-2 px-3">Carrier / Seal</th>
                <th className="py-2 px-3">Received At</th>
                <th className="py-2 px-3">Received By</th>
                <th className="py-2 px-3">Cash Tx #</th>
                <th className="py-2 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {safeReceivedSlips.map((slip, idx) => {
                const cashTxNo =
                  slip.receiptCashTransactionId?.transactionNumber || "—";
                const shiftLabel = slip.toShiftId?.shiftNo
                  ? `${slip.toShiftId.shiftNo}${slip.toShiftId.shiftName ? ` · ${slip.toShiftId.shiftName}` : ""}`
                  : "—";

                return (
                  <tr
                    key={slip._id || slip.slipNumber || idx}
                    className="hover:bg-surface-alt/30 transition-colors"
                  >
                    <td className="py-2 px-3 font-mono font-bold whitespace-nowrap">
                      {slip._id ? (
                        <Link
                          to={ROUTES.CASH_TRANSFER_SLIP_DETAILS(slip._id)}
                          className="text-primary hover:underline inline-flex items-center gap-1"
                        >
                          {slip.slipNumber}
                          <ExternalLink className="size-2.5" />
                        </Link>
                      ) : (
                        slip.slipNumber || "—"
                      )}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="font-semibold text-text">
                        {slip.fromBranchId?.name || "Sender Branch"}
                      </span>
                      {slip.fromBranchId?.branchCode && (
                        <span className="ml-1 font-mono text-[10px] text-text-muted">
                          ({slip.fromBranchId.branchCode})
                        </span>
                      )}
                    </td>
                    {showShiftColumn && (
                      <td className="py-2 px-3 font-mono text-[11px] text-text-muted whitespace-nowrap">
                        {shiftLabel}
                      </td>
                    )}
                    <td className="py-2 px-3 text-[11px] text-text-muted">
                      {[
                        slip.carrierName,
                        slip.bagSealReference ? `Seal: ${slip.bagSealReference}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </td>
                    <td className="py-2 px-3 font-mono text-[10.5px] text-text-muted whitespace-nowrap">
                      {slip.receivedAt ? formatISTDateTime(slip.receivedAt) : "—"}
                    </td>
                    <td className="py-2 px-3 text-text whitespace-nowrap">
                      {formatActor(slip.receivedBy)}
                    </td>
                    <td className="py-2 px-3 font-mono text-[10.5px] text-text-muted whitespace-nowrap">
                      {cashTxNo}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-primary whitespace-nowrap">
                      +{formatCurrency(slip.amount || 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="py-3 px-3 rounded-lg bg-surface-alt/30 border border-border/50 text-center text-[11px] text-text-muted flex items-center justify-center gap-1.5">
          <CheckCircle2 className="size-3.5 text-text-muted/70" />
          <span>{emptyMessage}</span>
        </div>
      )}
    </div>
  );
};

export default IncomingCashTransfersSection;
