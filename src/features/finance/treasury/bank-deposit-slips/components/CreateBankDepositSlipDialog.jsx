import { useState, useEffect, useMemo } from "react";
import {
  ArrowDownToLine,
  Lock,
  Landmark,
  Banknote,
  ChevronUp,
  ChevronDown,
  Sparkles,
  RotateCcw,
  Building2,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
  UIAlert,
  UIInput,
  UISelect,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import { formatCurrency, getTodayISTString } from "@/utils";
import { cn } from "@/lib/utils";
import useBranch from "@/features/branch/hooks/useBranch";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import useBankAccount from "@/features/finance/treasury/bank-management/bank-accounts/hooks/useBankAccount";
import { useBranchCash } from "@/features/finance/treasury/cash-management/branch-cash/hooks/useBranchCash";
import { STANDARD_DENOMINATIONS } from "@/features/finance/expenses/constants/expense.constant";
import useBankDepositSlip from "../hooks/useBankDepositSlip";

const EMPTY_COUNTS = STANDARD_DENOMINATIONS.reduce((acc, note) => {
  acc[note] = 0;
  return acc;
}, {});

const CreateBankDepositSlipContent = ({
  onClose,
  onSuccess,
  prefillBusinessDayId = null,
  defaultBranchId = null,
}) => {
  const { currentBranch, branches = [] } = useBranch();
  const resolvedDefaultBranch =
    extractEntityId(currentBranch) ||
    extractEntityId(defaultBranchId) ||
    extractEntityId(branches?.[0]);

  const [selectedBranchId, setSelectedBranchId] = useState(resolvedDefaultBranch);
  const activeBranchId = extractEntityId(currentBranch) || selectedBranchId;

  const { bankAccounts = [], getBankAccounts } = useBankAccount();
  const { fetchBranchCash, currentBranchCash, frozenDenominations, frozenCash } = useBranchCash();
  const {
    createBankDepositSlip,
    createBankDepositSlipStatus,
    error: apiError,
    clearError,
  } = useBankDepositSlip();

  const [toBankAccountId, setToBankAccountId] = useState("");
  const [slipDate, setSlipDate] = useState(() => getTodayISTString());
  const [depositBagReference, setDepositBagReference] = useState("");
  const [bankBranchName, setBankBranchName] = useState("");
  const [narration, setNarration] = useState("");
  const [counts, setCounts] = useState({ ...EMPTY_COUNTS });
  const [validationError, setValidationError] = useState("");

  const isSubmitting = createBankDepositSlipStatus === "loading";

  useEffect(() => {
    clearError?.();
    if (activeBranchId) {
      fetchBranchCash(activeBranchId);
    }
    getBankAccounts({ all: true, isActive: true })
      .then((res) => {
        const list = Array.isArray(res) ? res : [];
        if (list.length > 0) {
          const primary = list.find((a) => a.isPrimary) || list[0];
          if (primary?._id) {
            setToBankAccountId((prev) => prev || primary._id);
            if (primary.branchName) setBankBranchName((prev) => prev || primary.branchName);
          }
        }
      })
      .catch(() => {});
  }, [activeBranchId, fetchBranchCash, getBankAccounts, clearError]);

  const effectiveBankId = useMemo(() => {
    if (toBankAccountId && bankAccounts.some((b) => String(b._id) === String(toBankAccountId))) {
      return toBankAccountId;
    }
    const primary = bankAccounts.find((a) => a.isPrimary) || bankAccounts[0];
    return primary?._id ? String(primary._id) : "";
  }, [toBankAccountId, bankAccounts]);

  const availableDenominationsMap = useMemo(() => {
    const map = new Map();
    const vaultList =
      frozenDenominations ||
      currentBranchCash?.denominationBalance?.frozenDenominations ||
      currentBranchCash?.balance?.frozenDenominations ||
      [];
    for (const d of vaultList) {
      map.set(Number(d.denomination || 0), Number(d.quantity ?? d.count ?? 0));
    }
    return map;
  }, [frozenDenominations, currentBranchCash]);

  const availableFrozenCash = useMemo(() => {
    if (frozenCash !== undefined && frozenCash !== null) return Number(frozenCash);
    return Number(currentBranchCash?.frozenCash || 0);
  }, [frozenCash, currentBranchCash]);

  const totalDepositAmount = useMemo(
    () =>
      STANDARD_DENOMINATIONS.reduce(
        (sum, note) => sum + note * (Number(counts[note]) || 0),
        0
      ),
    [counts]
  );

  const totalNotesSelected = STANDARD_DENOMINATIONS.reduce(
    (sum, note) => sum + (Number(counts[note]) || 0),
    0
  );

  const projectedRemainingVault = availableFrozenCash - totalDepositAmount;

  const bankAccountOptions = useMemo(
    () =>
      (bankAccounts || []).map((acc) => {
        const bankName = acc.bank || acc.bankMasterId?.bankName || acc.accountName || "Bank";
        const accNum = acc.accountNumber ? ` • ${String(acc.accountNumber).slice(-4)}` : "";
        return {
          label: `${acc.accountName || bankName} (${bankName}${accNum})`,
          value: acc._id,
        };
      }),
    [bankAccounts]
  );

  const handleBankAccountChange = (accId) => {
    setToBankAccountId(accId);
    const selected = bankAccounts.find((a) => a._id === accId);
    if (selected?.branchName) {
      setBankBranchName(selected.branchName);
    }
  };

  const handleCountChange = (note, rawVal) => {
    const cleaned = String(rawVal).replace(/\D/g, "");
    const qty = cleaned === "" ? 0 : Math.max(0, parseInt(cleaned, 10));
    setCounts((prev) => ({ ...prev, [note]: qty }));
  };

  const handleStep = (note, delta) => {
    setCounts((prev) => ({
      ...prev,
      [note]: Math.max(0, (Number(prev[note]) || 0) + delta),
    }));
  };

  const handleFillAllAvailable = () => {
    const nextCounts = {};
    for (const note of STANDARD_DENOMINATIONS) {
      nextCounts[note] = availableDenominationsMap.get(note) || 0;
    }
    setCounts(nextCounts);
  };

  const handleResetCounts = () => {
    setCounts({ ...EMPTY_COUNTS });
  };

  const validateForm = () => {
    setValidationError("");
    if (!activeBranchId) {
      setValidationError("Active branch is required.");
      return false;
    }
    if (!effectiveBankId) {
      setValidationError("Please select a destination corporate bank account.");
      return false;
    }
    if (!slipDate) {
      setValidationError("Please select a valid slip date.");
      return false;
    }
    if (totalDepositAmount <= 0) {
      setValidationError("Enter at least one note count to bag for bank deposit.");
      return false;
    }
    if (totalDepositAmount > availableFrozenCash + 0.005) {
      setValidationError(
        `Total deposit (${formatCurrency(totalDepositAmount)}) exceeds available frozen vault (${formatCurrency(
          availableFrozenCash
        )}).`
      );
      return false;
    }
    for (const note of STANDARD_DENOMINATIONS) {
      const count = Number(counts[note]) || 0;
      const available = availableDenominationsMap.get(note) || 0;
      if (count > available) {
        setValidationError(
          `Cannot bag ${count} notes of ₹${note}. Only ${available} available in frozen vault.`
        );
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!validateForm()) return;

    const filteredDenominations = STANDARD_DENOMINATIONS.map((note) => ({
      denomination: note,
      quantity: Number(counts[note]) || 0,
    })).filter((d) => d.quantity > 0);

    try {
      const res = await createBankDepositSlip({
        branchId: activeBranchId,
        toBankAccountId: effectiveBankId,
        slipDate,
        depositBagReference: depositBagReference.trim() || undefined,
        bankBranchName: bankBranchName.trim() || undefined,
        narration: narration.trim() || undefined,
        businessDayId: prefillBusinessDayId || undefined,
        amount: totalDepositAmount,
        denominations: filteredDenominations,
      });
      uiToast.success(
        "Deposit Slip Created",
        `Slip #${res?.slipNumber || "entry"} for ${formatCurrency(totalDepositAmount)} bagged to Cash-In-Transit.`
      );
      onClose?.();
      onSuccess?.();
    } catch (err) {
      const msg = typeof err === "string" ? err : err?.message || "Failed to create bank deposit slip.";
      setValidationError(msg);
      uiToast.error("Creation Failed", msg);
    }
  };

  const selectedBranchObj = (branches || []).find((b) => extractEntityId(b) === activeBranchId);
  const branchName = currentBranch?.name || selectedBranchObj?.name || "Main Branch";

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Create Bank Deposit Slip</UIModalTitle>
          <UIBadge size="xs" color="info" variant="soft">
            Frozen Vault → Cash-In-Transit → Bank
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${branchName} · Bag physical frozen-vault notes and post Step-1 Cash-In-Transit entry`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Configuration & Vault Summary */}
        <aside className="lg:col-span-5 xl:col-span-4 max-h-[34vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning border border-warning/25">
                <Lock className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-text-muted">Available Frozen Vault</div>
                <div className="text-lg font-bold font-mono tabular-nums text-warning">
                  {formatCurrency(availableFrozenCash)}
                </div>
              </div>
            </div>

            {!currentBranch?._id && branches.length > 0 ? (
              <UISelect
                label="Branch *"
                size="sm"
                value={activeBranchId}
                onChange={(val) => {
                  setSelectedBranchId(val);
                  if (val) fetchBranchCash(val);
                }}
                options={branches.map((b) => ({
                  value: extractEntityId(b),
                  label: b.branchCode ? `${b.name} (${b.branchCode})` : b.name,
                }))}
              />
            ) : (
              <div className="flex items-center justify-between text-xs pt-2 border-t border-border/70">
                <span className="text-text-muted inline-flex items-center gap-1">
                  <Building2 className="size-3.5" />
                  Branch
                </span>
                <span className="font-semibold text-text">{branchName}</span>
              </div>
            )}

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Slip Total Bagged</span>
                <span className="text-base font-bold font-mono tabular-nums text-primary">
                  {formatCurrency(totalDepositAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-border/60 text-[11px]">
                <span className="text-text-muted">Remaining Vault After Slip</span>
                <span
                  className={cn(
                    "font-mono font-semibold tabular-nums",
                    projectedRemainingVault < 0 ? "text-error" : "text-text"
                  )}
                >
                  {formatCurrency(Math.max(0, projectedRemainingVault))}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
              <Landmark className="size-3.5 text-primary" />
              <span>Bank &amp; Transit Metadata</span>
            </div>

            <UISelect
              label="Destination Bank Account *"
              size="sm"
              value={effectiveBankId}
              onChange={handleBankAccountChange}
              options={bankAccountOptions}
              placeholder="Select corporate bank account"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <UIInput
                label="Slip Date (IST) *"
                type="date"
                size="sm"
                value={slipDate}
                onChange={(e) => setSlipDate(e.target.value)}
                disabled={isSubmitting}
              />
              <UIInput
                label="Bag / Envelope Ref #"
                size="sm"
                value={depositBagReference}
                onChange={(e) => setDepositBagReference(e.target.value)}
                placeholder="e.g. BAG-8921"
                disabled={isSubmitting}
              />
            </div>

            <UIInput
              label="Bank Deposit Branch"
              size="sm"
              value={bankBranchName}
              onChange={(e) => setBankBranchName(e.target.value)}
              placeholder="e.g. MG Road Branch"
              disabled={isSubmitting}
            />

            <UIInput
              label="Narration / Cashier Remarks"
              size="sm"
              value={narration}
              onChange={(e) => setNarration(e.target.value.slice(0, 300))}
              placeholder="Optional remarks for cash-in-transit"
              disabled={isSubmitting}
            />
          </div>
        </aside>

        {/* Right Denomination Stepper Table */}
        <form
          id="create-bds-form"
          onSubmit={handleSubmit}
          className="lg:col-span-7 xl:col-span-8 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4"
        >
          {(validationError || apiError) && (
            <div className="shrink-0">
              <UIAlert
                intent="danger"
                title="Deposit Slip Error"
                description={validationError || apiError}
                onClose={() => {
                  setValidationError("");
                  clearError?.();
                }}
              />
            </div>
          )}

          <UIScrollableTableCard
            className="flex-1 min-h-0"
            header={
              <>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                  <Banknote className="size-3.5 text-primary" />
                  <span>Frozen Vault Notes to Bag</span>
                </div>
                <div className="flex items-center gap-2">
                  <UIButton
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={handleFillAllAvailable}
                    disabled={isSubmitting || availableFrozenCash <= 0}
                    startIcon={<Sparkles className="size-3" />}
                  >
                    Fill All Vault
                  </UIButton>
                  <UIButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={handleResetCounts}
                    disabled={isSubmitting || totalDepositAmount <= 0}
                    startIcon={<RotateCcw className="size-3" />}
                  >
                    Clear
                  </UIButton>
                </div>
              </>
            }
          >
            <UITableHeader sticky>
              <UITableRow hoverable={false} className="border-b-0">
                <UITableHead className="py-2.5 px-4 text-[10.5px]">Note</UITableHead>
                <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                  In Vault (Click Max)
                </UITableHead>
                <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                  Deposit Qty
                </UITableHead>
                <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                  Subtotal
                </UITableHead>
              </UITableRow>
            </UITableHeader>
            <UITableBody>
              {STANDARD_DENOMINATIONS.map((note) => {
                const count = Number(counts[note]) || 0;
                const available = availableDenominationsMap.get(note) || 0;
                const subtotal = note * count;
                const isExceeded = count > available;

                return (
                  <UITableRow key={note} className={isExceeded ? "bg-error-soft/60" : undefined}>
                    <UITableCell mono className="py-2 px-4 text-xs font-bold text-text">
                      ₹{note}
                    </UITableCell>
                    <UITableCell align="center" className="py-2 px-4">
                      <button
                        type="button"
                        onClick={() => setCounts((prev) => ({ ...prev, [note]: available }))}
                        disabled={isSubmitting || available === 0}
                        className="font-mono text-xs px-2 py-0.5 rounded bg-surface-alt hover:bg-surface-hover text-text-muted hover:text-primary cursor-pointer disabled:opacity-40"
                      >
                        {available}
                      </button>
                    </UITableCell>
                    <UITableCell align="center" className="py-2 px-4">
                      <div
                        className={cn(
                          "inline-flex items-center border rounded-lg bg-surface overflow-hidden w-24",
                          isExceeded ? "border-error" : "border-border"
                        )}
                      >
                        <input
                          type="text"
                          inputMode="numeric"
                          value={count === 0 ? "0" : count}
                          onChange={(e) => handleCountChange(note, e.target.value)}
                          disabled={isSubmitting}
                          className="w-full text-center font-mono font-semibold text-xs py-1 px-1 bg-transparent outline-none text-text"
                        />
                        <div className="flex flex-col border-l border-border shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStep(note, 1)}
                            disabled={isSubmitting || count >= available}
                            className="px-1.5 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text cursor-pointer disabled:opacity-30"
                          >
                            <ChevronUp className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStep(note, -1)}
                            disabled={isSubmitting || count <= 0}
                            className="px-1.5 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text cursor-pointer disabled:opacity-30"
                          >
                            <ChevronDown className="size-3" />
                          </button>
                        </div>
                      </div>
                    </UITableCell>
                    <UITableCell align="right" mono className="py-2 px-4 text-xs font-bold text-text tabular-nums">
                      {formatCurrency(subtotal)}
                    </UITableCell>
                  </UITableRow>
                );
              })}
            </UITableBody>
            <tfoot>
              <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                <td colSpan={2} className="py-2.5 px-4 text-text">
                  Total Slip Value
                </td>
                <td className="py-2.5 px-4 text-center font-mono">{totalNotesSelected} pcs</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-primary">
                  {formatCurrency(totalDepositAmount)}
                </td>
              </tr>
            </tfoot>
          </UIScrollableTableCard>
        </form>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <span className="text-xs font-mono text-text-muted">
          {totalNotesSelected > 0
            ? `${totalNotesSelected} notes selected · ${formatCurrency(totalDepositAmount)}`
            : "Select frozen vault notes to generate deposit slip"}
        </span>
        <div className="flex items-center gap-2 ml-auto">
          <UIButton variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            form="create-bds-form"
            variant="primary"
            isLoading={isSubmitting}
            loadingText="Generating..."
            disabled={isSubmitting || totalDepositAmount <= 0}
            startIcon={<ArrowDownToLine className="size-3.5" />}
          >
            Create Deposit Slip ({formatCurrency(totalDepositAmount)})
          </UIButton>
        </div>
      </UIModalFooter>
    </>
  );
};

export const CreateBankDepositSlipDialog = ({
  isOpen,
  onClose,
  onSuccess,
  prefillBusinessDayId = null,
  defaultBranchId = null,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <CreateBankDepositSlipContent
          key="create-bds"
          onClose={onClose}
          onSuccess={onSuccess}
          prefillBusinessDayId={prefillBusinessDayId}
          defaultBranchId={defaultBranchId}
        />
      )}
    </UIModal>
  );
};

export default CreateBankDepositSlipDialog;
