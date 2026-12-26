import assert from "node:assert/strict";
import {
  getDesignationLabel,
  getEmploymentTypeLabel,
  getSalaryCycleShort,
  getEmployeeInitials,
  EMPLOYEE_STATUS_BADGE_MAP,
  EMPLOYEE_STATUS_OPTIONS,
  EMPLOYEE_BALANCE_FILTER_OPTIONS,
  OPENING_BALANCE_TYPE_OPTIONS,
  EMPLOYEE_SORT_OPTIONS,
  getEmployeeBalanceMeta,
  extractEntityId,
  filterBranchesByCompany,
  resolveEmployeeDialogBranchContext,
  resolveEmployeeFormBranchId,
  resolveDisplayedBranchName,
} from "../src/features/employees/constants/employee.constant.js";

const mergeUniqueEmployees = (existing = [], incoming = [], replace = false) => {
  if (replace) return Array.isArray(incoming) ? [...incoming] : [];
  const seen = new Set();
  const merged = [];
  for (const item of [...(existing || []), ...(incoming || [])]) {
    const key = String(item?._id || item?.id || "");
    if (!key) {
      merged.push(item);
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
};

// 1. Label formatting & salary cycle helpers
assert.equal(getDesignationLabel("delivery_rider"), "Delivery Rider");
assert.equal(getDesignationLabel("custom_role"), "Custom Role");
assert.equal(getEmploymentTypeLabel("daily_wage"), "Daily Wage");
assert.equal(getSalaryCycleShort("MONTHLY"), "/ mo");
assert.equal(getSalaryCycleShort("WEEKLY"), "/ wk");
assert.equal(getSalaryCycleShort("DAILY"), "/ day");

// 2. Initials helper
assert.equal(getEmployeeInitials("Ramesh Kumar"), "RK");
assert.equal(getEmployeeInitials("Asha"), "AS");
assert.equal(getEmployeeInitials(""), "EM");

// 3. Status metadata completeness
for (const opt of EMPLOYEE_STATUS_OPTIONS.filter((o) => o.value !== "all")) {
  assert.ok(EMPLOYEE_STATUS_BADGE_MAP[opt.value], `Missing badge map for ${opt.value}`);
}

// 4. Infinite-scroll dedup semantics
const page1 = [{ _id: "e1", fullName: "Ramesh" }, { _id: "e2", fullName: "Asha" }];
const page2 = [{ _id: "e2", fullName: "Asha Updated" }, { _id: "e3", fullName: "Kiran" }];
const appended = mergeUniqueEmployees(page1, page2, false);
assert.equal(appended.length, 3);
assert.deepEqual(
  appended.map((x) => x._id),
  ["e1", "e2", "e3"]
);

const replaced = mergeUniqueEmployees(page1, [{ _id: "e9", fullName: "Fresh" }], true);
assert.equal(replaced.length, 1);
assert.equal(replaced[0]._id, "e9");

// 5. Active branch & company context resolution (Create / Edit Employee never leaks stale branch)
const branchComp1A = { _id: "b1a", name: "Comp1 Main", companyId: { _id: "comp1", name: "Comp 1" } };
const branchComp1B = { _id: "b1b", name: "Comp1 Annex", companyId: "comp1" };
const branchComp2A = { _id: "b2a", name: "Comp2 Counter", companyId: { _id: "comp2", name: "Comp 2" } };

assert.equal(extractEntityId({ _id: "b2a" }), "b2a");
assert.equal(extractEntityId("all"), "");
assert.deepEqual(
  filterBranchesByCompany([branchComp1A, branchComp2A, branchComp1B], "comp2").map((b) => b._id),
  ["b2a"]
);

// Store mode: strictly binds to active currentBranch, ignoring stale workspace/company branch pools
const storeSwitchCtx = resolveEmployeeDialogBranchContext({
  isBusinessLevel: false,
  currentBranch: branchComp2A,
  companyBranches: [branchComp1A, branchComp1B, branchComp2A],
  workspaceBranches: [branchComp1A, branchComp2A],
  targetCompanyId: "comp1",
  filteredBranch: branchComp1A,
});
assert.deepEqual(storeSwitchCtx.availableBranches.map((b) => b._id), ["b2a"]);
assert.equal(storeSwitchCtx.activeBranch?._id, "b2a");
assert.equal(storeSwitchCtx.defaultBranchId, "b2a");

// Store mode with no active currentBranch must not fall back to stale branches[0]
assert.equal(
  resolveEmployeeFormBranchId({
    mode: "create",
    isBusinessLevel: false,
    activeBranch: null,
    branches: [branchComp1A, branchComp2A],
  }),
  ""
);

// Business mode after switching company from comp1 -> comp2 (even with stale workspaceBranches & old filteredBranch)
const bizComp2Ctx = resolveEmployeeDialogBranchContext({
  isBusinessLevel: true,
  currentBranch: null,
  companyBranches: [branchComp1A, branchComp1B], // stale redux branches not yet cleared
  workspaceBranches: [branchComp1A, branchComp1B, branchComp2A],
  targetCompanyId: "comp2",
  filteredBranch: branchComp1B, // stale branch filter from comp1
});
assert.deepEqual(bizComp2Ctx.availableBranches.map((b) => b._id), ["b2a"]);
assert.equal(bizComp2Ctx.activeBranch, null);
assert.equal(bizComp2Ctx.defaultBranchId, "b2a");

// Business mode with valid filteredBranch inside target company preselects it
const bizFilteredCtx = resolveEmployeeDialogBranchContext({
  isBusinessLevel: true,
  currentBranch: null,
  companyBranches: [branchComp1A, branchComp1B],
  workspaceBranches: [branchComp1A, branchComp1B, branchComp2A],
  targetCompanyId: "comp1",
  filteredBranch: branchComp1B,
});
assert.equal(bizFilteredCtx.defaultBranchId, "b1b");
assert.equal(bizFilteredCtx.activeBranch?._id, "b1b");

// Displayed branch name respects active formBranchId and never leaks old employee in Create mode
assert.equal(
  resolveDisplayedBranchName({
    isCreate: true,
    formBranchId: "b2a",
    branches: [branchComp2A],
    employee: { branchId: branchComp1A },
    activeBranch: branchComp1A,
  }),
  "Comp2 Counter"
);
assert.equal(
  resolveDisplayedBranchName({
    isCreate: true,
    formBranchId: "b99",
    branches: [],
    employee: { branchId: branchComp1A },
    activeBranch: branchComp1A,
  }),
  ""
);

// Edit mode preserves the employee's branch even when Business/Store context changes
assert.equal(
  resolveEmployeeFormBranchId({
    mode: "edit",
    employee: { _id: "e1", branchId: { _id: "b1b", name: "Comp1 Annex" } },
    isBusinessLevel: false,
    activeBranch: branchComp2A,
    branches: [branchComp2A],
  }),
  "b1b"
);
assert.equal(
  resolveDisplayedBranchName({
    isCreate: false,
    formBranchId: "b1b",
    branches: [branchComp2A],
    employee: { _id: "e1", branchId: { _id: "b1b", name: "Comp1 Annex" } },
    activeBranch: branchComp2A,
  }),
  "Comp1 Annex"
);

// Balance meta helper & filter/sort constants
assert.ok(EMPLOYEE_BALANCE_FILTER_OPTIONS.some((o) => o.value === "cr"));
assert.ok(EMPLOYEE_BALANCE_FILTER_OPTIONS.some((o) => o.value === "dr"));
assert.ok(EMPLOYEE_SORT_OPTIONS.some((o) => o.value === "balance_desc"));
assert.equal(OPENING_BALANCE_TYPE_OPTIONS.length, 2);

const crMeta = getEmployeeBalanceMeta({
  totalDebit: 5000,
  totalCredit: 12000,
  outstandingAmount: 7000,
  balanceType: "cr",
  payableBalance: 7000,
  advanceBalance: 0,
});
assert.equal(crMeta.shortTag, "CR");
assert.equal(crMeta.outstandingAmount, 7000);
assert.equal(crMeta.tone, "error");

const drMeta = getEmployeeBalanceMeta({
  totalDebit: 5000,
  totalCredit: 0,
  outstandingAmount: 5000,
  balanceType: "dr",
  payableBalance: 0,
  advanceBalance: 5000,
});
assert.equal(drMeta.shortTag, "DR");
assert.equal(drMeta.roleLabel, "Advance Held");
assert.equal(drMeta.tone, "warning");

const settledMeta = getEmployeeBalanceMeta({ totalDebit: 12000, totalCredit: 12000 });
assert.equal(settledMeta.shortTag, "SETTLED");
assert.equal(settledMeta.outstandingAmount, 0);
assert.equal(settledMeta.tone, "success");

console.log("PASS: testEmployeeStore assertions");
