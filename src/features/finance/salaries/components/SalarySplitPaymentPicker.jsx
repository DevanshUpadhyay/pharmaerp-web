import {
  Wallet,
  Landmark,
  Split,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Percent,
} from "lucide-react";
import { UIInput, UIButton, UIBadge } from "@/components/ui";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import {
  EXPENSE_CASH_PARTITION,
  EXPENSE_BANK_PAYMENT_MODES,
  round2,
} from "../../expenses/constants/expense.constant";
import { SalaryCashDenominationPicker } from "./SalaryCashDenominationPicker";
import { CompanyCashDenominationPicker } from "../../treasury/cash-management/company-cash/components/CompanyCashDenominationPicker";
import {
  buildDenominationPayload,
  COMPANY_CASH_DENOMINATIONS,
} from "../../treasury/cash-management/company-cash/constants/companyCash.constant";
import {
  SALARY_PAYMENT_SPLIT_MODE,
  computeSplitAmounts,
} from "../constants/salary.constant";

const maskAcct = (acct = "") => {
  const s = String(acct || "").trim();
  if (!s) return "";
  return s.length > 4 ? `•••• ${s.slice(-4)}` : s;
};

export const SalarySplitPaymentPicker = ({
  paymentSources = null,
  sourcesError = "",
  loading = false,
  isBusinessLevel = false,
  netPayable = 0,
  employee = null,
  paymentSplitMode = SALARY_PAYMENT_SPLIT_MODE.CASH,
  onSplitModeChange,
  cashPayment = {},
  onCashPaymentChange,
  bankPayment = {},
  onBankPaymentChange,
  disabled = false,
}) => {
  const cashCounter = paymentSources?.cashCounter || null;
  const companyCash = paymentSources?.companyCash || null;
  const bankAccounts = paymentSources?.bankAccounts || [];
  const activeSession = cashCounter?.activeSession || null;
  const isShiftOpen = Boolean(activeSession?.canPayFromRunningCash);
  const canPayDirect = Boolean(
    cashCounter &&
      (activeSession?.canPayDirectRunningCash ??
        (!activeSession?.isClosingInProgress && cashCounter?.isInitialized !== false))
  );

  const isSplit = paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT;
  const isCashSelected =
    paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH ||
    paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.CASH;
  const showCompanyCash = isBusinessLevel && (isCashSelected || isSplit);
  const showCash = !isBusinessLevel && (paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.CASH || isSplit);
  const showBank = paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.BANK || isSplit;

  const cashTarget = isCashSelected ? round2(netPayable) : round2(cashPayment.amount || 0);
  const bankTarget =
    paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.BANK
      ? round2(netPayable)
      : round2(bankPayment.amount || 0);

  const cashPartition = cashPayment.cashPartition || EXPENSE_CASH_PARTITION.RUNNING;
  const availableDenoms = cashCounter?.runningDenominations || [];

  const selectedBank =
    bankAccounts.find((b) => String(b._id) === String(bankPayment.bankAccountId)) || null;
  const selectedBankBal = Number(selectedBank?.balance ?? 0);
  const isBankInsufficient =
    Boolean(showBank && selectedBank) && bankTarget > selectedBankBal + 0.005;

  const empBank = employee?.salaryConfig?.bankDetails || {};
  const empUpi = employee?.salaryConfig?.upiId || "";
  const hasEmployeeBank = Boolean(
    empBank.accountNumber || empBank.bankName || empBank.ifscCode || empUpi
  );

  const cashSourceTypeForLevel = isBusinessLevel ? "COMPANY_CASH" : "CASH_COUNTER";
  const cashPartitionForLevel = isBusinessLevel
    ? null
    : cashPayment.cashPartition || EXPENSE_CASH_PARTITION.RUNNING;

  const handleModeSwitch = (nextMode) => {
    const normalizedMode =
      isBusinessLevel && nextMode === SALARY_PAYMENT_SPLIT_MODE.CASH
        ? SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
        : !isBusinessLevel && nextMode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
          ? SALARY_PAYMENT_SPLIT_MODE.CASH
          : nextMode;

    onSplitModeChange?.(normalizedMode);
    if (
      normalizedMode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH ||
      normalizedMode === SALARY_PAYMENT_SPLIT_MODE.CASH
    ) {
      onCashPaymentChange?.({
        ...cashPayment,
        sourceType: cashSourceTypeForLevel,
        cashPartition: cashPartitionForLevel,
        amount: round2(netPayable),
        denominations: [],
      });
    } else if (normalizedMode === SALARY_PAYMENT_SPLIT_MODE.BANK) {
      const preferred =
        bankPayment.bankAccountId ||
        bankAccounts.find((b) => b.isPrimary)?._id ||
        bankAccounts[0]?._id ||
        "";
      onBankPaymentChange?.({
        ...bankPayment,
        bankAccountId: preferred,
        amount: round2(netPayable),
      });
    } else if (normalizedMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT) {
      const split = computeSplitAmounts({ netPayable, mode: "half" });
      const preferred =
        bankPayment.bankAccountId ||
        bankAccounts.find((b) => b.isPrimary)?._id ||
        bankAccounts[0]?._id ||
        "";
      onCashPaymentChange?.({
        ...cashPayment,
        sourceType: cashSourceTypeForLevel,
        cashPartition: cashPartitionForLevel,
        amount: split.cashAmount,
        denominations: [],
      });
      onBankPaymentChange?.({
        ...bankPayment,
        bankAccountId: preferred,
        amount: split.bankAmount,
      });
    }
  };

  const handleHalfHalf = () => {
    const split = computeSplitAmounts({ netPayable, mode: "half" });
    onCashPaymentChange?.({
      ...cashPayment,
      sourceType: cashSourceTypeForLevel,
      cashPartition: cashPartitionForLevel,
      amount: split.cashAmount,
      denominations: [],
    });
    onBankPaymentChange?.({
      ...bankPayment,
      amount: split.bankAmount,
    });
  };

  const handleSplitAmountChange = (field, rawVal) => {
    const val = Math.max(0, Number(rawVal) || 0);
    const split = computeSplitAmounts({
      netPayable,
      cashAmount: field === "cash" ? val : cashTarget,
      bankAmount: field === "bank" ? val : bankTarget,
      mode: field,
    });
    onCashPaymentChange?.({
      ...cashPayment,
      sourceType: cashSourceTypeForLevel,
      cashPartition: cashPartitionForLevel,
      amount: split.cashAmount,
      denominations: [],
    });
    onBankPaymentChange?.({
      ...bankPayment,
      amount: split.bankAmount,
    });
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface-alt/40 p-4 text-xs text-text-muted">
        {isBusinessLevel
          ? "Loading Company Cash (HQ Pool) and active Bank Accounts..."
          : "Loading store Cash Counter and active Bank Accounts..."}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Source Switcher: Company Cash at Business level vs Branch Cash Counter at Store level */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {isBusinessLevel ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleModeSwitch(SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH)}
            className={cn(
              "text-left rounded-xl border p-2.5 transition-all flex items-start gap-2 cursor-pointer",
              isCashSelected
                ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
                : "border-border bg-bg hover:bg-surface-alt/60"
            )}
          >
            <div className="size-7 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 text-primary">
              <Wallet className="size-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-text">Company Cash</div>
              <div className="text-[10.5px] text-text-muted mt-0.5 truncate">
                {!paymentSources
                  ? "Select staff to load HQ balance"
                  : companyCash?.isInitialized
                    ? `HQ: ${formatCurrency(companyCash.totalBalance || 0)}`
                    : "Not initialized"}
              </div>
            </div>
            {isCashSelected && (
              <CheckCircle2 className="size-3.5 text-primary shrink-0" />
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleModeSwitch(SALARY_PAYMENT_SPLIT_MODE.CASH)}
            className={cn(
              "text-left rounded-xl border p-2.5 transition-all flex items-start gap-2 cursor-pointer",
              paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.CASH
                ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
                : "border-border bg-bg hover:bg-surface-alt/60"
            )}
          >
            <div className="size-7 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 text-primary">
              <Wallet className="size-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-text">Cash Counter</div>
              <div className="text-[10.5px] text-text-muted mt-0.5 truncate">
                {cashCounter
                  ? `Drawer: ${formatCurrency(cashCounter.runningTotal)}`
                  : "Select branch till"}
              </div>
            </div>
            {paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.CASH && (
              <CheckCircle2 className="size-3.5 text-primary shrink-0" />
            )}
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => handleModeSwitch(SALARY_PAYMENT_SPLIT_MODE.BANK)}
          className={cn(
            "text-left rounded-xl border p-2.5 transition-all flex items-start gap-2 cursor-pointer",
            paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.BANK
              ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
              : "border-border bg-bg hover:bg-surface-alt/60"
          )}
        >
          <div className="size-7 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 text-primary">
            <Landmark className="size-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-text">Bank Account</div>
            <div className="text-[10.5px] text-text-muted mt-0.5 truncate">
              {bankAccounts.length > 0
                ? `${bankAccounts.length} active account(s)`
                : "No active bank account"}
            </div>
          </div>
          {paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.BANK && (
            <CheckCircle2 className="size-3.5 text-primary shrink-0" />
          )}
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => handleModeSwitch(SALARY_PAYMENT_SPLIT_MODE.SPLIT)}
          className={cn(
            "text-left rounded-xl border p-2.5 transition-all flex items-start gap-2 cursor-pointer",
            paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT
              ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
              : "border-border bg-bg hover:bg-surface-alt/60"
          )}
        >
          <div className="size-7 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 text-primary">
            <Split className="size-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-text">
              {isBusinessLevel ? "Split: Company Cash + Bank" : "Split: Cash + Bank"}
            </div>
            <div className="text-[10.5px] text-text-muted mt-0.5 truncate">
              {isBusinessLevel ? "50% Company Cash + 50% Bank" : "50% Cash + 50% Bank"}
            </div>
          </div>
          {paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT && (
            <CheckCircle2 className="size-3.5 text-primary shrink-0" />
          )}
        </button>
      </div>

      {/* Split Amount Controls */}
      {isSplit && (
        <div className="rounded-xl border border-primary/25 bg-primary-soft/25 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11.5px] text-text-muted">
              <strong className="text-text font-bold mr-1.5">Split Share:</strong>
              Total stays locked at{" "}
              <strong className="font-mono text-text">{formatCurrency(netPayable)}</strong>
            </div>
            <UIButton
              type="button"
              size="xs"
              variant="outline"
              onClick={handleHalfHalf}
              disabled={disabled || round2(netPayable) <= 0}
              startIcon={<Percent className="size-3" />}
            >
              50% / 50% Half-Half
            </UIButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <UIInput
              label={isBusinessLevel ? "Company Cash Share (₹)" : "Cash Counter Share (₹)"}
              type="number"
              min="1"
              step="1"
              size="sm"
              value={cashPayment.amount ?? ""}
              onChange={(e) => handleSplitAmountChange("cash", e.target.value)}
              disabled={disabled}
            />
            <UIInput
              label="Bank Account Share (₹)"
              type="number"
              min="1"
              step="0.01"
              size="sm"
              value={bankPayment.amount ?? ""}
              onChange={(e) => handleSplitAmountChange("bank", e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>
      )}

      {/* Full-Width Stacked Sections (Preserves roomy 9-column Cash Note Grid even during Split!) */}
      <div className="space-y-4">
        {/* COMPANY CASH (HQ SINGLE POOL) SECTION */}
        {showCompanyCash && (
          <div className="space-y-3">
            {!paymentSources ? (
              <div
                className={cn(
                  "rounded-xl border p-2.5 text-xs flex items-start gap-2",
                  sourcesError
                    ? "border-error/30 bg-error-soft text-error"
                    : "border-warning/30 bg-warning-soft text-warning"
                )}
              >
                <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                <span>
                  {sourcesError
                    ? sourcesError
                    : "Select an employee first (or choose a Company filter) to load Company Cash balance."}
                </span>
              </div>
            ) : !companyCash?.isInitialized ? (
              <div className="rounded-xl border border-warning/30 bg-warning-soft p-2.5 text-xs text-warning flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>
                  Company Cash vault is not initialized yet. Initialize Company Cash first, or pay via Bank Account.
                </span>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-[11.5px] text-success flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>
                    Company Cash (HQ Single Pool) · Available:{" "}
                    <strong className="font-mono">{formatCurrency(companyCash.totalBalance || 0)}</strong>{" "}
                    · No shift required
                  </span>
                </div>
                <CompanyCashDenominationPicker
                  qtyMap={Object.fromEntries(
                    COMPANY_CASH_DENOMINATIONS.map((d) => [
                      d,
                      Number(
                        (cashPayment.denominations || []).find(
                          (r) => Number(r.denomination) === d
                        )?.quantity || 0
                      ),
                    ])
                  )}
                  availableMap={Object.fromEntries(
                    COMPANY_CASH_DENOMINATIONS.map((d) => [
                      d,
                      Number(
                        (companyCash.denominations || []).find(
                          (r) => Number(r.denomination) === d
                        )?.quantity || 0
                      ),
                    ])
                  )}
                  targetAmount={cashTarget}
                  onChange={(nextMap) =>
                    onCashPaymentChange?.({
                      ...cashPayment,
                      sourceType: "COMPANY_CASH",
                      cashPartition: null,
                      denominations: buildDenominationPayload(nextMap),
                    })
                  }
                  disabled={disabled}
                  compact
                />
              </>
            )}
          </div>
        )}

        {/* CASH COUNTER SECTION */}
        {showCash && (
          <div className="pt-1 space-y-3 border-t border-border/60 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="text-xs font-bold text-text flex items-center gap-1.5">
                <Wallet className="size-3.5 text-primary" />
                Branch Cash Denominations
              </div>
              <UIBadge size="xs" color="neutral" variant="soft">
                Cash Target: <strong className="ml-1 font-mono">{formatCurrency(cashTarget)}</strong>
              </UIBadge>
            </div>

            {cashPartition === "running" && (
              <>
                {!cashCounter ? (
                  <div
                    className={cn(
                      "rounded-xl border p-2.5 text-xs flex items-start gap-2",
                      sourcesError
                        ? "border-error/30 bg-error-soft text-error"
                        : "border-warning/30 bg-warning-soft text-warning"
                    )}
                  >
                    <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                    <span>
                      {sourcesError
                        ? sourcesError
                        : !employee
                          ? "Select a branch employee above to load Branch Cash drawer denominations."
                          : "Unable to load Branch Cash drawer denominations for this employee's branch."}
                    </span>
                  </div>
                ) : isShiftOpen ? (
                  <div className="rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-[11.5px] text-success flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 shrink-0" />
                      Active Shift <strong className="font-mono">{activeSession.shiftNo}</strong> · Drawer:{" "}
                      <strong className="font-mono">{formatCurrency(cashCounter.runningTotal)}</strong> · Posts directly to Branch Cash Ledger
                    </span>
                  </div>
                ) : canPayDirect ? (
                  <div className="rounded-xl border border-info/25 bg-info-soft px-3 py-2 text-[11.5px] text-info flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 shrink-0" />
                      Direct Branch Cash Payout · Drawer:{" "}
                      <strong className="font-mono">{formatCurrency(cashCounter.runningTotal)}</strong> · Posts immediately to Ledger (no shift/day wait)
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-error/25 bg-error-soft p-2.5 text-xs text-error flex items-start gap-2">
                    <ShieldAlert className="size-4 shrink-0 mt-0.5" />
                    <span>{activeSession?.blockReason || "Branch Cash payout temporarily blocked during closing count."}</span>
                  </div>
                )}
              </>
            )}

            {cashCounter && (
              <SalaryCashDenominationPicker
                targetAmount={cashTarget}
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
                value={cashPayment.denominations || []}
                onChange={(rows) => onCashPaymentChange?.({ ...cashPayment, denominations: rows })}
                disabled={disabled || (cashPartition === "running" && !canPayDirect)}
              />
            )}
          </div>
        )}

        {/* BANK ACCOUNT SECTION */}
        {showBank && (
          <div className="pt-2 space-y-3 border-t border-border/60 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs font-bold text-text flex items-center gap-1.5">
                <Landmark className="size-3.5 text-primary" />
                Company Bank Account & Transfer Details
              </div>
              <UIBadge size="xs" color="neutral" variant="soft">
                Bank Target: <strong className="ml-1 font-mono">{formatCurrency(bankTarget)}</strong>
              </UIBadge>
            </div>

            {employee && (
              <div className="rounded-lg border border-border bg-bg px-3 py-2 text-[11.5px] flex flex-wrap items-center justify-between gap-2">
                <span className="text-text-muted font-medium">Employee Receiving Account:</span>
                {hasEmployeeBank ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-text">
                    {empBank.bankName && <span className="font-semibold">{empBank.bankName}</span>}
                    {empBank.accountNumber && (
                      <span className="font-mono">{maskAcct(empBank.accountNumber)}</span>
                    )}
                    {empBank.ifscCode && <span className="font-mono">{empBank.ifscCode}</span>}
                    {empUpi && <span className="text-primary font-medium">UPI: {empUpi}</span>}
                  </div>
                ) : (
                  <span className="text-text-muted">None saved yet (optional)</span>
                )}
              </div>
            )}

            {bankAccounts.length === 0 ? (
              <div className="rounded-lg border border-warning/30 bg-warning-soft p-2.5 text-xs text-warning flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>No active bank accounts found for this company. Add one in Bank Accounts.</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {bankAccounts.map((acct) => {
                  const selected = String(bankPayment.bankAccountId) === String(acct._id);
                  const insufficientForThis = bankTarget > Number(acct.balance || 0) + 0.005;
                  return (
                    <button
                      key={acct._id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onBankPaymentChange?.({ ...bankPayment, bankAccountId: acct._id })}
                      className={cn(
                        "text-left rounded-lg border p-2.5 transition-all cursor-pointer",
                        selected
                          ? "border-primary bg-primary-soft/30 ring-1 ring-primary/30"
                          : "border-border bg-bg hover:bg-surface-alt"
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
                        <span
                          className={cn(
                            "font-mono font-semibold shrink-0",
                            insufficientForThis && selected ? "text-error" : "text-text"
                          )}
                        >
                          {formatCurrency(acct.balance || 0)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {isBankInsufficient && (
              <div className="rounded-xl border border-error/30 bg-error-soft p-2.5 text-xs text-error flex items-start gap-2">
                <ShieldAlert className="size-4 shrink-0 mt-0.5" />
                <span>
                  Insufficient balance in <strong>{selectedBank?.accountName}</strong>: Available{" "}
                  <strong className="font-mono">{formatCurrency(selectedBankBal)}</strong>, Requested{" "}
                  <strong className="font-mono">{formatCurrency(bankTarget)}</strong>.
                </span>
              </div>
            )}

            <div>
              <div className="text-[11px] font-semibold text-text-muted mb-1.5">Bank Payment Mode</div>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_BANK_PAYMENT_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => onBankPaymentChange?.({ ...bankPayment, paymentMode: m.value })}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer",
                      (bankPayment.paymentMode || "BANK_TRANSFER") === m.value
                        ? "bg-primary text-primary-contrast border-primary"
                        : "bg-bg text-text border-border hover:bg-surface-alt"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <UIInput
                label="UTR / Transaction Ref #"
                placeholder="e.g. UTR123456789"
                value={bankPayment.referenceNumber || ""}
                onChange={(e) =>
                  onBankPaymentChange?.({ ...bankPayment, referenceNumber: e.target.value })
                }
                disabled={disabled}
                size="sm"
              />
              {bankPayment.paymentMode === "CHEQUE" ? (
                <UIInput
                  label="Cheque Number"
                  placeholder="6-digit cheque #"
                  value={bankPayment.chequeNumber || ""}
                  onChange={(e) =>
                    onBankPaymentChange?.({ ...bankPayment, chequeNumber: e.target.value })
                  }
                  disabled={disabled}
                  size="sm"
                />
              ) : (
                <UIInput
                  label="Bank Payment Note"
                  placeholder="Optional remark"
                  value={bankPayment.note || ""}
                  onChange={(e) => onBankPaymentChange?.({ ...bankPayment, note: e.target.value })}
                  disabled={disabled}
                  size="sm"
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SalarySplitPaymentPicker;
