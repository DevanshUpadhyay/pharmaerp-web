// src/contexts/routePipelinePolicy.js
// Pure policy & helper module (Option B: Business & Store levels, zero Work Modes)

import {
  WORK_LEVELS,
  clampWorkLevelToAllowed,
  normalizeWorkLevel,
} from "../utils/workAccess.js";

export const PIPELINE_LEVELS = {
  BUSINESS: WORK_LEVELS.BUSINESS,
  STORE: WORK_LEVELS.STORE,
};

export const PIPELINE_STORAGE_KEYS = {
  ACTIVE_LEVEL: "pahuch_pipeline_level",
  ACTIVE_COMPANY_ID: "pahuch_active_company_id",
  ACTIVE_BRANCH_ID: "pahuch_active_branch_id",
};

const ALL_LEVELS = [PIPELINE_LEVELS.BUSINESS, PIPELINE_LEVELS.STORE];

export const normalizePipelineLevel = (level) => normalizeWorkLevel(level);

/**
 * Default landing route for a level (clamped to user's permitted work levels).
 * Accepts optional workAccess (or permitted levels array) as 2nd parameter.
 */
export const getPipelineDefaultRoute = (level, workAccess = null) => {
  const allowedLevels = Array.isArray(workAccess)
    ? workAccess
    : workAccess?.allowedWorkLevels || null;

  const requested = normalizePipelineLevel(level) || PIPELINE_LEVELS.BUSINESS;
  const effectiveLevel =
    Array.isArray(allowedLevels) && allowedLevels.length > 0
      ? clampWorkLevelToAllowed(requested, allowedLevels)
      : requested;

  return effectiveLevel === PIPELINE_LEVELS.STORE
    ? "/dashboard/store"
    : "/dashboard/business";
};

/**
 * Reconciles active pipeline level with current company/branch availability.
 * Only Business & Store exist: Store requires activeCompany && activeBranch.
 */
export const reconcilePipelineLevel = (
  requestedLevel,
  { hasActiveCompany = false, hasActiveBranch = false } = {},
) => {
  const normalized = normalizePipelineLevel(requestedLevel);
  if (normalized === PIPELINE_LEVELS.STORE) {
    if (hasActiveCompany && hasActiveBranch) {
      return PIPELINE_LEVELS.STORE;
    }
    return PIPELINE_LEVELS.BUSINESS;
  }
  return PIPELINE_LEVELS.BUSINESS;
};

/**
 * Route Policy Matrix:
 * First matching rule wins (more specific paths MUST precede parent prefixes).
 */
export const ROUTE_POLICY_RULES = [
  // ── 1. Universal Routes (Allowed in both Business and Store) ────────────────
  {
    id: "universal-settings",
    match: (p) => p === "/settings" || p.startsWith("/settings/"),
    levels: ALL_LEVELS,
    universal: true,
  },
  {
    id: "universal-help",
    match: (p) => p === "/help-center" || p.startsWith("/help-center/"),
    levels: ALL_LEVELS,
    universal: true,
  },
  {
    id: "universal-profile",
    match: (p) => p === "/me" || p === "/profile",
    levels: ALL_LEVELS,
    universal: true,
  },
  {
    id: "universal-access-denied",
    match: (p) => p === "/access-denied",
    levels: ALL_LEVELS,
    universal: true,
  },

  // ── 2. Unified Dashboards & Legacy Redirect Aliases ─────────────────────────
  {
    id: "business-dashboard",
    match: (p) => p === "/dashboard/business",
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "store-dashboard",
    match: (p) => p === "/dashboard/store",
    levels: [PIPELINE_LEVELS.STORE],
  },
  {
    id: "legacy-business-redirects",
    match: (p) =>
      p === "/dashboard/workspace" ||
      p === "/dashboard/company" ||
      p === "/workspace-operations" ||
      p.startsWith("/workspace-operations/") ||
      p === "/company/operations" ||
      p.startsWith("/company/operations/") ||
      p === "/company-operations" ||
      p.startsWith("/company-operations/") ||
      p === "/branch-operations" ||
      p.startsWith("/branch-operations/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "legacy-store-redirects",
    match: (p) =>
      p === "/dashboard/branch" ||
      p === "/branch/operations" ||
      p.startsWith("/branch/operations/"),
    levels: [PIPELINE_LEVELS.STORE],
  },

  // ── 3. Setup Center & Business Onboarding ───────────────────────────────────
  {
    id: "setup-center",
    match: (p) => p === "/setup" || p.startsWith("/setup/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
    allowDuringOnboarding: true,
  },
  {
    id: "companies-onboarding",
    match: (p) => p === "/companies/create",
    levels: [PIPELINE_LEVELS.BUSINESS],
    allowDuringOnboarding: true,
  },
  {
    id: "branches-onboarding",
    match: (p) => p === "/branches/create",
    levels: [PIPELINE_LEVELS.BUSINESS],
    allowDuringOnboarding: true,
  },

  // ── 4. Business-Only Admin, Org, Accounting & Corporate Treasury ────────────
  {
    id: "companies-admin",
    match: (p) => p === "/companies" || p.startsWith("/companies/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "branches-admin",
    match: (p) => p === "/branches" || p.startsWith("/branches/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "members-admin",
    match: (p) => p === "/members" || p.startsWith("/members/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "roles-permissions",
    match: (p) =>
      p === "/roles-permissions" ||
      p.startsWith("/roles-permissions/") ||
      p === "/access-control" ||
      p.startsWith("/access-control/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "subscription",
    match: (p) => p === "/subscription" || p.startsWith("/subscription/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "suppliers-admin",
    match: (p) =>
      p === "/parties/suppliers" ||
      p.startsWith("/parties/suppliers/") ||
      p === "/suppliers" ||
      p.startsWith("/suppliers/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "catalog-masters",
    match: (p) => p === "/catalog" || p.startsWith("/catalog/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "corporate-treasury",
    match: (p) =>
      p === "/finance/treasury/bank-accounts" ||
      p.startsWith("/finance/treasury/bank-accounts/") ||
      p === "/bank-accounts" ||
      p.startsWith("/bank-accounts/") ||
      p === "/finance/treasury/bank-transactions" ||
      p.startsWith("/finance/treasury/bank-transactions/") ||
      p === "/finance/treasury/fund-transfers" ||
      p.startsWith("/finance/treasury/fund-transfers/") ||
      p === "/finance/treasury/cheque-management" ||
      p.startsWith("/finance/treasury/cheque-management/") ||
      p === "/finance/treasury/company-cash" ||
      p.startsWith("/finance/treasury/company-cash/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },
  {
    id: "finance-accounting",
    match: (p) =>
      p === "/finance/reports" ||
      p.startsWith("/finance/reports/") ||
      p === "/finance/ledger" ||
      p.startsWith("/finance/ledger/") ||
      p === "/finance/gst-ledger" ||
      p.startsWith("/finance/gst-ledger/") ||
      p === "/finance/account-balances" ||
      p.startsWith("/finance/account-balances/") ||
      p === "/finance/chart-of-accounts" ||
      p.startsWith("/finance/chart-of-accounts/") ||
      p === "/finance/journal-vouchers" ||
      p.startsWith("/finance/journal-vouchers/") ||
      p === "/finance/financial-periods" ||
      p.startsWith("/finance/financial-periods/"),
    levels: [PIPELINE_LEVELS.BUSINESS],
  },

  // ── 5. Store-Only Daily Counter & Branch Routes (POS, Marketplace, Slips) ───
  {
    id: "salaries",
    match: (p) =>
      p === "/finance/salaries" || p.startsWith("/finance/salaries/"),
    levels: ALL_LEVELS,
  },
  {
    id: "expenses",
    match: (p) =>
      p === "/finance/expenses" || p.startsWith("/finance/expenses/"),
    levels: ALL_LEVELS,
  },
  {
    id: "store-pos-sales",
    match: (p) =>
      !p.startsWith("/sales/credit-notes") &&
      (p === "/sales" ||
        p.startsWith("/sales/") ||
        p === "/sale" ||
        p.startsWith("/sale/")),
    levels: [PIPELINE_LEVELS.STORE],
  },
  {
    id: "store-marketplace",
    match: (p) => p === "/marketplace" || p.startsWith("/marketplace/"),
    levels: [PIPELINE_LEVELS.STORE],
  },
  {
    id: "store-company-cash-transfer-slips",
    match: (p) =>
      p === "/finance/treasury/company-cash-transfer-slips" ||
      p.startsWith("/finance/treasury/company-cash-transfer-slips/"),
    levels: [PIPELINE_LEVELS.STORE],
  },

  // ── 6. Shared Operational Routes (Business Oversite + Store Counter) ───────
  {
    id: "employees",
    match: (p) => p === "/employees" || p.startsWith("/employees/"),
    levels: ALL_LEVELS,
  },
  {
    id: "reports",
    match: (p) => p === "/reports" || p.startsWith("/reports/"),
    levels: ALL_LEVELS,
  },
  {
    id: "workspace-products",
    match: (p) =>
      p === "/workspace-products" || p.startsWith("/workspace-products/"),
    levels: ALL_LEVELS,
  },
  {
    id: "inventory",
    match: (p) =>
      p === "/inventory" ||
      p.startsWith("/inventory/") ||
      p === "/stock-metrics" ||
      p.startsWith("/stock-metrics/"),
    levels: ALL_LEVELS,
  },
  {
    id: "sales-credit-notes",
    match: (p) =>
      p === "/sales/credit-notes" || p.startsWith("/sales/credit-notes/"),
    levels: ALL_LEVELS,
  },
  {
    id: "billing-history",
    match: (p) => p === "/billing" || p.startsWith("/billing/"),
    levels: ALL_LEVELS,
  },
  {
    id: "sales-returns",
    match: (p) => p === "/sales-returns" || p.startsWith("/sales-returns/"),
    levels: ALL_LEVELS,
  },
  {
    id: "purchases",
    match: (p) => p === "/purchases" || p.startsWith("/purchases/"),
    levels: ALL_LEVELS,
  },
  {
    id: "store-operations",
    match: (p) => p === "/operations" || p.startsWith("/operations/"),
    levels: ALL_LEVELS,
  },
  {
    id: "store-treasury",
    match: (p) =>
      p === "/finance/treasury/branch-cash" ||
      p.startsWith("/finance/treasury/branch-cash/") ||
      p === "/finance/treasury/payment-qrs" ||
      p.startsWith("/finance/treasury/payment-qrs/") ||
      p === "/finance/treasury/upi-transactions" ||
      p.startsWith("/finance/treasury/upi-transactions/") ||
      p === "/finance/treasury/cash-transactions" ||
      p.startsWith("/finance/treasury/cash-transactions/") ||
      p === "/finance/treasury/cash-exchanges" ||
      p.startsWith("/finance/treasury/cash-exchanges/") ||
      p === "/finance/treasury/bank-deposit-slips" ||
      p.startsWith("/finance/treasury/bank-deposit-slips/") ||
      p === "/finance/treasury/cash-in-transit" ||
      p.startsWith("/finance/treasury/cash-in-transit/"),
    levels: ALL_LEVELS,
  },
  {
    id: "customers-doctors",
    match: (p) =>
      p === "/parties" ||
      p.startsWith("/parties/") ||
      p === "/customers" ||
      p.startsWith("/customers/") ||
      p === "/doctors" ||
      p.startsWith("/doctors/"),
    levels: ALL_LEVELS,
  },
];

export const resolveRoutePolicy = (pathname = "") => {
  const clean = pathname || "/";
  return ROUTE_POLICY_RULES.find((rule) => rule.match(clean)) || null;
};

/**
 * Resolves initial pipeline level from URL pathname during boot when no explicit
 * saved level is present.
 */
export const getLevelFromPathname = (pathname = "", currentContext = {}) => {
  const p = pathname || "/";
  if (
    p === "/dashboard/store" ||
    p === "/dashboard/branch" ||
    p.startsWith("/branch/operations") ||
    p === "/finance/salaries" ||
    p.startsWith("/finance/salaries/") ||
    p === "/finance/expenses" ||
    p.startsWith("/finance/expenses/") ||
    p === "/finance/treasury/company-cash-transfer-slips" ||
    p.startsWith("/finance/treasury/company-cash-transfer-slips/") ||
    (p.startsWith("/sales") && !p.startsWith("/sales/credit-notes")) ||
    p.startsWith("/sale/") ||
    p === "/sale" ||
    p.startsWith("/marketplace")
  ) {
    return PIPELINE_LEVELS.STORE;
  }

  if (
    p === "/dashboard/business" ||
    p === "/dashboard/workspace" ||
    p === "/dashboard/company" ||
    p.startsWith("/companies") ||
    p.startsWith("/branches") ||
    p.startsWith("/members") ||
    p.startsWith("/roles-permissions") ||
    p.startsWith("/access-control") ||
    p.startsWith("/subscription") ||
    p.startsWith("/finance/ledger") ||
    p.startsWith("/finance/chart-of-accounts") ||
    p.startsWith("/catalog")
  ) {
    return PIPELINE_LEVELS.BUSINESS;
  }

  if (currentContext?.currentLevel) {
    return (
      normalizePipelineLevel(currentContext.currentLevel) ||
      PIPELINE_LEVELS.BUSINESS
    );
  }
  return PIPELINE_LEVELS.BUSINESS;
};

export const isRouteAllowedForPipeline = (
  pathname = "/",
  {
    currentLevel = PIPELINE_LEVELS.BUSINESS,
    isSetupComplete = true,
    companyCompleted = true,
    hasActiveCompany = false,
    hasActiveBranch = false,
    allowedWorkLevels = null,
  } = {},
) => {
  const cleanPath = pathname || "/";

  const rawRequested = normalizePipelineLevel(currentLevel) || PIPELINE_LEVELS.BUSINESS;
  const clampedRoleLevel =
    Array.isArray(allowedWorkLevels) && allowedWorkLevels.length > 0
      ? clampWorkLevelToAllowed(rawRequested, allowedWorkLevels)
      : rawRequested;

  const effectiveLevel = reconcilePipelineLevel(clampedRoleLevel, {
    hasActiveCompany,
    hasActiveBranch,
  });

  const safeRedirect = getPipelineDefaultRoute(effectiveLevel, allowedWorkLevels);

  // Onboarding Setup Gate: only enforce on Business level when company/branch setup incomplete
  const effectiveSetupDone = isSetupComplete || companyCompleted;
  if (!effectiveSetupDone && effectiveLevel === PIPELINE_LEVELS.BUSINESS) {
    const onboardingAllowed =
      cleanPath === "/setup" ||
      cleanPath.startsWith("/setup/") ||
      cleanPath === "/companies/create" ||
      cleanPath === "/branches/create" ||
      cleanPath === "/help-center" ||
      cleanPath.startsWith("/help-center/") ||
      cleanPath === "/settings" ||
      cleanPath.startsWith("/settings/");

    if (!onboardingAllowed) {
      return {
        allowed: false,
        reason: "onboarding-incomplete",
        redirectTo: "/setup",
        effectiveLevel,
        allowedLevels: allowedWorkLevels,
      };
    }
  }

  // Root /dashboard resolves cleanly to the active level dashboard
  if (cleanPath === "/" || cleanPath === "/dashboard") {
    return {
      allowed: false,
      reason: "dashboard-root",
      redirectTo: safeRedirect,
      effectiveLevel,
      allowedLevels: allowedWorkLevels,
    };
  }

  const rule = resolveRoutePolicy(cleanPath);
  if (!rule) {
    return {
      allowed: true,
      reason: null,
      redirectTo: null,
      effectiveLevel,
      allowedLevels: allowedWorkLevels,
    };
  }

  // Enforce role's allowed work levels boundary
  if (
    !rule.universal &&
    Array.isArray(allowedWorkLevels) &&
    allowedWorkLevels.length > 0 &&
    !allowedWorkLevels.some((lvl) => rule.levels.includes(lvl))
  ) {
    return {
      allowed: false,
      reason: "role-level-denied",
      redirectTo: safeRedirect,
      effectiveLevel,
      allowedLevels: allowedWorkLevels,
      requiredLevels: rule.levels,
    };
  }

  // Store-only route requires active company + branch
  if (
    rule.levels.length === 1 &&
    rule.levels[0] === PIPELINE_LEVELS.STORE &&
    (!hasActiveCompany || !hasActiveBranch)
  ) {
    return {
      allowed: false,
      reason: "missing-branch-context",
      redirectTo: "/dashboard/business",
      effectiveLevel,
      allowedLevels: allowedWorkLevels,
      requiredLevels: rule.levels,
    };
  }

  // Universal route passes once role/context gates are clear
  if (rule.universal) {
    return {
      allowed: true,
      reason: null,
      redirectTo: null,
      effectiveLevel,
      allowedLevels: allowedWorkLevels,
    };
  }

  // Enforce active level matching rule
  if (!rule.levels.includes(effectiveLevel)) {
    return {
      allowed: false,
      reason: "level-mismatch",
      redirectTo: safeRedirect,
      effectiveLevel,
      allowedLevels: allowedWorkLevels,
      requiredLevels: rule.levels,
    };
  }

  return {
    allowed: true,
    reason: null,
    redirectTo: null,
    effectiveLevel,
    allowedLevels: allowedWorkLevels,
  };
};

export const filterNavForCollapsedRail = (groups = []) => {
  return (groups || [])
    .map((group) => ({
      ...group,
      items: (group.items || []).filter((item) => item.collapsedRail === true),
    }))
    .filter((group) => group.items.length > 0);
};
