import { createSlice } from "@reduxjs/toolkit";
import { API_STATUS } from "@/constants";
import {
  createCompanyCashTransferSlip,
  fetchCompanyCashTransferSlips,
  fetchCompanyCashTransferSlipById,
  confirmCompanyCashReceipt,
  rejectCompanyCashTransferSlip,
  cancelCompanyCashTransferSlip,
  fetchCompanyCashInTransit,
  fetchPendingOutgoingToCompany,
} from "./companyCashTransferSlipThunk";

const initialState = {
  slips: [],
  total: 0,
  page: 1,
  limit: 30,
  hasMore: false,
  summary: {
    totalSlips: 0,
    totalAmount: 0,
    preparedCount: 0,
    preparedAmount: 0,
    receivedCount: 0,
    receivedAmount: 0,
    rejectedCount: 0,
    rejectedAmount: 0,
    cancelledCount: 0,
    cancelledAmount: 0,
  },
  currentSlip: null,
  cashInTransit: [],
  totalInTransit: 0,
  pendingOutgoing: {
    count: 0,
    totalAmount: 0,
    slips: [],
  },
  listStatus: API_STATUS.IDLE,
  createStatus: API_STATUS.IDLE,
  detailStatus: API_STATUS.IDLE,
  confirmStatus: API_STATUS.IDLE,
  rejectStatus: API_STATUS.IDLE,
  cancelStatus: API_STATUS.IDLE,
  inTransitStatus: API_STATUS.IDLE,
  pendingOutgoingStatus: API_STATUS.IDLE,
  error: null,
  message: null,
};

const extractData = (payload) => payload?.data ?? payload;

const replaceSlipInList = (state, updated) => {
  if (!updated?._id) return;
  const idx = state.slips.findIndex((s) => String(s._id) === String(updated._id));
  if (idx !== -1) state.slips[idx] = updated;
  if (state.currentSlip && String(state.currentSlip._id) === String(updated._id)) {
    state.currentSlip = updated;
  }
};

const companyCashTransferSlipSlice = createSlice({
  name: "companyCashTransferSlip",
  initialState,
  reducers: {
    clearCompanyCashTransferError(state) {
      state.error = null;
      state.message = null;
    },
    clearCurrentCompanyCashTransferSlip(state) {
      state.currentSlip = null;
      state.detailStatus = API_STATUS.IDLE;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createCompanyCashTransferSlip.pending, (state) => {
        state.createStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(createCompanyCashTransferSlip.fulfilled, (state, action) => {
        state.createStatus = API_STATUS.SUCCESS;
        const created = extractData(action.payload);
        if (created?._id) {
          state.slips = [created, ...state.slips];
          state.total += 1;
          state.currentSlip = created;
        }
        state.message = action.payload?.message || "Transfer slip created";
      })
      .addCase(createCompanyCashTransferSlip.rejected, (state, action) => {
        state.createStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(fetchCompanyCashTransferSlips.pending, (state) => {
        state.listStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchCompanyCashTransferSlips.fulfilled, (state, action) => {
        state.listStatus = API_STATUS.SUCCESS;
        const { res, append } = action.payload || {};
        const data = extractData(res) || {};
        const rows = Array.isArray(data.slips) ? data.slips : [];
        if (append) {
          const seen = new Set(state.slips.map((s) => String(s._id)));
          state.slips = [...state.slips, ...rows.filter((s) => !seen.has(String(s._id)))];
        } else {
          state.slips = rows;
        }
        state.total = Number(data.total) || 0;
        state.page = Number(data.page) || 1;
        state.limit = Number(data.limit) || 30;
        state.hasMore = Boolean(data.hasMore);
        if (data.summary) state.summary = data.summary;
      })
      .addCase(fetchCompanyCashTransferSlips.rejected, (state, action) => {
        state.listStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(fetchCompanyCashTransferSlipById.pending, (state) => {
        state.detailStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchCompanyCashTransferSlipById.fulfilled, (state, action) => {
        state.detailStatus = API_STATUS.SUCCESS;
        state.currentSlip = extractData(action.payload) || null;
      })
      .addCase(fetchCompanyCashTransferSlipById.rejected, (state, action) => {
        state.detailStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(confirmCompanyCashReceipt.pending, (state) => {
        state.confirmStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(confirmCompanyCashReceipt.fulfilled, (state, action) => {
        state.confirmStatus = API_STATUS.SUCCESS;
        replaceSlipInList(state, extractData(action.payload));
        state.message = action.payload?.message || "Receipt confirmed";
      })
      .addCase(confirmCompanyCashReceipt.rejected, (state, action) => {
        state.confirmStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(rejectCompanyCashTransferSlip.pending, (state) => {
        state.rejectStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(rejectCompanyCashTransferSlip.fulfilled, (state, action) => {
        state.rejectStatus = API_STATUS.SUCCESS;
        replaceSlipInList(state, extractData(action.payload));
        state.message = action.payload?.message || "Transfer slip rejected";
      })
      .addCase(rejectCompanyCashTransferSlip.rejected, (state, action) => {
        state.rejectStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(cancelCompanyCashTransferSlip.pending, (state) => {
        state.cancelStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(cancelCompanyCashTransferSlip.fulfilled, (state, action) => {
        state.cancelStatus = API_STATUS.SUCCESS;
        replaceSlipInList(state, extractData(action.payload));
        state.message = action.payload?.message || "Transfer slip cancelled";
      })
      .addCase(cancelCompanyCashTransferSlip.rejected, (state, action) => {
        state.cancelStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(fetchCompanyCashInTransit.pending, (state) => {
        state.inTransitStatus = API_STATUS.LOADING;
      })
      .addCase(fetchCompanyCashInTransit.fulfilled, (state, action) => {
        state.inTransitStatus = API_STATUS.SUCCESS;
        const data = extractData(action.payload) || {};
        state.cashInTransit = Array.isArray(data.cashInTransit) ? data.cashInTransit : [];
        state.totalInTransit = Number(data.totalInTransit) || 0;
      })
      .addCase(fetchCompanyCashInTransit.rejected, (state, action) => {
        state.inTransitStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(fetchPendingOutgoingToCompany.pending, (state) => {
        state.pendingOutgoingStatus = API_STATUS.LOADING;
      })
      .addCase(fetchPendingOutgoingToCompany.fulfilled, (state, action) => {
        state.pendingOutgoingStatus = API_STATUS.SUCCESS;
        const data = extractData(action.payload) || {};
        state.pendingOutgoing = {
          count: Number(data.count) || 0,
          totalAmount: Number(data.totalAmount) || 0,
          slips: Array.isArray(data.slips) ? data.slips : [],
        };
      })
      .addCase(fetchPendingOutgoingToCompany.rejected, (state) => {
        state.pendingOutgoingStatus = API_STATUS.ERROR;
      });
  },
});

export const {
  clearCompanyCashTransferError,
  clearCurrentCompanyCashTransferSlip,
} = companyCashTransferSlipSlice.actions;

export default companyCashTransferSlipSlice.reducer;
