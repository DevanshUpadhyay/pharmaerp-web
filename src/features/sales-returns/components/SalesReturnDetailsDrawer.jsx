// src/features/sales-returns/components/SalesReturnDetailsDrawer.jsx

import { useState, useEffect, useMemo } from "react";
import {
  Printer,
  CheckCircle2,
  Archive,
  Sparkles,
  Loader2,
  Package,
  Boxes,
  Truck,
  Copy,
  Check,
  Wallet,
  ShieldCheck,
  Scale,
  RotateCcw,
  Stethoscope,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
  UITabs,
  UIKeyValueList,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import { OrderInvoiceModal } from "@/features/sales/components";
import { FreshStockIngestModal } from "@/features/purchases/components/FreshStockIngestModal";
import useBranch from "@/features/branch/hooks/useBranch";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";
import salesReturnService from "../services/salesReturnService";
import {
  formatCurrency,
  formatISTDate,
  formatISTTransactionTime,
  formatISTDateTime,
} from "@/utils";

const DENOM_CONFIG = {
  500: { label: "₹500", color: "text-primary bg-primary-soft border-primary/20" },
  200: { label: "₹200", color: "text-primary bg-primary-soft border-primary/20" },
  100: { label: "₹100", color: "text-primary bg-primary-soft border-primary/20" },
  50: { label: "₹50", color: "text-primary bg-primary-soft border-primary/20" },
  20: { label: "₹20", color: "text-warning bg-warning-soft border-warning/20" },
  10: { label: "₹10", color: "text-warning bg-warning-soft border-warning/20" },
  5: { label: "₹5", color: "text-error bg-error-soft border-error/20" },
  2: { label: "₹2", color: "text-text-muted bg-surface-alt border-border" },
  1: { label: "₹1", color: "text-text-muted bg-surface-alt border-border" },
};

const getInitials = (name = "") => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatAddress = (addr) => {
  if (!addr) return "—";
  if (typeof addr === "string") return addr.trim() || "—";
  const parts = [
    addr.addressLine1 || addr.street || addr.line1,
    addr.addressLine2 || addr.line2,
    addr.city,
    addr.district,
    addr.state,
    addr.pincode,
  ]
    .map((v) => (v ? String(v).trim() : ""))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
};

const formatActor = (actor, fallbackName, fallbackEmail) => {
  if (actor && typeof actor === "object") {
    return actor.fullName || actor.name || actor.email || fallbackName || fallbackEmail || "—";
  }
  return fallbackName || fallbackEmail || "—";
};

/**
 * Robustly resolves the return condition ("general", "expired", or "broken")
 * for a line item from any schema variant, scrap bin type, or batch markers.
 */
const resolveItemCondition = (item, parentMotive = null) => {
  if (!item) return "general";

  const rawMotive = String(
    item.motive || item.condition || item.itemMotive || item.returnMotive || ""
  )
    .toLowerCase()
    .trim();
  if (rawMotive === "expired" || rawMotive.includes("expir")) return "expired";
  if (rawMotive === "broken" || rawMotive.includes("broke") || rawMotive.includes("damag"))
    return "broken";
  if (rawMotive === "general" || rawMotive === "resellable" || rawMotive === "fresh")
    return "general";

  const rawScrapType = String(item.scrapType || "").toUpperCase().trim();
  if (rawScrapType === "BROKEN" || rawScrapType.includes("BROKE")) return "broken";
  if (rawScrapType === "EXPIRED" || rawScrapType.includes("EXPIR")) return "expired";
  if (rawScrapType === "FRESH_RETURN" || rawScrapType === "NONE") return "general";

  const rawSourceBin = String(item.sourceBin || "").toUpperCase().trim();
  if (rawSourceBin.includes("BROKEN")) return "broken";
  if (rawSourceBin.includes("EXPIRED")) return "expired";
  if (rawSourceBin.includes("FRESH") || rawSourceBin === "SELLABLE") return "general";

  const extraText = String(
    item.category || item.returnReason || item.reason || item.remarks || ""
  ).toLowerCase();
  if (extraText.includes("broke") || extraText.includes("damag")) return "broken";
  if (extraText.includes("expir")) return "expired";

  const batchStr = String(
    item.batchNo ||
      item.batchNumber ||
      (typeof item.batch === "string" ? item.batch : item.batch?.batchNumber) ||
      ""
  ).toUpperCase();
  if (batchStr.includes("[BROKEN]") || batchStr.includes("BROKEN")) return "broken";
  if (batchStr.includes("[EXPIRED]") || batchStr.includes("EXPIRED")) return "expired";

  const normalizedParentMotive = String(parentMotive || "").toLowerCase().trim();
  if (normalizedParentMotive === "broken") return "broken";
  if (normalizedParentMotive === "expired") return "expired";
  if (normalizedParentMotive === "general" || normalizedParentMotive === "sellable")
    return "general";

  const expDateStr = item.expiry || item.expDate || item.expiryDate;
  if (expDateStr && expDateStr !== "—") {
    try {
      let expTime = null;
      if (typeof expDateStr === "string" && expDateStr.includes("/")) {
        const parts = expDateStr.split("/");
        if (parts.length === 2) {
          const month = parseInt(parts[0], 10);
          let year = parseInt(parts[1], 10);
          if (year < 100) year += 2000;
          expTime = new Date(year, month, 0).getTime();
        }
      } else {
        const parsed = new Date(expDateStr).getTime();
        if (!isNaN(parsed)) expTime = parsed;
      }
      if (expTime && expTime < Date.now()) {
        return "expired";
      }
    } catch {
      // Ignore unparseable dates cleanly
    }
  }

  return "general";
};

/**
 * Resolves the box partition and labels for an item in a return consignment.
 */
const resolveItemBox = (item, idx, allItems = [], shippingDetails = null) => {
  if (!item) {
    return {
      boxKey: "box-1",
      boxNo: 1,
      boxLabel: "Box 1",
      boxShortLabel: "Box 1",
      subSupplierName: "",
    };
  }

  const rawSubName = (
    item.subSupplierName ||
    item.subSupplier?.businessName ||
    item.subSupplier?.name ||
    ""
  ).trim();

  const rawBoxNo = item.boxNo ?? item.packageNo ?? item.boxIndex ?? null;
  if (rawBoxNo !== null && rawBoxNo !== undefined) {
    const num = Number(String(rawBoxNo).replace(/[^0-9]/g, "")) || 1;
    const baseLabel = item.boxLabel || `Box ${num}`;
    const label =
      rawSubName && !baseLabel.toLowerCase().includes(rawSubName.toLowerCase())
        ? `${baseLabel}: ${rawSubName}`
        : baseLabel;
    return {
      boxKey: `box-${num}`,
      boxNo: num,
      boxLabel: label,
      boxShortLabel: `Box ${num}`,
      subSupplierName: rawSubName,
    };
  }
  if (item.boxLabel) {
    const sanitizedKey = String(item.boxLabel).toLowerCase().replace(/\s+/g, "-");
    const label =
      rawSubName && !String(item.boxLabel).toLowerCase().includes(rawSubName.toLowerCase())
        ? `${item.boxLabel}: ${rawSubName}`
        : item.boxLabel;
    return {
      boxKey: `box-${sanitizedKey}`,
      boxNo: 1,
      boxLabel: label,
      boxShortLabel: item.boxLabel,
      subSupplierName: rawSubName,
    };
  }

  const distinctSubSuppliers = [];
  const seenSubKeys = new Set();
  allItems.forEach((it) => {
    const name = (
      it?.subSupplierName ||
      it?.subSupplier?.businessName ||
      it?.subSupplier?.name ||
      ""
    ).trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (!seenSubKeys.has(key)) {
      seenSubKeys.add(key);
      distinctSubSuppliers.push(name);
    }
  });

  const hasMultipleSubs =
    distinctSubSuppliers.length > 1 ||
    (distinctSubSuppliers.length === 1 &&
      allItems.some(
        (it) =>
          !(it.subSupplierName || it.subSupplier?.businessName || it.subSupplier?.name || "").trim()
      ));

  if (hasMultipleSubs) {
    const subIdx = rawSubName
      ? distinctSubSuppliers.findIndex((s) => s.toLowerCase() === rawSubName.toLowerCase())
      : distinctSubSuppliers.length;
    const boxNum = (subIdx >= 0 ? subIdx : distinctSubSuppliers.length) + 1;
    const boxLabel = rawSubName ? `Box ${boxNum}: ${rawSubName}` : `Box ${boxNum}: Direct Stock`;
    return {
      boxKey: `box-${boxNum}`,
      boxNo: boxNum,
      boxLabel,
      boxShortLabel: `Box ${boxNum}`,
      subSupplierName: rawSubName,
    };
  }

  const boxCount = Math.max(1, Number(shippingDetails?.boxCount) || 1);
  if (boxCount > 1) {
    const itemsPerBox = Math.max(1, Math.ceil(allItems.length / boxCount));
    const boxNum = Math.min(boxCount, Math.floor(idx / itemsPerBox) + 1);
    return {
      boxKey: `box-${boxNum}`,
      boxNo: boxNum,
      boxLabel: rawSubName
        ? `Box ${boxNum} of ${boxCount}: ${rawSubName}`
        : `Box ${boxNum} of ${boxCount}`,
      boxShortLabel: `Box ${boxNum}`,
      subSupplierName: rawSubName,
    };
  }

  return {
    boxKey: "box-1",
    boxNo: 1,
    boxLabel: rawSubName ? `Box 1: ${rawSubName}` : "Box 1",
    boxShortLabel: "Box 1",
    subSupplierName: rawSubName,
  };
};

const RETURN_STATUS_COLOR_MAP = {
  Completed: "success",
  Approved: "success",
  Draft: "warning",
  Cancelled: "error",
};

const SalesReturnDetailsContent = ({
  returnItem,
  onClose,
  onUpdated,
  isPrintModalOpen,
  onOpenPrintModal,
  onClosePrintModal,
}) => {
  const [activeTab, setActiveTab] = useState("items");
  const [copiedKey, setCopiedKey] = useState("");
  const [selectedBoxFilter, setSelectedBoxFilter] = useState("ALL");

  const [fetchedDetail, setFetchedDetail] = useState({ forId: null, data: null, error: false });
  const [overrideItem, setOverrideItem] = useState(null);

  const [isIngesting, setIsIngesting] = useState(false);
  const [showIngestConfirm, setShowIngestConfirm] = useState(false);
  const [freshDestination, setFreshDestination] = useState("STOCK_MATRIX");

  const [isQuarantining, setIsQuarantining] = useState(false);
  const [showScrapConfirm, setShowScrapConfirm] = useState(false);

  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalNote, setApprovalNote] = useState("");
  const [isApproving, setIsApproving] = useState(false);

  const { currentBranch } = useBranch();
  const { currentCompany } = useWorkspace();

  const returnId = returnItem?._id || returnItem?.id || returnItem?.returnNo || null;

  useEffect(() => {
    if (!returnId) return;
    let isSubscribed = true;

    salesReturnService
      .getSalesReturnById(returnId)
      .then((res) => {
        if (!isSubscribed) return;
        const data = res?.data?.data || res?.data || null;
        setFetchedDetail({ forId: returnId, data, error: false });
      })
      .catch(() => {
        if (!isSubscribed) return;
        setFetchedDetail({ forId: returnId, data: null, error: true });
      });

    return () => {
      isSubscribed = false;
    };
  }, [returnId]);

  const isLoadingDetail = Boolean(
    returnId && !overrideItem && fetchedDetail.forId !== returnId && !fetchedDetail.error
  );

  const itemToDisplay = useMemo(() => {
    if (overrideItem) return overrideItem;
    if (fetchedDetail.forId === returnId && fetchedDetail.data) {
      return fetchedDetail.data;
    }
    return returnItem;
  }, [overrideItem, fetchedDetail, returnId, returnItem]);

  // Enter to print (only when no sub-dialog or editable field is focused)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (showApproveModal || showIngestConfirm || showScrapConfirm || isPrintModalOpen) return;
      const tag = String(e.target?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onOpenPrintModal?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showApproveModal, showIngestConfirm, showScrapConfirm, isPrintModalOpen, onOpenPrintModal]);

  const returnNo = itemToDisplay?.returnNo || itemToDisplay?.invoiceNo || "RET-MEMO";

  const originalInvoiceObj =
    itemToDisplay?.originalInvoiceId && typeof itemToDisplay.originalInvoiceId === "object"
      ? itemToDisplay.originalInvoiceId
      : null;

  let originalInvoiceNo =
    itemToDisplay?.originalInvoiceNo || originalInvoiceObj?.invoiceNo || "";
  if (
    !originalInvoiceNo ||
    originalInvoiceNo === returnNo ||
    originalInvoiceNo.startsWith("RET-")
  ) {
    const itOrig = Array.isArray(itemToDisplay?.items)
      ? itemToDisplay.items.find(
          (it) => it.originalInvoiceNo && !it.originalInvoiceNo.startsWith("RET-")
        )
      : null;
    if (itOrig) originalInvoiceNo = itOrig.originalInvoiceNo;
  }
  originalInvoiceNo = originalInvoiceNo || "—";

  const debitNoteNo =
    itemToDisplay?.debitNoteNo ||
    itemToDisplay?.debitNo ||
    (itemToDisplay?.isInterCompany ? itemToDisplay?.returnNo : null) ||
    null;

  const isApproved = Boolean(itemToDisplay?.isApproved || itemToDisplay?.status === "Approved");
  const creditNoteObj =
    itemToDisplay?.creditNoteId && typeof itemToDisplay.creditNoteId === "object"
      ? itemToDisplay.creditNoteId
      : null;
  const creditNoteNo =
    itemToDisplay?.creditNoteNo ||
    creditNoteObj?.creditNoteNo ||
    (itemToDisplay?.returnType === "credit_note" || itemToDisplay?.returnType === "CREDIT_NOTE"
      ? itemToDisplay?.returnNo
      : null);

  const returnDate = itemToDisplay?.date
    ? formatISTDate(itemToDisplay.date)
    : itemToDisplay?.createdAt
      ? formatISTDate(itemToDisplay.createdAt)
      : "—";
  const returnTime = formatISTTransactionTime(itemToDisplay?.createdAt, itemToDisplay?.date);

  const customerObj =
    itemToDisplay?.customerId && typeof itemToDisplay.customerId === "object"
      ? itemToDisplay.customerId
      : itemToDisplay?.customer && typeof itemToDisplay.customer === "object"
        ? itemToDisplay.customer
        : null;
  const customerName =
    customerObj?.name || itemToDisplay?.customerName || "Walk-in Customer";
  const customerMobile =
    customerObj?.mobile ||
    customerObj?.phone ||
    customerObj?.alternateMobile ||
    itemToDisplay?.customerPhone ||
    "—";
  const customerGstin =
    customerObj?.gstNumber || customerObj?.gstin || itemToDisplay?.customerGstin || "";

  const branchObj =
    itemToDisplay?.branchId && typeof itemToDisplay.branchId === "object"
      ? itemToDisplay.branchId
      : null;
  const branchName =
    branchObj?.name || itemToDisplay?.branchName || currentBranch?.name || "Main Branch";

  const companyObj =
    itemToDisplay?.companyId && typeof itemToDisplay.companyId === "object"
      ? itemToDisplay.companyId
      : null;
  const doctorObj =
    itemToDisplay?.doctorId && typeof itemToDisplay.doctorId === "object"
      ? itemToDisplay.doctorId
      : null;
  const doctorDisplayName = doctorObj?.name || itemToDisplay?.doctor || null;
  const shiftObj =
    itemToDisplay?.shiftId && typeof itemToDisplay.shiftId === "object"
      ? itemToDisplay.shiftId
      : null;
  const businessDayObj =
    itemToDisplay?.businessDayId && typeof itemToDisplay.businessDayId === "object"
      ? itemToDisplay.businessDayId
      : null;
  const creditTxObj =
    itemToDisplay?.creditTransactionId && typeof itemToDisplay.creditTransactionId === "object"
      ? itemToDisplay.creditTransactionId
      : null;

  const cashierName = formatActor(
    itemToDisplay?.createdBy,
    itemToDisplay?.createdByName,
    itemToDisplay?.createdByEmail
  );

  const isB2B = itemToDisplay?.billingMode === "B2B";
  const rawItems = useMemo(
    () => (Array.isArray(itemToDisplay?.items) ? itemToDisplay.items : []),
    [itemToDisplay]
  );

  const calculatedItems = useMemo(() => {
    return rawItems.map((item, idx) => {
      const qty = Math.max(1, Number(item.qty || item.quantity || item.returnQty || 1));
      const mrp = Number(item.mrp || item.price || item.rate || 0);
      const rate = Number(item.rate || item.price || item.unitPrice || mrp);
      const isB2BLine = itemToDisplay?.billingMode === "B2B";
      const grossTotal = (isB2BLine ? rate : mrp) * qty;

      const schemePct = Number(
        item.schemeDiscountPct ??
          item.schemeDiscountPercent ??
          item.schemePercent ??
          item.saleScheme ??
          item.schPct ??
          0
      );
      const itemDisc = Number(
        item.discountPct ??
          item.discPct ??
          item.disc ??
          item.discount ??
          item.discountPercent ??
          item.itemDiscount ??
          0
      );
      const conditionPct = Number(item.conditionDiscountPct ?? item.condPct ?? 0);

      let discAmount = 0;
      if (schemePct > 0 || itemDisc > 0 || conditionPct > 0) {
        const afterScheme = grossTotal * (1 - Math.min(100, Math.max(0, schemePct)) / 100);
        const afterTrade = afterScheme * (1 - Math.min(100, Math.max(0, itemDisc)) / 100);
        const afterCond = afterTrade * (1 - Math.min(100, Math.max(0, conditionPct)) / 100);
        discAmount = Math.max(0, grossTotal - afterCond);
      } else if (item.discAmount) {
        discAmount = Number(item.discAmount);
      } else if (mrp > rate && !isB2BLine) {
        discAmount = (mrp - rate) * qty;
      }

      const taxable =
        item.taxableAmount !== undefined && item.taxableAmount !== null
          ? Number(item.taxableAmount)
          : Math.max(0, grossTotal - discAmount);
      if (
        item.taxableAmount !== undefined &&
        item.taxableAmount !== null &&
        grossTotal > taxable &&
        discAmount === 0
      ) {
        discAmount = Math.max(0, grossTotal - taxable);
      }

      const gstRate = Number(
        item.gst ?? item.gstRate ?? item.gstPct ?? item.hsnTaxpercent ?? 0
      );
      const gstAmt =
        item.totalGst !== undefined && item.totalGst !== null
          ? Number(item.totalGst)
          : (taxable * gstRate) / 100;
      const finalAmt = Number(
        item.totalAmount ||
          item.total ||
          item.amount ||
          (isB2BLine ? taxable + gstAmt : grossTotal - discAmount)
      );

      const batchNo =
        item.batch ||
        item.batchNo ||
        (typeof item.batch === "object" ? item.batch?.batchNumber : null) ||
        "—";
      const expDate = item.expiry || item.expDate || item.expiryDate || "—";
      const pack = item.pack || item.packSize || item.workspaceProduct?.pack || "";
      const originalInv =
        item.originalInvoiceNo && !item.originalInvoiceNo.startsWith("RET-")
          ? item.originalInvoiceNo
          : "";
      const maxQty = item.originalSoldQty || item.maxReturnQty || null;
      const resolvedCondition = resolveItemCondition(item, itemToDisplay?.returnMotive);
      const boxInfo = resolveItemBox(item, idx, rawItems, itemToDisplay?.shippingDetails);

      return {
        sr: idx + 1,
        _id: item._id || item.id || null,
        id: item._id || item.id || `item-${idx}`,
        productId: item.productId || null,
        name: item.name || item.productName || item.displayName || "Pharma Product",
        brand: item.brand || item.manufacturer || item.workspaceProduct?.brand || "",
        batch: batchNo,
        expiry: expDate,
        pack,
        mrp,
        rate,
        schemePct,
        discPct: itemDisc,
        conditionPct,
        discAmount,
        qty,
        taxable,
        gstRate,
        gstAmt,
        finalAmt,
        originalInvoiceNo: originalInv,
        originalSoldQty: maxQty,
        motive: resolvedCondition,
        condition: resolvedCondition,
        boxKey: boxInfo.boxKey,
        boxNo: boxInfo.boxNo,
        boxLabel: boxInfo.boxLabel,
        boxShortLabel: boxInfo.boxShortLabel,
        subSupplierName: boxInfo.subSupplierName,
      };
    });
  }, [rawItems, itemToDisplay]);

  const boxGroups = useMemo(() => {
    const map = new Map();
    calculatedItems.forEach((it) => {
      const key = it.boxKey || `box-${it.boxNo || 1}`;
      if (!map.has(key)) {
        map.set(key, {
          boxKey: key,
          boxNo: it.boxNo || 1,
          boxLabel: it.boxLabel || `Box ${it.boxNo || 1}`,
          boxShortLabel: it.boxShortLabel || `Box ${it.boxNo || 1}`,
          subSupplierName: it.subSupplierName || "",
          items: [],
          totalQty: 0,
        });
      }
      const group = map.get(key);
      group.items.push(it);
      group.totalQty += Number(it.qty) || 0;
    });
    return Array.from(map.values()).sort((a, b) => a.boxNo - b.boxNo);
  }, [calculatedItems]);

  const displayedItems = useMemo(() => {
    if (selectedBoxFilter === "ALL") return calculatedItems;
    return calculatedItems.filter((it) => it.boxKey === selectedBoxFilter);
  }, [calculatedItems, selectedBoxFilter]);

  const displayedUnits = useMemo(
    () => displayedItems.reduce((acc, it) => acc + (Number(it.qty) || 0), 0),
    [displayedItems]
  );

  const totalMrp = useMemo(
    () => calculatedItems.reduce((acc, it) => acc + it.mrp * it.qty, 0),
    [calculatedItems]
  );
  const discount = Math.abs(Number(itemToDisplay?.discount || 0));
  const totalDiscount = useMemo(
    () => (discount > 0 ? discount : calculatedItems.reduce((acc, it) => acc + it.discAmount, 0)),
    [calculatedItems, discount]
  );
  const subtotal = Math.abs(Number(itemToDisplay?.subtotal || 0));
  const totalTaxable = useMemo(
    () => (subtotal > 0 ? subtotal : calculatedItems.reduce((acc, it) => acc + it.taxable, 0)),
    [calculatedItems, subtotal]
  );
  const tax = Math.abs(Number(itemToDisplay?.tax || 0));
  const totalGst = useMemo(
    () => (tax > 0 ? tax : calculatedItems.reduce((acc, it) => acc + it.gstAmt, 0)),
    [calculatedItems, tax]
  );
  const grandTotal = Math.abs(
    Number(itemToDisplay?.grandTotal || itemToDisplay?.returnAmount || 0)
  );
  const payableTotal = useMemo(
    () => (grandTotal > 0 ? grandTotal : calculatedItems.reduce((acc, it) => acc + it.finalAmt, 0)),
    [grandTotal, calculatedItems]
  );
  const totalUnits = useMemo(
    () => calculatedItems.reduce((acc, it) => acc + it.qty, 0),
    [calculatedItems]
  );

  const gstSlabs = useMemo(() => {
    const map = {};
    calculatedItems.forEach((it) => {
      const r = it.gstRate;
      if (!map[r]) {
        map[r] = { rate: r, taxable: 0, totalTax: 0 };
      }
      map[r].taxable += it.taxable;
      map[r].totalTax += it.gstAmt;
    });
    return Object.values(map)
      .sort((a, b) => Number(a.rate) - Number(b.rate))
      .map((entry) => ({
        rate: entry.rate,
        taxable: entry.taxable,
        cgst: entry.totalTax / 2,
        sgst: entry.totalTax / 2,
        totalTax: entry.totalTax,
      }));
  }, [calculatedItems]);

  const freshItems = useMemo(
    () => calculatedItems.filter((it) => it.motive === "general" || it.condition === "general"),
    [calculatedItems]
  );
  const scrapItems = useMemo(
    () =>
      calculatedItems.filter(
        (it) =>
          it.motive === "broken" ||
          it.motive === "expired" ||
          it.condition === "broken" ||
          it.condition === "expired"
      ),
    [calculatedItems]
  );

  const hasFreshItems = freshItems.length > 0;
  const totalFreshQty = useMemo(
    () => freshItems.reduce((acc, it) => acc + (Number(it.qty) || 0), 0),
    [freshItems]
  );
  const hasScrapItems = scrapItems.length > 0;
  const totalScrapQty = useMemo(
    () => scrapItems.reduce((acc, it) => acc + (Number(it.qty) || 0), 0),
    [scrapItems]
  );
  const totalBrokenQty = useMemo(
    () =>
      scrapItems
        .filter((it) => it.motive === "broken" || it.condition === "broken")
        .reduce((acc, it) => acc + (Number(it.qty) || 0), 0),
    [scrapItems]
  );
  const totalExpiredQty = useMemo(
    () =>
      scrapItems
        .filter((it) => it.motive === "expired" || it.condition === "expired")
        .reduce((acc, it) => acc + (Number(it.qty) || 0), 0),
    [scrapItems]
  );

  const returnTypeLower = String(
    itemToDisplay?.returnType || itemToDisplay?.refundMethod || ""
  ).toLowerCase();
  const isAdvance = returnTypeLower.includes("advance");
  const isCreditNote = returnTypeLower.includes("credit");
  const isSplitRefund = returnTypeLower.includes("split");
  const refundChannelLabel = isAdvance
    ? "Advance Credit"
    : isCreditNote
      ? "Credit Note"
      : isSplitRefund
        ? "Split Refund"
        : "Cash Refund";

  const rawDenoms =
    Array.isArray(itemToDisplay?.refundDenominations) &&
    itemToDisplay.refundDenominations.length > 0
      ? itemToDisplay.refundDenominations
      : Array.isArray(itemToDisplay?.denominations)
        ? itemToDisplay.denominations
        : [];
  const denoms = rawDenoms
    .map((d) => ({
      note: Number(d.denomination || d.note || 0),
      count: Number(d.quantity || d.count || 0),
      total: Number(d.denomination || d.note || 0) * Number(d.quantity || d.count || 0),
    }))
    .filter((d) => d.note > 0 && d.count > 0);

  const refundPayments = Array.isArray(itemToDisplay?.payments) ? itemToDisplay.payments : [];
  const isInterCompany = Boolean(
    itemToDisplay?.isInterCompany ||
      itemToDisplay?.isOriginalPurchaseReturn ||
      itemToDisplay?.originCompany
  );
  const isAlreadyIngested = Boolean(itemToDisplay?.ingestionDetails?.ingestedToStore);
  const ingestedDest = itemToDisplay?.ingestionDetails?.ingestedDestination || "STOCK_MATRIX";
  const ingestedToScrapBin = ingestedDest === "SCRAP_BIN";
  const ingestedMixed = ingestedDest === "MIXED";
  const isScrapQuarantined = Boolean(itemToDisplay?.scrapDetails?.quarantined);

  const handleCopy = (key, value) => {
    if (!value || value === "—" || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const handleIngestFreshStock = async (selectedIds = []) => {
    const id = itemToDisplay?._id || itemToDisplay?.id;
    if (!id) return;

    const selectedUnitsCount = freshItems
      .filter(
        (it) =>
          !Array.isArray(selectedIds) ||
          selectedIds.length === 0 ||
          selectedIds.includes(String(it._id || it.id))
      )
      .reduce((sum, it) => sum + (Number(it.qty) || 0), 0);

    setIsIngesting(true);
    try {
      const targetBranchId =
        currentBranch?._id || currentBranch?.id || branchObj?._id || itemToDisplay?.branchId;
      const res = await salesReturnService.ingestFreshStockToStore(
        id,
        targetBranchId,
        freshDestination,
        selectedIds
      );
      const updated = res?.data?.data || res?.data;
      uiToast.success(
        freshDestination === "SCRAP_BIN"
          ? "Fresh Stock Moved to Scrap Bin"
          : "Stock Ingested Successfully",
        freshDestination === "SCRAP_BIN"
          ? `Moved ${selectedUnitsCount || totalFreshQty} fresh unit(s) into the Scrap Bin ([FRESH_RETURN]).`
          : `Imported ${selectedUnitsCount || totalFreshQty} fresh unit(s) into Stock Matrix shelf inventory.`
      );
      setShowIngestConfirm(false);

      if (updated) {
        setOverrideItem(updated);
      } else {
        const refreshed = await salesReturnService.getSalesReturnById(id);
        const refData = refreshed?.data?.data || refreshed?.data;
        if (refData) setOverrideItem(refData);
      }
      onUpdated?.();
    } catch (err) {
      uiToast.error(
        "Ingestion Failed",
        err?.response?.data?.message ||
          err?.message ||
          "Failed to import fresh stock into Stock Matrix."
      );
    } finally {
      setIsIngesting(false);
    }
  };

  const handleQuarantineScrap = async () => {
    const id = itemToDisplay?._id || itemToDisplay?.id;
    if (!id) return;

    setIsQuarantining(true);
    try {
      const targetBranchId =
        currentBranch?._id || currentBranch?.id || branchObj?._id || itemToDisplay?.branchId;
      const res = await salesReturnService.quarantineScrapToStore(id, targetBranchId);
      const updated = res?.data?.data || res?.data;
      uiToast.success(
        "Scrap Quarantined Successfully",
        `Moved ${totalScrapQty} broken/expired unit(s) into non-sellable Scrap Bin.`
      );
      setShowScrapConfirm(false);

      if (updated) {
        setOverrideItem(updated);
      } else {
        const refreshed = await salesReturnService.getSalesReturnById(id);
        const refData = refreshed?.data?.data || refreshed?.data;
        if (refData) setOverrideItem(refData);
      }
      onUpdated?.();
    } catch (err) {
      uiToast.error(
        "Quarantine Failed",
        err?.response?.data?.message ||
          err?.message ||
          "Failed to move damaged/expired stock to Scrap Bin."
      );
    } finally {
      setIsQuarantining(false);
    }
  };

  const handleApproveReturn = async () => {
    const id = itemToDisplay?._id || itemToDisplay?.id;
    if (!id) return;

    setIsApproving(true);
    try {
      const res = await salesReturnService.approveSalesReturn(id, { note: approvalNote });
      const updated = res?.data?.data || res?.data;
      uiToast.success(
        "Return Approved Successfully",
        "The sales return has been approved and notes synchronized to the credit note."
      );
      setShowApproveModal(false);
      setApprovalNote("");

      if (updated) {
        setOverrideItem(updated);
      } else {
        const refreshed = await salesReturnService.getSalesReturnById(id);
        const refData = refreshed?.data?.data || refreshed?.data;
        if (refData) setOverrideItem(refData);
      }
      onUpdated?.();
    } catch (err) {
      uiToast.error(
        "Approval Failed",
        err?.response?.data?.message || err?.message || "Failed to approve sales return."
      );
    } finally {
      setIsApproving(false);
    }
  };

  if (!itemToDisplay) return null;

  const statusColor = RETURN_STATUS_COLOR_MAP[itemToDisplay.status] || "neutral";
  const roundOffVal = Number(itemToDisplay?.roundOff || 0);

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <UIModalTitle>Sales Return Memo</UIModalTitle>
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
            {returnNo}
          </span>
          <UIBadge size="xs" color={isB2B ? "info" : "error"} variant="soft">
            {isB2B ? "B2B RETURN" : "B2C RETURN"}
          </UIBadge>
          <UIBadge size="xs" color={statusColor} variant="dot">
            {itemToDisplay.status || "Completed"}
          </UIBadge>
          {isInterCompany && (
            <UIBadge size="xs" color="info" variant="outline">
              <Truck className="size-3" />
              Inter-Company
            </UIBadge>
          )}
          {itemToDisplay?.returnMotive && itemToDisplay.returnMotive !== "general" && (
            <UIBadge
              size="xs"
              color={
                itemToDisplay.returnMotive === "expired"
                  ? "warning"
                  : itemToDisplay.returnMotive === "broken"
                    ? "error"
                    : "info"
              }
              variant="soft"
            >
              {String(itemToDisplay.returnMotive).toUpperCase()}
            </UIBadge>
          )}
        </div>
        <UIModalDescription>
          {`${customerName}${
            customerMobile && customerMobile !== "—" ? ` (${customerMobile})` : ""
          } · ${returnDate}${returnTime ? ` ${returnTime}` : ""} · ${branchName}${
            originalInvoiceNo !== "—" ? ` · Against Bill ${originalInvoiceNo}` : ""
          }`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-error/10 text-error font-bold text-base tracking-wide border border-error/20">
                {getInitials(customerName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-text truncate" title={customerName}>
                  {customerName}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                    {customerMobile}
                  </span>
                  {customerObj?.customerCode && (
                    <UIBadge size="xs" color="neutral" variant="soft">
                      {customerObj.customerCode}
                    </UIBadge>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Refund Mode
                </div>
                <div className="font-semibold text-text truncate mt-0.5">{refundChannelLabel}</div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Original Bill
                </div>
                <div className="font-mono font-medium text-primary truncate mt-0.5">
                  {originalInvoiceNo}
                </div>
              </div>
              {doctorDisplayName && (
                <div className="col-span-2 min-w-0">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                    Prescribing Doctor
                  </div>
                  <div className="font-medium text-text truncate mt-0.5 inline-flex items-center gap-1 max-w-full">
                    <Stethoscope className="size-3 shrink-0 text-primary" />
                    <span className="truncate">{doctorDisplayName}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-muted">Total Refund</span>
                <span className="text-base font-bold font-mono tabular-nums text-error">
                  {formatCurrency(payableTotal)}
                </span>
              </div>
              {creditNoteNo && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
                  <span className="text-text-muted font-medium">Credit Note</span>
                  <span className="font-mono font-bold text-primary">#{creditNoteNo}</span>
                </div>
              )}
              {debitNoteNo && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
                  <span className="text-text-muted font-medium">Debit Note</span>
                  <span className="font-mono font-bold text-text">#{debitNoteNo}</span>
                </div>
              )}
            </div>
          </div>

          {/* 2x2 Summary KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Items / Units</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {calculatedItems.length} · {totalUnits}u
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Taxable Value</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {formatCurrency(totalTaxable)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">GST Reversal</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-warning">
                {formatCurrency(totalGst)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Fresh / Scrap</div>
              <div className="mt-1 text-xs font-bold font-mono tabular-nums text-text">
                {totalFreshQty}u / {totalScrapQty}u
              </div>
            </div>
          </div>

          {/* Quick Copy Identifiers */}
          <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
              Quick Copy Details
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleCopy("retNo", returnNo)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
              >
                {copiedKey === "retNo" ? (
                  <Check className="size-3 text-success" />
                ) : (
                  <Copy className="size-3" />
                )}
                <strong className="font-mono text-text">{returnNo}</strong>
              </button>
              {originalInvoiceNo !== "—" && (
                <button
                  type="button"
                  onClick={() => handleCopy("origInv", originalInvoiceNo)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "origInv" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{originalInvoiceNo}</strong>
                </button>
              )}
              {creditNoteNo && (
                <button
                  type="button"
                  onClick={() => handleCopy("cnNo", creditNoteNo)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "cnNo" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{creditNoteNo}</strong>
                </button>
              )}
              {itemToDisplay?.transferOrderNo && (
                <button
                  type="button"
                  onClick={() => handleCopy("toNo", itemToDisplay.transferOrderNo)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "toNo" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{itemToDisplay.transferOrderNo}</strong>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Right Detail Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {/* Compact Pinned Operational Badges Strip */}
          {((isInterCompany && isApproved) ||
            itemToDisplay?.transferOrderNo ||
            isAlreadyIngested ||
            (isScrapQuarantined && hasScrapItems)) && (
            <div className="shrink-0 flex flex-wrap items-center gap-2">
              {isInterCompany && isApproved && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-success-soft text-success border border-success/20 text-[11px] font-semibold">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  Approved
                  {itemToDisplay?.approvedByName ? ` by ${itemToDisplay.approvedByName}` : ""}
                  {itemToDisplay?.approvedAt ? ` (${formatISTDate(itemToDisplay.approvedAt)})` : ""}
                </span>
              )}
              {itemToDisplay?.transferOrderNo && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-warning-soft text-warning border border-warning/20 text-[11px] font-semibold">
                  <Archive className="size-3.5 shrink-0" />
                  Scrap Transfer #{itemToDisplay.transferOrderNo}
                </span>
              )}
              {isAlreadyIngested && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold",
                    ingestedToScrapBin
                      ? "bg-warning-soft text-warning border-warning/20"
                      : "bg-primary-soft text-primary border-primary/20"
                  )}
                >
                  <Sparkles className="size-3.5 shrink-0" />
                  {ingestedMixed
                    ? "Routed (Matrix & Scrap)"
                    : ingestedToScrapBin
                      ? "Fresh Stock -> Scrap Bin"
                      : "Fresh Stock Ingested"}
                </span>
              )}
              {isScrapQuarantined && hasScrapItems && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-warning-soft text-warning border border-warning/20 text-[11px] font-semibold">
                  <Archive className="size-3.5 shrink-0" />
                  Scrap Quarantined ({totalScrapQty}u)
                </span>
              )}
            </div>
          )}

          <div className="shrink-0">
            <UITabs
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
              tabs={[
                {
                  id: "items",
                  label: "Returned Items",
                  icon: <Package className="size-3.5" />,
                  badge: calculatedItems.length || undefined,
                },
                {
                  id: "settlement",
                  label: "Refund, GST & Notes",
                  icon: <Wallet className="size-3.5" />,
                },
                {
                  id: "routing",
                  label: "Stock Routing & Approval",
                  icon: <Boxes className="size-3.5" />,
                },
                {
                  id: "audit",
                  label: "Customer, Doctor & Audit",
                  icon: <ShieldCheck className="size-3.5" />,
                },
              ]}
            />
          </div>

          {activeTab === "items" ? (
            <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
              {/* Box Partitioning & Filter Bar (Inter-Company Returns) */}
              {isInterCompany && boxGroups.length > 0 && (
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-surface-alt/40 border border-border/70 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold text-text-muted flex items-center gap-1 mr-1">
                      <Boxes className="size-3.5 text-primary" /> Box Filter:
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedBoxFilter("ALL")}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1.5",
                        selectedBoxFilter === "ALL"
                          ? "bg-primary text-primary-contrast font-semibold shadow-2xs"
                          : "bg-surface hover:bg-surface-hover text-text-muted border border-border/60"
                      )}
                    >
                      <span>All Items</span>
                      <span className="text-[10px] font-mono opacity-80">
                        ({calculatedItems.length})
                      </span>
                    </button>
                    {boxGroups.map((box) => (
                      <button
                        key={box.boxKey}
                        type="button"
                        onClick={() => setSelectedBoxFilter(box.boxKey)}
                        className={cn(
                          "px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1.5",
                          selectedBoxFilter === box.boxKey
                            ? "bg-primary text-primary-contrast font-semibold shadow-2xs"
                            : "bg-surface hover:bg-surface-hover text-text-muted border border-border/60"
                        )}
                        title={box.boxLabel}
                      >
                        <span className="font-semibold">📦 {box.boxLabel}</span>
                        <span className="text-[10px] font-mono opacity-80">
                          {box.items.length} ({box.totalQty}u)
                        </span>
                      </button>
                    ))}
                  </div>
                  <span className="text-[10.5px] text-text-muted hidden sm:inline font-medium">
                    {displayedItems.length} of {calculatedItems.length} items
                  </span>
                </div>
              )}

              <UIScrollableTableCard
                className="flex-1 min-h-0"
                header={
                  <>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <RotateCcw className="size-3.5 text-error" />
                      <span>Returned Line Items</span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-text">
                      {displayedItems.length} item(s) · {displayedUnits} unit(s)
                    </span>
                  </>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0 text-[10.5px]">
                    <UITableHead className="py-2.5 px-3">Medicine</UITableHead>
                    {isInterCompany && (
                      <UITableHead align="center" className="py-2.5 px-2">
                        Box
                      </UITableHead>
                    )}
                    <UITableHead className="py-2.5 px-2.5">Batch &amp; Exp</UITableHead>
                    <UITableHead align="center" className="py-2.5 px-2">
                      Condition
                    </UITableHead>
                    <UITableHead align="center" className="py-2.5 px-2">
                      Discounts
                    </UITableHead>
                    <UITableHead align="center" className="py-2.5 px-2">
                      GST
                    </UITableHead>
                    <UITableHead align="right" className="py-2.5 px-2">
                      Qty
                    </UITableHead>
                    <UITableHead align="right" className="py-2.5 px-3">
                      Rate
                    </UITableHead>
                    <UITableHead align="right" className="py-2.5 px-3">
                      Refund
                    </UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {isLoadingDetail && displayedItems.length === 0 ? (
                    <UITableLoading colSpan={isInterCompany ? 9 : 8} rows={5} />
                  ) : displayedItems.length === 0 ? (
                    <UITableEmpty
                      colSpan={isInterCompany ? 9 : 8}
                      title="No returned items found"
                      description="No line items found for the selected filter."
                    />
                  ) : (
                    displayedItems.map((item, idx) => (
                      <UITableRow key={item._id || item.id || idx}>
                        <UITableCell className="py-2.5 px-3 text-xs">
                          <div className="font-semibold text-text leading-tight">{item.name}</div>
                          <div className="text-[10.5px] text-text-muted">
                            {[
                              item.brand,
                              item.pack ? `Pk:${item.pack}` : null,
                              item.originalInvoiceNo ? `Inv:${item.originalInvoiceNo}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </UITableCell>
                        {isInterCompany && (
                          <UITableCell align="center" className="py-2.5 px-2 text-xs whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-mono font-bold bg-primary-soft text-primary border border-primary/30">
                              📦 {item.boxShortLabel || `Box ${item.boxNo || 1}`}
                            </span>
                            {item.subSupplierName && (
                              <div
                                className="text-[9.5px] font-medium text-text-muted truncate max-w-36 mt-0.5"
                                title={item.subSupplierName}
                              >
                                {item.subSupplierName}
                              </div>
                            )}
                          </UITableCell>
                        )}
                        <UITableCell className="py-2.5 px-2.5 text-[11px] font-mono whitespace-nowrap">
                          <div className="font-semibold text-text">{item.batch || "—"}</div>
                          <div className="text-[10px] text-text-muted">Exp: {item.expiry || "—"}</div>
                        </UITableCell>
                        <UITableCell align="center" className="py-2.5 px-2 text-xs">
                          <UIBadge
                            size="xs"
                            color={
                              item.motive === "expired"
                                ? "warning"
                                : item.motive === "broken"
                                  ? "error"
                                  : "primary"
                            }
                            variant="soft"
                          >
                            {item.motive === "expired"
                              ? "Expired"
                              : item.motive === "broken"
                                ? "Broken"
                                : "General"}
                          </UIBadge>
                        </UITableCell>
                        <UITableCell align="center" className="py-2.5 px-2 text-xs">
                          {item.schemePct > 0 ||
                          item.discPct > 0 ||
                          item.conditionPct > 0 ||
                          item.discAmount > 0 ? (
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              {item.schemePct > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 font-mono text-[10px] font-semibold">
                                  Sch {item.schemePct}%
                                </span>
                              )}
                              {item.discPct > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-semibold">
                                  Disc {item.discPct}%
                                </span>
                              )}
                              {item.conditionPct > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold">
                                  Cond {item.conditionPct}%
                                </span>
                              )}
                              {item.discAmount > 0 &&
                                item.schemePct === 0 &&
                                item.discPct === 0 &&
                                item.conditionPct === 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-surface-alt text-text font-mono text-[10px] font-semibold">
                                    -₹{item.discAmount.toFixed(2)}
                                  </span>
                                )}
                            </div>
                          ) : (
                            <span className="text-text-muted/60 font-mono">—</span>
                          )}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-2 text-xs text-text-muted">
                          {item.gstRate}%
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-2 text-xs font-bold text-error whitespace-nowrap">
                          {item.qty}
                          {item.originalSoldQty ? (
                            <span className="text-[10px] font-normal text-text-muted ml-1">
                              /{item.originalSoldQty}
                            </span>
                          ) : null}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-3 text-xs text-text-muted">
                          ₹{item.rate.toFixed(2)}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-3 text-xs font-bold text-error">
                          -₹{item.finalAmt.toFixed(2)}
                        </UITableCell>
                      </UITableRow>
                    ))
                  )}
                </UITableBody>
                {displayedItems.length > 0 && (
                  <tfoot className="sticky bottom-0 z-10 font-semibold text-xs">
                    <tr>
                      <td
                        colSpan={isInterCompany ? 6 : 5}
                        className="py-2.5 px-3 border-t border-border bg-surface-alt text-text-muted"
                      >
                        Totals ({displayedItems.length} item(s))
                      </td>
                      <td className="py-2.5 px-2 border-t border-border bg-surface-alt text-right font-mono text-error">
                        {displayedUnits}
                      </td>
                      <td className="py-2.5 px-3 border-t border-border bg-surface-alt" />
                      <td className="py-2.5 px-3 border-t border-border bg-surface-alt text-right font-mono font-bold text-error">
                        -{formatCurrency(payableTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </UIScrollableTableCard>

              <div className="shrink-0 rounded-2xl border border-border bg-surface-alt/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px]">
                  <span className="text-text-muted">
                    MRP Value: <strong className="text-text">{formatCurrency(totalMrp)}</strong>
                  </span>
                  <span className="text-text-muted">
                    Taxable: <strong className="text-text">{formatCurrency(totalTaxable)}</strong>
                  </span>
                  {totalDiscount > 0 && (
                    <span className="text-primary">
                      Discount: <strong>-{formatCurrency(totalDiscount)}</strong>
                    </span>
                  )}
                  <span className="text-warning">
                    GST Reversal: <strong>-{formatCurrency(totalGst)}</strong>
                  </span>
                  {roundOffVal !== 0 && (
                    <span className="text-text-muted">
                      Round Off:{" "}
                      <strong className="text-text">
                        {roundOffVal > 0 ? "+" : "-"}
                        {formatCurrency(Math.abs(roundOffVal))}
                      </strong>
                    </span>
                  )}
                </div>
                <div className="font-mono text-sm font-extrabold text-text ml-auto">
                  Total Refund:{" "}
                  <span className="text-error text-base">{formatCurrency(payableTotal)}</span>
                </div>
              </div>
            </div>
          ) : activeTab === "settlement" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
              {/* Refund Channel & Denominations */}
              <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between pb-2.5 border-b border-border/60">
                  <div>
                    <h3 className="font-bold text-xs uppercase tracking-wider text-text">
                      Refund Settlement Details
                    </h3>
                    <span className="text-[11px] text-text-muted">
                      Mode: <strong className="text-text">{refundChannelLabel}</strong> (
                      {itemToDisplay?.refundMethod || itemToDisplay?.paymentMethod || "Cash"})
                    </span>
                  </div>
                  <span className="font-mono text-base font-bold text-error tabular-nums">
                    {formatCurrency(payableTotal)}
                  </span>
                </div>

                {denoms.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted block">
                      Refund Cash Denominations
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {denoms.map((d, i) => {
                        const cfg = DENOM_CONFIG[d.note] || {
                          label: `₹${d.note}`,
                          color: "text-text bg-surface-alt border-border",
                        };
                        return (
                          <span
                            key={i}
                            className={cn(
                              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono",
                              cfg.color
                            )}
                          >
                            <strong>{cfg.label}</strong>×{d.count} = ₹
                            {d.total.toLocaleString("en-IN")}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {refundPayments.length > 0 && (
                  <div className="pt-2 border-t border-border/60 space-y-1.5">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted block">
                      Split Refund Breakdown ({refundPayments.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {refundPayments.map((p, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-surface-alt/50 border border-border/70 flex items-center justify-between text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-text">
                              {p.paymentMode || p.paymentType || p.method || "Refund Component"}
                            </div>
                            {p.referenceNo && (
                              <div className="text-[10.5px] font-mono text-text-muted">
                                Ref: {p.referenceNo}
                              </div>
                            )}
                          </div>
                          <span className="font-mono font-bold text-text">
                            {formatCurrency(p.amount || 0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {creditNoteObj && (
                  <UIKeyValueList
                    title="Issued Credit Note Details"
                    layout="bordered"
                    size="sm"
                    items={[
                      {
                        label: "Credit Note #",
                        value: creditNoteObj.creditNoteNo || creditNoteNo,
                        mono: true,
                        copyable: true,
                      },
                      { label: "Status", value: creditNoteObj.status || "ACTIVE" },
                      {
                        label: "Total Issued",
                        value: formatCurrency(creditNoteObj.totalAmount || payableTotal),
                        mono: true,
                      },
                      {
                        label: "Redeemed / Balance",
                        value: `Used: ${formatCurrency(
                          creditNoteObj.redeemedAmount || 0
                        )} · Bal: ${formatCurrency(creditNoteObj.balanceAmount || 0)}`,
                        mono: true,
                      },
                      ...(creditNoteObj.expiryDate
                        ? [
                            {
                              label: "Valid Until (IST)",
                              value: formatISTDate(creditNoteObj.expiryDate),
                              mono: true,
                            },
                          ]
                        : []),
                    ]}
                  />
                )}

                {creditTxObj && (
                  <UIKeyValueList
                    title="Linked Original Credit Ledger"
                    layout="bordered"
                    size="sm"
                    items={[
                      { label: "Invoice #", value: creditTxObj.invoiceNo || originalInvoiceNo, mono: true },
                      { label: "Credit Status", value: creditTxObj.status || "—" },
                      {
                        label: "Remaining Balance Due",
                        value: formatCurrency(creditTxObj.balanceDue || 0),
                        mono: true,
                      },
                    ]}
                  />
                )}
              </div>

              {/* GST Reversal Table */}
              <UIScrollableTableCard
                bounded={false}
                scrollClassName="max-h-[240px]"
                header={
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Scale className="size-3.5 text-warning" />
                    <span>GST Reversal Breakdown</span>
                  </div>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0 text-[10.5px]">
                    <UITableHead className="py-2 px-3">GST Slab</UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      Taxable Value
                    </UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      CGST
                    </UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      SGST
                    </UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      GST Reversal
                    </UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {gstSlabs.length === 0 ? (
                    <UITableEmpty
                      colSpan={5}
                      title="No GST entries"
                      description="No item tax lines found."
                    />
                  ) : (
                    gstSlabs.map((slab) => (
                      <UITableRow key={slab.rate}>
                        <UITableCell className="py-2 px-3 text-xs font-bold text-primary">
                          {slab.rate}% Slab
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2 px-3 text-xs text-text">
                          {formatCurrency(slab.taxable)}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2 px-3 text-xs text-text-muted">
                          {formatCurrency(slab.cgst)}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2 px-3 text-xs text-text-muted">
                          {formatCurrency(slab.sgst)}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2 px-3 text-xs font-bold text-warning">
                          -{formatCurrency(slab.totalTax)}
                        </UITableCell>
                      </UITableRow>
                    ))
                  )}
                </UITableBody>
              </UIScrollableTableCard>

              {/* Notes & Reason Card */}
              <div className="rounded-2xl border border-border bg-surface p-4 space-y-2 text-xs">
                <div className="font-bold uppercase tracking-wider text-text-muted text-[10.5px]">
                  Return Motive &amp; Notes
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-text-muted block text-[11px]">Return Motive</span>
                    <strong className="text-text capitalize">
                      {itemToDisplay?.returnMotive || "general"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-text-muted block text-[11px]">Reason / Approval Note</span>
                    <span className="text-text">
                      {itemToDisplay?.approvalNote || itemToDisplay?.reason || "—"}
                    </span>
                  </div>
                </div>
                {itemToDisplay?.notes && (
                  <div className="pt-2 border-t border-border/60 text-text-muted">
                    {itemToDisplay.notes}
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === "routing" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 content-start">
                <UIKeyValueList
                  title="Fresh Stock Ingestion (Stock Matrix)"
                  layout="bordered"
                  size="sm"
                  items={[
                    {
                      label: "Eligible Fresh Stock",
                      value: `${freshItems.length} item(s) · ${totalFreshQty} unit(s)`,
                      mono: true,
                    },
                    {
                      label: "Ingestion Status",
                      value: isAlreadyIngested
                        ? ingestedMixed
                          ? "Routed (Matrix + Scrap)"
                          : ingestedToScrapBin
                            ? "Moved to Fresh Scrap Bin"
                            : "Ingested to Stock Matrix"
                        : hasFreshItems
                          ? "Pending Ingestion"
                          : "No Fresh Items",
                    },
                    {
                      label: "Destination",
                      value: itemToDisplay?.ingestionDetails?.ingestedDestination || "—",
                    },
                    {
                      label: "Ingested Branch",
                      value:
                        itemToDisplay?.ingestionDetails?.ingestedBranchId?.name || "—",
                    },
                    {
                      label: "Ingested At (IST)",
                      value: itemToDisplay?.ingestionDetails?.ingestedAt
                        ? formatISTDateTime(itemToDisplay.ingestionDetails.ingestedAt)
                        : "—",
                      mono: true,
                    },
                    {
                      label: "Ingested By",
                      value: formatActor(itemToDisplay?.ingestionDetails?.ingestedBy),
                    },
                  ]}
                />

                <UIKeyValueList
                  title="Damaged / Expired Quarantine (Scrap Bin)"
                  layout="bordered"
                  size="sm"
                  items={[
                    {
                      label: "Scrap Items Summary",
                      value: `${scrapItems.length} item(s) · ${totalScrapQty}u (Broken: ${totalBrokenQty}u, Expired: ${totalExpiredQty}u)`,
                      mono: true,
                    },
                    {
                      label: "Quarantine Status",
                      value: isScrapQuarantined
                        ? "Quarantined in Scrap Bin"
                        : hasScrapItems
                          ? "Pending Quarantine"
                          : "No Scrap Items",
                    },
                    {
                      label: "Quarantined Branch",
                      value:
                        itemToDisplay?.scrapDetails?.quarantinedBranchId?.name || "—",
                    },
                    {
                      label: "Quarantined At (IST)",
                      value: itemToDisplay?.scrapDetails?.quarantinedAt
                        ? formatISTDateTime(itemToDisplay.scrapDetails.quarantinedAt)
                        : "—",
                      mono: true,
                    },
                    {
                      label: "Quarantined By",
                      value: formatActor(itemToDisplay?.scrapDetails?.quarantinedBy),
                    },
                    {
                      label: "Scrap Transfer Order #",
                      value: itemToDisplay?.transferOrderNo || "—",
                      mono: Boolean(itemToDisplay?.transferOrderNo),
                      copyable: Boolean(itemToDisplay?.transferOrderNo),
                    },
                  ]}
                />

                <UIKeyValueList
                  title="Inter-Company Approval & Consignment"
                  layout="bordered"
                  size="sm"
                  className="xl:col-span-2"
                  items={[
                    {
                      label: "Return Origin Scope",
                      value: isInterCompany ? "Inter-Company Return Consignment" : "Store / Direct Return",
                    },
                    { label: "Approval Status", value: isApproved ? "Approved" : "Not Approved / Direct" },
                    {
                      label: "Approved By",
                      value: formatActor(
                        itemToDisplay?.approvedBy,
                        itemToDisplay?.approvedByName
                      ),
                    },
                    {
                      label: "Approved At (IST)",
                      value: itemToDisplay?.approvedAt
                        ? formatISTDateTime(itemToDisplay.approvedAt)
                        : "—",
                      mono: true,
                    },
                    { label: "Approval Note", value: itemToDisplay?.approvalNote || "—" },
                    {
                      label: "Debit Note #",
                      value: debitNoteNo || "—",
                      mono: Boolean(debitNoteNo),
                    },
                  ]}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 content-start">
                <UIKeyValueList
                  title="Customer & Original Invoice Reference"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Customer Name", value: customerName },
                    {
                      label: "Customer Code",
                      value: customerObj?.customerCode || "—",
                      mono: Boolean(customerObj?.customerCode),
                    },
                    {
                      label: "Customer Type",
                      value: customerObj?.customerType || (isB2B ? "B2B" : "B2C"),
                    },
                    { label: "Phone", value: customerMobile, mono: true },
                    {
                      label: "GSTIN / PAN",
                      value:
                        [customerGstin, customerObj?.panNumber].filter(Boolean).join(" · ") || "—",
                      mono: true,
                    },
                    {
                      label: "Billing Address",
                      value: formatAddress(customerObj?.billingAddress),
                    },
                    {
                      label: "Original Invoice #",
                      value: originalInvoiceNo,
                      mono: originalInvoiceNo !== "—",
                      copyable: originalInvoiceNo !== "—",
                    },
                    ...(originalInvoiceObj
                      ? [
                          {
                            label: "Original Bill Date & Value",
                            value: `${
                              originalInvoiceObj.date ? formatISTDate(originalInvoiceObj.date) : "—"
                            } · ${formatCurrency(originalInvoiceObj.grandTotal || 0)}`,
                            mono: true,
                          },
                        ]
                      : []),
                  ]}
                />

                <UIKeyValueList
                  title="Doctor, Facility & Audit Trail"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Prescribing Doctor", value: doctorDisplayName || "—" },
                    {
                      label: "Doctor Specialty / Hospital",
                      value:
                        [doctorObj?.specialty, doctorObj?.hospitalName].filter(Boolean).join(" · ") ||
                        "—",
                    },
                    {
                      label: "Branch",
                      value: `${branchName}${branchObj?.branchCode ? ` (${branchObj.branchCode})` : ""}`,
                    },
                    {
                      label: "Company",
                      value: companyObj?.name
                        ? `${companyObj.name}${companyObj.gstin ? ` · GSTIN ${companyObj.gstin}` : ""}`
                        : currentCompany?.name || "—",
                    },
                    {
                      label: "Business Day (IST)",
                      value: businessDayObj
                        ? `${businessDayObj.istDate || formatISTDate(businessDayObj.businessDate)} · ${
                            businessDayObj.businessDayNo || ""
                          } (${businessDayObj.status || "—"})`
                        : returnDate,
                      mono: true,
                    },
                    {
                      label: "Shift Session",
                      value: shiftObj
                        ? `${shiftObj.shiftNo || `SHF-${shiftObj.shiftNumber || ""}`} (${
                            shiftObj.status || "—"
                          })`
                        : "—",
                    },
                    { label: "Processed By", value: cashierName },
                    {
                      label: "Created / Updated (IST)",
                      value: itemToDisplay?.createdAt
                        ? formatISTDateTime(itemToDisplay.createdAt)
                        : `${returnDate}${returnTime ? ` ${returnTime}` : ""}`,
                      mono: true,
                    },
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            variant="outline"
            size="sm"
            onClick={onOpenPrintModal}
            startIcon={<Printer className="size-4" />}
          >
            Print Memo
          </UIButton>

          {isInterCompany && isApproved && isAlreadyIngested && (
            <span
              className={cn(
                "hidden sm:inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded border",
                ingestedToScrapBin
                  ? "text-warning bg-warning-soft border-warning/20"
                  : "text-primary bg-primary-soft border-primary/20"
              )}
            >
              <CheckCircle2 className="size-3.5" />
              {ingestedMixed
                ? "Matrix + Scrap"
                : ingestedToScrapBin
                  ? "Fresh in Scrap Bin"
                  : "Ingested to Matrix"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          {isInterCompany && isApproved && hasFreshItems && !isAlreadyIngested && (
            <UIButton
              variant="primary"
              size="sm"
              onClick={() => {
                setFreshDestination("STOCK_MATRIX");
                setShowIngestConfirm(true);
              }}
              disabled={isIngesting || isQuarantining}
              startIcon={
                isIngesting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Sparkles className="size-3.5" />
                )
              }
            >
              Import Fresh Stock to Matrix
            </UIButton>
          )}

          {isInterCompany && isApproved && hasScrapItems && !isScrapQuarantined && (
            <UIButton
              variant="outline"
              size="sm"
              onClick={() => setShowScrapConfirm(true)}
              disabled={isIngesting || isQuarantining}
              startIcon={
                isQuarantining ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Archive className="size-3.5 text-warning" />
                )
              }
              className="font-bold border-warning/40 text-warning bg-warning-soft hover:bg-warning-soft"
            >
              Move Broken &amp; Expired to Scrap Bin
            </UIButton>
          )}

          {isInterCompany && !isApproved && (
            <UIButton
              variant="primary"
              size="sm"
              onClick={() => setShowApproveModal(true)}
              disabled={isApproving || isIngesting || isQuarantining}
              startIcon={
                isApproving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )
              }
            >
              Approve Return
            </UIButton>
          )}

          <UIButton variant="outline" size="sm" onClick={onClose}>
            Close
          </UIButton>
        </div>
      </UIModalFooter>

      {/* Sub-modal 1: Import Fresh Stock */}
      {showIngestConfirm && (
        <FreshStockIngestModal
          isOpen={showIngestConfirm}
          onClose={() => setShowIngestConfirm(false)}
          destination={freshDestination}
          onChangeDestination={setFreshDestination}
          facilityName={currentBranch?.name || branchName || "Active Facility"}
          referenceNo={returnNo}
          items={freshItems}
          ingestedItemKeys={itemToDisplay?.ingestionDetails?.ingestedItemKeys || []}
          itemDestinations={itemToDisplay?.ingestionDetails?.itemDestinations || []}
          isSubmitting={isIngesting}
          onConfirm={handleIngestFreshStock}
        />
      )}

      {/* Sub-modal 2: Move Broken & Expired Stock to Scrap Bin */}
      {showScrapConfirm && (
        <UIModal
          isOpen={showScrapConfirm}
          onClose={() => !isQuarantining && setShowScrapConfirm(false)}
          size="md"
        >
          <div className="p-5 font-sans space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-border">
              <div className="size-8 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
                <Archive className="size-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-text">
                  Move Damaged &amp; Expired Items to Scrap Bin
                </h3>
                <p className="text-xs text-text-muted">
                  Quarantine items into non-sellable Scrap Bin (SCRAP_BROKEN / SCRAP_EXPIRED)
                </p>
              </div>
            </div>

            <div className="p-3 bg-surface-alt/40 border border-border/70 rounded-lg text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-text-muted">Target Facility:</span>
                <strong className="text-text font-semibold">
                  {currentBranch?.name || branchName || "Active Facility"}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Eligible Scrap Items:</span>
                <span className="font-bold text-warning">
                  {scrapItems.length} {scrapItems.length === 1 ? "item" : "items"} ({totalScrapQty}{" "}
                  units)
                  {totalBrokenQty > 0 && ` • ${totalBrokenQty} broken`}
                  {totalExpiredQty > 0 && ` • ${totalExpiredQty} expired`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Return Ref:</span>
                <span className="font-mono text-text">#{returnNo}</span>
              </div>
            </div>

            <UIScrollableTableCard bounded={false} scrollClassName="max-h-48" className="rounded-xl">
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0 text-[10.5px]">
                  <UITableHead className="py-2 px-3">Product</UITableHead>
                  <UITableHead className="py-2 px-2">Batch</UITableHead>
                  <UITableHead align="center" className="py-2 px-2">
                    Condition
                  </UITableHead>
                  <UITableHead align="right" className="py-2 px-3">
                    Qty
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {scrapItems.map((item, idx) => (
                  <UITableRow key={idx}>
                    <UITableCell className="py-2 px-3 text-xs font-medium text-text">
                      <span>{item.name}</span>
                      {item.pack && (
                        <span className="text-[10px] text-text-muted block">Pk: {item.pack}</span>
                      )}
                    </UITableCell>
                    <UITableCell mono className="py-2 px-2 text-[11px] text-text-muted">
                      📦 {item.batch || "—"}
                    </UITableCell>
                    <UITableCell align="center" className="py-2 px-2 text-xs">
                      <UIBadge
                        size="xs"
                        color={
                          item.motive === "broken" || item.condition === "broken"
                            ? "error"
                            : "warning"
                        }
                        variant="soft"
                      >
                        {item.motive === "broken" || item.condition === "broken"
                          ? "Broken"
                          : "Expired"}
                      </UIBadge>
                    </UITableCell>
                    <UITableCell align="right" mono className="py-2 px-3 text-xs font-bold text-warning">
                      {item.qty}
                    </UITableCell>
                  </UITableRow>
                ))}
              </UITableBody>
            </UIScrollableTableCard>

            <p className="text-[11px] text-text-muted leading-relaxed">
              These units will be credited into the facility&apos;s non-sellable quarantine scrap
              batches (marked with 📦 incoming box badge). They are isolated from active shelves and
              cannot be sold in POS billing.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <UIButton
                variant="outline"
                size="sm"
                onClick={() => setShowScrapConfirm(false)}
                disabled={isQuarantining}
              >
                Cancel
              </UIButton>
              <UIButton
                variant="primary"
                size="sm"
                onClick={handleQuarantineScrap}
                disabled={isQuarantining}
                startIcon={
                  isQuarantining ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Archive className="size-3.5" />
                  )
                }
                className="font-bold bg-warning hover:bg-warning-hover text-warning-contrast shadow-xs"
              >
                {isQuarantining ? "Quarantining..." : "Confirm & Move to Scrap Bin"}
              </UIButton>
            </div>
          </div>
        </UIModal>
      )}

      {/* Sub-modal 3: Approval Confirmation */}
      {showApproveModal && (
        <UIModal
          isOpen={showApproveModal}
          onClose={() => !isApproving && setShowApproveModal(false)}
          size="md"
        >
          <div className="p-5 font-sans space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-border">
              <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <CheckCircle2 className="size-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-text">Approve Sales Return</h3>
                <p className="text-xs text-text-muted">
                  Confirm approval for memo #{returnNo} ({formatCurrency(payableTotal)})
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-text-secondary leading-relaxed">
                Approving this return verifies the return memo and synchronizes the approval status
                and note to the associated Credit Note voucher.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text">
                  Approval Note / Remarks:
                </label>
                <textarea
                  rows={3}
                  value={approvalNote}
                  onChange={(e) => setApprovalNote(e.target.value)}
                  placeholder="Add approval note (e.g., Goods inspected & approved by manager)..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-surface text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary/25 transition-all resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <UIButton
                variant="outline"
                size="sm"
                onClick={() => setShowApproveModal(false)}
                disabled={isApproving}
              >
                Cancel
              </UIButton>
              <UIButton
                variant="primary"
                size="sm"
                onClick={handleApproveReturn}
                disabled={isApproving}
                startIcon={
                  isApproving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-3.5" />
                  )
                }
              >
                {isApproving ? "Approving..." : "Confirm Approval"}
              </UIButton>
            </div>
          </div>
        </UIModal>
      )}

      {/* Printable Receipt Modal */}
      {isPrintModalOpen && itemToDisplay && (
        <OrderInvoiceModal
          isOpen={isPrintModalOpen}
          open={isPrintModalOpen}
          onClose={onClosePrintModal}
          saleData={{
            ...itemToDisplay,
            isReturn: true,
            invoiceNo: returnNo,
            customer: itemToDisplay.customerId || {
              name: customerName,
              mobile: customerMobile,
            },
          }}
          branch={currentBranch}
          company={currentCompany}
        />
      )}
    </>
  );
};

export const SalesReturnDetailsDrawer = ({
  open,
  isOpen: propIsOpen,
  onClose,
  returnItem,
  onUpdated,
}) => {
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const isVisible = Boolean(open ?? propIsOpen);

  const modalKey = returnItem
    ? `${returnItem._id || returnItem.id || returnItem.returnNo || "ret"}`
    : "closed";

  return (
    <UIModal
      isOpen={Boolean(isVisible && returnItem)}
      onClose={onClose}
      closeOnBackdrop={true}
      closeOnEsc={!isPrintModalOpen}
      showCloseButton={true}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isVisible && returnItem && (
        <SalesReturnDetailsContent
          key={modalKey}
          returnItem={returnItem}
          onClose={onClose}
          onUpdated={onUpdated}
          isPrintModalOpen={isPrintModalOpen}
          onOpenPrintModal={() => setIsPrintModalOpen(true)}
          onClosePrintModal={() => setIsPrintModalOpen(false)}
        />
      )}
    </UIModal>
  );
};

export default SalesReturnDetailsDrawer;
