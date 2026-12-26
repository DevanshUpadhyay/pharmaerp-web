import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchEmployees,
  fetchEmployeeById,
  fetchLinkableUsers,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  fetchEmployeeLedger,
  fetchEmployeeOutstanding,
  recalculateEmployeeLedger,
} from "../store/employeeThunk";
import {
  selectEmployees,
  selectEmployeesTotal,
  selectEmployeesPage,
  selectEmployeesHasMore,
  selectEmployeesSummary,
  selectCurrentEmployee,
  selectLinkableUsers,
  selectIsEmployeesLoading,
  selectIsEmployeeDetailLoading,
  selectIsEmployeeMutating,
  selectIsLinkableUsersLoading,
  selectEmployeeError,
} from "../store/employeeSelector";
import { clearEmployeeError, setCurrentEmployee } from "../store/employeeSlice";

export const useEmployees = () => {
  const dispatch = useDispatch();

  const employees = useSelector(selectEmployees);
  const total = useSelector(selectEmployeesTotal);
  const page = useSelector(selectEmployeesPage);
  const hasMore = useSelector(selectEmployeesHasMore);
  const summary = useSelector(selectEmployeesSummary);
  const currentEmployee = useSelector(selectCurrentEmployee);
  const linkableUsers = useSelector(selectLinkableUsers);

  const isLoading = useSelector(selectIsEmployeesLoading);
  const isDetailLoading = useSelector(selectIsEmployeeDetailLoading);
  const isMutating = useSelector(selectIsEmployeeMutating);
  const isLinkableUsersLoading = useSelector(selectIsLinkableUsersLoading);
  const error = useSelector(selectEmployeeError);

  const loadEmployees = useCallback((params = {}) => dispatch(fetchEmployees(params)), [dispatch]);
  const loadEmployeeById = useCallback((id) => dispatch(fetchEmployeeById(id)), [dispatch]);
  const loadLinkableUsers = useCallback(
    (params = {}) => dispatch(fetchLinkableUsers(params)),
    [dispatch]
  );
  const handleCreateEmployee = useCallback(
    (payload) => dispatch(createEmployee(payload)).unwrap(),
    [dispatch]
  );
  const handleUpdateEmployee = useCallback(
    (employeeId, payload) => dispatch(updateEmployee({ employeeId, payload })).unwrap(),
    [dispatch]
  );
  const handleUpdateStatus = useCallback(
    (employeeId, payload) => dispatch(updateEmployeeStatus({ employeeId, payload })).unwrap(),
    [dispatch]
  );
  const handleDeleteEmployee = useCallback(
    (employeeId) => dispatch(deleteEmployee(employeeId)).unwrap(),
    [dispatch]
  );
  const loadEmployeeLedger = useCallback(
    (employeeId, params = {}) => dispatch(fetchEmployeeLedger({ employeeId, params })).unwrap(),
    [dispatch]
  );
  const loadEmployeeOutstanding = useCallback(
    (employeeId) => dispatch(fetchEmployeeOutstanding(employeeId)).unwrap(),
    [dispatch]
  );
  const handleRecalculateLedger = useCallback(
    (employeeId) => dispatch(recalculateEmployeeLedger(employeeId)).unwrap(),
    [dispatch]
  );

  const selectEmployee = useCallback(
    (emp) => dispatch(setCurrentEmployee(emp)),
    [dispatch]
  );
  const clearError = useCallback(() => dispatch(clearEmployeeError()), [dispatch]);

  return {
    employees,
    total,
    page,
    hasMore,
    summary,
    currentEmployee,
    linkableUsers,
    isLoading,
    isDetailLoading,
    isMutating,
    isLinkableUsersLoading,
    error,
    loadEmployees,
    loadEmployeeById,
    loadLinkableUsers,
    createEmployee: handleCreateEmployee,
    updateEmployee: handleUpdateEmployee,
    updateEmployeeStatus: handleUpdateStatus,
    deleteEmployee: handleDeleteEmployee,
    loadEmployeeLedger,
    loadEmployeeOutstanding,
    recalculateEmployeeLedger: handleRecalculateLedger,
    selectEmployee,
    clearError,
  };
};

export default useEmployees;
