import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  getLedger,
  recalculateLedger,
  getLedgerPyramidTypes,
  getLedgerPyramidGroups,
  getLedgerPyramidGroupAccounts,
} from "../store/ledgerThunk";

import {
  clearLedgerError,
  clearLedgerMessage,
  clearLedgerEntries,
  clearPyramidGroups,
  clearPyramidGroupAccounts,
} from "../store/ledgerSlice";

import {
  selectLedgerEntries,
  selectLedgerTotal,
  selectLedgerPage,
  selectLedgerHasMore,
  selectLedgerIsLoadingMore,
  selectLedgerSummary,
  selectPyramidTypes,
  selectPyramidTypesSummary,
  selectGetPyramidTypesStatus,
  selectPyramidGroups,
  selectPyramidGroupsNature,
  selectPyramidGroupsTotal,
  selectPyramidGroupsPage,
  selectPyramidGroupsHasMore,
  selectPyramidGroupsIsLoadingMore,
  selectPyramidGroupsSummary,
  selectGetPyramidGroupsStatus,
  selectPyramidGroupAccounts,
  selectPyramidSelectedGroup,
  selectPyramidChildGroups,
  selectPyramidIncludeSubgroups,
  selectPyramidAccountsTotal,
  selectPyramidAccountsPage,
  selectPyramidAccountsHasMore,
  selectPyramidAccountsIsLoadingMore,
  selectPyramidAccountsSummary,
  selectGetPyramidGroupAccountsStatus,
  selectLedgerStatus,
  selectLedgerError,
  selectLedgerMessage,
  selectGetLedgerStatus,
  selectRecalculateLedgerStatus,
} from "../store/ledgerSelector";

const useLedger = () => {
  const dispatch = useDispatch();

  const ledgerEntries = useSelector(selectLedgerEntries);
  const ledgerTotal = useSelector(selectLedgerTotal);
  const ledgerPage = useSelector(selectLedgerPage);
  const ledgerHasMore = useSelector(selectLedgerHasMore);
  const ledgerIsLoadingMore = useSelector(selectLedgerIsLoadingMore);
  const ledgerSummary = useSelector(selectLedgerSummary);

  const pyramidTypes = useSelector(selectPyramidTypes);
  const pyramidTypesSummary = useSelector(selectPyramidTypesSummary);
  const getPyramidTypesStatus = useSelector(selectGetPyramidTypesStatus);

  const pyramidGroups = useSelector(selectPyramidGroups);
  const pyramidGroupsNature = useSelector(selectPyramidGroupsNature);
  const pyramidGroupsTotal = useSelector(selectPyramidGroupsTotal);
  const pyramidGroupsPage = useSelector(selectPyramidGroupsPage);
  const pyramidGroupsHasMore = useSelector(selectPyramidGroupsHasMore);
  const pyramidGroupsIsLoadingMore = useSelector(selectPyramidGroupsIsLoadingMore);
  const pyramidGroupsSummary = useSelector(selectPyramidGroupsSummary);
  const getPyramidGroupsStatus = useSelector(selectGetPyramidGroupsStatus);

  const pyramidGroupAccounts = useSelector(selectPyramidGroupAccounts);
  const pyramidSelectedGroup = useSelector(selectPyramidSelectedGroup);
  const pyramidChildGroups = useSelector(selectPyramidChildGroups);
  const pyramidIncludeSubgroups = useSelector(selectPyramidIncludeSubgroups);
  const pyramidAccountsTotal = useSelector(selectPyramidAccountsTotal);
  const pyramidAccountsPage = useSelector(selectPyramidAccountsPage);
  const pyramidAccountsHasMore = useSelector(selectPyramidAccountsHasMore);
  const pyramidAccountsIsLoadingMore = useSelector(selectPyramidAccountsIsLoadingMore);
  const pyramidAccountsSummary = useSelector(selectPyramidAccountsSummary);
  const getPyramidGroupAccountsStatus = useSelector(selectGetPyramidGroupAccountsStatus);

  const status = useSelector(selectLedgerStatus);
  const error = useSelector(selectLedgerError);
  const message = useSelector(selectLedgerMessage);
  const getLedgerStatus = useSelector(selectGetLedgerStatus);
  const recalculateLedgerStatus = useSelector(selectRecalculateLedgerStatus);

  const fetchLedger = useCallback(
    (params = {}) => dispatch(getLedger(params)).unwrap(),
    [dispatch],
  );

  const submitRecalculateLedger = useCallback(
    (payload) => dispatch(recalculateLedger(payload)).unwrap(),
    [dispatch],
  );

  const fetchPyramidTypes = useCallback(
    (params = {}) => dispatch(getLedgerPyramidTypes(params)).unwrap(),
    [dispatch],
  );

  const fetchPyramidGroups = useCallback(
    (params = {}) => dispatch(getLedgerPyramidGroups(params)).unwrap(),
    [dispatch],
  );

  const fetchPyramidGroupAccounts = useCallback(
    (params = {}) => dispatch(getLedgerPyramidGroupAccounts(params)).unwrap(),
    [dispatch],
  );

  const clearError = useCallback(() => {
    dispatch(clearLedgerError());
  }, [dispatch]);

  const clearMessage = useCallback(() => {
    dispatch(clearLedgerMessage());
  }, [dispatch]);

  const removeLedgerEntries = useCallback(() => {
    dispatch(clearLedgerEntries());
  }, [dispatch]);

  const removePyramidGroups = useCallback(() => {
    dispatch(clearPyramidGroups());
  }, [dispatch]);

  const removePyramidGroupAccounts = useCallback(() => {
    dispatch(clearPyramidGroupAccounts());
  }, [dispatch]);

  return {
    ledgerEntries,
    ledgerTotal,
    ledgerPage,
    ledgerHasMore,
    ledgerIsLoadingMore,
    ledgerSummary,

    pyramidTypes,
    pyramidTypesSummary,
    getPyramidTypesStatus,

    pyramidGroups,
    pyramidGroupsNature,
    pyramidGroupsTotal,
    pyramidGroupsPage,
    pyramidGroupsHasMore,
    pyramidGroupsIsLoadingMore,
    pyramidGroupsSummary,
    getPyramidGroupsStatus,

    pyramidGroupAccounts,
    pyramidSelectedGroup,
    pyramidChildGroups,
    pyramidIncludeSubgroups,
    pyramidAccountsTotal,
    pyramidAccountsPage,
    pyramidAccountsHasMore,
    pyramidAccountsIsLoadingMore,
    pyramidAccountsSummary,
    getPyramidGroupAccountsStatus,

    status,
    error,
    message,
    getLedgerStatus,
    recalculateLedgerStatus,

    getLedger: fetchLedger,
    recalculateLedger: submitRecalculateLedger,
    getPyramidTypes: fetchPyramidTypes,
    getPyramidGroups: fetchPyramidGroups,
    getPyramidGroupAccounts: fetchPyramidGroupAccounts,

    clearError,
    clearMessage,
    clearLedgerEntries: removeLedgerEntries,
    clearPyramidGroups: removePyramidGroups,
    clearPyramidGroupAccounts: removePyramidGroupAccounts,
  };
};

export default useLedger;
