import { apiClient, ENDPOINTS } from "@/services";

const ledgerService = {
  getLedger(params = {}) {
    return apiClient.get(ENDPOINTS.LEDGER.LIST, {
      params,
    });
  },

  recalculateLedger(payload) {
    return apiClient.post(ENDPOINTS.LEDGER.RECALCULATE, payload);
  },

  getPyramidTypes(params = {}) {
    return apiClient.get(ENDPOINTS.LEDGER.PYRAMID_TYPES, {
      params,
    });
  },

  getPyramidGroupsByNature(nature, params = {}) {
    return apiClient.get(ENDPOINTS.LEDGER.PYRAMID_TYPE_GROUPS(nature), {
      params,
    });
  },

  getPyramidGroupAccounts(accountGroupId, params = {}) {
    return apiClient.get(ENDPOINTS.LEDGER.PYRAMID_GROUP_ACCOUNTS(accountGroupId), {
      params,
    });
  },
};

export default ledgerService;
