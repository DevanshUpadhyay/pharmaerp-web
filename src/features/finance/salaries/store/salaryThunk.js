import { createAsyncThunk } from "@reduxjs/toolkit";
import { getErrorMessage } from "@/utils";
import salaryService from "../services/salaryService";

export const fetchSalaries = createAsyncThunk(
  "salary/fetchSalaries",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await salaryService.getSalaries(params);
      return {
        data: res.data?.data ?? {
          salaries: [],
          total: 0,
          page: 1,
          hasMore: false,
          summary: {},
        },
        page: Number(params.page) || 1,
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchSalaryById = createAsyncThunk(
  "salary/fetchSalaryById",
  async (salaryId, { rejectWithValue }) => {
    try {
      const res = await salaryService.getSalaryById(salaryId);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const recordSalary = createAsyncThunk(
  "salary/recordSalary",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await salaryService.recordSalary(payload);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const paySalaryDue = createAsyncThunk(
  "salary/paySalaryDue",
  async ({ salaryId, payload }, { rejectWithValue }) => {
    try {
      const res = await salaryService.paySalaryDue(salaryId, payload);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const cancelSalary = createAsyncThunk(
  "salary/cancelSalary",
  async ({ salaryId, reason }, { rejectWithValue }) => {
    try {
      const res = await salaryService.cancelSalary(salaryId, reason);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);
