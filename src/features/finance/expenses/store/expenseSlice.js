import { createSlice } from "@reduxjs/toolkit";
import { API_STATUS } from "@/constants";
import {
  fetchExpensePaymentSources,
  fetchExpenseCategories,
  createExpenseCategory,
  updateExpenseCategory,
  deleteExpenseCategory,
  fetchExpenses,
  fetchExpenseById,
  createExpense,
  updateExpense,
  postExpense,
  payExpense,
  cancelExpense,
  deleteDraftExpense,
  fetchExpenseLedger,
} from "./expenseThunk";

export const mergeUniqueById = (existing = [], incoming = [], replace = false) => {
  if (replace) return Array.isArray(incoming) ? [...incoming] : [];
  const seen = new Set();
  const merged = [];
  for (const item of [...(existing || []), ...(incoming || [])]) {
    const key = String(item?._id || item?.id || "");
    if (!key) {
      merged.push(item);
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
};

const initialSummary = {
  count: 0,
  totalAmount: 0,
  taxableAmount: 0,
  gstAmount: 0,
  paidAmount: 0,
  dueAmount: 0,
  cashPaid: 0,
  bankPaid: 0,
  draftCount: 0,
  unpaidCount: 0,
  partialCount: 0,
};

const initialLedgerSummary = {
  totalDebit: 0,
  totalCredit: 0,
  netExpense: 0,
  entryCount: 0,
  byCategory: [],
};

const initialState = {
  expenses: [],
  totalExpenses: 0,
  page: 1,
  hasMore: false,
  summary: initialSummary,

  currentExpense: null,

  categories: [],
  totalCategories: 0,
  categoriesPage: 1,
  categoriesHasMore: false,

  paymentSources: null,

  ledgerEntries: [],
  ledgerTotal: 0,
  ledgerPage: 1,
  ledgerHasMore: false,
  ledgerSummary: initialLedgerSummary,
  ledgerAccounts: [],

  listStatus: API_STATUS.IDLE,
  detailStatus: API_STATUS.IDLE,
  mutateStatus: API_STATUS.IDLE,
  categoriesStatus: API_STATUS.IDLE,
  paymentSourcesStatus: API_STATUS.IDLE,
  ledgerStatus: API_STATUS.IDLE,

  error: null,
  mutateError: null,
};

const upsertExpenseInList = (list = [], updated) => {
  if (!updated?._id) return list;
  const idx = list.findIndex((item) => String(item._id) === String(updated._id));
  if (idx >= 0) {
    const copy = [...list];
    copy[idx] = updated;
    return copy;
  }
  return [updated, ...list];
};

const expenseSlice = createSlice({
  name: "expense",
  initialState,
  reducers: {
    clearExpenseError(state) {
      state.error = null;
      state.mutateError = null;
    },
    clearCurrentExpense(state) {
      state.currentExpense = null;
      state.detailStatus = API_STATUS.IDLE;
    },
    resetExpenseList(state) {
      state.expenses = [];
      state.totalExpenses = 0;
      state.page = 1;
      state.hasMore = false;
      state.listStatus = API_STATUS.IDLE;
    },
    resetExpenseMutateStatus(state) {
      state.mutateStatus = API_STATUS.IDLE;
      state.mutateError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Payment Sources
      .addCase(fetchExpensePaymentSources.pending, (state) => {
        state.paymentSourcesStatus = API_STATUS.LOADING;
      })
      .addCase(fetchExpensePaymentSources.fulfilled, (state, action) => {
        state.paymentSourcesStatus = API_STATUS.SUCCESS;
        state.paymentSources = action.payload;
      })
      .addCase(fetchExpensePaymentSources.rejected, (state, action) => {
        state.paymentSourcesStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to load payment sources";
      })

      // Categories
      .addCase(fetchExpenseCategories.pending, (state) => {
        state.categoriesStatus = API_STATUS.LOADING;
      })
      .addCase(fetchExpenseCategories.fulfilled, (state, action) => {
        const { data, page, all } = action.payload;
        const incoming = data?.categories || [];
        state.categoriesStatus = API_STATUS.SUCCESS;
        state.categories = mergeUniqueById(state.categories, incoming, page <= 1 || all);
        state.totalCategories = data?.total ?? state.categories.length;
        state.categoriesPage = data?.page ?? page;
        state.categoriesHasMore = all ? false : Boolean(data?.hasMore);
      })
      .addCase(fetchExpenseCategories.rejected, (state, action) => {
        state.categoriesStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to load expense categories";
      })

      .addCase(createExpenseCategory.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(createExpenseCategory.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.categories = mergeUniqueById([action.payload], state.categories, false);
          state.totalCategories += 1;
        }
      })
      .addCase(createExpenseCategory.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to create category";
      })

      .addCase(updateExpenseCategory.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(updateExpenseCategory.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload?._id) {
          state.categories = state.categories.map((c) =>
            String(c._id) === String(action.payload._id) ? action.payload : c
          );
        }
      })
      .addCase(updateExpenseCategory.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to update category";
      })

      .addCase(deleteExpenseCategory.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(deleteExpenseCategory.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        state.categories = state.categories.filter(
          (c) => String(c._id) !== String(action.payload)
        );
        state.totalCategories = Math.max(0, state.totalCategories - 1);
      })
      .addCase(deleteExpenseCategory.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to delete category";
      })

      // Expenses List (Infinite Scroll w/ dedup)
      .addCase(fetchExpenses.pending, (state) => {
        state.listStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchExpenses.fulfilled, (state, action) => {
        const { data, page } = action.payload;
        const incoming = data?.expenses || [];
        state.listStatus = API_STATUS.SUCCESS;
        state.expenses = mergeUniqueById(state.expenses, incoming, page <= 1);
        state.totalExpenses = data?.total ?? state.expenses.length;
        state.page = data?.page ?? page;
        state.hasMore = Boolean(data?.hasMore);
        if (data?.summary) {
          state.summary = { ...initialSummary, ...data.summary };
        }
      })
      .addCase(fetchExpenses.rejected, (state, action) => {
        state.listStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to load expenses";
      })

      // Detail
      .addCase(fetchExpenseById.pending, (state) => {
        state.detailStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchExpenseById.fulfilled, (state, action) => {
        state.detailStatus = API_STATUS.SUCCESS;
        state.currentExpense = action.payload;
      })
      .addCase(fetchExpenseById.rejected, (state, action) => {
        state.detailStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to load expense details";
      })

      // Create / Update / Post / Pay / Cancel
      .addCase(createExpense.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(createExpense.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.currentExpense = action.payload;
          state.expenses = upsertExpenseInList(state.expenses, action.payload);
        }
      })
      .addCase(createExpense.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to create expense";
      })

      .addCase(updateExpense.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(updateExpense.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.currentExpense = action.payload;
          state.expenses = upsertExpenseInList(state.expenses, action.payload);
        }
      })
      .addCase(updateExpense.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to update expense";
      })

      .addCase(postExpense.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(postExpense.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.currentExpense = action.payload;
          state.expenses = upsertExpenseInList(state.expenses, action.payload);
        }
      })
      .addCase(postExpense.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to post expense";
      })

      .addCase(payExpense.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(payExpense.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.currentExpense = action.payload;
          state.expenses = upsertExpenseInList(state.expenses, action.payload);
        }
      })
      .addCase(payExpense.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to record payment";
      })

      .addCase(cancelExpense.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(cancelExpense.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        if (action.payload) {
          state.currentExpense = action.payload;
          state.expenses = upsertExpenseInList(state.expenses, action.payload);
        }
      })
      .addCase(cancelExpense.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to cancel expense";
      })

      .addCase(deleteDraftExpense.pending, (state) => {
        state.mutateStatus = API_STATUS.LOADING;
        state.mutateError = null;
      })
      .addCase(deleteDraftExpense.fulfilled, (state, action) => {
        state.mutateStatus = API_STATUS.SUCCESS;
        state.expenses = state.expenses.filter(
          (e) => String(e._id) !== String(action.payload)
        );
        state.totalExpenses = Math.max(0, state.totalExpenses - 1);
      })
      .addCase(deleteDraftExpense.rejected, (state, action) => {
        state.mutateStatus = API_STATUS.ERROR;
        state.mutateError = action.payload || "Failed to delete draft expense";
      })

      // Expense Ledger (Infinite Scroll w/ dedup)
      .addCase(fetchExpenseLedger.pending, (state) => {
        state.ledgerStatus = API_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchExpenseLedger.fulfilled, (state, action) => {
        const { data, page } = action.payload;
        const incoming = data?.entries || [];
        state.ledgerStatus = API_STATUS.SUCCESS;
        state.ledgerEntries = mergeUniqueById(state.ledgerEntries, incoming, page <= 1);
        state.ledgerTotal = data?.total ?? state.ledgerEntries.length;
        state.ledgerPage = data?.page ?? page;
        state.ledgerHasMore = Boolean(data?.hasMore);
        if (data?.summary) {
          state.ledgerSummary = { ...initialLedgerSummary, ...data.summary };
        }
        if (Array.isArray(data?.accounts)) {
          state.ledgerAccounts = data.accounts;
        }
      })
      .addCase(fetchExpenseLedger.rejected, (state, action) => {
        state.ledgerStatus = API_STATUS.ERROR;
        state.error = action.payload || "Failed to load expense ledger";
      });
  },
});

export const {
  clearExpenseError,
  clearCurrentExpense,
  resetExpenseList,
  resetExpenseMutateStatus,
} = expenseSlice.actions;

export default expenseSlice.reducer;
