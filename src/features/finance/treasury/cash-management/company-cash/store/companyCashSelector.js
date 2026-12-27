export const selectCompanyCashState = (state) => state.companyCash;
export const selectCompanyCashOverview = (state) => state.companyCash?.overview;
export const selectIsCompanyCashInitialized = (state) =>
  Boolean(state.companyCash?.overview?.isInitialized);
export const selectCompanyCashDoc = (state) =>
  state.companyCash?.overview?.companyCash || null;
export const selectCompanyCashTotal = (state) => {
  const denoms = state.companyCash?.overview?.companyCash?.denominations;
  if (Array.isArray(denoms) && denoms.length > 0) {
    return denoms.reduce(
      (sum, d) => sum + (Number(d.denomination) || 0) * (Number(d.quantity) || 0),
      0,
    );
  }
  return Number(state.companyCash?.overview?.companyCash?.totalBalance) || 0;
};
export const selectCompanyCashDenominations = (state) =>
  state.companyCash?.overview?.companyCash?.denominations || [];
export const selectCompanyLiquiditySummary = (state) =>
  state.companyCash?.overview?.liquiditySummary || {};
export const selectCompanyBranchBreakdown = (state) =>
  state.companyCash?.overview?.branchBreakdown || [];
export const selectCompanyCashTransactions = (state) =>
  state.companyCash?.transactions || [];
export const selectCompanyCashTxMeta = (state) => ({
  total: state.companyCash?.txTotal || 0,
  page: state.companyCash?.txPage || 1,
  limit: state.companyCash?.txLimit || 25,
  hasMore: Boolean(state.companyCash?.txHasMore),
  summary: state.companyCash?.txSummary || {},
});
export const selectCurrentCompanyCashTransaction = (state) =>
  state.companyCash?.currentTransaction || null;
export const selectCompanyCashStatuses = (state) => ({
  fetchStatus: state.companyCash?.fetchStatus,
  initializeStatus: state.companyCash?.initializeStatus,
  depositStatus: state.companyCash?.depositStatus,
  withdrawStatus: state.companyCash?.withdrawStatus,
  txListStatus: state.companyCash?.txListStatus,
  txDetailStatus: state.companyCash?.txDetailStatus,
  error: state.companyCash?.error,
  message: state.companyCash?.message,
});
