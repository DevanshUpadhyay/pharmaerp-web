import assert from "node:assert/strict";
import {
  SALARY_PAYMENT_NATURE,
  SALARY_PAYMENT_SPLIT_MODE,
  SALARY_SETTLEMENT_MODE,
  computeDirectSalaryPreview,
  computeSplitAmounts,
  generateSalaryIdempotencyKey,
  resolveSalaryDisplayStatus,
  getDefaultSalaryMonthIST,
  formatSalaryMonthLabel,
  getSalaryMonthFilterOptions,
  normalizeSalaryNatureParam,
  mapEmployeePaymentPrefToSplitMode,
  resolveSalaryEmployeeDefaults,
  buildSalaryJournalPreviewLines,
  computeEmployeeLedgerImpact,
} from "../src/features/finance/salaries/constants/salary.constant.js";

// 1. Direct SALARY with advance adjustment
{
  const calc = computeDirectSalaryPreview({
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    salaryAmount: 16000,
    advanceRecoveredAmount: 2000,
    employeeAdvanceBalance: 3500,
  });
  assert.equal(calc.salaryAmount, 16000);
  assert.equal(calc.earnedExpenseAmount, 16000);
  assert.equal(calc.advanceRecoveredAmount, 2000);
  assert.equal(calc.netPayable, 14000);
  assert.equal(calc.isAdvance, false);
}

// 2. Advance recovery clamps safely to employee held advanceBalance
{
  const calc = computeDirectSalaryPreview({
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    salaryAmount: 12000,
    advanceRecoveredAmount: 5000,
    employeeAdvanceBalance: 1500,
  });
  assert.equal(calc.advanceRecoveredAmount, 1500);
  assert.equal(calc.netPayable, 10500);
}

// 3. ADVANCE marks asset flag and zero P&L earnedExpenseAmount
{
  const calc = computeDirectSalaryPreview({
    paymentNature: SALARY_PAYMENT_NATURE.ADVANCE,
    salaryAmount: 2500,
    advanceRecoveredAmount: 500,
  });
  assert.equal(calc.isAdvance, true);
  assert.equal(calc.earnedExpenseAmount, 0);
  assert.equal(calc.netPayable, 2500);
}

// 4. Split (50% Cash + 50% Bank) and custom Split math sums identically to Net Payable
{
  assert.equal(SALARY_PAYMENT_SPLIT_MODE.SPLIT, "SPLIT");
  const halfEven = computeSplitAmounts({ netPayable: 14000, mode: "half" });
  assert.equal(halfEven.cashAmount, 7000);
  assert.equal(halfEven.bankAmount, 7000);

  // Odd rupee favors whole-rupee Cash note amount while Bank picks up exact remainder
  const halfOdd = computeSplitAmounts({ netPayable: 1001, mode: "half" });
  assert.equal(halfOdd.cashAmount, 500);
  assert.equal(halfOdd.bankAmount, 501);

  const customCash = computeSplitAmounts({ netPayable: 14000, cashAmount: 4500, mode: "cash" });
  assert.equal(customCash.cashAmount, 4500);
  assert.equal(customCash.bankAmount, 9500);

  const customBank = computeSplitAmounts({ netPayable: 14000, bankAmount: 10000, mode: "bank" });
  assert.equal(customBank.cashAmount, 4000);
  assert.equal(customBank.bankAmount, 10000);
}

// 5. Idempotency key prefix
assert.ok(generateSalaryIdempotencyKey().startsWith("sal-"));

// 6. Salary display status resolver (prevents undefined status/variant bugs)
{
  assert.deepEqual(resolveSalaryDisplayStatus({ status: "CANCELLED", paymentStatus: "PAID" }), {
    label: "Cancelled",
    color: "error",
  });
  assert.deepEqual(resolveSalaryDisplayStatus({ status: "DRAFT" }), {
    label: "Draft",
    color: "warning",
  });
  assert.deepEqual(resolveSalaryDisplayStatus({ status: "POSTED", paymentStatus: "PAID" }), {
    label: "Paid",
    color: "success",
  });
  assert.deepEqual(resolveSalaryDisplayStatus({ status: "POSTED", paymentStatus: "PARTIAL" }), {
    label: "Partial",
    color: "warning",
  });
  assert.deepEqual(resolveSalaryDisplayStatus({ status: "POSTED", paymentStatus: "UNPAID" }), {
    label: "Unpaid",
    color: "error",
  });
  // Numeric fallback when paymentStatus is absent
  assert.deepEqual(
    resolveSalaryDisplayStatus({ status: "POSTED", paidAmount: 5000, dueAmount: 0 }),
    { label: "Paid", color: "success" }
  );
  assert.deepEqual(
    resolveSalaryDisplayStatus({ status: "POSTED", paidAmount: 2000, dueAmount: 3000 }),
    { label: "Partial", color: "warning" }
  );
  assert.deepEqual(
    resolveSalaryDisplayStatus({ status: "POSTED", paidAmount: 0, dueAmount: 3000 }),
    { label: "Unpaid", color: "error" }
  );
}

// 7. IST month default and month filter dropdown options
{
  // 2026-12-31T18:35:00Z is 2027-01-01 00:05 IST
  assert.equal(getDefaultSalaryMonthIST(new Date("2026-12-31T18:35:00.000Z")), "2027-01");
  // 2026-12-19T18:29:00Z is 2026-12-19 23:59 IST
  assert.equal(getDefaultSalaryMonthIST(new Date("2026-12-19T18:29:00.000Z")), "2026-12");

  assert.equal(formatSalaryMonthLabel("2026-12"), "Dec 2026");
  assert.equal(formatSalaryMonthLabel("2027-01"), "Jan 2027");

  const opts = getSalaryMonthFilterOptions({
    currentMonth: "2026-12",
    existingSalaries: [{ salaryMeta: { payPeriodMonth: "2024-03" } }],
    monthsBack: 6,
  });
  assert.deepEqual(opts[0], { value: "all", label: "All Months" });
  const currentOpt = opts.find((o) => o.value === "2026-12");
  assert.deepEqual(currentOpt, { value: "2026-12", label: "Dec 2026 (Current)" });
  const oldOpt = opts.find((o) => o.value === "2024-03");
  assert.deepEqual(oldOpt, { value: "2024-03", label: "Mar 2024" });
  assert.equal(opts[opts.length - 1].value, "2024-03");
}

// 8. RecordSalaryDialog nature normalization, preference mapping, defaults & GL preview helpers
{
  assert.equal(normalizeSalaryNatureParam("ADVANCE"), SALARY_PAYMENT_NATURE.ADVANCE);
  assert.equal(normalizeSalaryNatureParam("SALARY_ADVANCE"), SALARY_PAYMENT_NATURE.ADVANCE);
  assert.equal(normalizeSalaryNatureParam("MONTHLY_SALARY"), SALARY_PAYMENT_NATURE.SALARY);
  assert.equal(normalizeSalaryNatureParam(""), SALARY_PAYMENT_NATURE.SALARY);

  assert.equal(mapEmployeePaymentPrefToSplitMode("SPLIT"), SALARY_PAYMENT_SPLIT_MODE.SPLIT);
  assert.equal(mapEmployeePaymentPrefToSplitMode("UPI"), SALARY_PAYMENT_SPLIT_MODE.BANK);
  assert.equal(mapEmployeePaymentPrefToSplitMode("BANK_TRANSFER"), SALARY_PAYMENT_SPLIT_MODE.BANK);
  assert.equal(mapEmployeePaymentPrefToSplitMode("CASH"), SALARY_PAYMENT_SPLIT_MODE.CASH);
  assert.equal(
    mapEmployeePaymentPrefToSplitMode("CASH", true),
    SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
  );
  assert.equal(mapEmployeePaymentPrefToSplitMode("SPLIT", true), SALARY_PAYMENT_SPLIT_MODE.SPLIT);
  assert.equal(
    mapEmployeePaymentPrefToSplitMode("BANK_TRANSFER", true),
    SALARY_PAYMENT_SPLIT_MODE.BANK
  );

  const hqCashDefaults = resolveSalaryEmployeeDefaults({
    employee: {
      advanceBalance: 0,
      salaryConfig: {
        baseSalary: 14000,
        defaultPaymentPreference: "CASH",
      },
    },
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    isBusinessLevel: true,
  });
  assert.equal(hqCashDefaults.paymentSplitMode, SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH);
  assert.equal(hqCashDefaults.cashAmount, 14000);
  assert.equal(hqCashDefaults.bankAmount, 0);

  const hqNullDefaults = resolveSalaryEmployeeDefaults({
    employee: null,
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    isBusinessLevel: true,
  });
  assert.equal(hqNullDefaults.paymentSplitMode, SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH);

  const hqGl = buildSalaryJournalPreviewLines({
    salaryAmount: 14000,
    isAdvance: false,
    employeeName: "Amit Store Staff",
    employeeCode: "EMP-2026-00012",
    cashShare: 14000,
    bankShare: 0,
    cashPartition: "company",
  });
  assert.equal(hqGl.isBalanced, true);
  assert.equal(hqGl.lines[3].code, "CCASH");
  assert.equal(hqGl.lines[3].label, "Company Cash (HQ Pool)");

  const emp = {
    advanceBalance: 2500,
    salaryConfig: {
      baseSalary: 16000,
      defaultPaymentPreference: "SPLIT",
    },
  };
  const defaults = resolveSalaryEmployeeDefaults({
    employee: emp,
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
  });
  assert.equal(defaults.salaryAmount, "16000");
  assert.equal(defaults.advanceRecoveredAmount, "2500");
  assert.equal(defaults.netPayable, 13500);
  assert.equal(defaults.paymentSplitMode, SALARY_PAYMENT_SPLIT_MODE.SPLIT);
  assert.equal(defaults.cashAmount, 6750);
  assert.equal(defaults.bankAmount, 6750);

  const advDefaults = resolveSalaryEmployeeDefaults({
    employee: emp,
    paymentNature: SALARY_PAYMENT_NATURE.ADVANCE,
  });
  assert.equal(advDefaults.salaryAmount, "");
  assert.equal(advDefaults.advanceRecoveredAmount, "0");
  assert.equal(advDefaults.netPayable, 0);

  const gl = buildSalaryJournalPreviewLines({
    salaryAmount: 16000,
    isAdvance: false,
    employeeName: "Priya Pharmacist",
    employeeCode: "EMP-2026-00009",
    cashShare: 6750,
    bankShare: 6750,
    cashPartition: "running",
    bankAccountName: "HDFC Main",
    paymentMode: "UPI",
  });
  assert.equal(gl.isBalanced, true);
  assert.equal(gl.totalDebit, 29500);
  assert.equal(gl.totalCredit, 29500);
  assert.equal(gl.lines.length, 5);
  assert.equal(gl.lines[0].code, "SALARY-EXPENSE");
  assert.equal(gl.lines[1].code, "EMP-2026-00009");
  assert.equal(gl.lines[2].code, "EMP-2026-00009");
  assert.equal(gl.lines[3].code, "BRANCH-CASH");
  assert.equal(gl.lines[4].label, "HDFC Main");

  // 9. UNPAID & PARTIAL settlement preview checks
  const unpaid = computeDirectSalaryPreview({
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    salaryAmount: 12000,
    advanceRecoveredAmount: 5000,
    employeeAdvanceBalance: 5000,
    settlementMode: SALARY_SETTLEMENT_MODE.UNPAID,
  });
  assert.equal(unpaid.netPayable, 7000);
  assert.equal(unpaid.paidNow, 0);
  assert.equal(unpaid.dueAmount, 7000);

  const partial = computeDirectSalaryPreview({
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    salaryAmount: 12000,
    advanceRecoveredAmount: 5000,
    employeeAdvanceBalance: 5000,
    settlementMode: SALARY_SETTLEMENT_MODE.PARTIAL,
    paidAmount: 3000,
  });
  assert.equal(partial.netPayable, 7000);
  assert.equal(partial.paidNow, 3000);
  assert.equal(partial.dueAmount, 4000);

  // 10. Personal ledger before/after impact calculation
  const impactAfterUnpaid = computeEmployeeLedgerImpact({
    employee: { ledgerStanding: { totalDebit: 5000, totalCredit: 0 } },
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    salaryAmount: 12000,
    paidNow: 0,
  });
  assert.equal(impactAfterUnpaid.balanceType, "cr");
  assert.equal(impactAfterUnpaid.outstandingAmount, 7000);
  assert.equal(impactAfterUnpaid.payableBalance, 7000);
  assert.equal(impactAfterUnpaid.advanceBalance, 0);

  const impactAfterPartial = computeEmployeeLedgerImpact({
    employee: { ledgerStanding: { totalDebit: 5000, totalCredit: 0 } },
    paymentNature: SALARY_PAYMENT_NATURE.SALARY,
    salaryAmount: 12000,
    paidNow: 3000,
  });
  assert.equal(impactAfterPartial.balanceType, "cr");
  assert.equal(impactAfterPartial.outstandingAmount, 4000);
}

console.log("PASS: testSalaryStore assertions");
