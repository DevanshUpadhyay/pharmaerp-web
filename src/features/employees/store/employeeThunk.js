import { createAsyncThunk } from "@reduxjs/toolkit";
import { getErrorMessage } from "@/utils";
import employeeService from "../services/employeeService";

export const fetchEmployees = createAsyncThunk(
  "employee/fetchEmployees",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await employeeService.getEmployees(params);
      return {
        data: res.data?.data ?? {
          employees: [],
          total: 0,
          page: 1,
          hasMore: false,
          summary: {},
        },
        page: Number(params.page) || 1,
        all: Boolean(params.all),
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchEmployeeById = createAsyncThunk(
  "employee/fetchById",
  async (employeeId, { rejectWithValue }) => {
    try {
      const res = await employeeService.getEmployeeById(employeeId);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchLinkableUsers = createAsyncThunk(
  "employee/fetchLinkableUsers",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await employeeService.getLinkableUsers(params);
      return res.data?.data ?? [];
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const createEmployee = createAsyncThunk(
  "employee/createEmployee",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await employeeService.createEmployee(payload);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateEmployee = createAsyncThunk(
  "employee/updateEmployee",
  async ({ employeeId, payload }, { rejectWithValue }) => {
    try {
      const res = await employeeService.updateEmployee(employeeId, payload);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateEmployeeStatus = createAsyncThunk(
  "employee/updateStatus",
  async ({ employeeId, payload }, { rejectWithValue }) => {
    try {
      const res = await employeeService.updateEmployeeStatus(employeeId, payload);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const deleteEmployee = createAsyncThunk(
  "employee/deleteEmployee",
  async (employeeId, { rejectWithValue }) => {
    try {
      await employeeService.deleteEmployee(employeeId);
      return employeeId;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchEmployeeLedger = createAsyncThunk(
  "employee/fetchLedger",
  async ({ employeeId, params = {} }, { rejectWithValue }) => {
    try {
      const res = await employeeService.getEmployeeLedger(employeeId, params);
      return res.data?.data ?? { entries: [], total: 0, page: 1, limit: 25 };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchEmployeeOutstanding = createAsyncThunk(
  "employee/fetchOutstanding",
  async (employeeId, { rejectWithValue }) => {
    try {
      const res = await employeeService.getEmployeeOutstanding(employeeId);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const recalculateEmployeeLedger = createAsyncThunk(
  "employee/recalculateLedger",
  async (employeeId, { rejectWithValue }) => {
    try {
      const res = await employeeService.recalculateEmployeeLedger(employeeId);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);
