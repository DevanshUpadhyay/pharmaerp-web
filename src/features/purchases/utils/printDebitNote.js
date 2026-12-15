// src/features/purchases/utils/printDebitNote.js
import {
  calculatePurchaseReturnLine,
  groupPurchaseReturnBoxes,
} from "./purchaseReturnCalc";

const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const formatDate = (d) => {
  if (!d) return new Date().toLocaleDateString("en-IN");
  const parsed = new Date(d);
  return isNaN(parsed.getTime())
    ? String(d)
    : parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const formatAddress = (addr) => {
  if (!addr) return "";
  if (typeof addr === "string") return addr;
  return [
    addr.addressLine1 || addr.street,
    addr.addressLine2,
    addr.city,
    addr.state,
    addr.pincode,
  ]
    .filter(Boolean)
    .join(", ");
};

/**
 * Open a clean, print-ready GST Section 34 Debit Note / Credit Note voucher window.
 * Supports both persisted PurchaseReturn records and pre-save drafts.
 */
export const printPurchaseReturnDebitNote = (
  purchaseReturn,
  options = {}
) => {
  if (!purchaseReturn) return false;

  const printWin = window.open("", "_blank", "width=900,height=700");
  if (!printWin) {
    alert("Please allow popups to print the Debit Note.");
    return false;
  }

  const supplier =
    purchaseReturn.supplierId && typeof purchaseReturn.supplierId === "object"
      ? purchaseReturn.supplierId
      : purchaseReturn.supplier && typeof purchaseReturn.supplier === "object"
      ? purchaseReturn.supplier
      : {};

  const supplierName =
    supplier.businessName ||
    supplier.name ||
    purchaseReturn.supplierName ||
    "Supplier";
  const supplierGst = supplier.gstNumber || purchaseReturn.supplierGst || "";
  const supplierDl = supplier.drugLicenseNumber || "";
  const supplierAddress = formatAddress(supplier.address);

  const branch =
    (purchaseReturn.branchId && typeof purchaseReturn.branchId === "object"
      ? purchaseReturn.branchId
      : options.originBranch) || {};
  const company =
    (purchaseReturn.companyId && typeof purchaseReturn.companyId === "object"
      ? purchaseReturn.companyId
      : options.originCompany) || {};

  const isInterBranch = Boolean(purchaseReturn.isInterBranch || purchaseReturn.sourceBranchId);
  const isCreditNote =
    options.mode === "CREDIT_NOTE" ||
    (!options.mode && purchaseReturn.settlementType === "CREDIT_NOTE");
  const docTitle = isCreditNote
    ? isInterBranch
      ? "INTER-BRANCH CREDIT NOTE / RETURN"
      : "SUPPLIER CREDIT NOTE / PURCHASE RETURN"
    : "GST DEBIT NOTE / PURCHASE RETURN";
  const docNo =
    (isCreditNote
      ? (purchaseReturn.creditNoteNo || purchaseReturn.debitNoteNo)
      : (purchaseReturn.debitNoteNo || purchaseReturn.creditNoteNo)) ||
    purchaseReturn.returnNo ||
    "DN-DRAFT";

  const items = Array.isArray(purchaseReturn.items) ? purchaseReturn.items : [];
  const { supplierGroups, totals: boxGroupTotals } = groupPurchaseReturnBoxes(
    items,
    purchaseReturn
  );

  const computedTaxable = boxGroupTotals.totalTaxable;
  const computedGst = boxGroupTotals.totalGst;

  const conditionTablesHtml = supplierGroups
    .map((supGroup) => {
      const boxesHtml = supGroup.boxes
        .map((box) => {
          const conditionSections =
            box.activeConditions.length > 0 ? box.activeConditions : box.conditions;

          const boxBodyHtml = conditionSections
            .map((cond) => {
              const condBandStyle =
                cond.key === "FRESH"
                  ? "background: #ecfdf5; color: #065f46;"
                  : cond.key === "BROKEN"
                  ? "background: #fef2f2; color: #991b1b;"
                  : "background: #fffbeb; color: #92400e;";

              const rowsHtml =
                cond.items.length > 0
                  ? cond.items
                      .map((item, idx) => {
                        const qty = Number(item.returnQty || 0);
                        const rate = Number(item.rate || 0);
                        const gstPct = Number(item.gstPct || 0);
                        const meta = item._resolvedMeta || {};
                        const sums = item._lineSums || calculatePurchaseReturnLine(item);
                        const lineTotal = sums.lineTotal ?? 0;

                        const discTags = [
                          Number(item.schemeDiscountPct || 0) > 0
                            ? `Sch ${Number(item.schemeDiscountPct)}%`
                            : null,
                          Number(item.discountPct || 0) > 0
                            ? `Disc ${Number(item.discountPct)}%`
                            : null,
                          Number(item.conditionDiscountPct || 0) > 0
                            ? `Cond ${Number(item.conditionDiscountPct)}%`
                            : null,
                        ].filter(Boolean);

                        return `
                          <tr>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; text-align: center;">${idx + 1}</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; font-weight: bold;">
                              ${escapeHtml(meta.productName || item.productName || item.name || "Product")}
                              ${item.pack ? `<span style="font-size: 10.5px; font-weight: normal; color: #555;"> (${escapeHtml(item.pack)})</span>` : ""}
                            </td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; font-family: monospace; text-align: center; font-size: 10.5px;">${escapeHtml(meta.rack || "—")}</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; font-family: monospace;">${escapeHtml(meta.batchNo || "-")}</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; text-align: center;">${escapeHtml(item.expiry || "-")}</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; text-align: center; font-weight: bold;">${qty}</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; text-align: right; font-family: monospace;">₹${rate.toFixed(2)}</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; text-align: center; font-size: 10px;">${discTags.length > 0 ? escapeHtml(discTags.join(" · ")) : "—"}</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; text-align: right;">${gstPct}%</td>
                            <td style="padding: 5px 6px; border: 1px solid #ddd; text-align: right; font-weight: bold; font-family: monospace;">₹${lineTotal.toFixed(2)}</td>
                          </tr>
                        `;
                      })
                      .join("")
                  : "";

              return `
                <tr>
                  <td colspan="10" style="padding: 4px 8px; border: 1px solid #ddd; font-weight: 700; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.03em; ${condBandStyle}">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                      <span>${escapeHtml(cond.label)} (${cond.itemCount})</span>
                      <span style="font-family: monospace;">Qty: ${cond.totalQty} · ₹${cond.totalAmount.toFixed(2)}</span>
                    </div>
                  </td>
                </tr>
                ${rowsHtml}
              `;
            })
            .join("");

          return `
            <div class="box-section" style="margin-top: 8px; border: 1px solid #cbd5e1; border-radius: 5px; overflow: hidden;">
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: #f1f5f9; border-bottom: 1px solid #cbd5e1; font-size: 11.5px; font-weight: 800; color: #0f172a;">
                <span>BOX ${box.boxNumber} &middot; Company: ${escapeHtml(box.companyName)}</span>
                <span style="font-family: monospace; font-size: 11px;">
                  ${box.itemCount} items &middot; Qty: ${box.totalQty} &middot; Box Total: ₹${box.totalAmount.toFixed(2)}
                </span>
              </div>
              <table style="margin-top: 0;">
                <thead>
                  <tr>
                    <th style="width: 28px; text-align: center;">#</th>
                    <th>Medicine &amp; Pack</th>
                    <th style="width: 65px; text-align: center;">Rack</th>
                    <th>Batch</th>
                    <th style="text-align: center;">Expiry</th>
                    <th style="width: 42px; text-align: center;">Qty</th>
                    <th style="width: 72px; text-align: right;">Rate</th>
                    <th style="width: 105px; text-align: center;">Discounts</th>
                    <th style="width: 44px; text-align: right;">GST %</th>
                    <th style="width: 82px; text-align: right;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${boxBodyHtml}
                </tbody>
                <tfoot>
                  <tr style="background: #f8fafc; font-weight: 800;">
                    <td colspan="5" style="padding: 6px 8px; border: 1px solid #ddd; text-align: right; font-size: 11px; text-transform: uppercase;">
                      Box ${box.boxNumber} Total (${escapeHtml(box.companyName)})
                    </td>
                    <td style="padding: 6px; border: 1px solid #ddd; text-align: center; font-family: monospace;">${box.totalQty}</td>
                    <td colspan="3" style="padding: 6px; border: 1px solid #ddd;"></td>
                    <td style="padding: 6px; border: 1px solid #ddd; text-align: right; font-family: monospace; font-size: 11.5px;">₹${box.totalAmount.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `;
        })
        .join("");

      return `
        <div class="supplier-section" style="margin-top: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: #1e293b; color: #fff; border-radius: 5px; font-size: 11.5px; font-weight: 800;">
            <span>SUPPLIER: ${escapeHtml(supGroup.supplierName)}</span>
            <span style="font-family: monospace; font-size: 11px;">
              ${supGroup.boxes.length} ${supGroup.boxes.length === 1 ? "Box" : "Boxes"} &middot; Qty: ${supGroup.totalQty} &middot; Supplier Total: ₹${supGroup.totalAmount.toFixed(2)}
            </span>
          </div>
          ${boxesHtml}
        </div>
      `;
    })
    .join("");

  const taxableSubtotal =
    purchaseReturn.taxableSubtotal !== undefined
      ? Number(purchaseReturn.taxableSubtotal)
      : computedTaxable;
  const totalGst =
    purchaseReturn.totalGst !== undefined
      ? Number(purchaseReturn.totalGst)
      : computedGst;
  const rawGrandTotal = taxableSubtotal + totalGst;
  const grandTotal =
    purchaseReturn.grandTotal !== undefined
      ? Number(purchaseReturn.grandTotal)
      : Math.round(rawGrandTotal);
  const roundOff =
    purchaseReturn.roundOff !== undefined
      ? Number(purchaseReturn.roundOff)
      : grandTotal - rawGrandTotal;

  const shipping = purchaseReturn.shippingDetails || {};
  const courierName = options.courierName ?? shipping.courierName ?? "";
  const trackingNo = options.trackingNo ?? shipping.trackingNo ?? "";
  const boxCount = options.boxCount ?? shipping.boxCount ?? 0;

  printWin.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${isCreditNote ? "Credit Note" : "Debit Note"} #${docNo}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 12px; color: #111; margin: 20px; }
          .header { border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
          .title { font-size: 18px; font-weight: 800; text-transform: uppercase; margin-bottom: 4px; }
          .subtitle { font-size: 11px; color: #555; }
          .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
          .meta-box { border: 1px solid #ddd; border-radius: 4px; padding: 10px; }
          .meta-box h4 { margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; color: #666; }
          .dispatch-bar { border: 1px dashed #999; background: #fafafa; border-radius: 4px; padding: 8px 10px; margin-bottom: 14px; font-size: 11px; display: flex; flex-wrap: wrap; gap: 16px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
          th { background: #f4f4f4; padding: 6px; border: 1px solid #ddd; text-align: left; }
          .totals { margin-top: 16px; float: right; width: 280px; }
          .total-row { display: flex; justify-content: space-between; padding: 4px 0; }
          .grand-total { font-size: 14px; font-weight: bold; border-top: 2px solid #111; border-bottom: 2px solid #111; padding: 6px 0; margin-top: 6px; }
          @media print {
            body { margin: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div>
              <div class="title">${docTitle}</div>
              <div class="subtitle">(Issued under Section 34 of the CGST Act, 2017)</div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 14px; font-weight: bold; font-family: monospace;">#${docNo}</div>
              <div style="color: #666;">Date: ${formatDate(purchaseReturn.returnDate)}</div>
            </div>
          </div>
        </div>

        <div class="meta-grid">
          <div class="meta-box">
            <h4>Issued To (Supplier / Vendor)</h4>
            <div style="font-size: 13px; font-weight: bold;">${supplierName}</div>
            ${supplierGst ? `<div>GSTIN: <strong>${supplierGst}</strong></div>` : ""}
            ${supplierDl ? `<div>Drug License: ${supplierDl}</div>` : ""}
            ${supplierAddress ? `<div>${supplierAddress}</div>` : ""}
          </div>

          <div class="meta-box">
            <h4>Issued By (Buyer / Dispatch Facility)</h4>
            ${company.name || company.legalName ? `<div style="font-size: 11px; font-weight: 600; color: #444;">${company.name || company.legalName}</div>` : ""}
            <div style="font-size: 13px; font-weight: bold;">${branch.name || "Main Warehouse"}</div>
            ${purchaseReturn.returnNo ? `<div>Return Memo Ref: <strong>${purchaseReturn.returnNo}</strong></div>` : ""}
            <div>Motive: <strong>${purchaseReturn.returnMotive || "EXPIRED"}</strong></div>
            ${purchaseReturn.remarks ? `<div style="color: #666; font-size: 10px;">Remarks: ${purchaseReturn.remarks}</div>` : ""}
          </div>
        </div>

        ${
          courierName || trackingNo || boxCount > 0
            ? `<div class="dispatch-bar">
                ${boxCount > 0 ? `<span><strong>Packed Boxes:</strong> ${boxCount}</span>` : ""}
                ${courierName ? `<span><strong>Courier / Transport:</strong> ${courierName}</span>` : ""}
                ${trackingNo ? `<span><strong>LR / Tracking No:</strong> <span style="font-family: monospace;">${trackingNo}</span></span>` : ""}
              </div>`
            : ""
        }

        ${conditionTablesHtml}

        <div class="totals">
          <div class="total-row">
            <span>Taxable Subtotal:</span>
            <span style="font-family: monospace;">₹${taxableSubtotal.toFixed(2)}</span>
          </div>
          <div class="total-row">
            <span>Total GST (ITC Reversal):</span>
            <span style="font-family: monospace;">₹${totalGst.toFixed(2)}</span>
          </div>
          ${
            Math.abs(roundOff) >= 0.005
              ? `<div class="total-row"><span>Round Off:</span><span style="font-family: monospace;">₹${roundOff.toFixed(2)}</span></div>`
              : ""
          }
          <div class="total-row grand-total">
            <span>Total ${isCreditNote ? "Credit" : "Debit"} Amount:</span>
            <span style="font-family: monospace;">₹${grandTotal.toFixed(2)}</span>
          </div>
        </div>

        <div style="clear: both; margin-top: 40px; padding-top: 20px; display: flex; justify-content: space-between; font-size: 11px;">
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

export default printPurchaseReturnDebitNote;

