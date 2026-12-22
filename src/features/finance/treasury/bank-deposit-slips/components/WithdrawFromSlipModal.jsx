import { useState, useMemo, useEffect } from "react";
import { HandCoins, Save, AlertCircle, RotateCcw } from "lucide-react";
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
import { formatCurrency } from "@/utils";
import { STANDARD_DENOMINATIONS } from "@/features/finance/expenses/constants/expense.constant";
import useBankDepositSlip from "../hooks/useBankDepositSlip";

const EMPTY_COUNTS = STANDARD_DENOMINATIONS.reduce((acc, note) => {
  acc[note] = 0;
  return acc;
}, {});

const WithdrawFromSlipContent = ({ onClose, slip, onSuccess }) => {
  const {
    withdrawFromBankDepositSlip,
    withdrawFromSlipStatus,
    error: apiError,
    clearError,
  } = useBankDepositSlip();

  const [counts, setCounts] = useState({ ...EMPTY_COUNTS });
  const [narration, setNarration] = useState("");
  const [error, setError] = useState("");

  const isSubmitting = withdrawFromSlipStatus === "loading";

  useEffect(() => {
    clearError?.();
  }, [clearError]);

  const totalWithdrawnBefore = (slip?.withdrawals || []).reduce(
    (s, w) => s + Number(w.amount || 0),
    0
  );
  const slipAvailableAmount =
    slip?.remainingAmount ?? Math.max(0, Number(slip?.amount || 0) - totalWithdrawnBefore);

  // Compute remaining note quantities available inside this bag
  const bagAvailableMap = useMemo(() => {
    const map = new Map();
    for (const d of slip?.denominations || []) {
      map.set(Number(d.denomination), Number(d.quantity || 0));
    }
    for (const w of slip?.withdrawals || []) {
      for (const wd of w.denominations || []) {
        const key = Number(wd.denomination);
        if (map.has(key)) {
          map.set(key, Math.max(0, (map.get(key) || 0) - Number(wd.quantity || 0)));
        }
      }
    }
    return map;
  }, [slip]);

  const totalAmount = useMemo(
    () =>
      STANDARD_DENOMINATIONS.reduce(
        (sum, note) => sum + note * (Number(counts[note]) || 0),
        0
      ),
    [counts]
  );

  const totalNotes = STANDARD_DENOMINATIONS.reduce(
    (sum, note) => sum + (Number(counts[note]) || 0),
    0
  );

  const handleQtyChange = (note, val) => {
    const maxOnSlip = bagAvailableMap.size > 0 ? bagAvailableMap.get(note) ?? Infinity : Infinity;
    const parsed = Math.min(maxOnSlip, Math.max(0, parseInt(val, 10) || 0));
    setCounts((prev) => ({ ...prev, [note]: parsed }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError("");
    if (!slip?._id) {
      setError("No bank slip selected.");
      return;
    }
    if (totalAmount <= 0) {
      setError("Withdrawal amount must be greater than ₹0.00.");
      return;
    }
    if (totalAmount > slipAvailableAmount + 0.005) {
      setError(`Withdrawal exceeds remaining slip cash (${formatCurrency(slipAvailableAmount)}).`);
      return;
    }
    if (!narration.trim()) {
      setError("Narration / reason for withdrawal is required.");
      return;
    }

    const withdrawDenominations = STANDARD_DENOMINATIONS.map((note) => ({
      denomination: note,
      quantity: Number(counts[note]) || 0,
    })).filter((d) => d.quantity > 0);

    try {
      await withdrawFromBankDepositSlip(slip._id, {
        amount: totalAmount,
        denominations: withdrawDenominations,
        narration: narration.trim(),
      });
      uiToast.success(
        "Partial Withdrawal Recorded",
        `Withdrew ${formatCurrency(totalAmount)} back from Slip ${slip.slipNumber || ""}.`
      );
      onSuccess?.();
      onClose?.();
    } catch (err) {
      const msg = typeof err === "string" ? err : err?.message || "Withdrawal failed.";
      setError(msg);
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Partial Withdrawal From Deposit Slip</UIModalTitle>
          {slip?.slipNumber && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {slip.slipNumber}
            </span>
          )}
          <UIBadge size="xs" color="warning" variant="soft">
            Cash-In-Transit → Expenses / Reserve
          </UIBadge>
        </div>
        <UIModalDescription>
          Withdraw specific currency notes from a prepared deposit bag prior to bank confirmation.
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Info & Reason Column */}
        <aside className="lg:col-span-4 xl:col-span-4 max-h-[32vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning border border-warning/25">
                <HandCoins className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-text-muted">Available on Slip</div>
                <div className="text-lg font-bold font-mono tabular-nums text-success">
                  {formatCurrency(slipAvailableAmount)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Withdraw Now</span>
                <span className="text-base font-bold font-mono tabular-nums text-error">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-border/60 text-[11px]">
                <span className="text-text-muted">Remaining After Withdraw</span>
                <span className="font-mono font-semibold tabular-nums text-text">
                  {formatCurrency(Math.max(0, slipAvailableAmount - totalAmount))}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <UIInput
              label="Withdrawal Narration *"
              size="sm"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              placeholder="Explain why cash is withdrawn from slip..."
              disabled={isSubmitting}
            />
          </div>
        </aside>

        {/* Right Denomination Table */}
        <form
          id="withdraw-bds-form"
          onSubmit={handleSubmit}
          className="lg:col-span-8 xl:col-span-8 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4"
        >
          {(error || apiError) && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft p-3 text-xs text-error flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error || apiError}</span>
            </div>
          )}

          <UIScrollableTableCard
            className="flex-1 min-h-0"
            header={
              <>
                <div className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Select Withdrawn Notes
                </div>
                <UIButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={isSubmitting || totalAmount <= 0}
                  onClick={() => setCounts({ ...EMPTY_COUNTS })}
                  startIcon={<RotateCcw className="size-3" />}
                >
                  Clear Notes
                </UIButton>
              </>
            }
          >
            <UITableHeader sticky>
              <UITableRow hoverable={false} className="border-b-0">
                <UITableHead className="py-2.5 px-4 text-[10.5px]">Currency Note</UITableHead>
                <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                  On Slip
                </UITableHead>
                <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                  Withdraw Qty
                </UITableHead>
                <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                  Subtotal
                </UITableHead>
              </UITableRow>
            </UITableHeader>
            <UITableBody>
              {STANDARD_DENOMINATIONS.map((note) => {
                const qty = Number(counts[note]) || 0;
                const availOnSlip = bagAvailableMap.has(note) ? bagAvailableMap.get(note) : null;
                return (
                  <UITableRow key={note}>
                    <UITableCell mono className="py-2 px-4 text-xs font-bold text-text">
                      ₹{note}
                    </UITableCell>
                    <UITableCell align="center" mono className="py-2 px-4 text-xs text-text-muted">
                      {availOnSlip !== null ? availOnSlip : "—"}
                    </UITableCell>
                    <UITableCell align="center" className="py-2 px-4">
                      <input
                        type="number"
                        min={0}
                        max={availOnSlip ?? undefined}
                        value={qty === 0 ? "" : qty}
                        onChange={(e) => handleQtyChange(note, e.target.value)}
                        disabled={isSubmitting || availOnSlip === 0}
                        placeholder="0"
                        className="w-20 text-center font-mono text-xs font-semibold border border-border rounded-lg py-1 bg-surface focus:border-primary outline-none disabled:opacity-40"
                      />
                    </UITableCell>
                    <UITableCell align="right" mono className="py-2 px-4 text-xs font-bold text-text tabular-nums">
                      {qty > 0 ? formatCurrency(note * qty) : "—"}
                    </UITableCell>
                  </UITableRow>
                );
              })}
            </UITableBody>
            <tfoot>
              <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                <td colSpan={2} className="py-2.5 px-4 text-text">
                  Total Withdrawal Amount
                </td>
                <td className="py-2.5 px-4 text-center font-mono">{totalNotes} pcs</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-error">
                  {formatCurrency(totalAmount)}
                </td>
              </tr>
            </tfoot>
          </UIScrollableTableCard>
        </form>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <span className="text-xs text-text-muted hidden sm:inline">
          * Reverses remaining bag Cash-In-Transit amount proportionally.
        </span>
        <div className="flex items-center gap-2 ml-auto">
          <UIButton variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            form="withdraw-bds-form"
            variant="primary"
            isLoading={isSubmitting}
            loadingText="Withdrawing..."
            disabled={totalAmount <= 0 || isSubmitting}
            startIcon={<Save className="size-3.5" />}
          >
            Confirm Withdrawal ({formatCurrency(totalAmount)})
          </UIButton>
        </div>
      </UIModalFooter>
    </>
  );
};

const WithdrawFromSlipModal = ({ isOpen, onClose, slip, onSuccess }) => {
  return (
    <UIModal
      isOpen={Boolean(isOpen && slip)}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && slip && (
        <WithdrawFromSlipContent
          key={String(slip._id || slip.slipNumber || "withdraw")}
          onClose={onClose}
          slip={slip}
          onSuccess={onSuccess}
        />
      )}
    </UIModal>
  );
};

export default WithdrawFromSlipModal;
