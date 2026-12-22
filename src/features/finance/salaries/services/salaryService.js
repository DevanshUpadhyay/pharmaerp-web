import { apiClient, ENDPOINTS } from "@/services";

const salaryService = {
  getSalaries(params = {}) {
    return apiClient.get(ENDPOINTS.SALARY.LIST, { params });
  },

  getSalaryById(salaryId) {
    return apiClient.get(ENDPOINTS.SALARY.BY_ID(salaryId));
  },

  recordSalary(payload) {
    return apiClient.post(ENDPOINTS.SALARY.CREATE, payload);
  },

  paySalaryDue(salaryId, payload) {
    return apiClient.post(ENDPOINTS.SALARY.PAY(salaryId), payload);
  },

  cancelSalary(salaryId, reason) {
    return apiClient.post(ENDPOINTS.SALARY.CANCEL(salaryId), { reason });
  },
};

export default salaryService;
