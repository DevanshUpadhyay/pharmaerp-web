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

const SLIP_STYLES = `
  * { box-sizing: border-box; }
  body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #111; margin: 20px; font-size: 12px; }
  .sheet { max-width: 780px; margin: 0 auto; border: 1.5px solid #222; padding: 20px; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 14px; }
  .title { font-size: 18px; font-weight: 800; margin: 0; }
  .muted { color: #555; font-size: 11px; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
  .box { border: 1px solid #d4d4d4; border-radius: 6px; padding: 10px 12px; }
  .box h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #555; margin: 0 0 6px; }
  .kv { display: flex; justify-content: space-between; margin: 3px 0; font-size: 11.5px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #d4d4d4; padding: 7px 10px; font-size: 12px; }
  th { background: #f4f4f5; text-align: left; font-size: 11px; text-transform: uppercase; }
  .num { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .net-box { margin-top: 14px; border: 1.5px solid #111; padding: 12px; display: flex; justify-content: space-between; align-items: center; background: #fafafa; }
  .sigs { display: flex; justify-content: space-between; margin-top: 42px; font-size: 11px; }
  .sig { border-top: 1px solid #666; width: 180px; text-align: center; padding-top: 6px; }
  @media print { body { margin: 8mm; } .sheet { border: none; padding: 0; } }
`;

export const printSalarySlip = (salary) => {
  if (!salary) return;
  const win = window.open("", "_blank", "width=860,height=740");
  if (!win) {
    alert("Please allow pop-ups to print this payslip.");
    return;
  }

  const companyName = salary.companyId?.legalName || salary.companyId?.name || "PharmaERP";
  const branchName = salary.branchId?.name || "Store Branch";
  const meta = salary.salaryMeta || {};
  const emp = salary.employeeId && typeof salary.employeeId === "object" ? salary.employeeId : {};
  const empName = meta.employeeNameSnapshot || emp.fullName || salary.payeeName || "Employee";
  const empCode = meta.employeeCodeSnapshot || emp.employeeCode || "—";
  const empDesig = meta.designationSnapshot || emp.designation || "Staff";
  const isAdvance = meta.paymentNature === "ADVANCE" || meta.paymentNature === "SALARY_ADVANCE";

  const payments = (salary.payments || []).filter((p) => p.status !== "CANCELLED");
  const modeSummary =
    payments.length > 0
      ? payments
          .map((p) => {
            const channelLabel =
              p.sourceType === "COMPANY_CASH"
                ? "Company Cash (HQ)"
                : p.sourceType === "CASH_COUNTER"
                  ? "Cash Counter"
                  : p.paymentMode || "Bank";
            return `${channelLabel} ${fmtINR(p.amount)}${
              p.referenceNumber ? ` (Ref: ${p.referenceNumber})` : ""
            }`;
          })
          .join(" + ")
      : "Settled via Advance";

  const cashDenomNotes = payments
    .filter(
      (p) =>
        (p.sourceType === "CASH_COUNTER" || p.sourceType === "COMPANY_CASH") &&
        Array.isArray(p.denominations)
    )
    .flatMap((p) => p.denominations)
    .filter((d) => Number(d.quantity) > 0)
    .map((d) => `₹${d.denomination}×${d.quantity}`)
    .join(", ");

  const empBank = meta.employeeBankSnapshot || {};
  const empBankLabel = [
    empBank.bankName,
    empBank.maskedAccountNumber,
    empBank.upiId ? `UPI: ${empBank.upiId}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const grossSalary = Number(meta.basePay || salary.taxableAmount || salary.totalAmount || 0);
  const advRec = Number(meta.advanceRecoveredAmount || 0);

  const html = `<!doctype html>
  <html>
  <head>
    <title>Payslip — ${esc(salary.expenseNumber)} — ${esc(empName)}</title>
    <style>${SLIP_STYLES}</style>
  </head>
  <body>
    <div class="sheet">
      <div class="header">
        <div>
          <p class="title">${esc(companyName)}</p>
          <div class="muted">Branch: ${esc(branchName)}</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:15px;font-weight:700">${isAdvance ? "SALARY ADVANCE VOUCHER" : "SALARY PAYSLIP"}</div>
          <div class="mono muted">${esc(salary.expenseNumber)} · ${
            meta.payPeriodMonth
              ? `Month: ${esc(meta.payPeriodMonth)}`
              : isAdvance
                ? "On-Account Advance"
                : "Month: —"
          }</div>
          <div class="muted">Date: ${esc(formatISTDate(salary.expenseDate))}</div>
        </div>
      </div>

      <div class="grid">
        <div class="box">
          <h3>Employee Details</h3>
          <div class="kv"><span>Name</span><strong>${esc(empName)}</strong></div>
          <div class="kv"><span>Employee Code</span><span class="mono">${esc(empCode)}</span></div>
          <div class="kv"><span>Designation</span><span>${esc(empDesig)}</span></div>
          ${empBankLabel ? `<div class="kv"><span>Employee Bank/UPI</span><span class="mono">${esc(empBankLabel)}</span></div>` : ""}
        </div>
        <div class="box">
          <h3>Payment & Ledger Info</h3>
          <div class="kv"><span>Type</span><strong>${isAdvance ? "Salary Advance" : "Salary"}</strong></div>
          <div class="kv"><span>Mode</span><span>${esc(modeSummary)}</span></div>
          ${cashDenomNotes ? `<div class="kv"><span>Cash Notes</span><span class="mono">${esc(cashDenomNotes)}</span></div>` : ""}
          <div class="kv"><span>Journal Voucher</span><span class="mono">${esc(salary.journalVoucherNumber || "—")}</span></div>
        </div>
      </div>

      ${
        isAdvance
          ? `<table>
               <thead><tr><th>Description</th><th class="num">Amount</th></tr></thead>
               <tbody>
                 <tr><td>Staff Salary Advance Disbursed (Recoverable Asset)</td><td class="num">${fmtINR(salary.paidAmount || salary.totalAmount)}</td></tr>
               </tbody>
             </table>`
          : `<table>
               <thead>
                 <tr><th>Particulars</th><th class="num">Amount</th></tr>
               </thead>
               <tbody>
                 <tr>
                   <td>Salary Amount (${esc(meta.payPeriodMonth || "Monthly")})</td>
                   <td class="num">${fmtINR(grossSalary)}</td>
                 </tr>
                 ${
                   advRec > 0
                     ? `<tr><td>Less: Staff Advance Adjusted</td><td class="num">-${fmtINR(advRec)}</td></tr>`
                     : ""
                 }
                 <tr style="font-weight:700;background:#fafafa">
                   <td>Net Salary Paid</td>
                   <td class="num">${fmtINR(salary.paidAmount ?? salary.totalAmount)}</td>
                 </tr>
               </tbody>
             </table>`
      }

      <div class="net-box">
        <div>
          <div class="muted">${isAdvance ? "Total Advance Paid" : "Net Disbursed (Cash + Bank)"}</div>
          ${salary.notes ? `<div class="muted" style="margin-top:4px">Note: ${esc(salary.notes)}</div>` : ""}
        </div>
        <div style="font-size:20px;font-weight:800" class="mono">${fmtINR(salary.paidAmount ?? salary.totalAmount ?? 0)}</div>
      </div>

      <div class="sigs">
        <div class="sig">Employee Signature</div>
        <div class="sig">Authorized Signatory</div>
      </div>
    </div>
    <script>window.onload = () => { window.print(); };</script>
  </body>
  </html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
};

export default printSalarySlip;
