export const ENDPOINTS = {
  AUTH: {
    REGISTER: "/core/auth/register",
    LOGIN: "/core/auth/login",
    LOGOUT: "/core/auth/logout",

    FORGOT_PASSWORD: "/core/auth/forgot-password",
    RESET_PASSWORD: "/core/auth/reset-password",
    CHANGE_PASSWORD: "/core/auth/change-password",

    SEND_EMAIL_OTP: "/core/auth/send-email-otp",
    VERIFY_EMAIL_OTP: "/core/auth/verify-email-otp",
  },

  USER: {
    PROFILE: "/core/users/me",

    UPDATE_PROFILE: "/core/users/me",

    UPDATE_AVATAR: "/core/users/me/avatar",
    DELETE_AVATAR: "/core/users/me/avatar",

    ACTIVE_CONTEXT: "/core/users/me/active-context",

    DEACTIVATE_ACCOUNT: "/core/users/me",
  },

  WORKSPACE: {
    CREATE: "/organization/workspaces",

    LIST: "/organization/workspaces",

    BY_ID: (workspaceId) => `/organization/workspaces/${workspaceId}`,

    // Members
    MEMBERS: (workspaceId) => `/organization/workspaces/${workspaceId}/members`,

    DIRECT_CREATE_MEMBER: (workspaceId) =>
      `/organization/workspaces/${workspaceId}/members/direct-create`,

    RESET_MEMBER_PASSWORD: (workspaceId, memberUserId) =>
      `/organization/workspaces/${workspaceId}/members/${memberUserId}/reset-password`,

    MEMBER_STATUS: (workspaceId, memberUserId) =>
      `/organization/workspaces/${workspaceId}/members/${memberUserId}/status`,

    MEMBER_BY_USER_ID: (workspaceId, memberUserId) =>
      `/organization/workspaces/${workspaceId}/members/${memberUserId}`,

    // Invitations
    INVITATIONS: (workspaceId) =>
      `/organization/workspaces/${workspaceId}/invitations`,

    UPDATE_INVITATION: (workspaceId, invitationId) =>
      `/organization/workspaces/${workspaceId}/invitations/${invitationId}`,

    RESEND_INVITATION: (workspaceId, invitationId) =>
      `/organization/workspaces/${workspaceId}/invitations/${invitationId}/resend`,

    CANCEL_INVITATION: (workspaceId, invitationId) =>
      `/organization/workspaces/${workspaceId}/invitations/${invitationId}/cancel`,

    ACCEPT_INVITATION: (token) =>
      `/organization/workspaces/invitations/${token}/accept`,

    ACCEPT_INVITATION_SIGNUP: (token) =>
      `/organization/workspaces/invitations/${token}/accept-signup`,

    PUBLIC_INVITATION_DETAILS: (token) =>
      `/organization/workspaces/invitations/public/${token}`,

    // --- NEW USER PROFILE INCOMING INVITATIONS ENDPOINT MAP ---
    USER_INBOX_INVITATIONS: "/organization/workspaces/user-inbox/invitations",

    // --- SETUP CENTER ---
    SETUP_STATUS: (workspaceId) =>
      `/organization/workspaces/${workspaceId}/setup-status`,
  },

  COMPANY: {
    CREATE: "/organization/companies",

    LIST: "/organization/companies",

    BY_ID: (companyId) => `/organization/companies/${companyId}`,

    MEMBERS: (companyId) => `/organization/companies/${companyId}/members`,

    EMPLOYEES: (companyId) => `/organization/companies/${companyId}/employees`,
  },

  BRANCH: {
    CREATE: "/organization/branches",

    LIST: "/organization/branches",

    WORKSPACE_LIST: "/organization/branches/workspace/all",

    BY_ID: (branchId) => `/organization/branches/${branchId}`,

    MEMBERS: (branchId) => `/organization/branches/${branchId}/members`,

    EMPLOYEES: (branchId) => `/organization/branches/${branchId}/employees`,
  },

  CUSTOMER: {
    CREATE: "/parties/customers",
    WALK_IN: "/parties/customers/walk-in",

    LIST: "/parties/customers",

    BY_ID: (customerId) => `/parties/customers/${customerId}`,

    LEDGER: (customerId) => `/parties/customers/${customerId}/ledger`,

    OUTSTANDING: (customerId) => `/parties/customers/${customerId}/outstanding`,

    PAYMENTS: (customerId) => `/parties/customers/${customerId}/payments`,

    SALES: (customerId) => `/parties/customers/${customerId}/sales`,
    RETURNS: (customerId) => `/parties/customers/${customerId}/returns`,
    IMPORT_PREVIEW: "/parties/customers/import/preview",
    IMPORT_CONFIRM: "/parties/customers/import/confirm",
    IMPORT_CHUNK: "/parties/customers/import/chunk",
    IMPORT_B2C_PREVIEW: "/parties/customers/import/b2c-preview",
    IMPORT_B2C_CONFIRM: "/parties/customers/import/b2c-confirm",
    ADVANCE_RECEIVE: (customerId) => `/parties/customers/${customerId}/advance/receive`,
    ADVANCE_BALANCE: (customerId) => `/parties/customers/${customerId}/advance/balance`,
    CREDIT_SETTLE: (customerId) => `/parties/customers/${customerId}/credit/settle`,
    CREDIT_OUTSTANDING: (customerId) => `/parties/customers/${customerId}/credit/outstanding`,
    TRANSACTIONS: (customerId) => `/parties/customers/${customerId}/transactions`,
    STATEMENT: (customerId) => `/parties/customers/${customerId}/statement`,
    CREDITS_PENDING_ALL: "/parties/customers/credits/pending",
    CREDIT_NOTES: (customerId) => `/parties/customers/${customerId}/credit-notes`,
    RELATIONSHIPS: (customerId) => `/parties/customers/${customerId}/relationships`,
    RELATIONSHIP_BY_TARGET: (customerId, targetCustomerId) =>
      `/parties/customers/${customerId}/relationships/${targetCustomerId}`,
  },

  DOCTOR: {
    CREATE: "/doctors",
    LIST: "/doctors",
    BY_ID: (doctorId) => `/doctors/${doctorId}`,
  },

  EMPLOYEE: {
    LIST: "/employees",
    CREATE: "/employees",
    LINKABLE_USERS: "/employees/linkable-users",
    BY_ID: (employeeId) => `/employees/${employeeId}`,
    STATUS: (employeeId) => `/employees/${employeeId}/status`,
    LEDGER: (employeeId) => `/employees/${employeeId}/ledger`,
    OUTSTANDING: (employeeId) => `/employees/${employeeId}/outstanding`,
    RECALCULATE_LEDGER: (employeeId) => `/employees/${employeeId}/ledger/recalculate`,
  },

  SALARY: {
    LIST: "/finance/salaries",
    CREATE: "/finance/salaries",
    BY_ID: (salaryId) => `/finance/salaries/${salaryId}`,
    CANCEL: (salaryId) => `/finance/salaries/${salaryId}/cancel`,
  },
  DOCTORS: {
    CREATE: "/doctors",
    LIST: "/doctors",
    BY_ID: (doctorId) => `/doctors/${doctorId}`,
  },

  SALES: {
    CREDIT_NOTES: {
      LIST: "/sales/credit-notes",
      STATS: "/sales/credit-notes/stats",
      BY_ID: (id) => `/sales/credit-notes/${id}`,
      BY_CUSTOMER: (customerId) => `/sales/credit-notes/customer/${customerId}`,
      BY_SUPPLIER: (supplierId) => `/sales/credit-notes/supplier/${supplierId}`,
      CREATE: "/sales/credit-notes",
      CANCEL: (id) => `/sales/credit-notes/${id}/cancel`,
    },
    INVOICES: {
      ALL: "/sales/invoices",
      BY_CUSTOMER: (customerId) => customerId ? `/sales/invoices/customer/${customerId}` : `/sales/invoices/customer`,
    },
    LEGACY_IMPORT: {
      UPLOAD: "/sales/legacy-b2c-import/upload",
      START: (migrationId) => `/sales/legacy-b2c-import/${migrationId}/start`,
      PAUSE: (migrationId) => `/sales/legacy-b2c-import/${migrationId}/pause`,
      RESUME: (migrationId) => `/sales/legacy-b2c-import/${migrationId}/resume`,
      STATUS: (migrationId) => `/sales/legacy-b2c-import/${migrationId}/status`,
      REPORT: (migrationId) => `/sales/legacy-b2c-import/${migrationId}/report`,
    },
  },

  SUPPLIER: {
    CREATE: "/parties/suppliers",

    LIST: "/parties/suppliers",

    BY_ID: (supplierId) => `/parties/suppliers/${supplierId}`,

    LEDGER: (supplierId) => `/parties/suppliers/${supplierId}/ledger`,

    OUTSTANDING: (supplierId) => `/parties/suppliers/${supplierId}/outstanding`,

    PURCHASES: (supplierId) => `/parties/suppliers/${supplierId}/purchases`,

    PAYMENTS: (supplierId) => `/parties/suppliers/${supplierId}/payments`,

    SEND_PANEL_INVITE: (supplierId) =>
      `/parties/suppliers/${supplierId}/send-panel-invite`,

    PANEL_INVENTORY: "/parties/suppliers/panel-inventory",

    IMPORT_PREVIEW: "/parties/suppliers/import/preview",
    
    IMPORT_CONFIRM: "/parties/suppliers/import/confirm",
  },

  ACCOUNT_GROUP: {
    CREATE: "/finance/chart-of-accounts/account-groups",

    LIST: "/finance/chart-of-accounts/account-groups",

    BY_ID: (accountGroupId) =>
      `/finance/chart-of-accounts/account-groups/${accountGroupId}`,
  },

  ACCOUNT: {
    CREATE: "/finance/chart-of-accounts/accounts",

    LIST: "/finance/chart-of-accounts/accounts",

    BY_ID: (accountId) => `/finance/chart-of-accounts/accounts/${accountId}`,
  },

  OPENING_BALANCE: {
    ACCOUNT: "/finance/opening-balances/account",

    CUSTOMER: "/finance/opening-balances/customer",

    SUPPLIER: "/finance/opening-balances/supplier",

    BANK_ACCOUNT: "/finance/opening-balances/bank-account",
  },

  ACCOUNT_BALANCE: {
    LIST: "/finance/account-balances",

    BY_ACCOUNT_ID: (accountId) => `/finance/account-balances/${accountId}`,

    RECALCULATE: (accountId) =>
      `/finance/account-balances/${accountId}/recalculate`,
  },

  FINANCIAL_PERIOD: {
    CREATE: "/finance/financial-periods",

    LIST: "/finance/financial-periods",

    CURRENT: "/finance/financial-periods/current",

    UPDATE_STATUS: (periodId) =>
      `/finance/financial-periods/${periodId}/status`,
  },

  LEDGER: {
    LIST: "/finance/ledger",

    RECALCULATE: "/finance/ledger/recalculate",

    PYRAMID_ALL_ACCOUNTS: "/finance/ledger/pyramid/accounts",

    PYRAMID_TYPES: "/finance/ledger/pyramid/types",

    PYRAMID_TYPE_GROUPS: (nature) =>
      `/finance/ledger/pyramid/types/${nature}/groups`,

    PYRAMID_GROUP_ACCOUNTS: (accountGroupId) =>
      `/finance/ledger/pyramid/groups/${accountGroupId}/accounts`,
  },

  GST_LEDGER: {
    GSTR1: "/finance/gst-ledger/gstr-1",
    GSTR1_SUMMARY: "/finance/gst-ledger/gstr-1/summary",
    GSTR2: "/finance/gst-ledger/gstr-2",
    GSTR3B_SUMMARY: "/finance/gst-ledger/gstr-3b/summary",
  },

  REPORTS: {
    TRIAL_BALANCE: "/finance/reports/trial-balance",
    GENERAL_LEDGER: "/finance/reports/general-ledger",
    CUSTOMER_LEDGER: "/finance/reports/customer-ledger",
    SUPPLIER_LEDGER: "/finance/reports/supplier-ledger",
    EMPLOYEE_LEDGER: "/finance/reports/employee-ledger",
    CASH_BOOK: "/finance/reports/cash-book",
    BANK_BOOK: "/finance/reports/bank-book",
    PROFIT_LOSS: "/finance/reports/profit-loss",
    BALANCE_SHEET: "/finance/reports/balance-sheet",
    GST_REPORT: "/finance/reports/gst-report",
  },

  JOURNAL_VOUCHER: {
    CREATE: "/finance/journal-vouchers",

    LIST: "/finance/journal-vouchers",

    BY_ID: (voucherId) => `/finance/journal-vouchers/${voucherId}`,

    POST: (voucherId) => `/finance/journal-vouchers/${voucherId}/post`,

    CANCEL: (voucherId) => `/finance/journal-vouchers/${voucherId}/cancel`,

    SUBMIT_APPROVAL: (voucherId) =>
      `/finance/journal-vouchers/${voucherId}/submit-approval`,

    APPROVE: (voucherId) => `/finance/journal-vouchers/${voucherId}/approve`,

    REVERSE: (voucherId) => `/finance/journal-vouchers/${voucherId}/reverse`,
  },

  EXPENSE: {
    LIST: "/finance/expenses",
    CREATE: "/finance/expenses",
    PAYMENT_SOURCES: "/finance/expenses/payment-sources",
    CATEGORIES: "/finance/expenses/categories",
    CATEGORY_BY_ID: (categoryId) => `/finance/expenses/categories/${categoryId}`,
    BY_ID: (expenseId) => `/finance/expenses/${expenseId}`,
    POST: (expenseId) => `/finance/expenses/${expenseId}/post`,
    PAY: (expenseId) => `/finance/expenses/${expenseId}/pay`,
    CANCEL: (expenseId) => `/finance/expenses/${expenseId}/cancel`,
  },

  BANK_ACCOUNT: {
    CREATE: "/finance/treasury/bank-accounts",

    LIST: "/finance/treasury/bank-accounts",

    BY_ID: (bankAccountId) =>
      `/finance/treasury/bank-accounts/${bankAccountId}`,

    SET_PRIMARY: (bankAccountId) =>
      `/finance/treasury/bank-accounts/${bankAccountId}/set-primary`,
  },

  BANK_TRANSACTION: {
    LIST: "/finance/treasury/bank-transactions",

    DEPOSIT: "/finance/treasury/bank-transactions/deposit",

    WITHDRAW: "/finance/treasury/bank-transactions/withdraw",

    BY_ID: (bankTransactionId) =>
      `/finance/treasury/bank-transactions/${bankTransactionId}`,

    CANCEL: (bankTransactionId) =>
      `/finance/treasury/bank-transactions/${bankTransactionId}/cancel`,
  },

  // CASH_ACCOUNT deprecated — replaced by BRANCH_CASH
  BRANCH_CASH: {
    LIST: "/finance/treasury/branch-cash",

    BY_BRANCH: (branchId) => `/finance/treasury/branch-cash/${branchId}`,

    INITIALIZE: "/finance/treasury/branch-cash/initialize",
    DEPOSIT: "/finance/treasury/branch-cash/deposit",

    WITHDRAW: "/finance/treasury/branch-cash/withdraw",
  },

  CASH_TRANSACTION: {
    LIST: "/finance/treasury/cash-transactions",

    BY_ID: (cashTransactionId) =>
      `/finance/treasury/cash-transactions/${cashTransactionId}`,

    CANCEL: (cashTransactionId) =>
      `/finance/treasury/cash-transactions/${cashTransactionId}/cancel`,
  },

  FUND_TRANSFER: {
    CREATE: "/finance/treasury/fund-transfers",

    LIST: "/finance/treasury/fund-transfers",

    BY_ID: (fundTransferId) =>
      `/finance/treasury/fund-transfers/${fundTransferId}`,

    CANCEL: (fundTransferId) =>
      `/finance/treasury/fund-transfers/${fundTransferId}/cancel`,
  },

  CASH_EXCHANGE: {
    CREATE: "/finance/treasury/cash-exchanges",

    LIST: "/finance/treasury/cash-exchanges",

    BY_ID: (cashExchangeId) =>
      `/finance/treasury/cash-exchanges/${cashExchangeId}`,
  },

  PAYMENT_QR: {
    CREATE: "/finance/treasury/payment-qr",

    LIST: "/finance/treasury/payment-qr",

    BY_ID: (paymentQrId) => `/finance/treasury/payment-qr/${paymentQrId}`,

    SET_PRIMARY: (paymentQrId) =>
      `/finance/treasury/payment-qr/${paymentQrId}/set-primary`,

    // Per-UPI transaction statistics
    STATS: (paymentQrId) =>
      `/finance/treasury/payment-qr/${paymentQrId}/stats`,

    // Multi-source UPI reconciliation transactions
    TRANSACTIONS: "/finance/treasury/payment-qr/transactions",
  },

  CHEQUE: {
    CREATE: "/finance/treasury/cheques",

    LIST: "/finance/treasury/cheques",

    BY_ID: (chequeId) => `/finance/treasury/cheques/${chequeId}`,

    DEPOSIT: (chequeId) => `/finance/treasury/cheques/${chequeId}/deposit`,

    CLEAR: (chequeId) => `/finance/treasury/cheques/${chequeId}/clear`,

    BOUNCE: (chequeId) => `/finance/treasury/cheques/${chequeId}/bounce`,

    CANCEL: (chequeId) => `/finance/treasury/cheques/${chequeId}/cancel`,
  },

  BANK_DEPOSIT_SLIP: {
    CREATE: "/finance/treasury/bank-deposit-slips",
    LIST: "/finance/treasury/bank-deposit-slips",
    BY_ID: (slipId) => `/finance/treasury/bank-deposit-slips/${slipId}`,
    CONFIRM_DEPOSIT: (slipId) => `/finance/treasury/bank-deposit-slips/${slipId}/confirm-deposit`,
    CANCEL: (slipId) => `/finance/treasury/bank-deposit-slips/${slipId}/cancel`,
    WITHDRAW_FROM_SLIP: (slipId) => `/finance/treasury/bank-deposit-slips/${slipId}/withdraw`,
    CASH_IN_TRANSIT: "/finance/treasury/bank-deposit-slips/cash-in-transit",
  },
  COMPANY_CASH: {
    OVERVIEW: "/finance/treasury/company-cash",
    INITIALIZE: "/finance/treasury/company-cash/initialize",
    DEPOSIT: "/finance/treasury/company-cash/deposit",
    WITHDRAW: "/finance/treasury/company-cash/withdraw",
    TRANSACTIONS: "/finance/treasury/company-cash/transactions",
    TRANSACTION_BY_ID: (txId) => `/finance/treasury/company-cash/transactions/${txId}`,
  },
  COMPANY_CASH_TRANSFER_SLIP: {
    CREATE: "/finance/treasury/company-cash-transfer-slips",
    LIST: "/finance/treasury/company-cash-transfer-slips",
    BY_ID: (slipId) => `/finance/treasury/company-cash-transfer-slips/${slipId}`,
    CONFIRM_RECEIPT: (slipId) =>
      `/finance/treasury/company-cash-transfer-slips/${slipId}/confirm-receipt`,
    REJECT: (slipId) => `/finance/treasury/company-cash-transfer-slips/${slipId}/reject`,
    CANCEL: (slipId) => `/finance/treasury/company-cash-transfer-slips/${slipId}/cancel`,
    CASH_IN_TRANSIT: "/finance/treasury/company-cash-transfer-slips/cash-in-transit",
    PENDING_OUTGOING: "/finance/treasury/company-cash-transfer-slips/pending-outgoing",
  },

  MARKETPLACE_STORE: {
    CREATE: "/marketplace/stores",
    LIST: "/marketplace/stores",
    BY_ID: (storeId) => `/marketplace/stores/${storeId}`,
    GO_ONLINE: (storeId) => `/marketplace/stores/${storeId}/go-online`,
    GO_OFFLINE: (storeId) => `/marketplace/stores/${storeId}/go-offline`,
    PAUSE: (storeId) => `/marketplace/stores/${storeId}/pause`,
    RESUME: (storeId) => `/marketplace/stores/${storeId}/resume`,
  },

  MARKETPLACE_PRODUCT: {
    CREATE: "/marketplace/products",
    LIST: "/marketplace/products",
    BY_ID: (productId) => `/marketplace/products/${productId}`,
  },

  WORKSPACE_PRODUCTS: {
    // Import products
    IMPORT: "/catalog/products/import",

    // Import GST
    IMPORT_GST: "/catalog/products/import-gst",

    // Search before creating a workspace product
    SEARCH_BEFORE_CREATE: "/catalog/products/search",

    // Create product
    CREATE: "/catalog/products",

    // List products
    LIST: "/catalog/products",

    // Get product by id
    BY_ID: (productId) => `/catalog/products/${productId}`,

    // Get product by code
    BY_CODE: (productCode) => `/catalog/products/code/${productCode}`,
    // New endpoint for product facility batches query with filters
    BATCHES_QUERY: "/catalog/products/workspace-product/batches/query",
    MOVE_TO_SCRAP_BIN: "/catalog/products/workspace-product/batches/move-to-scrap-bin",
    ADD_EXPIRED_BROKEN_STOCK: "/catalog/products/workspace-product/stock-adjustments/expired-broken",
  },

  GLOBAL_PRODUCTS: {
    LIST: "/catalog/global-products",

    BY_ID: (productId) => `/catalog/global-products/${productId}`,

    BY_CODE: (productCode) => `/catalog/global-products/code/${productCode}`,
  },

  HSN_MASTER: {
    LIST: "/catalog/hsn-master",

    BY_ID: (hsnId) => `/catalog/hsn-master/${hsnId}`,

    BY_CODE: (hsnCode) => `/catalog/hsn-master/code/${hsnCode}`,
  },

  MANUFACTURER_MASTER: {
    LIST: "/catalog/manufacturer-master",

    BY_ID: (manufacturerId) => `/catalog/manufacturer-master/${manufacturerId}`,

    BY_NAME: (name) =>
      `/catalog/manufacturer-master/name/${encodeURIComponent(name)}`,
  },

  UOM_MASTER: {
    LIST: "/catalog/uom-master",

    BY_ID: (uomId) => `/catalog/uom-master/${uomId}`,
  },

  CATEGORY_MASTER: {
    LIST: "/catalog/category-master",

    BY_ID: (categoryId) => `/catalog/category-master/${categoryId}`,

    BY_SLUG: (slug) =>
      `/catalog/category-master/slug/${encodeURIComponent(slug)}`,
  },

  PRODUCT_FORM_MASTER: {
    LIST: "/catalog/product-form-master",

    BY_ID: (formId) => `/catalog/product-form-master/${formId}`,
  },

  SALT_MASTER: {
    LIST: "/catalog/salt-master",

    BY_ID: (saltId) => `/catalog/salt-master/${saltId}`,

    BY_NAME: (name) => `/catalog/salt-master/name/${encodeURIComponent(name)}`,
  },

  BANK_MASTER: {
    LIST: "/catalog/bank-master",

    BY_ID: (bankId) => `/catalog/bank-master/${bankId}`,

    BY_NAME: (name) => `/catalog/bank-master/name/${encodeURIComponent(name)}`,
  },

  ACCESS_CONTROL: {
    // Permissions
    PERMISSIONS: "/core/access-control/permissions",

    // Roles
    ROLES: "/core/access-control/roles",

    ROLE_BY_ID: (roleId) => `/core/access-control/roles/${roleId}`,

    ASSIGN_ROLE_TO_MEMBER: (memberUserId) =>
      `/core/access-control/members/${memberUserId}/role`,

    // Member Access
    MEMBER_ACCESS: "/core/access-control/member-access",

    MEMBER_ACCESS_ME: "/core/access-control/member-access/me",

    MEMBER_ACCESS_BY_USER_ID: (memberUserId) =>
      `/core/access-control/member-access/${memberUserId}`,

    // Access Checks
    CHECK_COMPANY: (companyId) =>
      `/core/access-control/check/company/${companyId}`,

    CHECK_BRANCH: (branchId) => `/core/access-control/check/branch/${branchId}`,
  },

  MARKETPLACE_PRICING: {
    CATALOG: "/marketplace/pricing/catalog",
  },

  PLAN: {
    LIST: "/subscription/plans",
    ACTIVE: "/subscription/plans/active",
    BY_ID: (planId) => `/subscription/plans/${planId}`,

    // Admin write endpoints
    CREATE: "/subscription/plans",
    UPDATE: (planId) => `/subscription/plans/${planId}`,
    ARCHIVE: (planId) => `/subscription/plans/${planId}/archive`,
    RESTORE: (planId) => `/subscription/plans/${planId}/restore`,
    DELETE: (planId) => `/subscription/plans/${planId}`,
  },

  SUBSCRIPTION: {
    RENEW: "/subscription/subscriptions/renew",
    UPGRADE: "/subscription/subscriptions/upgrade",
    DOWNGRADE: "/subscription/subscriptions/downgrade",
    CHANGE_SEATS: "/subscription/subscriptions/change-seats",
    CANCEL: "/subscription/subscriptions/cancel",

    BY_ID: (subscriptionId) => `/subscription/subscriptions/${subscriptionId}`,

    WORKSPACE_CURRENT: (workspaceId) =>
      `/subscription/subscriptions/workspace/${workspaceId}/current`,

    WORKSPACE_HISTORY: (workspaceId) =>
      `/subscription/subscriptions/workspace/${workspaceId}/history`,

    SYNC_SEATS: (workspaceId) =>
      `/subscription/subscriptions/workspace/${workspaceId}/sync-seats`,

    CHECK_SEATS: (workspaceId) =>
      `/subscription/subscriptions/workspace/${workspaceId}/check-seats`,
  },

  PURCHASE_BILL: {
    CREATE: "/catalog/purchase-bills",

    LIST: "/catalog/purchase-bills",

    BY_ID: (billId) => `/catalog/purchase-bills/${billId}`,
  },

  PURCHASE_ORDER: {
    SUPPLIERS: "/catalog/purchase-bills/orders/suppliers",
    LIST: "/catalog/purchase-bills/orders",
    CREATE: "/catalog/purchase-bills/orders",
    UPDATE: (orderId) => `/catalog/purchase-bills/orders/${orderId}`,
    SEND: (orderId) => `/catalog/purchase-bills/orders/${orderId}/send`,
    CANCEL: (orderId) => `/catalog/purchase-bills/orders/${orderId}/cancel`,
  },

  REQUEST_POOL: {
    LIST: "/catalog/purchase-bills/request-pool",
    CREATE: "/catalog/purchase-bills/request-pool",
    UPDATE: (requestId) => `/catalog/purchase-bills/request-pool/${requestId}`,
    DELETE: (requestId) => `/catalog/purchase-bills/request-pool/${requestId}`,
    IMPORT_LOW_STOCK: "/catalog/purchase-bills/request-pool/import-low-stock",
    CONVERT_TO_PO: "/catalog/purchase-bills/request-pool/convert-to-po",
    PREVIEW_TRANSFER: "/catalog/purchase-bills/request-pool/preview-transfer",
    CONVERT_TO_TRANSFER: "/catalog/purchase-bills/request-pool/convert-to-transfer",
  },

  PURCHASE_RETURN: {
    CREATE: "/catalog/purchase-returns",
    LIST: "/catalog/purchase-returns",
    ELIGIBLE_BATCHES: "/catalog/purchase-returns/eligible-batches",
    BY_ID: (returnId) => `/catalog/purchase-returns/${returnId}`,
    CANCEL: (returnId) => `/catalog/purchase-returns/${returnId}/cancel`,
    DISPATCH: (returnId) => `/catalog/purchase-returns/${returnId}/dispatch`,
    RECEIVE_BOX: (returnId) => `/catalog/purchase-returns/${returnId}/receive-box`,
    INGEST_TO_STORE: (returnId) => `/catalog/purchase-returns/${returnId}/ingest-to-store`,
  },

  DASHBOARD: {
    OVERVIEW: "/dashboard/overview",
    BRANCH: "/dashboard/branch",
    COMPANY: "/dashboard/company",
    WORKSPACE: "/dashboard/workspace",
  },

  REPORTS: {
    SALES_SUMMARY: "/reports/sales/summary",
    SALES_DETAIL: "/reports/sales/detail",
    SALES_CUSTOMER: "/reports/sales/customer",
    SALES_PRODUCT: "/reports/sales/product",
    SALES_RETURN: "/reports/sales/return",

    PURCHASE_SUMMARY: "/reports/purchase/summary",
    PURCHASE_DETAIL: "/reports/purchase/detail",
    PURCHASE_SUPPLIER: "/reports/purchase/supplier",
    PURCHASE_RETURN: "/reports/purchase/return",
    PURCHASE_GRN: "/reports/purchase/grn",

    DAILY_SALES: "/reports/daily-sales",
    NEAR_EXPIRY: "/reports/near-expiry",
    LOW_STOCK_REORDER: "/reports/low-stock-reorder",
    STOCK_VALUATION: "/reports/stock-valuation",
    CUSTOMER_OUTSTANDING: "/reports/customer-outstanding",
    SUPPLIER_PAYABLES: "/reports/supplier-payables",
    PURCHASE_REGISTER: "/reports/purchase-register",
    DOCTOR_REFERRAL: "/reports/doctor-referral",
    SCHEDULE_H_REGISTER: "/reports/schedule-h-register",
    UPI_SETTLEMENT: "/reports/upi-settlement",
    CASH_REGISTER_TALLY: "/reports/cash-register-tally",

    // Financial Statements
    TRIAL_BALANCE: "/finance/reports/trial-balance",
    GENERAL_LEDGER: "/finance/reports/general-ledger",
    CUSTOMER_LEDGER: "/finance/reports/customer-ledger",
    SUPPLIER_LEDGER: "/finance/reports/supplier-ledger",
    EMPLOYEE_LEDGER: "/finance/reports/employee-ledger",
    CASH_BOOK: "/finance/reports/cash-book",
    BANK_BOOK: "/finance/reports/bank-book",
    PROFIT_LOSS: "/finance/reports/profit-loss",
    BALANCE_SHEET: "/finance/reports/balance-sheet",
    GST_REPORT: "/finance/reports/gst-report",
  },
};

export default ENDPOINTS;
