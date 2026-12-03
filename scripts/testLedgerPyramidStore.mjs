// scripts/testLedgerPyramidStore.mjs
/* global console */
import assert from "node:assert/strict";
import {
  createInitialPyramidSliceState,
  applyPyramidTypesPending,
  applyPyramidTypesFulfilled,
  applyPyramidTypesRejected,
  applyPyramidGroupsPending,
  applyPyramidGroupsFulfilled,
  applyPyramidGroupAccountsPending,
  applyPyramidGroupAccountsFulfilled,
  applyPyramidGroupAccountsRejected,
  applyLedgerPending,
  applyLedgerFulfilled,
  applyAllAccountsPending,
  applyAllAccountsFulfilled,
  applyAllAccountsRejected,
  resetPyramidGroupsState,
  resetPyramidGroupAccountsState,
  resetLedgerEntriesState,
  resetAllAccountsState,
} from "../src/features/finance/ledger/store/ledgerPyramidState.js";
import {
  selectPyramidTypes,
  selectPyramidTypesSummary,
  selectPyramidGroups,
  selectPyramidGroupsNature,
  selectPyramidGroupsSummary,
  selectPyramidGroupsTotal,
  selectPyramidGroupsHasMore,
  selectPyramidGroupAccounts,
  selectPyramidSelectedGroup,
  selectPyramidChildGroups,
  selectPyramidAccountsHasMore,
  selectPyramidAccountsSummary,
  selectLedgerEntries,
  selectLedgerTotal,
  selectLedgerHasMore,
  selectLedgerSummary,
  selectAllLedgerAccounts,
  selectAllAccountsTotal,
  selectAllAccountsHasMore,
  selectAllAccountsSummary,
} from "../src/features/finance/ledger/store/ledgerSelector.js";

const run = () => {
  const state = createInitialPyramidSliceState();

  // 1. Initial state defaults
  assert.deepEqual(state.pyramidTypes, []);
  assert.equal(state.pyramidTypesSummary.totalTypes, 5);
  assert.deepEqual(state.pyramidGroups, []);
  assert.deepEqual(state.pyramidGroupAccounts, []);
  assert.equal(state.pyramidAccountsHasMore, false);
  assert.deepEqual(state.ledgerEntries, []);
  assert.equal(state.ledgerHasMore, false);

  // 2. Tier 1: Types pending -> fulfilled & rejected
  applyPyramidTypesPending(state, "req_t1");
  assert.equal(state.getPyramidTypesStatus, "loading");
  applyPyramidTypesFulfilled(
    state,
    {
      types: [{ nature: "ASSET", groupCount: 4, accountCount: 7, netBalance: 12000, netBalanceType: "dr" }],
      summary: { totalTypes: 5, totalGroups: 4, totalAccounts: 7, totalDebit: 15000, totalCredit: 3000, netBalance: 12000, netBalanceType: "dr" },
    },
    "req_t1",
  );
  assert.equal(state.getPyramidTypesStatus, "success");
  assert.equal(state.pyramidTypes.length, 1);
  assert.equal(state.pyramidTypesSummary.totalAccounts, 7);

  applyPyramidTypesRejected(state, "Types error", "req_t2_mismatch");
  assert.equal(state.getPyramidTypesStatus, "success"); // Ignored stale/mismatch when current requestId differs if newer isn't req_t2_mismatch
  applyPyramidTypesPending(state, "req_t3");
  applyPyramidTypesRejected(state, "Server unreachable", "req_t3");
  assert.equal(state.getPyramidTypesStatus, "error");
  assert.equal(state.error, "Server unreachable");

  // 3. Tier 2: Groups by nature with page 1 (10 limit) + append & deduplication
  applyPyramidGroupsPending(state, { nature: "ASSET", page: 1, append: false }, "req_g1");
  assert.equal(state.getPyramidGroupsStatus, "loading");
  assert.equal(state.pyramidGroupsNature, "ASSET");
  assert.equal(state.pyramidGroupsIsLoadingMore, false);

  applyPyramidGroupsFulfilled(
    state,
    {
      nature: "ASSET",
      groups: [
        { _id: "g_cash", groupName: "Cash & Bank", depth: 0, totalAccountCount: 3 },
        { _id: "g_bank", groupName: "Bank Accounts", depth: 1, totalAccountCount: 2 },
      ],
      total: 3,
      page: 1,
      limit: 2,
      summary: { totalGroups: 3, rootGroups: 1, subgroups: 2, totalAccounts: 3, totalDebit: 5000, totalCredit: 0, netBalance: 5000, netBalanceType: "dr" },
    },
    { nature: "ASSET", page: 1, append: false },
    "req_g1",
  );
  assert.equal(state.getPyramidGroupsStatus, "success");
  assert.equal(state.pyramidGroups.length, 2);
  assert.equal(state.pyramidGroupsTotal, 3);
  assert.equal(state.pyramidGroupsHasMore, true);
  assert.equal(state.pyramidGroupsSummary.subgroups, 2);

  applyPyramidGroupsPending(state, { nature: "ASSET", page: 2, append: true }, "req_g1b");
  assert.equal(state.getPyramidGroupsStatus, "success");
  assert.equal(state.pyramidGroupsIsLoadingMore, true);

  applyPyramidGroupsFulfilled(
    state,
    {
      nature: "ASSET",
      groups: [
        { _id: "g_bank", groupName: "Bank Accounts", depth: 1, totalAccountCount: 2 }, // duplicate overlap
        { _id: "g_debtors", groupName: "Sundry Debtors", depth: 0, totalAccountCount: 1 },
      ],
      total: 3,
      page: 2,
      limit: 2,
      summary: { totalGroups: 3, rootGroups: 1, subgroups: 2, totalAccounts: 3, totalDebit: 5000, totalCredit: 0, netBalance: 5000, netBalanceType: "dr" },
    },
    { nature: "ASSET", page: 2, append: true },
    "req_g1b",
  );
  assert.equal(state.pyramidGroupsIsLoadingMore, false);
  assert.deepEqual(
    state.pyramidGroups.map((g) => g._id),
    ["g_cash", "g_bank", "g_debtors"],
  );
  assert.equal(state.pyramidGroupsHasMore, false);

  // Switching nature clears stale groups immediately
  applyPyramidGroupsPending(state, { nature: "LIABILITY", page: 1, append: false }, "req_g2");
  assert.deepEqual(state.pyramidGroups, []);
  assert.equal(state.pyramidGroupsTotal, 0);
  assert.equal(state.pyramidGroupsHasMore, false);
  assert.equal(state.pyramidGroupsNature, "LIABILITY");

  // 4. Tier 3: Group Accounts with infinite scroll append + deduplication
  applyPyramidGroupAccountsPending(state, { accountGroupId: "g_bank", page: 1, append: false }, "req_a1");
  assert.equal(state.getPyramidGroupAccountsStatus, "loading");
  assert.equal(state.pyramidAccountsIsLoadingMore, false);

  applyPyramidGroupAccountsFulfilled(
    state,
    {
      group: { _id: "g_bank", groupName: "Bank Accounts", nature: "ASSET" },
      childGroups: [{ _id: "g_bank_sub", groupName: "FD Accounts" }],
      includeSubgroups: false,
      accounts: [
        { _id: "acc_1", accountName: "HDFC Zero", balance: 0, balanceType: "dr" },
        { _id: "acc_2", accountName: "ICICI Main", balance: 5000, balanceType: "dr" },
      ],
      total: 3,
      page: 1,
      limit: 2,
      summary: { totalAccounts: 3, activeAccounts: 3, totalDebit: 5000, totalCredit: 0, drCount: 3, crCount: 0, netBalance: 5000, netBalanceType: "dr" },
    },
    { accountGroupId: "g_bank", page: 1, append: false },
    "req_a1",
  );
  assert.equal(state.pyramidGroupAccounts.length, 2);
  assert.equal(state.pyramidSelectedGroup.groupName, "Bank Accounts");
  assert.equal(state.pyramidChildGroups.length, 1);
  assert.equal(state.pyramidAccountsHasMore, true);

  applyPyramidGroupAccountsPending(state, { accountGroupId: "g_bank", page: 2, append: true }, "req_a2");
  assert.equal(state.getPyramidGroupAccountsStatus, "success");
  assert.equal(state.pyramidAccountsIsLoadingMore, true);

  applyPyramidGroupAccountsFulfilled(
    state,
    {
      group: { _id: "g_bank", groupName: "Bank Accounts", nature: "ASSET" },
      childGroups: [{ _id: "g_bank_sub", groupName: "FD Accounts" }],
      includeSubgroups: false,
      accounts: [
        { _id: "acc_2", accountName: "ICICI Main", balance: 5000, balanceType: "dr" }, // overlap duplicate
        { _id: "acc_3", accountName: "SBI Reserve", balance: 1000, balanceType: "dr" },
      ],
      total: 3,
      page: 2,
      limit: 2,
      summary: { totalAccounts: 3, activeAccounts: 3, totalDebit: 6000, totalCredit: 0, drCount: 3, crCount: 0, netBalance: 6000, netBalanceType: "dr" },
    },
    { accountGroupId: "g_bank", page: 2, append: true },
    "req_a2",
  );
  assert.equal(state.pyramidAccountsIsLoadingMore, false);
  assert.deepEqual(
    state.pyramidGroupAccounts.map((a) => a._id),
    ["acc_1", "acc_2", "acc_3"],
  );
  assert.equal(state.pyramidAccountsHasMore, false);

  applyPyramidGroupAccountsRejected(state, "Group fetch failed", { accountGroupId: "g_bank", append: true }, "req_a2");
  assert.equal(state.pyramidAccountsIsLoadingMore, false);

  // 5. Tier 4: Ledger Entries pagination append + deduplication
  applyLedgerPending(state, { accountId: "acc_2", page: 1, append: false }, "req_l1");
  applyLedgerFulfilled(
    state,
    {
      entries: [
        { _id: "le_1", voucherNumber: "JV-01", debit: 5000, credit: 0, runningBalance: 5000 },
      ],
      total: 2,
      page: 1,
      limit: 1,
      meta: { totalDebit: 6000, totalCredit: 1000 },
    },
    { accountId: "acc_2", page: 1, append: false },
    "req_l1",
  );
  assert.equal(state.ledgerEntries.length, 1);
  assert.equal(state.ledgerTotal, 2);
  assert.equal(state.ledgerHasMore, true);
  assert.equal(state.ledgerSummary.totalDebit, 6000);

  applyLedgerPending(state, { accountId: "acc_2", page: 2, append: true }, "req_l2");
  assert.equal(state.ledgerIsLoadingMore, true);
  applyLedgerFulfilled(
    state,
    {
      entries: [
        { _id: "le_1", voucherNumber: "JV-01", debit: 5000, credit: 0, runningBalance: 5000 },
        { _id: "le_2", voucherNumber: "JV-02", debit: 1000, credit: 1000, runningBalance: 5000 },
      ],
      total: 2,
      page: 2,
      limit: 1,
      meta: { totalDebit: 6000, totalCredit: 1000 },
    },
    { accountId: "acc_2", page: 2, append: true },
    "req_l2",
  );
  assert.deepEqual(
    state.ledgerEntries.map((e) => e._id),
    ["le_1", "le_2"],
  );
  assert.equal(state.ledgerHasMore, false);
  assert.equal(state.ledgerIsLoadingMore, false);

  // 6. Selectors read all slices accurately
  const rootState = { ledger: state };
  assert.equal(selectPyramidTypes(rootState), state.pyramidTypes);
  assert.equal(selectPyramidTypesSummary(rootState), state.pyramidTypesSummary);
  assert.equal(selectPyramidGroups(rootState), state.pyramidGroups);
  assert.equal(selectPyramidGroupsNature(rootState), "LIABILITY");
  assert.equal(selectPyramidGroupsSummary(rootState), state.pyramidGroupsSummary);
  assert.equal(selectPyramidGroupsTotal(rootState), 0);
  assert.equal(selectPyramidGroupsHasMore(rootState), false);
  assert.equal(selectPyramidGroupAccounts(rootState), state.pyramidGroupAccounts);
  assert.equal(selectPyramidSelectedGroup(rootState), state.pyramidSelectedGroup);
  assert.equal(selectPyramidChildGroups(rootState), state.pyramidChildGroups);
  assert.equal(selectPyramidAccountsHasMore(rootState), false);
  assert.equal(selectPyramidAccountsSummary(rootState), state.pyramidAccountsSummary);
  assert.equal(selectLedgerEntries(rootState), state.ledgerEntries);
  assert.equal(selectLedgerTotal(rootState), 2);
  assert.equal(selectLedgerHasMore(rootState), false);
  assert.equal(selectLedgerSummary(rootState), state.ledgerSummary);

  // 6b. Flat All-Accounts Directory infinite scroll & deduplication
  applyAllAccountsPending(state, { page: 1, limit: 10, append: false }, "req_all_1");
  assert.equal(state.getAllAccountsStatus, "loading");
  assert.equal(state.allAccountsIsLoadingMore, false);

  applyAllAccountsFulfilled(
    state,
    {
      accounts: [
        { _id: "ax_1", accountName: "Axis Bank", accountNature: "ASSET", balance: 0, balanceType: "dr" },
        { _id: "ca_1", accountName: "Cash Drawer", accountNature: "ASSET", balance: 1200, balanceType: "dr" },
      ],
      total: 3,
      page: 1,
      limit: 2,
      summary: { totalAccounts: 3, activeAccounts: 3, totalDebit: 2200, totalCredit: 0, drCount: 3, crCount: 0, netBalance: 2200, netBalanceType: "dr" },
    },
    { page: 1, append: false },
    "req_all_1",
  );
  assert.equal(state.allAccounts.length, 2);
  assert.equal(state.allAccountsTotal, 3);
  assert.equal(state.allAccountsHasMore, true);

  applyAllAccountsPending(state, { page: 2, append: true }, "req_all_2");
  assert.equal(state.allAccountsIsLoadingMore, true);
  applyAllAccountsFulfilled(
    state,
    {
      accounts: [
        { _id: "ca_1", accountName: "Cash Drawer", accountNature: "ASSET", balance: 1200, balanceType: "dr" },
        { _id: "sp_1", accountName: "Apollo Pharma Supplier", accountNature: "LIABILITY", balance: 1000, balanceType: "cr" },
      ],
      total: 3,
      page: 2,
      limit: 2,
      summary: { totalAccounts: 3, activeAccounts: 3, totalDebit: 2200, totalCredit: 0, drCount: 2, crCount: 1, netBalance: 2200, netBalanceType: "dr" },
    },
    { page: 2, append: true },
    "req_all_2",
  );
  assert.deepEqual(
    state.allAccounts.map((a) => a._id),
    ["ax_1", "ca_1", "sp_1"],
  );
  assert.equal(state.allAccountsIsLoadingMore, false);
  assert.equal(state.allAccountsHasMore, false);
  assert.equal(selectAllLedgerAccounts(rootState), state.allAccounts);
  assert.equal(selectAllAccountsTotal(rootState), 3);
  assert.equal(selectAllAccountsHasMore(rootState), false);
  assert.equal(selectAllAccountsSummary(rootState), state.allAccountsSummary);

  applyAllAccountsPending(state, { page: 1, append: false }, "req_all_err");
  applyAllAccountsRejected(state, "Directory load error", { append: false }, "req_all_err");
  assert.equal(state.getAllAccountsStatus, "error");
  assert.equal(state.error, "Directory load error");

  // 7. Reset helpers
  resetPyramidGroupsState(state);
  assert.deepEqual(state.pyramidGroups, []);
  resetPyramidGroupAccountsState(state);
  assert.deepEqual(state.pyramidGroupAccounts, []);
  assert.equal(state.pyramidSelectedGroup, null);
  resetLedgerEntriesState(state);
  assert.deepEqual(state.ledgerEntries, []);
  assert.equal(state.ledgerTotal, 0);
  resetAllAccountsState(state);
  assert.deepEqual(state.allAccounts, []);
  assert.equal(state.allAccountsTotal, 0);

  console.log("testLedgerPyramidStore: ALL ASSERTIONS PASSED");
};

run();
