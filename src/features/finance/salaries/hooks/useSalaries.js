import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchSalaries,
  fetchSalaryById,
  recordSalary,
  paySalaryDue,
  cancelSalary,
} from "../store/salaryThunk";
import {
  selectSalaries,
  selectSalariesTotal,
  selectSalariesPage,
  selectSalariesHasMore,
  selectSalariesSummary,
  selectCurrentSalary,
  selectIsSalariesLoading,
  selectIsSalaryDetailLoading,
  selectIsSalaryMutating,
  selectSalaryError,
} from "../store/salarySelector";
import { clearSalaryError, setCurrentSalary } from "../store/salarySlice";

export const useSalaries = () => {
  const dispatch = useDispatch();

  const salaries = useSelector(selectSalaries);
  const total = useSelector(selectSalariesTotal);
  const page = useSelector(selectSalariesPage);
  const hasMore = useSelector(selectSalariesHasMore);
  const summary = useSelector(selectSalariesSummary);
  const currentSalary = useSelector(selectCurrentSalary);

  const isLoading = useSelector(selectIsSalariesLoading);
  const isDetailLoading = useSelector(selectIsSalaryDetailLoading);
  const isMutating = useSelector(selectIsSalaryMutating);
  const error = useSelector(selectSalaryError);

  const loadSalaries = useCallback((params = {}) => dispatch(fetchSalaries(params)), [dispatch]);
  const loadSalaryById = useCallback((id) => dispatch(fetchSalaryById(id)), [dispatch]);

  const handleRecordSalary = useCallback(
    (payload) => dispatch(recordSalary(payload)).unwrap(),
    [dispatch]
  );
  const handlePaySalaryDue = useCallback(
    (salaryId, payload) => dispatch(paySalaryDue({ salaryId, payload })).unwrap(),
    [dispatch]
  );
  const handleCancelSalary = useCallback(
    (salaryId, reason) => dispatch(cancelSalary({ salaryId, reason })).unwrap(),
    [dispatch]
  );

  return {
    salaries,
    total,
    page,
    hasMore,
    summary,
    currentSalary,
    isLoading,
    isDetailLoading,
    isMutating,
    error,
    loadSalaries,
    loadSalaryById,
    recordSalary: handleRecordSalary,
    paySalaryDue: handlePaySalaryDue,
    cancelSalary: handleCancelSalary,
    setCurrentSalary: useCallback((s) => dispatch(setCurrentSalary(s)), [dispatch]),
    clearError: useCallback(() => dispatch(clearSalaryError()), [dispatch]),
  };
};

export default useSalaries;
