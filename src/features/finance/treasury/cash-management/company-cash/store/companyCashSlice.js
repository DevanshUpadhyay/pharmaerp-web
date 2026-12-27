import { createSlice } from "@reduxjs/toolkit";
import { API_STATUS } from "@/constants";
import {
  fetchCompanyCashOverview,
  initializeCompanyCash,
  depositCompanyCash,
  withdrawCompanyCash,
  fetchCompanyCashTransactions,
  fetchCompanyCashTransactionById,
} from "./companyCashThunk";

const initialState = {
  overview: {
    isInitialized: false,
    companyCash: null,
    liquiditySummary: {
      companyCashTotal: 0,
      branchesRunningTotal: 0,
      branchesFrozenTotal: 0,
      branchesCombinedTotal: 0,
      bankSlipInTransitTotal: 0,
      bankSlipInTransitCount: 0,
      branchTransferInTransitTotal: 0,
      branchTransferInTransitCount: 0,
      companyTransferInTransitTotal: 0,
      companyTransferInTransitCount: 0,
      totalInTransit: 0,
      grandTotalCash: 0,
    },
    branchBreakdown: [],
  },
  transactions: [],
  txTotal: 0,
  txPage: 1,
  txLimit: 25,
  txHasMore: false,
  txSummary: {
    totalCredits: 0,
    totalDebits: 0,
    netFlow: 0,
    txCount: 0,
  },
  currentTransaction: null,
  fetchStatus: API_STATUS.IDLE,
  initializeStatus: API_STATUS.IDLE,
  depositStatus: API_STATUS.IDLE,
  withdrawStatus: API_STATUS.IDLE,
  txListStatus: API_STATUS.IDLE,
  txDetailStatus: API_STATUS.IDLE,
  error: null,
  message: null,
};

const extractData = (payload) => payload?.data ?? payload;

const companyCashSlice = createSlice({
  name: "companyCash",
  initialState,
  reducers: {
    clearCompanyCashError(state) {
      state.error = null;
      state.message = null;
    },
    clearCurrentCompanyCashTransaction(state) {
      state.currentTransaction = null;
      state.txDetailStatus = API_STATUS.IDLE;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCompanyCashOverview.pending, (state) => {
        state.fetchStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchCompanyCashOverview.fulfilled, (state, action) => {
        state.fetchStatus = API_STATUS.SUCCESS;
        const data = extractData(action.payload);
        if (data) state.overview = data;
      })
      .addCase(fetchCompanyCashOverview.rejected, (state, action) => {
        state.fetchStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(initializeCompanyCash.pending, (state) => {
        state.initializeStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(initializeCompanyCash.fulfilled, (state, action) => {
        state.initializeStatus = API_STATUS.SUCCESS;
        const data = extractData(action.payload);
        if (data) state.overview = data;
        state.message = action.payload?.message || "Company cash initialized";
      })
      .addCase(initializeCompanyCash.rejected, (state, action) => {
        state.initializeStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(depositCompanyCash.pending, (state) => {
        state.depositStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(depositCompanyCash.fulfilled, (state, action) => {
        state.depositStatus = API_STATUS.SUCCESS;
        const data = extractData(action.payload);
        if (data?.overview) state.overview = data.overview;
        state.message = action.payload?.message || "Cash deposited";
      })
      .addCase(depositCompanyCash.rejected, (state, action) => {
        state.depositStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(withdrawCompanyCash.pending, (state) => {
        state.withdrawStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(withdrawCompanyCash.fulfilled, (state, action) => {
        state.withdrawStatus = API_STATUS.SUCCESS;
        const data = extractData(action.payload);
        if (data?.overview) state.overview = data.overview;
        state.message = action.payload?.message || "Cash withdrawn";
      })
      .addCase(withdrawCompanyCash.rejected, (state, action) => {
        state.withdrawStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(fetchCompanyCashTransactions.pending, (state) => {
        state.txListStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchCompanyCashTransactions.fulfilled, (state, action) => {
        state.txListStatus = API_STATUS.SUCCESS;
        const { res, append } = action.payload || {};
        const data = extractData(res) || {};
        const rows = Array.isArray(data.transactions) ? data.transactions : [];
        if (append) {
          const seen = new Set(state.transactions.map((t) => String(t._id)));
          state.transactions = [
            ...state.transactions,
            ...rows.filter((t) => !seen.has(String(t._id))),
          ];
        } else {
          state.transactions = rows;
        }
        state.txTotal = Number(data.total) || 0;
        state.txPage = Number(data.page) || 1;
        state.txLimit = Number(data.limit) || 25;
        state.txHasMore = Boolean(data.hasMore);
        if (data.summary) state.txSummary = data.summary;
      })
      .addCase(fetchCompanyCashTransactions.rejected, (state, action) => {
        state.txListStatus = API_STATUS.ERROR;
        state.error = action.payload;
      })
      .addCase(fetchCompanyCashTransactionById.pending, (state) => {
        state.txDetailStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchCompanyCashTransactionById.fulfilled, (state, action) => {
        state.txDetailStatus = API_STATUS.SUCCESS;
        state.currentTransaction = extractData(action.payload) || null;
      })
      .addCase(fetchCompanyCashTransactionById.rejected, (state, action) => {
        state.txDetailStatus = API_STATUS.ERROR;
        state.error = action.payload;
      });
  },
});

export const { clearCompanyCashError, clearCurrentCompanyCashTransaction } =
  companyCashSlice.actions;

export default companyCashSlice.reducer;
