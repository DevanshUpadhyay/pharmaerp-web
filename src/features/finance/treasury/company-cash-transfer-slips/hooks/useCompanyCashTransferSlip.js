import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  createCompanyCashTransferSlip,
  fetchCompanyCashTransferSlips,
  fetchCompanyCashTransferSlipById,
  confirmCompanyCashReceipt,
  rejectCompanyCashTransferSlip,
  cancelCompanyCashTransferSlip,
  fetchCompanyCashInTransit,
  fetchPendingOutgoingToCompany,
} from "../store/companyCashTransferSlipThunk";
import {
  clearCompanyCashTransferError,
  clearCurrentCompanyCashTransferSlip,
} from "../store/companyCashTransferSlipSlice";
import {
  selectCompanyCashTransferSlips,
  selectCompanyCashTransferMeta,
  selectCurrentCompanyCashTransferSlip,
  selectCompanyCashInTransit,
  selectTotalCompanyCashInTransit,
  selectPendingOutgoingToCompany,
  selectCompanyCashTransferStatuses,
} from "../store/companyCashTransferSlipSelector";

export const useCompanyCashTransferSlip = () => {
  const dispatch = useDispatch();

  const slips = useSelector(selectCompanyCashTransferSlips);
  const meta = useSelector(selectCompanyCashTransferMeta);
  const currentSlip = useSelector(selectCurrentCompanyCashTransferSlip);
  const cashInTransit = useSelector(selectCompanyCashInTransit);
  const totalInTransit = useSelector(selectTotalCompanyCashInTransit);
  const pendingOutgoing = useSelector(selectPendingOutgoingToCompany);
  const statuses = useSelector(selectCompanyCashTransferStatuses);

  const createSlip = useCallback(
    (payload) => dispatch(createCompanyCashTransferSlip(payload)).unwrap(),
    [dispatch],
  );
  const loadSlips = useCallback(
    (params) => dispatch(fetchCompanyCashTransferSlips(params)).unwrap(),
    [dispatch],
  );
  const loadSlipById = useCallback(
    (slipId) => dispatch(fetchCompanyCashTransferSlipById(slipId)).unwrap(),
    [dispatch],
  );
  const confirmReceipt = useCallback(
    (slipId, payload) =>
      dispatch(confirmCompanyCashReceipt({ slipId, payload })).unwrap(),
    [dispatch],
  );
  const rejectSlip = useCallback(
    (slipId, payload) =>
      dispatch(rejectCompanyCashTransferSlip({ slipId, payload })).unwrap(),
    [dispatch],
  );
  const cancelSlip = useCallback(
    (slipId, payload) =>
      dispatch(cancelCompanyCashTransferSlip({ slipId, payload })).unwrap(),
    [dispatch],
  );
  const loadCashInTransit = useCallback(
    (params) => dispatch(fetchCompanyCashInTransit(params)).unwrap(),
    [dispatch],
  );
  const loadPendingOutgoing = useCallback(
    (params) => dispatch(fetchPendingOutgoingToCompany(params)).unwrap(),
    [dispatch],
  );
  const clearError = useCallback(
    () => dispatch(clearCompanyCashTransferError()),
    [dispatch],
  );
  const clearCurrent = useCallback(
    () => dispatch(clearCurrentCompanyCashTransferSlip()),
    [dispatch],
  );

  return {
    slips,
    ...meta,
    currentSlip,
    cashInTransit,
    totalInTransit,
    pendingOutgoing,
    ...statuses,
    createSlip,
    loadSlips,
    loadSlipById,
    confirmReceipt,
    rejectSlip,
    cancelSlip,
    loadCashInTransit,
    loadPendingOutgoing,
    clearError,
    clearCurrent,
  };
};

export default useCompanyCashTransferSlip;
