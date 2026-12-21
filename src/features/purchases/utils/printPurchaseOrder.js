// src/features/purchases/utils/printPurchaseOrder.js

const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatCurrency = (val) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatAddress = (addr) => {
  if (!addr) return "";
  if (typeof addr === "string") return addr;
  return [
    addr.addressLine1 || addr.street,
    addr.addressLine2,
    addr.city,
    addr.district,
    addr.state,
    addr.pincode,
  ]
    .filter(Boolean)
    .join(", ");
};

const buildPurchaseOrderHtml = (po, company = null) => {
  const supplier = po.supplier || {};
  const branch = po.branch || {};
  const items = Array.isArray(po.items) ? po.items : [];
  const totals = po.totals || {};

  const totalQty = items.reduce((sum, it) => sum + (Number(it.orderedQty) || 0), 0);
  const grandTotal = Number(
    totals.grandTotal ??
      items.reduce(
        (sum, it) => sum + (Number(it.orderedQty) || 0) * (Number(it.rate) || 0),
        0
      )
  );

  const companyName = company?.name || company?.legalName || "Buyer Pharmacy";
  const companyAddr = formatAddress(company?.address);
  const companyGst = company?.gstin || company?.gstNumber || "";
  const companyPhone = company?.phone || company?.mobile || "";

  const rowsHtml =
    items.length === 0
      ? `<tr><td colspan="7" class="empty">No line items in this purchase order.</td></tr>`
      : items
          .map(
            (it, idx) => `
          <tr>
            <td class="num">${idx + 1}</td>
            <td>
              <div class="prod">${escapeHtml(it.productName || "Item")}</div>
              ${it.sku ? `<div class="sku">SKU: ${escapeHtml(it.sku)}</div>` : ""}
            </td>
            <td>${escapeHtml(it.pack || "—")}</td>
            <td class="num">${escapeHtml(it.orderedQty ?? 0)}</td>
            <td class="num">${escapeHtml(it.billedQty ?? 0)}</td>
            <td class="num">₹${escapeHtml(formatCurrency(it.rate))}</td>
            <td class="num bold">₹${escapeHtml(
              formatCurrency(
                it.lineTotal ?? (Number(it.orderedQty) || 0) * (Number(it.rate) || 0)
              )
            )}</td>
          </tr>
        `
          )
          .join("");

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Purchase Order - ${escapeHtml(po.poNumber || po.orderNo || "PO")}</title>
    <style>
      @page { size: A4; margin: 14mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 18px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #0f172a;
        background: #ffffff;
        font-size: 12px;
        line-height: 1.45;
      }
      .header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        border-bottom: 2px solid #0f172a;
        padding-bottom: 12px;
        margin-bottom: 14px;
      }
      .company-name { font-size: 18px; font-weight: 800; color: #0f172a; }
      .muted { color: #475569; font-size: 11px; margin-top: 2px; }
      .doc-box { text-align: right; }
      .doc-title {
        font-size: 16px;
        font-weight: 800;
        letter-spacing: 0.06em;
        color: #0f172a;
      }
      .status-pill {
        display: inline-block;
        margin-top: 4px;
        padding: 2px 8px;
        border-radius: 4px;
        border: 1px solid #0f172a;
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin-bottom: 14px;
      }
      .card {
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 10px 12px;
        background: #f8fafc;
      }
      .kicker {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #475569;
        margin-bottom: 4px;
      }
      .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 14px;
      }
      th, td {
        border: 1px solid #cbd5e1;
        padding: 7px 8px;
        vertical-align: top;
      }
      th {
        background: #f1f5f9;
        font-size: 10.5px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #334155;
        text-align: left;
      }
      th.num, td.num { text-align: right; font-family: ui-monospace, monospace; }
      .prod { font-weight: 600; color: #0f172a; }
      .sku { font-size: 10px; color: #64748b; font-family: ui-monospace, monospace; }
      .bold { font-weight: 700; }
      .empty { text-align: center; color: #64748b; padding: 18px; }
      .summary {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        margin-top: 8px;
      }
      .notes {
        flex: 1;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 9px 11px;
        font-size: 11px;
        color: #334155;
        min-height: 54px;
      }
      .totals-box {
        min-width: 240px;
        border: 1.5px solid #0f172a;
        border-radius: 6px;
        padding: 10px 12px;
        background: #f8fafc;
      }
      .total-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 4px;
        font-size: 11.5px;
      }
      .total-grand {
        display: flex;
        justify-content: space-between;
        border-top: 1.5px solid #0f172a;
        padding-top: 6px;
        margin-top: 6px;
        font-size: 14px;
        font-weight: 800;
      }
      .footer-sign {
        margin-top: 28px;
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        font-size: 11px;
        color: #475569;
      }
      .sign-line {
        border-top: 1px solid #0f172a;
        padding-top: 4px;
        min-width: 180px;
        text-align: center;
        color: #0f172a;
        font-weight: 600;
      }
      @media print {
        body { padding: 0; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; }
      }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <div class="company-name">${escapeHtml(companyName)}</div>
        ${branch?.name ? `<div class="muted"><strong>Branch:</strong> ${escapeHtml(branch.name)}${branch.code ? ` (${escapeHtml(branch.code)})` : ""}</div>` : ""}
        ${companyAddr ? `<div class="muted">${escapeHtml(companyAddr)}</div>` : ""}
        <div class="muted mono">
          ${[companyGst ? `GSTIN: ${escapeHtml(companyGst)}` : "", companyPhone ? `Ph: ${escapeHtml(companyPhone)}` : ""].filter(Boolean).join(" • ")}
        </div>
      </div>

      <div class="doc-box">
        <div class="doc-title">PURCHASE ORDER</div>
        <div class="mono bold" style="font-size:14px;margin-top:4px;">${escapeHtml(po.poNumber || po.orderNo || "")}</div>
        ${po.orderNo && po.orderNo !== po.poNumber ? `<div class="muted mono">SO Ref: ${escapeHtml(po.orderNo)}</div>` : ""}
        <div class="status-pill">${escapeHtml(po.status || "DRAFT")}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="card">
        <div class="kicker">Supplier Vendor</div>
        <div style="font-size:13.5px;font-weight:700;">${escapeHtml(supplier.businessName || "Supplier")}</div>
        <div class="muted mono">
          ${[supplier.supplierCode ? `Code: ${escapeHtml(supplier.supplierCode)}` : "", supplier.mobile ? `Ph: ${escapeHtml(supplier.mobile)}` : ""].filter(Boolean).join(" • ")}
        </div>
        ${supplier.gstNumber ? `<div class="muted mono">GSTIN: ${escapeHtml(supplier.gstNumber)}</div>` : ""}
      </div>

      <div class="card">
        <div class="kicker">Order Details</div>
        <div><strong>Order Date:</strong> <span class="mono">${escapeHtml(formatDate(po.orderDate))}</span></div>
        <div><strong>Expected Delivery:</strong> <span class="mono">${escapeHtml(formatDate(po.expectedDelivery))}</span></div>
        <div><strong>Supplier Panel:</strong> ${po.status === "DRAFT" ? "Draft (Not Sent Yet)" : po.isSyncedToPanel ? "Synced to Supplier Sales Orders" : "ERP Record"}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="num" style="width:36px;">#</th>
          <th>Medicine / Product</th>
          <th style="width:90px;">Pack</th>
          <th class="num" style="width:80px;">Ordered</th>
          <th class="num" style="width:70px;">Billed</th>
          <th class="num" style="width:95px;">Est. Rate</th>
          <th class="num" style="width:110px;">Line Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary">
      <div class="notes">
        <div class="kicker">Notes / Delivery Instructions</div>
        <div>${escapeHtml(po.notes || "None")}</div>
      </div>

      <div class="totals-box">
        <div class="total-row">
          <span>Total Line Items</span>
          <span class="mono bold">${items.length}</span>
        </div>
        <div class="total-row">
          <span>Total Ordered Qty</span>
          <span class="mono bold">${totalQty}</span>
        </div>
        <div class="total-grand">
          <span>Estimated Total</span>
          <span class="mono">₹${escapeHtml(formatCurrency(grandTotal))}</span>
        </div>
      </div>
    </div>

    <div class="footer-sign">
      <div>Printed on ${escapeHtml(new Date().toLocaleString("en-IN"))}</div>
      <div class="sign-line">For ${escapeHtml(companyName)}</div>
    </div>
  </body>
</html>`;
};

const printViaHiddenIframe = (html) => {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(() => iframe.remove(), 1000);
    }
  }, 200);

  return true;
};

export const printPurchaseOrder = (po, company = null) => {
  if (!po) return false;
  const html = buildPurchaseOrderHtml(po, company);

  const win = window.open("", "_blank", "width=920,height=720");
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 220);
    return true;
  }

  return printViaHiddenIframe(html);
};

export default printPurchaseOrder;

