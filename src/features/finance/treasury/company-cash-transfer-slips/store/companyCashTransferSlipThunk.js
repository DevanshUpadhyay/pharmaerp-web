import { createAsyncThunk } from "@reduxjs/toolkit";
import { getErrorMessage } from "@/utils";
import companyCashTransferSlipService from "../services/companyCashTransferSlipService";

export const createCompanyCashTransferSlip = createAsyncThunk(
  "companyCashTransferSlip/create",
  async (payload, { rejectWithValue }) => {
    try {
      return await companyCashTransferSlipService.createSlip(payload);
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to create company cash transfer slip"),
      );
    }
  },
);

export const fetchCompanyCashTransferSlips = createAsyncThunk(
  "companyCashTransferSlip/list",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { append = false, ...query } = params || {};
      const res = await companyCashTransferSlipService.getSlips(query);
      return { res, append };
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to load company cash transfer slips"),
      );
    }
  },
);

export const fetchCompanyCashTransferSlipById = createAsyncThunk(
  "companyCashTransferSlip/byId",
  async (slipId, { rejectWithValue }) => {
    try {
      return await companyCashTransferSlipService.getSlipById(slipId);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load transfer slip details"));
    }
  },
);

export const confirmCompanyCashReceipt = createAsyncThunk(
  "companyCashTransferSlip/confirmReceipt",
  async ({ slipId, payload = {} }, { rejectWithValue }) => {
    try {
      return await companyCashTransferSlipService.confirmReceipt(slipId, payload);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to confirm receipt"));
    }
  },
);

export const rejectCompanyCashTransferSlip = createAsyncThunk(
  "companyCashTransferSlip/reject",
  async ({ slipId, payload = {} }, { rejectWithValue }) => {
    try {
      return await companyCashTransferSlipService.rejectSlip(slipId, payload);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to reject transfer slip"));
    }
  },
);

export const cancelCompanyCashTransferSlip = createAsyncThunk(
  "companyCashTransferSlip/cancel",
  async ({ slipId, payload = {} }, { rejectWithValue }) => {
    try {
      return await companyCashTransferSlipService.cancelSlip(slipId, payload);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to cancel transfer slip"));
    }
  },
);

export const fetchCompanyCashInTransit = createAsyncThunk(
  "companyCashTransferSlip/inTransit",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await companyCashTransferSlipService.getCashInTransit(params);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load cash in transit"));
    }
  },
);

export const fetchPendingOutgoingToCompany = createAsyncThunk(
  "companyCashTransferSlip/pendingOutgoing",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await companyCashTransferSlipService.getPendingOutgoing(params);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load pending transfers"));
    }
  },
);
