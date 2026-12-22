import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  createCashTransferSlip,
  getCashTransferSlips,
  getCashTransferSlipById,
  confirmCashTransferReceipt,
  rejectCashTransferSlip,
  cancelCashTransferSlip,
  getCashTransferInTransit,
  getPendingIncomingCashSlips,
} from "../store/cashTransferSlipThunk";

import {
  clearCashTransferSlipError,
  clearCashTransferSlipMessage,
  setCurrentCashTransferSlip,
  clearCurrentCashTransferSlip,
  clearCashTransferSlips,
  clearManagedCashTransferSlip,
} from "../store/cashTransferSlipSlice";

import {
  selectCashTransferSlips,
  selectCashTransferSlipTotal,
  selectCashTransferSlipSummary,
  selectCurrentCashTransferSlip,
  selectManagedCashTransferSlip,
  selectCashTransferSlipStatus,
  selectCashTransferSlipError,
  selectCashTransferSlipMessage,
  selectCreateCashTransferSlipStatus,
  selectGetCashTransferSlipsStatus,
  selectGetCashTransferSlipStatus,
  selectConfirmCashTransferReceiptStatus,
  selectRejectCashTransferSlipStatus,
  selectCancelCashTransferSlipStatus,
  selectCashTransferInTransit,
  selectTotalCashTransferInTransit,
  selectGetCashTransferInTransitStatus,
  selectPendingIncomingCashSlips,
  selectGetPendingIncomingCashSlipsStatus,
} from "../store/cashTransferSlipSelector";

const useCashTransferSlip = () => {
  const dispatch = useDispatch();

  const cashTransferSlips = useSelector(selectCashTransferSlips);
  const total = useSelector(selectCashTransferSlipTotal);
  const summary = useSelector(selectCashTransferSlipSummary);
  const currentCashTransferSlip = useSelector(selectCurrentCashTransferSlip);
  const managedCashTransferSlip = useSelector(selectManagedCashTransferSlip);
  const cashInTransit = useSelector(selectCashTransferInTransit);
  const totalInTransit = useSelector(selectTotalCashTransferInTransit);
  const pendingIncoming = useSelector(selectPendingIncomingCashSlips);

  const status = useSelector(selectCashTransferSlipStatus);
  const error = useSelector(selectCashTransferSlipError);
  const message = useSelector(selectCashTransferSlipMessage);

  const createStatus = useSelector(selectCreateCashTransferSlipStatus);
  const getListStatus = useSelector(selectGetCashTransferSlipsStatus);
  const getByIdStatus = useSelector(selectGetCashTransferSlipStatus);
  const confirmReceiptStatus = useSelector(selectConfirmCashTransferReceiptStatus);
  const rejectStatus = useSelector(selectRejectCashTransferSlipStatus);
  const cancelStatus = useSelector(selectCancelCashTransferSlipStatus);
  const getCashInTransitStatus = useSelector(selectGetCashTransferInTransitStatus);
  const getPendingIncomingStatus = useSelector(selectGetPendingIncomingCashSlipsStatus);

  const submitCreateCashTransferSlip = useCallback(
    (payload) => dispatch(createCashTransferSlip(payload)).unwrap(),
    [dispatch],
  );

  const fetchCashTransferSlips = useCallback(
    (params = {}) => dispatch(getCashTransferSlips(params)).unwrap(),
    [dispatch],
  );

  const fetchCashTransferSlipById = useCallback(
    (slipId) => dispatch(getCashTransferSlipById(slipId)).unwrap(),
    [dispatch],
  );

  const submitConfirmCashTransferReceipt = useCallback(
    (slipId, payload = {}) =>
      dispatch(confirmCashTransferReceipt({ slipId, payload })).unwrap(),
    [dispatch],
  );

  const submitRejectCashTransferSlip = useCallback(
    (slipId, payload = {}) =>
      dispatch(rejectCashTransferSlip({ slipId, payload })).unwrap(),
    [dispatch],
  );

  const submitCancelCashTransferSlip = useCallback(
    (slipId, payload = {}) =>
      dispatch(cancelCashTransferSlip({ slipId, payload })).unwrap(),
    [dispatch],
  );

  const fetchCashTransferInTransit = useCallback(
    (params = {}) => dispatch(getCashTransferInTransit(params)).unwrap(),
    [dispatch],
  );

  const fetchPendingIncomingCashSlips = useCallback(
    (params = {}) => dispatch(getPendingIncomingCashSlips(params)).unwrap(),
    [dispatch],
  );

  const clearError = useCallback(() => {
    dispatch(clearCashTransferSlipError());
  }, [dispatch]);

  const clearMessage = useCallback(() => {
    dispatch(clearCashTransferSlipMessage());
  }, [dispatch]);

  const saveCurrentCashTransferSlip = useCallback(
    (payload) => {
      dispatch(setCurrentCashTransferSlip(payload));
    },
    [dispatch],
  );

  const removeCurrentCashTransferSlip = useCallback(() => {
    dispatch(clearCurrentCashTransferSlip());
  }, [dispatch]);

  const removeCashTransferSlips = useCallback(() => {
    dispatch(clearCashTransferSlips());
  }, [dispatch]);

  const removeManagedCashTransferSlip = useCallback(() => {
    dispatch(clearManagedCashTransferSlip());
  }, [dispatch]);

  return {
    cashTransferSlips,
    total,
    summary,
    currentCashTransferSlip,
    managedCashTransferSlip,
    cashInTransit,
    totalInTransit,
    pendingIncoming,

    status,
    error,
    message,

    createStatus,
    getListStatus,
    getByIdStatus,
    confirmReceiptStatus,
    rejectStatus,
    cancelStatus,
    getCashInTransitStatus,
    getPendingIncomingStatus,

    createCashTransferSlip: submitCreateCashTransferSlip,
    getCashTransferSlips: fetchCashTransferSlips,
    getCashTransferSlipById: fetchCashTransferSlipById,
    confirmCashTransferReceipt: submitConfirmCashTransferReceipt,
    rejectCashTransferSlip: submitRejectCashTransferSlip,
    cancelCashTransferSlip: submitCancelCashTransferSlip,
    getCashInTransit: fetchCashTransferInTransit,
    getPendingIncoming: fetchPendingIncomingCashSlips,

    clearError,
    clearMessage,
    setCurrentCashTransferSlip: saveCurrentCashTransferSlip,
    clearCurrentCashTransferSlip: removeCurrentCashTransferSlip,
    clearCashTransferSlips: removeCashTransferSlips,
    clearManagedCashTransferSlip: removeManagedCashTransferSlip,
  };
};

export default useCashTransferSlip;
