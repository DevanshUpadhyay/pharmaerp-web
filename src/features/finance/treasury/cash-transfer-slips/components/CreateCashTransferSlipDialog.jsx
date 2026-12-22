import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeftRight,
  Lock,
  Building2,
  Banknote,
  ChevronUp,
  ChevronDown,
  Sparkles,
  RotateCcw,
  Truck,
  ShieldCheck,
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
import { API_STATUS } from "@/constants";
import { formatCurrency, getTodayISTString } from "@/utils";
import { cn } from "@/lib/utils";
import { useNavigationPipeline } from "@/contexts";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import { useBranchCash } from "@/features/finance/treasury/cash-management/branch-cash/hooks/useBranchCash";
import { STANDARD_DENOMINATIONS } from "@/features/finance/expenses/constants/expense.constant";
import useCashTransferSlip from "../hooks/useCashTransferSlip";

const EMPTY_COUNTS = STANDARD_DENOMINATIONS.reduce((acc, note) => {
  acc[note] = 0;
  return acc;
}, {});

const generateIdempotencyKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `csl-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const CreateCashTransferSlipContent = ({
  onClose,
  onSuccess,
  defaultFromBranchId = null,
  defaultToBranchId = null,
}) => {
  const { isBusinessLevel } = useNavigationPipeline();
  const { currentCompany } = useCompany();
  const { currentBranch, branches = [], getCompanyBranches } = useBranch();
  const { fetchBranchCash, currentBranchCash, fetchStatus } = useBranchCash();
  const {
    createCashTransferSlip,
    createStatus,
    error: apiError,
    clearError,
  } = useCashTransferSlip();

  const companyId = extractEntityId(currentCompany);
  const storeBranchId = extractEntityId(currentBranch);

  const initialFromBranchId = !isBusinessLevel
    ? storeBranchId
    : extractEntityId(defaultFromBranchId) ||
      storeBranchId ||
      extractEntityId(branches?.[0]) ||
      "";

  const [selectedFromBranchId, setSelectedFromBranchId] = useState(
    initialFromBranchId,
  );
  const activeFromBranchId = !isBusinessLevel
    ? storeBranchId
    : selectedFromBranchId || extractEntityId(branches?.[0]) || "";

  const [toBranchId, setToBranchId] = useState(() => {
    const prefillTo = extractEntityId(defaultToBranchId);
    if (prefillTo && String(prefillTo) !== String(initialFromBranchId)) {
      return prefillTo;
    }
    return "";
  });

  const [slipDate, setSlipDate] = useState(() => getTodayISTString());
  const [carrierName, setCarrierName] = useState("");
  const [bagSealReference, setBagSealReference] = useState("");
  const [narration, setNarration] = useState("");
  const [counts, setCounts] = useState({ ...EMPTY_COUNTS });
  const [validationError, setValidationError] = useState("");
  const [idempotencyKey] = useState(generateIdempotencyKey);

  const isSubmitting = createStatus === API_STATUS.LOADING;
  const isFetchingVault = fetchStatus === API_STATUS.LOADING;

  useEffect(() => {
    clearError?.();
    if (companyId && branches.length === 0) {
      getCompanyBranches?.(companyId).catch(() => {});
    }
  }, [companyId, branches.length, getCompanyBranches, clearError]);

  useEffect(() => {
    if (activeFromBranchId) {
      fetchBranchCash(activeFromBranchId);
    }
  }, [activeFromBranchId, fetchBranchCash]);

  const branchCashBelongsToSender = useMemo(() => {
    if (!currentBranchCash || !activeFromBranchId) return false;
    const cashBranchId = extractEntityId(currentBranchCash.branchId);
    return cashBranchId && String(cashBranchId) === String(activeFromBranchId);
  }, [currentBranchCash, activeFromBranchId]);

  const availableDenominationsMap = useMemo(() => {
    const map = new Map();
    STANDARD_DENOMINATIONS.forEach((n) => map.set(n, 0));
    if (!branchCashBelongsToSender) return map;

    const list =
      currentBranchCash?.denominationBalance?.frozenDenominations ||
      currentBranchCash?.balance?.frozenDenominations ||
      currentBranchCash?.frozenDenominations ||
      [];

    if (Array.isArray(list)) {
      list.forEach((item) => {
        const denom = Number(item.denomination ?? item.note);
        const qty = Number(item.quantity ?? item.count ?? 0);
        if (denom > 0 && qty >= 0) {
          map.set(denom, qty);
        }
      });
    }
    return map;
  }, [branchCashBelongsToSender, currentBranchCash]);

  const availableFrozenCash = useMemo(() => {
    if (!branchCashBelongsToSender) return 0;
    if (typeof currentBranchCash?.frozenCash === "number") {
      return currentBranchCash.frozenCash;
    }
    return STANDARD_DENOMINATIONS.reduce(
      (sum, note) => sum + note * (availableDenominationsMap.get(note) || 0),
      0,
    );
  }, [branchCashBelongsToSender, currentBranchCash, availableDenominationsMap]);

  const destinationBranches = useMemo(() => {
    return (branches || []).filter(
      (b) => String(extractEntityId(b)) !== String(activeFromBranchId),
    );
  }, [branches, activeFromBranchId]);

  const effectiveToBranchId = useMemo(() => {
    if (
      toBranchId &&
      destinationBranches.some(
        (b) => String(extractEntityId(b)) === String(toBranchId),
      )
    ) {
      return toBranchId;
    }
    if (destinationBranches.length === 1) {
      return extractEntityId(destinationBranches[0]);
    }
    return "";
  }, [toBranchId, destinationBranches]);

  const totalTransferAmount = useMemo(() => {
    return STANDARD_DENOMINATIONS.reduce(
      (sum, note) => sum + note * (Number(counts[note]) || 0),
      0,
    );
  }, [counts]);

  const totalNotesSelected = useMemo(() => {
    return STANDARD_DENOMINATIONS.reduce(
      (sum, note) => sum + (Number(counts[note]) || 0),
      0,
    );
  }, [counts]);

  const projectedRemainingVault = availableFrozenCash - totalTransferAmount;

  const fromBranchObj = (branches || []).find(
    (b) => String(extractEntityId(b)) === String(activeFromBranchId),
  );
  const fromBranchName =
    fromBranchObj?.name || currentBranch?.name || "Sending Branch";

  const handleFromBranchChange = (nextBranchId) => {
    setSelectedFromBranchId(nextBranchId);
    setCounts({ ...EMPTY_COUNTS });
    setValidationError("");
    if (String(toBranchId) === String(nextBranchId)) {
      setToBranchId("");
    }
  };

  const handleCountChange = (note, val) => {
    const parsed = Math.max(0, parseInt(val, 10) || 0);
    setCounts((prev) => ({ ...prev, [note]: parsed }));
    setValidationError("");
  };

  const handleStep = (note, delta) => {
    const current = Number(counts[note]) || 0;
    const maxAvail = availableDenominationsMap.get(note) || 0;
    const next = Math.max(0, Math.min(maxAvail, current + delta));
    setCounts((prev) => ({ ...prev, [note]: next }));
    setValidationError("");
  };

  const handleFillAllAvailable = () => {
    const nextCounts = {};
    for (const note of STANDARD_DENOMINATIONS) {
      nextCounts[note] = availableDenominationsMap.get(note) || 0;
    }
    setCounts(nextCounts);
    setValidationError("");
  };

  const handleResetCounts = () => {
    setCounts({ ...EMPTY_COUNTS });
    setValidationError("");
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setValidationError("");

    if (!activeFromBranchId) {
      setValidationError("Please select the sending branch.");
      return;
    }
    if (!effectiveToBranchId) {
      setValidationError("Please select a destination receiving branch.");
      return;
    }
    if (String(activeFromBranchId) === String(effectiveToBranchId)) {
      setValidationError("Sending and destination branches must be different.");
      return;
    }
    if (!slipDate) {
      setValidationError("Please choose the slip date.");
      return;
    }
    if (totalTransferAmount <= 0) {
      setValidationError(
        "Please select at least one denomination from Frozen Reserve to transfer.",
      );
      return;
    }

    for (const note of STANDARD_DENOMINATIONS) {
      const requested = Number(counts[note]) || 0;
      const available = availableDenominationsMap.get(note) || 0;
      if (requested > available) {
        setValidationError(
          `Requested ₹${note} notes (${requested}) exceed Frozen Vault stock (${available}).`,
        );
        return;
      }
    }

    const filteredDenominations = STANDARD_DENOMINATIONS.map((note) => ({
      denomination: note,
      quantity: Number(counts[note]) || 0,
    })).filter((item) => item.quantity > 0);

    try {
      const created = await createCashTransferSlip({
        slipDate,
        fromBranchId: isBusinessLevel ? activeFromBranchId : undefined,
        toBranchId: effectiveToBranchId,
        amount: totalTransferAmount,
        denominations: filteredDenominations,
        carrierName: carrierName.trim() || undefined,
        bagSealReference: bagSealReference.trim() || undefined,
        narration: narration.trim() || undefined,
        idempotencyKey,
      });

      uiToast.success(
        "Cash Transfer Slip Created",
        `${created?.slipNumber || "Cash Slip"} frozen in transit (${formatCurrency(totalTransferAmount)}).`,
      );
      onClose?.();
      onSuccess?.(created);
    } catch (err) {
      const msg =
        typeof err === "string"
          ? err
          : err?.message || "Failed to create cash transfer slip.";
      setValidationError(msg);
      uiToast.error("Creation Failed", msg);
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Create Cash Transfer Slip</UIModalTitle>
          <UIBadge size="xs" color="info" variant="soft">
            Frozen Reserve → In Transit → Open-Shift Running
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${fromBranchName} · Seal frozen vault cash into transit — no shift needed to send; receiver needs an open shift to accept`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Transfer Config & Frozen Vault Projection */}
        <aside className="lg:col-span-5 xl:col-span-4 max-h-[34vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning border border-warning/25">
                <Lock className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-text-muted">
                  Sender Frozen Reserve Vault
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-warning">
                  {isFetchingVault
                    ? "Loading..."
                    : formatCurrency(availableFrozenCash)}
                </div>
              </div>
            </div>

            {isBusinessLevel ? (
              <UISelect
                label="Sending Branch (Frozen Source) *"
                size="sm"
                value={activeFromBranchId}
                onChange={handleFromBranchChange}
                options={(branches || []).map((b) => ({
                  value: extractEntityId(b),
                  label: b.branchCode ? `${b.name} (${b.branchCode})` : b.name,
                }))}
                disabled={isSubmitting}
              />
            ) : (
              <div className="flex items-center justify-between text-xs pt-2 border-t border-border/70">
                <span className="text-text-muted inline-flex items-center gap-1">
                  <Building2 className="size-3.5" />
                  Sending Branch
                </span>
                <span className="font-semibold text-text">{fromBranchName}</span>
              </div>
            )}

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Slip Total Bagged</span>
                <span className="text-base font-bold font-mono tabular-nums text-primary">
                  {formatCurrency(totalTransferAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-border/60 text-[11px]">
                <span className="text-text-muted">Remaining Vault After Slip</span>
                <span
                  className={cn(
                    "font-mono font-semibold tabular-nums",
                    projectedRemainingVault < 0 ? "text-error" : "text-text",
                  )}
                >
                  {formatCurrency(Math.max(0, projectedRemainingVault))}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
              <Truck className="size-3.5 text-primary" />
              <span>Destination &amp; Transit Custody</span>
            </div>

            {branches.length < 2 ? (
              <UIAlert
                intent="warning"
                title="Another Branch Required"
                description="At least two active branches in this company are needed for branch-to-branch cash slips."
              />
            ) : (
              <UISelect
                label="Receiving Branch (Destination) *"
                size="sm"
                value={effectiveToBranchId}
                onChange={setToBranchId}
                options={destinationBranches.map((b) => ({
                  value: extractEntityId(b),
                  label: b.branchCode ? `${b.name} (${b.branchCode})` : b.name,
                }))}
                placeholder="Select destination branch"
                disabled={isSubmitting}
              />
            )}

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
                label="Bag / Seal Ref #"
                size="sm"
                value={bagSealReference}
                onChange={(e) => setBagSealReference(e.target.value.slice(0, 60))}
                placeholder="e.g. SEAL-4410"
                disabled={isSubmitting}
              />
            </div>

            <UIInput
              label="Carrier / Handover Person"
              size="sm"
              value={carrierName}
              onChange={(e) => setCarrierName(e.target.value.slice(0, 80))}
              placeholder="e.g. Rajesh Kumar (Manager)"
              disabled={isSubmitting}
            />

            <UIInput
              label="Narration / Transfer Remarks"
              size="sm"
              value={narration}
              onChange={(e) => setNarration(e.target.value.slice(0, 300))}
              placeholder="Optional note for receiving store counter"
              disabled={isSubmitting}
            />
          </div>

          <div className="rounded-xl border border-info/25 bg-info-soft/50 px-3.5 py-2.5 text-[11px] text-text-muted flex items-start gap-2">
            <ShieldCheck className="size-4 text-info shrink-0 mt-0.5" />
            <span>
              Sending deducts from <strong className="text-text">Frozen Reserve</strong> immediately (works even after shift close). Receiver gets cash directly into their <strong className="text-text">Running Counter</strong> only after opening today&apos;s shift.
            </span>
          </div>
        </aside>

        {/* Right Denomination Stepper Table */}
        <form
          id="create-csl-form"
          onSubmit={handleSubmit}
          className="lg:col-span-7 xl:col-span-8 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4"
        >
          {(validationError || apiError) && (
            <div className="shrink-0">
              <UIAlert
                intent="danger"
                title="Cash Slip Error"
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
                  <span>Frozen Vault Notes to Seal</span>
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
                    disabled={isSubmitting || totalTransferAmount <= 0}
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
                  In Frozen Vault (Click Max)
                </UITableHead>
                <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                  Transfer Qty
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
                  <UITableRow
                    key={note}
                    className={isExceeded ? "bg-error-soft/60" : undefined}
                  >
                    <UITableCell mono className="py-2 px-4 text-xs font-bold text-text">
                      ₹{note}
                    </UITableCell>
                    <UITableCell align="center" className="py-2 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          setCounts((prev) => ({ ...prev, [note]: available }))
                        }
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
                          isExceeded ? "border-error" : "border-border",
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
                    <UITableCell
                      align="right"
                      mono
                      className="py-2 px-4 text-xs font-bold text-text tabular-nums"
                    >
                      {formatCurrency(subtotal)}
                    </UITableCell>
                  </UITableRow>
                );
              })}
            </UITableBody>
            <tfoot>
              <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                <td colSpan={2} className="py-2.5 px-4 text-text">
                  Total Cash Slip Value
                </td>
                <td className="py-2.5 px-4 text-center font-mono">
                  {totalNotesSelected} pcs
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-primary">
                  {formatCurrency(totalTransferAmount)}
                </td>
              </tr>
            </tfoot>
          </UIScrollableTableCard>
        </form>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <span className="text-xs font-mono text-text-muted">
          {totalNotesSelected > 0
            ? `${totalNotesSelected} notes sealed · ${formatCurrency(totalTransferAmount)}`
            : "Select frozen vault notes to create cash transfer slip"}
        </span>
        <div className="flex items-center gap-2 ml-auto">
          <UIButton variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            form="create-csl-form"
            variant="primary"
            isLoading={isSubmitting}
            loadingText="Sealing Cash Slip..."
            disabled={
              isSubmitting ||
              totalTransferAmount <= 0 ||
              !effectiveToBranchId ||
              branches.length < 2
            }
            startIcon={<ArrowLeftRight className="size-3.5" />}
          >
            Send Cash Slip ({formatCurrency(totalTransferAmount)})
          </UIButton>
        </div>
      </UIModalFooter>
    </>
  );
};

export const CreateCashTransferSlipDialog = ({
  isOpen,
  onClose,
  onSuccess,
  defaultFromBranchId = null,
  defaultToBranchId = null,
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
        <CreateCashTransferSlipContent
          key={`create-csl-${defaultFromBranchId || "auto"}-${defaultToBranchId || "auto"}`}
          onClose={onClose}
          onSuccess={onSuccess}
          defaultFromBranchId={defaultFromBranchId}
          defaultToBranchId={defaultToBranchId}
        />
      )}
    </UIModal>
  );
};

export default CreateCashTransferSlipDialog;
