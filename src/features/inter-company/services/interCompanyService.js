import { apiClient } from "@/services";

const emitInterCompanyUpdate = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("intercompany:updated"));
  }
};

const interCompanyService = {
  lookupPartner({ phone, gstin } = {}) {
    const params = {};
    if (phone) params.phone = phone;
    if (gstin) params.gstin = gstin;
    return apiClient.get("/inter-company/lookup", { params });
  },

  getRequests() {
    return apiClient.get("/inter-company/requests");
  },

  async sendRequest(payload = {}) {
    const res = await apiClient.post("/inter-company/requests", payload);
    emitInterCompanyUpdate();
    return res;
  },

  async respondToRequest(requestId, action) {
    const res = await apiClient.post(`/inter-company/requests/${requestId}/respond`, {
      action,
    });
    emitInterCompanyUpdate();
    return res;
  },
};

export default interCompanyService;

