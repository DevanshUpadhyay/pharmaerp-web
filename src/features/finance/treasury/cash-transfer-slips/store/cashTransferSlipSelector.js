export const selectCashTransferSlipState = (state) => state.cashTransferSlip;

export const selectCashTransferSlips = (state) =>
  state.cashTransferSlip.cashTransferSlips;

export const selectCashTransferSlipTotal = (state) =>
  state.cashTransferSlip.total;

export const selectCashTransferSlipSummary = (state) =>
  state.cashTransferSlip.summary;

export const selectCurrentCashTransferSlip = (state) =>
  state.cashTransferSlip.currentCashTransferSlip;

export const selectManagedCashTransferSlip = (state) =>
  state.cashTransferSlip.managedCashTransferSlip;

export const selectCashTransferSlipStatus = (state) =>
  state.cashTransferSlip.status;

export const selectCashTransferSlipError = (state) =>
  state.cashTransferSlip.error;

export const selectCashTransferSlipMessage = (state) =>
  state.cashTransferSlip.message;

export const selectCreateCashTransferSlipStatus = (state) =>
  state.cashTransferSlip.createStatus;

export const selectGetCashTransferSlipsStatus = (state) =>
  state.cashTransferSlip.getListStatus;

export const selectGetCashTransferSlipStatus = (state) =>
  state.cashTransferSlip.getByIdStatus;

export const selectConfirmCashTransferReceiptStatus = (state) =>
  state.cashTransferSlip.confirmReceiptStatus;

export const selectRejectCashTransferSlipStatus = (state) =>
  state.cashTransferSlip.rejectStatus;

export const selectCancelCashTransferSlipStatus = (state) =>
  state.cashTransferSlip.cancelStatus;

export const selectCashTransferInTransit = (state) =>
  state.cashTransferSlip.cashInTransit;

export const selectTotalCashTransferInTransit = (state) =>
  state.cashTransferSlip.totalInTransit;

export const selectGetCashTransferInTransitStatus = (state) =>
  state.cashTransferSlip.getCashInTransitStatus;

export const selectPendingIncomingCashSlips = (state) =>
  state.cashTransferSlip.pendingIncoming;

export const selectGetPendingIncomingCashSlipsStatus = (state) =>
  state.cashTransferSlip.getPendingIncomingStatus;
