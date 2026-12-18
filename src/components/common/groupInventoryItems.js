// src/components/common/groupInventoryItems.js

import {
  Building2,
  UserSquare2,
  Boxes,
  AlertOctagon,
  ListFilter,
  Package,
  MapPin,
} from "lucide-react";

export const GROUP_BY_OPTIONS = [
  { value: "none", label: "Group By: None (Flat List)", icon: ListFilter },
  { value: "supplier", label: "Group By: Supplier", icon: UserSquare2 },
  { value: "branch", label: "Group By: Branch / Store", icon: Building2 },
  { value: "itemType", label: "Group By: Item Type", icon: Boxes },
  { value: "condition", label: "Group By: Condition (Expired/Broken)", icon: AlertOctagon },
];

export const TRANSFER_GROUP_BY_OPTIONS = [
  { value: "none", label: "Group By: None (Flat List)", icon: ListFilter },
  { value: "condition", label: "Group By: Condition", icon: AlertOctagon },
  { value: "company", label: "Group By: Company / Brand", icon: Building2 },
  { value: "rack", label: "Group By: Rack / Location", icon: MapPin },
  { value: "product", label: "Group By: Medicine / Product", icon: Package },
  { value: "supplier", label: "Group By: Supplier", icon: UserSquare2 },
];

/**
 * Helper to partition inventory items into groups.
 * @param {Array} items
 * @param {string} groupBy
 * @returns {Array<{ key: string, title: string, subtitle?: string, items: Array, itemCount: number, totalQty: number, isIncoming?: boolean }>}
 */
export const groupInventoryItems = (items = [], groupBy = "none") => {
  if (!Array.isArray(items) || items.length === 0) return [];

  const calculateQty = (item) => {
    return (
      Number(
        item.affectedQty ??
          item.returnQty ??
          item.transferQty ??
          item.scrapStock ??
          item.shelfStock ??
          item.scrapQty ??
          item.batchQty ??
          item.stock ??
          item.qty ??
          1
      ) || 0
    );
  };

  if (!groupBy || groupBy === "none") {
    const totalQty = items.reduce((acc, item) => acc + calculateQty(item), 0);
    return [
      {
        key: "all",
        title: "All Records",
        items,
        itemCount: items.length,
        totalQty,
      },
    ];
  }

  const map = new Map();

  items.forEach((item) => {
    let key = "other";
    let title = "Other";
    let subtitle = "";
    let isIncomingGroup = false;

    if (groupBy === "supplier") {
      const supNameRaw =
        item.supplierName ||
        item.supplier?.businessName ||
        item.supplier?.name ||
        "";
      const supId =
        item.supplierId ||
        item.supplier?._id ||
        (supNameRaw ? `name-${supNameRaw.trim().toLowerCase()}` : null) ||
        (item.isIncoming ? `incoming-${item.sourceBranchId || "ext"}` : "unassigned");
      const supName =
        supNameRaw ||
        (item.isIncoming
          ? item.sourceBranchName
            ? `📦 Incoming: ${item.sourceBranchName}`
            : "📦 Incoming Inter-Branch"
          : "Unassigned Supplier");
      const supGst = item.supplierGst || item.supplier?.gstNumber || "";
      key = String(supId);
      title = supName;
      subtitle = supGst
        ? `GSTIN: ${supGst}`
        : item.isIncoming && item.sourceTransferOrderNo
        ? `Ref: #${item.sourceTransferOrderNo}`
        : "";
    } else if (groupBy === "branch") {
      if (item.isIncoming) {
        key = `incoming-${item.sourceBranchId || "ext"}`;
        title = `📦 Incoming Stock (From: ${item.sourceBranchName || "Inter-Branch Store"})`;
        subtitle = item.sourceTransferOrderNo ? `Ref: #${item.sourceTransferOrderNo}` : "Received Transfer";
        isIncomingGroup = true;
      } else {
        key = `current-${item.branchId || item.branch_id || "current"}`;
        title = `🏢 Current Branch (${item.branchName || "Active Facility"})`;
        subtitle = "Owned Stock";
      }
    } else if (groupBy === "itemType") {
      const cat = item.category || item.sourceBin || (item.scrapQty > 0 ? "scrap" : "shelf");
      if (cat === "shelf_expired") {
        key = "shelf_expired";
        title = "Shelf-Expired Items";
        subtitle = "Active on retail shelves";
      } else if (cat === "scrap_expired" || cat === "SCRAP_EXPIRED") {
        key = "scrap_expired";
        title = "Quarantined Scrap (Expired)";
        subtitle = "Quarantined in branch scrap bin";
      } else if (cat === "broken" || cat === "SCRAP_BROKEN") {
        key = "broken";
        title = "Quarantined Scrap (Broken/Damaged)";
        subtitle = "Damaged packaging / broken vials";
      } else {
        key = "scrap_general";
        title = "Scrap Bin Items";
        subtitle = "Quarantined stock";
      }
    } else if (groupBy === "condition") {
      const hasStandardNone =
        !item.category &&
        !item.sourceBin &&
        (!item.scrapType || item.scrapType === "NONE") &&
        !item.isScrap &&
        !(item.batchNo && (item.batchNo.includes("[EXPIRED]") || item.batchNo.includes("[BROKEN]")));
      const isFresh =
        item.category === "fresh_return" ||
        item.category === "shelf_fresh" ||
        item.sourceBin === "SELLABLE" ||
        item.sourceBin === "SCRAP_FRESH" ||
        item.scrapType === "FRESH_RETURN" ||
        (item.batchNo && (item.batchNo.includes("[FRESH_RETURN]") || item.batchNo.includes("[SCRAP]"))) ||
        hasStandardNone;
      const isBroken =
        item.category === "broken" ||
        item.sourceBin === "SCRAP_BROKEN" ||
        item.scrapType === "BROKEN" ||
        (item.batchNo && item.batchNo.includes("[BROKEN]"));
      if (isFresh) {
        key = "fresh_return";
        title = "Fresh / Sellable Condition";
        subtitle = "Intact, sellable medicine stock";
      } else if (isBroken) {
        key = "broken";
        title = "Broken / Damaged Condition";
        subtitle = "Physical damage or unsealed containers";
      } else {
        key = "expired";
        title = "Expired Condition";
        subtitle = "Past stated expiry date";
      }
    } else if (groupBy === "company") {
      const rawCompany =
        item.companyName ||
        item.manufacturerName ||
        (typeof item.manufacturer === "object" ? item.manufacturer?.name : item.manufacturer) ||
        item.brand ||
        item.marketer ||
        "";
      const trimmedCompany = String(rawCompany || "").trim();
      const cleanCompany =
        trimmedCompany === "—" || trimmedCompany === "N/A" ? "" : trimmedCompany;
      key = cleanCompany ? `company-${cleanCompany.toLowerCase()}` : "company-unassigned";
      title = cleanCompany || "Unassigned Company / Brand";
      subtitle = cleanCompany ? "Manufacturer / Marketer" : "No company metadata";
    } else if (groupBy === "rack") {
      const rawRack = String(item.rack || item.shelfLocation || "").trim();
      key = rawRack ? `rack-${rawRack.toLowerCase()}` : "rack-unassigned";
      title = rawRack ? `Rack: ${rawRack}` : "Unassigned Rack";
      subtitle = rawRack ? "Shelf / Bin location" : "No rack assigned";
    } else if (groupBy === "product") {
      const prodKey = item.product || item.productId || item.productName || "unknown";
      key = `product-${String(prodKey)}`;
      title = item.productName || "Unknown Product";
      subtitle = item.pack ? `Pack: ${item.pack}` : "Batches grouped by product";
    }

    if (!map.has(key)) {
      map.set(key, {
        key,
        title,
        subtitle,
        items: [],
        itemCount: 0,
        totalQty: 0,
        isIncoming: isIncomingGroup,
      });
    }

    const group = map.get(key);
    group.items.push(item);
    group.itemCount += 1;
    group.totalQty += calculateQty(item);
  });

  return Array.from(map.values());
};

