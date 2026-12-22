import { createSlice } from "@reduxjs/toolkit";

import { API_STATUS } from "@/constants";

import {
  createCashTransferSlip,
  getCashTransferSlips,
  getCashTransferSlipById,
  confirmCashTransferReceipt,
  rejectCashTransferSlip,
  cancelCashTransferSlip,
  getCashTransferInTransit,
  getPendingIncomingCashSlips,
} from "./cashTransferSlipThunk";

const EMPTY_SUMMARY = {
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
};

const initialState = {
  cashTransferSlips: [],
  total: 0,
  page: 1,
  limit: 30,
  summary: EMPTY_SUMMARY,

  currentCashTransferSlip: null,
  managedCashTransferSlip: null,

  cashInTransit: [],
  totalInTransit: 0,

  pendingIncoming: {
    count: 0,
    totalAmount: 0,
    slips: [],
  },

  status: API_STATUS.IDLE,
  error: null,
  message: null,

  createStatus: API_STATUS.IDLE,
  getListStatus: API_STATUS.IDLE,
  getByIdStatus: API_STATUS.IDLE,
  confirmReceiptStatus: API_STATUS.IDLE,
  rejectStatus: API_STATUS.IDLE,
  cancelStatus: API_STATUS.IDLE,
  getCashInTransitStatus: API_STATUS.IDLE,
  getPendingIncomingStatus: API_STATUS.IDLE,
};

const syncSettledSlip = (state, updatedSlip) => {
  if (!updatedSlip?._id) return;

  state.cashTransferSlips = state.cashTransferSlips.map((slip) =>
    slip?._id === updatedSlip._id ? updatedSlip : slip,
  );

  if (state.managedCashTransferSlip?._id === updatedSlip._id) {
    state.managedCashTransferSlip = updatedSlip;
  }

  if (state.currentCashTransferSlip?._id === updatedSlip._id) {
    state.currentCashTransferSlip = updatedSlip;
  }

  const nextTransit = state.cashInTransit.filter(
    (slip) => slip?._id !== updatedSlip._id,
  );
  if (nextTransit.length !== state.cashInTransit.length) {
    state.cashInTransit = nextTransit;
    state.totalInTransit = nextTransit.reduce(
      (sum, item) => sum + Number(item?.amount || 0),
      0,
    );
  }

  const nextPendingSlips = (state.pendingIncoming?.slips || []).filter(
    (slip) => slip?._id !== updatedSlip._id,
  );
  if (nextPendingSlips.length !== (state.pendingIncoming?.slips || []).length) {
    state.pendingIncoming = {
      count: nextPendingSlips.length,
      totalAmount: nextPendingSlips.reduce(
        (sum, item) => sum + Number(item?.amount || 0),
        0,
      ),
      slips: nextPendingSlips,
    };
  }
};

const cashTransferSlipSlice = createSlice({
  name: "cashTransferSlip",
  initialState,
  reducers: {
    clearCashTransferSlipError(state) {
      state.error = null;
    },
    clearCashTransferSlipMessage(state) {
      state.message = null;
    },
    setCurrentCashTransferSlip(state, action) {
      state.currentCashTransferSlip = action.payload || null;
    },
    clearCurrentCashTransferSlip(state) {
      state.currentCashTransferSlip = null;
    },
    clearCashTransferSlips(state) {
      state.cashTransferSlips = [];
      state.total = 0;
      state.page = 1;
      state.summary = EMPTY_SUMMARY;
      state.getListStatus = API_STATUS.IDLE;
    },
    clearManagedCashTransferSlip(state) {
      state.managedCashTransferSlip = null;
      state.getByIdStatus = API_STATUS.IDLE;
    },
  },
  extraReducers: (builder) => {
    builder
      // CREATE
      .addCase(createCashTransferSlip.pending, (state) => {
        state.createStatus = API_STATUS.LOADING;
        state.status = API_STATUS.LOADING;
        state.error = null;
        state.message = null;
      })
      .addCase(createCashTransferSlip.fulfilled, (state, action) => {
        state.createStatus = API_STATUS.SUCCESS;
        state.status = API_STATUS.SUCCESS;
        const created = action.payload;
        if (created?._id) {
          const exists = state.cashTransferSlips.some((s) => s?._id === created._id);
          if (!exists) {
            state.cashTransferSlips = [created, ...state.cashTransferSlips];
            state.total += 1;
          }
          state.currentCashTransferSlip = created;
        }
        state.message = "Cash transfer slip created and cash frozen in transit";
      })
      .addCase(createCashTransferSlip.rejected, (state, action) => {
        state.createStatus = API_STATUS.ERROR;
        state.status = API_STATUS.ERROR;
        state.error = action.payload || "Failed to create cash transfer slip";
      })

      // LIST
      .addCase(getCashTransferSlips.pending, (state) => {
        state.getListStatus = API_STATUS.LOADING;
        state.status = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(getCashTransferSlips.fulfilled, (state, action) => {
        state.getListStatus = API_STATUS.SUCCESS;
        state.status = API_STATUS.SUCCESS;
        const payload = action.payload || {};
        const incoming = Array.isArray(payload.cashTransferSlips)
          ? payload.cashTransferSlips
          : [];
        const requestedPage = Number(action.meta.arg?.page || payload.page || 1);

        if (requestedPage > 1 && action.meta.arg?.append !== false) {
          const seen = new Set(state.cashTransferSlips.map((s) => s?._id));
          const appended = incoming.filter((s) => s?._id && !seen.has(s._id));
          state.cashTransferSlips = [...state.cashTransferSlips, ...appended];
        } else {
          state.cashTransferSlips = incoming;
        }

        state.total = Number(payload.total ?? state.cashTransferSlips.length);
        state.page = requestedPage;
        state.limit = Number(payload.limit ?? 30);
        if (payload.summary) {
          state.summary = { ...EMPTY_SUMMARY, ...payload.summary };
        }
      })
      .addCase(getCashTransferSlips.rejected, (state, action) => {
        state.getListStatus = API_STATUS.ERROR;
        state.status = API_STATUS.ERROR;
        state.error = action.payload || "Failed to fetch cash transfer slips";
      })

      // BY ID
      .addCase(getCashTransferSlipById.pending, (state) => {
        state.getByIdStatus = API_STATUS.LOADING;
        state.status = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(getCashTransferSlipById.fulfilled, (state, action) => {
        state.getByIdStatus = API_STATUS.SUCCESS;
        state.status = API_STATUS.SUCCESS;
        state.managedCashTransferSlip = action.payload || null;
      })
      .addCase(getCashTransferSlipById.rejected, (state, action) => {
        state.getByIdStatus = API_STATUS.ERROR;
        state.status = API_STATUS.ERROR;
        state.error = action.payload || "Failed to fetch cash transfer slip";
      })

      // CONFIRM RECEIPT
      .addCase(confirmCashTransferReceipt.pending, (state) => {
        state.confirmReceiptStatus = API_STATUS.LOADING;
        state.error = null;
        state.message = null;
      })
      .addCase(confirmCashTransferReceipt.fulfilled, (state, action) => {
        state.confirmReceiptStatus = API_STATUS.SUCCESS;
        syncSettledSlip(state, action.payload);
        state.message = "Cash transfer received into open shift running drawer";
      })
      .addCase(confirmCashTransferReceipt.rejected, (state, action) => {
        state.confirmReceiptStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to confirm cash receipt";
      })

      // REJECT
      .addCase(rejectCashTransferSlip.pending, (state) => {
        state.rejectStatus = API_STATUS.LOADING;
        state.error = null;
        state.message = null;
      })
      .addCase(rejectCashTransferSlip.fulfilled, (state, action) => {
        state.rejectStatus = API_STATUS.SUCCESS;
        syncSettledSlip(state, action.payload);
        state.message = "Cash transfer slip rejected and returned to sender vault";
      })
      .addCase(rejectCashTransferSlip.rejected, (state, action) => {
        state.rejectStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to reject cash transfer slip";
      })

      // CANCEL
      .addCase(cancelCashTransferSlip.pending, (state) => {
        state.cancelStatus = API_STATUS.LOADING;
        state.error = null;
        state.message = null;
      })
      .addCase(cancelCashTransferSlip.fulfilled, (state, action) => {
        state.cancelStatus = API_STATUS.SUCCESS;
        syncSettledSlip(state, action.payload);
        state.message = "Cash transfer slip cancelled and cash restored to vault";
      })
      .addCase(cancelCashTransferSlip.rejected, (state, action) => {
        state.cancelStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to cancel cash transfer slip";
      })

      // CASH IN TRANSIT
      .addCase(getCashTransferInTransit.pending, (state) => {
        state.getCashInTransitStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(getCashTransferInTransit.fulfilled, (state, action) => {
        state.getCashInTransitStatus = API_STATUS.SUCCESS;
        const payload = action.payload || {};
        state.cashInTransit = Array.isArray(payload.cashInTransit)
          ? payload.cashInTransit
          : [];
        state.totalInTransit = Number(payload.totalInTransit ?? 0);
      })
      .addCase(getCashTransferInTransit.rejected, (state, action) => {
        state.getCashInTransitStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to fetch cash in transit";
      })

      // PENDING INCOMING
      .addCase(getPendingIncomingCashSlips.pending, (state) => {
        state.getPendingIncomingStatus = API_STATUS.LOADING;
      })
      .addCase(getPendingIncomingCashSlips.fulfilled, (state, action) => {
        state.getPendingIncomingStatus = API_STATUS.SUCCESS;
        const payload = action.payload || {};
        const slips = Array.isArray(payload.slips) ? payload.slips : [];
        state.pendingIncoming = {
          count: Number(payload.count ?? slips.length),
          totalAmount: Number(payload.totalAmount ?? 0),
          slips,
        };
      })
      .addCase(getPendingIncomingCashSlips.rejected, (state, action) => {
        state.getPendingIncomingStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to fetch incoming cash slips";
      });
  },
});

export const {
  clearCashTransferSlipError,
  clearCashTransferSlipMessage,
  setCurrentCashTransferSlip,
  clearCurrentCashTransferSlip,
  clearCashTransferSlips,
  clearManagedCashTransferSlip,
} = cashTransferSlipSlice.actions;

export default cashTransferSlipSlice.reducer;
