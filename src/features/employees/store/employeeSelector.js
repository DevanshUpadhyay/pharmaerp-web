import { API_STATUS } from "@/constants";

export const selectEmployees = (state) => state.employee?.employees || [];
export const selectEmployeesTotal = (state) => state.employee?.total || 0;
export const selectEmployeesPage = (state) => state.employee?.page || 1;
export const selectEmployeesHasMore = (state) => Boolean(state.employee?.hasMore);
export const selectEmployeesSummary = (state) =>
  state.employee?.summary || {
    totalEmployees: 0,
    activeCount: 0,
    onLeaveCount: 0,
    inactiveCount: 0,
    erpLinkedCount: 0,
    nonErpCount: 0,
    estimatedMonthlyPayroll: 0,
    totalAdvanceHeld: 0,
    totalPayableCr: 0,
    totalAdvanceDr: 0,
    netPayrollBalance: 0,
    netPayrollBalanceType: "settled",
  };

export const selectCurrentEmployee = (state) => state.employee?.currentEmployee || null;
export const selectLinkableUsers = (state) => state.employee?.linkableUsers || [];

export const selectIsEmployeesLoading = (state) =>
  state.employee?.listStatus === API_STATUS.LOADING;
export const selectIsEmployeeDetailLoading = (state) =>
  state.employee?.detailStatus === API_STATUS.LOADING;
export const selectIsEmployeeMutating = (state) =>
  state.employee?.mutateStatus === API_STATUS.LOADING;
export const selectIsLinkableUsersLoading = (state) =>
  state.employee?.linkableUsersStatus === API_STATUS.LOADING;
export const selectEmployeeError = (state) =>
  state.employee?.mutateError || state.employee?.error || null;
