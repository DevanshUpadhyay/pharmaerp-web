// src/features/finance/treasury/cash-management/branch-cash/components/DepositModal.jsx

import React, { useState, useEffect } from "react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIAlert,
} from "@/components/ui";
import {
  ArrowDownToLine,
  Building2,
  Wallet,
  Info,
  FileText,
  Banknote,
  BarChart3,
  Coins,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { useBranchCash } from "../hooks/useBranchCash";
import useBranch from "@/features/branch/hooks/useBranch";

const DENOMINATIONS_CONFIG = [
  { note: 500, label: "₹ 500", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 200, label: "₹ 200", color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 100, label: "₹ 100", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 50,  label: "₹ 50",  color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 20,  label: "₹ 20",  color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 10,  label: "₹ 10",  color: "bg-error-soft text-error border-error/25", icon: "P" },
  { note: 5,   label: "₹ 5",   color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 2,   label: "₹ 2",   color: "bg-surface-alt text-text border-border", icon: "i" },
  { note: 1,   label: "₹ 1",   color: "bg-surface-alt text-text border-border", icon: "i" },
];

const formatCurrency = (val) =>
  `₹ ${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const DepositModal = ({ isOpen, onClose }) => {
  const { currentBranch } = useBranch();
  const {
    currentBranchCash,
    depositCash,
    depositStatus,
    error: apiError,
    resetStatus,
  } = useBranchCash();

  const [counts, setCounts] = useState(
    DENOMINATIONS_CONFIG.reduce((acc, d) => ({ ...acc, [d.note]: 0 }), {})
  );
  const [narration, setNarration] = useState("");
  const [validationError, setValidationError] = useState("");

  const isSubmitting = depositStatus === "loading";
  const isShiftOpen = Boolean(currentBranchCash?.currentShiftId);
  const currentRunningCash = Number(currentBranchCash?.runningCash || 0);

  useEffect(() => {
    if (isOpen) {
      setCounts(
        DENOMINATIONS_CONFIG.reduce((acc, d) => ({ ...acc, [d.note]: 0 }), {})
      );
      setNarration("");
      setValidationError("");
      if (typeof resetStatus === "function") resetStatus();
    }
  }, [isOpen, resetStatus]);

  useEffect(() => {
    if (depositStatus === "success") {
      onClose();
      if (typeof resetStatus === "function") resetStatus();
    }
  }, [depositStatus, onClose, resetStatus]);

  const totalDepositAmount = DENOMINATIONS_CONFIG.reduce((sum, d) => {
    const qty = Number(counts[d.note]) || 0;
    return sum + d.note * qty;
  }, 0);

  const projectedRunningCash = currentRunningCash + totalDepositAmount;

  const handleCountChange = (note, rawVal) => {
    const cleaned = String(rawVal).replace(/\D/g, "");
    const qty = cleaned === "" ? 0 : Math.max(0, parseInt(cleaned, 10));
    setCounts((prev) => ({ ...prev, [note]: qty }));
  };

  const handleStep = (note, delta) => {
    setCounts((prev) => {
      const current = Number(prev[note]) || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [note]: next };
    });
  };

  const handleSubmit = async () => {
    if (!currentBranch?._id) {
      setValidationError("No active branch selected.");
      return;
    }
    if (!isShiftOpen) {
      setValidationError("Active shift is required for running cash deposits.");
      return;
    }
    if (totalDepositAmount <= 0) {
      setValidationError("Deposit amount must be greater than zero.");
      return;
    }

    const depositDenominations = DENOMINATIONS_CONFIG.map((d) => ({
      denomination: d.note,
      count: Number(counts[d.note]) || 0,
      quantity: Number(counts[d.note]) || 0,
      amount: (Number(counts[d.note]) || 0) * d.note,
    })).filter((d) => d.count > 0);

    const payload = {
      branchId: currentBranch._id,
      amount: totalDepositAmount,
      denominations: depositDenominations,
      narration: narration.trim(),
    };

    try {
      await depositCash(payload).unwrap();
      onClose();
    } catch {
      // Error handled via Redux state
    }
  };

  if (!isOpen) return null;

  const branchName = currentBranch?.name || "Makati Branch";
  const branchCode =
    currentBranch?.code ||
    currentBranch?.branchCode ||
    (currentBranch?._id ? `MB-${String(currentBranch._id).slice(-3).toUpperCase()}` : "MB-001");

  return (
    <UIModal
      isOpen={isOpen}
      onClose={isSubmitting ? undefined : onClose}
      size="2xl"
      className="w-[960px] max-w-[96vw] max-h-[92vh] flex flex-col overflow-hidden select-none"
    >
      {/* ── Modal Header: Green Icon + Title + Subtitle ── */}
      <UIModalHeader className="border-b border-border/80 px-6 py-4.5 bg-surface shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="size-11 rounded-2xl bg-primary text-primary-contrast flex items-center justify-center shadow-xs shrink-0">
            <ArrowDownToLine className="size-5" />
          </div>
          <div>
            <UIModalTitle className="text-xl font-bold text-text tracking-tight">
              Deposit Cash
            </UIModalTitle>
            <p className="text-xs text-text-muted mt-0.5">
              Add cash to the running cash drawer for this branch.
            </p>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="p-6 overflow-y-auto space-y-4 bg-bg flex-1">
        {/* Error Alert */}
        {(validationError || apiError) && (
          <UIAlert
            intent="danger"
            title="Deposit Error"
            description={validationError || apiError}
            onClose={() => setValidationError("")}
          />
        )}

        {/* ── 2-Column Main Section ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ══════════ LEFT COLUMN: Branch Info, Running Cash, Narration (5 Cols) ══════════ */}
          <div className="lg:col-span-5 space-y-4">
            {/* Card 1: Branch */}
            <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
              <div className="size-10 rounded-xl bg-surface-alt text-text-muted flex items-center justify-center shrink-0">
                <Building2 className="size-5" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-text-muted">Branch</div>
                <div className="text-sm font-bold text-text">{branchName}</div>
                <div className="text-[11px] text-text-muted font-mono">{branchCode}</div>
              </div>
            </div>

            {/* Card 2: Current Running Cash + Info Callout */}
            <div className="bg-surface rounded-2xl border border-border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                  <Wallet className="size-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-text-muted">
                    Current Running Cash
                  </div>
                  <div className="text-2xl font-black font-mono text-primary">
                    {formatCurrency(currentRunningCash)}
                  </div>
                </div>
              </div>

              {/* Blue Info Callout */}
              <div className="bg-info-soft border border-info/25 rounded-xl p-3 flex items-start gap-2.5">
                <div className="size-5 rounded-full bg-primary text-primary-contrast flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <Info className="size-3 stroke-[2.5]" />
                </div>
                <p className="text-[11px] text-info/90 leading-relaxed">
                  This amount will be increased in the running cash drawer after deposit.
                </p>
              </div>
            </div>

            {/* Card 3: Narration / Purpose */}
            <div className="bg-surface rounded-2xl border border-border p-4 space-y-2 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-text">
                <FileText className="size-4 text-text-muted" />
                <span>Narration / Purpose</span>
              </div>
              <div className="relative pt-1">
                <textarea
                  value={narration}
                  onChange={(e) => setNarration(e.target.value.slice(0, 500))}
                  placeholder="Enter deposit reason (e.g. additional cash, bank withdrawal, etc.)"
                  disabled={isSubmitting}
                  rows={4}
                  className="w-full text-xs bg-surface border border-border rounded-xl p-3 outline-none focus:border-primary transition resize-none placeholder:text-text-muted/60"
                />
                <span className="absolute bottom-2.5 right-3 text-[10px] text-text-muted font-mono">
                  {narration.length}/500
                </span>
              </div>
            </div>
          </div>

          {/* ══════════ RIGHT COLUMN: Denominations Stepper Table (7 Cols) ══════════ */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-xs">
              <div className="px-4 py-3 border-b border-border bg-surface-alt/50 flex items-center gap-2">
                <Banknote className="size-4 text-primary" />
                <span className="text-xs font-bold text-text">Denominations</span>
              </div>

              {/* Table Headers */}
              <div className="grid grid-cols-12 px-4 py-2 border-b border-border/80 text-[11px] font-bold text-text-muted uppercase tracking-wider bg-surface-alt/30">
                <div className="col-span-4">Denomination</div>
                <div className="col-span-4 text-center">Count</div>
                <div className="col-span-4 text-right">Subtotal</div>
              </div>

              {/* Rows */}
              <div className="divide-y divide-border/50">
                {DENOMINATIONS_CONFIG.map((d) => {
                  const count = Number(counts[d.note]) || 0;
                  const subtotal = d.note * count;

                  return (
                    <div
                      key={d.note}
                      className="grid grid-cols-12 px-4 py-2 items-center hover:bg-surface-alt/30 transition text-xs"
                    >
                      {/* Denomination Pill */}
                      <div className="col-span-4 flex items-center gap-2">
                        <span
                          className={`size-6 rounded-md flex items-center justify-center text-[10px] font-bold border ${d.color}`}
                        >
                          {d.icon}
                        </span>
                        <span className="font-bold text-text">{d.label}</span>
                      </div>

                      {/* Stepper Count Input */}
                      <div className="col-span-4 flex items-center justify-center">
                        <div className="flex items-center border border-border rounded-lg bg-surface shadow-2xs overflow-hidden w-28">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={count === 0 ? "0" : count}
                            onChange={(e) => handleCountChange(d.note, e.target.value)}
                            disabled={isSubmitting}
                            className="w-full text-center font-mono font-semibold text-xs py-1.5 px-2 bg-transparent outline-none text-text"
                          />
                          <div className="flex flex-col border-l border-border shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStep(d.note, 1)}
                              disabled={isSubmitting}
                              className="px-1.5 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text transition-colors cursor-pointer"
                            >
                              <ChevronUp className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStep(d.note, -1)}
                              disabled={isSubmitting || count <= 0}
                              className="px-1.5 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text transition-colors cursor-pointer disabled:opacity-30"
                            >
                              <ChevronDown className="size-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Subtotal */}
                      <div className="col-span-4 text-right font-mono font-bold text-xs text-text">
                        {formatCurrency(subtotal)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* ── Bottom Summary Row: Total Deposit Amount & Projected Running Cash ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {/* Card 1: Total Deposit Amount */}
          <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
            <div className="size-11 rounded-2xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Coins className="size-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-text-muted">
                Total Deposit Amount
              </div>
              <div className="text-2xl font-black font-mono text-primary">
                {formatCurrency(totalDepositAmount)}
              </div>
            </div>
          </div>

          {/* Card 2: Projected Running Cash */}
          <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
            <div className="size-11 rounded-2xl bg-info-soft text-info flex items-center justify-center shrink-0">
              <BarChart3 className="size-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-text-muted">
                Projected Running Cash
              </div>
              <div className="text-2xl font-black font-mono text-primary">
                {formatCurrency(projectedRunningCash)}
              </div>
            </div>
          </div>
        </div>
      </UIModalBody>

      {/* ── Modal Footer ── */}
      <UIModalFooter className="border-t border-border/80 px-6 py-4 bg-surface flex items-center justify-between shrink-0">
        <UIButton
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
          className="px-5 py-2 rounded-xl text-xs font-bold"
        >
          Cancel
        </UIButton>

        <UIButton
          type="button"
          onClick={handleSubmit}
          disabled={isSubmitting || totalDepositAmount <= 0}
          isLoading={isSubmitting}
          startIcon={<ArrowDownToLine className="size-4" />}
          className="px-6 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-bold shadow-xs cursor-pointer"
        >
          Deposit Cash
        </UIButton>
      </UIModalFooter>
    </UIModal>
  );
};

export default DepositModal;
