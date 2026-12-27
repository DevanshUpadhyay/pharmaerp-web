import assert from "node:assert/strict";
import {
  COMPANY_CASH_DENOMINATIONS,
  decomposeCashAmount,
  buildDenominationPayload,
} from "../src/features/finance/treasury/cash-management/company-cash/constants/companyCash.constant.js";
import { deriveCompanyCashViewState } from "../src/features/finance/treasury/cash-management/company-cash/utils/companyCashViewState.js";
import {
  selectCompanyCashTotal,
  selectIsCompanyCashInitialized,
  selectCompanyLiquiditySummary,
} from "../src/features/finance/treasury/cash-management/company-cash/store/companyCashSelector.js";

// 1. Decompose helper produces exact match
const qtyMap = decomposeCashAmount(1785);
const payload = buildDenominationPayload(qtyMap);
const sum = payload.reduce((acc, d) => acc + d.subtotal, 0);
assert.equal(sum, 1785);
assert.ok(COMPANY_CASH_DENOMINATIONS.includes(500));

// 2. View state derivation (uninitialized, initialized, loading, error)
assert.deepEqual(
  deriveCompanyCashViewState({ companyId: null, overview: null, fetchStatus: "idle", error: null }),
  { isLoading: false, isInitialized: false, hasError: false, companyCash: null },
);
assert.equal(
  deriveCompanyCashViewState({
    companyId: "c1",
    overview: { isInitialized: false, companyCash: null },
    fetchStatus: "success",
    error: null,
  }).isInitialized,
  false,
);
assert.equal(
  deriveCompanyCashViewState({
    companyId: "c1",
    overview: { isInitialized: true, companyCash: { _id: "cc1", totalBalance: 5000 } },
    fetchStatus: "success",
    error: null,
  }).isInitialized,
  true,
);

// 3. Selectors derive single-pool total from denominations (zero running/frozen)
const mockState = {
  companyCash: {
    overview: {
      isInitialized: true,
      companyCash: {
        totalBalance: 999,
        denominations: [
          { denomination: 500, quantity: 4, subtotal: 2000 },
          { denomination: 100, quantity: 5, subtotal: 500 },
        ],
      },
      liquiditySummary: { companyCashTotal: 2500, grandTotalCash: 12500 },
    },
  },
};
assert.equal(selectIsCompanyCashInitialized(mockState), true);
assert.equal(selectCompanyCashTotal(mockState), 2500);
assert.equal(selectCompanyLiquiditySummary(mockState).grandTotalCash, 12500);

console.log("testCompanyCashStore: ALL PASSED");
