import { apiClient, ENDPOINTS } from "@/services";

const purchaseReturnService = {
  createPurchaseReturn(payload) {
    return apiClient.post(ENDPOINTS.PURCHASE_RETURN.CREATE, payload);
  },

  getPurchaseReturns(params = {}) {
    return apiClient.get(ENDPOINTS.PURCHASE_RETURN.LIST, { params });
  },

  getPurchaseReturnById(returnId) {
    return apiClient.get(ENDPOINTS.PURCHASE_RETURN.BY_ID(returnId));
  },

  updatePurchaseReturn(returnId, payload) {
    return apiClient.put(ENDPOINTS.PURCHASE_RETURN.BY_ID(returnId), payload);
  },

  getEligibleBatches(params = {}) {
    return apiClient.get(ENDPOINTS.PURCHASE_RETURN.ELIGIBLE_BATCHES, { params });
  },

  cancelPurchaseReturn(returnId, payload = {}) {
    return apiClient.post(ENDPOINTS.PURCHASE_RETURN.CANCEL(returnId), payload);
  },

  dispatchReturnBox(returnId, payload) {
    return apiClient.post(ENDPOINTS.PURCHASE_RETURN.DISPATCH(returnId), payload);
  },

  receiveReturnBox(returnId) {
    return apiClient.post(ENDPOINTS.PURCHASE_RETURN.RECEIVE_BOX(returnId));
  },

  ingestFreshStockToStore(
    returnId,
    branchId,
    destination = "STOCK_MATRIX",
    selectedItemIds = undefined
  ) {
    const body = { branchId, destination };
    if (Array.isArray(selectedItemIds)) body.selectedItemIds = selectedItemIds;
    return apiClient.post(ENDPOINTS.PURCHASE_RETURN.INGEST_TO_STORE(returnId), body);
  },
};

export default purchaseReturnService;

