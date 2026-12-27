import React, { useState, useEffect, useMemo } from "react";
import {
  Banknote,
  X,
  CreditCard,
  Building,
  Building2,
  CheckCircle2,
  Loader2,
  AlertCircle,
  AlertTriangle,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIButton,
  UIModalFooter,
  uiToast,
} from "@/components/ui";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import {
  useNavigationPipeline,
  PIPELINE_LEVELS,
} from "@/contexts/NavigationPipelineContext";
import { useCompanyFilter } from "@/hooks";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import expenseService from "@/features/finance/expenses/services/expenseService";
import { CompanyCashDenominationPicker } from "@/features/finance/treasury/cash-management/company-cash/components/CompanyCashDenominationPicker";
import {
  COMPANY_CASH_DENOMINATIONS,
  buildDenominationPayload,
} from "@/features/finance/treasury/cash-management/company-cash/constants/companyCash.constant";
import purchaseBillService from "../services/purchaseBillService";

const buildEmptyQtyMap = () =>
  Object.fromEntries(COMPANY_CASH_DENOMINATIONS.map((d) => [d, 0]));

export const MakePaymentModal = ({ bill, isOpen, onClose, onRefresh }) => {
  const { currentLevel, currentBranch } = useNavigationPipeline();
  const companyFilter = useCompanyFilter();
  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(bill?.amountDue || 0);
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [bankAccountId, setBankAccountId] = useState("");
  const [qtyMap, setQtyMap] = useState(buildEmptyQtyMap);
  const [reference, setReference] = useState("");
  const [localError, setLocalError] = useState("");
  const [paymentSources, setPaymentSources] = useState(null);
  const [isLoadingSources, setIsLoadingSources] = useState(false);

  const resolvedBranchId =
    extractEntityId(bill?.branchId) || extractEntityId(currentBranch);
  const resolvedCompanyId =
    extractEntityId(bill?.companyId) ||
    extractEntityId(companyFilter?.queryCompanyId) ||
    extractEntityId(companyFilter?.activeCompanyId);

  useEffect(() => {
    if (bill && isOpen) {
      setPaymentAmount(bill.amountDue || 0);
      setPaymentMode("CASH");
      setBankAccountId("");
      setQtyMap(buildEmptyQtyMap());
      setReference("");
      setLocalError("");
    }
  }, [bill, isOpen]);

  useEffect(() => {
    if (!isOpen || !bill) return;
    if (!resolvedBranchId && !(isBusinessLevel && resolvedCompanyId)) return;
    let cancelled = false;
    setIsLoadingSources(true);
    expenseService
      .getPaymentSources({
        ...(resolvedBranchId ? { branchId: resolvedBranchId } : {}),
        ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
      })
      .then((res) => {
        if (cancelled) return;
        const data = res.data?.data ?? null;
        setPaymentSources(data);
        const banks = data?.bankAccounts || [];
        const primary = banks.find((b) => b.isPrimary) || banks[0];
        if (primary?._id) {
          setBankAccountId((prev) => prev || String(primary._id));
        }
      })
      .catch(() => {
        if (!cancelled) setPaymentSources(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSources(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, bill, resolvedBranchId, resolvedCompanyId, isBusinessLevel]);

  const allowCompanyCash = Boolean(
    isBusinessLevel && paymentSources?.allowCompanyCash,
  );
  const companyCash = paymentSources?.companyCash || null;
  const bankAccounts = paymentSources?.bankAccounts || [];

  const companyCashAvailableMap = useMemo(
    () =>
      Object.fromEntries(
        COMPANY_CASH_DENOMINATIONS.map((d) => [
          d,
          Number(
            (companyCash?.denominations || []).find(
              (r) => Number(r.denomination) === d,
            )?.quantity || 0,
          ),
        ]),
      ),
    [companyCash?.denominations],
  );

  const companyCashDenomTotal = useMemo(
    () =>
      COMPANY_CASH_DENOMINATIONS.reduce(
        (sum, d) => sum + d * Math.max(0, Math.floor(Number(qtyMap[d]) || 0)),
        0,
      ),
    [qtyMap],
  );

  if (!isOpen || !bill) return null;

  const numericAmount = Math.round((Number(paymentAmount) || 0) * 100) / 100;
  const isCompanyCashMode = paymentMode === "COMPANY_CASH";
  const isBankOrUpi = paymentMode === "BANK" || paymentMode === "UPI";

  const modeOptions = [
    ...(allowCompanyCash
      ? [
          {
            id: "COMPANY_CASH",
            label: "Company Cash",
            icon: <Building2 className="size-4" />,
          },
        ]
      : []),
    { id: "CASH", label: "Branch Cash", icon: <Banknote className="size-4" /> },
    { id: "UPI", label: "UPI", icon: <CreditCard className="size-4" /> },
    { id: "BANK", label: "Bank Transfer", icon: <Building className="size-4" /> },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      const msg = "Payment amount must be greater than zero.";
      setLocalError(msg);
      uiToast.error(msg);
      return;
    }

    if (isCompanyCashMode) {
      if (!allowCompanyCash) {
        const msg = "Company Cash is only available at Business HQ level.";
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
      if (!companyCash?.isInitialized) {
        const msg =
          "Company Cash vault is not initialized yet. Initialize Company Cash first or choose another mode.";
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
      if (numericAmount > Number(companyCash.totalBalance || 0) + 0.005) {
        const msg = `Insufficient Company Cash balance (${formatCurrency(companyCash.totalBalance || 0)}).`;
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
      if (Math.abs(companyCashDenomTotal - numericAmount) >= 0.01) {
        const msg = `Note breakdown (${formatCurrency(companyCashDenomTotal)}) must equal payment amount (${formatCurrency(numericAmount)}).`;
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      await purchaseBillService.payPurchaseBill(bill._id || bill.id, {
        amount: numericAmount,
        paymentMode,
        ...(isCompanyCashMode
          ? {
              paymentSource: "COMPANY_CASH",
              denominations: buildDenominationPayload(qtyMap),
            }
          : {}),
        ...(isBankOrUpi && bankAccountId ? { bankAccountId } : {}),
        referenceNumber: reference,
        narration: `Paid via ${
          isCompanyCashMode ? "Company Cash (HQ)" : paymentMode
        }${reference ? ` - Ref: ${reference}` : ""}`,
      });
      uiToast.success(
        "Payment Recorded",
        `${formatCurrency(numericAmount)} paid against ${bill.purchaseBillNo || "bill"}.`,
      );
      if (onRefresh) onRefresh();
      onClose();
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to process payment. Please try again.";
      setLocalError(msg);
      uiToast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <UIModal isOpen={isOpen} onClose={onClose} size={isCompanyCashMode ? "2xl" : "lg"}>
      <UIModalHeader>
        <div className="flex items-center justify-between w-full">
          <div>
            <UIModalTitle className="flex items-center gap-2">
              <Banknote className="size-5 text-primary" />
              <span>Make Supplier Payment</span>
            </UIModalTitle>
            <UIModalDescription>
              Record a payment made to {bill.supplierId?.businessName || "the supplier"}
            </UIModalDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>
      </UIModalHeader>

      <UIModalBody className="space-y-4">
        {localError && (
          <div className="rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{localError}</span>
          </div>
        )}

        {/* Bill Summary */}
        <div className="grid grid-cols-2 gap-3 bg-surface-alt/70 p-3.5 rounded-2xl border border-border text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-text-muted block">Bill Number</span>
            <span className="font-mono font-bold text-text block">{bill.purchaseBillNo || "-"}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-text-muted block">Total Bill Amount</span>
            <span className="font-mono font-bold text-text block">{formatCurrency(bill.grandTotal || 0)}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-text-muted block">Amount Already Paid</span>
            <span className="font-mono font-bold text-success block">{formatCurrency(bill.amountPaid || 0)}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-error block">Pending Due</span>
            <span className="font-mono font-bold text-error block text-lg">{formatCurrency(bill.amountDue || 0)}</span>
          </div>
        </div>

        <form id="payment-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-text">Payment Amount (₹)</label>
            <input
              type="number"
              required
              min="0.01"
              max={bill.amountDue > 0 ? bill.amountDue : undefined}
              step="0.01"
              value={paymentAmount}
              onChange={(e) => {
                setLocalError("");
                setPaymentAmount(e.target.value);
              }}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm font-mono font-semibold text-text focus:border-primary focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-text">Payment Mode</label>
            <div className={cn("grid gap-2", allowCompanyCash ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3")}>
              {modeOptions.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    setLocalError("");
                    setPaymentMode(mode.id);
                    if (mode.id !== "COMPANY_CASH") setQtyMap(buildEmptyQtyMap());
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border transition-all cursor-pointer",
                    paymentMode === mode.id
                      ? "bg-primary-soft/40 border-primary text-primary"
                      : "bg-surface border-border text-text-muted hover:border-text-muted",
                  )}
                >
                  {mode.icon}
                  <span className="text-xs font-bold text-center">{mode.label}</span>
                  {mode.id === "COMPANY_CASH" && (
                    <span className="text-[10px] font-mono text-text-muted">
                      {companyCash?.isInitialized
                        ? formatCurrency(companyCash.totalBalance || 0)
                        : "Not init"}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {isCompanyCashMode && allowCompanyCash && (
            <div className="space-y-2">
              {!companyCash?.isInitialized ? (
                <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning flex items-start gap-2">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <span>
                    Company Cash vault is not initialized yet. Initialize Company Cash first, or choose Bank / Branch Cash.
                  </span>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-xs text-success flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>
                      Company Cash HQ Pool · Available:{" "}
                      <strong className="font-mono">{formatCurrency(companyCash.totalBalance || 0)}</strong>
                    </span>
                  </div>
                  <CompanyCashDenominationPicker
                    qtyMap={qtyMap}
                    availableMap={companyCashAvailableMap}
                    targetAmount={numericAmount}
                    onChange={(nextMap) => {
                      setLocalError("");
                      setQtyMap(nextMap);
                    }}
                    disabled={isSubmitting}
                    compact
                  />
                </>
              )}
            </div>
          )}

          {isBankOrUpi && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-text">Company Bank Account</label>
              {isLoadingSources ? (
                <div className="text-xs text-text-muted py-1">Loading bank accounts...</div>
              ) : bankAccounts.length > 0 ? (
                <select
                  value={bankAccountId}
                  onChange={(e) => setBankAccountId(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text focus:border-primary focus:outline-none"
                >
                  {bankAccounts.map((acct) => (
                    <option key={acct._id} value={String(acct._id)}>
                      {acct.accountName} ({acct.maskedAccountNumber}) — {formatCurrency(acct.balance || 0)}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="text-xs text-text-muted">
                  Uses company default {paymentMode} ledger account.
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-bold text-text">Reference / Transaction Number (Optional)</label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={
                isCompanyCashMode || paymentMode === "CASH"
                  ? "e.g., Cash Receipt No"
                  : "e.g., UTR / Cheque Number"
              }
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
            />
          </div>
        </form>
      </UIModalBody>

      <UIModalFooter className="justify-end bg-surface-alt/40 border-t border-border gap-2">
        <UIButton variant="outline" size="sm" onClick={onClose} className="font-bold text-xs" disabled={isSubmitting}>
          Cancel
        </UIButton>

        <UIButton
          type="submit"
          form="payment-form"
          variant="primary"
          size="sm"
          className="font-bold text-xs bg-primary hover:bg-primary-hover border-primary/25 hover:border-primary/25 text-primary-contrast"
          leftIcon={isSubmitting ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
          disabled={isSubmitting || numericAmount <= 0}
        >
          {isSubmitting ? "Processing..." : "Confirm Payment"}
        </UIButton>
      </UIModalFooter>
    </UIModal>
  );
};
