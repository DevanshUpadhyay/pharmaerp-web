// pharmaerp-web/scripts/testRoutePipelinePolicy.mjs
import assert from "node:assert/strict";
import {
  PIPELINE_LEVELS,
  getPipelineDefaultRoute,
  reconcilePipelineLevel,
  resolveRoutePolicy,
  isRouteAllowedForPipeline,
  filterNavForCollapsedRail,
} from "../src/contexts/routePipelinePolicy.js";
import { filterNavByPipeline } from "../src/layouts/app/components/sidebar/filterNavByPipeline.js";
import { getHeaderBreadcrumbs } from "../src/layouts/app/components/header/headerBreadcrumbs.js";

const BUSINESS_ROUTES = [
  "/dashboard/business",
  "/companies",
  "/companies/create",
  "/branches",
  "/branches/create",
  "/members",
  "/members/invite",
  "/roles-permissions",
  "/subscription/upgrade-plan",
  "/parties/customers",
  "/parties/suppliers",
  "/doctors",
  "/employees",
  "/catalog/hsn-master",
  "/workspace-products",
  "/purchases",
  "/inventory/stock-metrics",
  "/inventory/transfer-orders",
  "/finance/reports",
  "/finance/ledger",
  "/finance/gst-ledger/gstr-1",
  "/finance/treasury/bank-accounts",
  "/finance/treasury/fund-transfers",
  "/finance/treasury/cheque-management",
  "/finance/treasury/bank-deposit-slips",
  "/finance/treasury/cash-in-transit",
  "/finance/treasury/branch-cash",
  "/finance/treasury/company-cash",
  "/finance/expenses",
  "/finance/expenses/create",
  "/finance/expenses/categories",
  "/finance/expenses/exp-123",
  "/finance/salaries",
  "/finance/salaries/sal-123",
  "/reports",
  "/settings",
  "/help-center",
];

const STORE_ROUTES = [
  "/dashboard/store",
  "/sales",
  "/billing",
  "/sales-returns",
  "/sales/credit-notes",
  "/parties/customers",
  "/doctors",
  "/employees",
  "/workspace-products",
  "/purchases",
  "/inventory/stock-metrics",
  "/inventory/transfer-orders",
  "/operations/shifts",
  "/operations/business-days",
  "/finance/treasury/branch-cash",
  "/finance/treasury/payment-qrs",
  "/finance/treasury/upi-transactions",
  "/finance/treasury/cash-transactions",
  "/finance/treasury/cash-exchanges",
  "/finance/treasury/bank-deposit-slips",
  "/finance/treasury/cash-in-transit",
  "/finance/treasury/company-cash-transfer-slips",
  "/finance/expenses",
  "/finance/expenses/create",
  "/finance/expenses/exp-123",
  "/finance/salaries",
  "/finance/salaries/sal-123",
  "/marketplace",
  "/reports",
  "/settings",
  "/help-center",
];

const run = () => {
  // 1. All Business routes allowed in Business level
  for (const path of BUSINESS_ROUTES) {
    const check = isRouteAllowedForPipeline(path, {
      currentLevel: PIPELINE_LEVELS.BUSINESS,
      isSetupComplete: true,
      hasActiveCompany: true,
      hasActiveBranch: false,
    });
    assert.equal(
      check.allowed,
      true,
      `Expected Business route ${path} to be allowed, got ${check.reason} -> ${check.redirectTo}`,
    );
  }

  // 2. All Store routes allowed in Store level
  for (const path of STORE_ROUTES) {
    const check = isRouteAllowedForPipeline(path, {
      currentLevel: PIPELINE_LEVELS.STORE,
      isSetupComplete: true,
      hasActiveCompany: true,
      hasActiveBranch: true,
    });
    assert.equal(
      check.allowed,
      true,
      `Expected Store route ${path} to be allowed, got ${check.reason} -> ${check.redirectTo}`,
    );
  }

  // 3. Corporate treasury, admin, and accounting routes MUST NOT leak to Store level
  for (const path of [
    "/dashboard/business",
    "/companies",
    "/branches",
    "/members",
    "/roles-permissions",
    "/finance/ledger",
    "/finance/chart-of-accounts",
    "/finance/treasury/bank-accounts",
    "/finance/treasury/fund-transfers",
    "/finance/treasury/cheque-management",
    "/finance/treasury/company-cash",
  ]) {
    const storeBlocked = isRouteAllowedForPipeline(path, {
      currentLevel: PIPELINE_LEVELS.STORE,
      isSetupComplete: true,
      hasActiveCompany: true,
      hasActiveBranch: true,
    });
    assert.equal(storeBlocked.allowed, false, `Expected ${path} blocked at Store level`);
    assert.equal(storeBlocked.redirectTo, "/dashboard/store");
  }

  // 4. POS / Store Dashboard & Store-only Slips blocked when in Business level without entering a store
  for (const path of [
    "/dashboard/store",
    "/sales",
    "/marketplace",
    "/finance/treasury/company-cash-transfer-slips",
  ]) {
    const bizCheck = isRouteAllowedForPipeline(path, {
      currentLevel: PIPELINE_LEVELS.BUSINESS,
      isSetupComplete: true,
      hasActiveCompany: true,
      hasActiveBranch: false,
    });
    assert.equal(bizCheck.allowed, false, `Expected ${path} blocked at Business level`);
    assert.equal(bizCheck.redirectTo, "/dashboard/business");
  }

  // 5. Generic /dashboard resolves cleanly per active level (no modes!)
  assert.equal(
    getPipelineDefaultRoute(PIPELINE_LEVELS.BUSINESS),
    "/dashboard/business",
  );
  assert.equal(
    getPipelineDefaultRoute(PIPELINE_LEVELS.STORE),
    "/dashboard/store",
  );
  assert.equal(
    isRouteAllowedForPipeline("/dashboard", {
      currentLevel: PIPELINE_LEVELS.BUSINESS,
      isSetupComplete: true,
      hasActiveCompany: true,
    }).redirectTo,
    "/dashboard/business",
  );
  assert.equal(
    isRouteAllowedForPipeline("/dashboard", {
      currentLevel: PIPELINE_LEVELS.STORE,
      isSetupComplete: true,
      hasActiveCompany: true,
      hasActiveBranch: true,
    }).redirectTo,
    "/dashboard/store",
  );

  // 6. Legacy level names reconcile cleanly
  assert.equal(
    reconcilePipelineLevel("branch", { hasActiveCompany: true, hasActiveBranch: true }),
    PIPELINE_LEVELS.STORE,
  );
  assert.equal(
    reconcilePipelineLevel("branch", { hasActiveCompany: true, hasActiveBranch: false }),
    PIPELINE_LEVELS.BUSINESS,
  );
  assert.equal(reconcilePipelineLevel("workspace"), PIPELINE_LEVELS.BUSINESS);
  assert.equal(reconcilePipelineLevel("company"), PIPELINE_LEVELS.BUSINESS);

  // 7. Incomplete setup allows /setup, /companies/create, /branches/create on Business level
  assert.equal(
    isRouteAllowedForPipeline("/companies/create", {
      currentLevel: PIPELINE_LEVELS.BUSINESS,
      isSetupComplete: false,
      companyCompleted: false,
    }).allowed,
    true,
  );
  assert.equal(
    isRouteAllowedForPipeline("/branches/create", {
      currentLevel: PIPELINE_LEVELS.BUSINESS,
      isSetupComplete: false,
      companyCompleted: true,
    }).allowed,
    true,
  );

  // 8. Subroutes render breadcrumbs
  assert.deepEqual(getHeaderBreadcrumbs("/companies/create"), [
    { label: "Companies", to: "/companies" },
    { label: "Create Company", to: null },
  ]);
  assert.deepEqual(getHeaderBreadcrumbs("/sales/edit/inv-123"), [
    { label: "Sale Invoices", to: "/billing" },
    { label: "Edit Invoice", to: null },
  ]);

  // 9. Collapsed sidebar rail curates essential items & drops empty groups
  const curatedRail = filterNavForCollapsedRail([
    {
      id: "store-counter",
      items: [{ id: "billing", collapsedRail: true }, { id: "sales-returns" }],
    },
    { id: "empty", items: [{ id: "help" }] },
  ]);
  assert.equal(curatedRail.length, 1);
  assert.deepEqual(
    curatedRail[0].items.map((item) => item.id),
    ["billing"],
  );

  // 10. Workspace vs Company sidebar scoping under Business level
  const sampleNavGroups = [
    {
      id: "workspace-org",
      levels: ["business"],
      scopes: ["workspace"],
      items: [{ id: "business-members", label: "Staff & Members" }],
    },
    {
      id: "company-finance",
      levels: ["business"],
      scopes: ["company"],
      items: [{ id: "business-general-ledger", label: "General Ledger" }],
    },
    {
      id: "store-pos",
      levels: ["store"],
      items: [{ id: "store-pos-billing", label: "Billing (POS)" }],
    },
    {
      id: "help",
      levels: ["all"],
      items: [{ id: "help", label: "Help" }],
    },
  ];

  const workspaceGroups = filterNavByPipeline(sampleNavGroups, "business", {
    hasActiveCompany: false,
  });
  assert.deepEqual(
    workspaceGroups.map((g) => g.id),
    ["workspace-org", "help"],
  );

  const companyGroups = filterNavByPipeline(sampleNavGroups, "business", {
    hasActiveCompany: true,
  });
  assert.deepEqual(
    companyGroups.map((g) => g.id),
    ["company-finance", "help"],
  );

  const storeGroups = filterNavByPipeline(sampleNavGroups, "store", {
    hasActiveCompany: true,
  });
  assert.deepEqual(
    storeGroups.map((g) => g.id),
    ["store-pos", "help"],
  );

  assert.ok(resolveRoutePolicy("/dashboard/business"));
  assert.ok(resolveRoutePolicy("/dashboard/store"));

  console.log("✅ All Option B routePipelinePolicy tests passed!");
};

run();
