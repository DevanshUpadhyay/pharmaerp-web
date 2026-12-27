import { apiClient, ENDPOINTS } from "@/services";

const companyCashTransferSlipService = {
  createSlip: async (payload) => {
    const response = await apiClient.post(ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.CREATE, payload);
    return response.data;
  },

  getSlips: async (params = {}) => {
    const response = await apiClient.get(ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.LIST, { params });
    return response.data;
  },

  getSlipById: async (slipId) => {
    const response = await apiClient.get(ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.BY_ID(slipId));
    return response.data;
  },

  confirmReceipt: async (slipId, payload = {}) => {
    const response = await apiClient.post(
      ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.CONFIRM_RECEIPT(slipId),
      payload,
    );
    return response.data;
  },

  rejectSlip: async (slipId, payload = {}) => {
    const response = await apiClient.post(
      ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.REJECT(slipId),
      payload,
    );
    return response.data;
  },

  cancelSlip: async (slipId, payload = {}) => {
    const response = await apiClient.post(
      ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.CANCEL(slipId),
      payload,
    );
    return response.data;
  },

  getCashInTransit: async (params = {}) => {
    const response = await apiClient.get(
      ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.CASH_IN_TRANSIT,
      { params },
    );
    return response.data;
  },

  getPendingOutgoing: async (params = {}) => {
    const response = await apiClient.get(
      ENDPOINTS.COMPANY_CASH_TRANSFER_SLIP.PENDING_OUTGOING,
      { params },
    );
    return response.data;
  },
};

export default companyCashTransferSlipService;
