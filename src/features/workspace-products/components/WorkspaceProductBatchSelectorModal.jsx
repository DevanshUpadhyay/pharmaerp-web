// src/features/workspace-products/components/WorkspaceProductBatchSelectorModal.jsx

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Package,
  Calendar,
  MapPin,
  Plus,
  Minus,
  ShoppingCart,
  Loader2,
  AlertCircle,
  CheckSquare,
  Square,
  Clock,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";
import UIButton from "@/components/ui/UIButton";
import workspaceProductService from "../services/workspaceProductService";
import useUser from "@/features/user/hooks/useUser";
import branchService from "@/features/branch/services/branchService";
import useBranch from "@/features/branch/hooks/useBranch";
import { safeNum, computeSchemeDiscount } from "@/features/sales/utils/schemeCalculator";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";

/**
 * Helper to parse expiry string into comparable Date object
 */
const parseExpiryDate = (raw) => {
  if (!raw) return new Date(9999, 11, 31);
  const str = String(raw).trim();
  if (str.includes("/")) {
    const parts = str.split("/");
    if (parts.length === 2) {
      const month = parseInt(parts[0], 10) - 1;
      let year = parseInt(parts[1], 10);
      if (year < 100) year += 2000;
      return new Date(year, isNaN(month) ? 0 : month, 1);
    }
  }
  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? new Date(9999, 11, 31) : parsed;
};

/**
 * Safely extract MongoDB ObjectId string from string, ObjectId or populated object
 */
const extractId = (val) => {
  if (!val) return "";
  if (typeof val === "object") {
    return String(val._id || val.id || "").trim();
  }
  return String(val).trim();
};

/**
 * Format expiry date into clean MM/YY display string
 */
const formatExpDisplay = (raw) => {
  if (!raw) return "N/A";
  const str = String(raw).trim();
  if (!str) return "N/A";
  if (str.includes("/")) {
    const parts = str.split("/");
    if (parts.length === 2) {
      const m = parts[0].padStart(2, "0");
      let y = parts[1];
      if (y.length === 4) y = y.slice(-2);
      return `${m}/${y}`;
    }
    return str;
  }
  if (str.includes("-")) {
    const parts = str.split("-");
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[1].padStart(2, "0")}/${parts[0].slice(-2)}`;
      }
    }
    return str;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const y = String(d.getFullYear()).slice(-2);
    return `${m}/${y}`;
  }
  return str;
};

/**
 * WorkspaceProductBatchSelectorModal
 * Spacious, clean, and un-congested modal for branch batch selection.
 * Features single total Qty input with auto FEFO allocation across batches.
 */
export const WorkspaceProductBatchSelectorModal = ({
  open,
  onClose,
  product,
  billingMode = "B2B",
  branchName = "Main Branch",
  onConfirmAddToCart,
}) => {
  const { activeBranchId: userBranchId, activeCompanyId } = useUser();
  const { currentBranch } = useBranch();
  const activeBranchId = currentBranch?._id || currentBranch?.id || userBranchId;
  const [batches, setBatches] = useState([]);
  const [totalQty, setTotalQty] = useState(1);
  const [allocations, setAllocations] = useState({});
  const [selectedBatchIds, setSelectedBatchIds] = useState(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [otherBranchStock, setOtherBranchStock] = useState(null);
  const [otherBranchDetails, setOtherBranchDetails] = useState([]);
  const [showOtherBranches, setShowOtherBranches] = useState(false);

  const totalQtyInputRef = useRef(null);
  // Tracks whether user has manually toggled batch selection
  const userManuallySelectedRef = useRef(false);

  useEffect(() => {
    if (open && product) {
      setTotalQty(1);
      setOtherBranchStock(null);
      setOtherBranchDetails([]);
      setShowOtherBranches(false);
      userManuallySelectedRef.current = false;
      fetchBatchesForProduct(product);
      
      const prodId = extractId(product._id || product.id);
      if (prodId) {
        Promise.all([
          workspaceProductService.getProductFacilityBatchesByQueryV2({ filters: { product: prodId }, companyId: activeCompanyId, limit: 100 }),
          branchService.getWorkspaceBranches().catch(() => ({ data: { data: [] } }))
        ]).then(([res, branchRes]) => {
          const apiBatches = res.data?.data?.batches || res.data?.batches || res.data?.data || [];
          const branches = branchRes.data?.data || branchRes.data || [];
          
          const branchMap = {};
          branches.forEach(b => {
             branchMap[extractId(b._id || b.id)] = b.name || b.branchName;
          });

          let otherStock = 0;
          const stockByBranch = {};
          const currentActiveBranchId = extractId(activeBranchId);

          apiBatches.forEach(b => {
             const bBranchId = extractId(b.branchId || b.branch_id || b.facility_id || b.facilityId || b.branch);
             if (currentActiveBranchId && bBranchId && bBranchId !== currentActiveBranchId) {
                const bStock = Number(b.stock ?? b.batchQty ?? b.qty ?? b.currentStock ?? 0);
                if (bStock > 0 && b.scrapType !== "EXPIRED" && b.scrapType !== "BROKEN") {
                  otherStock += bStock;
                  stockByBranch[bBranchId] = (stockByBranch[bBranchId] || 0) + bStock;
                }
             }
          });
          
          const details = Object.keys(stockByBranch).map(bId => ({
             branchId: bId,
             branchName: branchMap[bId] || "Other Branch",
             stock: stockByBranch[bId]
          }));

          setOtherBranchStock(otherStock);
          setOtherBranchDetails(details);
        }).catch(err => console.warn("Failed to fetch other branch stock:", err));
      }
    }
  }, [open, product, activeBranchId]);

  // Focus qty input after loading completes
  useEffect(() => {
    if (open && !isLoading) {
      setTimeout(() => {
        if (totalQtyInputRef.current && !totalQtyInputRef.current.disabled) {
          totalQtyInputRef.current.focus();
          totalQtyInputRef.current.select();
        }
      }, 100);
    }
  }, [open, isLoading]);

  // Register in shared LIFO Escape stack to close modal cleanly
  useEscapeOverlay({
    isOpen: Boolean(open),
    onClose: () => onClose?.(),
  });

  const fetchBatchesForProduct = async (p) => {
    setIsLoading(true);
    userManuallySelectedRef.current = false;
    try {
      let list = [];

      if (Array.isArray(p.batches) && p.batches.length > 0) {
        list = p.batches;
      } else if (Array.isArray(p.facilityBatches) && p.facilityBatches.length > 0) {
        list = p.facilityBatches;
      } else if (p._id || p.id) {
        try {
          const prodId = extractId(p._id || p.id);
          const currentBranchFilter = extractId(activeBranchId);
          // Query batches for the active branch first
          const res = await workspaceProductService.getProductFacilityBatchesByQueryV2({
            filters: {
              product: prodId,
              ...(currentBranchFilter ? { facility: currentBranchFilter } : {}),
              inStockOnly: true,
            },
            companyId: activeCompanyId,
            limit: 50,
          });
          const apiBatches = res.data?.data?.batches || res.data?.batches || res.data?.data || [];
          if (Array.isArray(apiBatches) && apiBatches.length > 0) {
            list = apiBatches;
          } else {
            // Fallback: check across all branches in case branchId was missing/differently scoped
            const fallbackRes = await workspaceProductService.getProductFacilityBatchesByQueryV2({
              filters: { product: prodId, inStockOnly: true },
              companyId: activeCompanyId,
              limit: 50,
            });
            const fallbackBatches = fallbackRes.data?.data?.batches || fallbackRes.data?.batches || fallbackRes.data?.data || [];
            if (Array.isArray(fallbackBatches) && fallbackBatches.length > 0) {
              list = fallbackBatches;
            }
          }
        } catch (apiErr) {
          console.warn("Batch query endpoint fallback:", apiErr);
        }
      }

      // Filter list strictly for selected product & non-zero stock
      const targetId = extractId(p._id || p.id).toLowerCase();
      const targetName = String(p.displayName || p.name || "").toLowerCase().trim();
      const currentActiveBranchId = extractId(activeBranchId);

      let matchedList = list.filter((b) => {
        if (!b) return false;

        // Never show scrap batches (expired or broken returns quarantined in scrap bin) in POS sale selector
        if (
          b.scrapType === "EXPIRED" ||
          b.scrapType === "BROKEN" ||
          (b.batchNo && (b.batchNo.includes("[EXPIRED]") || b.batchNo.includes("[BROKEN]")))
        ) {
          return false;
        }

        const bBranchId = extractId(b.branchId || b.branch_id || b.facility_id || b.facilityId || b.branch);
        if (currentActiveBranchId && bBranchId && bBranchId !== currentActiveBranchId) {
          return false;
        }

        const bStock = Number(b.stock ?? b.batchQty ?? b.qty ?? b.currentStock ?? 0);
        if (bStock <= 0) return false;

        const bProdId = extractId(b.productId || b.workspaceProductId || b.product).toLowerCase();
        const bProdName = String(b.productName || b.displayName || b.name || "").toLowerCase().trim();

        if (targetId && bProdId && (bProdId === targetId || targetId.includes(bProdId) || bProdId.includes(targetId))) {
          return true;
        }
        if (targetName && bProdName && (bProdName === targetName || bProdName.includes(targetName) || targetName.includes(bProdName))) {
          return true;
        }
        // If neither matched but it was loaded explicitly for this product
        if (!bProdId && !bProdName) {
          return true;
        }
        return false;
      });

      // Normalize batches so fields are always clean
      matchedList = matchedList.map((b, idx) => {
        const bNo = b.batchNo || b.batchNumber || b.batch || `B-${idx + 1}`;
        const bStock = Number(b.stock ?? b.batchQty ?? b.qty ?? b.currentStock ?? 0);
        const bExp = b.expiry || b.expiryDate || b.expDate || "";
        const bMrp = Number(b.mrp ?? b.MRP ?? p.mrp ?? p.mrpPrice ?? 0);
        const bRateA = Number(b.rateA ?? b.ratea ?? b.rate ?? p.rateA ?? 0);
        const bRateB = Number(b.rateB ?? b.rateb ?? b.ptr ?? p.rateB ?? p.rateb ?? p.ptr ?? 0);
        const bRateC = Number(b.rateC ?? b.ratec ?? b.price ?? b.saleRate ?? p.rateC ?? p.price ?? bMrp);
        const bRack = b.rack || p.rack || "";
        const bPack = b.pack || p.pack || "";
        const bSchemeDiscountPercent = Number(b.schemeDiscountPercent ?? p.schemeDiscountPercent ?? 0);

        return {
          ...b,
          id: b._id || b.id || `b-${bNo}-${idx}`,
          batchNo: bNo,
          stock: bStock,
          batchQty: bStock,
          qty: bStock,
          expiry: bExp,
          expiryDate: bExp,
          mrp: bMrp,
          price: billingMode === "B2B" && bRateB > 0 ? bRateB : bRateC,
          rateC: bRateC,
          rateB: bRateB,
          rateA: bRateA,
          rack: bRack,
          pack: bPack,
          schemeDiscountPercent: bSchemeDiscountPercent,
        };
      });

      // Fallback only if product itself carries explicit standalone stock & batch info
      if (matchedList.length === 0 && (Number(p.stock || 0) > 0 || p.batchNo || p.expiryDate)) {
        const baseMrp = Number(p.mrp ?? p.mrpPrice ?? 0);
        const basePrice = Number(p.rateC ?? p.rate ?? p.price ?? p.ptr ?? baseMrp);
        const baseBatchNo = p.batchNo || p.batch || p.displaySku || p.sku || "STANDARD";
        const baseRack = p.rack || p.shelfLocation || "";
        const basePack = p.pack || p.packaging || p.displayDosageForm || "PCS";
        const baseHsn =
          p.globalProduct?.hsn ||
          p.globalProduct?.hsnCode ||
          p.globalProduct?.hsnMaster?.code ||
          p.globalProduct?.HsnMaster?.code ||
          p.hsnCode ||
          p.hsn ||
          p.HsnMaster?.code;
        const baseGst =
          p.globalProduct?.gstRate ??
          p.globalProduct?.hsnMaster?.gstRate ??
          p.globalProduct?.hsnMaster?.gst ??
          p.globalProduct?.hsnTaxpercent ??
          p.globalProduct?.HsnMaster?.gstRate ??
          p.gstRate ??
          p.taxRate ??
          p.hsnTaxpercent ??
          p.gst ??
          p.HsnMaster?.gstRate;
        const baseExpiry = p.expiryDate || p.expDate || p.expiry || p.displayExpDate || "";
        const baseStock = Number(p.stock || 0);

        if (baseStock > 0) {
          const baseRateB = Number(p.rateB ?? p.rateb ?? p.ptr ?? 0);
          matchedList = [
            {
              id: `b-${p._id || p.id || "1"}`,
              batchNo: baseBatchNo,
              mrp: baseMrp,
              price: billingMode === "B2B" && baseRateB > 0 ? baseRateB : basePrice,
              rateB: baseRateB,
              rateC: basePrice,
              rateA: Number(p.rateA ?? p.ratea ?? 0),
              stock: baseStock,
              batchQty: baseStock,
              qty: baseStock,
              expiry: baseExpiry,
              expiryDate: baseExpiry,
              rack: baseRack,
              pack: basePack,
              hsn: baseHsn,
              gst: baseGst,
              ratePct: p.rateCPercentage !== undefined && p.rateCPercentage !== null ? `${p.rateCPercentage}%` : (p.ratePct || p.marginPct || "16%"),
              rateCPercentage: p.rateCPercentage,
              productName: p.displayName || p.name,
              schemeDiscountPercent: Number(p.schemeDiscountPercent ?? 0),
            },
          ];
        }
      }

      // FEFO Sort: Nearest Expiry Date first
      matchedList.sort((a, b) => {
        const dateA = parseExpiryDate(a.expiry || a.expiryDate || a.expDate);
        const dateB = parseExpiryDate(b.expiry || b.expiryDate || b.expDate);
        return dateA - dateB;
      });

      setBatches(matchedList);
      autoAllocateFEFO(1, matchedList);
    } finally {
      setIsLoading(false);
    }
  };

  const maxTotalStock = batches.reduce((acc, b) => acc + Number(b.stock ?? b.batchQty ?? 0), 0);

  /**
   * Allocate qty across batches.
   * - If user has manually selected batches, allocate to those FIRST, then overflow to others in FEFO order.
   * - If no manual selection (initial load), pure FEFO allocation.
   */
  const autoAllocateFEFO = (targetTotal, batchList = batches) => {
    let remaining = Math.max(1, Number(targetTotal) || 1);
    const newAllocations = {};
    const newSelected = new Set();

    if (userManuallySelectedRef.current && selectedBatchIds.size > 0) {
      // User has manually picked batches — prioritize those first
      const manualBatches = batchList.filter((b) => {
        const bId = b.id || b._id || b.batchNo;
        return selectedBatchIds.has(bId);
      });
      const otherBatches = batchList.filter((b) => {
        const bId = b.id || b._id || b.batchNo;
        return !selectedBatchIds.has(bId);
      });

      // Allocate to manually selected batches first
      manualBatches.forEach((b) => {
        const bId = b.id || b._id || b.batchNo;
        const stock = Number(b.stock ?? b.batchQty ?? 100);
        if (remaining > 0 && stock > 0) {
          const take = Math.min(stock, remaining);
          newAllocations[bId] = take;
          newSelected.add(bId);
          remaining -= take;
        } else {
          newAllocations[bId] = 0;
          newSelected.add(bId); // keep it selected even if 0 allocated
        }
      });

      // Overflow to remaining batches in FEFO order
      otherBatches.forEach((b) => {
        const bId = b.id || b._id || b.batchNo;
        const stock = Number(b.stock ?? b.batchQty ?? 100);
        if (remaining > 0 && stock > 0) {
          const take = Math.min(stock, remaining);
          newAllocations[bId] = take;
          newSelected.add(bId);
          remaining -= take;
        } else {
          newAllocations[bId] = 0;
        }
      });
    } else {
      // Pure FEFO allocation (initial load / no manual selection)
      batchList.forEach((b) => {
        const bId = b.id || b._id || b.batchNo;
        const stock = Number(b.stock ?? b.batchQty ?? 100);

        if (remaining > 0 && stock > 0) {
          const take = Math.min(stock, remaining);
          newAllocations[bId] = take;
          newSelected.add(bId);
          remaining -= take;
        } else {
          newAllocations[bId] = 0;
        }
      });
    }

    setAllocations(newAllocations);
    setSelectedBatchIds(newSelected);
  };

  const handleTotalQtyChange = (val) => {
    let num = parseInt(val, 10);
    if (!isNaN(num) && maxTotalStock > 0 && num > maxTotalStock) {
      num = maxTotalStock;
      val = String(maxTotalStock);
    }
    setTotalQty(val);
    autoAllocateFEFO(val);
  };

  const handleBlurTotalQty = () => {
    const num = parseInt(totalQty, 10);
    const sanitized = isNaN(num) || num < 1 ? 1 : Math.min(maxTotalStock || 999, num);
    setTotalQty(sanitized);
    autoAllocateFEFO(sanitized);
  };

  const toggleBatchChecked = (bId) => {
    userManuallySelectedRef.current = true;
    setSelectedBatchIds((prev) => {
      const next = new Set(prev);
      if (next.has(bId)) {
        next.delete(bId);
        setAllocations((alloc) => ({ ...alloc, [bId]: 0 }));
      } else {
        next.add(bId);
        const targetBatch = batches.find((b) => (b.id || b._id || b.batchNo) === bId);
        const bStock = targetBatch ? (targetBatch.stock ?? 100) : 1;
        setAllocations((alloc) => ({ ...alloc, [bId]: Math.min(bStock, 1) }));
      }
      return next;
    });
  };

  if (!open || !product) return null;

  const getSafeStr = (val, fallback = "-") => {
    if (!val) return fallback;
    if (typeof val === "object") return val.name || val.title || val.slug || val.id || fallback;
    return String(val);
  };

  const productName = getSafeStr(product.displayName || product.name, "Selected Product");
  const brand = getSafeStr(product.displayManufacturer || product.manufacturer || product.brand, "Pharma");
  const category = getSafeStr(product.displayCategory || product.category, "Medicine");
  const hsn =
    product.globalProduct?.hsn ||
    product.globalProduct?.hsnCode ||
    product.globalProduct?.hsnMaster?.code ||
    product.globalProduct?.HsnMaster?.code ||
    product.hsnCode ||
    product.hsn ||
    product.HsnMaster?.code ||
    "3004";

  const defaultGstRate =
    product.globalProduct?.gstRate ??
    product.globalProduct?.hsnMaster?.gstRate ??
    product.globalProduct?.hsnMaster?.gst ??
    product.globalProduct?.hsnTaxpercent ??
    product.globalProduct?.HsnMaster?.gstRate ??
    product.hsnTaxpercent ??
    product.gstRate ??
    product.taxRate ??
    product.gst ??
    product.HsnMaster?.gstRate;

  // Calculate totals for confirmed list
  const selectedBatchesList = batches.filter((b) => {
    const bId = b.id || b._id || b.batchNo;
    return selectedBatchIds.has(bId) && (allocations[bId] || 0) > 0;
  });

  const totalAllocatedQty = selectedBatchesList.reduce((acc, b) => {
    const bId = b.id || b._id || b.batchNo;
    return acc + (allocations[bId] || 0);
  }, 0);

  const totalCombinedAmount = selectedBatchesList.reduce((acc, b) => {
    const bId = b.id || b._id || b.batchNo;
    const q = allocations[bId] || 0;
    const bRateB = Number(b.rateB ?? b.rateb ?? b.ptr ?? product.rateB ?? product.rateb ?? product.ptr ?? 0);
    const rate = Number(
      billingMode === "B2B"
        ? (bRateB > 0 ? bRateB : (b.rateC ?? b.price ?? product.price ?? 134.4))
        : (b.rateC ?? b.rate ?? b.price ?? b.saleRate ?? b.rateA ?? product.rateC ?? product.price ?? 134.4)
    );
    const bSchemeDiscount = Number(b.schemeDiscountPercent ?? product.schemeDiscountPercent ?? 0);
    const schemeResult = computeSchemeDiscount(q, safeNum(bSchemeDiscount), b.stock, undefined);
    const finalRate = billingMode === "B2B" && schemeResult.schemeApply ? rate * (1 - schemeResult.finalDiscountPercent / 100) : rate;
    return acc + finalRate * q;
  }, 0);

  const handleConfirmAdd = () => {
    if (selectedBatchesList.length === 0) return;

    const itemsToAdd = selectedBatchesList.map((b) => {
      const bId = b.id || b._id || b.batchNo;
      const bNo = b.batchNo || b.batchNumber || b.batch || "STANDARD";
      const bRateB = Number(b.rateB ?? b.rateb ?? b.ptr ?? product.rateB ?? product.rateb ?? product.ptr ?? 0);
      const bRateA = Number(b.rateA ?? b.ratea ?? product.rateA ?? product.ratea ?? 0);
      const bRateC = Number(b.rateC ?? b.rate ?? b.price ?? b.saleRate ?? product.rateC ?? product.price ?? product.mrp);
      const bRate = Number(
        billingMode === "B2B"
          ? (bRateB > 0 ? bRateB : (b.price ?? bRateC))
          : bRateC
      );
      const bMrp = Number(b.mrp ?? product.mrp);
      const bExp = b.expiry || b.expiryDate || b.expDate || "";
      const bRack = b.rack || product.rack;
      const bPack = b.pack || product.pack;
      const bHsn = b.hsn || hsn;
      const bGst = b.gst ?? defaultGstRate;
      const bRatePct = b.rateCPercentage !== undefined && b.rateCPercentage !== null ? `${b.rateCPercentage}%` : (product.rateCPercentage !== undefined && product.rateCPercentage !== null ? `${product.rateCPercentage}%` : (b.ratePct || product.ratePct));
      const bRateCPercentage = b.rateCPercentage !== undefined && b.rateCPercentage !== null ? b.rateCPercentage : product.rateCPercentage;
      const bStock = Number(b.stock ?? b.batchQty ?? b.qty ?? 0);

      const bSchemeDiscountPercent = Number(b.schemeDiscountPercent ?? product.schemeDiscountPercent ?? 0);

      // Compute scheme discount for this batch's allocated qty
      const batchQty = allocations[bId] || 1;
      const schemeResult = computeSchemeDiscount(batchQty, bSchemeDiscountPercent, bStock, undefined);

      return {
        id: `${product._id || product.id || "item"}-${bNo}`,
        productId: product._id || product.id,
        batchId: bId,
        name: productName,
        brand,
        category,
        batch: bNo,
        batchNo: bNo,
        pack: bPack,
        rack: bRack,
        hsn: bHsn,
        gst: bGst,
        ratePct: bRatePct,
        rateCPercentage: bRateCPercentage,
        expiry: bExp,
        expiryDate: bExp,
        expDate: bExp,
        stock: bStock,
        batchQty: bStock,
        mrp: bMrp,
        price: bRate,
        rateB: bRateB,
        rateA: bRateA,
        rateC: bRateC,
        disc: 0,
        qty: batchQty,
        schemeDiscountPercent: bSchemeDiscountPercent,
        freeQty: schemeResult.freeQty,
        schemeApply: billingMode === "B2B" ? schemeResult.schemeApply : false,
        schemeDiscountAmount: billingMode === "B2B" && schemeResult.schemeApply ? (bRate * batchQty * schemeResult.finalDiscountPercent) / 100 : 0,
        workspaceProduct: product,
      };
    });

    if (onConfirmAddToCart) {
      onConfirmAddToCart(itemsToAdd);
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[1600] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-150"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleConfirmAdd();
        }}
        className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl animate-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4.5 bg-surface-alt/80 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Package className="size-6" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-text truncate max-w-[440px]">
                  {productName}
                </h3>
                <span className="inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold bg-primary-soft text-primary border border-primary/20 shrink-0">
                  <MapPin className="size-3.5" /> {branchName}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold border shrink-0",
                    billingMode === "B2B"
                      ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30"
                      : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  )}
                >
                  {billingMode === "B2B" ? "B2B (Rate B)" : "B2C (Retail)"}
                </span>
              </div>
              <p className="text-xs text-text-muted truncate mt-0.5 font-medium">
                {brand} • {category} • HSN: {hsn}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-text-muted hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Spacious Total Required Qty Input Bar with Prominent Max Qty */}
        <div className="bg-primary-soft/30 border-b border-primary/20 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 relative">
          <div className="flex flex-col gap-2 relative">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl  border border-primary/30 font-mono text-sm font-bold shrink-0">
                Max Stock: <strong className="text-base font-extrabold ">{maxTotalStock} Units</strong>
              </span>
              {otherBranchStock > 0 && (
                <div className="relative">
                  <button 
                    type="button"
                    onClick={() => setShowOtherBranches(!showOtherBranches)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-900/50 text-xs font-bold shrink-0 shadow-xs cursor-pointer transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {otherBranchStock} Units in other branches
                  </button>
                  
                  {showOtherBranches && otherBranchDetails.length > 0 && (
                    <div className="absolute top-full left-0 mt-2 w-64 bg-surface border border-border rounded-xl shadow-lg z-50 overflow-hidden flex flex-col">
                      <div className="bg-surface-alt px-3 py-2 text-xs font-bold text-text-muted border-b border-border">
                        Stock Across Branches
                      </div>
                      <div className="max-h-48 overflow-y-auto p-1">
                        {otherBranchDetails.map(ob => (
                          <div key={ob.branchId} className="flex items-center justify-between px-3 py-2 hover:bg-surface-hover rounded-lg transition-colors">
                            <span className="text-sm font-medium text-text truncate pr-4">{ob.branchName}</span>
                            <span className="text-sm font-bold font-mono text-primary bg-primary-soft/30 px-2 py-0.5 rounded-md">{ob.stock}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex items-center rounded-xl border border-primary/40 bg-surface p-1 shadow-sm">
              <button
                type="button"
                onClick={() => handleTotalQtyChange(Math.max(1, (Number(totalQty) || 1) - 1))}
                className="size-9 rounded-lg flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer transition-colors"
              >
                <Minus className="size-4" />
              </button>

              <input
                ref={totalQtyInputRef}
                type="number"
                disabled={maxTotalStock == 0 || isLoading}
                min="1"
                max={maxTotalStock || 999}
                value={maxTotalStock == 0 ? 0 : totalQty}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleTotalQtyChange(e.target.value)}
                onBlur={handleBlurTotalQty}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (!isLoading && totalAllocatedQty > 0 && maxTotalStock > 0) {
                      handleConfirmAdd();
                    }
                  }
                }}
                className="w-16 text-center font-mono font-extrabold text-base text-text bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />

              <button
                type="button"
                disabled={maxTotalStock == 0}
                onClick={() => handleTotalQtyChange(Math.min(maxTotalStock || 999, (Number(totalQty) || 1) + 1))}
                className="size-9 rounded-lg flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer transition-colors"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Spacious Batch List */}
        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-text-muted space-y-2">
              <Loader2 className="size-7 animate-spin text-primary" />
              <p className="text-xs font-medium">Loading branch batch stock...</p>
            </div>
          ) : batches.length > 0 ? (
            <div className="space-y-2.5">
              {batches.map((b, idx) => {
                const bId = b.id || b._id || b.batchNo;
                const isChecked = selectedBatchIds.has(bId);
                const allocated = allocations[bId];
                const isNearestExp = idx === 0;

                const bNo = b.batchNo || b.batchNumber || b.batch || "STANDARD";
                const bMrp = Number(b.mrp ?? product.mrp ?? 0);
                const bRateB = Number(b.rateB ?? b.rateb ?? b.ptr ?? product.rateB ?? product.rateb ?? product.ptr ?? 0);
                const bRate = Number(
                  billingMode === "B2C"
                    ? (b.rateC ?? b.rate ?? b.price ?? b.saleRate ?? product.rateC ?? product.price ?? bMrp)
                    : (bRateB > 0 ? bRateB : (b.price ?? b.rate ?? b.rateC ?? product.price ?? bMrp))
                );
                const bStock = Number(b.stock ?? b.batchQty ?? b.qty ?? 0);
                const bExp = b.expiry || b.expiryDate || b.expDate || "";
                const bRack = b.rack || product.rack;
                const bSchemeDiscount = Number(b.schemeDiscountPercent ?? product.schemeDiscountPercent ?? 0);

                // --- Scheme Discount Calculation ---
                const schemeResult = computeSchemeDiscount(
                  allocated || 0,
                  safeNum(bSchemeDiscount),
                  bStock,
                  undefined // no override calculatedFreeQty
                );
                const discountPercent = schemeResult.finalDiscountPercent;
                const discountedRate = bRate * (1 - discountPercent / 100);

                return (
                  <div
                    key={bId}
                    onClick={() => toggleBatchChecked(bId)}
                    className={cn(
                      "group flex items-center justify-between p-4 rounded-xl border transition-all cursor-pointer select-none",
                      isChecked && allocated > 0
                        ? "border-primary bg-primary-soft/50 shadow-xs ring-1 ring-primary/30"
                        : "border-border bg-surface-alt/40 hover:bg-surface-hover hover:border-border-hover"
                    )}
                  >
                    {/* Left: Checkbox & Batch Specs */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="shrink-0 text-primary">
                        {isChecked ? (
                          <CheckSquare className="size-5 fill-primary text-white" />
                        ) : (
                          <Square className="size-5 text-text-muted group-hover:text-primary transition-colors" />
                        )}
                      </div>

                      <div className="flex flex-col min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-text">
                            Batch: {bNo}
                          </span>

                          {isNearestExp && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30 uppercase tracking-wider">
                              <Clock className="size-3 text-amber-500" /> Near Exp
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-text-muted bg-surface px-2 py-0.5 rounded border border-border">
                            <Calendar className="size-3 text-amber-500" /> Exp: {formatExpDisplay(bExp)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-text-muted flex-wrap">
                          {
                            bRack && (
                              <span>
                                Rack: <strong className="text-text font-mono font-bold">{bRack}</strong>
                              </span>
                            )
                          }
                          {billingMode === "B2B" && bSchemeDiscount > 0 ? (
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                              Scheme: <strong className="font-bold">{safeNum(bSchemeDiscount).toFixed(2)}%</strong>
                            </span>
                          ) : null}

                          {billingMode === "B2B" && schemeResult.schemeApply && discountPercent > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30 uppercase tracking-wider">
                              Sch Disc: ₹{discountedRate.toFixed(2)} (-{discountPercent}%)
                            </span>
                          ) : billingMode === "B2B" && bSchemeDiscount > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                              Min qty for scheme
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Right: Rate & Allocated Qty Badge */}
                    <div className="flex items-center gap-4 shrink-0 text-right">
                      <div className="font-mono">
                        <div className="text-base font-extrabold text-primary">₹{bRate.toFixed(2)}</div>
                        <div className="text-xs text-text-muted">
                          {billingMode === "B2B" ? `Rate B · MRP ₹${bMrp.toFixed(2)}` : `MRP ₹${bMrp.toFixed(2)}`}
                        </div>
                      </div>

                      <div
                        className={cn(
                          "px-3 py-1.5 rounded-xl font-mono font-extrabold text-xs border shadow-2xs",
                          allocated > 0
                            ? "bg-primary text-white border-primary"
                            : "bg-surface-alt text-text-muted border-border"
                        )}
                      >
                        Qty: {allocated} / {bStock}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-text-muted border border-dashed border-border rounded-xl">
              <AlertCircle className="size-7 mx-auto opacity-50 mb-2 text-warning" />
              <p className="text-xs font-semibold">No active batches with stock found for this branch</p>
            </div>
          )}
        </div>

        {/* Spacious Footer Summary & Actions */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4 bg-surface-alt/80 shrink-0">
          <div className="text-xs text-text font-mono">
          </div>

          <div className="flex items-center gap-3">
            <UIButton variant="ghost" size="md" onClick={onClose}>
              Cancel
            </UIButton>

            <UIButton
              variant="primary"
              size="md"
              disabled={totalAllocatedQty === 0 || maxTotalStock == 0 || isLoading}
              onClick={handleConfirmAdd}
              rightIcon={<ShoppingCart className="size-4" />}
              className="font-bold shadow-sm px-5"
            >
              Add {totalAllocatedQty} Qty to Cart (₹{totalCombinedAmount.toFixed(2)})
            </UIButton>
          </div>
        </div>
      </form>
    </div>
  );
};

export default WorkspaceProductBatchSelectorModal;
