import { apiClient, ENDPOINTS } from "@/services";

const expenseService = {
  getPaymentSources(params = {}) {
    return apiClient.get(ENDPOINTS.EXPENSE.PAYMENT_SOURCES, { params });
  },

  getCategories(params = {}) {
    return apiClient.get(ENDPOINTS.EXPENSE.CATEGORIES, { params });
  },

  createCategory(payload) {
    return apiClient.post(ENDPOINTS.EXPENSE.CATEGORIES, payload);
  },

  updateCategory(categoryId, payload) {
    return apiClient.patch(ENDPOINTS.EXPENSE.CATEGORY_BY_ID(categoryId), payload);
  },

  deleteCategory(categoryId) {
    return apiClient.delete(ENDPOINTS.EXPENSE.CATEGORY_BY_ID(categoryId));
  },

  getExpenses(params = {}) {
    return apiClient.get(ENDPOINTS.EXPENSE.LIST, { params });
  },

  getExpenseById(expenseId) {
    return apiClient.get(ENDPOINTS.EXPENSE.BY_ID(expenseId));
  },

  createExpense(payload) {
    return apiClient.post(ENDPOINTS.EXPENSE.CREATE, payload);
  },

  updateExpense(expenseId, payload) {
    return apiClient.patch(ENDPOINTS.EXPENSE.BY_ID(expenseId), payload);
  },

  postExpense(expenseId, payload = {}) {
    return apiClient.post(ENDPOINTS.EXPENSE.POST(expenseId), payload);
  },

  payExpense(expenseId, payload) {
    return apiClient.post(ENDPOINTS.EXPENSE.PAY(expenseId), payload);
  },

  cancelExpense(expenseId, payload) {
    return apiClient.post(ENDPOINTS.EXPENSE.CANCEL(expenseId), payload);
  },

  deleteDraftExpense(expenseId) {
    return apiClient.delete(ENDPOINTS.EXPENSE.BY_ID(expenseId));
  },

  getExpenseLedger(params = {}) {
    return apiClient.get(ENDPOINTS.EXPENSE.LEDGER, { params });
  },
};

export default expenseService;
