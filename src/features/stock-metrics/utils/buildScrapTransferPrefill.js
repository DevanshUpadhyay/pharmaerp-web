// src/features/stock-metrics/utils/buildScrapTransferPrefill.js

const cleanMetaText = (val) => {
  const raw =
    typeof val === "object" && val !== null
      ? val.name || val.businessName || ""
      : String(val || "");
  const trimmed = raw.trim();
  return trimmed === "—" || trimmed === "N/A" ? "" : trimmed;
};

/**
 * Maps an Expired / Scrap register item to the prefill shape expected by CreateTransferOrderPage,
 * preserving supplier, sub-supplier, company/brand, rack, pack, expiry, and incoming provenance.
 */
export const mapScrapItemToTransferPrefill = (item) => {
  const supplierName =
    item.supplierName ||
    item.supplier?.businessName ||
    item.supplier?.name ||
    "";
  const supplierId = item.supplierId || item.supplier?._id || null;
  const supplierGst = item.supplierGst || item.supplier?.gstNumber || "";
  const supplierMobile =
    item.supplierMobile || item.supplier?.mobile || item.supplier?.phone || "";
  const subSupplierName =
    item.subSupplierName ||
    item.subSupplier?.businessName ||
    item.subSupplier?.name ||
    "";
  const companyName = cleanMetaText(
    item.companyName ||
      item.manufacturerName ||
      item.manufacturer ||
      item.marketer ||
      item.brand
  );

  return {
    product:
      item.productId ||
      item.product_id ||
      item.product?._id ||
      item.product ||
      item._id,
    productName: item.productName || item.name || "Product",
    pack: cleanMetaText(item.pack),
    companyName,
    brand: companyName,
    rack: cleanMetaText(item.rack || item.shelfLocation),
    expiry: item.expiryDate || item.expiry || "",
    batch: item._id || item.batchId || item.batch,
    batchNo: item.rawBatchNo || item.batchNo,
    originalBatchNo: item.originalBatchNo || item.batchNo,
    availableQty: Number(
      item.affectedQty || item.scrapStock || item.shelfStock || 1
    ),
    transferQty: Number(
      item.affectedQty || item.scrapStock || item.shelfStock || 1
    ),
    scrapType:
      item.category === "broken"
        ? "BROKEN"
        : item.category === "fresh_return"
        ? "FRESH_RETURN"
        : "EXPIRED",
    category: item.category,
    mrp: item.mrp,
    isScrap: true,
    supplier: item.supplier || null,
    supplierId,
    supplierName,
    supplierGst,
    supplierMobile,
    subSupplier: item.subSupplier || null,
    subSupplierId: item.subSupplierId || item.subSupplier?._id || null,
    subSupplierName,
    subSupplierGst: item.subSupplierGst || item.subSupplier?.gstNumber || "",
    isIncoming: Boolean(item.isIncoming),
    sourceBranchId: item.sourceBranchId || null,
    sourceBranchName: item.sourceBranchName || "",
    sourceBranchCode: item.sourceBranchCode || "",
    sourceTransferOrderId: item.sourceTransferOrderId || null,
    sourceTransferOrderNo: item.sourceTransferOrderNo || "",
  };
};

