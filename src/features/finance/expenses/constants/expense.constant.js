export const EXPENSE_STATUS = {
  DRAFT: "DRAFT",
  POSTED: "POSTED",
  CANCELLED: "CANCELLED",
};

export const EXPENSE_PAYMENT_STATUS = {
  UNPAID: "UNPAID",
  PARTIAL: "PARTIAL",
  PAID: "PAID",
};

export const EXPENSE_PAYMENT_SOURCE_TYPE = {
  CASH_COUNTER: "CASH_COUNTER",
  COMPANY_CASH: "COMPANY_CASH",
  BANK_ACCOUNT: "BANK_ACCOUNT",
};

export const EXPENSE_CASH_PARTITION = {
  RUNNING: "running",
  FROZEN: "frozen",
};

export const EXPENSE_PAYMENT_MODE = {
  CASH: "CASH",
  UPI: "UPI",
  NEFT: "NEFT",
  RTGS: "RTGS",
  IMPS: "IMPS",
  CHEQUE: "CHEQUE",
  CARD: "CARD",
  BANK_TRANSFER: "BANK_TRANSFER",
};

export const EXPENSE_BANK_PAYMENT_MODES = [
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "UPI", label: "UPI" },
  { value: "NEFT", label: "NEFT" },
  { value: "RTGS", label: "RTGS" },
  { value: "IMPS", label: "IMPS" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "CARD", label: "Debit / Credit Card" },
];

export const EXPENSE_CATEGORY_KIND = {
  GENERAL: "GENERAL",
  RENT: "RENT",
  SALARY: "SALARY",
  UTILITY: "UTILITY",
  TAX_FEE: "TAX_FEE",
  BANK_CHARGE: "BANK_CHARGE",
};

export const EXPENSE_GST_RATES = [0, 5, 12, 18, 28];

export const STANDARD_DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export const EXPENSE_STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "POSTED", label: "Posted" },
  { value: "DRAFT", label: "Draft" },
  { value: "CANCELLED", label: "Cancelled" },
];

export const EXPENSE_PAYMENT_STATUS_OPTIONS = [
  { value: "all", label: "All Payment" },
  { value: "PAID", label: "Paid" },
  { value: "PARTIAL", label: "Partial" },
  { value: "UNPAID", label: "Unpaid" },
];

export const EXPENSE_SOURCE_FILTER_OPTIONS = [
  { value: "all", label: "All Sources" },
  { value: "COMPANY_CASH", label: "Company Cash (HQ)" },
  { value: "CASH_COUNTER", label: "Cash Counter" },
  { value: "BANK_ACCOUNT", label: "Bank Account" },
];

export const EXPENSE_MODE_FILTER_OPTIONS = [
  { value: "all", label: "All Modes" },
  { value: "CASH", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "NEFT", label: "NEFT" },
  { value: "RTGS", label: "RTGS" },
  { value: "IMPS", label: "IMPS" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
];

export const EXPENSE_STATUS_BADGE_MAP = {
  POSTED: "bg-success-soft text-success border-success/20",
  DRAFT: "bg-warning-soft text-warning border-warning/20",
  CANCELLED: "bg-error-soft text-error border-error/20",
};

export const EXPENSE_PAYMENT_STATUS_BADGE_MAP = {
  PAID: "bg-success-soft text-success border-success/20",
  PARTIAL: "bg-warning-soft text-warning border-warning/20",
  UNPAID: "bg-error-soft text-error border-error/20",
};

export const EXPENSE_CATEGORY_KIND_OPTIONS = [
  { value: "GENERAL", label: "General Operating" },
  { value: "RENT", label: "Rent & Lease" },
  { value: "SALARY", label: "Salaries & Wages" },
  { value: "UTILITY", label: "Electricity & Utilities" },
  { value: "TAX_FEE", label: "Licenses & Fees" },
  { value: "BANK_CHARGE", label: "Bank Charges" },
];

export const EXPENSE_CATEGORY_FORM_KIND_OPTIONS = EXPENSE_CATEGORY_KIND_OPTIONS.filter(
  (o) => o.value !== "SALARY"
);

export const EXPENSE_ICON_OPTIONS = [
  { value: "receipt", label: "Receipt" },
  { value: "building", label: "Building / Rent" },
  { value: "users", label: "Staff / Salary" },
  { value: "zap", label: "Electricity / Power" },
  { value: "wifi", label: "Internet / Telecom" },
  { value: "wrench", label: "Repairs / Maintenance" },
  { value: "truck", label: "Freight / Delivery" },
  { value: "package", label: "Packaging" },
  { value: "sparkles", label: "Cleaning" },
  { value: "coffee", label: "Staff Welfare" },
  { value: "landmark", label: "Bank Charges" },
  { value: "shield", label: "Legal / License" },
  { value: "megaphone", label: "Marketing" },
  { value: "file-text", label: "Stationery" },
];

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const computeExpenseTotalsPreview = ({
  baseAmount = 0,
  isGstApplied = false,
  gstInclusive = false,
  gstRate = 0,
  isInterState = false,
  roundOffAmount = 0,
}) => {
  const base = round2(baseAmount);
  if (!Number.isFinite(base) || base <= 0) {
    return {
      baseAmount: 0,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      gstAmount: 0,
      roundOffAmount: round2(roundOffAmount),
      totalAmount: 0,
    };
  }
  const rate = isGstApplied ? Number(gstRate) || 0 : 0;
  let taxableAmount = base;
  let gstAmount = 0;
  if (isGstApplied && rate > 0) {
    if (gstInclusive) {
      taxableAmount = round2((base * 100) / (100 + rate));
      gstAmount = round2(base - taxableAmount);
    } else {
      taxableAmount = base;
      gstAmount = round2((base * rate) / 100);
    }
  }
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  if (gstAmount > 0) {
    if (isInterState) {
      igstAmount = gstAmount;
    } else {
      cgstAmount = round2(gstAmount / 2);
      sgstAmount = round2(gstAmount - cgstAmount);
    }
  }
  const roundOff = round2(roundOffAmount);
  const totalAmount = round2(taxableAmount + gstAmount + roundOff);
  return {
    baseAmount: base,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    gstAmount,
    roundOffAmount: roundOff,
    totalAmount: Math.max(0, totalAmount),
  };
};

export const generateIdempotencyKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `exp-${crypto.randomUUID()}`;
  }
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};
