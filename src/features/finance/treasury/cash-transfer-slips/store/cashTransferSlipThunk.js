import { createAsyncThunk } from "@reduxjs/toolkit";

import cashTransferSlipService from "../services/cashTransferSlipService";
import { getErrorMessage } from "@/utils";

const extractData = (response) => {
  const body = response?.data;
  if (body && typeof body === "object") return body;
  if (response?.message && typeof response.message === "object") {
    return response.message;
  }
  return response ?? null;
};

export const createCashTransferSlip = createAsyncThunk(
  "cashTransferSlip/createCashTransferSlip",
  async (payload, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.createCashTransferSlip(payload);
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const getCashTransferSlips = createAsyncThunk(
  "cashTransferSlip/getCashTransferSlips",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.getCashTransferSlips(params);
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const getCashTransferSlipById = createAsyncThunk(
  "cashTransferSlip/getCashTransferSlipById",
  async (slipId, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.getCashTransferSlipById(slipId);
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const confirmCashTransferReceipt = createAsyncThunk(
  "cashTransferSlip/confirmCashTransferReceipt",
  async ({ slipId, payload = {} }, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.confirmCashTransferReceipt(
        slipId,
        payload,
      );
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const rejectCashTransferSlip = createAsyncThunk(
  "cashTransferSlip/rejectCashTransferSlip",
  async ({ slipId, payload = {} }, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.rejectCashTransferSlip(
        slipId,
        payload,
      );
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const cancelCashTransferSlip = createAsyncThunk(
  "cashTransferSlip/cancelCashTransferSlip",
  async ({ slipId, payload = {} }, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.cancelCashTransferSlip(
        slipId,
        payload,
      );
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const getCashTransferInTransit = createAsyncThunk(
  "cashTransferSlip/getCashTransferInTransit",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.getCashInTransit(params);
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const getPendingIncomingCashSlips = createAsyncThunk(
  "cashTransferSlip/getPendingIncomingCashSlips",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await cashTransferSlipService.getPendingIncoming(params);
      return extractData(response);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);
