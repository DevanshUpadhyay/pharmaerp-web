import { createAsyncThunk } from "@reduxjs/toolkit";

import ledgerService from "../services/ledgerService";

import { getErrorMessage } from "@/utils";

// Get Ledger Entries
export const getLedger = createAsyncThunk(
  "ledger/getLedger",
  async (params = {}, { rejectWithValue }) => {
    try {
      const queryParams = { ...params };
      delete queryParams.append;
      const response = await ledgerService.getLedger(queryParams);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

// Recalculate Ledger
export const recalculateLedger = createAsyncThunk(
  "ledger/recalculateLedger",
  async (payload, { rejectWithValue }) => {
    try {
      const response = await ledgerService.recalculateLedger(payload);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

// Tier 1: Get Account Types Summary
export const getLedgerPyramidTypes = createAsyncThunk(
  "ledger/getPyramidTypes",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await ledgerService.getPyramidTypes(params);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

// Tier 2: Get Account Groups Under Nature
export const getLedgerPyramidGroups = createAsyncThunk(
  "ledger/getPyramidGroups",
  async ({ nature, ...params } = {}, { rejectWithValue }) => {
    try {
      const queryParams = { ...params };
      delete queryParams.append;
      const response = await ledgerService.getPyramidGroupsByNature(nature, queryParams);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

// Tier 3: Get Group Accounts With Live Balances
export const getLedgerPyramidGroupAccounts = createAsyncThunk(
  "ledger/getPyramidGroupAccounts",
  async ({ accountGroupId, ...params } = {}, { rejectWithValue }) => {
    try {
      const queryParams = { ...params };
      delete queryParams.append;
      const response = await ledgerService.getPyramidGroupAccounts(accountGroupId, queryParams);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

// Flat Directory: Get All Ledger Accounts With Live Balances
export const getAllLedgerAccounts = createAsyncThunk(
  "ledger/getAllPyramidAccounts",
  async (params = {}, { rejectWithValue }) => {
    try {
      const queryParams = { ...params };
      delete queryParams.append;
      const response = await ledgerService.getAllPyramidAccounts(queryParams);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);
