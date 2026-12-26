import { createSlice } from "@reduxjs/toolkit";
import { API_STATUS } from "@/constants";
import {
  fetchEmployees,
  fetchEmployeeById,
  fetchLinkableUsers,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  recalculateEmployeeLedger,
} from "./employeeThunk";

export const mergeUniqueEmployees = (existing = [], incoming = [], replace = false) => {
  if (replace) return Array.isArray(incoming) ? [...incoming] : [];
  const seen = new Set();
  const merged = [];
  for (const item of [...(existing || []), ...(incoming || [])]) {
    const key = String(item?._id || item?.id || "");
    if (!key) {
      merged.push(item);
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
};

const initialSummary = {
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

const initialState = {
  employees: [],
  total: 0,
  page: 1,
  hasMore: false,
  summary: initialSummary,

  currentEmployee: null,
  linkableUsers: [],

  listStatus: API_STATUS.IDLE,
  detailStatus: API_STATUS.IDLE,
  linkableUsersStatus: API_STATUS.IDLE,
  mutateStatus: API_STATUS.IDLE,

  error: null,
  mutateError: null,
};

const upsertEmployeeInList = (list = [], updated) => {
  if (!updated?._id) return list;
  const idx = list.findIndex((row) => String(row._id) === String(updated._id));
  if (idx === -1) return [updated, ...list];
  const next = [...list];
  next[idx] = { ...next[idx], ...updated };
  return next;
};

const employeeSlice = createSlice({
  name: "employee",
  initialState,
  reducers: {
    clearEmployeeError(state) {
      state.error = null;
      state.mutateError = null;
    },
    setCurrentEmployee(state, action) {
      state.currentEmployee = action.payload || null;
    },
    resetEmployeeState() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEmployees.pending, (state) => {
        state.listStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchEmployees.fulfilled, (state, action) => {
        state.listStatus = API_STATUS.SUCCESS;
        const { data, page, all } = action.payload;
        const replace = page === 1 || all;
        state.employees = mergeUniqueEmployees(state.employees, data?.employees || [], replace);
        state.total = Number(data?.total) || 0;
        state.page = Number(data?.page) || page || 1;
        state.hasMore = Boolean(data?.hasMore);
        if (data?.summary) {
          state.summary = { ...initialSummary, ...data.summary };
        }
      })
      .addCase(fetchEmployees.rejected, (state, action) => {
        state.listStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to fetch employees";
      })

      .addCase(fetchEmployeeById.pending, (state) => {
        state.detailStatus = API_STATUS.LOADING;
      })
      .addCase(fetchEmployeeById.fulfilled, (state, action) => {
        state.detailStatus = API_STATUS.SUCCESS;
        state.currentEmployee = action.payload;
        if (action.payload?._id) {
          state.employees = upsertEmployeeInList(state.employees, action.payload);
        }
      })
      .addCase(fetchEmployeeById.rejected, (state, action) => {
        state.detailStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to fetch employee profile";
      })

      .addCase(fetchLinkableUsers.pending, (state) => {
        state.linkableUsersStatus = API_STATUS.LOADING;
      })
      .addCase(fetchLinkableUsers.fulfilled, (state, action) => {
        state.linkableUsersStatus = API_STATUS.SUCCESS;
        state.linkableUsers = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchLinkableUsers.rejected, (state) => {
        state.linkableUsersStatus = API_STATUS.ERROR;
        state.linkableUsers = [];
      })

      .addCase(createEmployee.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(createEmployee.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.employees = upsertEmployeeInList(state.employees, action.payload);
          state.currentEmployee = action.payload;
          state.total += 1;
        }
      })
      .addCase(createEmployee.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to create employee";
      })

      .addCase(updateEmployee.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(updateEmployee.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.employees = upsertEmployeeInList(state.employees, action.payload);
          state.currentEmployee = action.payload;
        }
      })
      .addCase(updateEmployee.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to update employee";
      })

      .addCase(updateEmployeeStatus.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(updateEmployeeStatus.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.employees = upsertEmployeeInList(state.employees, action.payload);
          if (String(state.currentEmployee?._id) === String(action.payload._id)) {
            state.currentEmployee = action.payload;
          }
        }
      })
      .addCase(updateEmployeeStatus.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to update status";
      })

      .addCase(deleteEmployee.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(deleteEmployee.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        const removedId = action.payload;
        state.employees = state.employees.filter((row) => String(row._id) !== String(removedId));
        if (String(state.currentEmployee?._id) === String(removedId)) {
          state.currentEmployee = null;
        }
        state.total = Math.max(0, state.total - 1);
      })
      .addCase(deleteEmployee.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to delete employee";
      })

      .addCase(recalculateEmployeeLedger.fulfilled, (state, action) => {
        const payload = action.payload;
        if (payload?.employeeId && payload?.standing) {
          const patch = {
            _id: payload.employeeId,
            ledgerAccountId: payload.ledgerAccountId,
            ledgerStanding: payload.standing,
            ...payload.standing,
          };
          state.employees = upsertEmployeeInList(state.employees, patch);
          if (String(state.currentEmployee?._id) === String(payload.employeeId)) {
            state.currentEmployee = { ...state.currentEmployee, ...patch };
          }
        }
      })

      .addCase("APP/RESET_STATE", () => initialState);
  },
});

export const { clearEmployeeError, setCurrentEmployee, resetEmployeeState } = employeeSlice.actions;

export default employeeSlice.reducer;
