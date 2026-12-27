import { round2 } from "../../expenses/constants/expense.constant.js";
import { getISTParts, getTodayISTString } from "../../../../utils/formatDate.js";

export const SALARY_PAYMENT_NATURE = {
  SALARY: "SALARY",
  ADVANCE: "ADVANCE",
};

export const SALARY_PAYMENT_SPLIT_MODE = {
  CASH: "CASH",
  COMPANY_CASH: "COMPANY_CASH",
  BANK: "BANK",
  SPLIT: "SPLIT",
};

export const SALARY_SETTLEMENT_MODE = {
  FULL: "FULL",
};

export const SALARY_NATURE_OPTIONS = [
  { value: "all", label: "All Types" },
  { value: SALARY_PAYMENT_NATURE.SALARY, label: "Salary Payment" },
  { value: SALARY_PAYMENT_NATURE.ADVANCE, label: "Salary Advance" },
];

export const SALARY_FORM_NATURE_OPTIONS = [
  { value: SALARY_PAYMENT_NATURE.SALARY, label: "Salary Payment" },
  { value: SALARY_PAYMENT_NATURE.ADVANCE, label: "Salary Advance" },
];

export const SALARY_NATURE_BADGE_MAP = {
  SALARY: { label: "Salary", color: "primary" },
  ADVANCE: { label: "Salary Advance", color: "warning" },
  // Legacy read fallback badges
  MONTHLY_SALARY: { label: "Salary", color: "primary" },
  WEEKLY_WAGES: { label: "Weekly Wages", color: "info" },
  SALARY_ADVANCE: { label: "Salary Advance", color: "warning" },
  BONUS_INCENTIVE: { label: "Bonus / Incentive", color: "success" },
};

export const SALARY_VOUCHER_STATUS_BADGE_MAP = {
  POSTED: { label: "Posted", color: "success" },
  DRAFT: { label: "Draft", color: "warning" },
  CANCELLED: { label: "Cancelled", color: "error" },
};

export const SALARY_PAYMENT_STATUS_BADGE_MAP = {
  PAID: { label: "Paid", color: "success" },
  PARTIAL: { label: "Partial", color: "warning" },
  UNPAID: { label: "Unpaid", color: "error" },
};

export const resolveSalaryDisplayStatus = (salary) => {
  if (!salary) return { label: "Unknown", color: "neutral" };
  if (salary.status === "CANCELLED") return SALARY_VOUCHER_STATUS_BADGE_MAP.CANCELLED;
  if (salary.status === "DRAFT") return SALARY_VOUCHER_STATUS_BADGE_MAP.DRAFT;

  if (salary.paymentStatus && SALARY_PAYMENT_STATUS_BADGE_MAP[salary.paymentStatus]) {
    return SALARY_PAYMENT_STATUS_BADGE_MAP[salary.paymentStatus];
  }

  const due = Number(salary.dueAmount || 0);
  const paid = Number(salary.paidAmount || 0);
  if (due <= 0.005) return SALARY_PAYMENT_STATUS_BADGE_MAP.PAID;
  if (paid > 0.005) return SALARY_PAYMENT_STATUS_BADGE_MAP.PARTIAL;
  return SALARY_PAYMENT_STATUS_BADGE_MAP.UNPAID;
};

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const getDefaultSalaryMonthIST = (baseDate = new Date()) => {
  const { year, month } = getISTParts(baseDate);
  return `${year}-${String(month).padStart(2, "0")}`;
};

export const formatSalaryMonthLabel = (ym) => {
  const match = String(ym || "").trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return ym || "—";
  const monthIdx = Number(match[2]) - 1;
  const monthName = SHORT_MONTH_NAMES[monthIdx] || match[2];
  return `${monthName} ${match[1]}`;
};

export const getSalaryMonthFilterOptions = ({
  currentMonth = getTodayISTString().slice(0, 7),
  existingSalaries = [],
  monthsBack = 18,
} = {}) => {
  const match = String(currentMonth || "").match(/^(\d{4})-(\d{2})$/);
  const baseYear = match ? Number(match[1]) : getISTParts().year;
  const baseMonth = match ? Number(match[2]) : getISTParts().month;
  const curKey = `${baseYear}-${String(baseMonth).padStart(2, "0")}`;

  const seen = new Set();
  const monthKeys = [];

  // Include 1 month ahead + current month + trailing `monthsBack` months
  for (let offset = -1; offset <= monthsBack; offset += 1) {
    const d = new Date(Date.UTC(baseYear, baseMonth - 1 - offset, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    if (!seen.has(key)) {
      seen.add(key);
      monthKeys.push(key);
    }
  }

  for (const sal of Array.isArray(existingSalaries) ? existingSalaries : []) {
    const extra = sal?.salaryMeta?.payPeriodMonth || sal?.periodMeta?.forMonth;
    if (extra && /^\d{4}-\d{2}$/.test(extra) && !seen.has(extra)) {
      seen.add(extra);
      monthKeys.push(extra);
    }
  }

  monthKeys.sort((a, b) => b.localeCompare(a));

  return [
    { value: "all", label: "All Months" },
    ...monthKeys.map((key) => ({
      value: key,
      label:
        key === curKey
          ? `${formatSalaryMonthLabel(key)} (Current)`
          : formatSalaryMonthLabel(key),
    })),
  ];
};

export const computeDirectSalaryPreview = ({
  paymentNature = SALARY_PAYMENT_NATURE.SALARY,
  salaryAmount = 0,
  advanceRecoveredAmount = 0,
  employeeAdvanceBalance = Infinity,
}) => {
  const gross = Math.max(0, round2(salaryAmount));
  if (paymentNature === SALARY_PAYMENT_NATURE.ADVANCE || paymentNature === "SALARY_ADVANCE") {
    return {
      salaryAmount: gross,
      earnedExpenseAmount: 0,
      advanceRecoveredAmount: 0,
      netPayable: gross,
      paidNow: gross,
      dueAmount: 0,
      settlementMode: SALARY_SETTLEMENT_MODE.FULL,
      isAdvance: true,
    };
  }

  const maxRecoverable = Math.min(gross, Math.max(0, round2(employeeAdvanceBalance)));
  const recovered = Math.min(Math.max(0, round2(advanceRecoveredAmount)), maxRecoverable);
  const netPayable = Math.max(0, round2(gross - recovered));

  return {
    salaryAmount: gross,
    earnedExpenseAmount: gross,
    advanceRecoveredAmount: recovered,
    netPayable,
    paidNow: netPayable,
    dueAmount: 0,
    settlementMode: SALARY_SETTLEMENT_MODE.FULL,
    isAdvance: false,
  };
};

/**
 * Computes clean Cash + Bank split amounts summing identically to netPayable.
 * Default "half" favors whole-rupee Cash notes (floor) so denomination selection stays exact.
 */
export const computeSplitAmounts = ({
  netPayable = 0,
  cashAmount = 0,
  bankAmount = 0,
  mode = "half", // "half" | "cash" | "bank"
}) => {
  const total = Math.max(0, round2(netPayable));
  if (total <= 0) return { cashAmount: 0, bankAmount: 0 };

  if (mode === "half") {
    const nextCash = total >= 2 ? Math.floor(total / 2) : round2(total / 2);
    const nextBank = round2(total - nextCash);
    return { cashAmount: nextCash, bankAmount: nextBank };
  }

  if (mode === "bank") {
    const clampedBank = Math.min(total, Math.max(0, round2(bankAmount)));
    const nextCash = round2(total - clampedBank);
    return { cashAmount: nextCash, bankAmount: clampedBank };
  }

  const clampedCash = Math.min(total, Math.max(0, round2(cashAmount)));
  const nextBank = round2(total - clampedCash);
  return { cashAmount: clampedCash, bankAmount: nextBank };
};

export const generateSalaryIdempotencyKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `sal-${crypto.randomUUID()}`;
  }
  return `sal-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

export const normalizeSalaryNatureParam = (rawNature) => {
  const val = String(rawNature || "").trim().toUpperCase();
  if (val === SALARY_PAYMENT_NATURE.ADVANCE || val === "SALARY_ADVANCE") {
    return SALARY_PAYMENT_NATURE.ADVANCE;
  }
  return SALARY_PAYMENT_NATURE.SALARY;
};

export const mapEmployeePaymentPrefToSplitMode = (pref, isBusinessLevel = false) => {
  if (pref === SALARY_PAYMENT_SPLIT_MODE.SPLIT) {
    return SALARY_PAYMENT_SPLIT_MODE.SPLIT;
  }
  if (pref === "BANK_TRANSFER" || pref === "UPI" || pref === "CHEQUE") {
    return SALARY_PAYMENT_SPLIT_MODE.BANK;
  }
  return isBusinessLevel
    ? SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
    : SALARY_PAYMENT_SPLIT_MODE.CASH;
};

export const resolveSalaryEmployeeDefaults = ({
  employee = null,
  paymentNature = SALARY_PAYMENT_NATURE.SALARY,
  isBusinessLevel = false,
} = {}) => {
  const normalizedNature = normalizeSalaryNatureParam(paymentNature);
  const splitMode = mapEmployeePaymentPrefToSplitMode(
    employee?.salaryConfig?.defaultPaymentPreference,
    isBusinessLevel
  );

  if (!employee) {
    return {
      salaryAmount: "",
      advanceRecoveredAmount: "0",
      paymentSplitMode: splitMode,
      netPayable: 0,
      cashAmount: 0,
      bankAmount: 0,
    };
  }

  const base = Math.max(0, round2(Number(employee?.salaryConfig?.baseSalary || 0)));
  const isAdvance = normalizedNature === SALARY_PAYMENT_NATURE.ADVANCE;
  const nextAmountStr = isAdvance ? "" : base > 0 ? String(base) : "";
  const advBal = Math.max(
    0,
    round2(
      Math.max(
        Number(employee?.advanceBalance || 0),
        Number(employee?.ledgerStanding?.advanceBalance || 0)
      )
    )
  );
  const suggestedRec =
    !isAdvance && advBal > 0 && base > 0 ? String(round2(Math.min(advBal, base))) : "0";

  const preview = computeDirectSalaryPreview({
    paymentNature: normalizedNature,
    salaryAmount: Number(nextAmountStr) || 0,
    advanceRecoveredAmount: Number(suggestedRec) || 0,
    employeeAdvanceBalance: advBal,
  });

  let cashAmount = 0;
  let bankAmount = 0;
  if (preview.netPayable > 0.005) {
    if (
      splitMode === SALARY_PAYMENT_SPLIT_MODE.CASH ||
      splitMode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
    ) {
      cashAmount = preview.netPayable;
    } else if (splitMode === SALARY_PAYMENT_SPLIT_MODE.BANK) {
      bankAmount = preview.netPayable;
    } else {
      const split = computeSplitAmounts({ netPayable: preview.netPayable, mode: "half" });
      cashAmount = split.cashAmount;
      bankAmount = split.bankAmount;
    }
  }

  return {
    salaryAmount: nextAmountStr,
    advanceRecoveredAmount: suggestedRec,
    paymentSplitMode: splitMode,
    netPayable: preview.netPayable,
    cashAmount,
    bankAmount,
  };
};

export const buildSalaryJournalPreviewLines = ({
  salaryAmount = 0,
  isAdvance = false,
  employeeName = "Employee",
  employeeCode = "EMP",
  cashShare = 0,
  bankShare = 0,
  cashPartition = "running",
  bankAccountName = "",
  paymentMode = "BANK",
} = {}) => {
  const gross = Math.max(0, round2(salaryAmount));
  if (gross <= 0) {
    return { lines: [], totalDebit: 0, totalCredit: 0, isBalanced: false };
  }

  const empLabel = employeeName ? `${employeeName} (Personal Ledger)` : "Employee Personal Ledger";
  const empCode = employeeCode || "EMP";
  const cleanCash = Math.max(0, round2(cashShare));
  const cleanBank = Math.max(0, round2(bankShare));
  const totalPayout = round2(cleanCash + cleanBank);

  const lines = [];
  if (isAdvance) {
    lines.push({
      label: empLabel,
      code: empCode,
      nature: "Liability",
      debit: totalPayout > 0.005 ? totalPayout : gross,
      credit: 0,
    });
  } else {
    lines.push({
      label: "Salaries & Wages",
      code: "SALARY-EXPENSE",
      nature: "Expense",
      debit: gross,
      credit: 0,
    });
    lines.push({
      label: empLabel,
      code: empCode,
      nature: "Liability",
      debit: 0,
      credit: gross,
    });
    if (totalPayout > 0.005) {
      lines.push({
        label: `${employeeName || "Employee"} — Payout Settlement`,
        code: empCode,
        nature: "Liability",
        debit: totalPayout,
        credit: 0,
      });
    }
  }

  if (cleanCash > 0.005) {
    const isCompanyCash = cashPartition === "company";
    lines.push({
      label: isCompanyCash
        ? "Company Cash (HQ Pool)"
        : `Branch Cash (${cashPartition === "frozen" ? "Vault" : "Drawer"})`,
      code: isCompanyCash
        ? "CCASH"
        : cashPartition === "frozen"
          ? "CASH-VAULT"
          : "BRANCH-CASH",
      nature: "Asset",
      debit: 0,
      credit: cleanCash,
    });
  }

  if (cleanBank > 0.005) {
    lines.push({
      label: bankAccountName || "Company Bank Account",
      code: paymentMode || "BANK",
      nature: "Asset",
      debit: 0,
      credit: cleanBank,
    });
  }

  const totalDebit = round2(lines.reduce((s, l) => s + Number(l.debit || 0), 0));
  const totalCredit = round2(lines.reduce((s, l) => s + Number(l.credit || 0), 0));

  return {
    lines,
    totalDebit,
    totalCredit,
    isBalanced: lines.length > 0 && Math.abs(totalDebit - totalCredit) <= 0.01,
  };
};

export const computeEmployeeLedgerImpact = ({
  employee = null,
  paymentNature = SALARY_PAYMENT_NATURE.SALARY,
  salaryAmount = 0,
  paidNow = 0,
} = {}) => {
  const standing = employee?.ledgerStanding || {};
  const hasExplicitTotals =
    Number(standing.totalDebit ?? employee?.totalDebit ?? 0) > 0 ||
    Number(standing.totalCredit ?? employee?.totalCredit ?? 0) > 0;

  const baseDebit = hasExplicitTotals
    ? round2(standing.totalDebit ?? employee?.totalDebit ?? 0)
    : round2(employee?.advanceBalance || 0);
  const baseCredit = hasExplicitTotals
    ? round2(standing.totalCredit ?? employee?.totalCredit ?? 0)
    : 0;

  const isAdvance =
    paymentNature === SALARY_PAYMENT_NATURE.ADVANCE ||
    paymentNature === "SALARY_ADVANCE";

  const gross = Math.max(0, round2(salaryAmount));
  const paid = Math.max(0, round2(paidNow));

  const nextDebit = round2(baseDebit + paid);
  const nextCredit = round2(baseCredit + (isAdvance ? 0 : gross));
  const diff = round2(nextCredit - nextDebit);
  const outstandingAmount = round2(Math.abs(diff));
  const balanceType =
    outstandingAmount <= 0.005 ? "settled" : diff > 0 ? "cr" : "dr";

  return {
    totalDebit: nextDebit,
    totalCredit: nextCredit,
    outstandingAmount,
    balanceType,
    shortTag: balanceType === "cr" ? "CR" : balanceType === "dr" ? "DR" : "SETTLED",
    payableBalance: balanceType === "cr" ? outstandingAmount : 0,
    advanceBalance: balanceType === "dr" ? outstandingAmount : 0,
  };
};
