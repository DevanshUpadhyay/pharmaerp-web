import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCompanyCashOverview,
  initializeCompanyCash,
  depositCompanyCash,
  withdrawCompanyCash,
  fetchCompanyCashTransactions,
  fetchCompanyCashTransactionById,
} from "../store/companyCashThunk";
import {
  clearCompanyCashError,
  clearCurrentCompanyCashTransaction,
} from "../store/companyCashSlice";
import {
  selectCompanyCashOverview,
  selectIsCompanyCashInitialized,
  selectCompanyCashDoc,
  selectCompanyCashTotal,
  selectCompanyCashDenominations,
  selectCompanyLiquiditySummary,
  selectCompanyBranchBreakdown,
  selectCompanyCashTransactions,
  selectCompanyCashTxMeta,
  selectCurrentCompanyCashTransaction,
  selectCompanyCashStatuses,
} from "../store/companyCashSelector";

export const useCompanyCash = () => {
  const dispatch = useDispatch();

  const overview = useSelector(selectCompanyCashOverview);
  const isInitialized = useSelector(selectIsCompanyCashInitialized);
  const companyCash = useSelector(selectCompanyCashDoc);
  const totalBalance = useSelector(selectCompanyCashTotal);
  const denominations = useSelector(selectCompanyCashDenominations);
  const liquiditySummary = useSelector(selectCompanyLiquiditySummary);
  const branchBreakdown = useSelector(selectCompanyBranchBreakdown);
  const transactions = useSelector(selectCompanyCashTransactions);
  const txMeta = useSelector(selectCompanyCashTxMeta);
  const currentTransaction = useSelector(selectCurrentCompanyCashTransaction);
  const statuses = useSelector(selectCompanyCashStatuses);

  const loadOverview = useCallback(
    (params) => dispatch(fetchCompanyCashOverview(params)).unwrap(),
    [dispatch],
  );
  const initialize = useCallback(
    (payload) => dispatch(initializeCompanyCash(payload)).unwrap(),
    [dispatch],
  );
  const deposit = useCallback(
    (payload) => dispatch(depositCompanyCash(payload)).unwrap(),
    [dispatch],
  );
  const withdraw = useCallback(
    (payload) => dispatch(withdrawCompanyCash(payload)).unwrap(),
    [dispatch],
  );
  const loadTransactions = useCallback(
    (params) => dispatch(fetchCompanyCashTransactions(params)).unwrap(),
    [dispatch],
  );
  const loadTransactionById = useCallback(
    (txId) => dispatch(fetchCompanyCashTransactionById(txId)).unwrap(),
    [dispatch],
  );
  const clearError = useCallback(() => dispatch(clearCompanyCashError()), [dispatch]);
  const clearTransaction = useCallback(
    () => dispatch(clearCurrentCompanyCashTransaction()),
    [dispatch],
  );

  return {
    overview,
    isInitialized,
    companyCash,
    totalBalance,
    denominations,
    liquiditySummary,
    branchBreakdown,
    transactions,
    txMeta,
    currentTransaction,
    ...statuses,
    loadOverview,
    initialize,
    deposit,
    withdraw,
    loadTransactions,
    loadTransactionById,
    clearError,
    clearTransaction,
  };
};

export default useCompanyCash;
