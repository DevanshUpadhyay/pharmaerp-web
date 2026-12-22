import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Save,
  Send,
  AlertCircle,
  Tag,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UISwitch,
  uiToast,
} from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency, getTodayISTString } from "@/utils";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import { cn } from "@/lib/utils";
import useExpenses from "../hooks/useExpenses";
import {
  EXPENSE_GST_RATES,
  EXPENSE_PAYMENT_SOURCE_TYPE,
  computeExpenseTotalsPreview,
  generateIdempotencyKey,
  round2,
} from "../constants/expense.constant";
import {
  ExpenseCategoryIcon,
  ExpensePaymentSourcePicker,
  ExpenseJournalPreviewCard,
} from "../components";

const SETTLEMENT_OPTIONS = [
  { value: "FULL", label: "Paid in Full" },
  { value: "PARTIAL", label: "Partial Payment" },
  { value: "UNPAID", label: "Unpaid / Accrue" },
];

export const CreateExpensePage = () => {
  const navigate = useNavigate();
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel = currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";
  const { currentBranch, branches = [] } = useBranch();

  const {
    categories,
    paymentSources,
    isLoadingPaymentSources,
    isMutating,
    loadCategories,
    loadPaymentSources,
    createExpense,
  } = useExpenses();

  const [idempotencyKey] = useState(() => generateIdempotencyKey());
  const [branchId, setBranchId] = useState(currentBranch?._id || "");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [expenseDate, setExpenseDate] = useState(() => getTodayISTString());
  const [payeeName, setPayeeName] = useState("");
  const [payeePhone, setPayeePhone] = useState("");
  const [payeeGstin, setPayeeGstin] = useState("");
  const [billReferenceNumber, setBillReferenceNumber] = useState("");
  const [forMonth, setForMonth] = useState(() => getTodayISTString().slice(0, 7));
  const [notes, setNotes] = useState("");

  const [baseAmount, setBaseAmount] = useState("");
  const [isGstApplied, setIsGstApplied] = useState(false);
  const [gstInclusive, setGstInclusive] = useState(false);
  const [gstRate, setGstRate] = useState(18);
  const [isInterState, setIsInterState] = useState(false);
  const [roundOffAmount, setRoundOffAmount] = useState("0");

  const [settlementMode, setSettlementMode] = useState("FULL");
  const [partialAmount, setPartialAmount] = useState("");
  const [payment, setPayment] = useState({
    sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER,
    cashPartition: "running",
    paymentMode: "CASH",
    bankAccountId: "",
    denominations: [],
    referenceNumber: "",
    chequeNumber: "",
    chequeDate: "",
    note: "",
  });
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    loadCategories({ all: true, status: "active", includeStats: false });
  }, [loadCategories]);

  useEffect(() => {
    const resolvedBranch = branchId || currentBranch?._id || "";
    if (!branchId && currentBranch?._id) {
      setBranchId(currentBranch._id);
    }
    loadPaymentSources(resolvedBranch ? { branchId: resolvedBranch } : {});
  }, [branchId, currentBranch?._id, loadPaymentSources]);

  const selectedCategory = useMemo(
    () => categories.find((c) => String(c._id) === String(categoryId)) || null,
    [categories, categoryId]
  );

  const amounts = useMemo(
    () =>
      computeExpenseTotalsPreview({
        baseAmount,
        isGstApplied,
        gstInclusive,
        gstRate,
        isInterState,
        roundOffAmount,
      }),
    [baseAmount, isGstApplied, gstInclusive, gstRate, isInterState, roundOffAmount]
  );

  const effectivePaidNow =
    settlementMode === "FULL"
      ? amounts.totalAmount
      : settlementMode === "PARTIAL"
        ? round2(partialAmount)
        : 0;

  const branchOptions = useMemo(
    () => [
      { value: "", label: "Head Office / No Specific Store" },
      ...(branches || []).map((b) => ({
        value: b._id,
        label: b.name || b.branchCode || "Branch",
      })),
    ],
    [branches]
  );

  const paymentSourceLabel = useMemo(() => {
    if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER) {
      return payment.cashPartition === "frozen"
        ? "Branch Vault (Frozen Cash)"
        : "Store Cash Counter";
    }
    const acct = (paymentSources?.bankAccounts || []).find(
      (b) => String(b._id) === String(payment.bankAccountId)
    );
    return acct ? `${acct.accountName} (${acct.maskedAccountNumber})` : "Bank Account";
  }, [payment, paymentSources]);

  const handleSelectCategory = (cat) => {
    setCategoryId(cat._id);
    if (!title.trim()) {
      setTitle(cat.categoryName);
    }
    if (cat.isGstEligible) {
      setIsGstApplied(true);
    }
    if (cat.defaultPaymentMode === "CASH") {
      setPayment((prev) => ({
        ...prev,
        sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER,
        paymentMode: "CASH",
        cashPartition: "running",
      }));
    } else if (cat.defaultPaymentMode) {
      const preferred =
        (paymentSources?.bankAccounts || []).find((b) => b.isPrimary) ||
        paymentSources?.bankAccounts?.[0];
      setPayment((prev) => ({
        ...prev,
        sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT,
        cashPartition: null,
        paymentMode: cat.defaultPaymentMode,
        bankAccountId: prev.bankAccountId || preferred?._id || "",
        denominations: [],
      }));
    }
  };

  const handleSubmit = async (targetStatus) => {
    setLocalError("");

    if (!categoryId) {
      setLocalError("Please select an expense category.");
      return;
    }
    if (title.trim().length < 2) {
      setLocalError("Enter a clear expense title.");
      return;
    }
    if (amounts.totalAmount <= 0) {
      setLocalError("Enter a valid expense amount greater than zero.");
      return;
    }

    let initialPayment = null;
    if (targetStatus === "POSTED" && settlementMode !== "UNPAID") {
      if (effectivePaidNow <= 0) {
        setLocalError("Enter a valid payment amount greater than zero.");
        return;
      }
      if (effectivePaidNow > amounts.totalAmount + 0.005) {
        setLocalError("Initial payment cannot exceed total expense amount.");
        return;
      }
      if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT && !payment.bankAccountId) {
        setLocalError("Select a company bank account for this payment.");
        return;
      }
      if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER) {
        const denomSum = (payment.denominations || []).reduce(
          (s, d) => s + Number(d.denomination) * Number(d.quantity),
          0
        );
        if (Math.abs(denomSum - effectivePaidNow) >= 0.01) {
          setLocalError(
            `Cash denominations (${formatCurrency(denomSum)}) must equal payment amount (${formatCurrency(effectivePaidNow)}).`
          );
          return;
        }
      }

      initialPayment = {
        amount: effectivePaidNow,
        sourceType: payment.sourceType,
        cashPartition:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
            ? payment.cashPartition
            : null,
        paymentMode:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
            ? "CASH"
            : payment.paymentMode,
        branchId: branchId || undefined,
        bankAccountId:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT
            ? payment.bankAccountId
            : undefined,
        denominations:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
            ? payment.denominations
            : [],
        referenceNumber: payment.referenceNumber || "",
        chequeNumber: payment.chequeNumber || "",
        chequeDate: payment.chequeDate || null,
        note: payment.note || "",
      };
    }

    const showPeriodMonth =
      selectedCategory?.categoryKind === "SALARY" || selectedCategory?.categoryKind === "RENT";

    try {
      const created = await createExpense({
        expenseDate,
        branchId: branchId || undefined,
        categoryId,
        title: title.trim(),
        notes: notes.trim(),
        payeeName: payeeName.trim(),
        payeePhone: payeePhone.trim(),
        payeeGstin: payeeGstin.trim().toUpperCase(),
        billReferenceNumber: billReferenceNumber.trim(),
        periodMeta: showPeriodMonth && forMonth ? { forMonth } : {},
        baseAmount: round2(baseAmount),
        isGstApplied,
        gstInclusive,
        gstRate: isGstApplied ? Number(gstRate) : 0,
        isInterState,
        roundOffAmount: round2(roundOffAmount),
        status: targetStatus,
        settlementMode: targetStatus === "POSTED" ? settlementMode : "UNPAID",
        initialPayment,
        idempotencyKey,
      });

      uiToast.success(
        targetStatus === "DRAFT" ? "Draft Saved" : "Expense Posted",
        `${created?.expenseNumber || "Expense"} saved to register & ledger.`
      );
      navigate(created?._id ? ROUTES.EXPENSE_DETAILS(created._id) : ROUTES.EXPENSES);
    } catch (err) {
      setLocalError(typeof err === "string" ? err : err?.message || "Failed to save expense.");
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 pb-10 space-y-4 text-text">
      {/* Compact Header Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            startIcon={<ArrowLeft className="size-4" />}
            onClick={() => navigate(ROUTES.EXPENSES)}
          >
            Back
          </UIButton>
          <div>
            <h2 className="text-base font-bold text-text leading-tight">Record New Expense</h2>
            <p className="text-xs text-text-muted">
              Pay from Store Cash Counter or Company Bank Account — auto-posts to General Ledger
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <UIButton
            type="button"
            variant="outline"
            disabled={isMutating}
            startIcon={<Save className="size-4" />}
            onClick={() => handleSubmit("DRAFT")}
          >
            Save Draft
          </UIButton>
          <UIButton
            type="button"
            isLoading={isMutating}
            loadingText="Posting..."
            startIcon={<Send className="size-4" />}
            onClick={() => handleSubmit("POSTED")}
          >
            Record & Post
          </UIButton>
        </div>
      </div>

      {localError && (
        <div className="rounded-xl border border-error/30 bg-error-soft p-3 text-xs text-error flex items-start gap-2">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <span>{localError}</span>
        </div>
      )}

      {/* 2-Column Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* 1. Category Quick-Pick Grid */}
          <div className="bg-surface border border-border rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-text">
                <Tag className="size-4 text-primary" />
                <span>1. Choose Expense Category</span>
              </div>
              {isBusinessLevel && (
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.EXPENSE_CATEGORIES)}
                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  Manage Categories
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {categories.map((cat) => {
                const active = String(categoryId) === String(cat._id);
                return (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={cn(
                      "text-left rounded-lg border px-2.5 py-2 flex items-center gap-2 transition-all cursor-pointer",
                      active
                        ? "border-primary bg-primary-soft/70 text-primary ring-1 ring-primary/30"
                        : "border-border bg-bg hover:bg-surface-alt text-text"
                    )}
                  >
                    <ExpenseCategoryIcon iconKey={cat.iconKey} className="size-4 shrink-0" />
                    <span className="text-[11.5px] font-semibold truncate">{cat.categoryName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Expense Details */}
          <div className="bg-surface border border-border rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="text-xs font-bold text-text">2. Voucher & Payee Details</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <UIInput
                label="Expense Title *"
                placeholder="e.g. December Store Rent"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="sm:col-span-2"
              />
              <UIInput
                type="date"
                label="Expense Date *"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <UIInput
                label={selectedCategory?.requiresPayee ? "Payee / Vendor *" : "Payee / Vendor"}
                placeholder="Landlord, Staff, Discom..."
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
              />
              <UIInput
                label="Payee Phone"
                placeholder="10-digit mobile"
                value={payeePhone}
                onChange={(e) => setPayeePhone(e.target.value)}
              />
              <UIInput
                label="Bill / Invoice Ref #"
                placeholder="Optional bill no."
                value={billReferenceNumber}
                onChange={(e) => setBillReferenceNumber(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {isBusinessLevel && (
                <UISelect
                  label="Store Branch"
                  value={branchId}
                  onChange={(v) => setBranchId(v)}
                  options={branchOptions}
                />
              )}
              {(selectedCategory?.categoryKind === "SALARY" ||
                selectedCategory?.categoryKind === "RENT") && (
                <UIInput
                  type="month"
                  label={
                    selectedCategory.categoryKind === "SALARY" ? "Salary Month" : "Rent Period Month"
                  }
                  value={forMonth}
                  onChange={(e) => setForMonth(e.target.value)}
                />
              )}
              {selectedCategory?.categoryKind === "SALARY" && (
                <div className="sm:col-span-3 rounded-lg border border-info/30 bg-info-soft p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-info">
                  <span>
                    Need employee-wise payslips, salary advance adjustment, or Cash + Bank split payout?
                  </span>
                  <UIButton
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => navigate(`${ROUTES.SALARIES}?record=1`)}
                  >
                    Open Pay Salary Dialog →
                  </UIButton>
                </div>
              )}
              {isGstApplied && (
                <UIInput
                  label="Payee GSTIN"
                  placeholder="22AAAAA0000A1Z5"
                  value={payeeGstin}
                  onChange={(e) => setPayeeGstin(e.target.value.toUpperCase())}
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-text">Notes / Narration</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional details for accounting & audit..."
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* 3. Amount & GST */}
          <div className="bg-surface border border-border rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-text">3. Amount & GST</div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-text-muted">Apply Input GST</span>
                <UISwitch
                  checked={isGstApplied}
                  onChange={(checked) => setIsGstApplied(Boolean(checked))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <UIInput
                type="number"
                step="0.01"
                min="0.01"
                label={isGstApplied && gstInclusive ? "Gross Amount (Incl. GST) ₹" : "Base Amount ₹"}
                placeholder="0.00"
                value={baseAmount}
                onChange={(e) => setBaseAmount(e.target.value)}
                required
              />
              <UIInput
                type="number"
                step="0.01"
                min="-10"
                max="10"
                label="Round Off ₹"
                value={roundOffAmount}
                onChange={(e) => setRoundOffAmount(e.target.value)}
              />
              <div className="rounded-lg border border-border bg-surface-alt/50 px-3 py-2 flex flex-col justify-center">
                <div className="text-[10.5px] text-text-muted">Total Payable</div>
                <div className="text-lg font-bold font-mono text-text">
                  {formatCurrency(amounts.totalAmount)}
                </div>
              </div>
            </div>

            {isGstApplied && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <UISelect
                  label="GST Rate"
                  value={String(gstRate)}
                  onChange={(v) => setGstRate(Number(v))}
                  options={EXPENSE_GST_RATES.map((r) => ({ value: String(r), label: `${r}% GST` }))}
                />
                <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                  <span className="text-text-muted">GST Inclusive</span>
                  <UISwitch
                    checked={gstInclusive}
                    onChange={(checked) => setGstInclusive(Boolean(checked))}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                  <span className="text-text-muted">Inter-State (IGST)</span>
                  <UISwitch
                    checked={isInterState}
                    onChange={(checked) => setIsInterState(Boolean(checked))}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. Payment Settlement */}
          <div className="bg-surface border border-border rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-text">4. Payment Settlement</div>
              <div className="flex flex-wrap gap-1.5">
                {SETTLEMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSettlementMode(opt.value)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer",
                      settlementMode === opt.value
                        ? "bg-primary text-primary-contrast border-primary"
                        : "bg-bg text-text border-border hover:bg-surface-alt"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {settlementMode === "PARTIAL" && (
              <div className="max-w-xs">
                <UIInput
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={amounts.totalAmount || undefined}
                  label="Paying Now (₹)"
                  placeholder="0.00"
                  value={partialAmount}
                  onChange={(e) => setPartialAmount(e.target.value)}
                />
              </div>
            )}

            {settlementMode === "UNPAID" ? (
              <div className="rounded-lg border border-border bg-surface-alt/50 p-3 text-xs text-text-muted">
                Expense will be accrued as <strong className="text-text">UNPAID</strong> under{" "}
                <span className="font-mono text-text">
                  {selectedCategory?.categoryKind === "SALARY"
                    ? "SALARY-PAYABLE"
                    : "SYS-EXPENSE-PAYABLE"}
                </span>{" "}
                so you can pay it later from Cash Counter or Bank Account.
              </div>
            ) : (
              <ExpensePaymentSourcePicker
                paymentSources={paymentSources}
                loading={isLoadingPaymentSources}
                amount={effectivePaidNow}
                value={payment}
                onChange={setPayment}
                isBusinessLevel={isBusinessLevel}
                allowDirectRunningCash={selectedCategory?.categoryKind === "SALARY"}
              />
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols — Sticky Summary & Live JV Preview) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-4">
          <div className="bg-surface border border-border rounded-xl p-4 space-y-2.5 shadow-2xs text-xs">
            <div className="font-bold text-text">Expense Summary</div>
            <div className="flex justify-between">
              <span className="text-text-muted">Taxable Value</span>
              <span className="font-mono font-semibold">{formatCurrency(amounts.taxableAmount)}</span>
            </div>
            {amounts.cgstAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-text-muted">CGST ({gstRate / 2}%)</span>
                <span className="font-mono">{formatCurrency(amounts.cgstAmount)}</span>
              </div>
            )}
            {amounts.sgstAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-text-muted">SGST ({gstRate / 2}%)</span>
                <span className="font-mono">{formatCurrency(amounts.sgstAmount)}</span>
              </div>
            )}
            {amounts.igstAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-text-muted">IGST ({gstRate}%)</span>
                <span className="font-mono">{formatCurrency(amounts.igstAmount)}</span>
              </div>
            )}
            {Math.abs(amounts.roundOffAmount) >= 0.01 && (
              <div className="flex justify-between">
                <span className="text-text-muted">Round Off</span>
                <span className="font-mono">{formatCurrency(amounts.roundOffAmount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-border font-bold text-sm">
              <span>Total Expense</span>
              <span className="font-mono">{formatCurrency(amounts.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-success font-semibold">
              <span>Paying Now</span>
              <span className="font-mono">{formatCurrency(effectivePaidNow)}</span>
            </div>
            <div className="flex justify-between text-error font-semibold">
              <span>Balance Due</span>
              <span className="font-mono">
                {formatCurrency(Math.max(0, round2(amounts.totalAmount - effectivePaidNow)))}
              </span>
            </div>
          </div>

          <ExpenseJournalPreviewCard
            expenseAccountName={selectedCategory?.ledgerAccountId?.accountName || selectedCategory?.categoryName || "Select Category"}
            expenseAccountCode={selectedCategory?.ledgerAccountId?.accountCode || ""}
            amounts={amounts}
            settlementMode={settlementMode}
            paidAmount={effectivePaidNow}
            paymentSourceLabel={paymentSourceLabel}
            categoryKind={selectedCategory?.categoryKind || "GENERAL"}
          />
        </div>
      </div>
    </div>
  );
};

export default CreateExpensePage;
