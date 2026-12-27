import assert from "node:assert/strict";
import {
  selectCompanyCashTransferSlips,
  selectCompanyCashTransferMeta,
  selectPendingOutgoingToCompany,
  selectTotalCompanyCashInTransit,
} from "../src/features/finance/treasury/company-cash-transfer-slips/store/companyCashTransferSlipSelector.js";

const mockState = {
  companyCashTransferSlip: {
    slips: [
      { _id: "s1", slipNumber: "CCS-2026-00001", status: "PREPARED", amount: 10000 },
      { _id: "s2", slipNumber: "CCS-2026-00002", status: "RECEIVED", amount: 5000 },
    ],
    total: 2,
    page: 1,
    limit: 30,
    hasMore: false,
    summary: {
      totalSlips: 2,
      preparedCount: 1,
      preparedAmount: 10000,
      receivedCount: 1,
      receivedAmount: 5000,
    },
    cashInTransit: [{ _id: "s1", amount: 10000 }],
    totalInTransit: 10000,
    pendingOutgoing: { count: 1, totalAmount: 10000, slips: [{ _id: "s1" }] },
  },
};

assert.equal(selectCompanyCashTransferSlips(mockState).length, 2);
assert.equal(selectCompanyCashTransferMeta(mockState).total, 2);
assert.equal(selectCompanyCashTransferMeta(mockState).summary.preparedAmount, 10000);
assert.equal(selectTotalCompanyCashInTransit(mockState), 10000);
assert.equal(selectPendingOutgoingToCompany(mockState).count, 1);

console.log("testCompanyCashTransferSlipStore: ALL PASSED");
