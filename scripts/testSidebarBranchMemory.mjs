// pharmaerp-web/scripts/testSidebarBranchMemory.mjs
import assert from "node:assert/strict";
import {
  SIDEBAR_REMEMBERED_BRANCH_KEY,
  saveSidebarRememberedBranch,
  readSidebarRememberedBranch,
  clearSidebarRememberedBranch,
} from "../src/layouts/app/components/sidebar/sidebarBranchMemory.js";

// Mock localStorage in Node
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

// 1. Save branch for Company 1 and read back under Company 1
const saved = saveSidebarRememberedBranch(
  { _id: "b1", name: "Main Pharmacy", branchCode: "BR-01", companyId: "c1" },
  "c1",
);
assert.equal(saved._id, "b1");
assert.equal(saved.companyId, "c1");
assert.equal(
  store.has(SIDEBAR_REMEMBERED_BRANCH_KEY),
  true,
  "Branch snapshot must be persisted under sidebar memory key",
);

const readSameCompany = readSidebarRememberedBranch("c1");
assert.equal(readSameCompany?._id, "b1");
assert.equal(readSameCompany?.name, "Main Pharmacy");

// 2. Reading under Workspace scope (no active company) must return null
assert.equal(readSidebarRememberedBranch(null), null);
assert.equal(readSidebarRememberedBranch(""), null);

// 3. Reading under a different company (c2) must return null
assert.equal(readSidebarRememberedBranch("c2"), null);

// 4. Moving to Workspace clears stored branch completely
clearSidebarRememberedBranch();
assert.equal(store.has(SIDEBAR_REMEMBERED_BRANCH_KEY), false);
assert.equal(readSidebarRememberedBranch("c1"), null);

// 5. Does NOT touch core pipeline keys
assert.equal(store.has("pahuch_active_branch_id"), false);

console.log("✅ testSidebarBranchMemory passed: all sidebar tab branch memory checks green.");
