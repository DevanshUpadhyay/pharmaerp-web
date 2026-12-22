import { useState, useEffect, useMemo } from "react";
import {
  Repeat,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Minus,
  RotateCcw,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
  UIInput,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import { formatCurrency, formatISTDateTime } from "@/utils";
import { cn } from "@/lib/utils";
import { API_STATUS } from "@/constants";
import useBranch from "@/features/branch/hooks/useBranch";
import useActiveShift from "@/features/operations/shifts/hooks/useActiveShift";
import useBranchCash from "@/features/finance/treasury/cash-management/branch-cash/hooks/useBranchCash";
import { STANDARD_DENOMINATIONS } from "@/features/finance/expenses/constants/expense.constant";
import useCashExchange from "../hooks/useCashExchange";

const INITIAL_DENOM_MAP = STANDARD_DENOMINATIONS.reduce((acc, note) => {
  acc[note] = 0;
  return acc;
}, {});

const CreateCashExchangeContent = ({ onClose, onSuccess }) => {
  const { currentBranch } = useBranch();
  const { activeShift } = useActiveShift(currentBranch?._id);
  const { currentBranchCash, fetchBranchCash } = useBranchCash();
  const {
    createCashExchange,
    createCashExchangeStatus,
    clearError,
  } = useCashExchange();

  const [receivedMap, setReceivedMap] = useState({ ...INITIAL_DENOM_MAP });
  const [givenMap, setGivenMap] = useState({ ...INITIAL_DENOM_MAP });
  const [narration, setNarration] = useState("");
  const [notes, setNotes] = useState("");

  const isShiftOpen = Boolean(currentBranchCash?.currentShiftId || activeShift);
  const isSubmitting = createCashExchangeStatus === API_STATUS.LOADING;

  useEffect(() => {
    clearError?.();
    if (currentBranch?._id) {
      fetchBranchCash(currentBranch._id);
    }
  }, [currentBranch?._id, fetchBranchCash, clearError]);

  const availableDenomMap = useMemo(() => {
    const raw =
      currentBranchCash?.denominationBalance?.runningDenominations ||
      currentBranchCash?.balance?.runningDenominations ||
      [];
    const map = {};
    for (const d of raw) {
      map[Number(d.denomination)] = Number(d.quantity ?? d.count ?? 0);
    }
    return map;
  }, [currentBranchCash]);

  const drawerTotal = useMemo(() => {
    if (currentBranchCash?.runningCash !== undefined && currentBranchCash?.runningCash !== null) {
      return Number(currentBranchCash.runningCash);
    }
    return Object.entries(availableDenomMap).reduce(
      (sum, [denom, count]) => sum + Number(denom) * count,
      0
    );
  }, [currentBranchCash, availableDenomMap]);

  const totalReceived = useMemo(
    () =>
      Object.entries(receivedMap).reduce(
        (sum, [denom, count]) => sum + Number(denom) * Number(count || 0),
        0
      ),
    [receivedMap]
  );

  const totalGiven = useMemo(
    () =>
      Object.entries(givenMap).reduce(
        (sum, [denom, count]) => sum + Number(denom) * Number(count || 0),
        0
      ),
    [givenMap]
  );

  const totalInNotes = Object.values(receivedMap).reduce((s, c) => s + Number(c || 0), 0);
  const totalOutNotes = Object.values(givenMap).reduce((s, c) => s + Number(c || 0), 0);

  const diff = totalReceived - totalGiven;
  const isBalanced = totalReceived > 0 && totalReceived === totalGiven;

  const handleReceivedChange = (note, val) => {
    const parsed = Math.max(0, parseInt(val, 10) || 0);
    setReceivedMap((prev) => ({ ...prev, [note]: parsed }));
  };

  const handleGivenChange = (note, val) => {
    const maxAvail = availableDenomMap[note] || 0;
    const parsed = Math.min(maxAvail, Math.max(0, parseInt(val, 10) || 0));
    setGivenMap((prev) => ({ ...prev, [note]: parsed }));
  };

  const handleReset = () => {
    setReceivedMap({ ...INITIAL_DENOM_MAP });
    setGivenMap({ ...INITIAL_DENOM_MAP });
    setNarration("");
    setNotes("");
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!isShiftOpen) {
      uiToast.warning(
        "Shift Required",
        "An active open shift is required to perform cash exchanges in the running drawer."
      );
      return;
    }
    if (totalReceived <= 0 || totalGiven <= 0) {
      uiToast.warning(
        "Denominations Required",
        "Enter denominations on both Received and Given sides."
      );
      return;
    }
    if (totalReceived !== totalGiven) {
      uiToast.error(
        "Exchange Imbalanced",
        `Received ${formatCurrency(totalReceived)} must equal Given ${formatCurrency(totalGiven)}.`
      );
      return;
    }

    for (const [noteStr, count] of Object.entries(givenMap)) {
      const note = Number(noteStr);
      const needed = Number(count);
      const avail = availableDenomMap[note] || 0;
      if (needed > avail) {
        uiToast.error(
          "Insufficient Running Drawer Stock",
          `Running drawer only has ${avail} note(s) of ₹${note}.`
        );
        return;
      }
    }

    const denominationsReceived = Object.entries(receivedMap)
      .filter(([, count]) => Number(count) > 0)
      .map(([denom, count]) => ({ denomination: Number(denom), quantity: Number(count) }));

    const denominationsGiven = Object.entries(givenMap)
      .filter(([, count]) => Number(count) > 0)
      .map(([denom, count]) => ({ denomination: Number(denom), quantity: Number(count) }));

    try {
      await createCashExchange({
        exchangeDate: new Date().toISOString(),
        cashPartition: "running",
        denominationsReceived,
        denominationsGiven,
        narration: narration.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      uiToast.success(
        "Cash Exchange Recorded",
        `Swapped ${formatCurrency(totalReceived)} cleanly inside Running Cash Drawer.`
      );
      onSuccess?.();
      onClose?.();
    } catch (err) {
      uiToast.error(
        "Exchange Failed",
        typeof err === "string" ? err : err?.message || "Failed to record cash exchange."
      );
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>New Cash Denomination Exchange</UIModalTitle>
          <UIBadge size="xs" color="info" variant="soft">
            Running Drawer Only
          </UIBadge>
          <UIBadge
            size="xs"
            color={isBalanced ? "success" : totalReceived > 0 || totalGiven > 0 ? "warning" : "neutral"}
            variant="dot"
          >
            {isBalanced
              ? "Balanced Swap"
              : totalReceived === 0 && totalGiven === 0
                ? "Enter Notes"
                : `Diff ${formatCurrency(Math.abs(diff))}`}
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${currentBranch?.name || "Active Branch"} · ${
            activeShift?.name || activeShift?.shiftNo || (isShiftOpen ? "Shift Open" : "No Active Shift")
          } · Swap notes in physical running drawer with zero net drawer impact`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Control & Totals Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[32vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                <Repeat className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-text truncate leading-snug">
                  {currentBranch?.name || "Current Store"}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <UIBadge size="xs" color={isShiftOpen ? "success" : "warning"} variant="dot">
                    {isShiftOpen
                      ? activeShift?.shiftNo || "Active Shift"
                      : "Shift Closed"}
                  </UIBadge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Drawer Total
                </div>
                <div className="font-mono font-bold text-text truncate mt-0.5 tabular-nums">
                  {formatCurrency(drawerTotal)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Time (IST)
                </div>
                <div className="font-mono text-[11px] font-medium text-text truncate mt-0.5">
                  {formatISTDateTime(new Date())}
                </div>
              </div>
            </div>

            <div
              className={cn(
                "rounded-xl border px-3 py-2.5 space-y-1",
                isBalanced
                  ? "bg-success-soft border-success/30 text-success"
                  : totalReceived > 0 || totalGiven > 0
                    ? "bg-warning-soft border-warning/30 text-warning"
                    : "bg-surface-alt/70 border-border/80 text-text-muted"
              )}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  {isBalanced ? (
                    <CheckCircle2 className="size-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="size-3.5 shrink-0" />
                  )}
                  <span>{isBalanced ? "Perfectly Balanced" : "Swap Balance"}</span>
                </span>
                <span className="font-mono tabular-nums">
                  {isBalanced ? formatCurrency(totalReceived) : formatCurrency(Math.abs(diff))}
                </span>
              </div>
              <div className="text-[11px] opacity-90">
                {isBalanced
                  ? "Cash In equals Cash Out. Zero drawer discrepancy."
                  : totalReceived === 0 && totalGiven === 0
                    ? "Pick received & given denominations on the right."
                    : diff > 0
                      ? `Give ${formatCurrency(diff)} more change.`
                      : `Receive ${formatCurrency(Math.abs(diff))} more or reduce given notes.`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Cash In ({totalInNotes} pcs)</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-success">
                {formatCurrency(totalReceived)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Cash Out ({totalOutNotes} pcs)</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-info">
                {formatCurrency(totalGiven)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-3.5 space-y-3">
            <UIInput
              label="Cashier / Customer Narration"
              size="sm"
              value={narration}
              onChange={(e) => setNarration(e.target.value.slice(0, 500))}
              placeholder="e.g. Change for ₹500 note"
              disabled={isSubmitting}
            />
            <UIInput
              label="Internal Audit Notes (Optional)"
              size="sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 500))}
              placeholder="e.g. Notes verified by UV"
              disabled={isSubmitting}
            />
          </div>
        </aside>

        {/* Right Side-by-Side Denomination Tables */}
        <form
          id="cash-exchange-create-form"
          onSubmit={handleSubmit}
          className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4"
        >
          {!isShiftOpen && (
            <div className="shrink-0 rounded-xl border border-warning/35 bg-warning-soft px-3.5 py-2.5 text-xs text-warning flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                An active open shift is required to record cash exchanges in the running drawer.
              </span>
            </div>
          )}

          <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-2 gap-4 overflow-hidden">
            {/* Table 1: Received from Customer */}
            <UIScrollableTableCard
              className="min-h-0 flex-1"
              header={
                <>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <ArrowDownToLine className="size-3.5 text-success" />
                    <span>1. Received From Customer</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {totalReceived > 0 && (
                      <button
                        type="button"
                        onClick={() => setReceivedMap({ ...INITIAL_DENOM_MAP })}
                        className="text-[11px] font-semibold text-error hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <span className="text-xs font-mono font-bold text-success">
                      {formatCurrency(totalReceived)}
                    </span>
                  </div>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Note</UITableHead>
                  <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Qty In</UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Subtotal</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {STANDARD_DENOMINATIONS.map((note) => {
                  const count = receivedMap[note] || 0;
                  return (
                    <UITableRow key={note}>
                      <UITableCell mono className="py-2 px-4 text-xs font-bold text-text">
                        ₹{note}
                      </UITableCell>
                      <UITableCell align="center" className="py-2 px-4">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleReceivedChange(note, count - 1)}
                            disabled={count <= 0 || isSubmitting}
                            className="size-6 rounded-md bg-surface border border-border text-text hover:bg-surface-alt disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="size-3" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            value={count === 0 ? "" : count}
                            placeholder="0"
                            disabled={isSubmitting}
                            onChange={(e) => handleReceivedChange(note, e.target.value)}
                            className="w-12 h-6 text-center text-xs font-bold font-mono bg-surface border border-border rounded-md focus:border-primary outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleReceivedChange(note, count + 1)}
                            disabled={isSubmitting}
                            className="size-6 rounded-md bg-surface border border-border text-text hover:bg-surface-alt disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                      </UITableCell>
                      <UITableCell align="right" mono className="py-2 px-4 text-xs font-semibold text-text tabular-nums">
                        {formatCurrency(note * count)}
                      </UITableCell>
                    </UITableRow>
                  );
                })}
              </UITableBody>
            </UIScrollableTableCard>

            {/* Table 2: Given to Customer (Clamped to Drawer Avail) */}
            <UIScrollableTableCard
              className="min-h-0 flex-1"
              header={
                <>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <ArrowUpFromLine className="size-3.5 text-info" />
                    <span>2. Given To Customer</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {totalGiven > 0 && (
                      <button
                        type="button"
                        onClick={() => setGivenMap({ ...INITIAL_DENOM_MAP })}
                        className="text-[11px] font-semibold text-error hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <span className="text-xs font-mono font-bold text-info">
                      {formatCurrency(totalGiven)}
                    </span>
                  </div>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Note (Avail)</UITableHead>
                  <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Qty Out</UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Subtotal</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {STANDARD_DENOMINATIONS.map((note) => {
                  const count = givenMap[note] || 0;
                  const maxAvail = availableDenomMap[note] || 0;
                  return (
                    <UITableRow key={note}>
                      <UITableCell className="py-2 px-4 text-xs whitespace-nowrap">
                        <span className="font-mono font-bold text-text">₹{note}</span>
                        <span
                          className={cn(
                            "ml-1.5 text-[10.5px] font-mono",
                            maxAvail > 0 ? "text-text-muted" : "text-error"
                          )}
                        >
                          ({maxAvail})
                        </span>
                      </UITableCell>
                      <UITableCell align="center" className="py-2 px-4">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleGivenChange(note, count - 1)}
                            disabled={count <= 0 || isSubmitting}
                            className="size-6 rounded-md bg-surface border border-border text-text hover:bg-surface-alt disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="size-3" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={maxAvail}
                            value={count === 0 ? "" : count}
                            placeholder="0"
                            disabled={maxAvail <= 0 || isSubmitting}
                            onChange={(e) => handleGivenChange(note, e.target.value)}
                            className="w-12 h-6 text-center text-xs font-bold font-mono bg-surface border border-border rounded-md focus:border-primary outline-none disabled:opacity-40"
                          />
                          <button
                            type="button"
                            onClick={() => handleGivenChange(note, count + 1)}
                            disabled={count >= maxAvail || isSubmitting}
                            className="size-6 rounded-md bg-surface border border-border text-text hover:bg-surface-alt disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                      </UITableCell>
                      <UITableCell align="right" mono className="py-2 px-4 text-xs font-semibold text-text tabular-nums">
                        {formatCurrency(note * count)}
                      </UITableCell>
                    </UITableRow>
                  );
                })}
              </UITableBody>
            </UIScrollableTableCard>
          </div>
        </form>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex items-center gap-3">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={isSubmitting}
            startIcon={<RotateCcw className="size-3.5" />}
          >
            Reset Notes
          </UIButton>
          <span className="text-xs text-text-muted hidden xl:inline">
            * Received total must match Given change total identically.
          </span>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <UIButton variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            form="cash-exchange-create-form"
            variant="primary"
            isLoading={isSubmitting}
            loadingText="Recording..."
            disabled={!isShiftOpen || !isBalanced || isSubmitting}
            startIcon={<Repeat className="size-3.5" />}
          >
            Record Exchange ({formatCurrency(totalReceived)})
          </UIButton>
        </div>
      </UIModalFooter>
    </>
  );
};

export const CreateCashExchangeModal = ({ isOpen, onClose, onSuccess }) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && <CreateCashExchangeContent key="create-exchange" onClose={onClose} onSuccess={onSuccess} />}
    </UIModal>
  );
};

export const CashExchangeDialog = CreateCashExchangeModal;
export default CreateCashExchangeModal;
