import React, { useMemo } from "react";
import { Wand2, RotateCcw, AlertCircle, CheckCircle2 } from "lucide-react";
import { UIButton } from "@/components/ui";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import { STANDARD_DENOMINATIONS, round2 } from "../constants/expense.constant";

const decomposeGreedy = (amount, availableMap) => {
  let remaining = Math.round(Number(amount) || 0);
  const result = {};
  for (const d of STANDARD_DENOMINATIONS) {
    if (remaining <= 0) break;
    const avail = availableMap.has(d) ? availableMap.get(d) : Infinity;
    const needed = Math.floor(remaining / d);
    const take = Math.min(needed, Math.max(0, avail));
    if (take > 0) {
      result[d] = take;
      remaining -= take * d;
    }
  }
  return result;
};

export const ExpenseDenominationGrid = ({
  targetAmount = 0,
  availableDenominations = [],
  value = [],
  onChange,
  disabled = false,
  compact = false,
}) => {
  const availableMap = useMemo(() => {
    const map = new Map();
    for (const d of availableDenominations || []) {
      const denom = Number(d?.denomination);
      if (denom > 0) {
        map.set(denom, Math.max(0, Number(d?.quantity) || 0));
      }
    }
    return map;
  }, [availableDenominations]);

  const currentMap = useMemo(() => {
    const map = new Map();
    for (const d of value || []) {
      const denom = Number(d?.denomination);
      if (denom > 0) {
        map.set(denom, Math.max(0, Math.floor(Number(d?.quantity) || 0)));
      }
    }
    return map;
  }, [value]);

  const totalEntered = useMemo(() => {
    let sum = 0;
    for (const [d, qty] of currentMap.entries()) {
      sum += d * qty;
    }
    return round2(sum);
  }, [currentMap]);

  const hasOverdraft = useMemo(() => {
    if (availableMap.size === 0) return false;
    for (const [d, qty] of currentMap.entries()) {
      const avail = availableMap.get(d) ?? 0;
      if (qty > avail) return true;
    }
    return false;
  }, [availableMap, currentMap]);

  const target = round2(targetAmount);
  const diff = round2(target - totalEntered);
  const isMatched = target > 0 && Math.abs(diff) < 0.01 && !hasOverdraft;
  const hasFractionalTarget = Math.abs(target - Math.round(target)) >= 0.01;

  const emitMap = (nextMap) => {
    const rows = STANDARD_DENOMINATIONS.filter((d) => (nextMap.get(d) || 0) > 0).map((d) => {
      const qty = nextMap.get(d);
      return { denomination: d, quantity: qty, subtotal: d * qty };
    });
    onChange?.(rows);
  };

  const handleQtyChange = (denom, rawVal) => {
    const parsed = rawVal === "" ? 0 : Math.max(0, Math.floor(Number(rawVal) || 0));
    const next = new Map(currentMap);
    if (parsed > 0) next.set(denom, parsed);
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
    <div
      className={cn(
        "rounded-xl border border-border bg-surface-alt/40",
        compact ? "p-2.5 space-y-2" : "p-3 space-y-2.5"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-text">Cash Note Denomination Breakdown</div>
          {!compact && (
            <div className="text-[11px] text-text-muted">
              Select exact notes handed out from drawer to keep physical cash count accurate.
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || target <= 0}
            startIcon={<Wand2 className="size-3.5" />}
            onClick={handleAutoFill}
          >
            Auto-Fill
          </UIButton>
          <UIButton
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || totalEntered === 0}
            startIcon={<RotateCcw className="size-3.5" />}
            onClick={handleClear}
          >
            Clear
          </UIButton>
        </div>
      </div>

      <div
        className={cn(
          compact
            ? "grid grid-cols-3 sm:grid-cols-5 gap-1.5"
            : "grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2"
        )}
      >
        {STANDARD_DENOMINATIONS.map((denom) => {
          const qty = currentMap.get(denom) || 0;
          const avail = availableMap.has(denom) ? availableMap.get(denom) : null;
          const over = avail !== null && qty > avail;
          return (
            <div
              key={denom}
              className={cn(
                "rounded-lg border bg-surface flex flex-col transition-colors",
                compact ? "p-1.5 gap-0.5" : "p-2 gap-1",
                over ? "border-error bg-error-soft/40" : qty > 0 ? "border-primary/40" : "border-border"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold font-mono text-text">₹{denom}</span>
                {avail !== null && (
                  <span
                    className={cn(
                      "text-[10px] font-mono",
                      over ? "text-error font-semibold" : "text-text-muted"
                    )}
                    title={`Available notes: ${avail}`}
                  >
                    /{avail}
                  </span>
                )}
              </div>
              <input
                type="number"
                min={0}
                step={1}
                disabled={disabled}
                value={qty === 0 ? "" : qty}
                placeholder="0"
                onChange={(e) => handleQtyChange(denom, e.target.value)}
                className={cn(
                  "w-full px-1.5 text-center text-xs font-mono font-semibold rounded-md border border-border bg-bg text-text focus:outline-none focus:ring-1 focus:ring-primary",
                  compact ? "h-7" : "h-8"
                )}
              />
              <div className="text-[10px] font-mono text-text-muted text-right truncate">
                {qty > 0 ? `₹${(denom * qty).toLocaleString("en-IN")}` : "—"}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs border",
          isMatched
            ? "bg-success-soft border-success/20 text-success"
            : hasOverdraft || (totalEntered > 0 && Math.abs(diff) >= 0.01)
              ? "bg-error-soft border-error/20 text-error"
              : "bg-surface border-border text-text-muted"
        )}
      >
        <div className="flex items-center gap-1.5 font-medium">
          {isMatched ? (
            <CheckCircle2 className="size-4 shrink-0" />
          ) : (
            <AlertCircle className="size-4 shrink-0" />
          )}
          <span>
            {hasOverdraft
              ? "Selected note quantity exceeds available balance in drawer."
              : isMatched
                ? "Denominations matched exactly."
                : hasFractionalTarget
                  ? "Cash payments require whole-rupee amounts (use Round Off to remove paise)."
                  : diff > 0
                    ? `Remaining to allocate: ${formatCurrency(diff)}`
                    : `Over-allocated by: ${formatCurrency(Math.abs(diff))}`}
          </span>
        </div>
        <div className="font-mono font-bold text-text">
          {formatCurrency(totalEntered)} / {formatCurrency(target)}
        </div>
      </div>
    </div>
  );
};

export default ExpenseDenominationGrid;
