export const selectLedger = (state) => state.ledger;

export const selectLedgerEntries = (state) => state.ledger.ledgerEntries;
export const selectLedgerTotal = (state) => state.ledger.ledgerTotal;
export const selectLedgerPage = (state) => state.ledger.ledgerPage;
export const selectLedgerHasMore = (state) => state.ledger.ledgerHasMore;
export const selectLedgerIsLoadingMore = (state) => state.ledger.ledgerIsLoadingMore;
export const selectLedgerSummary = (state) => state.ledger.ledgerSummary;

export const selectPyramidTypes = (state) => state.ledger.pyramidTypes;
export const selectPyramidTypesSummary = (state) => state.ledger.pyramidTypesSummary;
export const selectGetPyramidTypesStatus = (state) => state.ledger.getPyramidTypesStatus;

export const selectPyramidGroups = (state) => state.ledger.pyramidGroups;
export const selectPyramidGroupsNature = (state) => state.ledger.pyramidGroupsNature;
export const selectPyramidGroupsTotal = (state) => state.ledger.pyramidGroupsTotal;
export const selectPyramidGroupsPage = (state) => state.ledger.pyramidGroupsPage;
export const selectPyramidGroupsHasMore = (state) => state.ledger.pyramidGroupsHasMore;
export const selectPyramidGroupsIsLoadingMore = (state) =>
  state.ledger.pyramidGroupsIsLoadingMore;
export const selectPyramidGroupsSummary = (state) => state.ledger.pyramidGroupsSummary;
export const selectGetPyramidGroupsStatus = (state) => state.ledger.getPyramidGroupsStatus;

export const selectPyramidGroupAccounts = (state) => state.ledger.pyramidGroupAccounts;
export const selectPyramidSelectedGroup = (state) => state.ledger.pyramidSelectedGroup;
export const selectPyramidChildGroups = (state) => state.ledger.pyramidChildGroups;
export const selectPyramidIncludeSubgroups = (state) => state.ledger.pyramidIncludeSubgroups;
export const selectPyramidAccountsTotal = (state) => state.ledger.pyramidAccountsTotal;
export const selectPyramidAccountsPage = (state) => state.ledger.pyramidAccountsPage;
export const selectPyramidAccountsHasMore = (state) => state.ledger.pyramidAccountsHasMore;
export const selectPyramidAccountsIsLoadingMore = (state) =>
  state.ledger.pyramidAccountsIsLoadingMore;
export const selectPyramidAccountsSummary = (state) => state.ledger.pyramidAccountsSummary;
export const selectGetPyramidGroupAccountsStatus = (state) =>
  state.ledger.getPyramidGroupAccountsStatus;

export const selectAllLedgerAccounts = (state) => state.ledger.allAccounts;
export const selectAllAccountsTotal = (state) => state.ledger.allAccountsTotal;
export const selectAllAccountsPage = (state) => state.ledger.allAccountsPage;
export const selectAllAccountsHasMore = (state) => state.ledger.allAccountsHasMore;
export const selectAllAccountsIsLoadingMore = (state) =>
  state.ledger.allAccountsIsLoadingMore;
export const selectAllAccountsSummary = (state) => state.ledger.allAccountsSummary;
export const selectGetAllAccountsStatus = (state) => state.ledger.getAllAccountsStatus;

export const selectLedgerStatus = (state) => state.ledger.status;
export const selectLedgerError = (state) => state.ledger.error;
export const selectLedgerMessage = (state) => state.ledger.message;
export const selectGetLedgerStatus = (state) => state.ledger.getLedgerStatus;
export const selectRecalculateLedgerStatus = (state) =>
  state.ledger.recalculateLedgerStatus;
