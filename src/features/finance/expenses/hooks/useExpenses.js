import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { API_STATUS } from "@/constants";
import {
  fetchExpensePaymentSources,
  fetchExpenseCategories,
  createExpenseCategory,
  updateExpenseCategory,
  deleteExpenseCategory,
  fetchExpenses,
  fetchExpenseById,
  createExpense,
  updateExpense,
  postExpense,
  payExpense,
  cancelExpense,
  deleteDraftExpense,
  fetchExpenseLedger,
} from "../store/expenseThunk";
import {
  clearExpenseError,
  clearCurrentExpense,
  resetExpenseMutateStatus,
} from "../store/expenseSlice";
import { selectExpenseState } from "../store/expenseSelector";

export const useExpenses = () => {
  const dispatch = useDispatch();
  const state = useSelector(selectExpenseState);

  const loadPaymentSources = useCallback(
    (params) => dispatch(fetchExpensePaymentSources(params)),
    [dispatch]
  );
  const loadCategories = useCallback(
    (params) => dispatch(fetchExpenseCategories(params)),
    [dispatch]
  );
  const loadExpenses = useCallback(
    (params) => dispatch(fetchExpenses(params)),
    [dispatch]
  );
  const loadExpenseById = useCallback(
    (id) => dispatch(fetchExpenseById(id)),
    [dispatch]
  );
  const loadExpenseLedger = useCallback(
    (params) => dispatch(fetchExpenseLedger(params)),
    [dispatch]
  );

  return {
    ...state,
    isLoadingList: state.listStatus === API_STATUS.LOADING,
    isLoadingDetail: state.detailStatus === API_STATUS.LOADING,
    isMutating: state.mutateStatus === API_STATUS.LOADING,
    isLoadingCategories: state.categoriesStatus === API_STATUS.LOADING,
    isLoadingPaymentSources: state.paymentSourcesStatus === API_STATUS.LOADING,
    isLoadingLedger: state.ledgerStatus === API_STATUS.LOADING,

    loadPaymentSources,
    loadCategories,
    loadExpenses,
    loadExpenseById,
    loadExpenseLedger,

    createCategory: useCallback((payload) => dispatch(createExpenseCategory(payload)).unwrap(), [dispatch]),
    updateCategory: useCallback(
      (categoryId, payload) => dispatch(updateExpenseCategory({ categoryId, payload })).unwrap(),
      [dispatch]
    ),
    deleteCategory: useCallback((categoryId) => dispatch(deleteExpenseCategory(categoryId)).unwrap(), [dispatch]),

    createExpense: useCallback((payload) => dispatch(createExpense(payload)).unwrap(), [dispatch]),
    updateExpense: useCallback(
      (expenseId, payload) => dispatch(updateExpense({ expenseId, payload })).unwrap(),
      [dispatch]
    ),
    postExpense: useCallback(
      (expenseId, payload) => dispatch(postExpense({ expenseId, payload })).unwrap(),
      [dispatch]
    ),
    payExpense: useCallback(
      (expenseId, payload) => dispatch(payExpense({ expenseId, payload })).unwrap(),
      [dispatch]
    ),
    cancelExpense: useCallback(
      (expenseId, reason) => dispatch(cancelExpense({ expenseId, reason })).unwrap(),
      [dispatch]
    ),
    deleteDraftExpense: useCallback((expenseId) => dispatch(deleteDraftExpense(expenseId)).unwrap(), [dispatch]),

    clearError: useCallback(() => dispatch(clearExpenseError()), [dispatch]),
    clearCurrent: useCallback(() => dispatch(clearCurrentExpense()), [dispatch]),
    resetMutate: useCallback(() => dispatch(resetExpenseMutateStatus()), [dispatch]),
  };
};

export default useExpenses;
