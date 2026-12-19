import { createAsyncThunk } from "@reduxjs/toolkit";
import { getErrorMessage } from "@/utils";
import expenseService from "../services/expenseService";

export const fetchExpensePaymentSources = createAsyncThunk(
  "expense/fetchPaymentSources",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await expenseService.getPaymentSources(params);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchExpenseCategories = createAsyncThunk(
  "expense/fetchCategories",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await expenseService.getCategories(params);
      return {
        data: res.data?.data ?? { categories: [], total: 0, page: 1, hasMore: false },
        page: Number(params.page) || 1,
        all: Boolean(params.all),
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const createExpenseCategory = createAsyncThunk(
  "expense/createCategory",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await expenseService.createCategory(payload);
      return res.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateExpenseCategory = createAsyncThunk(
  "expense/updateCategory",
  async ({ categoryId, payload }, { rejectWithValue }) => {
    try {
      const res = await expenseService.updateCategory(categoryId, payload);
      return res.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const deleteExpenseCategory = createAsyncThunk(
  "expense/deleteCategory",
  async (categoryId, { rejectWithValue }) => {
    try {
      await expenseService.deleteCategory(categoryId);
      return categoryId;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchExpenses = createAsyncThunk(
  "expense/fetchExpenses",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await expenseService.getExpenses(params);
      return {
        data: res.data?.data ?? {
          expenses: [],
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasMore: false,
          summary: null,
        },
        page: Number(params.page) || 1,
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchExpenseById = createAsyncThunk(
  "expense/fetchById",
  async (expenseId, { rejectWithValue }) => {
    try {
      const res = await expenseService.getExpenseById(expenseId);
      return res.data?.data ?? null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const createExpense = createAsyncThunk(
  "expense/create",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await expenseService.createExpense(payload);
      return res.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateExpense = createAsyncThunk(
  "expense/update",
  async ({ expenseId, payload }, { rejectWithValue }) => {
    try {
      const res = await expenseService.updateExpense(expenseId, payload);
      return res.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const postExpense = createAsyncThunk(
  "expense/post",
  async ({ expenseId, payload = {} }, { rejectWithValue }) => {
    try {
      const res = await expenseService.postExpense(expenseId, payload);
      return res.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const payExpense = createAsyncThunk(
  "expense/pay",
  async ({ expenseId, payload }, { rejectWithValue }) => {
    try {
      const res = await expenseService.payExpense(expenseId, payload);
      return res.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const cancelExpense = createAsyncThunk(
  "expense/cancel",
  async ({ expenseId, reason }, { rejectWithValue }) => {
    try {
      const res = await expenseService.cancelExpense(expenseId, { reason });
      return res.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const deleteDraftExpense = createAsyncThunk(
  "expense/deleteDraft",
  async (expenseId, { rejectWithValue }) => {
    try {
      await expenseService.deleteDraftExpense(expenseId);
      return expenseId;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchExpenseLedger = createAsyncThunk(
  "expense/fetchLedger",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await expenseService.getExpenseLedger(params);
      return {
        data: res.data?.data ?? {
          entries: [],
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 1,
          hasMore: false,
          summary: null,
          accounts: [],
        },
        page: Number(params.page) || 1,
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);
