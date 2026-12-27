import { createAsyncThunk } from "@reduxjs/toolkit";
import { getErrorMessage } from "@/utils";
import companyCashService from "../services/companyCashService";

export const fetchCompanyCashOverview = createAsyncThunk(
  "companyCash/fetchOverview",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await companyCashService.getOverview(params);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load company cash overview"));
    }
  },
);

export const initializeCompanyCash = createAsyncThunk(
  "companyCash/initialize",
  async (payload, { rejectWithValue }) => {
    try {
      return await companyCashService.initialize(payload);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to initialize company cash"));
    }
  },
);

export const depositCompanyCash = createAsyncThunk(
  "companyCash/deposit",
  async (payload, { rejectWithValue }) => {
    try {
      return await companyCashService.deposit(payload);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to deposit cash to Company Cash"));
    }
  },
);

export const withdrawCompanyCash = createAsyncThunk(
  "companyCash/withdraw",
  async (payload, { rejectWithValue }) => {
    try {
      return await companyCashService.withdraw(payload);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to withdraw cash from Company Cash"));
    }
  },
);

export const fetchCompanyCashTransactions = createAsyncThunk(
  "companyCash/fetchTransactions",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { append = false, ...query } = params || {};
      const res = await companyCashService.getTransactions(query);
      return { res, append };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load company cash transactions"));
    }
  },
);

export const fetchCompanyCashTransactionById = createAsyncThunk(
  "companyCash/fetchTransactionById",
  async (txId, { rejectWithValue }) => {
    try {
      return await companyCashService.getTransactionById(txId);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load transaction details"));
    }
  },
);
