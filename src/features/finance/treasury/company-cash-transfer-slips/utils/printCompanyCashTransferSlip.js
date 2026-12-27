const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const formatINR = (num) =>
  `₹${(Number(num) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const printCompanyCashTransferSlip = (slip) => {
  if (!slip) return;
  const popup = window.open("", "_blank", "width=900,height=720");
  if (!popup) return;

  const fromName = slip.fromBranchId?.name || "Source Branch";
  const fromCode = slip.fromBranchId?.branchCode || slip.fromBranchId?.code || "";
  const companyName = slip.companyId?.name || slip.companyId?.legalName || "Company HQ";
  const slipDate = slip.slipDate
    ? new Date(slip.slipDate).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "—";

  const denomRows = (slip.denominations || [])
    .filter((d) => Number(d.quantity) > 0)
    .sort((a, b) => Number(b.denomination) - Number(a.denomination))
    .map(
      (d) => `
      <tr>
        <td style="padding:8px 12px;border:1px solid #d4d4d8;font-family:monospace;">₹${d.denomination}</td>
        <td style="padding:8px 12px;border:1px solid #d4d4d8;text-align:center;font-family:monospace;">${d.quantity}</td>
        <td style="padding:8px 12px;border:1px solid #d4d4d8;text-align:right;font-family:monospace;font-weight:600;">${formatINR(d.subtotal || d.denomination * d.quantity)}</td>
      </tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Company Cash Transfer Slip — ${escapeHtml(slip.slipNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #18181b; margin: 24px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #18181b; padding-bottom: 12px; margin-bottom: 18px; }
    .badge { display: inline-block; padding: 4px 10px; border: 1px solid #18181b; border-radius: 4px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 18px; }
    .box { border: 1px solid #d4d4d8; border-radius: 6px; padding: 10px 12px; background: #fafafa; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #52525b; margin-bottom: 4px; }
    .value { font-size: 13px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #f4f4f5; padding: 8px 12px; border: 1px solid #d4d4d8; font-size: 11px; text-transform: uppercase; text-align: left; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 24px; margin-top: 48px; }
    .sig-line { border-top: 1px solid #18181b; padding-top: 6px; font-size: 11px; text-align: center; color: #3f3f46; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div style="font-size:18px;font-weight:800;">BRANCH → COMPANY CASH TRANSFER SLIP</div>
      <div style="font-size:12px;color:#52525b;margin-top:4px;">${escapeHtml(companyName)}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-family:monospace;font-size:15px;font-weight:700;">${escapeHtml(slip.slipNumber)}</div>
      <div style="font-size:11px;color:#52525b;margin:4px 0;">Date: ${escapeHtml(slipDate)}</div>
      <span class="badge">${escapeHtml(slip.status || "PREPARED")}</span>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="label">From (Source Reserve Safe)</div>
      <div class="value">${escapeHtml(fromName)} ${fromCode ? `(${escapeHtml(fromCode)})` : ""}</div>
      <div style="font-size:11px;color:#52525b;margin-top:2px;">Partition: Frozen Reserve Vault</div>
    </div>
    <div class="box">
      <div class="label">To (Destination HQ Vault)</div>
      <div class="value">${escapeHtml(companyName)} — Company Cash</div>
      <div style="font-size:11px;color:#52525b;margin-top:2px;">Unified Single Cash Pool</div>
    </div>
    <div class="box">
      <div class="label">Carrier / Runner</div>
      <div class="value">${escapeHtml(slip.carrierName || "—")}</div>
    </div>
    <div class="box">
      <div class="label">Bag / Seal Reference</div>
      <div class="value" style="font-family:monospace;">${escapeHtml(slip.bagSealReference || "—")}</div>
    </div>
  </div>

  <div style="font-size:12px;font-weight:700;text-transform:uppercase;margin-bottom:4px;">Cash Denomination Breakdown</div>
  <table>
    <thead>
      <tr>
        <th>Denomination</th>
        <th style="text-align:center;">Qty (Notes)</th>
        <th style="text-align:right;">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      ${denomRows}
      <tr style="background:#f4f4f5;">
        <td colspan="2" style="padding:10px 12px;border:1px solid #d4d4d8;font-weight:700;text-align:right;">Total Transfer Amount</td>
        <td style="padding:10px 12px;border:1px solid #d4d4d8;font-family:monospace;font-size:15px;font-weight:800;text-align:right;">${formatINR(slip.amount)}</td>
      </tr>
    </tbody>
  </table>

  ${slip.narration ? `<div class="box" style="margin-top:14px;"><div class="label">Narration / Remarks</div><div style="font-size:12px;">${escapeHtml(slip.narration)}</div></div>` : ""}

  <div class="sigs">
    <div class="sig-line">Branch Dispatched By</div>
    <div class="sig-line">Carrier / Runner Signature</div>
    <div class="sig-line">Company HQ Received By</div>
  </div>

  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
};
