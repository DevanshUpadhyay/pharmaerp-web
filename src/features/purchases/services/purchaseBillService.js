import { apiClient, ENDPOINTS } from "@/services";

const purchaseBillService = {
  createPurchaseBill(payload) {
    return apiClient.post(ENDPOINTS.PURCHASE_BILL.CREATE, payload);
  },

  getPurchaseBills(params = {}) {
    return apiClient.get(ENDPOINTS.PURCHASE_BILL.LIST, { params });
  },

  getPurchaseBillById(billId) {
    return apiClient.get(ENDPOINTS.PURCHASE_BILL.BY_ID(billId));
  },

  updatePurchaseBill(billId, payload) {
    return apiClient.put(ENDPOINTS.PURCHASE_BILL.BY_ID(billId), payload);
  },

  ingestPurchaseBill(billId) {
    return apiClient.post(`${ENDPOINTS.PURCHASE_BILL.BY_ID(billId)}/ingest`);
  },

  getPurchaseBillTransferRequests(billId) {
    return apiClient.get(`${ENDPOINTS.PURCHASE_BILL.BY_ID(billId)}/transfer-requests`);
  },

  payPurchaseBill(billId, payload) {
    return apiClient.post(`${ENDPOINTS.PURCHASE_BILL.BY_ID(billId)}/pay`, payload);
  },

  bulkPayPurchaseBills(payload) {
    return apiClient.post(`/catalog/purchase-bills/bulk/pay`, payload);
  },

  importLegacyBills(formData) {
    return apiClient.post(`/catalog/purchase-bills/import/legacy-bills`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  getIncomingConsignments(params = {}) {
    return apiClient.get(`/catalog/purchase-bills/incoming-consignments`, { params });
  },

  acceptIncomingConsignment(invoiceId, payload = {}) {
    return apiClient.post(`/catalog/purchase-bills/incoming-consignments/${invoiceId}/accept`, payload);
  },

  rejectIncomingConsignment(invoiceId, payload = {}) {
    return apiClient.post(`/catalog/purchase-bills/incoming-consignments/${invoiceId}/reject`, payload);
  },

  parsePurchaseBillImport(data) {
    if (data instanceof FormData) {
      return apiClient.post(`/catalog/purchase-bills/parse-import`, data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    }
    return apiClient.post(`/catalog/purchase-bills/parse-import`, data);
  },

  getPurchaseOrderSuppliers() {
    return apiClient.get(ENDPOINTS.PURCHASE_ORDER.SUPPLIERS);
  },

  getPurchaseOrders(params = {}) {
    return apiClient.get(ENDPOINTS.PURCHASE_ORDER.LIST, { params });
  },

  createPurchaseOrder(payload) {
    return apiClient.post(ENDPOINTS.PURCHASE_ORDER.CREATE, payload);
  },

  updatePurchaseOrder(orderId, payload) {
    return apiClient.patch(ENDPOINTS.PURCHASE_ORDER.UPDATE(orderId), payload);
  },

  sendPurchaseOrder(orderId) {
    return apiClient.post(ENDPOINTS.PURCHASE_ORDER.SEND(orderId));
  },

  cancelPurchaseOrder(orderId) {
    return apiClient.patch(ENDPOINTS.PURCHASE_ORDER.CANCEL(orderId));
  },

  getRequestPool(params = {}) {
    return apiClient.get(ENDPOINTS.REQUEST_POOL.LIST, { params });
  },

  createRequestPoolItem(payload) {
    return apiClient.post(ENDPOINTS.REQUEST_POOL.CREATE, payload);
  },

  updateRequestPoolItem(requestId, payload) {
    return apiClient.patch(ENDPOINTS.REQUEST_POOL.UPDATE(requestId), payload);
  },

  deleteRequestPoolItem(requestId) {
    return apiClient.delete(ENDPOINTS.REQUEST_POOL.DELETE(requestId));
  },

  importLowStockToPool(payload = {}) {
    return apiClient.post(ENDPOINTS.REQUEST_POOL.IMPORT_LOW_STOCK, payload);
  },

  convertRequestPoolToPOs(payload) {
    return apiClient.post(ENDPOINTS.REQUEST_POOL.CONVERT_TO_PO, payload);
  },

  previewRequestPoolTransfer(payload) {
    return apiClient.post(ENDPOINTS.REQUEST_POOL.PREVIEW_TRANSFER, payload);
  },

  convertRequestPoolToTransferOrders(payload) {
    return apiClient.post(ENDPOINTS.REQUEST_POOL.CONVERT_TO_TRANSFER, payload);
  },
};

export default purchaseBillService;
