// Standalone popup printer for Expense Vouchers and Expense Ledger Reports
// (index.css @media print hides app shell except #pos-printable-receipt, so we print via popup window.)

import { formatISTDate } from "@/utils";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtINR = (val) => {
  const n = Number(val) || 0;
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const BASE_STYLES = `
  * { box-sizing: border-box; }
  body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #111; margin: 24px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  h2 { font-size: 13px; margin: 16px 0 8px; text-transform: uppercase; letter-spacing: 0.04em; color: #444; }
  .muted { color: #666; font-size: 11px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
  .box { border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px; }
  .row { display: flex; justify-content: space-between; margin: 4px 0; }
  .label { color: #555; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #ddd; padding: 7px 8px; text-align: left; }
  th { background: #f5f5f5; font-size: 11px; text-transform: uppercase; }
  .num { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .badge { display: inline-block; padding: 2px 8px; border: 1px solid #999; border-radius: 999px; font-size: 10px; font-weight: 600; }
  .footer { display: flex; justify-content: space-between; margin-top: 36px; font-size: 11px; color: #444; }
  .sig { border-top: 1px solid #888; padding-top: 6px; width: 180px; text-align: center; }
  @media print { body { margin: 12mm; } }
`;

export const printExpenseVoucher = (expense) => {
  if (!expense) return;
  const win = window.open("", "_blank", "width=880,height=720");
  if (!win) {
    alert("Please allow pop-ups to print this expense voucher.");
    return;
  }

  const companyName = expense.companyId?.name || "PharmaERP";
  const branchName = expense.branchId?.name || "Head Office";
  const payments = Array.isArray(expense.payments) ? expense.payments : [];
  const jvs = Array.isArray(expense.journalVouchers) ? expense.journalVouchers : [];

  const paymentsHtml = payments.length
    ? `<h2>Payment Settlements</h2>
       <table>
         <thead><tr><th>Date</th><th>Source</th><th>Mode</th><th>Ref / Account</th><th>Status</th><th class="num">Amount</th></tr></thead>
         <tbody>
           ${payments
             .map(
               (p) => `<tr>
                 <td>${esc(formatISTDate(p.paidAt))}</td>
                 <td>${esc(p.sourceType === "CASH_COUNTER" ? `Cash (${p.cashPartition || "running"})` : "Bank Account")}</td>
                 <td>${esc(p.paymentMode)}</td>
                 <td>${esc(p.bankAccountSnapshot?.maskedAccountNumber || p.referenceNumber || p.chequeNumber || "—")}</td>
                 <td>${esc(p.status)}</td>
                 <td class="num">${esc(fmtINR(p.amount))}</td>
               </tr>`
             )
             .join("")}
         </tbody>
       </table>`
    : "";

  const jvHtml = jvs.length
    ? jvs
        .map(
          (jv) => `<h2>Journal Entry (${esc(jv.voucherNumber)} · ${esc(jv.status)})</h2>
          <table>
            <thead><tr><th>Account</th><th>Narration</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead>
            <tbody>
              ${(jv.lines || [])
                .map(
                  (l) => `<tr>
                    <td>${esc(l.accountId?.accountName || "—")} <span class="muted">(${esc(l.accountId?.accountCode || "")})</span></td>
                    <td>${esc(l.narration || "")}</td>
                    <td class="num">${l.debit ? esc(fmtINR(l.debit)) : "—"}</td>
                    <td class="num">${l.credit ? esc(fmtINR(l.credit)) : "—"}</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>`
        )
        .join("")
    : "";

  const html = `<!doctype html><html><head><meta charset="utf-8" /><title>${esc(expense.expenseNumber)} — Expense Voucher</title><style>${BASE_STYLES}</style></head><body>
    <div class="header">
      <div>
        <h1>${esc(companyName)}</h1>
        <div class="muted">${esc(branchName)} · Operating Expense Voucher</div>
      </div>
      <div style="text-align:right">
        <div class="mono" style="font-size:15px;font-weight:700">${esc(expense.expenseNumber)}</div>
        <div class="muted">Date: ${esc(formatISTDate(expense.expenseDate))}</div>
        <div style="margin-top:4px"><span class="badge">${esc(expense.status)}</span> <span class="badge">${esc(expense.paymentStatus)}</span></div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="row"><span class="label">Title</span><strong>${esc(expense.title)}</strong></div>
        <div class="row"><span class="label">Category</span><span>${esc(expense.categoryNameSnapshot)}</span></div>
        <div class="row"><span class="label">Ledger Account</span><span>${esc(expense.expenseAccountNameSnapshot)} (${esc(expense.expenseAccountCodeSnapshot)})</span></div>
        <div class="row"><span class="label">Bill Ref #</span><span>${esc(expense.billReferenceNumber || "—")}</span></div>
      </div>
      <div class="box">
        <div class="row"><span class="label">Payee / Vendor</span><strong>${esc(expense.payeeName || "—")}</strong></div>
        <div class="row"><span class="label">Phone</span><span>${esc(expense.payeePhone || "—")}</span></div>
        <div class="row"><span class="label">GSTIN</span><span class="mono">${esc(expense.payeeGstin || "—")}</span></div>
        <div class="row"><span class="label">Period</span><span>${esc(expense.periodMeta?.forMonth || "—")}</span></div>
      </div>
    </div>

    <table>
      <thead><tr><th>Component</th><th class="num">Amount</th></tr></thead>
      <tbody>
        <tr><td>Taxable Value</td><td class="num">${esc(fmtINR(expense.taxableAmount))}</td></tr>
        ${expense.cgstAmount > 0 ? `<tr><td>Input CGST (${esc(expense.gstRate / 2)}%)</td><td class="num">${esc(fmtINR(expense.cgstAmount))}</td></tr>` : ""}
        ${expense.sgstAmount > 0 ? `<tr><td>Input SGST (${esc(expense.gstRate / 2)}%)</td><td class="num">${esc(fmtINR(expense.sgstAmount))}</td></tr>` : ""}
        ${expense.igstAmount > 0 ? `<tr><td>Input IGST (${esc(expense.gstRate)}%)</td><td class="num">${esc(fmtINR(expense.igstAmount))}</td></tr>` : ""}
        ${expense.roundOffAmount ? `<tr><td>Round Off</td><td class="num">${esc(fmtINR(expense.roundOffAmount))}</td></tr>` : ""}
        <tr style="font-weight:700;background:#f5f5f5"><td>Total Expense</td><td class="num">${esc(fmtINR(expense.totalAmount))}</td></tr>
        <tr><td>Total Paid</td><td class="num">${esc(fmtINR(expense.paidAmount))}</td></tr>
        <tr><td>Balance Due</td><td class="num">${esc(fmtINR(expense.dueAmount))}</td></tr>
      </tbody>
    </table>

    ${expense.notes ? `<h2>Notes</h2><div class="box">${esc(expense.notes)}</div>` : ""}
    ${paymentsHtml}
    ${jvHtml}

    <div class="footer">
      <div class="sig">Prepared By (${esc(expense.createdByName || "Staff")})</div>
      <div class="sig">Payee Signature</div>
      <div class="sig">Authorized Signatory</div>
    </div>
    <script>window.onload = () => { window.print(); };</script>
  </body></html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
};

export const printExpenseLedgerReport = (entries = [], summary = {}, filters = {}) => {
  const win = window.open("", "_blank", "width=960,height=720");
  if (!win) {
    alert("Please allow pop-ups to print the expense ledger.");
    return;
  }

  const rowsHtml = entries
    .map(
      (e) => `<tr>
        <td>${esc(formatISTDate(e.voucherDate))}</td>
        <td class="mono">${esc(e.voucherNumber || "—")}</td>
        <td>${esc(e.accountId?.accountName || "—")}</td>
        <td>${esc(e.narration || "—")}</td>
        <td class="num">${e.debit ? esc(fmtINR(e.debit)) : "—"}</td>
        <td class="num">${e.credit ? esc(fmtINR(e.credit)) : "—"}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8" /><title>Expense Ledger Report</title><style>${BASE_STYLES}</style></head><body>
    <div class="header">
      <div>
        <h1>Expense Ledger Report</h1>
        <div class="muted">Operating Expense Accounts (Excludes COGS / Inventory Purchases)</div>
      </div>
      <div style="text-align:right">
        <div class="muted">Period: ${esc(filters.startDate || "Start")} to ${esc(filters.endDate || "Today")}</div>
        <div class="muted">Entries: ${esc(entries.length)}</div>
      </div>
    </div>

    <div class="grid" style="grid-template-columns: repeat(3, 1fr)">
      <div class="box"><div class="label">Total Debit</div><strong class="mono">${esc(fmtINR(summary.totalDebit))}</strong></div>
      <div class="box"><div class="label">Total Credit / Reversals</div><strong class="mono">${esc(fmtINR(summary.totalCredit))}</strong></div>
      <div class="box"><div class="label">Net Operating Expense</div><strong class="mono">${esc(fmtINR(summary.netExpense))}</strong></div>
    </div>

    <table>
      <thead><tr><th>Date</th><th>Voucher #</th><th>Expense Account</th><th>Narration</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead>
      <tbody>${rowsHtml || '<tr><td colspan="6" style="text-align:center;color:#666">No ledger entries found</td></tr>'}</tbody>
    </table>
    <script>window.onload = () => { window.print(); };</script>
  </body></html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
};
