import {
  Landmark,
  Scale,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

export const ACCOUNT_NATURES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];

export const ACCOUNT_NATURE_META = {
  ASSET: {
    nature: "ASSET",
    label: "Assets",
    shortLabel: "Asset",
    normalBalance: "dr",
    normalLabel: "Debit (Dr)",
    description: "Cash, bank accounts, customer receivables, inventory & fixed assets",
    icon: Landmark,
    badgeColor: "info",
    statColor: "info",
    accentBg: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
  },
  LIABILITY: {
    nature: "LIABILITY",
    label: "Liabilities",
    shortLabel: "Liability",
    normalBalance: "cr",
    normalLabel: "Credit (Cr)",
    description: "Supplier payables, GST & tax obligations, loans & short-term dues",
    icon: Scale,
    badgeColor: "warning",
    statColor: "warning",
    accentBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  EQUITY: {
    nature: "EQUITY",
    label: "Equity",
    shortLabel: "Equity",
    normalBalance: "cr",
    normalLabel: "Credit (Cr)",
    description: "Owner capital, partner investment & retained earnings reserves",
    icon: ShieldCheck,
    badgeColor: "purple",
    statColor: "purple",
    accentBg: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  },
  INCOME: {
    nature: "INCOME",
    label: "Income",
    shortLabel: "Income",
    normalBalance: "cr",
    normalLabel: "Credit (Cr)",
    description: "Pharmacy sales revenue, service income & indirect receipts",
    icon: TrendingUp,
    badgeColor: "success",
    statColor: "success",
    accentBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  EXPENSE: {
    nature: "EXPENSE",
    label: "Expenses",
    shortLabel: "Expense",
    normalBalance: "dr",
    normalLabel: "Debit (Dr)",
    description: "Stock purchases, salaries, rent, utilities & operating costs",
    icon: TrendingDown,
    badgeColor: "error",
    statColor: "error",
    accentBg: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
  },
};

export const normalizeAccountNature = (nature) => {
  const upper = String(nature || "").trim().toUpperCase();
  return ACCOUNT_NATURES.includes(upper) ? upper : null;
};

export const getAccountNatureMeta = (nature) => {
  const key = normalizeAccountNature(nature) || "ASSET";
  return ACCOUNT_NATURE_META[key];
};

export const resolveEntityId = (val) => {
  if (!val) return "";
  if (typeof val === "object") return String(val._id || val.id || "");
  return String(val);
};

export const formatStandingType = (balanceType = "dr") =>
  String(balanceType || "dr").toUpperCase() === "CR" ? "CR" : "DR";
