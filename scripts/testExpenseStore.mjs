import assert from "node:assert/strict";
import {
  computeExpenseTotalsPreview,
  generateIdempotencyKey,
} from "../src/features/finance/expenses/constants/expense.constant.js";

// Note: expenseSlice imports Redux/RTK/API_STATUS with @/ aliases, so test pure constant math directly
// and test dedup semantics mirroring mergeUniqueById
const mergeUniqueById = (existing = [], incoming = [], replace = false) => {
  if (replace) return Array.isArray(incoming) ? [...incoming] : [];
  const seen = new Set();
  const merged = [];
  for (const item of [...(existing || []), ...(incoming || [])]) {
    const key = String(item?._id || item?.id || "");
    if (!key) {
      merged.push(item);
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
};

// 1. GST Exclusive intra-state
{
  const res = computeExpenseTotalsPreview({
    baseAmount: 1000,
    isGstApplied: true,
    gstInclusive: false,
    gstRate: 18,
    isInterState: false,
  });
  assert.equal(res.taxableAmount, 1000);
  assert.equal(res.cgstAmount, 90);
  assert.equal(res.sgstAmount, 90);
  assert.equal(res.igstAmount, 0);
  assert.equal(res.totalAmount, 1180);
}

// 2. GST Inclusive
{
  const res = computeExpenseTotalsPreview({
    baseAmount: 1180,
    isGstApplied: true,
    gstInclusive: true,
    gstRate: 18,
    isInterState: false,
  });
  assert.equal(res.taxableAmount, 1000);
  assert.equal(res.gstAmount, 180);
  assert.equal(res.totalAmount, 1180);
}

// 3. Inter-state IGST + round off
{
  const res = computeExpenseTotalsPreview({
    baseAmount: 500,
    isGstApplied: true,
    gstInclusive: false,
    gstRate: 12,
    isInterState: true,
    roundOffAmount: -0.4,
  });
  assert.equal(res.igstAmount, 60);
  assert.equal(res.cgstAmount, 0);
  assert.equal(res.totalAmount, 559.6);
}

// 4. Infinite-scroll dedup & replace
{
  const page1 = [{ _id: "1", title: "Rent" }, { _id: "2", title: "Power" }];
  const page2 = [{ _id: "2", title: "Power dup" }, { _id: "3", title: "Tea" }];
  const merged = mergeUniqueById(page1, page2, false);
  assert.equal(merged.length, 3);
  assert.deepEqual(merged.map((m) => m._id), ["1", "2", "3"]);

  const replaced = mergeUniqueById(merged, [{ _id: "9" }], true);
  assert.deepEqual(replaced.map((m) => m._id), ["9"]);
}

// 5. Idempotency key uniqueness
{
  const k1 = generateIdempotencyKey();
  const k2 = generateIdempotencyKey();
  assert.ok(k1.startsWith("exp-"));
  assert.notEqual(k1, k2);
}

console.log("PASS: testExpenseStore.mjs (5/5 assertions)");
