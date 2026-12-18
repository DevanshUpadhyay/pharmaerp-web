// src/features/transfer-order/utils/packingUtils.js

import { groupInventoryItems } from "@/components/common";

export const PACK_GROUP_LABELS = {
  supplier: "Supplier",
  condition: "Condition",
  company: "Company / Brand",
  rack: "Rack / Location",
};

export const resolveSafePackGroupBy = (groupBy) => {
  return groupBy && groupBy !== "none" && groupBy !== "product"
    ? groupBy
    : "supplier";
};

export const buildTransferBoxes = ({
  items = [],
  packingMode = "GROUPED",
  groupBy = "supplier",
  boxCount = 1,
}) => {
  const totalBatches = items.length;
  const totalUnits = items.reduce(
    (sum, item) => sum + (Number(item.transferQty) || 0),
    0
  );

  if (packingMode === "CONSOLIDATED") {
    const count = Math.max(1, Number(boxCount) || 1);
    return Array.from({ length: count }, (_, idx) => ({
      boxNumber: idx + 1,
      key: `consolidated-${idx + 1}`,
      title: "Consolidated Transfer Box",
      subtitle:
        count > 1
          ? `Sequential Carton ${idx + 1} of ${count}`
          : "All Staged Transfer Items",
      items,
      itemCount: totalBatches,
      totalQty: totalUnits,
    }));
  }

  const safeGroupBy = resolveSafePackGroupBy(groupBy);
  const groups = groupInventoryItems(items, safeGroupBy);
  return groups.map((g, idx) => ({
    boxNumber: idx + 1,
    key: g.key,
    title: g.title.replace(/^📦\s*/, ""),
    subtitle: g.subtitle || "",
    items: g.items,
    itemCount: g.itemCount,
    totalQty: g.totalQty,
  }));
};

export const buildTransferPackingPayload = ({
  items = [],
  packingMode = "GROUPED",
  groupBy = "supplier",
  boxCount = 1,
  includeMasterLabel = true,
  courierName = "",
  packageNotes = "",
}) => {
  const resolvedGroupBy = resolveSafePackGroupBy(groupBy);
  const boxes = buildTransferBoxes({
    items,
    packingMode,
    groupBy: resolvedGroupBy,
    boxCount,
  });

  return {
    packingMode: packingMode === "CONSOLIDATED" ? "CONSOLIDATED" : "GROUPED",
    groupBy: resolvedGroupBy,
    includeMasterLabel: Boolean(includeMasterLabel),
    boxCount: boxes.length || Math.max(1, Number(boxCount) || 1),
    courierName: String(courierName || "").trim(),
    packageNotes: String(packageNotes || "").trim(),
    boxes: boxes.map((b) => ({
      boxNumber: b.boxNumber,
      key: b.key,
      title: b.title,
      subtitle: b.subtitle,
      itemCount: b.itemCount,
      totalQty: b.totalQty,
    })),
  };
};

