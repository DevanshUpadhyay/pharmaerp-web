import { apiClient, ENDPOINTS } from "@/services";

const splitCompanyQuery = (payload = {}) => {
  if (!payload || typeof payload !== "object") {
    return { body: payload, config: undefined };
  }
  const { companyId, ...body } = payload;
  return {
    body,
    config: companyId ? { params: { companyId } } : undefined,
  };
};

const companyCashService = {
  getOverview: async (params = {}) => {
    const response = await apiClient.get(ENDPOINTS.COMPANY_CASH.OVERVIEW, { params });
    return response.data;
  },

  initialize: async (payload) => {
    const { body, config } = splitCompanyQuery(payload);
    const response = await apiClient.post(ENDPOINTS.COMPANY_CASH.INITIALIZE, body, config);
    return response.data;
  },

  deposit: async (payload) => {
    const { body, config } = splitCompanyQuery(payload);
    const response = await apiClient.post(ENDPOINTS.COMPANY_CASH.DEPOSIT, body, config);
    return response.data;
  },

  withdraw: async (payload) => {
    const { body, config } = splitCompanyQuery(payload);
    const response = await apiClient.post(ENDPOINTS.COMPANY_CASH.WITHDRAW, body, config);
    return response.data;
  },

  getTransactions: async (params = {}) => {
    const response = await apiClient.get(ENDPOINTS.COMPANY_CASH.TRANSACTIONS, { params });
    return response.data;
  },

  getTransactionById: async (txId) => {
    const response = await apiClient.get(ENDPOINTS.COMPANY_CASH.TRANSACTION_BY_ID(txId));
    return response.data;
  },
};

export default companyCashService;
