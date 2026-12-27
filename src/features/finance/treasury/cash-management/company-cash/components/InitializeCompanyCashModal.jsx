import { useState, useMemo } from "react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIAlert,
  uiToast,
} from "@/components/ui";
import {
  Coins,
  Building2,
  FileText,
  Info,
  Banknote,
  Save,
  ChevronUp,
  ChevronDown,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { formatCurrency } from "@/utils";
import {
  buildDenominationPayload,
  COMPANY_CASH_DENOMINATIONS,
} from "../constants/companyCash.constant";

const DENOM_CONFIG = [
  { note: 500, label: "₹ 500", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 200, label: "₹ 200", color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 100, label: "₹ 100", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 50, label: "₹ 50", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 20, label: "₹ 20", color: "bg-warning-soft text-warning border-warning/25", icon: "P" },
  { note: 10, label: "₹ 10", color: "bg-error-soft text-error border-error/25", icon: "P" },
  { note: 5, label: "₹ 5", color: "bg-primary-soft text-primary border-primary/25", icon: "P" },
  { note: 2, label: "₹ 2", color: "bg-surface-alt text-text border-border", icon: "i" },
  { note: 1, label: "₹ 1", color: "bg-surface-alt text-text border-border", icon: "i" },
];

const emptyQty = () => Object.fromEntries(COMPANY_CASH_DENOMINATIONS.map((d) => [d, 0]));

const InitializeCompanyCashContent = ({ onClose, onSubmit, company, isLoading }) => {
  const [qtyMap, setQtyMap] = useState(emptyQty);
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState("");

  const denominations = useMemo(() => buildDenominationPayload(qtyMap), [qtyMap]);
  const totalAmount = useMemo(
    () => denominations.reduce((sum, d) => sum + d.subtotal, 0),
    [denominations],
  );

  const handleCountChange = (note, rawVal) => {
    const cleaned = String(rawVal).replace(/\D/g, "");
    const qty = cleaned === "" ? 0 : Math.max(0, parseInt(cleaned, 10));
    setQtyMap((prev) => ({ ...prev, [note]: qty }));
    setFormError("");
  };

  const handleStep = (note, delta) => {
    setQtyMap((prev) => ({
      ...prev,
      [note]: Math.max(0, (Number(prev[note]) || 0) + delta),
    }));
    setFormError("");
  };

  const handleConfirm = async () => {
    setFormError("");
    try {
      await onSubmit({
        openingAmount: totalAmount,
        openingDenominations: denominations,
        narration: narration.trim() || "Company cash opening balance",
      });
      uiToast.success("Company Cash initialized successfully");
      onClose();
    } catch (err) {
      setFormError(typeof err === "string" ? err : err?.message || "Initialization failed");
    }
  };

  const companyName = company?.name || company?.legalName || "Head Office";
  const companyCode = company?.code || company?.companyCode || "HQ";

  return (
    <>
      <UIModalHeader className="border-b border-border/80 px-6 py-4.5 bg-surface shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="size-11 rounded-2xl bg-primary text-primary-contrast flex items-center justify-center shadow-xs shrink-0">
            <Coins className="size-5" />
          </div>
          <div>
            <UIModalTitle className="text-xl font-bold text-text tracking-tight">
              Initialize Company Cash
            </UIModalTitle>
            <p className="text-xs text-text-muted mt-0.5">
              Set up the single unified Company HQ cash pool (No running / reserve split)
            </p>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="p-6 overflow-y-auto space-y-4 bg-bg flex-1">
        {formError && (
          <UIAlert
            intent="danger"
            title="Validation Error"
            description={formError}
            onClose={() => setFormError("")}
          />
        )}

        <div className="bg-info-soft border border-info/25 rounded-2xl p-3.5 flex items-start gap-3">
          <div className="size-7 rounded-full bg-primary text-primary-contrast flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
            <Info className="size-4 stroke-[2.5]" />
          </div>
          <div className="text-xs text-text space-y-0.5 leading-relaxed">
            <div className="font-bold text-primary">
              Single Unified Cash Pool (Opening Balance in CCASH)
            </div>
            <p className="text-text-muted">
              Company Cash has no Running Drawer or Frozen Reserve division. Enter opening notes if starting with physical HQ cash, or leave counts at 0 to initialize at ₹ 0.00.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-surface rounded-2xl border border-border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-text">
                <Building2 className="size-4 text-text-muted" />
                <span>Company Information</span>
              </div>
              <div className="bg-surface-alt/70 rounded-xl p-3 border border-border/70 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text-muted">Company Name</span>
                  <span className="font-bold text-text truncate">{companyName}</span>
                </div>
                <div className="flex items-center justify-between border-t border-border/50 pt-2">
                  <span className="text-text-muted">Code &amp; GL</span>
                  <span className="font-bold text-text font-mono">{companyCode} · CCASH</span>
                </div>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-border p-4 space-y-2 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-text">
                <FileText className="size-4 text-text-muted" />
                <span>Narration (Optional)</span>
              </div>
              <p className="text-[11px] text-text-muted leading-tight">
                Add notes for this opening HQ vault setup (e.g., opening HQ safe count)
              </p>
              <div className="relative pt-1">
                <textarea
                  value={narration}
                  onChange={(e) => setNarration(e.target.value.slice(0, 500))}
                  placeholder="Initial Company HQ Safe opening notes..."
                  disabled={isLoading}
                  rows={4}
                  className="w-full text-xs bg-surface border border-border rounded-xl p-3 outline-none focus:border-primary transition resize-none placeholder:text-text-muted/60"
                />
                <span className="absolute bottom-2.5 right-3 text-[10px] text-text-muted font-mono">
                  {narration.length}/500
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-xs">
              <div className="px-4 py-3 border-b border-border bg-surface-alt/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Banknote className="size-4 text-primary" />
                  <span className="text-xs font-bold text-text">Cash Denominations</span>
                </div>
                {totalAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setQtyMap(emptyQty())}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-text cursor-pointer"
                  >
                    <RotateCcw className="size-3" />
                    Reset
                  </button>
                )}
              </div>

              <div className="grid grid-cols-12 px-4 py-2 border-b border-border/80 text-[11px] font-bold text-text-muted uppercase tracking-wider bg-surface-alt/30">
                <div className="col-span-4">Denomination</div>
                <div className="col-span-4 text-center">Count</div>
                <div className="col-span-4 text-right">Subtotal</div>
              </div>

              <div className="divide-y divide-border/50">
                {DENOM_CONFIG.map((d) => {
                  const count = Number(qtyMap[d.note]) || 0;
                  const subtotal = d.note * count;
                  return (
                    <div
                      key={d.note}
                      className="grid grid-cols-12 px-4 py-2 items-center hover:bg-surface-alt/30 transition text-xs"
                    >
                      <div className="col-span-4 flex items-center gap-2">
                        <span
                          className={`size-6 rounded-md flex items-center justify-center text-[10px] font-bold border ${d.color}`}
                        >
                          {d.icon}
                        </span>
                        <span className="font-bold text-text">{d.label}</span>
                      </div>

                      <div className="col-span-4 flex items-center justify-center">
                        <div className="flex items-center border border-border rounded-lg bg-surface shadow-2xs overflow-hidden w-28">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={count === 0 ? "0" : count}
                            onChange={(e) => handleCountChange(d.note, e.target.value)}
                            disabled={isLoading}
                            className="w-full text-center font-mono font-semibold text-xs py-1.5 px-2 bg-transparent outline-none text-text"
                          />
                          <div className="flex flex-col border-l border-border shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStep(d.note, 1)}
                              disabled={isLoading}
                              className="px-1.5 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text transition-colors cursor-pointer"
                            >
                              <ChevronUp className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStep(d.note, -1)}
                              disabled={isLoading || count <= 0}
                              className="px-1.5 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text transition-colors cursor-pointer disabled:opacity-30"
                            >
                              <ChevronDown className="size-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="col-span-4 text-right font-mono font-bold text-xs text-text">
                        {formatCurrency(subtotal)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-primary-soft border border-primary/25 rounded-2xl p-4 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-xl bg-primary text-primary-contrast flex items-center justify-center shadow-2xs">
                  <Sparkles className="size-4" />
                </div>
                <span className="text-xs font-bold text-primary">Total Opening Amount</span>
              </div>
              <div className="text-2xl font-black font-mono text-primary">
                {formatCurrency(totalAmount)}
              </div>
            </div>
          </div>
        </div>
      </UIModalBody>

      <UIModalFooter className="border-t border-border/80 px-6 py-4 bg-surface flex items-center justify-between shrink-0">
        <UIButton
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isLoading}
          className="px-5 py-2 rounded-xl text-xs font-bold"
        >
          Cancel
        </UIButton>

        <UIButton
          type="button"
          onClick={handleConfirm}
          disabled={isLoading || totalAmount < 0}
          isLoading={isLoading}
          loadingText="Initializing..."
          startIcon={<Save className="size-4" />}
          className="px-6 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-bold shadow-xs cursor-pointer"
        >
          Initialize Company Cash
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const InitializeCompanyCashModal = ({
  isOpen,
  onClose,
  onSubmit,
  company = null,
  isLoading = false,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="2xl"
      className="w-[940px] max-w-[95vw] max-h-[92vh] flex flex-col overflow-hidden select-none"
    >
      {isOpen && (
        <InitializeCompanyCashContent
          key={`init-ccash-${company?._id || "default"}`}
          onClose={onClose}
          onSubmit={onSubmit}
          company={company}
          isLoading={isLoading}
        />
      )}
    </UIModal>
  );
};

export default InitializeCompanyCashModal;
