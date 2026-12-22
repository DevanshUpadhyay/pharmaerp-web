import { API_STATUS } from "@/constants";

export const selectSalaries = (state) => state.salary?.salaries || [];
export const selectSalariesTotal = (state) => state.salary?.total || 0;
export const selectSalariesPage = (state) => state.salary?.page || 1;
export const selectSalariesHasMore = (state) => Boolean(state.salary?.hasMore);
export const selectSalariesSummary = (state) => state.salary?.summary || {};

export const selectCurrentSalary = (state) => state.salary?.currentSalary || null;

export const selectIsSalariesLoading = (state) =>
  state.salary?.listStatus === API_STATUS.LOADING;
export const selectIsSalaryDetailLoading = (state) =>
  state.salary?.detailStatus === API_STATUS.LOADING;
export const selectIsSalaryMutating = (state) =>
  state.salary?.mutateStatus === API_STATUS.LOADING;
export const selectSalaryError = (state) =>
  state.salary?.mutateError || state.salary?.error || null;
