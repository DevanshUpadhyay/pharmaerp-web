export const COMPANY_CASH_DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export const COMPANY_CASH_SOURCE_LABELS = {
  OPENING_BALANCE: "Opening Balance",
  BRANCH_TRANSFER_IN: "Branch Transfer In",
  MANUAL_DEPOSIT: "Manual Deposit",
  MANUAL_WITHDRAWAL: "Manual Withdrawal",
  EXPENSE: "Expense Payment",
  EXPENSE_PAYMENT: "Expense Settlement",
  SALARY: "Staff Salary",
  SALARY_ADVANCE: "Salary Advance",
  PURCHASE_BILL: "Purchase Bill",
  PURCHASE_PAYMENT: "Supplier Payment",
};

export const COMPANY_CASH_TRANSFER_STATUS_META = {
  PREPARED: { label: "In Transit", color: "warning" },
  RECEIVED: { label: "Received at HQ", color: "success" },
  REJECTED: { label: "Rejected & Returned", color: "error" },
  CANCELLED: { label: "Cancelled", color: "error" },
};

export const decomposeCashAmount = (amount) => {
  let rem = Math.max(0, Math.round(Number(amount) || 0));
  const map = {};
  for (const denom of COMPANY_CASH_DENOMINATIONS) {
    if (rem >= denom) {
      const count = Math.floor(rem / denom);
      rem %= denom;
      map[denom] = count;
    } else {
      map[denom] = 0;
    }
  }
  return map;
};

export const buildDenominationPayload = (qtyMap = {}) =>
  COMPANY_CASH_DENOMINATIONS.map((denom) => {
    const qty = Math.max(0, Math.floor(Number(qtyMap[denom]) || 0));
    return {
      denomination: denom,
      quantity: qty,
      subtotal: denom * qty,
    };
  }).filter((d) => d.quantity > 0);
