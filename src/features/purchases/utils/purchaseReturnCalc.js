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
