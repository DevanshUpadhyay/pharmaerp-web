import React from "react";
import {
  Wallet,
  Landmark,
  CheckCircle2,
  AlertTriangle,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { UIInput } from "@/components/ui";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import {
  EXPENSE_PAYMENT_SOURCE_TYPE,
  EXPENSE_CASH_PARTITION,
  EXPENSE_BANK_PAYMENT_MODES,
} from "../constants/expense.constant";
import { CashDenominationPicker } from "./CashDenominationPicker";
import { CompanyCashDenominationPicker } from "../../treasury/cash-management/company-cash/components/CompanyCashDenominationPicker";
import {
  buildDenominationPayload,
  COMPANY_CASH_DENOMINATIONS,
} from "../../treasury/cash-management/company-cash/constants/companyCash.constant";

export const ExpensePaymentSourcePicker = ({
  paymentSources = null,
  sourcesError = "",
  amount = 0,
  value = {},
  onChange,
  isBusinessLevel = false,
  disabled = false,
  loading = false,
  allowDirectRunningCash = false,
}) => {
  const sourceType = value.sourceType || EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER;
  const cashPartition = value.cashPartition || EXPENSE_CASH_PARTITION.RUNNING;
  const paymentMode = value.paymentMode || (sourceType === "CASH_COUNTER" ? "CASH" : "BANK_TRANSFER");
  const bankAccountId = value.bankAccountId || "";
  const denominations = value.denominations || [];

  const cashCounter = paymentSources?.cashCounter || null;
  const companyCash = paymentSources?.companyCash || null;
  const allowCompanyCash = Boolean(isBusinessLevel && paymentSources?.allowCompanyCash);
  const bankAccounts = paymentSources?.bankAccounts || [];
  const allowFrozenVault = Boolean(isBusinessLevel && paymentSources?.allowFrozenVault);
  const activeSession = cashCounter?.activeSession || null;
  const isShiftOpen = Boolean(activeSession?.canPayFromRunningCash);
  const canPayRunning = allowDirectRunningCash
    ? Boolean(
        cashCounter &&
          (activeSession?.canPayDirectRunningCash ??
            (!activeSession?.isClosingInProgress && cashCounter?.isInitialized !== false))
      )
    : isShiftOpen;

  const availableDenoms =
    cashPartition === EXPENSE_CASH_PARTITION.FROZEN
      ? cashCounter?.frozenDenominations || []
      : cashCounter?.runningDenominations || [];

  const update = (patch) => onChange?.({ ...value, ...patch });

  const handleSelectSource = (nextSource) => {
    if (nextSource === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH) {
      update({
        sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH,
        cashPartition: null,
        paymentMode: "CASH",
        bankAccountId: "",
        denominations: [],
      });
    } else if (nextSource === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER) {
      update({
        sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER,
        cashPartition: allowFrozenVault && !canPayRunning ? "frozen" : "running",
        paymentMode: "CASH",
        bankAccountId: "",
        branchId: cashCounter?.branchId || value.branchId || null,
      });
    } else {
      const preferredBank = bankAccounts.find((b) => b.isPrimary) || bankAccounts[0];
      update({
        sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT,
        cashPartition: null,
        paymentMode: paymentMode === "CASH" ? "BANK_TRANSFER" : paymentMode,
        bankAccountId: bankAccountId || preferredBank?._id || "",
        denominations: [],
      });
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface-alt/40 p-4 text-xs text-text-muted">
        Loading store Cash Counter & company Bank Accounts...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Primary Source Tabs: Company Cash (Business HQ only) / Cash Counter / Bank Account */}
      <div className={cn("grid grid-cols-1 gap-2.5", allowCompanyCash ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {allowCompanyCash && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelectSource(EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH)}
            className={cn(
              "text-left rounded-xl border p-3 transition-all flex items-start gap-3 cursor-pointer",
              sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH
                ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
                : "border-border bg-surface hover:bg-surface-alt/60"
            )}
          >
            <div className="size-9 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 text-primary">
              <Wallet className="size-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-text">Company Cash (HQ)</div>
              <div className="text-[11px] text-text-muted mt-0.5 truncate">
                {companyCash?.isInitialized
                  ? `Available: ${formatCurrency(companyCash.totalBalance || 0)}`
                  : "Not initialized yet"}
              </div>
            </div>
            {sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH && (
              <CheckCircle2 className="size-4 text-primary shrink-0" />
            )}
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => handleSelectSource(EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER)}
          className={cn(
            "text-left rounded-xl border p-3 transition-all flex items-start gap-3 cursor-pointer",
            sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
              ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
              : "border-border bg-surface hover:bg-surface-alt/60"
          )}
        >
          <div className="size-9 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 text-primary">
            <Wallet className="size-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-text">Cash Counter (Drawer)</div>
            <div className="text-[11px] text-text-muted mt-0.5 truncate">
              {cashCounter
                ? `Available: ${formatCurrency(cashCounter.runningTotal)}`
                : "Select a store branch to inspect till"}
            </div>
          </div>
          {sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER && (
            <CheckCircle2 className="size-4 text-primary shrink-0" />
          )}
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => handleSelectSource(EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT)}
          className={cn(
            "text-left rounded-xl border p-3 transition-all flex items-start gap-3 cursor-pointer",
            sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT
              ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
              : "border-border bg-surface hover:bg-surface-alt/60"
          )}
        >
          <div className="size-9 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 text-primary">
            <Landmark className="size-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-text">Bank Account</div>
            <div className="text-[11px] text-text-muted mt-0.5 truncate">
              {bankAccounts.length > 0
                ? `${bankAccounts.length} active company bank account(s)`
                : "No active bank accounts configured"}
            </div>
          </div>
          {sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT && (
            <CheckCircle2 className="size-4 text-primary shrink-0" />
          )}
        </button>
      </div>

      {/* COMPANY CASH (HQ SINGLE POOL) PANEL */}
      {sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH && allowCompanyCash && (
        <div className="space-y-3">
          {!companyCash?.isInitialized ? (
            <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning flex items-start gap-2">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>
                Company Cash vault is not initialized yet. Open Company Cash to initialize it, or pay via Bank Account.
              </span>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-success/20 bg-success-soft p-2.5 text-xs text-success flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>
                  Company Cash HQ Pool · Available:{" "}
                  <strong className="font-mono">{formatCurrency(companyCash.totalBalance || 0)}</strong>{" "}
                  · Single pool, no shift required.
                </span>
              </div>
              <CompanyCashDenominationPicker
                qtyMap={Object.fromEntries(
                  COMPANY_CASH_DENOMINATIONS.map((d) => [
                    d,
                    Number((denominations || []).find((r) => Number(r.denomination) === d)?.quantity || 0),
                  ])
                )}
                availableMap={Object.fromEntries(
                  COMPANY_CASH_DENOMINATIONS.map((d) => [
                    d,
                    Number(
                      (companyCash.denominations || []).find((r) => Number(r.denomination) === d)
                        ?.quantity || 0
                    ),
                  ])
                )}
                targetAmount={amount}
                onChange={(nextMap) => update({ denominations: buildDenominationPayload(nextMap) })}
                disabled={disabled}
                compact
              />
            </>
          )}
        </div>
      )}

      {/* CASH COUNTER PANEL */}
      {sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER && (
        <div className="space-y-3">
          {/* Business-only Partition Selector: Running Drawer vs Frozen Vault */}
          {allowFrozenVault && cashCounter && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => update({ cashPartition: "running", denominations: [] })}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
                  cashPartition === "running"
                    ? "bg-primary text-primary-contrast border-primary"
                    : "bg-surface text-text border-border hover:bg-surface-alt"
                )}
              >
                Running Drawer ({formatCurrency(cashCounter.runningTotal)})
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => update({ cashPartition: "frozen", denominations: [] })}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
                  cashPartition === "frozen"
                    ? "bg-primary text-primary-contrast border-primary"
                    : "bg-surface text-text border-border hover:bg-surface-alt"
                )}
              >
                <Lock className="size-3" />
                Branch Vault / Frozen ({formatCurrency(cashCounter.frozenTotal || 0)})
              </button>
            </div>
          )}

          {/* Session Health Banner for Running Drawer */}
          {cashPartition === "running" && (
            <>
              {!cashCounter ? (
                <div
                  className={cn(
                    "rounded-xl border p-3 text-xs flex items-start gap-2",
                    sourcesError
                      ? "border-error/30 bg-error-soft text-error"
                      : "border-warning/30 bg-warning-soft text-warning"
                  )}
                >
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      {sourcesError ? "Cash Counter unavailable" : "No store branch cash counter loaded"}
                    </div>
                    <div className="mt-0.5">
                      {sourcesError ||
                        "Active branch Cash Counter is not ready yet. Initialize Branch Cash or pay via Bank Account."}
                    </div>
                  </div>
                </div>
              ) : isShiftOpen ? (
                <div className="rounded-xl border border-success/20 bg-success-soft p-2.5 text-xs text-success flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>
                      Active Shift <strong className="font-mono">{activeSession.shiftNo}</strong> · Day{" "}
                      <strong className="font-mono">{activeSession.businessDayNo}</strong> is open.{" "}
                      {allowDirectRunningCash
                        ? "Salary cash posts directly to Branch Cash Ledger."
                        : "Cash expense will reconcile cleanly in shift closing."}
                    </span>
                  </div>
                </div>
              ) : allowDirectRunningCash && canPayRunning ? (
                <div className="rounded-xl border border-info/25 bg-info-soft p-2.5 text-xs text-info flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>
                      Direct Branch Cash Payout · Drawer:{" "}
                      <strong className="font-mono">{formatCurrency(cashCounter.runningTotal)}</strong> ·
                      Posts directly to Ledger without waiting for shift or business day close.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-error/25 bg-error-soft p-3 text-xs text-error flex items-start gap-2">
                  <ShieldAlert className="size-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Cash Counter unavailable right now</div>
                    <div className="mt-0.5">{activeSession?.blockReason}</div>
                  </div>
                </div>
              )}
            </>
          )}

          {cashCounter && (
            <CashDenominationPicker
              targetAmount={amount}
              availableDenominations={availableDenoms}
              availableBalance={
                cashPartition === EXPENSE_CASH_PARTITION.FROZEN
                  ? cashCounter?.frozenTotal || 0
                  : cashCounter?.runningTotal || 0
              }
              partitionLabel={
                cashPartition === EXPENSE_CASH_PARTITION.FROZEN
                  ? "Frozen Vault"
                  : "Running Drawer"
              }
              value={denominations}
              onChange={(rows) => update({ denominations: rows })}
              disabled={disabled || (cashPartition === "running" && !canPayRunning)}
            />
          )}
        </div>
      )}

      {/* BANK ACCOUNT PANEL */}
      {sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT && (
        <div className="space-y-3 rounded-xl border border-border bg-surface-alt/40 p-3">
          {bankAccounts.length === 0 ? (
            <div className="text-xs text-warning flex items-center gap-2 py-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>No active bank accounts found for this company. Ask an admin to add one in Bank Accounts.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {bankAccounts.map((acct) => {
                const selected = String(bankAccountId) === String(acct._id);
                return (
                  <button
                    key={acct._id}
                    type="button"
                    disabled={disabled}
                    onClick={() => update({ bankAccountId: acct._id })}
                    className={cn(
                      "text-left rounded-lg border p-2.5 transition-all cursor-pointer",
                      selected
                        ? "border-primary bg-surface ring-1 ring-primary/30"
                        : "border-border bg-surface hover:bg-surface-alt"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-text truncate">{acct.accountName}</span>
                      {acct.isPrimary && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary-soft text-primary border border-primary/20">
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-text-muted mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate">
                        {acct.bankName} · <span className="font-mono">{acct.maskedAccountNumber}</span>
                      </span>
                      {acct.balance !== undefined && (
                        <span className="font-mono font-semibold text-text shrink-0">
                          {formatCurrency(acct.balance)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Payment Mode Chips */}
          <div>
            <div className="text-[11px] font-semibold text-text-muted mb-1.5">Payment Mode</div>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_BANK_PAYMENT_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => update({ paymentMode: m.value })}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer",
                    paymentMode === m.value
                      ? "bg-primary text-primary-contrast border-primary"
                      : "bg-surface text-text border-border hover:bg-surface-alt"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reference / Cheque inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <UIInput
              label="UTR / Transaction Ref #"
              placeholder="e.g. UTR123456789"
              value={value.referenceNumber || ""}
              onChange={(e) => update({ referenceNumber: e.target.value })}
              disabled={disabled}
              size="sm"
            />
            {paymentMode === "CHEQUE" ? (
              <UIInput
                label="Cheque Number"
                placeholder="6-digit cheque no."
                value={value.chequeNumber || ""}
                onChange={(e) => update({ chequeNumber: e.target.value })}
                disabled={disabled}
                size="sm"
              />
            ) : (
              <UIInput
                label="Payment Note"
                placeholder="Optional note..."
                value={value.note || ""}
                onChange={(e) => update({ note: e.target.value })}
                disabled={disabled}
                size="sm"
              />
            )}
          </div>
          {paymentMode === "CHEQUE" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <UIInput
                type="date"
                label="Cheque Date"
                value={value.chequeDate ? String(value.chequeDate).slice(0, 10) : ""}
                onChange={(e) => update({ chequeDate: e.target.value })}
                disabled={disabled}
                size="sm"
              />
              <UIInput
                label="Payment Note"
                placeholder="Optional note..."
                value={value.note || ""}
                onChange={(e) => update({ note: e.target.value })}
                disabled={disabled}
                size="sm"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ExpensePaymentSourcePicker;
