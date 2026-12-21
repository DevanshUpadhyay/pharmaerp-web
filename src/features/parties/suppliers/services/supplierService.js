import { apiClient, ENDPOINTS } from "@/services";

const supplierService = {
  /*
  |--------------------------------------------------------------------------
  | CRUD
  |--------------------------------------------------------------------------
  */

  createSupplier(payload) {
    return apiClient.post(ENDPOINTS.SUPPLIER.CREATE, payload);
  },

  getSuppliers(params = {}) {
    return apiClient.get(ENDPOINTS.SUPPLIER.LIST, {
      params,
    });
  },

  getSupplierById(supplierId) {
    return apiClient.get(ENDPOINTS.SUPPLIER.BY_ID(supplierId));
  },

  updateSupplier(supplierId, payload) {
    return apiClient.patch(ENDPOINTS.SUPPLIER.BY_ID(supplierId), payload);
  },

  deleteSupplier(supplierId) {
    return apiClient.delete(ENDPOINTS.SUPPLIER.BY_ID(supplierId));
  },

  previewImport(formData) {
    return apiClient.post(ENDPOINTS.SUPPLIER.IMPORT_PREVIEW, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  confirmImport(suppliers, importType = "standard") {
    return apiClient.post(ENDPOINTS.SUPPLIER.IMPORT_CONFIRM, { suppliers, importType });
  },

  /*
  |--------------------------------------------------------------------------
  | Financial
  |--------------------------------------------------------------------------
  */

  getSupplierLedger(supplierId, params = {}) {
    return apiClient.get(ENDPOINTS.SUPPLIER.LEDGER(supplierId), { params });
  },

  getSupplierOutstanding(supplierId) {
    return apiClient.get(ENDPOINTS.SUPPLIER.OUTSTANDING(supplierId));
  },

  getSupplierPurchases(supplierId, params = {}) {
    return apiClient.get(ENDPOINTS.SUPPLIER.PURCHASES(supplierId), { params });
  },

  getSupplierPayments(supplierId) {
    return apiClient.get(ENDPOINTS.SUPPLIER.PAYMENTS(supplierId));
  },

  sendPanelInvite(supplierId) {
    return apiClient.post(ENDPOINTS.SUPPLIER.SEND_PANEL_INVITE(supplierId));
  },

  getPanelInventory(params = {}) {
    return apiClient.get(ENDPOINTS.SUPPLIER.PANEL_INVENTORY, { params });
  },
};

export default supplierService;
