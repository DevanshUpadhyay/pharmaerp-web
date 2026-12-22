import { apiClient, ENDPOINTS } from "@/services";

const cashTransferSlipService = {
  createCashTransferSlip: async (payload) => {
    const response = await apiClient.post(ENDPOINTS.CASH_TRANSFER_SLIP.CREATE, payload);
    return response.data;
  },

  getCashTransferSlips: async (params = {}) => {
    const response = await apiClient.get(ENDPOINTS.CASH_TRANSFER_SLIP.LIST, { params });
    return response.data;
  },

  getCashTransferSlipById: async (slipId) => {
    const response = await apiClient.get(ENDPOINTS.CASH_TRANSFER_SLIP.BY_ID(slipId));
    return response.data;
  },

  confirmCashTransferReceipt: async (slipId, payload = {}) => {
    const response = await apiClient.post(
      ENDPOINTS.CASH_TRANSFER_SLIP.CONFIRM_RECEIPT(slipId),
      payload,
    );
    return response.data;
  },

  rejectCashTransferSlip: async (slipId, payload = {}) => {
    const response = await apiClient.post(
      ENDPOINTS.CASH_TRANSFER_SLIP.REJECT(slipId),
      payload,
    );
    return response.data;
  },

  cancelCashTransferSlip: async (slipId, payload = {}) => {
    const response = await apiClient.post(
      ENDPOINTS.CASH_TRANSFER_SLIP.CANCEL(slipId),
      payload,
    );
    return response.data;
  },

  getCashInTransit: async (params = {}) => {
    const response = await apiClient.get(
      ENDPOINTS.CASH_TRANSFER_SLIP.CASH_IN_TRANSIT,
      { params },
    );
    return response.data;
  },

  getPendingIncoming: async (params = {}) => {
    const response = await apiClient.get(
      ENDPOINTS.CASH_TRANSFER_SLIP.PENDING_INCOMING,
      { params },
    );
    return response.data;
  },
};

export default cashTransferSlipService;
