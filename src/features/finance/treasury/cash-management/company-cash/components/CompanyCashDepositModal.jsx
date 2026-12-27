import { useState, useMemo } from "react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIInput,
  UIAlert,
  uiToast,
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

const CompanyCashDepositContent = ({
  onClose,
  onSubmit,
  company,
  currentBalance = 0,
  isLoading,
}) => {
  const [qtyMap, setQtyMap] = useState(emptyQty);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState("");

  const denominations = useMemo(() => buildDenominationPayload(qtyMap), [qtyMap]);
  const amount = useMemo(
    () => denominations.reduce((sum, d) => sum + d.subtotal, 0),
    [denominations],
  );
  const projectedBalance = Number(currentBalance || 0) + amount;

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
    if (amount <= 0) {
      setFormError("Deposit amount must be greater than zero.");
      return;
    }
    try {
      await onSubmit({
        amount,
        denominations,
        referenceNumber: referenceNumber.trim() || null,
        narration: narration.trim() || "Manual deposit to Company Cash",
      });
      uiToast.success(`Deposited ${formatCurrency(amount)} into Company Cash`);
      onClose();
    } catch (err) {
      setFormError(typeof err === "string" ? err : err?.message || "Deposit failed");
    }
  };

  const companyName = company?.name || company?.legalName || "Head Office";
  const companyCode = company?.code || company?.companyCode || "HQ";

  return (
    <>
      <UIModalHeader className="border-b border-border/80 px-6 py-4.5 bg-surface shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="size-11 rounded-2xl bg-primary text-primary-contrast flex items-center justify-center shadow-xs shrink-0">
            <ArrowDownToLine className="size-5" />
          </div>
          <div>
            <UIModalTitle className="text-xl font-bold text-text tracking-tight">
              Deposit into Company Cash
            </UIModalTitle>
            <p className="text-xs text-text-muted mt-0.5">
              Add cash directly into the unified Company HQ vault (DR Company Cash / CR Cash Receipts)
            </p>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="p-6 overflow-y-auto space-y-4 bg-bg flex-1">
        {formError && (
          <UIAlert
            intent="danger"
            title="Deposit Error"
            description={formError}
            onClose={() => setFormError("")}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
              <div className="size-10 rounded-xl bg-surface-alt text-text-muted flex items-center justify-center shrink-0">
                <Building2 className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-text-muted">Company HQ Vault</div>
                <div className="text-sm font-bold text-text truncate">{companyName}</div>
                <div className="text-[11px] text-text-muted font-mono">{companyCode} · Single Pool</div>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                  <Wallet className="size-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-text-muted">
                    Current Company Cash
                  </div>
                  <div className="text-2xl font-black font-mono text-primary">
                    {formatCurrency(currentBalance)}
                  </div>
                </div>
              </div>

              <div className="bg-info-soft border border-info/25 rounded-xl p-3 flex items-start gap-2.5">
                <div className="size-5 rounded-full bg-primary text-primary-contrast flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <Info className="size-3 stroke-[2.5]" />
                </div>
                <p className="text-[11px] text-info/90 leading-relaxed">
                  For branch cash transfers to HQ, use Branch-to-Company Cash Slips so branch reserves reconcile automatically.
                </p>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-text">
                <FileText className="size-4 text-text-muted" />
                <span>Reference &amp; Narration</span>
              </div>
              <UIInput
                label="Reference # (Optional)"
                size="sm"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value.slice(0, 100))}
                placeholder="Receipt / Voucher Ref #"
                disabled={isLoading}
              />
              <div className="relative">
                <textarea
                  value={narration}
                  onChange={(e) => setNarration(e.target.value.slice(0, 500))}
                  placeholder="Enter deposit purpose (e.g. capital infusion, proprietor cash deposit)"
                  disabled={isLoading}
                  rows={3}
                  className="w-full text-xs bg-surface border border-border rounded-xl p-3 outline-none focus:border-primary transition resize-none placeholder:text-text-muted/60"
                />
                <span className="absolute bottom-2 right-3 text-[10px] text-text-muted font-mono">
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
                  <span className="text-xs font-bold text-text">Denominations</span>
                </div>
                {amount > 0 && (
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
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
            <div className="size-11 rounded-2xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Coins className="size-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-text-muted">Total Deposit Amount</div>
              <div className="text-2xl font-black font-mono text-primary">
                {formatCurrency(amount)}
              </div>
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
            <div className="size-11 rounded-2xl bg-info-soft text-info flex items-center justify-center shrink-0">
              <BarChart3 className="size-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-text-muted">Projected Company Cash</div>
              <div className="text-2xl font-black font-mono text-primary">
                {formatCurrency(projectedBalance)}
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
          disabled={isLoading || amount <= 0}
          isLoading={isLoading}
          loadingText="Depositing..."
          startIcon={<ArrowDownToLine className="size-4" />}
          className="px-6 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-bold shadow-xs cursor-pointer"
        >
          Deposit {formatCurrency(amount)}
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const CompanyCashDepositModal = ({
  isOpen,
  onClose,
  onSubmit,
  company = null,
  currentBalance = 0,
  isLoading = false,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="2xl"
      className="w-[960px] max-w-[96vw] max-h-[92vh] flex flex-col overflow-hidden select-none"
    >
      {isOpen && (
        <CompanyCashDepositContent
          key={`deposit-ccash-${company?._id || "default"}`}
          onClose={onClose}
          onSubmit={onSubmit}
          company={company}
          currentBalance={currentBalance}
          isLoading={isLoading}
        />
      )}
    </UIModal>
  );
};

export default CompanyCashDepositModal;
