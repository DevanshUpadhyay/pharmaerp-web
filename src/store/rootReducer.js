import { combineReducers } from "@reduxjs/toolkit";

import authReducer from "@/features/auth/store/authSlice";
import userReducer from "@/features/user/store/userSlice";

import workspaceReducer from "@/features/workspace/store/workspaceSlice";
import companyReducer from "@/features/company/store/companySlice";
import branchReducer from "@/features/branch/store/branchSlice";

import accessControlReducer from "@/features/access-control/store/accessControlSlice";

import customerReducer from "@/features/parties/customers/store/customerSlice";
import supplierReducer from "@/features/parties/suppliers/store/supplierSlice";
import doctorReducer from "@/features/doctors/store/doctorSlice";
import employeeReducer from "@/features/employees/store/employeeSlice";

import accountGroupReducer from "@/features/finance/chart-of-accounts/account-groups/store/accountGroupSlice";
import accountReducer from "@/features/finance/chart-of-accounts/accounts/store/accountSlice";
import openingBalanceReducer from "@/features/finance/opening-balances/store/openingBalanceSlice";
import accountBalanceReducer from "@/features/finance/account-balances/store/accountBalanceSlice";
import financialPeriodReducer from "@/features/finance/financial-periods/store/financialPeriodSlice";
import ledgerReducer from "@/features/finance/ledger/store/ledgerSlice";
import journalVoucherReducer from "@/features/finance/journal-vouchers/store/journalVoucherSlice";
import expenseReducer from "@/features/finance/expenses/store/expenseSlice";
import salaryReducer from "@/features/finance/salaries/store/salarySlice";
import reportsReducer from "@/features/finance/reports/store/reportsSlice";

import bankAccountReducer from "@/features/finance/treasury/bank-management/bank-accounts/store/bankAccountSlice";
import bankTransactionReducer from "@/features/finance/treasury/bank-management/bank-transactions/store/bankTransactionSlice";

import branchCashReducer from "@/features/finance/treasury/cash-management/branch-cash/store/branchCashSlice";
import companyCashReducer from "@/features/finance/treasury/cash-management/company-cash/store/companyCashSlice";
import cashTransactionReducer from "@/features/finance/treasury/cash-management/cash-transactions/store/cashTransactionSlice";

import fundTransferReducer from "@/features/finance/treasury/fund-transfers/store/fundTransferSlice";
import cashExchangeReducer from "@/features/finance/treasury/cash-management/exchange-cash/store/cashExchangeSlice";
import paymentQrReducer from "@/features/finance/treasury/payment-qr/store/paymentQrSlice";
import chequeReducer from "@/features/finance/treasury/cheque-management/store/chequeSlice";
import bankDepositSlipReducer from "@/features/finance/treasury/bank-deposit-slips/store/bankDepositSlipSlice";
import companyCashTransferSlipReducer from "@/features/finance/treasury/company-cash-transfer-slips/store/companyCashTransferSlipSlice";

import planReducer from "@/features/subscription/plans/store/planSlice";
import subscriptionReducer from "@/features/subscription/subscriptions/store/subscriptionSlice";

// Catalog
import workspaceProductReducer from "@/features/workspace-products/store/workspaceProductSlice";
import globalProductReducer from "@/features/global-products/store/globalProductSlice";
import hsnMasterReducer from "@/features/hsn-master/store/hsnMasterSlice";
import manufacturerMasterReducer from "@/features/manufacturer-master/store/manufacturerMasterSlice";
import uomMasterReducer from "@/features/uom-master/store/uomMasterSlice";
import categoryMasterReducer from "@/features/category-master/store/categoryMasterSlice";
import productFormMasterReducer from "@/features/product-form-master/store/productFormMasterSlice";
import saltMasterReducer from "@/features/salt-master/store/saltMasterSlice";
import bankMasterReducer from "@/features/bank-master/store/bankMasterSlice";

import marketplaceStoreReducer from "@/features/marketplace/stores/store/marketplaceStoreSlice";
import marketplaceProductReducer from "@/features/marketplace/products/store/marketplaceProductSlice";

// Sales
import creditNoteReducer from '@/features/sales/credit-notes/store/creditNoteSlice';

// Operations
import shiftReducer from "@/features/operations/shifts/store/shiftSlice";
import businessDayReducer from "@/features/operations/business-days/store/businessDaySlice";

// ---------------------
// App Reducer
// ---------------------

const appReducer = combineReducers({
  // Core
  auth: authReducer,
  user: userReducer,

  // Organization
  workspace: workspaceReducer,
  company: companyReducer,
  branch: branchReducer,

  // Access Control
  accessControl: accessControlReducer,

  // Parties
  customer: customerReducer,
  supplier: supplierReducer,

  // Clinical / Doctor Reference
  doctor: doctorReducer,

  // HR / Store Staff Directory
  employee: employeeReducer,

  // Finance
  accountGroup: accountGroupReducer,
  account: accountReducer,
  openingBalance: openingBalanceReducer,
  accountBalance: accountBalanceReducer,
  financialPeriod: financialPeriodReducer,
  ledger: ledgerReducer,
  journalVoucher: journalVoucherReducer,
  expense: expenseReducer,
  salary: salaryReducer,
  reports: reportsReducer,

  // Treasury
  bankAccount: bankAccountReducer,
  bankTransaction: bankTransactionReducer,

  branchCash: branchCashReducer,
  companyCash: companyCashReducer,
  cashTransaction: cashTransactionReducer,

  fundTransfer: fundTransferReducer,
  cashExchange: cashExchangeReducer,
  paymentQr: paymentQrReducer,
  cheque: chequeReducer,
  bankDepositSlip: bankDepositSlipReducer,
  companyCashTransferSlip: companyCashTransferSlipReducer,

  // Subscription
  plan: planReducer,
  subscription: subscriptionReducer,

  // Catalog
  workspaceProduct: workspaceProductReducer,
  globalProduct: globalProductReducer,
  hsnMaster: hsnMasterReducer,
  manufacturerMaster: manufacturerMasterReducer,
  uomMaster: uomMasterReducer,
  categoryMaster: categoryMasterReducer,
  productFormMaster: productFormMasterReducer,
  saltMaster: saltMasterReducer,
  bankMaster: bankMasterReducer,

  // Marketplace
  marketplaceStore: marketplaceStoreReducer,
  marketplaceProduct: marketplaceProductReducer,

  // Sales
  creditNote: creditNoteReducer,

  // Operations
  shift: shiftReducer,
  businessDay: businessDayReducer,
});

/**
 * Root Reducer Wrapper
 *
 * Intercepts global actions.
 * When logout succeeds,
 * resetting state to undefined
 * causes every slice to return
 * to its initial state.
 */
const rootReducer = (state, action) => {
  if (
    action.type === "auth/logout/fulfilled" ||
    action.type === "auth/clearCredentials"
  ) {
    state = undefined;
  }

  if (action.type === "APP/RESET_STATE") {
    // Keep core workspace/auth/session identity & permissions across level/company switches
    state = {
      auth: state?.auth,
      user: state?.user,
      workspace: state?.workspace,
      company: state?.company,
      branch: state?.branch,
      accessControl: state?.accessControl,
    };
  }

  return appReducer(state, action);
};

export default rootReducer;
