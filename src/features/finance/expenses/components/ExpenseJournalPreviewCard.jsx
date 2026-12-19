import React from "react";
import { Scale, CheckCircle2, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import { round2 } from "../constants/expense.constant";

export const ExpenseJournalPreviewCard = ({
  expenseAccountName = "Select Expense Category",
  expenseAccountCode = "",
  amounts = {},
  settlementMode = "FULL",
  paidAmount = 0,
  paymentSourceLabel = "",
  categoryKind = "GENERAL",
}) => {
  const taxable = round2(amounts.taxableAmount || 0);
  const gst = round2(amounts.gstAmount || 0);
  const roundOff = round2(amounts.roundOffAmount || 0);
  const total = round2(amounts.totalAmount || 0);
  const paidNow = settlementMode === "UNPAID" ? 0 : Math.min(total, round2(paidAmount));
  const dueNow = Math.max(0, round2(total - paidNow));

  const lines = [];
  if (taxable > 0) {
    lines.push({
      label: expenseAccountName,
      code: expenseAccountCode,
      debit: taxable,
      credit: 0,
    });
  }
  if (gst > 0) {
    lines.push({
      label: "Input GST / Tax Payable",
      code: "TAX-PAYABLE",
      debit: gst,
      credit: 0,
    });
  }
  if (Math.abs(roundOff) >= 0.01) {
    lines.push({
      label: "Round-off Adjustment",
      code: "MISC-EXPENSE",
      debit: roundOff > 0 ? roundOff : 0,
      credit: roundOff < 0 ? Math.abs(roundOff) : 0,
    });
  }
  if (paidNow > 0) {
    lines.push({
      label: paymentSourceLabel || "Cash / Bank Account",
      code: "PAYMENT",
      debit: 0,
      credit: paidNow,
    });
  }
  if (dueNow > 0.005) {
    lines.push({
      label: categoryKind === "SALARY" ? "Salaries Payable" : "Accrued Expenses Payable",
      code: categoryKind === "SALARY" ? "SALARY-PAYABLE" : "SYS-EXPENSE-PAYABLE",
      debit: 0,
      credit: dueNow,
    });
  }

  const totalDr = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCr = round2(lines.reduce((s, l) => s + l.credit, 0));
  const balanced = Math.abs(totalDr - totalCr) < 0.01;

  return (
    <div className="bg-surface border border-border rounded-xl p-4 space-y-3 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-primary-soft border border-primary/20 flex items-center justify-center text-primary">
            <Scale className="size-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-text leading-tight">Live Ledger Posting Preview</h3>
            <p className="text-[11px] text-text-muted">Auto-posts to General Ledger on save</p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border",
            balanced
              ? "bg-success-soft text-success border-success/20"
              : "bg-warning-soft text-warning border-warning/20"
          )}
        >
          {balanced ? <CheckCircle2 className="size-3" /> : <AlertTriangle className="size-3" />}
          {balanced ? "Balanced" : "Check"}
        </span>
      </div>

      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full text-[11.5px]">
          <thead>
            <tr className="bg-surface-alt/70 border-b border-border text-text-muted font-semibold">
              <th className="py-1.5 px-2.5 text-left">Account</th>
              <th className="py-1.5 px-2 text-right">Dr</th>
              <th className="py-1.5 px-2.5 text-right">Cr</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {lines.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-4 px-2.5 text-center text-text-muted">
                  Enter an amount to preview double-entry ledger lines.
                </td>
              </tr>
            ) : (
              lines.map((line, i) => (
                <tr key={i}>
                  <td className="py-1.5 px-2.5">
                    <div className="font-medium text-text truncate max-w-[165px]">{line.label}</div>
                    {line.code && (
                      <div className="text-[10px] font-mono text-text-muted">{line.code}</div>
                    )}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono text-text tabular-nums">
                    {line.debit > 0 ? formatCurrency(line.debit) : "—"}
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-mono text-text tabular-nums">
                    {line.credit > 0 ? formatCurrency(line.credit) : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-surface-alt/70 border-t border-border font-bold text-text">
              <td className="py-1.5 px-2.5">Total</td>
              <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                {formatCurrency(totalDr)}
              </td>
              <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                {formatCurrency(totalCr)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default ExpenseJournalPreviewCard;
