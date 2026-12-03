import { createSlice } from "@reduxjs/toolkit";

import { API_STATUS } from "@/constants";

import {
  getLedger,
  recalculateLedger,
  getLedgerPyramidTypes,
  getLedgerPyramidGroups,
  getLedgerPyramidGroupAccounts,
  getAllLedgerAccounts,
} from "./ledgerThunk";
import {
  createInitialPyramidSliceState,
  applyPyramidTypesPending,
  applyPyramidTypesFulfilled,
  applyPyramidTypesRejected,
  applyPyramidGroupsPending,
  applyPyramidGroupsFulfilled,
  applyPyramidGroupsRejected,
  applyPyramidGroupAccountsPending,
  applyPyramidGroupAccountsFulfilled,
  applyPyramidGroupAccountsRejected,
  applyLedgerPending,
  applyLedgerFulfilled,
  applyLedgerRejected,
  applyAllAccountsPending,
  applyAllAccountsFulfilled,
  applyAllAccountsRejected,
  resetPyramidGroupsState,
  resetPyramidGroupAccountsState,
  resetLedgerEntriesState,
  resetAllAccountsState,
} from "./ledgerPyramidState";

const initialState = createInitialPyramidSliceState();

const ledgerSlice = createSlice({
  name: "ledger",

  initialState,

  reducers: {
    clearLedgerError(state) {
      state.error = null;
    },

    clearLedgerMessage(state) {
      state.message = null;
    },

    clearLedgerEntries(state) {
      resetLedgerEntriesState(state);
    },

    clearPyramidGroups(state) {
      resetPyramidGroupsState(state);
    },

    clearPyramidGroupAccounts(state) {
      resetPyramidGroupAccountsState(state);
    },

    clearAllLedgerAccounts(state) {
      resetAllAccountsState(state);
    },
  },

  extraReducers: (builder) => {
    builder
      // TIER 1: ACCOUNT TYPES
      .addCase(getLedgerPyramidTypes.pending, (state, action) => {
        applyPyramidTypesPending(state, action.meta.requestId);
      })
      .addCase(getLedgerPyramidTypes.fulfilled, (state, action) => {
        applyPyramidTypesFulfilled(state, action.payload, action.meta.requestId);
      })
      .addCase(getLedgerPyramidTypes.rejected, (state, action) => {
        applyPyramidTypesRejected(state, action.payload, action.meta.requestId);
      })

      // TIER 2: GROUPS BY NATURE
      .addCase(getLedgerPyramidGroups.pending, (state, action) => {
        applyPyramidGroupsPending(state, action.meta.arg, action.meta.requestId);
      })
      .addCase(getLedgerPyramidGroups.fulfilled, (state, action) => {
        applyPyramidGroupsFulfilled(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })
      .addCase(getLedgerPyramidGroups.rejected, (state, action) => {
        applyPyramidGroupsRejected(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })

      // TIER 3: GROUP ACCOUNTS + BALANCES
      .addCase(getLedgerPyramidGroupAccounts.pending, (state, action) => {
        applyPyramidGroupAccountsPending(state, action.meta.arg, action.meta.requestId);
      })
      .addCase(getLedgerPyramidGroupAccounts.fulfilled, (state, action) => {
        applyPyramidGroupAccountsFulfilled(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })
      .addCase(getLedgerPyramidGroupAccounts.rejected, (state, action) => {
        applyPyramidGroupAccountsRejected(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })

      // TIER 4: ACCOUNT LEDGER ENTRIES
      .addCase(getLedger.pending, (state, action) => {
        applyLedgerPending(state, action.meta.arg, action.meta.requestId);
      })
      .addCase(getLedger.fulfilled, (state, action) => {
        applyLedgerFulfilled(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })
      .addCase(getLedger.rejected, (state, action) => {
        applyLedgerRejected(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })

      // FLAT DIRECTORY: ALL LEDGER ACCOUNTS
      .addCase(getAllLedgerAccounts.pending, (state, action) => {
        applyAllAccountsPending(state, action.meta.arg, action.meta.requestId);
      })
      .addCase(getAllLedgerAccounts.fulfilled, (state, action) => {
        applyAllAccountsFulfilled(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })
      .addCase(getAllLedgerAccounts.rejected, (state, action) => {
        applyAllAccountsRejected(
          state,
          action.payload,
          action.meta.arg,
          action.meta.requestId,
        );
      })

      // RECALCULATE LEDGER
      .addCase(recalculateLedger.pending, (state) => {
        state.recalculateLedgerStatus = API_STATUS.LOADING;
        state.error = null;
        state.message = null;
      })
      .addCase(recalculateLedger.fulfilled, (state) => {
        state.recalculateLedgerStatus = API_STATUS.SUCCESS;
        state.message = "Ledger recalculated successfully";
      })
      .addCase(recalculateLedger.rejected, (state, action) => {
        state.recalculateLedgerStatus = API_STATUS.ERROR;
        state.error = action.payload || "Ledger recalculation failed";
      });
  },
});

export const {
  clearLedgerError,
  clearLedgerMessage,
  clearLedgerEntries,
  clearPyramidGroups,
  clearPyramidGroupAccounts,
  clearAllLedgerAccounts,
} = ledgerSlice.actions;

export default ledgerSlice.reducer;
