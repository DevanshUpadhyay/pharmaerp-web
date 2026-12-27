import { Minus, Plus, RotateCcw, Sparkles } from "lucide-react";
import {
  COMPANY_CASH_DENOMINATIONS,
  decomposeCashAmount,
} from "../constants/companyCash.constant";

const formatINR = (val) =>
  `₹${(Number(val) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const CompanyCashDenominationPicker = ({
  qtyMap = {},
  onChange,
  availableMap = null,
  targetAmount = null,
  disabled = false,
  compact = false,
}) => {
  const total = COMPANY_CASH_DENOMINATIONS.reduce(
    (sum, d) => sum + d * Math.max(0, Math.floor(Number(qtyMap[d]) || 0)),
    0,
  );

  const setQty = (denom, nextVal) => {
    const raw = Math.max(0, Math.floor(Number(nextVal) || 0));
    const maxAvail = availableMap ? Math.max(0, Number(availableMap[denom]) || 0) : Infinity;
    const clamped = Math.min(raw, maxAvail);
    onChange({ ...qtyMap, [denom]: clamped });
  };

  const handleAutoFill = () => {
    if (!targetAmount || Number(targetAmount) <= 0) return;
    if (!availableMap) {
      onChange(decomposeCashAmount(targetAmount));
      return;
    }
    let rem = Math.round(Number(targetAmount) || 0);
    const next = {};
    for (const d of COMPANY_CASH_DENOMINATIONS) {
      const avail = Math.max(0, Math.floor(Number(availableMap[d]) || 0));
      const use = Math.min(avail, Math.floor(rem / d));
      next[d] = use;
      rem -= use * d;
    }
    onChange(next);
  };

  const handleFillAllAvailable = () => {
    if (!availableMap) return;
    const next = {};
    for (const d of COMPANY_CASH_DENOMINATIONS) {
      next[d] = Math.max(0, Math.floor(Number(availableMap[d]) || 0));
    }
    onChange(next);
  };

  const handleReset = () => {
    const next = {};
    for (const d of COMPANY_CASH_DENOMINATIONS) next[d] = 0;
    onChange(next);
  };

  const diff =
    targetAmount !== null && targetAmount !== undefined && Number(targetAmount) > 0
      ? Math.round((total - Number(targetAmount)) * 100) / 100
      : null;

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-surface-alt/70 border-b border-border">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          Note Breakdown
        </div>
        <div className="flex items-center gap-1.5">
          {Number(targetAmount) > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleAutoFill}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-border bg-bg text-text hover:bg-surface-alt disabled:opacity-50"
            >
              <Sparkles className="size-3" />
              Auto-fill notes
            </button>
          )}
          {availableMap && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleFillAllAvailable}
              className="px-2 py-1 rounded text-[11px] font-medium border border-border bg-bg text-text hover:bg-surface-alt disabled:opacity-50"
            >
              Fill Available
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-border bg-bg text-text-muted hover:text-text disabled:opacity-50"
          >
            <RotateCcw className="size-3" />
            Reset
          </button>
        </div>
      </div>

      <div className="divide-y divide-border/50">
        {COMPANY_CASH_DENOMINATIONS.map((denom) => {
          const qty = Math.max(0, Math.floor(Number(qtyMap[denom]) || 0));
          const avail = availableMap ? Math.max(0, Number(availableMap[denom]) || 0) : null;
          const subtotal = denom * qty;

          return (
            <div
              key={denom}
              className={`grid items-center gap-2 px-3 ${compact ? "py-1.5" : "py-2"} ${
                availableMap ? "grid-cols-12" : "grid-cols-10"
              }`}
            >
              <div className="col-span-3 font-mono text-xs font-semibold text-text">
                ₹{denom}
              </div>
              {availableMap && (
                <div className="col-span-2 text-center font-mono text-[11px] text-text-muted">
                  Avail: {avail}
                </div>
              )}
              <div className={`${availableMap ? "col-span-4" : "col-span-4"} flex items-center justify-center gap-1`}>
                <button
                  type="button"
                  disabled={disabled || qty <= 0}
                  onClick={() => setQty(denom, qty - 1)}
                  className="size-6 rounded border border-border bg-bg flex items-center justify-center text-text hover:bg-surface-alt disabled:opacity-40"
                >
                  <Minus className="size-3" />
                </button>
                <input
                  type="number"
                  min={0}
                  max={avail !== null ? avail : undefined}
                  disabled={disabled}
                  value={qty === 0 ? "" : qty}
                  placeholder="0"
                  onChange={(e) => setQty(denom, e.target.value)}
                  className="w-16 h-6 text-center font-mono text-xs rounded border border-border bg-bg text-text focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  disabled={disabled || (avail !== null && qty >= avail)}
                  onClick={() => setQty(denom, qty + 1)}
                  className="size-6 rounded border border-border bg-bg flex items-center justify-center text-text hover:bg-surface-alt disabled:opacity-40"
                >
                  <Plus className="size-3" />
                </button>
              </div>
              <div className="col-span-3 text-right font-mono text-xs font-medium text-text">
                {formatINR(subtotal)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-surface-alt/70 border-t border-border">
        <div className="text-xs text-text-muted">
          {diff !== null && (
            <span
              className={`font-medium ${
                Math.abs(diff) <= 0.01 ? "text-success" : "text-warning"
              }`}
            >
              {Math.abs(diff) <= 0.01
                ? "Matches declared amount"
                : diff > 0
                  ? `Over by ${formatINR(diff)}`
                  : `Short by ${formatINR(Math.abs(diff))}`}
            </span>
          )}
        </div>
        <div className="text-xs font-bold font-mono text-text">
          Total: {formatINR(total)}
        </div>
      </div>
    </div>
  );
};

export default CompanyCashDenominationPicker;
