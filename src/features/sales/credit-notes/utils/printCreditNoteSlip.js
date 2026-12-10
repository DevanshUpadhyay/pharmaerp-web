// src/features/sales/credit-notes/utils/printCreditNoteSlip.js

const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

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

const cleanBatchNo = (val) =>
  String(val || "")
    .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
    .trim();

export const extractCreditNoteItemDiscounts = (it = {}) => {
  const schemePct = Number(it.schemeDiscountPct ?? it.schPct ?? 0);
  const tradePct = Number(it.discountPct ?? it.discPct ?? it.discountPercent ?? it.disc ?? 0);
  const condPct = Number(it.conditionDiscountPct ?? it.condPct ?? 0);
  const flatDisc = Number(it.discountAmount ?? (typeof it.discount === "number" ? it.discount : 0) ?? 0);

  return {
    schemePct,
    tradePct,
    condPct,
    flatDisc,
  };
};

export const printCreditNoteSlip = (creditNote) => {
  if (!creditNote) return false;

  const printWin = window.open("", "_blank", "width=920,height=720");
  if (!printWin) {
    alert("Please allow popups to print the Credit Note Slip.");
    return false;
  }

  const isSupplier =
    creditNote.partyType === "SUPPLIER" ||
    Boolean(creditNote.supplierId) ||
    creditNote.source === "PURCHASE_RETURN";

  const partyName = isSupplier
    ? creditNote.supplierId?.businessName || creditNote.supplierName || "Supplier"
    : (typeof creditNote.customerId === "object"
        ? creditNote.customerId?.name
        : null) ||
      creditNote.customerName ||
      "Customer";

  const partyPhone = isSupplier
    ? creditNote.supplierId?.mobile ||
      creditNote.supplierPhone ||
      creditNote.supplierId?.phone ||
      ""
    : (typeof creditNote.customerId === "object"
        ? creditNote.customerId?.mobile || creditNote.customerId?.phone
        : null) ||
      creditNote.customerPhone ||
      "";

  const partyGst = isSupplier
    ? creditNote.supplierId?.gstNumber || creditNote.supplierGst || ""
    : (typeof creditNote.customerId === "object"
        ? creditNote.customerId?.gstNumber || creditNote.customerId?.gst
        : null) ||
      creditNote.customerGst ||
      "";

  const branchName =
    (typeof creditNote.branchId === "object" ? creditNote.branchId?.name : "") ||
    "Main Branch";

  const items = Array.isArray(creditNote.items) ? creditNote.items : [];
  const docNo = creditNote.creditNoteNo || "CN-SLIP";
  const issueDate = creditNote.issueDate || creditNote.date || creditNote.createdAt;

  const itemsHtml = items
    .map((it, idx) => {
      const qty = Number(it.quantity ?? it.qty ?? it.returnQty ?? 1);
      const rate = Number(it.unitPrice ?? it.rate ?? 0);
      const gstPct = Number(it.gstRate ?? it.taxRate ?? it.gstPct ?? 0);
      const totalAmt = Number(it.totalAmount ?? it.total ?? 0);

      const { schemePct, tradePct, condPct, flatDisc } =
        extractCreditNoteItemDiscounts(it);
      const discTags = [
        schemePct > 0 ? `Sch ${schemePct}%` : null,
        tradePct > 0 ? `Disc ${tradePct}%` : null,
        condPct > 0 ? `Cond ${condPct}%` : null,
        flatDisc > 0 && schemePct === 0 && tradePct === 0 && condPct === 0
          ? `₹${formatCurrency(flatDisc)}`
          : null,
      ].filter(Boolean);

      const batch = cleanBatchNo(it.batchNo || it.batchNumber || it.batch || "");
      const expiry = it.expiry || it.expiryDate || "";

      return `
        <tr>
          <td style="padding: 6px; border: 1px solid #ddd; text-align: center;">${idx + 1}</td>
          <td style="padding: 6px; border: 1px solid #ddd; font-weight: 600;">
            ${escapeHtml(it.productName || it.name || "Product Item")}
            ${it.pack ? `<div style="font-size: 10px; font-weight: normal; color: #555;">${escapeHtml(it.pack)}</div>` : ""}
          </td>
          <td style="padding: 6px; border: 1px solid #ddd; font-family: monospace;">
            ${escapeHtml(batch || "—")}
            ${expiry ? `<div style="font-size: 10px; color: #666; font-family: sans-serif;">Exp: ${escapeHtml(expiry)}</div>` : ""}
          </td>
          <td style="padding: 6px; border: 1px solid #ddd; text-align: center; font-weight: bold;">${qty}</td>
          <td style="padding: 6px; border: 1px solid #ddd; text-align: right; font-family: monospace;">₹${formatCurrency(rate)}</td>
          <td style="padding: 6px; border: 1px solid #ddd; text-align: center; font-size: 10.5px;">
            ${discTags.length > 0 ? escapeHtml(discTags.join(" · ")) : "—"}
          </td>
          <td style="padding: 6px; border: 1px solid #ddd; text-align: right; font-family: monospace;">${gstPct}%</td>
          <td style="padding: 6px; border: 1px solid #ddd; text-align: right; font-weight: bold; font-family: monospace;">₹${formatCurrency(totalAmt)}</td>
        </tr>
      `;
    })
    .join("");

  const totalAmount = Number(creditNote.totalAmount || 0);
  const redeemedAmount = Number(creditNote.redeemedAmount || 0);
  const balanceAmount = Number(creditNote.balanceAmount ?? totalAmount);

  printWin.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Credit Note Slip #${escapeHtml(docNo)}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 12px; color: #111; margin: 20px; }
          .header { border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start; }
          .title { font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.02em; }
          .sub { font-size: 11px; color: #555; margin-top: 2px; }
          .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px; }
          .meta-box { border: 1px solid #ddd; border-radius: 6px; padding: 10px; }
          .meta-box h4 { margin: 0 0 6px 0; font-size: 10px; text-transform: uppercase; color: #666; letter-spacing: 0.04em; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
          th { background: #f4f4f5; padding: 6px; border: 1px solid #ddd; text-align: left; font-size: 10.5px; text-transform: uppercase; color: #444; }
          .totals { margin-top: 14px; float: right; width: 280px; }
          .total-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 11.5px; }
          .grand-total { font-size: 13.5px; font-weight: 800; border-top: 2px solid #111; border-bottom: 2px solid #111; padding: 6px 0; margin-top: 6px; }
          @media print { body { margin: 0; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">${isSupplier ? "Supplier Credit Note Slip" : "Credit Note Slip"}</div>
            <div class="sub">Branch: ${escapeHtml(branchName)} · Status: ${escapeHtml(creditNote.isApproved ? "Approved" : creditNote.status || "ACTIVE")}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 15px; font-weight: 800; font-family: monospace;">#${escapeHtml(docNo)}</div>
            <div style="font-size: 11px; color: #555;">Issued: ${escapeHtml(formatDate(issueDate))}</div>
          </div>
        </div>

        <div class="meta-grid">
          <div class="meta-box">
            <h4>${isSupplier ? "Supplier Details" : "Customer Details"}</h4>
            <div style="font-size: 13px; font-weight: 700;">${escapeHtml(partyName)}</div>
            ${partyPhone ? `<div style="margin-top: 2px;">Phone: <span style="font-family: monospace;">${escapeHtml(partyPhone)}</span></div>` : ""}
            ${partyGst ? `<div>GSTIN: <strong style="font-family: monospace;">${escapeHtml(partyGst)}</strong></div>` : ""}
          </div>

          <div class="meta-box">
            <h4>Source & Reference</h4>
            <div>Origin: <strong>${
              creditNote.source === "PURCHASE_RETURN"
                ? "Purchase Return"
                : creditNote.source === "MANUAL_ADJUSTMENT" || creditNote.source === "MANUAL"
                ? "Manual Adjustment"
                : "Sales Return"
            }</strong></div>
            ${creditNote.sourceReturnNo ? `<div>Return Voucher #: <strong style="font-family: monospace;">${escapeHtml(creditNote.sourceReturnNo)}</strong></div>` : ""}
            ${creditNote.originalInvoiceNo ? `<div>Original Invoice #: <span style="font-family: monospace;">${escapeHtml(creditNote.originalInvoiceNo)}</span></div>` : ""}
            ${creditNote.billingMode ? `<div>Mode: <strong>${escapeHtml(creditNote.billingMode)}</strong></div>` : ""}
          </div>
        </div>

        ${
          items.length > 0
            ? `<table>
                <thead>
                  <tr>
                    <th style="width: 28px; text-align: center;">#</th>
                    <th>Item / Product</th>
                    <th>Batch &amp; Exp</th>
                    <th style="width: 46px; text-align: center;">Qty</th>
                    <th style="width: 78px; text-align: right;">Unit Rate</th>
                    <th style="width: 135px; text-align: center;">Discounts</th>
                    <th style="width: 52px; text-align: right;">GST %</th>
                    <th style="width: 88px; text-align: right;">Net Value</th>
                  </tr>
                </thead>
                <tbody>${itemsHtml}</tbody>
              </table>`
            : ""
        }

        <div class="totals">
          ${creditNote.subtotal ? `<div class="total-row"><span>Taxable Subtotal:</span><span style="font-family: monospace;">₹${formatCurrency(creditNote.subtotal)}</span></div>` : ""}
          ${creditNote.discount ? `<div class="total-row"><span>Discount:</span><span style="font-family: monospace;">-₹${formatCurrency(creditNote.discount)}</span></div>` : ""}
          ${creditNote.tax ? `<div class="total-row"><span>GST / Tax:</span><span style="font-family: monospace;">₹${formatCurrency(creditNote.tax)}</span></div>` : ""}
          ${creditNote.roundOff ? `<div class="total-row"><span>Round Off:</span><span style="font-family: monospace;">₹${formatCurrency(creditNote.roundOff)}</span></div>` : ""}
          <div class="total-row grand-total">
            <span>Total Credit Value:</span>
            <span style="font-family: monospace;">₹${formatCurrency(totalAmount)}</span>
          </div>
          <div class="total-row" style="margin-top: 4px;">
            <span>Redeemed:</span>
            <span style="font-family: monospace;">₹${formatCurrency(redeemedAmount)}</span>
          </div>
          <div class="total-row" style="font-weight: 700;">
            <span>Usable Balance:</span>
            <span style="font-family: monospace;">₹${formatCurrency(balanceAmount)}</span>
          </div>
        </div>

        ${
          creditNote.notes || creditNote.approvalNote
            ? `<div style="clear: both; margin-top: 18px; padding-top: 10px; border-top: 1px dashed #ccc; font-size: 11px; color: #444;">
                ${creditNote.notes ? `<div><strong>Notes:</strong> ${escapeHtml(creditNote.notes)}</div>` : ""}
                ${creditNote.approvalNote ? `<div><strong>Approval Note:</strong> ${escapeHtml(creditNote.approvalNote)}</div>` : ""}
              </div>`
            : ""
        }

        <div style="clear: both; margin-top: 36px; padding-top: 16px; display: flex; justify-content: space-between; font-size: 11px;">
          <div>Prepared By: ___________________</div>
          <div>Authorised Signatory: ___________________</div>
        </div>

        <script>
          window.onload = function() { window.print(); };
        </script>
      </body>
    </html>
  `);
  printWin.document.close();
  return true;
};

export default printCreditNoteSlip;

