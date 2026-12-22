import { apiClient, ENDPOINTS } from "@/services";

const employeeService = {
  getEmployees(params = {}) {
    return apiClient.get(ENDPOINTS.EMPLOYEE.LIST, { params });
  },

  getEmployeeById(employeeId) {
    return apiClient.get(ENDPOINTS.EMPLOYEE.BY_ID(employeeId));
  },

  getLinkableUsers(params = {}) {
    return apiClient.get(ENDPOINTS.EMPLOYEE.LINKABLE_USERS, { params });
  },

  createEmployee(payload) {
    return apiClient.post(ENDPOINTS.EMPLOYEE.CREATE, payload);
  },

  updateEmployee(employeeId, payload) {
    return apiClient.patch(ENDPOINTS.EMPLOYEE.BY_ID(employeeId), payload);
  },

  updateEmployeeStatus(employeeId, payload) {
    return apiClient.patch(ENDPOINTS.EMPLOYEE.STATUS(employeeId), payload);
  },

  deleteEmployee(employeeId) {
    return apiClient.delete(ENDPOINTS.EMPLOYEE.BY_ID(employeeId));
  },
};

export default employeeService;
