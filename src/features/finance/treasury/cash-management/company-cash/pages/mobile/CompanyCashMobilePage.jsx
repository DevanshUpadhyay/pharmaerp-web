import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowDownLeft,
  ArrowUpRight,
  Truck,
  RefreshCw,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { UIButton, UIBadge, PermissionGate } from "@/components/ui";
import { CompanyFilterSelect, BranchBadge } from "@/components/shared";
import { ROUTES } from "@/constants";
import { formatCurrency, formatISTDate } from "@/utils";
import { COMPANY_CASH_SOURCE_LABELS } from "../../constants/companyCash.constant";

export const CompanyCashMobilePage = ({
  isInitialized = false,
  totalBalance = 0,
  denominations = [],
  transactions = [],
  txMeta = {},
  incomingSlips = [],
  incomingTotal = 0,
  selectedCompanyId = "all",
  onCompanyChange,
  onRefresh,
  isLoading = false,
  onOpenInit,
  onOpenDeposit,
  onOpenWithdraw,
  onViewTx,
  onViewIncomingSlip,
  onConfirmIncomingSlip,
  onRejectIncomingSlip,
}) => {
  const navigate = useNavigate();
  const [section, setSection] = useState("ledger");

  const totalCredits = Number(txMeta?.summary?.totalCredits) || 0;
  const totalDebits = Number(txMeta?.summary?.totalDebits) || 0;
  const pendingCount = (incomingSlips || []).length;

  return (
    <div className="p-3 space-y-3 pb-20 text-text bg-bg min-h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <CompanyFilterSelect
            value={selectedCompanyId}
            onChange={onCompanyChange}
            size="md"
          />
        </div>
        <UIButton
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          startIcon={<RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />}
        >
          Refresh
        </UIButton>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted inline-flex items-center gap-1.5">
            <Wallet className="size-3.5 text-primary" />
            Company Cash Pool (HQ)
          </span>
          <UIBadge variant="dot" color={isInitialized ? "success" : "warning"} size="xs">
            {isInitialized ? "Single Unified Pool" : "Uninitialized"}
          </UIBadge>
        </div>

        <div className="text-2xl font-black font-mono text-primary">
          {formatCurrency(totalBalance)}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/60 text-xs">
          <div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <ArrowDownLeft className="size-3 text-success" /> Inward
            </div>
            <div className="font-mono font-bold text-success mt-0.5">
              {formatCurrency(totalCredits)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <ArrowUpRight className="size-3 text-error" /> Outward
            </div>
            <div className="font-mono font-bold text-error mt-0.5">
              {formatCurrency(totalDebits)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-text-muted flex items-center gap-1">
              <Truck className="size-3 text-warning" /> Incoming
            </div>
            <div className="font-mono font-bold text-warning mt-0.5">
              {formatCurrency(incomingTotal)}
            </div>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          {isInitialized ? (
            <PermissionGate permission="company-cash:update">
              <UIButton
                size="sm"
                variant="primary"
                className="flex-1"
                onClick={onOpenDeposit}
                startIcon={<ArrowDownToLine className="size-3.5" />}
              >
                Deposit
              </UIButton>
              <UIButton
                size="sm"
                variant="outline"
                className="flex-1 text-error border-error/30"
                onClick={onOpenWithdraw}
                startIcon={<ArrowUpFromLine className="size-3.5" />}
              >
                Withdraw
              </UIButton>
            </PermissionGate>
          ) : (
            <PermissionGate permission="company-cash:update">
              <UIButton
                size="sm"
                variant="primary"
                className="w-full"
                onClick={onOpenInit}
                startIcon={<Wallet className="size-3.5" />}
              >
                Initialize Company Cash
              </UIButton>
            </PermissionGate>
          )}
        </div>
      </div>

      {pendingCount > 0 && (
        <UIButton
          variant="outline"
          className="w-full justify-between"
          onClick={() => setSection("incoming")}
        >
          <span className="inline-flex items-center gap-2">
            <Truck className="size-4 text-warning" />
            Incoming Cash Slips to Receive
          </span>
          <UIBadge color="warning" variant="soft" size="xs">
            {pendingCount} pending
          </UIBadge>
        </UIButton>
      )}

      {isInitialized && (
        <div className="grid grid-cols-3 gap-2">
          <UIButton variant="outline" size="xs" onClick={() => navigate(ROUTES.SALARIES)}>
            Salaries
          </UIButton>
          <UIButton variant="outline" size="xs" onClick={() => navigate(ROUTES.EXPENSES)}>
            Expenses
          </UIButton>
          <UIButton variant="outline" size="xs" onClick={() => navigate(ROUTES.PURCHASES)}>
            Purchases
          </UIButton>
        </div>
      )}

      <div className="flex items-center gap-1 bg-surface-alt p-1 rounded-xl border border-border">
        {[
          { id: "ledger", label: `Ledger (${transactions.length})` },
          { id: "incoming", label: `Incoming (${pendingCount})` },
          { id: "notes", label: "Notes" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition ${
              section === tab.id ? "bg-surface text-primary shadow-2xs" : "text-text-muted"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {section === "incoming" ? (
        <div className="space-y-2">
          {pendingCount === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-5 text-center text-xs text-text-muted">
              No incoming branch cash slips awaiting HQ receipt.
            </div>
          ) : (
            incomingSlips.map((slip) => (
              <div
                key={slip._id}
                onClick={() => onViewIncomingSlip?.(slip)}
                className="rounded-xl border border-border bg-surface p-3 space-y-2.5 shadow-2xs"
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-text">{slip.slipNumber}</div>
                    <div className="text-[11px] text-text-muted">
                      {formatISTDate(slip.slipDate || slip.createdAt)}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-primary">
                    {formatCurrency(slip.amount || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <BranchBadge branch={slip.fromBranchId} />
                  <span className="font-mono text-text-muted truncate">
                    {slip.bagSealReference || slip.carrierName || "In Transit"}
                  </span>
                </div>
                <PermissionGate permission="company-cash-transfer:update">
                  <div
                    className="flex gap-2 pt-2 border-t border-border/50"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <UIButton
                      size="xs"
                      variant="primary"
                      className="flex-1"
                      startIcon={<CheckCircle2 className="size-3.5" />}
                      onClick={() => onConfirmIncomingSlip?.(slip)}
                    >
                      Receive into HQ
                    </UIButton>
                    <UIButton
                      size="xs"
                      variant="outline"
                      className="text-error border-error/30"
                      startIcon={<XCircle className="size-3.5" />}
                      onClick={() => onRejectIncomingSlip?.(slip)}
                    >
                      Reject
                    </UIButton>
                  </div>
                </PermissionGate>
              </div>
            ))
          )}
        </div>
      ) : section === "notes" ? (
        <div className="rounded-xl border border-border bg-surface divide-y divide-border/50">
          {(denominations || []).map((d) => (
            <div
              key={d.denomination}
              className="px-3.5 py-2.5 flex items-center justify-between text-xs"
            >
              <span className="font-bold font-mono">₹ {d.denomination}</span>
              <span className="text-text-muted font-mono">{d.quantity || 0} pcs</span>
              <span className="font-mono font-bold text-primary">
                {formatCurrency((Number(d.denomination) || 0) * (Number(d.quantity) || 0))}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {transactions.map((tx) => {
            const isCredit = tx.direction === "CREDIT";
            return (
              <div
                key={tx._id}
                onClick={() => onViewTx?.(tx)}
                className="rounded-xl border border-border bg-surface p-3 space-y-1.5 shadow-2xs"
              >
                <div className="flex justify-between items-center">
                  <span className="font-mono text-xs font-bold">{tx.transactionNumber}</span>
                  <span
                    className={`font-mono text-xs font-bold ${
                      isCredit ? "text-success" : "text-error"
                    }`}
                  >
                    {isCredit ? "+" : "-"}
                    {formatCurrency(tx.amount)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px] text-text-muted">
                  <span>{COMPANY_CASH_SOURCE_LABELS[tx.sourceType] || tx.sourceType}</span>
                  <span>{formatISTDate(tx.transactionDate)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CompanyCashMobilePage;
