// src/layouts/app/components/header/accessibleSearchCommands.js
// Unified Global Search Index derived directly from SIDEBAR_NAV_GROUPS so every
// visible Workspace, Company, and Store sidebar page is guaranteed searchable.

import { Settings, User } from "lucide-react";
import { ROUTES } from "@/constants";
import { PIPELINE_LEVELS } from "@/contexts/routePipelinePolicy";
import {
  SIDEBAR_NAV_GROUPS,
  filterNavByPipeline,
} from "@/layouts/app/components/sidebar";
import { filterNavByPermission } from "@/layouts/app/components/sidebar/filterNavByPermission";

// Extra synonyms, descriptions, and keywords keyed by sidebar item id
const COMMAND_META_BY_ID = {
  "workspace-dashboard": {
    description: "Organization overview, companies, staff & plan health",
    keywords: ["workspace", "home", "dashboard", "overview"],
  },
  "company-dashboard": {
    description: "Company analytics, treasury, stores & GST summary",
    keywords: ["company", "business", "home", "dashboard", "overview"],
  },
  "business-companies": {
    description: "Legal entity, GSTIN & drug license details",
    keywords: ["company", "companies", "gstin", "license", "entity"],
  },
  "business-members": {
    description: "Invite staff and manage workspace/store access",
    keywords: ["member", "members", "staff", "user", "users", "invite", "team"],
  },
  "business-roles": {
    description: "Configure Business vs Store roles & permissions",
    keywords: ["role", "roles", "permission", "permissions", "rbac", "access"],
  },
  "business-subscription": {
    description: "Active plan limits, seats & billing",
    keywords: ["subscription", "plan", "upgrade", "billing", "seats"],
  },
  "business-catalog-masters": {
    description: "Global medicines, HSN, salt, categories, UOM & bank masters",
    keywords: ["catalog", "master", "masters", "hsn", "salt", "manufacturer", "uom", "category", "tax", "bank master"],
  },
  "business-reports-hub": {
    description: "Sales, purchase, expiry & GST business analytics",
    keywords: ["report", "reports", "analytics", "schedule h", "expiry", "tally"],
  },
  "branch-operations-hub": {
    description: "Inspect bills, purchases, stock & shifts across all store counters",
    keywords: ["store counters", "branch operations", "all stores", "audit", "counters"],
  },
  "business-branches": {
    description: "Manage pharmacy store outlets & branch settings",
    keywords: ["branch", "branches", "store", "stores", "outlet", "outlets"],
  },
  "business-products": {
    description: "Company medicine catalog, MRP & batch rules",
    keywords: ["product", "products", "medicine", "medicines", "catalog", "mrp", "salt"],
  },
  "store-products": {
    description: "Store medicine catalog, MRP & pricing",
    keywords: ["product", "products", "medicine", "medicines", "mrp"],
  },
  "business-purchases": {
    description: "Record distributor purchase invoices (GRN)",
    keywords: ["purchase", "purchases", "grn", "supplier bill", "inward"],
  },
  "store-purchases": {
    description: "Record inward distributor bills & stock receipts",
    keywords: ["purchase", "purchases", "grn", "inward"],
  },
  "business-purchase-returns": {
    description: "Return expired or damaged stock to suppliers",
    keywords: ["purchase return", "debit note", "supplier return"],
  },
  "store-purchase-returns": {
    description: "Return expired or damaged stock to suppliers",
    keywords: ["purchase return", "debit note", "supplier return"],
  },
  "business-stock-metrics": {
    description: "Batch-wise stock levels, near expiry & low stock",
    keywords: ["stock", "inventory", "batch", "matrix", "expiry", "near expiry", "low stock"],
  },
  "store-stock-metrics": {
    description: "Store batch stock levels, near expiry & low stock",
    keywords: ["stock", "inventory", "batch", "expiry"],
  },
  "business-expired-scrap": {
    description: "Track and write off expired or damaged inventory",
    keywords: ["expired", "scrap", "expiry", "damaged", "waste"],
  },
  "store-expired-scrap": {
    description: "Expired and damaged counter medicine write-offs",
    keywords: ["expired", "scrap", "expiry", "damaged"],
  },
  "business-transfer-orders": {
    description: "Move medicine stock across store branches",
    keywords: ["transfer", "transfer order", "inter-branch", "stock movement"],
  },
  "store-transfer-orders": {
    description: "Send or receive inter-branch stock transfers",
    keywords: ["transfer", "transfer order", "stock movement"],
  },
  "business-general-ledger": {
    description: "Double-entry accounting hierarchy & group statements",
    keywords: ["ledger", "general ledger", "accounts", "asset", "liability", "income", "expense"],
  },
  "business-all-ledger-accounts": {
    description: "Searchable directory of all ledger accounts & balances",
    keywords: ["all ledger", "accounts", "trial balance", "chart of accounts"],
  },
  "view-gstr-1": {
    description: "Outward supplies & B2B/B2C GST sales register",
    keywords: ["gst", "gstr", "gstr-1", "gstr1", "outward", "tax", "filing"],
  },
  "view-gstr-2": {
    description: "Inward supplies & ITC purchase GST register",
    keywords: ["gst", "gstr", "gstr-2", "gstr2", "inward", "itc", "tax"],
  },
  "view-gstr-3b": {
    description: "Monthly GST tax liability & summary return",
    keywords: ["gst", "gstr", "gstr-3b", "gstr3b", "summary", "tax", "return"],
  },
  "business-financial-reports": {
    description: "Profit & Loss, Balance Sheet & Trial Balance",
    keywords: ["financial statements", "profit loss", "p&l", "balance sheet", "trial balance"],
  },
  "business-journal-vouchers": {
    description: "Manual adjustment & double-entry journal vouchers",
    keywords: ["journal", "voucher", "jv", "adjustment", "accounting"],
  },
  "store-expenses": {
    description: "Record daily store expenses via cash drawer or bank account",
    keywords: ["expense", "expenses", "petty cash", "rent", "salary", "electricity", "tea", "cleaning"],
  },
  "store-salaries": {
    description: "Pay branch staff salaries, weekly wages or cash advances",
    keywords: ["salary", "salaries", "payroll", "wages", "advance", "payslip", "staff"],
  },
  "business-financial-periods": {
    description: "Fiscal year & accounting period controls",
    keywords: ["financial period", "fiscal year", "fy", "accounting period"],
  },
  "business-bank-accounts": {
    description: "Company bank accounts, IFSC & live balances",
    keywords: ["bank", "bank account", "ifsc", "balance"],
  },
  "business-bank-deposit-slips": {
    description: "Bank cash/cheque deposit slips & verification",
    keywords: ["bank deposit", "deposit slip", "cash deposit"],
  },
  "business-company-cash": {
    description: "Company HQ unified cash vault & inward/outward transactions",
    keywords: ["company cash", "hq cash", "vault", "head office cash", "main cash"],
  },
  "business-cash-in-transit": {
    description: "Monitor pending bank, branch & company cash transfers in transit",
    keywords: ["cash in transit", "in transit", "pending slips"],
  },
  "business-expenses": {
    description: "Record & pay company or branch operating expenses via Company Cash or Bank",
    keywords: ["expense", "expenses", "rent", "utility", "company cash expense"],
  },
  "business-salaries": {
    description: "Pay employee salaries & advances via Company Cash, Bank or Split",
    keywords: ["salary", "salaries", "payroll", "advance", "company cash salary"],
  },
  "store-company-cash-transfer-slips": {
    description: "Send reserve vault cash from this store branch to Company HQ",
    keywords: ["send to company", "company cash", "branch to company", "ccs"],
  },
  "store-bank-deposit-slips": {
    description: "Submit store cash deposit slips to bank",
    keywords: ["bank deposit", "deposit slip", "cash deposit"],
  },
  "business-customers": {
    description: "Retail & credit patients directory (Udhar)",
    keywords: ["customer", "customers", "patient", "udhar", "credit"],
  },
  "store-customers": {
    description: "Counter customers & credit receivables",
    keywords: ["customer", "customers", "patient", "udhar", "credit"],
  },
  "business-suppliers": {
    description: "Wholesale pharma distributors & payables",
    keywords: ["supplier", "suppliers", "vendor", "distributor", "stockist"],
  },
  "business-doctors": {
    description: "Prescribing doctors directory",
    keywords: ["doctor", "doctors", "rx", "prescription"],
  },
  "business-employees": {
    description: "View all company employees across branches or filter by branch",
    keywords: ["employee", "employees", "staff", "company employees", "branch staff", "hr"],
  },
  "store-doctors": {
    description: "Prescribing doctors for counter bills",
    keywords: ["doctor", "doctors", "rx", "prescription"],
  },
  "store-employees": {
    description: "View or add employees in your active pharmacy branch",
    keywords: ["employee", "employees", "staff", "helper", "branch"],
  },
  "store-dashboard": {
    description: "Counter billing launchpad, live shift & branch metrics",
    keywords: ["store", "branch", "home", "dashboard", "counter"],
  },
  "store-pos-billing": {
    description: "Fast medicine retail billing & thermal receipt",
    keywords: ["pos", "billing", "bill", "sale", "invoice", "checkout", "counter"],
  },
  "store-sale-invoices": {
    description: "All customer bills, pending dues & receipts",
    keywords: ["invoices", "sale invoices", "bills", "sales history"],
  },
  "store-sales-returns": {
    description: "Customer medicine return & stock restock",
    keywords: ["return", "refund", "sales return"],
  },
  "store-credit-notes": {
    description: "Customer store credits & return adjustments",
    keywords: ["credit note", "refund note"],
  },
  "store-shifts": {
    description: "Open, inspect & close counter cashier shifts",
    keywords: ["shift", "shifts", "cashier", "register"],
  },
  "store-business-days": {
    description: "Open & end daily pharmacy business days",
    keywords: ["business day", "day open", "eod"],
  },
  "store-cash-counter": {
    description: "Live cash drawer, running/frozen balance & denominations",
    keywords: ["till", "cash counter", "drawer", "branch cash", "cash"],
  },
  "store-payment-qrs": {
    description: "Store UPI QR codes & digital settlement",
    keywords: ["upi", "qr", "gpay", "phonepe"],
  },
  "store-upi-transactions": {
    description: "Store digital UPI payment logs & verification",
    keywords: ["upi", "transactions", "digital", "gpay", "phonepe"],
  },
  "store-cash-transactions": {
    description: "Store drawer cash inflows & outflows ledger",
    keywords: ["cash transaction", "cash", "petty cash"],
  },
  "store-cash-exchanges": {
    description: "Cash transfers & denomination exchanges at counter",
    keywords: ["cash exchange", "denomination", "transfer"],
  },
  "store-reports-hub": {
    description: "Daily sales, Schedule H & counter reports",
    keywords: ["report", "reports", "schedule h", "store reports"],
  },
  "store-marketplace": {
    description: "Online pharmacy store orders & marketplace listing",
    keywords: ["online store", "marketplace", "orders", "delivery"],
  },
  help: {
    description: "Guides, keyboard shortcuts & support center",
    keywords: ["help", "support", "docs", "shortcuts"],
  },
};

const UNIVERSAL_EXTRA_COMMANDS = [
  {
    id: "cmd-settings",
    label: "Settings",
    fullLabel: "Account & System Preferences",
    category: "System",
    path: ROUTES.SETTINGS,
    icon: Settings,
    description: "Account, appearance & system preferences",
    keywords: ["settings", "preferences", "theme", "appearance", "account"],
  },
  {
    id: "cmd-profile",
    label: "My Profile",
    fullLabel: "User Profile & Password",
    category: "System",
    path: ROUTES.PROFILE,
    icon: User,
    description: "Personal profile & security settings",
    keywords: ["profile", "me", "account", "password"],
  },
];

const buildCommandEntry = ({ item, group, parentItem = null }) => {
  const meta = COMMAND_META_BY_ID[item.id] || {};
  const category = parentItem ? `${group.label} · ${parentItem.label}` : group.label;
  return {
    id: item.id || `${group.id}-${item.label}`,
    label: item.label,
    fullLabel: meta.description || category,
    description: meta.description || "",
    category,
    path: item.path,
    icon: item.icon || parentItem?.icon || Settings,
    keywords: meta.keywords || [],
  };
};

export const getAccessibleSearchCommands = (
  can,
  canAny,
  isOwner = false,
  activeLevel = PIPELINE_LEVELS.BUSINESS,
  workAccess = null,
  {
    hasActiveCompany = true,
    hasActiveBranch = true,
    isSetupComplete = true,
    companyCompleted = true,
    branchCompleted = true,
  } = {},
) => {
  const pipelineFiltered = filterNavByPipeline(SIDEBAR_NAV_GROUPS, activeLevel, {
    hasActiveCompany,
  });

  const visibleGroups = filterNavByPermission(
    pipelineFiltered,
    can,
    canAny,
    isOwner,
    {
      isSetupComplete,
      companyCompleted,
      branchCompleted,
      hasActiveCompany,
      hasActiveBranch,
      workAccess,
    },
  );

  const commands = [];
  const seenKeys = new Set();

  for (const group of visibleGroups) {
    for (const item of group.items || []) {
      if (item.children?.length) {
        for (const child of item.children) {
          if (!child.path) continue;
          const entry = buildCommandEntry({ item: child, group, parentItem: item });
          const dedupKey = `${entry.path}::${entry.label}`;
          if (!seenKeys.has(dedupKey)) {
            seenKeys.add(dedupKey);
            commands.push(entry);
          }
        }
        continue;
      }

      if (!item.path) continue;
      const entry = buildCommandEntry({ item, group });
      const dedupKey = `${entry.path}::${entry.label}`;
      if (!seenKeys.has(dedupKey)) {
        seenKeys.add(dedupKey);
        commands.push(entry);
      }
    }
  }

  for (const extra of UNIVERSAL_EXTRA_COMMANDS) {
    const dedupKey = `${extra.path}::${extra.label}`;
    if (extra.path && !seenKeys.has(dedupKey)) {
      seenKeys.add(dedupKey);
      commands.push(extra);
    }
  }

  return commands;
};

export const filterSearchCommands = (commands = [], rawQuery = "") => {
  const query = String(rawQuery || "").trim().toLowerCase();
  if (!query) return commands;

  return commands.filter((cmd) => {
    if (cmd.label?.toLowerCase().includes(query)) return true;
    if (cmd.fullLabel?.toLowerCase().includes(query)) return true;
    if (cmd.category?.toLowerCase().includes(query)) return true;
    if (cmd.description?.toLowerCase().includes(query)) return true;
    if (cmd.path?.toLowerCase().includes(query)) return true;
    if (
      Array.isArray(cmd.keywords) &&
      cmd.keywords.some((kw) => String(kw).toLowerCase().includes(query))
    ) {
      return true;
    }
    return false;
  });
};

export default getAccessibleSearchCommands;
