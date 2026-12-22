// Standalone popup printer for Branch-to-Branch Cash Transfer Slips
// (index.css @media print hides app shell except #pos-printable-receipt, so we print via popup window.)

import { formatISTDate, formatISTDateTime } from "@/utils";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtINR = (val) => {
  const n = Number(val) || 0;
  return `₹${n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const BASE_STYLES = `
  * { box-sizing: border-box; }
  body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #111; margin: 24px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  h2 { font-size: 12px; margin: 16px 0 8px; text-transform: uppercase; letter-spacing: 0.04em; color: #444; }
  .muted { color: #666; font-size: 11px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
  .box { border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px; }
  .box-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #555; margin-bottom: 6px; border-bottom: 1px solid #eee; padding-bottom: 4px; }
  .row { display: flex; justify-content: space-between; gap: 10px; margin: 4px 0; }
  .label { color: #555; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #ddd; padding: 7px 8px; text-align: left; }
  th { background: #f5f5f5; font-size: 11px; text-transform: uppercase; }
  .num { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .badge { display: inline-block; padding: 2px 8px; border: 1px solid #999; border-radius: 999px; font-size: 10px; font-weight: 600; }
  .footer { display: flex; justify-content: space-between; margin-top: 40px; font-size: 11px; color: #444; gap: 16px; }
  .sig { border-top: 1px solid #888; padding-top: 6px; flex: 1; text-align: center; }
  @media print { body { margin: 12mm; } }
`;

const resolveName = (entity, fallback = "—") => {
  if (entity && typeof entity === "object") {
    return entity.fullName || entity.name || entity.legalName || entity.email || fallback;
  }
  return fallback;
};

export const printCashTransferSlip = (slip) => {
  if (!slip) return;
  const win = window.open("", "_blank", "width=880,height=720");
  if (!win) {
    alert("Please allow pop-ups to print this cash transfer slip.");
    return;
  }

  const companyName = resolveName(slip.companyId, "PharmaERP");
  const fromBranch = resolveName(slip.fromBranchId, "Sending Branch");
  const toBranch = resolveName(slip.toBranchId, "Receiving Branch");
  const fromCode = slip.fromBranchId?.branchCode || slip.fromBranchId?.code || "";
  const toCode = slip.toBranchId?.branchCode || slip.toBranchId?.code || "";

  const createdBy = resolveName(slip.createdBy, "Vault Staff");
  const receivedBy = resolveName(slip.receivedBy, "—");

  const denominations = [...(Array.isArray(slip.denominations) ? slip.denominations : [])]
    .filter((d) => Number(d?.quantity) > 0)
    .sort((a, b) => Number(b.denomination) - Number(a.denomination));

  const denomRows = denominations.length
    ? denominations
        .map((d) => {
          const val = Number(d.denomination) || 0;
          const qty = Number(d.quantity) || 0;
          const sub = Number(d.subtotal ?? val * qty);
          return `<tr>
            <td class="mono">₹${esc(val)}</td>
            <td class="num">${esc(qty)}</td>
            <td class="num">${esc(fmtINR(sub))}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="3" class="muted" style="text-align:center">No denomination breakdown recorded</td></tr>`;

  const jvs = [
    slip.dispatchJournalVoucherId && {
      label: "Step-1 Freeze & Transit JV",
      jv: slip.dispatchJournalVoucherId,
    },
    slip.receiptJournalVoucherId && {
      label: "Step-2 Running Counter Receipt JV",
      jv: slip.receiptJournalVoucherId,
    },
    slip.reversalJournalVoucherId && {
      label: "Reversal Return JV (Restored to Frozen Vault)",
      jv: slip.reversalJournalVoucherId,
    },
  ].filter((x) => x?.jv && typeof x.jv === "object");

  const jvHtml = jvs.length
    ? `<h2>Accounting Journal Trail</h2>
       <table>
         <thead><tr><th>Stage</th><th>Voucher #</th><th>Date</th><th>Status</th></tr></thead>
         <tbody>
           ${jvs
             .map(
               ({ label, jv }) => `<tr>
                 <td>${esc(label)}</td>
                 <td class="mono">${esc(jv.voucherNumber || "—")}</td>
                 <td>${esc(jv.voucherDate ? formatISTDate(jv.voucherDate) : "—")}</td>
                 <td>${esc(jv.status || "POSTED")}</td>
               </tr>`,
             )
             .join("")}
         </tbody>
       </table>`
    : "";

  const shiftLabel =
    slip.toShiftId && typeof slip.toShiftId === "object"
      ? `${slip.toShiftId.shiftNo || ""} ${slip.toShiftId.shiftName || ""}`.trim() || "Open Shift"
      : "—";

  const html = `<!doctype html><html><head><meta charset="utf-8" /><title>${esc(slip.slipNumber)} — Cash Transfer Slip</title><style>${BASE_STYLES}</style></head><body>
    <div class="header">
      <div>
        <h1>${esc(companyName)}</h1>
        <div class="muted">Branch-to-Branch Cash Transfer Slip · Frozen Reserve → Open-Shift Running Counter</div>
      </div>
      <div style="text-align:right">
        <div class="mono" style="font-size:15px;font-weight:700">${esc(slip.slipNumber || "CASH SLIP")}</div>
        <div class="muted">Slip Date: ${esc(formatISTDate(slip.slipDate || slip.createdAt))}</div>
        <div style="margin-top:4px"><span class="badge">${esc(slip.status || "PREPARED")}</span></div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="box-title">Sending Branch (Source: Frozen Vault Reserve)</div>
        <div class="row"><span class="label">Branch</span><strong>${esc(fromBranch)}${fromCode ? ` (${esc(fromCode)})` : ""}</strong></div>
        <div class="row"><span class="label">Prepared By</span><span>${esc(createdBy)}</span></div>
        <div class="row"><span class="label">Frozen At</span><span>${esc(formatISTDateTime(slip.createdAt))}</span></div>
        <div class="row"><span class="label">Carrier Name</span><span>${esc(slip.carrierName || "—")}</span></div>
        <div class="row"><span class="label">Bag Seal Ref</span><span class="mono">${esc(slip.bagSealReference || "—")}</span></div>
        <div class="row"><span class="label">Dispatch Cash Tx</span><span class="mono">${esc(slip.dispatchCashTransactionId?.transactionNumber || "—")}</span></div>
        ${
          slip.reversalCashTransactionId?.transactionNumber
            ? `<div class="row"><span class="label">Return Cash Tx (Inward)</span><span class="mono">${esc(slip.reversalCashTransactionId.transactionNumber)}</span></div>`
            : ""
        }
      </div>
      <div class="box">
        <div class="box-title">Receiving Branch (Target: Open Shift Running Drawer)</div>
        <div class="row"><span class="label">Branch</span><strong>${esc(toBranch)}${toCode ? ` (${esc(toCode)})` : ""}</strong></div>
        <div class="row"><span class="label">Received By</span><span>${esc(receivedBy)}</span></div>
        <div class="row"><span class="label">Received At</span><span>${esc(slip.receivedAt ? formatISTDateTime(slip.receivedAt) : "Pending physical confirmation")}</span></div>
        <div class="row"><span class="label">Target Shift</span><span class="mono">${esc(shiftLabel)}</span></div>
        <div class="row"><span class="label">Receipt Cash Tx</span><span class="mono">${esc(slip.receiptCashTransactionId?.transactionNumber || "—")}</span></div>
        <div class="row"><span class="label">Receipt Note</span><span>${esc(slip.receiptNote || "—")}</span></div>
        ${
          slip.status === "REJECTED" || slip.status === "CANCELLED"
            ? `<div class="row"><span class="label">${esc(slip.status === "REJECTED" ? "Rejection Reason" : "Cancellation Reason")}</span><span>${esc(slip.rejectionReason || slip.cancellationReason || "—")}</span></div>`
            : ""
        }
      </div>
    </div>

    <h2>Sealed Currency Denomination Breakdown</h2>
    <table>
      <thead><tr><th>Denomination</th><th class="num">Notes / Coins Qty</th><th class="num">Subtotal</th></tr></thead>
      <tbody>
        ${denomRows}
        <tr style="font-weight:700;background:#f5f5f5">
          <td colspan="2">Total Slip Amount (${esc(slip.sourcePartition || "frozen")} → ${esc(slip.destinationPartition || "running")})</td>
          <td class="num">${esc(fmtINR(slip.amount))}</td>
        </tr>
      </tbody>
    </table>

    ${slip.narration ? `<h2>Narration / Transfer Notes</h2><div class="box">${esc(slip.narration)}</div>` : ""}
    ${jvHtml}

    <div class="footer">
      <div class="sig">Prepared By Vault (${esc(createdBy)})</div>
      <div class="sig">Carrier Handover (${esc(slip.carrierName || "Sign & Date")})</div>
      <div class="sig">Verified &amp; Received (${esc(receivedBy !== "—" ? receivedBy : "Shift Cashier")})</div>
    </div>
    <script>window.onload = () => { window.print(); };</script>
  </body></html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
};
