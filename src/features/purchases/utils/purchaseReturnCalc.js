/**
 * Resolve default condition discount percentage based on item condition / bin / motive:
 * - Fresh Return (SELLABLE / SCRAP_FRESH / fresh_return): 0%
 * - Damaged / Broken (SCRAP_BROKEN / broken): 10%
 * - Expired (SCRAP_EXPIRED / scrap_expired / shelf_expired): 20%
 */
export const resolveConditionDiscountPct = ({ sourceBin, category, returnMotive } = {}) => {
  const cat = String(category || "").toLowerCase();
  const bin = String(sourceBin || "").toUpperCase();
  const motive = String(returnMotive || "").toUpperCase();

  if (bin === "SCRAP_BROKEN" || cat === "broken") return 10;
  if (bin === "SCRAP_EXPIRED" || cat === "scrap_expired" || cat === "shelf_expired") return 20;
  if (bin === "SELLABLE" || bin === "SCRAP_FRESH" || cat === "fresh_return") return 0;

  if (motive === "BROKEN") return 10;
  if (motive === "EXPIRED") return 20;
  return 0;
};

/**
 * Compute line amounts applying Scheme %, Trade Disc %, Condition Disc %, and GST % sequentially.
 */
export const calculatePurchaseReturnLine = (item = {}) => {
  const qty = Number(item.returnQty) || 0;
  const rate = Number(item.rate) || 0;
  const schPct = Number(item.schemeDiscountPct) || 0;
  const discPct = Number(item.discountPct) || 0;
  const condPct = Number(item.conditionDiscountPct) || 0;
  const gstPct = Number(item.gstPct) || 0;

  const lineGross = qty * rate;
  const schemeDiscountAmt = lineGross * (schPct / 100);
  const afterScheme = lineGross - schemeDiscountAmt;
  const tradeDiscountAmt = afterScheme * (discPct / 100);
  const afterTradeDisc = afterScheme - tradeDiscountAmt;
  const conditionDiscountAmt = afterTradeDisc * (condPct / 100);
  const lineTaxable = Math.max(0, afterTradeDisc - conditionDiscountAmt);
  const lineTax = (lineTaxable * gstPct) / 100;
  const lineTotal = lineTaxable + lineTax;

  return {
    lineGross,
    schemeDiscountAmt,
    tradeDiscountAmt,
    conditionDiscountAmt,
    lineTaxable,
    lineTax,
    lineTotal,
  };
};

/**
 * Returns true if the purchase return is locked from editing (approved, cancelled, ingested, quarantined, or bill-adjusted).
 */
export const isPurchaseReturnEditLocked = (ret) => {
  if (!ret) return true;
  return Boolean(
    ret.isApproved ||
      ret.approvedAt ||
      ret.status === "CANCELLED" ||
      ret.ingestionDetails?.ingestedToStore ||
      ret.scrapDetails?.quarantined ||
      ret.adjustedPurchaseBillId ||
      ret.settlementStatus === "ADJUSTED_IN_BILL"
  );
};

/**
 * Hydrate persisted PurchaseReturn items into editable terminal line items,
 * computing maxReturnable = originalReturnQty + current available stock in the same bin.
 */
export const buildEditablePurchaseReturnItems = (ret, eligibleBatches = []) => {
  if (!ret || !Array.isArray(ret.items)) return [];
  const supplier = ret.supplierId && typeof ret.supplierId === "object" ? ret.supplierId : null;
  const supId = supplier?._id || ret.supplierId || null;
  const supName = supplier?.businessName || supplier?.name || "";
  const supGst = supplier?.gstNumber || "";

  const batchLookup = new Map(
    (eligibleBatches || []).map((b) => [String(b.batchId || b._id || ""), b])
  );

  return ret.items.map((it, idx) => {
    const prodId = it.productId?._id || it.productId;
    const bId = it.batchId?._id || it.batchId;
    const sourceBin = it.sourceBin || "SELLABLE";
    const origQty = Number(it.returnQty || 1);
    const matchedBatch = batchLookup.get(String(bId || ""));

    let extraAvailable = 0;
    if (it.currentAvailableStock !== undefined && it.currentAvailableStock !== null) {
      extraAvailable = Number(it.currentAvailableStock || 0);
    } else if (matchedBatch) {
      if (sourceBin === "SCRAP_BROKEN") extraAvailable = Number(matchedBatch.brokenStock || matchedBatch.availableScrapStock || 0);
      else if (sourceBin === "SCRAP_EXPIRED") extraAvailable = Number(matchedBatch.expiredStock || matchedBatch.availableScrapStock || 0);
      else if (sourceBin === "SCRAP_FRESH") extraAvailable = Number(matchedBatch.availableScrapStock || 0);
      else extraAvailable = Number(matchedBatch.availableShelfStock || 0);
    }

    const maxReturnable = origQty + Math.max(0, extraAvailable);

    return {
      id: `edit-${it._id || idx}-${bId || it.batchNo}`,
      productId: prodId,
      productName: it.productName || "Product",
      pack: it.pack || "",
      batchId: bId,
      batchNo: String(it.batchNo || "")
        .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
        .trim(),
      expiry: it.expiry || "",
      purchaseBillId: it.purchaseBillId || null,
      purchaseBillNo: it.purchaseBillNo || "",
      purchaseBillDate: it.purchaseBillDate || "",
      sourceBin,
      originalReturnQty: origQty,
      availableQty: maxReturnable,
      maxReturnable,
      returnQty: origQty,
      rate: Number(it.rate || 0),
      schemeDiscountPct: Number(it.schemeDiscountPct || 0),
      discountPct: Number(it.discountPct || 0),
      conditionDiscountPct: Number(it.conditionDiscountPct || 0),
      gstPct: Number(it.gstPct || 0),
      supplier,
      supplierId: supId,
      supplierName: supName,
      supplierGst: supGst,
      subSupplierId: it.subSupplierId || null,
      subSupplierName: it.subSupplierName || "",
      subSupplierGst: it.subSupplierGst || "",
      isIncoming: Boolean(it.isIncoming),
      sourceBranchId: it.sourceBranchId || null,
      sourceTransferOrderId: it.sourceTransferOrderId || null,
      sourceTransferOrderNo: it.sourceTransferOrderNo || "",
      category:
        sourceBin === "SCRAP_BROKEN"
          ? "broken"
          : sourceBin === "SCRAP_EXPIRED"
          ? "scrap_expired"
          : "fresh_return",
    };
  });
};
