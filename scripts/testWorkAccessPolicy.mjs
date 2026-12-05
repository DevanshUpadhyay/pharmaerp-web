// pharmaerp-web/scripts/testWorkAccessPolicy.mjs
import assert from "node:assert/strict";
import workAccessHelper, {
  WORK_LEVELS,
  WORK_ACCESS_PERMISSIONS,
  normalizeWorkLevel,
  expandWorkLevelHierarchy,
  resolveRoleWorkAccess,
  resolveMyWorkAccess,
  isWorkLevelAllowed,
  clampWorkLevelToAllowed,
  syncPermissionsWithWorkAccess,
  parsePermissionKey,
  isWorkAccessPermissionKey,
} from "../src/utils/workAccess.js";
import {
  PIPELINE_LEVELS,
  isRouteAllowedForPipeline,
} from "../src/contexts/routePipelinePolicy.js";
import {
  resolveRequestedBootLevel,
  hydrateBootContext,
} from "../src/layouts/app/bootContextPolicy.js";

// 1. WORK_MODES is removed and WORK_LEVELS exposes ONLY business & store
assert.equal(workAccessHelper.WORK_MODES, undefined);
assert.deepEqual(WORK_LEVELS, { BUSINESS: "business", STORE: "store" });
assert.equal(normalizeWorkLevel("workspace"), "business");
assert.equal(normalizeWorkLevel("company"), "business");
assert.equal(normalizeWorkLevel("branch"), "store");
assert.deepEqual(expandWorkLevelHierarchy("business"), ["business", "store"]);
assert.deepEqual(expandWorkLevelHierarchy("store"), ["store"]);

// 2. Cashier / Store-only role maps legacy branch -> store and rejects Business routes
const cashier = resolveRoleWorkAccess({
  code: "cashier",
  workModes: ["operation"],
  workLevel: "branch",
  permissions: ["sale:create", "work-level:branch", "work-mode:operation"],
});
assert.equal(cashier.highestWorkLevel, "store");
assert.equal(cashier.allowedWorkModes, undefined);
assert.deepEqual(cashier.allowedWorkLevels, ["store"]);
assert.equal(isWorkLevelAllowed(cashier, "store"), true);
assert.equal(isWorkLevelAllowed(cashier, "business"), false);
assert.equal(clampWorkLevelToAllowed("business", cashier), "store");

// Boot requested level clamps to store even if URL asks for business
assert.equal(
  resolveRequestedBootLevel({
    savedLevel: "workspace",
    pathname: "/dashboard/business",
    allowedWorkLevels: cashier.allowedWorkLevels,
  }),
  PIPELINE_LEVELS.STORE,
);

// Async boot hydration auto-selects first permitted company & branch for store-only staff
const hydratedStoreStaff = await hydrateBootContext({
  savedLevel: "workspace",
  savedCompanyId: null,
  savedBranchId: null,
  pathname: "/dashboard/workspace",
  workspaces: [{ workspace: { _id: "ws1", name: "Main WS" } }],
  allowedWorkLevels: cashier.allowedWorkLevels,
  fetchCompanies: async () => [{ _id: "comp_1", name: "Apollo Med" }],
  fetchBranches: async (companyId) =>
    companyId === "comp_1"
      ? [{ _id: "br_1", name: "MG Road Branch", companyId: "comp_1" }]
      : [],
});
assert.equal(hydratedStoreStaff.effectiveLevel, PIPELINE_LEVELS.STORE);
assert.equal(hydratedStoreStaff.company?._id, "comp_1");
assert.equal(hydratedStoreStaff.branch?._id, "br_1");

// Store-only staff cannot open Business-only routes (/roles-permissions, /companies, /finance/ledger)
const cashierRolesCheck = isRouteAllowedForPipeline("/roles-permissions", {
  currentLevel: PIPELINE_LEVELS.STORE,
  hasActiveCompany: true,
  hasActiveBranch: true,
  allowedWorkLevels: cashier.allowedWorkLevels,
});
assert.equal(cashierRolesCheck.allowed, false);
assert.equal(cashierRolesCheck.reason, "role-level-denied");
assert.equal(cashierRolesCheck.redirectTo, "/dashboard/store");

// 3. Manager / Accountant with legacy company -> business (allowed in Business & Store)
const managerAccess = resolveMyWorkAccess({
  isOwner: false,
  role: { code: "manager", workLevel: "company" },
});
assert.equal(managerAccess.highestWorkLevel, "business");
assert.deepEqual(managerAccess.allowedWorkLevels, ["business", "store"]);

// 4. Owner gets Business + Store automatically
const ownerAccess = resolveMyWorkAccess({ isOwner: true });
assert.equal(ownerAccess.isOwner, true);
assert.deepEqual(ownerAccess.allowedWorkLevels, ["business", "store"]);

// 5. Permission key parser & syncPermissionsWithWorkAccess strips work-mode:* and legacy levels
assert.deepEqual(parsePermissionKey("work-level:business"), {
  module: "work-level",
  action: "business",
});
assert.equal(isWorkAccessPermissionKey("work-mode:operation"), true);
assert.equal(isWorkAccessPermissionKey("work-level:business"), true);
assert.equal(isWorkAccessPermissionKey("sale:create"), false);

const synced = syncPermissionsWithWorkAccess({
  permissions: ["work-mode:view", "work-level:workspace", "sale:create"],
  workLevel: "store",
});
assert.equal(synced.workLevel, "store");
assert.equal(synced.workModes, undefined);
assert.ok(synced.permissions.includes(WORK_ACCESS_PERMISSIONS.STORE_LEVEL));
assert.ok(synced.permissions.includes("sale:create"));
assert.ok(!synced.permissions.some((p) => p.startsWith("work-mode:")));
assert.ok(!synced.permissions.includes("work-level:workspace"));

console.log("✅ All Option B Work Access Policy tests passed!");
