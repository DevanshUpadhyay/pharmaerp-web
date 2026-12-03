// scripts/testCustomerHistoryStore.mjs
/* global console */
import assert from "node:assert/strict";
import {
  createInitialHistoryState,
  applyHistoryPending,
  applyHistoryFulfilled,
  applyHistoryRejected,
} from "../src/features/parties/customers/store/customerHistoryState.js";
import {
  selectCustomerPurchaseHistory,
  selectCustomerReturnHistory,
} from "../src/features/parties/customers/store/customerSelector.js";
import { formatPurchaseRowForInvoiceDrawer } from "../src/features/parties/customers/utils/customerHistoryFormatters.js";

const run = () => {
  // 1. Initial state
  const init = createInitialHistoryState(15);
  assert.equal(init.customerId, null);
  assert.deepEqual(init.items, []);
  assert.equal(init.page, 1);
  assert.equal(init.limit, 15);
  assert.equal(init.total, 0);
  assert.equal(init.hasMore, false);
  assert.equal(init.status, "idle");
  assert.equal(init.isLoadingMore, false);

  // 2. Page 1 pending & fulfilled
  let state = { ...init };
  applyHistoryPending(state, { customerId: "cust_1", params: { page: 1 } });
  assert.equal(state.status, "loading");
  assert.equal(state.isLoadingMore, false);
  assert.equal(state.customerId, "cust_1");

  applyHistoryFulfilled(state, {
    customerId: "cust_1",
    items: [
      { _id: "inv1", invoiceNo: "INV-001", grandTotal: 100 },
      { _id: "inv2", invoiceNo: "INV-002", grandTotal: 200 },
    ],
    familyMembers: [{ _id: "cust_1", name: "Rohan", relation: "Self", isSelf: true }],
    total: 4,
    page: 1,
    limit: 2,
    totalAmount: 600,
    append: false,
  });

  assert.equal(state.status, "success");
  assert.equal(state.items.length, 2);
  assert.equal(state.total, 4);
  assert.equal(state.totalAmount, 600);
  assert.equal(state.hasMore, true);
  assert.equal(state.familyMembers.length, 1);

  // 3. Page 2 append deduplicates overlapping IDs and stops hasMore when complete
  applyHistoryPending(state, { customerId: "cust_1", params: { page: 2 }, append: true });
  assert.equal(state.status, "success"); // Keep existing list visible while loading more
  assert.equal(state.isLoadingMore, true);

  applyHistoryFulfilled(state, {
    customerId: "cust_1",
    items: [
      { _id: "inv2", invoiceNo: "INV-002", grandTotal: 200 }, // duplicate from overlap
      { _id: "inv3", invoiceNo: "INV-003", grandTotal: 150 },
      { _id: "inv4", invoiceNo: "INV-004", grandTotal: 150 },
    ],
    total: 4,
    page: 2,
    limit: 2,
    totalAmount: 600,
    append: true,
  });

  assert.equal(state.isLoadingMore, false);
  assert.equal(state.items.length, 4);
  assert.deepEqual(
    state.items.map((x) => x._id),
    ["inv1", "inv2", "inv3", "inv4"]
  );
  assert.equal(state.hasMore, false);

  // 4. Switching customerId wipes previous items immediately on pending
  applyHistoryPending(state, { customerId: "cust_2", params: { page: 1 }, append: false });
  assert.equal(state.customerId, "cust_2");
  assert.deepEqual(state.items, []);
  assert.equal(state.total, 0);
  assert.equal(state.status, "loading");

  // 5. Out-of-order stale requestId is ignored
  const staleState = { ...createInitialHistoryState(15) };
  applyHistoryPending(staleState, { customerId: "cust_1", params: { page: 1 } }, "req_new");
  applyHistoryFulfilled(
    staleState,
    { customerId: "cust_1", items: [{ _id: "stale_inv" }], total: 1, page: 1, limit: 15 },
    "req_old"
  );
  assert.equal(staleState.items.length, 0);
  assert.equal(staleState.status, "loading");

  // 6. Rejected handler preserves error cleanly
  applyHistoryRejected(state, "Network failure", { append: false });
  assert.equal(state.status, "error");
  assert.equal(state.isLoadingMore, false);
  assert.equal(state.error, "Network failure");

  // 7. Selectors read purchaseHistory and returnHistory safely
  const mockRoot = {
    customer: {
      purchaseHistory: state,
      returnHistory: createInitialHistoryState(15),
    },
  };
  assert.equal(selectCustomerPurchaseHistory(mockRoot), state);
  assert.equal(selectCustomerReturnHistory(mockRoot).limit, 15);

  // 8. Invoice drawer formatter normalizes fields expected by BillingInvoiceDetailsDrawer
  const formatted = formatPurchaseRowForInvoiceDrawer(
    {
      _id: "inv_101",
      invoiceNo: "INV-2026-101",
      date: "2026-11-30T10:30:00.000Z",
      createdAt: "2026-11-30T10:30:00.000Z",
      grandTotal: 540,
      subtotal: 500,
      discount: 10,
      tax: 50,
      paymentMethod: "Split",
      payments: [
        { paymentType: "Cash", amount: 240 },
        { paymentType: "UPI", amount: 300 },
      ],
      branchName: "Main Branch",
      status: "Paid",
      items: [{ id: "p1", name: "Dolo 650", qty: 2, rate: 250, mrp: 260, gst: 12 }],
    },
    { name: "Rohan Mehta", mobile: "9876543210" }
  );

  assert.equal(formatted.id, "inv_101");
  assert.equal(formatted.amount, 540);
  assert.equal(formatted.grandTotal, 540);
  assert.equal(formatted.paymentMode, "Split");
  assert.equal(formatted.customer, "Rohan Mehta");
  assert.equal(formatted.phone, "9876543210");
  assert.equal(formatted.branchName, "Main Branch");
  assert.equal(formatted.items[0].price, 250);

  console.log("testCustomerHistoryStore: ALL ASSERTIONS PASSED");
};

run();
