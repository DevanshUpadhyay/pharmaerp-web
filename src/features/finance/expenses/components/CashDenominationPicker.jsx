import { useMemo } from "react";
import {
  Banknote,
  Wallet,
  BarChart3,
  Wand2,
  RotateCcw,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { UIButton } from "@/components/ui";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import { STANDARD_DENOMINATIONS, round2 } from "../constants/expense.constant";

const DENOMINATION_ROWS = [
  { note: 500, label: "₹ 500", badgeClass: "bg-primary-soft text-primary border-primary/25", symbol: "₹" },
  { note: 200, label: "₹ 200", badgeClass: "bg-warning-soft text-warning border-warning/25", symbol: "₹" },
  { note: 100, label: "₹ 100", badgeClass: "bg-primary-soft text-primary border-primary/25", symbol: "₹" },
  { note: 50, label: "₹ 50", badgeClass: "bg-primary-soft text-primary border-primary/25", symbol: "₹" },
  { note: 20, label: "₹ 20", badgeClass: "bg-warning-soft text-warning border-warning/25", symbol: "₹" },
  { note: 10, label: "₹ 10", badgeClass: "bg-error-soft text-error border-error/25", symbol: "₹" },
  { note: 5, label: "₹ 5", badgeClass: "bg-primary-soft text-primary border-primary/25", symbol: "₹" },
  { note: 2, label: "₹ 2", badgeClass: "bg-surface-alt text-text border-border", symbol: "•" },
  { note: 1, label: "₹ 1", badgeClass: "bg-surface-alt text-text border-border", symbol: "•" },
];

const decomposeGreedy = (amount, availableMap) => {
  let remaining = Math.round(Number(amount) || 0);
  const result = {};
  for (const denom of STANDARD_DENOMINATIONS) {
    if (remaining <= 0) break;
    const avail = availableMap.has(denom) ? availableMap.get(denom) : 0;
    const needed = Math.floor(remaining / denom);
    const take = Math.min(needed, Math.max(0, avail));
    if (take > 0) {
      result[denom] = take;
      remaining -= take * denom;
    }
  }
  return result;
};

/**
 * Structured denomination stepper table (Withdraw / Cash-Exchange pattern).
 * Clamps note quantities directly against available drawer/vault counts on input & step.
 */
export const CashDenominationPicker = ({
  targetAmount = 0,
  availableDenominations = [],
  availableBalance = null,
  partitionLabel = "Running Drawer",
  value = [],
  onChange,
  disabled = false,
}) => {
  const availableMap = useMemo(() => {
    const map = new Map();
    for (const d of availableDenominations || []) {
      const denom = Number(d?.denomination);
      if (denom > 0) {
        map.set(denom, Math.max(0, Math.floor(Number(d?.quantity ?? d?.count ?? 0))));
      }
    }
    return map;
  }, [availableDenominations]);

  const currentMap = useMemo(() => {
    const map = new Map();
    for (const d of value || []) {
      const denom = Number(d?.denomination);
      if (denom > 0) {
        const avail = availableMap.get(denom) ?? 0;
        const clamped = Math.min(avail, Math.max(0, Math.floor(Number(d?.quantity ?? d?.count ?? 0))));
        if (clamped > 0) {
          map.set(denom, clamped);
        }
      }
    }
    return map;
  }, [value, availableMap]);

  const drawerTotal = useMemo(() => {
    if (availableBalance !== null && availableBalance !== undefined) {
      return round2(Math.max(0, Number(availableBalance) || 0));
    }
    let sum = 0;
    for (const [d, qty] of availableMap.entries()) {
      sum += d * qty;
    }
    return round2(sum);
  }, [availableBalance, availableMap]);

  const totalEntered = useMemo(() => {
    let sum = 0;
    for (const [d, qty] of currentMap.entries()) {
      sum += d * qty;
    }
    return round2(sum);
  }, [currentMap]);

  const totalNotes = useMemo(() => {
    let pcs = 0;
    for (const qty of currentMap.values()) {
      pcs += qty;
    }
    return pcs;
  }, [currentMap]);

  const target = round2(Math.max(0, Number(targetAmount) || 0));
  const diff = round2(target - totalEntered);
  const remainingDrawerBalance = Math.max(0, round2(drawerTotal - totalEntered));
  const hasFractionalTarget = Math.abs(target - Math.round(target)) >= 0.01;
  const isMatched = target > 0 && Math.abs(diff) < 0.01;
  const drawerShortForTarget = target > 0 && drawerTotal + 0.005 < target;

  const emitMap = (nextMap) => {
    const rows = STANDARD_DENOMINATIONS.filter((d) => (nextMap.get(d) || 0) > 0).map((d) => {
      const qty = nextMap.get(d);
      return { denomination: d, quantity: qty, subtotal: d * qty };
    });
    onChange?.(rows);
  };

  const handleCountChange = (denom, rawVal) => {
    const avail = availableMap.get(denom) ?? 0;
    const cleaned = String(rawVal || "").replace(/\D/g, "");
    const parsed = cleaned === "" ? 0 : Math.max(0, parseInt(cleaned, 10));
    const clamped = Math.min(avail, parsed);
    const next = new Map(currentMap);
    if (clamped > 0) next.set(denom, clamped);
    else next.delete(denom);
    emitMap(next);
  };

  const handleStep = (denom, delta) => {
    const avail = availableMap.get(denom) ?? 0;
    const current = currentMap.get(denom) || 0;
    const nextQty = Math.min(avail, Math.max(0, current + delta));
    const next = new Map(currentMap);
    if (nextQty > 0) next.set(denom, nextQty);
    else next.delete(denom);
    emitMap(next);
  };

  const handleAutoFill = () => {
    const decomposed = decomposeGreedy(target, availableMap);
    const next = new Map();
    Object.entries(decomposed).forEach(([k, v]) => {
      if (v > 0) next.set(Number(k), v);
    });
    emitMap(next);
  };

  const handleClear = () => {
    onChange?.([]);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-surface p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Wallet className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-text-muted truncate">
              Available Balance ({partitionLabel})
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-primary truncate">
              {formatCurrency(drawerTotal)}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-xl bg-info-soft text-info flex items-center justify-center shrink-0">
            <BarChart3 className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-text-muted truncate">
              Remaining After Payout
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-text truncate">
              {formatCurrency(remainingDrawerBalance)}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden shadow-2xs">
        <div className="px-4 py-2.5 border-b border-border bg-surface-alt/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Banknote className="size-4 text-primary" />
            <span className="text-xs font-bold text-text">Cash Denominations</span>
            <span className="text-[11px] text-text-muted hidden sm:inline">
              (counts capped at available drawer notes)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <UIButton
              type="button"
              variant="outline"
              size="xs"
              disabled={disabled || target <= 0 || drawerTotal <= 0}
              startIcon={<Wand2 className="size-3" />}
              onClick={handleAutoFill}
            >
              Auto-Fill
            </UIButton>
            <UIButton
              type="button"
              variant="ghost"
              size="xs"
              disabled={disabled || totalEntered === 0}
              startIcon={<RotateCcw className="size-3" />}
              onClick={handleClear}
            >
              Clear
            </UIButton>
          </div>
        </div>

        <div className="grid grid-cols-12 px-4 py-2 border-b border-border/80 text-[10.5px] font-bold text-text-muted uppercase tracking-wider bg-surface-alt/30">
          <div className="col-span-4">Denomination</div>
          <div className="col-span-2 text-center">Available</div>
          <div className="col-span-3 text-center">Pay Count</div>
          <div className="col-span-3 text-right">Subtotal</div>
        </div>

        <div className="divide-y divide-border/50">
          {DENOMINATION_ROWS.map((d) => {
            const avail = availableMap.get(d.note) ?? 0;
            const qty = currentMap.get(d.note) || 0;
            const subtotal = d.note * qty;
            const outOfStock = avail <= 0;

            return (
              <div
                key={d.note}
                className={cn(
                  "grid grid-cols-12 px-4 py-2 items-center text-xs transition-colors",
                  qty > 0 ? "bg-primary-soft/15" : "hover:bg-surface-alt/30"
                )}
              >
                <div className="col-span-4 flex items-center gap-2">
                  <span
                    className={cn(
                      "size-6 rounded-md flex items-center justify-center text-[10px] font-bold border shrink-0",
                      d.badgeClass
                    )}
                  >
                    {d.symbol}
                  </span>
                  <span className="font-bold font-mono text-text">{d.label}</span>
                </div>

                <div
                  className={cn(
                    "col-span-2 text-center font-mono font-semibold text-xs",
                    outOfStock ? "text-error" : "text-text-muted"
                  )}
                >
                  {avail}
                </div>

                <div className="col-span-3 flex items-center justify-center">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStep(d.note, -1)}
                      disabled={disabled || qty <= 0}
                      className="size-6 rounded-md bg-surface border border-border text-text hover:bg-surface-alt disabled:opacity-30 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Minus className="size-3" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={qty === 0 ? "0" : String(qty)}
                      disabled={disabled || outOfStock}
                      onChange={(e) => handleCountChange(d.note, e.target.value)}
                      className={cn(
                        "w-12 h-6 text-center text-xs font-bold font-mono bg-bg border rounded-md focus:border-primary outline-none disabled:opacity-40",
                        qty > 0 ? "border-primary/40 text-text" : "border-border text-text-muted"
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => handleStep(d.note, 1)}
                      disabled={disabled || outOfStock || qty >= avail}
                      className="size-6 rounded-md bg-surface border border-border text-text hover:bg-surface-alt disabled:opacity-30 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>
                </div>

                <div
                  className={cn(
                    "col-span-3 text-right font-mono font-bold text-xs tabular-nums",
                    qty > 0 ? "text-text" : "text-text-muted"
                  )}
                >
                  {qty > 0 ? formatCurrency(subtotal) : "—"}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className={cn(
            "px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs",
            isMatched
              ? "bg-success-soft border-success/20 text-success"
              : drawerShortForTarget || diff < -0.01
                ? "bg-warning-soft border-warning/25 text-warning"
                : "bg-surface-alt/40 border-border text-text-muted"
          )}
        >
          <div className="flex items-center gap-1.5 font-medium">
            {isMatched ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <AlertCircle className="size-4 shrink-0" />
            )}
            <span>
              {drawerShortForTarget
                ? `Drawer has only ${formatCurrency(drawerTotal)} available (short of ${formatCurrency(target)} cash target). Switch to Bank.`
                : isMatched
                  ? `Denominations matched (${totalNotes} note${totalNotes === 1 ? "" : "s"}).`
                  : hasFractionalTarget
                    ? "Cash payouts use whole-rupee notes (switch to Bank or apply Round Off)."
                    : diff > 0
                      ? `Remaining to allocate: ${formatCurrency(diff)}`
                      : `Over-allocated target by: ${formatCurrency(Math.abs(diff))}`}
            </span>
          </div>
          <div className="font-mono font-bold text-text tabular-nums">
            {formatCurrency(totalEntered)} / {formatCurrency(target)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CashDenominationPicker;
