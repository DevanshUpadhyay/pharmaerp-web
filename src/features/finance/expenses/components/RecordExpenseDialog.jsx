import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Send,
  Save,
  AlertCircle,
  CheckCircle2,
  Building2,
  Wallet,
  Scale,
  RotateCcw,
  Receipt,
  Tag,
  ArrowLeft,
  ArrowRight,
  FileText,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UISwitch,
  UITabs,
  UIKeyValueList,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import { formatCurrency, formatISTDate, getTodayISTString } from "@/utils";
import { cn } from "@/lib/utils";
import { useCompanyFilter } from "@/hooks";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import expenseService from "../services/expenseService";
import useExpenses from "../hooks/useExpenses";
import {
  EXPENSE_GST_RATES,
  EXPENSE_PAYMENT_SOURCE_TYPE,
  computeExpenseTotalsPreview,
  generateIdempotencyKey,
  round2,
} from "../constants/expense.constant";
import { ExpenseCategoryIcon } from "./ExpenseCategoryIcon";
import { ExpensePaymentSourcePicker } from "./ExpensePaymentSourcePicker";

const SETTLEMENT_OPTIONS = [
  { value: "FULL", label: "Paid in Full" },
  { value: "PARTIAL", label: "Partial Payment" },
  { value: "UNPAID", label: "Unpaid / Accrue" },
];

const SETTLEMENT_BADGE_MAP = {
  FULL: { label: "PAID IN FULL", color: "success" },
  PARTIAL: { label: "PARTIAL", color: "warning" },
  UNPAID: { label: "ACCRUED UNPAID", color: "neutral" },
};

const isSalaryCategory = (cat) =>
  cat?.categoryKind === "SALARY" ||
  String(cat?.categoryCode || "").trim().toUpperCase() === "STAFF_SALARY";

const ExpenseSummaryCard = ({
  selectedCategory,
  title,
  expenseDate,
  amounts,
  settlementMode,
  branchName,
  isGstApplied,
  gstRate,
}) => {
  const settleMeta = SETTLEMENT_BADGE_MAP[settlementMode] || SETTLEMENT_BADGE_MAP.FULL;
  const catCode = selectedCategory?.categoryCode || "EXP-NEW";
  const accountCode = selectedCategory?.ledgerAccountId?.accountCode || "—";

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
      <div className="flex items-start gap-3 min-w-0">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
          <ExpenseCategoryIcon iconKey={selectedCategory?.iconKey || "receipt"} className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-text truncate leading-snug">
            {title.trim() || selectedCategory?.categoryName || "New Store Expense"}
          </div>
          <div className="mt-1 flex items-center gap-1.5 flex-nowrap overflow-hidden">
            <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
              {catCode}
            </span>
            <UIBadge variant="dot" size="xs" color={settleMeta.color} className="shrink-0">
              {settleMeta.label}
            </UIBadge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Category</div>
          <div className="font-semibold text-text truncate mt-0.5">
            {selectedCategory?.categoryName || "—"}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">GL Account</div>
          <div className="font-mono font-semibold text-text truncate mt-0.5">
            {accountCode}
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Branch</div>
          <div className="inline-flex items-center gap-1 font-medium text-text truncate max-w-full mt-0.5">
            <Building2 className="size-3 shrink-0 text-text-muted" />
            <span className="truncate">{branchName || "Active Store"}</span>
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Date</div>
          <div className="font-mono font-semibold text-text truncate mt-0.5">
            {formatISTDate(expenseDate)}
          </div>
          {isGstApplied && (
            <div className="text-[10px] text-text-muted truncate font-mono">
              GST {gstRate}% Applied
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-text-muted">Total Expense</span>
          <span className="text-base font-bold font-mono tabular-nums text-text shrink-0">
            {formatCurrency(amounts.totalAmount)}
          </span>
        </div>
        {amounts.gstAmount > 0 && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
            <span className="text-text-muted">
              Taxable <strong className="font-mono text-text">{formatCurrency(amounts.taxableAmount)}</strong>
            </span>
            <span className="font-mono font-semibold tabular-nums text-info">
              +{formatCurrency(amounts.gstAmount)} GST
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const RecordExpenseDialogContent = ({
  onClose,
  onSuccess,
  initialCategories = [],
}) => {
  const { currentLevel, currentBranch } = useNavigationPipeline();
  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";
  const companyFilter = useCompanyFilter();
  const { currentBranch: activeBranch } = useBranch();
  const {
    categories: storeCategories = [],
    isMutating,
    loadCategories,
    createExpense,
  } = useExpenses();

  const resolvedBranchId =
    extractEntityId(currentBranch) || extractEntityId(activeBranch);
  const resolvedCompanyId =
    extractEntityId(currentBranch?.companyId) ||
    extractEntityId(activeBranch?.companyId) ||
    extractEntityId(companyFilter?.queryCompanyId) ||
    extractEntityId(companyFilter?.activeCompanyId);

  const [formTab, setFormTab] = useState("details"); // "details" | "settlement" | "ledger"
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [autoSuggestedTitle, setAutoSuggestedTitle] = useState("");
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

  const [errors, setErrors] = useState({});
  const [localError, setLocalError] = useState("");
  const [paymentSourcesState, setPaymentSourcesState] = useState({
    key: "",
    data: null,
    error: "",
  });
  const [isLoadingSources, setIsLoadingSources] = useState(false);

  // Ensure active categories are loaded cleanly
  useEffect(() => {
    loadCategories({ all: true, status: "active", includeStats: false });
  }, [loadCategories]);

  // Load Store Cash Counter + Company Cash (at HQ) + Company Bank Accounts
  useEffect(() => {
    if (!resolvedBranchId && !(isBusinessLevel && resolvedCompanyId)) return;
    let cancelled = false;
    const reqKey = `${resolvedCompanyId || "auto"}:${resolvedBranchId || "hq"}`;
    const fetchSources = async () => {
      setIsLoadingSources(true);
      try {
        const res = await expenseService.getPaymentSources({
          ...(resolvedBranchId ? { branchId: resolvedBranchId } : {}),
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
        });
        const data = res.data?.data ?? null;
        if (cancelled) return;
        setPaymentSourcesState({ key: reqKey, data, error: "" });
        const banks = data?.bankAccounts || [];
        const primary = banks.find((b) => b.isPrimary) || banks[0];
        setPayment((prev) => {
          const currentStillValid = banks.some((b) => String(b._id) === String(prev.bankAccountId));
          const nextBankId = currentStillValid
            ? prev.bankAccountId
            : primary?._id
              ? String(primary._id)
              : "";
          if (
            isBusinessLevel &&
            !resolvedBranchId &&
            data?.allowCompanyCash &&
            data?.companyCash?.isInitialized &&
            prev.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
          ) {
            return {
              ...prev,
              sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH,
              cashPartition: null,
              paymentMode: "CASH",
              bankAccountId: nextBankId,
              denominations: [],
            };
          }
          return currentStillValid ? prev : { ...prev, bankAccountId: nextBankId };
        });
      } catch (err) {
        if (!cancelled) {
          setPaymentSourcesState({
            key: reqKey,
            data: null,
            error:
              err?.response?.data?.message ||
              err?.message ||
              "Unable to load Cash & Bank sources.",
          });
        }
      } finally {
        if (!cancelled) setIsLoadingSources(false);
      }
    };
    fetchSources();
    return () => {
      cancelled = true;
    };
  }, [resolvedBranchId, resolvedCompanyId, isBusinessLevel]);

  const sourceKey = resolvedBranchId
    ? `${resolvedCompanyId || "auto"}:${resolvedBranchId}`
    : isBusinessLevel && resolvedCompanyId
      ? `${resolvedCompanyId}:hq`
      : "";
  const matchedSourcesState =
    sourceKey && paymentSourcesState.key === sourceKey ? paymentSourcesState : null;
  const paymentSources = matchedSourcesState?.data || null;
  const paymentSourcesError = matchedSourcesState?.error || "";

  // Strictly exclude Salary categories — staff salaries have their own dedicated page & dialog
  const availableCategories = useMemo(() => {
    const rawList =
      Array.isArray(storeCategories) && storeCategories.length > 0
        ? storeCategories
        : initialCategories;
    return (rawList || []).filter(
      (c) => !isSalaryCategory(c) && c.status !== "inactive"
    );
  }, [storeCategories, initialCategories]);

  const categoryOptions = useMemo(
    () =>
      availableCategories.map((c) => ({
        value: String(c._id),
        label: c.categoryCode ? `${c.categoryName} (${c.categoryCode})` : c.categoryName,
      })),
    [availableCategories]
  );

  const selectedCategory = useMemo(
    () => availableCategories.find((c) => String(c._id) === String(categoryId)) || null,
    [availableCategories, categoryId]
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

  const dueAmount = Math.max(0, round2(amounts.totalAmount - effectivePaidNow));

  const clearErrorField = (field) => {
    setLocalError("");
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleCategoryChange = (nextCatId) => {
    clearErrorField("categoryId");
    clearErrorField("title");
    clearErrorField("payeeName");
    setCategoryId(nextCatId);
    const cat = availableCategories.find((c) => String(c._id) === String(nextCatId)) || null;
    if (!cat) return;

    if (!title.trim() || (autoSuggestedTitle && title.trim() === autoSuggestedTitle)) {
      setTitle(cat.categoryName);
      setAutoSuggestedTitle(cat.categoryName);
    }
    setIsGstApplied(Boolean(cat.isGstEligible));

    if (cat.defaultPaymentMode === "CASH") {
      const useCompanyCash =
        isBusinessLevel &&
        !resolvedBranchId &&
        paymentSources?.allowCompanyCash &&
        paymentSources?.companyCash?.isInitialized;
      setPayment((prev) => ({
        ...prev,
        sourceType: useCompanyCash
          ? EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH
          : EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER,
        paymentMode: "CASH",
        cashPartition: useCompanyCash ? null : "running",
      }));
    } else if (cat.defaultPaymentMode) {
      const banks = paymentSources?.bankAccounts || [];
      const preferred = banks.find((b) => b.isPrimary) || banks[0];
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

  const handleReset = useCallback(() => {
    setErrors({});
    setLocalError("");
    setCategoryId("");
    setTitle("");
    setAutoSuggestedTitle("");
    setExpenseDate(getTodayISTString());
    setPayeeName("");
    setPayeePhone("");
    setPayeeGstin("");
    setBillReferenceNumber("");
    setForMonth(getTodayISTString().slice(0, 7));
    setNotes("");
    setBaseAmount("");
    setIsGstApplied(false);
    setGstInclusive(false);
    setGstRate(18);
    setIsInterState(false);
    setRoundOffAmount("0");
    setSettlementMode("FULL");
    setPartialAmount("");
    setIdempotencyKey(generateIdempotencyKey());
    setPayment((prev) => ({
      ...prev,
      sourceType: EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER,
      cashPartition: "running",
      paymentMode: "CASH",
      denominations: [],
      referenceNumber: "",
      chequeNumber: "",
      chequeDate: "",
      note: "",
    }));
  }, []);

  const paymentSourceLabel = useMemo(() => {
    if (settlementMode === "UNPAID") return "Accrued Expenses Payable";
    if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH) {
      return "Company Cash (HQ Pool)";
    }
    if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER) {
      return payment.cashPartition === "frozen"
        ? "Branch Vault (Frozen Cash)"
        : "Store Cash Counter";
    }
    const acct = (paymentSources?.bankAccounts || []).find(
      (b) => String(b._id) === String(payment.bankAccountId)
    );
    return acct ? `${acct.accountName} (${acct.maskedAccountNumber})` : "Company Bank Account";
  }, [settlementMode, payment, paymentSources?.bankAccounts]);

  const journalPreview = useMemo(() => {
    const taxable = round2(amounts.taxableAmount || 0);
    const gst = round2(amounts.gstAmount || 0);
    const roundOff = round2(amounts.roundOffAmount || 0);
    const total = round2(amounts.totalAmount || 0);
    const paidNow = settlementMode === "UNPAID" ? 0 : Math.min(total, round2(effectivePaidNow));
    const dueNow = Math.max(0, round2(total - paidNow));

    const lines = [];
    if (taxable > 0) {
      lines.push({
        label:
          selectedCategory?.ledgerAccountId?.accountName ||
          selectedCategory?.categoryName ||
          "Operating Expense",
        code: selectedCategory?.ledgerAccountId?.accountCode || "EXPENSE",
        nature: "Expense",
        debit: taxable,
        credit: 0,
      });
    }
    if (gst > 0) {
      lines.push({
        label: "Input GST / Tax Payable",
        code: "TAX-PAYABLE",
        nature: "Liability",
        debit: gst,
        credit: 0,
      });
    }
    if (Math.abs(roundOff) >= 0.01) {
      lines.push({
        label: "Round-off Adjustment",
        code: "MISC-EXPENSE",
        nature: "Expense",
        debit: roundOff > 0 ? roundOff : 0,
        credit: roundOff < 0 ? Math.abs(roundOff) : 0,
      });
    }
    if (paidNow > 0) {
      lines.push({
        label: paymentSourceLabel,
        code:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH
            ? "CCASH"
            : payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
              ? "BRANCH-CASH"
              : payment.paymentMode || "BANK",
        nature: "Asset",
        debit: 0,
        credit: paidNow,
      });
    }
    if (dueNow > 0.005) {
      lines.push({
        label: "Accrued Expenses Payable",
        code: "SYS-EXPENSE-PAYABLE",
        nature: "Liability",
        debit: 0,
        credit: dueNow,
      });
    }

    const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
    const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));
    return {
      lines,
      totalDebit,
      totalCredit,
      isBalanced: lines.length > 0 && Math.abs(totalDebit - totalCredit) <= 0.01,
    };
  }, [
    amounts,
    settlementMode,
    effectivePaidNow,
    selectedCategory,
    paymentSourceLabel,
    payment.sourceType,
    payment.paymentMode,
  ]);

  const cashDenomSum = useMemo(
    () =>
      round2(
        (payment.denominations || []).reduce(
          (s, d) => s + Number(d.denomination) * Number(d.quantity),
          0
        )
      ),
    [payment.denominations]
  );

  const isSettlementReady = useMemo(() => {
    if (amounts.totalAmount <= 0) return false;
    if (settlementMode === "UNPAID") return true;
    if (effectivePaidNow <= 0 || effectivePaidNow > amounts.totalAmount + 0.005) return false;
    if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH) {
      const cc = paymentSources?.companyCash;
      return Boolean(
        isBusinessLevel &&
          paymentSources?.allowCompanyCash &&
          cc?.isInitialized &&
          effectivePaidNow <= Number(cc.totalBalance || 0) + 0.005 &&
          Math.abs(cashDenomSum - effectivePaidNow) < 0.01
      );
    }
    if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER) {
      return Math.abs(cashDenomSum - effectivePaidNow) < 0.01;
    }
    return Boolean(payment.bankAccountId);
  }, [
    amounts.totalAmount,
    settlementMode,
    effectivePaidNow,
    payment.sourceType,
    payment.bankAccountId,
    cashDenomSum,
    isBusinessLevel,
    paymentSources?.allowCompanyCash,
    paymentSources?.companyCash,
  ]);

  const validateForSubmit = (targetStatus) => {
    const nextErrors = {};
    let msg = "";

    if (!categoryId) {
      nextErrors.categoryId = "Select an expense category.";
      msg = msg || "Please select an expense category.";
    }
    if (title.trim().length < 2) {
      nextErrors.title = "Enter a clear expense title (min 2 chars).";
      msg = msg || "Enter a clear expense title.";
    }
    if (selectedCategory?.requiresPayee && !payeeName.trim()) {
      nextErrors.payeeName = "Payee / Vendor name is required for this category.";
      msg = msg || "Enter Payee / Vendor name for this category.";
    }
    if (!expenseDate) {
      nextErrors.expenseDate = "Expense date is required.";
      msg = msg || "Select an expense date.";
    }
    if (amounts.totalAmount <= 0) {
      nextErrors.baseAmount = "Enter an expense amount greater than ₹0.";
      msg = msg || "Enter a valid expense amount greater than zero.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setLocalError(msg);
      setFormTab("details");
      uiToast.error(msg);
      return false;
    }

    if (targetStatus === "POSTED" && settlementMode !== "UNPAID") {
      if (effectivePaidNow <= 0) {
        msg = "Enter a payment amount greater than zero.";
      } else if (effectivePaidNow > amounts.totalAmount + 0.005) {
        msg = "Initial payment cannot exceed total expense amount.";
      } else if (
        payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT &&
        !payment.bankAccountId
      ) {
        msg = "Select a company bank account for this payment.";
      } else if (payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH) {
        const cc = paymentSources?.companyCash;
        if (!isBusinessLevel || !paymentSources?.allowCompanyCash) {
          msg = "Company Cash is only available at Business HQ level.";
        } else if (!cc?.isInitialized) {
          msg = "Company Cash is not initialized yet. Initialize Company Cash or pay via Bank.";
        } else if (effectivePaidNow > Number(cc.totalBalance || 0) + 0.005) {
          msg = `Insufficient Company Cash balance (${formatCurrency(cc.totalBalance || 0)}).`;
        } else if (Math.abs(cashDenomSum - effectivePaidNow) >= 0.01) {
          msg = `Company Cash denominations (${formatCurrency(cashDenomSum)}) must equal payment amount (${formatCurrency(effectivePaidNow)}).`;
        }
      } else if (
        payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER &&
        Math.abs(cashDenomSum - effectivePaidNow) >= 0.01
      ) {
        msg = `Cash denominations (${formatCurrency(cashDenomSum)}) must equal payment amount (${formatCurrency(effectivePaidNow)}).`;
      }
    }

    if (msg) {
      setErrors({ settlement: msg });
      setLocalError(msg);
      setFormTab("settlement");
      uiToast.error(msg);
      return false;
    }

    setErrors({});
    setLocalError("");
    return true;
  };

  const handleSubmit = async (targetStatus = "POSTED", e = null) => {
    e?.preventDefault();
    if (!validateForSubmit(targetStatus)) return;

    let initialPayment = null;
    if (targetStatus === "POSTED" && settlementMode !== "UNPAID") {
      const isCashSource =
        payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER ||
        payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.COMPANY_CASH;
      initialPayment = {
        amount: effectivePaidNow,
        sourceType: payment.sourceType,
        cashPartition:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.CASH_COUNTER
            ? payment.cashPartition
            : null,
        paymentMode: isCashSource ? "CASH" : payment.paymentMode,
        branchId: resolvedBranchId || undefined,
        bankAccountId:
          payment.sourceType === EXPENSE_PAYMENT_SOURCE_TYPE.BANK_ACCOUNT
            ? payment.bankAccountId
            : undefined,
        denominations: isCashSource ? payment.denominations : [],
        referenceNumber: payment.referenceNumber || "",
        chequeNumber: payment.chequeNumber || "",
        chequeDate: payment.chequeDate || null,
        note: payment.note || "",
      };
    }

    const showRentMonth = selectedCategory?.categoryKind === "RENT";

    try {
      const created = await createExpense({
        expenseDate,
        branchId: resolvedBranchId || undefined,
        categoryId,
        title: title.trim(),
        notes: notes.trim(),
        payeeName: payeeName.trim(),
        payeePhone: payeePhone.trim(),
        payeeGstin: payeeGstin.trim().toUpperCase(),
        billReferenceNumber: billReferenceNumber.trim(),
        periodMeta: showRentMonth && forMonth ? { forMonth } : {},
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
        targetStatus === "DRAFT" ? "Draft Saved" : "Expense Recorded",
        `${created?.expenseNumber || "Expense"} saved to register & ledger.`
      );
      await onSuccess?.(created);
      onClose?.();
    } catch (err) {
      const msg = typeof err === "string" ? err : err?.message || "Failed to save expense.";
      setLocalError(msg);
      uiToast.error(msg);
    }
  };

  const branchName =
    currentBranch?.name ||
    activeBranch?.name ||
    (isBusinessLevel ? "Head Office (HQ)" : "Active Store");

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <UIModalTitle>Record Expense</UIModalTitle>
          <UIBadge size="xs" color="info" variant="soft">
            {selectedCategory?.categoryName || "OPERATING EXPENSE"}
          </UIBadge>
          <UIBadge
            size="xs"
            color={(SETTLEMENT_BADGE_MAP[settlementMode] || SETTLEMENT_BADGE_MAP.FULL).color}
            variant="outline"
          >
            {(SETTLEMENT_BADGE_MAP[settlementMode] || SETTLEMENT_BADGE_MAP.FULL).label}
          </UIBadge>
          {journalPreview.isBalanced && (
            <UIBadge size="xs" color="success" variant="dot">
              GL Balanced
            </UIBadge>
          )}
        </div>
        <UIModalDescription>
          Pay operating expenses via Company Cash (HQ), Store Cash Counter, or Company Bank Account — auto-posts to General Ledger.
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <ExpenseSummaryCard
            selectedCategory={selectedCategory}
            title={title}
            expenseDate={expenseDate}
            amounts={amounts}
            settlementMode={settlementMode}
            branchName={branchName}
            isGstApplied={isGstApplied}
            gstRate={gstRate}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Paying Now</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-success">
                {formatCurrency(effectivePaidNow)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Balance Due</div>
              <div
                className={cn(
                  "mt-1 text-sm font-bold font-mono tabular-nums",
                  dueAmount > 0.005 ? "text-error" : "text-text-muted"
                )}
              >
                {formatCurrency(dueAmount)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-muted">Taxable Value</span>
              <span className="font-mono font-semibold text-text tabular-nums">
                {formatCurrency(amounts.taxableAmount)}
              </span>
            </div>
            {amounts.cgstAmount > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted">CGST + SGST ({gstRate}%)</span>
                <span className="font-mono text-text tabular-nums">
                  {formatCurrency(amounts.cgstAmount + amounts.sgstAmount)}
                </span>
              </div>
            )}
            {amounts.igstAmount > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted">IGST ({gstRate}%)</span>
                <span className="font-mono text-text tabular-nums">
                  {formatCurrency(amounts.igstAmount)}
                </span>
              </div>
            )}
            {Math.abs(amounts.roundOffAmount) >= 0.01 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted">Round Off</span>
                <span className="font-mono text-text tabular-nums">
                  {formatCurrency(amounts.roundOffAmount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
              <span className="text-text-muted shrink-0">Source</span>
              <span className="font-medium text-text truncate text-right">
                {paymentSourceLabel}
              </span>
            </div>
          </div>
        </aside>

        {/* Right Form Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          <form
            id="record-expense-dialog-form"
            onSubmit={(e) => handleSubmit("POSTED", e)}
            className="flex-1 min-h-0 flex flex-col overflow-hidden gap-4"
          >
            {localError && (
              <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{localError}</span>
              </div>
            )}

            <div className="shrink-0">
              <UITabs
                activeTab={formTab}
                onChange={setFormTab}
                size="sm"
                tabs={[
                  {
                    id: "details",
                    label: "1. Category, Payee & Amount",
                    icon: <FileText className="size-3.5" />,
                  },
                  {
                    id: "settlement",
                    label: "2. Cash / Bank Settlement",
                    icon: <Wallet className="size-3.5" />,
                    badge:
                      amounts.totalAmount > 0
                        ? isSettlementReady
                          ? "Ready"
                          : "Check"
                        : undefined,
                  },
                  {
                    id: "ledger",
                    label: "3. Summary & GL Preview",
                    icon: <Scale className="size-3.5" />,
                    badge: journalPreview.lines.length || undefined,
                  },
                ]}
              />
            </div>

            {formTab === "details" ? (
              <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
                {/* Card 1: Category Dropdown (Searchable) & Date */}
                <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Tag className="size-3.5 text-primary" />
                      Expense Category &amp; Date
                    </div>
                    {selectedCategory?.ledgerAccountId?.accountCode && (
                      <UIBadge size="xs" color="neutral" variant="outline">
                        GL: {selectedCategory.ledgerAccountId.accountCode}
                      </UIBadge>
                    )}
                  </div>

                  <div
                    className={cn(
                      "grid grid-cols-1 gap-3.5",
                      selectedCategory?.categoryKind === "RENT"
                        ? "sm:grid-cols-12"
                        : "sm:grid-cols-12"
                    )}
                  >
                    <div
                      className={cn(
                        "min-w-0",
                        selectedCategory?.categoryKind === "RENT"
                          ? "sm:col-span-6"
                          : "sm:col-span-8"
                      )}
                    >
                      <UISelect
                        label="Expense Category *"
                        size="sm"
                        value={categoryId}
                        onChange={handleCategoryChange}
                        options={categoryOptions}
                        isSearchable
                        disabled={isMutating}
                        searchPlaceholder="Search category (rent, electricity, repairs...)"
                        placeholder="Choose expense category"
                        error={errors.categoryId}
                      />
                    </div>

                    <div
                      className={cn(
                        "min-w-0",
                        selectedCategory?.categoryKind === "RENT"
                          ? "sm:col-span-3"
                          : "sm:col-span-4"
                      )}
                    >
                      <UIInput
                        label="Expense Date (IST) *"
                        type="date"
                        size="sm"
                        value={expenseDate}
                        onChange={(e) => {
                          clearErrorField("expenseDate");
                          setExpenseDate(e.target.value);
                        }}
                        disabled={isMutating}
                        error={errors.expenseDate}
                      />
                    </div>

                    {selectedCategory?.categoryKind === "RENT" && (
                      <div className="min-w-0 sm:col-span-3">
                        <UIInput
                          label="Rent Period Month"
                          type="month"
                          size="sm"
                          value={forMonth}
                          onChange={(e) => setForMonth(e.target.value)}
                          disabled={isMutating}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 2: Voucher & Payee Details */}
                <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Receipt className="size-3.5 text-primary" />
                    Voucher &amp; Payee Details
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                    <div className="sm:col-span-7 min-w-0">
                      <UIInput
                        label="Expense Title *"
                        size="sm"
                        value={title}
                        onChange={(e) => {
                          clearErrorField("title");
                          setTitle(e.target.value);
                        }}
                        placeholder="e.g. December Store Rent or Electricity Bill"
                        disabled={isMutating}
                        error={errors.title}
                      />
                    </div>
                    <div className="sm:col-span-5 min-w-0">
                      <UIInput
                        label="Bill / Invoice Ref # (Optional)"
                        size="sm"
                        value={billReferenceNumber}
                        onChange={(e) => setBillReferenceNumber(e.target.value)}
                        placeholder="Optional bill no."
                        disabled={isMutating}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="min-w-0">
                      <UIInput
                        label={selectedCategory?.requiresPayee ? "Payee / Vendor *" : "Payee / Vendor"}
                        size="sm"
                        value={payeeName}
                        onChange={(e) => {
                          clearErrorField("payeeName");
                          setPayeeName(e.target.value);
                        }}
                        placeholder="Landlord, vendor, utility..."
                        disabled={isMutating}
                        error={errors.payeeName}
                      />
                    </div>
                    <div className="min-w-0">
                      <UIInput
                        label="Payee Phone"
                        size="sm"
                        value={payeePhone}
                        onChange={(e) => setPayeePhone(e.target.value)}
                        placeholder="10-digit mobile"
                        disabled={isMutating}
                      />
                    </div>
                    {isGstApplied ? (
                      <div className="min-w-0">
                        <UIInput
                          label="Payee GSTIN"
                          size="sm"
                          value={payeeGstin}
                          onChange={(e) => setPayeeGstin(e.target.value.toUpperCase())}
                          placeholder="22AAAAA0000A1Z5"
                          disabled={isMutating}
                        />
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <UIInput
                          label="Notes / Narration (Optional)"
                          size="sm"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Accounting or audit remark..."
                          disabled={isMutating}
                        />
                      </div>
                    )}
                  </div>

                  {isGstApplied && (
                    <div className="min-w-0">
                      <UIInput
                        label="Notes / Narration (Optional)"
                        size="sm"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Accounting or audit remark..."
                        disabled={isMutating}
                      />
                    </div>
                  )}
                </div>

                {/* Card 3: Amount & Input GST */}
                <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Wallet className="size-3.5 text-primary" />
                      Amount &amp; Tax
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-text-muted font-medium">Apply Input GST</span>
                      <UISwitch
                        checked={isGstApplied}
                        onChange={(checked) => setIsGstApplied(Boolean(checked))}
                        disabled={isMutating}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="min-w-0">
                      <UIInput
                        type="number"
                        step="0.01"
                        min="0"
                        size="sm"
                        label={
                          isGstApplied && gstInclusive
                            ? "Gross Amount (Incl. GST) ₹ *"
                            : "Base Amount (₹) *"
                        }
                        placeholder="0.00"
                        value={baseAmount}
                        onChange={(e) => {
                          clearErrorField("baseAmount");
                          setBaseAmount(e.target.value);
                        }}
                        disabled={isMutating}
                        error={errors.baseAmount}
                      />
                    </div>

                    <div className="min-w-0">
                      <UIInput
                        type="number"
                        step="0.01"
                        min="-10"
                        max="10"
                        size="sm"
                        label="Round Off (₹)"
                        value={roundOffAmount}
                        onChange={(e) => setRoundOffAmount(e.target.value)}
                        disabled={isMutating}
                      />
                    </div>

                    <div className="rounded-xl border border-primary/35 bg-primary-soft/35 px-3.5 py-2 flex flex-col justify-center">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wide text-primary">
                        Total Payable
                      </div>
                      <div className="text-lg font-extrabold font-mono text-text tabular-nums">
                        {formatCurrency(amounts.totalAmount)}
                      </div>
                    </div>
                  </div>

                  {isGstApplied && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <UISelect
                        label="GST Rate"
                        size="sm"
                        value={String(gstRate)}
                        onChange={(v) => setGstRate(Number(v))}
                        options={EXPENSE_GST_RATES.map((r) => ({
                          value: String(r),
                          label: `${r}% GST`,
                        }))}
                        disabled={isMutating}
                      />
                      <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                        <span className="text-text-muted">GST Inclusive</span>
                        <UISwitch
                          checked={gstInclusive}
                          onChange={(checked) => setGstInclusive(Boolean(checked))}
                          disabled={isMutating}
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                        <span className="text-text-muted">Inter-State (IGST)</span>
                        <UISwitch
                          checked={isInterState}
                          onChange={(checked) => setIsInterState(Boolean(checked))}
                          disabled={isMutating}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end pt-1">
                  <UIButton
                    type="button"
                    size="sm"
                    variant="outline"
                    endIcon={<ArrowRight className="size-3.5" />}
                    onClick={() => setFormTab("settlement")}
                  >
                    Next: Cash Notes / Bank Transfer
                  </UIButton>
                </div>
              </div>
            ) : formTab === "settlement" ? (
              <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
                {/* Settlement Mode Switcher */}
                <div className="rounded-xl border border-border bg-surface p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-text">Settlement Preference</span>
                    <div className="flex flex-wrap gap-1.5">
                      {SETTLEMENT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={isMutating}
                          onClick={() => {
                            clearErrorField("settlement");
                            setSettlementMode(opt.value);
                          }}
                          className={cn(
                            "px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer",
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
                        size="sm"
                        label="Paying Now (₹)"
                        placeholder="0.00"
                        value={partialAmount}
                        onChange={(e) => {
                          clearErrorField("settlement");
                          setPartialAmount(e.target.value);
                        }}
                        disabled={isMutating}
                      />
                    </div>
                  )}
                </div>

                {settlementMode === "UNPAID" ? (
                  <div className="rounded-xl border border-info/25 bg-info-soft/40 p-4 text-xs text-text flex items-start gap-2.5">
                    <CheckCircle2 className="size-4 text-info shrink-0 mt-0.5" />
                    <span>
                      Expense will be accrued as <strong>UNPAID</strong> under{" "}
                      <span className="font-mono font-semibold">SYS-EXPENSE-PAYABLE</span> so you can settle it later from Cash Counter or Bank Account.
                    </span>
                  </div>
                ) : (
                  <ExpensePaymentSourcePicker
                    paymentSources={paymentSources}
                    sourcesError={paymentSourcesError}
                    loading={isLoadingSources}
                    amount={effectivePaidNow}
                    value={payment}
                    onChange={(nextPay) => {
                      clearErrorField("settlement");
                      setPayment(nextPay);
                    }}
                    isBusinessLevel={isBusinessLevel}
                    disabled={isMutating}
                  />
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <UIButton
                    type="button"
                    size="sm"
                    variant="ghost"
                    startIcon={<ArrowLeft className="size-3.5" />}
                    onClick={() => setFormTab("details")}
                  >
                    Back: Category &amp; Amount
                  </UIButton>
                  <UIButton
                    type="button"
                    size="sm"
                    variant="outline"
                    endIcon={<ArrowRight className="size-3.5" />}
                    onClick={() => setFormTab("ledger")}
                  >
                    Review Ledger Preview
                  </UIButton>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
                <div className="shrink-0">
                  <UIKeyValueList
                    title="Expense & Settlement Summary"
                    layout="bordered"
                    size="sm"
                    items={[
                      {
                        label: "Category",
                        value: selectedCategory?.categoryName || "—",
                      },
                      {
                        label: "Taxable Value",
                        value: formatCurrency(amounts.taxableAmount),
                        mono: true,
                      },
                      {
                        label: "Input GST",
                        value:
                          amounts.gstAmount > 0
                            ? `${formatCurrency(amounts.gstAmount)} (${gstRate}%)`
                            : "₹0.00",
                        mono: true,
                      },
                      {
                        label: "Round Off",
                        value: formatCurrency(amounts.roundOffAmount),
                        mono: true,
                      },
                      {
                        label: "Total Expense",
                        value: formatCurrency(amounts.totalAmount),
                        mono: true,
                      },
                      {
                        label: "Paying Now",
                        value: formatCurrency(effectivePaidNow),
                        mono: true,
                      },
                      {
                        label: "Balance Due",
                        value: formatCurrency(dueAmount),
                        mono: true,
                      },
                    ]}
                  />
                </div>

                <UIScrollableTableCard
                  className="flex-1 min-h-0"
                  header={
                    <>
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                        <Scale className="size-3.5 text-primary" />
                        <span>Auto General Ledger Double-Entry Preview</span>
                      </div>
                      {journalPreview.isBalanced && (
                        <UIBadge size="xs" color="success" variant="soft">
                          Balanced: {formatCurrency(journalPreview.totalDebit)}
                        </UIBadge>
                      )}
                    </>
                  }
                >
                  <UITableHeader sticky>
                    <UITableRow hoverable={false} className="border-b-0">
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">Account</UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">Code</UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">Nature</UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Debit (₹)
                      </UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Credit (₹)
                      </UITableHead>
                    </UITableRow>
                  </UITableHeader>
                  <UITableBody>
                    {journalPreview.lines.length === 0 ? (
                      <UITableEmpty
                        colSpan={5}
                        icon={<Scale className="size-8 text-text-muted/60" />}
                        title="Enter expense category & amount"
                        description="Switch to Category, Payee & Amount to fill expense details."
                      />
                    ) : (
                      journalPreview.lines.map((line, idx) => (
                        <UITableRow key={`${line.code}-${idx}`}>
                          <UITableCell className="py-2.5 px-4 text-xs font-semibold text-text">
                            {line.label}
                          </UITableCell>
                          <UITableCell
                            mono
                            className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap"
                          >
                            {line.code}
                          </UITableCell>
                          <UITableCell className="py-2.5 px-4 text-xs">
                            <UIBadge size="xs" color="neutral" variant="outline">
                              {line.nature}
                            </UIBadge>
                          </UITableCell>
                          <UITableCell
                            align="right"
                            mono
                            className="py-2.5 px-4 text-xs font-semibold text-text tabular-nums whitespace-nowrap"
                          >
                            {line.debit > 0 ? formatCurrency(line.debit) : "—"}
                          </UITableCell>
                          <UITableCell
                            align="right"
                            mono
                            className="py-2.5 px-4 text-xs font-semibold text-text tabular-nums whitespace-nowrap"
                          >
                            {line.credit > 0 ? formatCurrency(line.credit) : "—"}
                          </UITableCell>
                        </UITableRow>
                      ))
                    )}
                  </UITableBody>
                  {journalPreview.lines.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                        <td colSpan={3} className="py-2.5 px-4 text-text">
                          Total Posted Journal Lines
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-text">
                          {formatCurrency(journalPreview.totalDebit)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-text">
                          {formatCurrency(journalPreview.totalCredit)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </UIScrollableTableCard>
              </div>
            )}
          </form>
        </div>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex items-center gap-2">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={isMutating}
            startIcon={<RotateCcw className="size-3.5" />}
          >
            Reset
          </UIButton>
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            disabled={isMutating || amounts.totalAmount <= 0 || !categoryId}
            onClick={() => handleSubmit("DRAFT")}
            startIcon={<Save className="size-3.5" />}
          >
            Save Draft
          </UIButton>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <UIButton variant="outline" onClick={onClose} disabled={isMutating}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            form="record-expense-dialog-form"
            variant="primary"
            isLoading={isMutating}
            loadingText="Posting..."
            disabled={isMutating || !categoryId || amounts.totalAmount <= 0}
            startIcon={<Send className="size-3.5" />}
          >
            {settlementMode === "UNPAID"
              ? `Record Unpaid (${formatCurrency(amounts.totalAmount)})`
              : `Record & Post (${formatCurrency(effectivePaidNow)})`}
          </UIButton>
        </div>
      </UIModalFooter>
    </>
  );
};

export const RecordExpenseDialog = ({
  isOpen,
  onClose,
  onSuccess,
  initialCategories = [],
}) => {
  const { currentLevel, currentBranch } = useNavigationPipeline();
  const companyFilter = useCompanyFilter();
  const mountKey = `${currentLevel}|${extractEntityId(companyFilter?.queryCompanyId)}|${extractEntityId(currentBranch)}`;

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <RecordExpenseDialogContent
          key={mountKey}
          onClose={onClose}
          onSuccess={onSuccess}
          initialCategories={initialCategories}
        />
      )}
    </UIModal>
  );
};

export default RecordExpenseDialog;
