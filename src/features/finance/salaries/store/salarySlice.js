import { createSlice } from "@reduxjs/toolkit";
import { API_STATUS } from "@/constants";
import { mergeUniqueById } from "../../expenses/store/expenseSlice";
import {
  fetchSalaries,
  fetchSalaryById,
  recordSalary,
  paySalaryDue,
  cancelSalary,
} from "./salaryThunk";

const initialSummary = {
  voucherCount: 0,
  totalPaidOut: 0,
  totalDue: 0,
  cashPaid: 0,
  bankPaid: 0,
  advancesGiven: 0,
  advancesRecovered: 0,
  activeStaffCount: 0,
  totalAdvanceOutstanding: 0,
};

const initialState = {
  salaries: [],
  total: 0,
  page: 1,
  hasMore: false,
  summary: initialSummary,

  currentSalary: null,

  listStatus: API_STATUS.IDLE,
  detailStatus: API_STATUS.IDLE,
  mutateStatus: API_STATUS.IDLE,

  error: null,
  mutateError: null,
};

const upsertSalaryInList = (list = [], updated) => {
  if (!updated?._id) return list;
  const idx = list.findIndex((row) => String(row._id) === String(updated._id));
  if (idx === -1) return [updated, ...list];
  const next = [...list];
  next[idx] = { ...next[idx], ...updated };
  return next;
};

const salarySlice = createSlice({
  name: "salary",
  initialState,
  reducers: {
    clearSalaryError(state) {
      state.error = null;
      state.mutateError = null;
    },
    setCurrentSalary(state, action) {
      state.currentSalary = action.payload || null;
    },
    resetSalaryState() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSalaries.pending, (state) => {
        state.listStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchSalaries.fulfilled, (state, action) => {
        state.listStatus = API_STATUS.SUCCESS;
        const { data, page } = action.payload;
        state.salaries = mergeUniqueById(state.salaries, data?.salaries || [], page === 1);
        state.total = Number(data?.total) || 0;
        state.page = Number(data?.page) || page || 1;
        state.hasMore = Boolean(data?.hasMore);
        if (data?.summary) {
          state.summary = { ...initialSummary, ...data.summary };
        }
      })
      .addCase(fetchSalaries.rejected, (state, action) => {
        state.listStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to fetch salary records";
      })

      .addCase(fetchSalaryById.pending, (state) => {
        state.detailStatus = API_STATUS.LOADING;
      })
      .addCase(fetchSalaryById.fulfilled, (state, action) => {
        state.detailStatus = API_STATUS.SUCCESS;
        state.currentSalary = action.payload;
        if (action.payload?._id) {
          state.salaries = upsertSalaryInList(state.salaries, action.payload);
        }
      })
      .addCase(fetchSalaryById.rejected, (state, action) => {
        state.detailStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to load salary voucher";
      })

      .addCase(recordSalary.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(recordSalary.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.salaries = upsertSalaryInList(state.salaries, action.payload);
          state.currentSalary = action.payload;
          state.total += 1;
        }
      })
      .addCase(recordSalary.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to record salary payment";
      })

      .addCase(paySalaryDue.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(paySalaryDue.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.salaries = upsertSalaryInList(state.salaries, action.payload);
          state.currentSalary = action.payload;
        }
      })
      .addCase(paySalaryDue.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to record salary payment";
      })

      .addCase(cancelSalary.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(cancelSalary.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.salaries = upsertSalaryInList(state.salaries, action.payload);
          state.currentSalary = action.payload;
        }
      })
      .addCase(cancelSalary.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to cancel salary voucher";
      })

      .addCase("APP/RESET_STATE", () => initialState);
  },
});

export const { clearSalaryError, setCurrentSalary, resetSalaryState } = salarySlice.actions;

export default salarySlice.reducer;
