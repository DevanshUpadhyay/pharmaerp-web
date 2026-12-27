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
  ArrowUpFromLine,
  Building2,
  Wallet,
  BarChart3,
  Banknote,
  FileText,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  Calculator,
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

const CompanyCashWithdrawContent = ({
  onClose,
  onSubmit,
  company,
  currentBalance = 0,
  availableDenominations = [],
  isLoading,
}) => {
  const [qtyMap, setQtyMap] = useState(emptyQty);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState("");

  const availableMap = useMemo(() => {
    const map = emptyQty();
    for (const d of availableDenominations || []) {
      map[Number(d.denomination)] = Math.max(0, Number(d.quantity) || 0);
    }
    return map;
  }, [availableDenominations]);

  const denominations = useMemo(() => buildDenominationPayload(qtyMap), [qtyMap]);
  const amount = useMemo(
    () => denominations.reduce((sum, d) => sum + d.subtotal, 0),
    [denominations],
  );
  const remainingBalance = Math.max(0, Number(currentBalance || 0) - amount);

  const handleCountChange = (note, rawVal) => {
    const available = availableMap[note] || 0;
    const cleaned = String(rawVal).replace(/\D/g, "");
    let qty = cleaned === "" ? 0 : Math.max(0, parseInt(cleaned, 10));
    if (qty > available) qty = available;
    setQtyMap((prev) => ({ ...prev, [note]: qty }));
    setFormError("");
  };

  const handleStep = (note, delta) => {
    const available = availableMap[note] || 0;
    setQtyMap((prev) => {
      const current = Number(prev[note]) || 0;
      const next = Math.max(0, Math.min(available, current + delta));
      return { ...prev, [note]: next };
    });
    setFormError("");
  };

  const handleConfirm = async () => {
    setFormError("");
    if (amount <= 0) {
      setFormError("Select at least one denomination note to withdraw.");
      return;
    }
    try {
      await onSubmit({
        amount,
        denominations,
        referenceNumber: referenceNumber.trim() || null,
        narration: narration.trim() || "Manual withdrawal from Company Cash",
      });
      uiToast.success(`Withdrew ${formatCurrency(amount)} from Company Cash`);
      onClose();
    } catch (err) {
      setFormError(typeof err === "string" ? err : err?.message || "Withdrawal failed");
    }
  };

  const companyName = company?.name || company?.legalName || "Head Office";
  const companyCode = company?.code || company?.companyCode || "HQ";

  return (
    <>
      <UIModalHeader className="border-b border-border/80 px-6 py-4.5 bg-surface shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="size-11 rounded-2xl bg-error text-error-contrast flex items-center justify-center shadow-xs shrink-0">
            <ArrowUpFromLine className="size-5" />
          </div>
          <div>
            <UIModalTitle className="text-xl font-bold text-text tracking-tight">
              Withdraw from Company Cash
            </UIModalTitle>
            <p className="text-xs text-text-muted mt-0.5">
              Withdraw directly from Company HQ vault (For salaries, expenses, or suppliers, use those modules directly)
            </p>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="p-6 overflow-y-auto space-y-4 bg-bg flex-1">
        {formError && (
          <UIAlert
            intent="danger"
            title="Withdrawal Error"
            description={formError}
            onClose={() => setFormError("")}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
            <div className="size-10 rounded-xl bg-surface-alt text-text-muted flex items-center justify-center shrink-0">
              <Building2 className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-text-muted">Company Vault</div>
              <div className="text-sm font-bold text-text truncate">{companyName}</div>
              <div className="text-[11px] text-text-muted font-mono">{companyCode} · Single Pool</div>
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
            <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Wallet className="size-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-text-muted">Available Balance</div>
              <div className="text-xl font-black font-mono text-primary">
                {formatCurrency(currentBalance)}
              </div>
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-3.5 shadow-xs">
            <div className="size-10 rounded-xl bg-info-soft text-info flex items-center justify-center shrink-0">
              <BarChart3 className="size-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-text-muted">Remaining After</div>
              <div className="text-xl font-black font-mono text-text">
                {formatCurrency(remainingBalance)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-xs">
              <div className="px-4 py-3 border-b border-border bg-surface-alt/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Banknote className="size-4 text-primary" />
                  <span className="text-xs font-bold text-text">Cash Denominations</span>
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
                <div className="col-span-2 text-center">Avail</div>
                <div className="col-span-3 text-center">Withdraw</div>
                <div className="col-span-3 text-right">Subtotal</div>
              </div>

              <div className="divide-y divide-border/50">
                {DENOM_CONFIG.map((d) => {
                  const avail = availableMap[d.note] || 0;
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

                      <div className="col-span-2 text-center font-mono font-medium text-xs text-text-muted">
                        {avail}
                      </div>

                      <div className="col-span-3 flex items-center justify-center">
                        <div className="flex items-center border border-border rounded-lg bg-surface shadow-2xs overflow-hidden w-24">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={count === 0 ? "0" : count}
                            onChange={(e) => handleCountChange(d.note, e.target.value)}
                            disabled={isLoading || avail === 0}
                            className="w-full text-center font-mono font-semibold text-xs py-1 px-1.5 bg-transparent outline-none text-text disabled:opacity-40"
                          />
                          <div className="flex flex-col border-l border-border shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStep(d.note, 1)}
                              disabled={isLoading || count >= avail || avail === 0}
                              className="px-1 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text transition-colors cursor-pointer disabled:opacity-30"
                            >
                              <ChevronUp className="size-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStep(d.note, -1)}
                              disabled={isLoading || count <= 0}
                              className="px-1 py-0.5 hover:bg-surface-alt text-text-muted hover:text-text transition-colors cursor-pointer disabled:opacity-30"
                            >
                              <ChevronDown className="size-2.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="col-span-3 text-right font-mono font-bold text-xs text-text">
                        {formatCurrency(subtotal)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-surface rounded-2xl border border-border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-text">
                <Calculator className="size-4 text-text-muted" />
                <span>Summary</span>
              </div>
              <div className="bg-surface-alt/70 rounded-xl p-3 border border-border/70 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">Withdrawal Amount</span>
                  <span className="font-bold text-text font-mono">{formatCurrency(amount)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-border/50 pt-2">
                  <span className="text-text-muted">Source</span>
                  <span className="font-medium text-text">Company Cash (Single Pool)</span>
                </div>
                <div className="flex items-center justify-between border-t border-border/50 pt-2">
                  <span className="text-text-muted">Balance After</span>
                  <span className="font-bold text-primary font-mono">
                    {formatCurrency(remainingBalance)}
                  </span>
                </div>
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
                placeholder="Voucher / Slip Ref #"
                disabled={isLoading}
              />
              <div className="relative">
                <textarea
                  value={narration}
                  onChange={(e) => setNarration(e.target.value.slice(0, 500))}
                  placeholder="Enter withdrawal reason (e.g. bank deposit, HQ remittance)"
                  disabled={isLoading}
                  rows={3}
                  className="w-full text-xs bg-surface border border-border rounded-xl p-3 outline-none focus:border-primary transition resize-none placeholder:text-text-muted/60"
                />
                <span className="absolute bottom-2 right-3 text-[10px] text-text-muted font-mono">
                  {narration.length}/500
                </span>
              </div>
            </div>

            <div className="bg-warning-soft border border-warning/80 rounded-2xl p-3.5 flex items-center gap-3">
              <div className="size-8 rounded-xl bg-warning-soft text-warning flex items-center justify-center shrink-0 shadow-2xs">
                <AlertTriangle className="size-4" />
              </div>
              <p className="text-xs text-warning leading-relaxed font-medium">
                You can only <strong className="font-bold">withdraw up to available</strong> denomination notes in the Company HQ vault.
              </p>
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
          loadingText="Withdrawing..."
          startIcon={<ArrowUpFromLine className="size-4" />}
          className="px-6 py-2 rounded-xl bg-error hover:bg-error-hover text-error-contrast text-xs font-bold shadow-xs cursor-pointer"
        >
          Withdraw {formatCurrency(amount)}
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const CompanyCashWithdrawModal = ({
  isOpen,
  onClose,
  onSubmit,
  company = null,
  currentBalance = 0,
  availableDenominations = [],
  isLoading = false,
}) => {
  return (
    <UIModal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="2xl"
      className="w-[980px] max-w-[96vw] max-h-[92vh] flex flex-col overflow-hidden select-none"
    >
      {isOpen && (
        <CompanyCashWithdrawContent
          key={`withdraw-ccash-${company?._id || "default"}`}
          onClose={onClose}
          onSubmit={onSubmit}
          company={company}
          currentBalance={currentBalance}
          availableDenominations={availableDenominations}
          isLoading={isLoading}
        />
      )}
    </UIModal>
  );
};

export default CompanyCashWithdrawModal;
