export const selectCompanyCashTransferState = (state) =>
  state.companyCashTransferSlip;
export const selectCompanyCashTransferSlips = (state) =>
  state.companyCashTransferSlip?.slips || [];
export const selectCompanyCashTransferMeta = (state) => ({
  total: state.companyCashTransferSlip?.total || 0,
  page: state.companyCashTransferSlip?.page || 1,
  limit: state.companyCashTransferSlip?.limit || 30,
  hasMore: Boolean(state.companyCashTransferSlip?.hasMore),
  summary: state.companyCashTransferSlip?.summary || {},
});
export const selectCurrentCompanyCashTransferSlip = (state) =>
  state.companyCashTransferSlip?.currentSlip || null;
export const selectCompanyCashInTransit = (state) =>
  state.companyCashTransferSlip?.cashInTransit || [];
export const selectTotalCompanyCashInTransit = (state) =>
  state.companyCashTransferSlip?.totalInTransit || 0;
export const selectPendingOutgoingToCompany = (state) =>
  state.companyCashTransferSlip?.pendingOutgoing || { count: 0, totalAmount: 0, slips: [] };
export const selectCompanyCashTransferStatuses = (state) => ({
  listStatus: state.companyCashTransferSlip?.listStatus,
  createStatus: state.companyCashTransferSlip?.createStatus,
  detailStatus: state.companyCashTransferSlip?.detailStatus,
  confirmStatus: state.companyCashTransferSlip?.confirmStatus,
  rejectStatus: state.companyCashTransferSlip?.rejectStatus,
  cancelStatus: state.companyCashTransferSlip?.cancelStatus,
  inTransitStatus: state.companyCashTransferSlip?.inTransitStatus,
  pendingOutgoingStatus: state.companyCashTransferSlip?.pendingOutgoingStatus,
  error: state.companyCashTransferSlip?.error,
  message: state.companyCashTransferSlip?.message,
});
