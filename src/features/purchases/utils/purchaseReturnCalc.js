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
      rack: String(it.rack || it.productId?.rack || "").trim(),
      companyName: String(
        it.companyName ||
          it.productId?.manufacturer?.name ||
          it.productId?.marketer ||
          it.productId?.otcDetails?.marketingCompany ||
          ""
      ).trim(),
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

const compareWithEmptyLast = (a = "", b = "") => {
  const strA = String(a || "").trim();
  const strB = String(b || "").trim();
  if (!strA && !strB) return 0;
  if (!strA) return 1;
  if (!strB) return -1;
  return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: "base" });
};

/**
 * Resolve condition bucket ("FRESH" | "EXPIRED" | "BROKEN") and hierarchical sort metadata
 * (supplierName > companyName > rack > productName) for a Purchase Return item.
 */
export const resolvePurchaseReturnItemMeta = (item = {}, purchaseReturn = {}) => {
  const bin = String(item.sourceBin || "").toUpperCase();
  const cat = String(item.category || "").toLowerCase();
  const rawBatch = String(item.batchNo || "").toUpperCase();
  const parentMotive = String(purchaseReturn?.returnMotive || "").toUpperCase();

  let condition = "FRESH";
  if (
    bin === "SCRAP_BROKEN" ||
    cat === "broken" ||
    rawBatch.includes("[BROKEN]") ||
    (!bin && !cat && parentMotive === "BROKEN")
  ) {
    condition = "BROKEN";
  } else if (
    bin === "SCRAP_EXPIRED" ||
    cat === "scrap_expired" ||
    cat === "shelf_expired" ||
    rawBatch.includes("[EXPIRED]") ||
    (!bin && !cat && parentMotive === "EXPIRED")
  ) {
    condition = "EXPIRED";
  }

  const prod =
    (item.productId && typeof item.productId === "object" ? item.productId : null) ||
    (item.product && typeof item.product === "object" ? item.product : null) ||
    null;

  const fallbackSupplier =
    (purchaseReturn?.supplierId && typeof purchaseReturn.supplierId === "object"
      ? purchaseReturn.supplierId.businessName || purchaseReturn.supplierId.name
      : "") ||
    purchaseReturn?.supplier?.businessName ||
    purchaseReturn?.supplier?.name ||
    purchaseReturn?.supplierName ||
    "";

  const supplierName = String(
    item.subSupplierName ||
      item.supplierName ||
      item.supplier?.businessName ||
      item.supplier?.name ||
      fallbackSupplier ||
      ""
  ).trim();

  const companyName = String(
    item.companyName ||
      prod?.manufacturer?.name ||
      item.manufacturerName ||
      prod?.marketer ||
      item.marketer ||
      prod?.otcDetails?.marketingCompany ||
      ""
  ).trim();

  const rack = String(item.rack || prod?.rack || "").trim();
  const productName = String(item.productName || item.name || prod?.name || "").trim();
  const batchNo = String(item.batchNo || "")
    .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
    .trim();

  return {
    condition,
    supplierName,
    companyName,
    rack,
    productName,
    batchNo,
  };
};

/**
 * Partition purchase return items into 3 ordered condition tables
 * (1. Fresh, 2. Expired, 3. Damaged / Broken)
 * and sort items within each table by: supplier > company > rack > alphabetical order.
 */
export const groupAndSortPurchaseReturnItems = (items = [], purchaseReturn = {}) => {
  const buckets = {
    FRESH: [],
    EXPIRED: [],
    BROKEN: [],
  };

  (Array.isArray(items) ? items : []).forEach((item) => {
    const meta = resolvePurchaseReturnItemMeta(item, purchaseReturn);
    buckets[meta.condition].push({ item, meta });
  });

  const sortEntries = (entries) =>
    entries.sort((a, b) => {
      const supCmp = compareWithEmptyLast(a.meta.supplierName, b.meta.supplierName);
      if (supCmp !== 0) return supCmp;
      const compCmp = compareWithEmptyLast(a.meta.companyName, b.meta.companyName);
      if (compCmp !== 0) return compCmp;
      const rackCmp = compareWithEmptyLast(a.meta.rack, b.meta.rack);
      if (rackCmp !== 0) return rackCmp;
      const nameCmp = compareWithEmptyLast(a.meta.productName, b.meta.productName);
      if (nameCmp !== 0) return nameCmp;
      return compareWithEmptyLast(a.meta.batchNo, b.meta.batchNo);
    });

  const sectionsMeta = [
    {
      key: "FRESH",
      number: 1,
      title: "Fresh / Sellable Return Items",
      emptyLabel: "No fresh return items",
    },
    {
      key: "EXPIRED",
      number: 2,
      title: "Expired Return Items",
      emptyLabel: "No expired return items",
    },
    {
      key: "BROKEN",
      number: 3,
      title: "Damaged / Broken Return Items",
      emptyLabel: "No damaged return items",
    },
  ];

  return sectionsMeta.map((sec) => {
    const sorted = sortEntries(buckets[sec.key]);
    let totalQty = 0;
    let totalAmount = 0;
    let totalTaxable = 0;
    let totalGst = 0;

    sorted.forEach(({ item }) => {
      const calc = calculatePurchaseReturnLine(item);
      const lineTaxable =
        item.taxableAmount !== undefined ? Number(item.taxableAmount) : calc.lineTaxable;
      const lineTax =
        item.totalGst !== undefined
          ? Number(item.totalGst)
          : (lineTaxable * (Number(item.gstPct) || 0)) / 100;
      const lineTotal =
        item.totalAmount !== undefined ? Number(item.totalAmount) : lineTaxable + lineTax;

      totalQty += Number(item.returnQty || 0);
      totalTaxable += lineTaxable;
      totalGst += lineTax;
      totalAmount += lineTotal;
    });

    return {
      ...sec,
      items: sorted.map(({ item, meta }) => ({ ...item, _resolvedMeta: meta })),
      itemCount: sorted.length,
      totalQty,
      totalTaxable,
      totalGst,
      totalAmount,
    };
  });
};

const computeLineSums = (item) => {
  const calc = calculatePurchaseReturnLine(item);
  const lineTaxable =
    item.taxableAmount !== undefined ? Number(item.taxableAmount) : calc.lineTaxable;
  const lineTax =
    item.totalGst !== undefined
      ? Number(item.totalGst)
      : (lineTaxable * (Number(item.gstPct) || 0)) / 100;
  const lineTotal =
    item.totalAmount !== undefined ? Number(item.totalAmount) : lineTaxable + lineTax;
  return {
    qty: Number(item.returnQty || 0),
    lineTaxable,
    lineTax,
    lineTotal,
  };
};

/**
 * Group purchase return items by Box (Supplier > Company), and within each Box
 * filter into 3 condition bands in order (Fresh -> Damage -> Expire) with items
 * sorted alphabetically by Rack -> Product Name -> Batch No.
 * Computes totals per condition, per Box, and overall across all boxes.
 */
export const groupPurchaseReturnBoxes = (items = [], purchaseReturn = {}) => {
  const boxMap = new Map();

  (Array.isArray(items) ? items : []).forEach((item) => {
    const meta = resolvePurchaseReturnItemMeta(item, purchaseReturn);
    const supKey = meta.supplierName.toLowerCase();
    const compKey = meta.companyName.toLowerCase();
    const mapKey = `${supKey}::${compKey}`;

    if (!boxMap.has(mapKey)) {
      boxMap.set(mapKey, {
        key: mapKey,
        supplierName: meta.supplierName,
        companyName: meta.companyName,
        buckets: {
          FRESH: [],
          BROKEN: [],
          EXPIRED: [],
        },
      });
    }
    boxMap.get(mapKey).buckets[meta.condition].push({ item, meta });
  });

  const sortedBoxesRaw = Array.from(boxMap.values()).sort((a, b) => {
    const supCmp = compareWithEmptyLast(a.supplierName, b.supplierName);
    if (supCmp !== 0) return supCmp;
    return compareWithEmptyLast(a.companyName, b.companyName);
  });

  const sortByRackThenName = (entries) =>
    entries.sort((a, b) => {
      const rackCmp = compareWithEmptyLast(a.meta.rack, b.meta.rack);
      if (rackCmp !== 0) return rackCmp;
      const nameCmp = compareWithEmptyLast(a.meta.productName, b.meta.productName);
      if (nameCmp !== 0) return nameCmp;
      return compareWithEmptyLast(a.meta.batchNo, b.meta.batchNo);
    });

  const conditionDefs = [
    { key: "FRESH", label: "Fresh", fullLabel: "Fresh / Sellable" },
    { key: "BROKEN", label: "Damage", fullLabel: "Damaged / Broken" },
    { key: "EXPIRED", label: "Expire", fullLabel: "Expired Stock" },
  ];

  let grandTotalQty = 0;
  let grandTotalTaxable = 0;
  let grandTotalGst = 0;
  let grandTotalAmount = 0;

  const boxes = sortedBoxesRaw.map((rawBox, idx) => {
    let boxItemCount = 0;
    let boxTotalQty = 0;
    let boxTotalTaxable = 0;
    let boxTotalGst = 0;
    let boxTotalAmount = 0;

    const conditions = conditionDefs.map((def) => {
      const sortedEntries = sortByRackThenName(rawBox.buckets[def.key]);
      let condQty = 0;
      let condTaxable = 0;
      let condGst = 0;
      let condAmount = 0;

      const resolvedItems = sortedEntries.map(({ item, meta }) => {
        const sums = computeLineSums(item);
        condQty += sums.qty;
        condTaxable += sums.lineTaxable;
        condGst += sums.lineTax;
        condAmount += sums.lineTotal;
        return {
          ...item,
          _resolvedMeta: meta,
          _lineSums: sums,
        };
      });

      boxItemCount += resolvedItems.length;
      boxTotalQty += condQty;
      boxTotalTaxable += condTaxable;
      boxTotalGst += condGst;
      boxTotalAmount += condAmount;

      return {
        ...def,
        items: resolvedItems,
        itemCount: resolvedItems.length,
        totalQty: condQty,
        totalTaxable: condTaxable,
        totalGst: condGst,
        totalAmount: condAmount,
      };
    });

    grandTotalQty += boxTotalQty;
    grandTotalTaxable += boxTotalTaxable;
    grandTotalGst += boxTotalGst;
    grandTotalAmount += boxTotalAmount;

    return {
      key: rawBox.key,
      boxNumber: idx + 1,
      supplierName: rawBox.supplierName,
      companyName: rawBox.companyName || "Unassigned Company",
      conditions,
      activeConditions: conditions.filter((c) => c.itemCount > 0),
      itemCount: boxItemCount,
      totalQty: boxTotalQty,
      totalTaxable: boxTotalTaxable,
      totalGst: boxTotalGst,
      totalAmount: boxTotalAmount,
    };
  });

  const supplierGroupMap = new Map();
  boxes.forEach((box) => {
    const sName = box.supplierName || "Unassigned Supplier";
    const sKey = sName.toLowerCase();
    if (!supplierGroupMap.has(sKey)) {
      supplierGroupMap.set(sKey, {
        key: sKey,
        supplierName: sName,
        boxes: [],
        itemCount: 0,
        totalQty: 0,
        totalTaxable: 0,
        totalGst: 0,
        totalAmount: 0,
      });
    }
    const grp = supplierGroupMap.get(sKey);
    grp.boxes.push(box);
    grp.itemCount += box.itemCount;
    grp.totalQty += box.totalQty;
    grp.totalTaxable += box.totalTaxable;
    grp.totalGst += box.totalGst;
    grp.totalAmount += box.totalAmount;
  });

  const supplierGroups = Array.from(supplierGroupMap.values());

  return {
    supplierGroups,
    boxes,
    totals: {
      supplierCount: supplierGroups.length,
      boxCount: boxes.length,
      itemCount: Array.isArray(items) ? items.length : 0,
      totalQty: grandTotalQty,
      totalTaxable: grandTotalTaxable,
      totalGst: grandTotalGst,
      totalAmount: grandTotalAmount,
    },
  };
};
