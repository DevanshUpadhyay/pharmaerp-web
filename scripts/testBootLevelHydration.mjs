// pharmaerp-web/scripts/testBootLevelHydration.mjs
import assert from "node:assert/strict";
import {
  PIPELINE_LEVELS,
} from "../src/contexts/routePipelinePolicy.js";
import {
  normalizeStoredId,
  resolveRequestedBootLevel,
  needsContextHydration,
  hydrateBootContext,
  shouldDeferDeepLinkEvaluation,
} from "../src/layouts/app/bootContextPolicy.js";

// ─── 1. Storage ID Normalization ──────────────────────────────────────────────
assert.equal(normalizeStoredId(null), null);
assert.equal(normalizeStoredId(""), null);
assert.equal(normalizeStoredId("null"), null);
assert.equal(normalizeStoredId("undefined"), null);
assert.equal(normalizeStoredId("  comp_123 "), "comp_123");

// ─── 2. Requested Boot Level Resolution (Legacy mapping -> business | store) ─
assert.equal(
  resolveRequestedBootLevel({ savedLevel: "branch", pathname: "/sales" }),
  PIPELINE_LEVELS.STORE,
);
assert.equal(
  resolveRequestedBootLevel({ savedLevel: "store", pathname: "/sales" }),
  PIPELINE_LEVELS.STORE,
);
assert.equal(
  resolveRequestedBootLevel({ savedLevel: "company", pathname: "/dashboard/company" }),
  PIPELINE_LEVELS.BUSINESS,
);
assert.equal(
  resolveRequestedBootLevel({ savedLevel: "workspace", pathname: "/companies" }),
  PIPELINE_LEVELS.BUSINESS,
);
assert.equal(
  resolveRequestedBootLevel({ savedLevel: null, pathname: "/dashboard/store" }),
  PIPELINE_LEVELS.STORE,
);
assert.equal(
  resolveRequestedBootLevel({ savedLevel: null, pathname: "/dashboard/business" }),
  PIPELINE_LEVELS.BUSINESS,
);

// Role clamping overrides saved Business level for Store-only staff
assert.equal(
  resolveRequestedBootLevel({
    savedLevel: "business",
    pathname: "/dashboard/business",
    allowedWorkLevels: ["store"],
  }),
  PIPELINE_LEVELS.STORE,
);

// ─── 3. needsContextHydration checks ──────────────────────────────────────────
assert.equal(
  needsContextHydration({
    requestedLevel: PIPELINE_LEVELS.BUSINESS,
    savedCompanyId: null,
    savedBranchId: null,
    currentCompany: null,
    currentBranch: null,
    companies: [{ _id: "c1", name: "Single Co" }],
  }),
  true, // Single-company auto-hydration required!
);

assert.equal(
  needsContextHydration({
    requestedLevel: PIPELINE_LEVELS.BUSINESS,
    savedCompanyId: "c1",
    savedBranchId: null,
    currentCompany: { _id: "c1" },
    currentBranch: null,
    companies: [{ _id: "c1" }],
  }),
  false,
);

assert.equal(
  needsContextHydration({
    requestedLevel: PIPELINE_LEVELS.STORE,
    savedCompanyId: "c1",
    savedBranchId: "b1",
    currentCompany: { _id: "c1" },
    currentBranch: null,
  }),
  true,
);

assert.equal(
  needsContextHydration({
    requestedLevel: PIPELINE_LEVELS.STORE,
    savedCompanyId: "c1",
    savedBranchId: "b1",
    currentCompany: { _id: "c1" },
    currentBranch: { _id: "b1" },
  }),
  false,
);

// ─── 4. Async Boot Context Hydration Flows ────────────────────────────────────
{
  // Single-company Business boot MUST auto-select companies[0]!
  const result = await hydrateBootContext({
    savedLevel: "business",
    savedCompanyId: null,
    savedBranchId: null,
    pathname: "/dashboard/business",
    workspaces: [{ _id: "ws1", name: "Main WS" }],
    currentWorkspace: { _id: "ws1", name: "Main WS" },
    fetchCompanies: async () => [{ _id: "c1", name: "Apollo Retail Pvt Ltd" }],
    fetchBranches: async () => [{ _id: "b1", companyId: "c1", name: "Main Store" }],
  });

  assert.equal(result.effectiveLevel, PIPELINE_LEVELS.BUSINESS);
  assert.equal(result.company?._id, "c1");
  assert.equal(result.branch, null);
  assert.equal(result.branches.length, 1);
  assert.deepEqual(result.storageUpdates, {
    activeLevel: "business",
    activeCompanyId: "c1",
    activeBranchId: null,
  });
}

{
  // Multi-company Business boot with no savedCompanyId defaults to "All Companies" (null)
  const result = await hydrateBootContext({
    savedLevel: "business",
    savedCompanyId: null,
    savedBranchId: null,
    pathname: "/dashboard/business",
    workspaces: [{ _id: "ws1", name: "Main WS" }],
    currentWorkspace: { _id: "ws1", name: "Main WS" },
    fetchCompanies: async () => [
      { _id: "c1", name: "First Co" },
      { _id: "c2", name: "Second Co" },
    ],
    fetchBranches: async () => [],
  });

  assert.equal(result.effectiveLevel, PIPELINE_LEVELS.BUSINESS);
  assert.equal(result.company, null);
  assert.equal(result.branch, null);
}

{
  // Multi-company Business boot with savedCompanyId restores saved company c2
  const result = await hydrateBootContext({
    savedLevel: "company",
    savedCompanyId: "c2",
    savedBranchId: null,
    pathname: "/dashboard/business",
    workspaces: [{ _id: "ws1", name: "Main WS" }],
    currentWorkspace: { _id: "ws1", name: "Main WS" },
    fetchCompanies: async () => [
      { _id: "c1", name: "First Co" },
      { _id: "c2", name: "Second Co" },
    ],
    fetchBranches: async () => [{ _id: "b1", name: "C2 Store" }],
  });

  assert.equal(result.effectiveLevel, PIPELINE_LEVELS.BUSINESS);
  assert.equal(result.company?._id, "c2");
  assert.equal(result.branch, null);
}

{
  // Store level refresh: restores saved Company c2 AND Branch b3 cleanly
  const companies = [
    { _id: "c1", name: "First Co" },
    { _id: "c2", name: "Second Co" },
  ];
  const branchesByCompany = {
    c1: [{ _id: "b1", companyId: "c1", name: "C1 Store" }],
    c2: [
      { _id: "b2", companyId: "c2", name: "C2 Store 1" },
      { _id: "b3", companyId: "c2", name: "C2 Store 2" },
    ],
  };

  const result = await hydrateBootContext({
    savedLevel: "store",
    savedCompanyId: "c2",
    savedBranchId: "b3",
    pathname: "/sales",
    workspaces: [{ _id: "ws1", name: "Main WS" }],
    currentWorkspace: { _id: "ws1", name: "Main WS" },
    fetchCompanies: async () => companies,
    fetchBranches: async (companyId) => branchesByCompany[companyId] || [],
  });

  assert.equal(result.effectiveLevel, PIPELINE_LEVELS.STORE);
  assert.equal(result.company?._id, "c2");
  assert.equal(result.branch?._id, "b3");
  assert.deepEqual(result.storageUpdates, {
    activeLevel: "store",
    activeCompanyId: "c2",
    activeBranchId: "b3",
  });
}

{
  // Deleted branch fallback for Business user: gracefully moves to Business keeping company
  const result = await hydrateBootContext({
    savedLevel: "store",
    savedCompanyId: "c2",
    savedBranchId: "b_deleted",
    pathname: "/sales",
    workspaces: [{ _id: "ws1", name: "Main WS" }],
    currentWorkspace: { _id: "ws1", name: "Main WS" },
    allowedWorkLevels: ["business", "store"],
    fetchCompanies: async () => [{ _id: "c2", name: "Second Co" }],
    fetchBranches: async () => [{ _id: "b2", companyId: "c2", name: "Other Store" }],
  });

  assert.equal(result.effectiveLevel, PIPELINE_LEVELS.BUSINESS);
  assert.equal(result.company?._id, "c2");
  assert.equal(result.branch, null);
}

// ─── 5. Deep Link Sync Readiness Guard (No workMode dependencies) ─────────────
assert.equal(
  shouldDeferDeepLinkEvaluation({
    isSyncComplete: false,
    isSetupLoading: false,
    workspaceId: "ws1",
    setupStatus: { progress: { percentage: 100 } },
  }),
  true,
);

assert.equal(
  shouldDeferDeepLinkEvaluation({
    isSyncComplete: true,
    isSetupLoading: false,
    workspaceId: "ws1",
    setupStatus: null,
  }),
  true,
);

assert.equal(
  shouldDeferDeepLinkEvaluation({
    isSyncComplete: true,
    isSetupLoading: false,
    workspaceId: "ws1",
    setupStatus: { steps: { company: { completed: true }, branch: { completed: true } } },
  }),
  false,
);

console.log("✅ testBootLevelHydration passed: all Option B boot & single-company checks green.");
