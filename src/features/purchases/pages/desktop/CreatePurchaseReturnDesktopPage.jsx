// src/features/purchases/pages/desktop/CreatePurchaseReturnDesktopPage.jsx

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Trash2,
  Plus,
  Minus,
  Truck,
  Building2,
  ShieldCheck,
  Package,
  Receipt,
  ChevronRight,
  Barcode,
  Calendar,
} from "lucide-react";
import {
  UIButton,
  UIIconButton,
  UISearchInput,
  UIBadge,
  UICheckbox,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  uiToast,
} from "@/components/ui";
import { IncomingItemBadge, GroupByDropdown, groupInventoryItems } from "@/components/common";
import { SupplierSearchBar } from "@/features/parties/suppliers/components/SupplierSearchBar";
import { ReturnBoxLabelModal } from "../../components/ReturnBoxLabelModal";
import purchaseReturnService from "../../services/purchaseReturnService";
import {
  resolveConditionDiscountPct,
  calculatePurchaseReturnLine,
  isPurchaseReturnEditLocked,
  buildEditablePurchaseReturnItems,
} from "../../utils/purchaseReturnCalc";
import useBranch from "@/features/branch/hooks/useBranch";
import useCompany from "@/features/company/hooks/useCompany";
import { ROUTES } from "@/constants";
import { getTodayISTString, toISTDateString } from "@/utils";
import { cn } from "@/lib/utils";

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const cleanBatchNo = (val) =>
  String(val || "")
    .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
    .trim();

export const CreatePurchaseReturnDesktopPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentBranch, activeBranchId } = useBranch();
  const { currentCompany } = useCompany();

  const isValidSubSupplier = (subName, mainName) => {
    if (!subName) return false;
    const s = String(subName).trim().toLowerCase();
    if (!s) return false;
    const curCompName = String(currentCompany?.name || "").trim().toLowerCase();
    const curCompLegal = String(currentCompany?.legalName || "").trim().toLowerCase();
    if ((curCompName && s === curCompName) || (curCompLegal && s === curCompLegal)) return false;
    const m = String(mainName || "").trim().toLowerCase();
    if (m && s === m) return false;
    return true;
  };

  // Prefilled navigation state (e.g. from Expired & Scrap items page) or Edit mode
  const { returnId: routeReturnId } = useParams();
  const navState = location.state || {};
  const navEditReturn = navState.editReturn || null;
  const editReturnId = routeReturnId || navEditReturn?._id || navEditReturn?.id || null;
  const isEditMode = Boolean(editReturnId);
  const [editReturnDoc, setEditReturnDoc] = useState(navEditReturn);
  const [isLoadingEditReturn, setIsLoadingEditReturn] = useState(
    Boolean(editReturnId && !navEditReturn)
  );
  const hydratedEditIdRef = useRef(null);

  const prefilledItems = navState.prefilledItems || [];
  const navReturnMotive = navState.returnMotive || null;
  const isCreditNoteMode = editReturnDoc
    ? editReturnDoc.settlementType === "CREDIT_NOTE"
    : (navState.returnMode === "CREDIT_NOTE" || navState.settlementType === "CREDIT_NOTE");

  const sourceBranchId =
    editReturnDoc?.sourceBranchId?._id ||
    editReturnDoc?.sourceBranchId ||
    navState.sourceBranchId ||
    prefilledItems[0]?.sourceBranchId ||
    null;
  const sourceBranchName =
    editReturnDoc?.sourceBranchId?.name ||
    navState.sourceBranchName ||
    prefilledItems[0]?.sourceBranchName ||
    "";
  const sourceTransferOrderId =
    editReturnDoc?.sourceTransferOrderId ||
    navState.sourceTransferOrderId ||
    prefilledItems[0]?.sourceTransferOrderId ||
    null;
  const sourceTransferOrderNo =
    navState.sourceTransferOrderNo || prefilledItems[0]?.sourceTransferOrderNo || "";

  // Form State
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const settlementType = editReturnDoc?.settlementType || (isCreditNoteMode ? "CREDIT_NOTE" : (navState.settlementType || "DEBIT_NOTE"));
  const [returnDate, setReturnDate] = useState(
    getTodayISTString()
  );
  const [remarks, setRemarks] = useState(navState.remarks || "");
  const reason = "";

  // Staged Line Items & Selection
  const [items, setItems] = useState([]);
  const [selectedItemIds, setSelectedItemIds] = useState([]);

  // Group By State
  const [groupBy, setGroupBy] = useState("none");
  const [collapsedGroups, setCollapsedGroups] = useState(new Set());

  // Batch Search Autocomplete State
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchingBatches, setIsSearchingBatches] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showBoxLabelModal, setShowBoxLabelModal] = useState(false);

  // Load & hydrate Edit Mode Purchase Return
  useEffect(() => {
    if (!editReturnId) return;
    let cancelled = false;
    setIsLoadingEditReturn(true);

    purchaseReturnService
      .getPurchaseReturnById(editReturnId)
      .then(async (res) => {
        if (cancelled) return;
        const ret = res?.data?.data || res?.data;
        if (!ret?._id) {
          uiToast.error("Purchase return record not found.");
          navigate(ROUTES.PURCHASE_RETURNS);
          return;
        }
        if (isPurchaseReturnEditLocked(ret)) {
          uiToast.error("This purchase return has already been approved or locked and cannot be edited.");
          navigate(ROUTES.PURCHASE_RETURNS);
          return;
        }

        setEditReturnDoc(ret);
        if (hydratedEditIdRef.current === ret._id) return;

        if (ret.supplierId && typeof ret.supplierId === "object") {
          setSelectedSupplier(ret.supplierId);
        }
        if (ret.returnDate) {
          setReturnDate(toISTDateString(ret.returnDate));
        }
        setRemarks(ret.remarks || "");

        const hydrated = buildEditablePurchaseReturnItems(ret);
        hydratedEditIdRef.current = ret._id;
        setItems(hydrated);
        setSelectedItemIds(hydrated.map((i) => i.id));
      })
      .catch((err) => {
        if (cancelled) return;
        uiToast.error(err?.response?.data?.message || "Failed to load purchase return for editing.");
        navigate(ROUTES.PURCHASE_RETURNS);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingEditReturn(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editReturnId, activeBranchId, navigate]);

  // Initialize from Prefilled State
  useEffect(() => {
    if (isEditMode) return;
    if (prefilledItems.length > 0) {
      const initialMotive = navReturnMotive || "SELLABLE";
      const staged = prefilledItems.map((p, idx) => {
        const resolvedSourceBin =
          p.sourceBin ||
          (initialMotive === "SELLABLE"
            ? (p.availableScrapStock > 0 || p.scrapStock > 0 ? "SCRAP_FRESH" : "SELLABLE")
            : initialMotive === "BROKEN"
            ? "SCRAP_BROKEN"
            : "SCRAP_EXPIRED");
        const resolvedCategory =
          p.category ||
          (initialMotive === "BROKEN"
            ? "broken"
            : initialMotive === "SELLABLE"
            ? "fresh_return"
            : "scrap_expired");

        return {
          id: `prefilled-${idx}-${p.batchId || p.batchNo}`,
          productId: p.productId,
          productName: p.productName || "Product",
          pack: p.pack || "",
          batchId: p.batchId,
          batchNo: cleanBatchNo(p.batchNo),
          expiry: p.expiry || "",
          purchaseBillId: p.purchaseBillId || null,
          purchaseBillNo: p.purchaseBillNo || "",
          sourceBin: resolvedSourceBin,
          availableQty: Number(p.availableQty || p.returnQty || 1),
          returnQty: Number(p.returnQty || 1),
          rate: Number(p.rate || 0),
          schemeDiscountPct: Number(p.schemeDiscountPct ?? p.schPct ?? 0),
          discountPct: Number(p.discountPct ?? p.disc ?? 0),
          conditionDiscountPct:
            p.conditionDiscountPct !== undefined && p.conditionDiscountPct !== null
              ? Number(p.conditionDiscountPct)
              : resolveConditionDiscountPct({
                  sourceBin: resolvedSourceBin,
                  category: resolvedCategory,
                  returnMotive: initialMotive,
                }),
          gstPct: p.gstPct !== undefined && p.gstPct !== null ? Number(p.gstPct) : 0,
          supplier: p.supplier || null,
          supplierId: p.supplierId || p.supplier?._id || null,
          supplierName: p.supplierName || p.supplier?.businessName || "",
          supplierGst: p.supplierGst || p.supplier?.gstNumber || "",
          subSupplier: p.subSupplier || null,
          subSupplierId: isValidSubSupplier(p.subSupplierName, p.supplierName || p.supplier?.businessName)
            ? p.subSupplierId || p.subSupplier?._id || null
            : null,
          subSupplierName: isValidSubSupplier(p.subSupplierName, p.supplierName || p.supplier?.businessName)
            ? p.subSupplierName
            : "",
          subSupplierGst: isValidSubSupplier(p.subSupplierName, p.supplierName || p.supplier?.businessName)
            ? p.subSupplierGst || p.subSupplier?.gstNumber || ""
            : "",
          isIncoming: Boolean(p.isIncoming || isCreditNoteMode),
          sourceBranchId: p.sourceBranchId || sourceBranchId || null,
          sourceBranchName: p.sourceBranchName || sourceBranchName || "",
          sourceBranchCode: p.sourceBranchCode || "",
          sourceTransferOrderId: p.sourceTransferOrderId || sourceTransferOrderId || null,
          sourceTransferOrderNo: p.sourceTransferOrderNo || sourceTransferOrderNo || "",
          category: resolvedCategory,
        };
      });
      setItems(staged);
      setSelectedItemIds(staged.map((i) => i.id));

      // Auto-select supplier immediately from prefilled items if available (Debit Note mode only)
      if (!isCreditNoteMode) {
        const firstWithSupplier = prefilledItems.find((p) => p.supplier || p.supplierId);
        if (firstWithSupplier) {
          const sup = firstWithSupplier.supplier || {
            _id: firstWithSupplier.supplierId,
            businessName: firstWithSupplier.supplierName || "Supplier",
            gstNumber: firstWithSupplier.supplierGst || "",
            mobile: firstWithSupplier.supplierMobile || "",
          };
          setSelectedSupplier(sup);
        }
      }
    }
  }, [isEditMode, prefilledItems, isCreditNoteMode, navReturnMotive, sourceBranchId, sourceBranchName, sourceTransferOrderId, sourceTransferOrderNo]);

  // Auto-resolve supplier for selected items if supplier is not yet set
  useEffect(() => {
    if (isEditMode || isCreditNoteMode) return;
    if (items.length > 0 && !selectedSupplier) {
      const itemWithSupplier = items.find((i) => i.supplier || i.supplierId);
      if (itemWithSupplier?.supplier) {
        setSelectedSupplier(itemWithSupplier.supplier);
        return;
      }
      if (itemWithSupplier?.supplierId) {
        setSelectedSupplier({
          _id: itemWithSupplier.supplierId,
          businessName: itemWithSupplier.supplierName || "Supplier",
          gstNumber: itemWithSupplier.supplierGst || "",
          mobile: itemWithSupplier.supplierMobile || "",
        });
        return;
      }

      // Query backend for the first batch to deduce its supplier
      const firstItem = items[0];
      if (firstItem?.batchNo) {
        purchaseReturnService
          .getEligibleBatches({
            branchId: activeBranchId,
            search: firstItem.batchNo,
            limit: 5,
          })
          .then((res) => {
            const list = res?.data?.data || res?.data || [];
            const matched =
              list.find(
                (b) =>
                  (firstItem.batchId && String(b.batchId) === String(firstItem.batchId)) ||
                  b.batchNo === firstItem.batchNo
              ) || list[0];
            if (matched?.supplier) {
              setSelectedSupplier(matched.supplier);
              uiToast.success(`Supplier auto-selected: ${matched.supplier.businessName || matched.supplier.name}`);
            }
          })
          .catch((err) => console.warn("Failed to auto-resolve supplier:", err));
      }
    }
  }, [items, selectedSupplier, activeBranchId]);

  // Click outside to close search dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target)
      ) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch batches when searching
  const handleSearchBatches = useCallback(
    async (query) => {
      if (!query || query.trim().length < 2) {
        setSearchResults([]);
        return;
      }

      setIsSearchingBatches(true);
      try {
        const res = await purchaseReturnService.getEligibleBatches({
          supplierId: selectedSupplier?._id || undefined,
          branchId: editReturnDoc?.branchId?._id || editReturnDoc?.branchId || activeBranchId,
          search: query.trim(),
          sourceBin: "ALL",
          limit: 25,
        });

        const list = res?.data?.data || res?.data || [];
        setSearchResults(list);
        setShowSearchResults(true);
      } catch (err) {
        console.error("Failed to query eligible batches:", err);
      } finally {
        setIsSearchingBatches(false);
      }
    },
    [selectedSupplier, activeBranchId, editReturnDoc]
  );

  // Debounced search trigger
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim().length >= 2) {
        handleSearchBatches(searchQuery);
      } else {
        setSearchResults([]);
        setShowSearchResults(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, handleSearchBatches]);

  // Add Batch to Staged Items
  const handleSelectBatch = (b) => {
    const batchSupplier =
      b.supplier ||
      (b.supplierId
        ? {
            _id: b.supplierId,
            businessName: b.supplierName,
            gstNumber: b.supplierGst || "",
            mobile: b.supplierMobile || "",
          }
        : null);

    if (batchSupplier) {
      if (isEditMode && selectedSupplier?._id && String(selectedSupplier._id) !== String(batchSupplier._id)) {
        uiToast.error(
          `Cannot mix suppliers while editing return (${selectedSupplier.businessName || "selected supplier"} only).`
        );
        return;
      }
      if (!selectedSupplier) {
        setSelectedSupplier(batchSupplier);
        uiToast.success(
          `Supplier auto-selected: ${batchSupplier.businessName || batchSupplier.name || "Supplier"}`
        );
      } else if (String(selectedSupplier._id) !== String(batchSupplier._id)) {
        uiToast.warning(
          `Note: "${b.productName}" was purchased from ${batchSupplier.businessName || "another supplier"}. Debit notes are supplier-specific.`
        );
      }
    }

    const existingIndex = items.findIndex((i) => i.batchId === b.batchId);
    if (existingIndex > -1) {
      uiToast.info(`Batch ${b.batchNo} is already in the return list.`);
      setShowSearchResults(false);
      setSearchQuery("");
      return;
    }

    let resolvedSourceBin = "SELLABLE";
    let availableStock = 0;

    if (navReturnMotive === "EXPIRED" && (b.expiredStock || b.availableScrapStock) > 0) {
      resolvedSourceBin = "SCRAP_EXPIRED";
      availableStock = b.expiredStock || b.availableScrapStock;
    } else if (navReturnMotive === "BROKEN" && (b.brokenStock || b.availableScrapStock) > 0) {
      resolvedSourceBin = "SCRAP_BROKEN";
      availableStock = b.brokenStock || b.availableScrapStock;
    } else if (navReturnMotive === "SELLABLE" && b.availableShelfStock > 0) {
      resolvedSourceBin = "SELLABLE";
      availableStock = b.availableShelfStock;
    } else if (b.availableShelfStock > 0) {
      resolvedSourceBin = "SELLABLE";
      availableStock = b.availableShelfStock;
    } else if (b.brokenStock > 0) {
      resolvedSourceBin = "SCRAP_BROKEN";
      availableStock = b.brokenStock;
    } else if (b.expiredStock > 0) {
      resolvedSourceBin = "SCRAP_EXPIRED";
      availableStock = b.expiredStock;
    } else if (b.availableScrapStock > 0) {
      resolvedSourceBin = "SCRAP_FRESH";
      availableStock = b.availableScrapStock;
    }

    if (availableStock <= 0) {
      uiToast.error(`No stock available for batch ${b.batchNo}.`);
      return;
    }

    const maxReturnable = Math.min(
      availableStock,
      b.unreturnedBillQuota || availableStock
    );

    const newItem = {
      id: `item-${Date.now()}-${b.batchId}`,
      productId: b.productId,
      productName: b.productName,
      pack: b.pack,
      rack: b.rack || "",
      companyName: b.companyName || "",
      batchId: b.batchId,
      batchNo: cleanBatchNo(b.batchNo),
      expiry: b.expiry,
      purchaseBillId: b.purchaseBillId || null,
      purchaseBillNo: b.purchaseBillNo || "",
      purchaseBillDate: b.purchaseBillDate || "",
      supplier: batchSupplier,
      supplierId: batchSupplier?._id || null,
      supplierName: batchSupplier?.businessName || batchSupplier?.name || "",
      supplierGst: batchSupplier?.gstNumber || "",
      subSupplier: b.subSupplier || null,
      subSupplierId: isValidSubSupplier(b.subSupplierName, batchSupplier?.businessName || batchSupplier?.name)
        ? b.subSupplierId || b.subSupplier?._id || null
        : null,
      subSupplierName: isValidSubSupplier(b.subSupplierName, batchSupplier?.businessName || batchSupplier?.name)
        ? b.subSupplierName
        : "",
      subSupplierGst: isValidSubSupplier(b.subSupplierName, batchSupplier?.businessName || batchSupplier?.name)
        ? b.subSupplierGst || b.subSupplier?.gstNumber || ""
        : "",
      sourceBin: resolvedSourceBin,
      availableQty: availableStock,
      maxReturnable,
      returnQty: 1,
      rate: Number(b.rate || 0),
      schemeDiscountPct: Number(b.schemeDiscountPct ?? b.schPct ?? 0),
      discountPct: Number(b.discountPct ?? b.disc ?? 0),
      conditionDiscountPct: resolveConditionDiscountPct({
        sourceBin: resolvedSourceBin,
        returnMotive: navReturnMotive || undefined,
      }),
      gstPct: b.gstPct !== undefined && b.gstPct !== null ? Number(b.gstPct) : 0,
      isIncoming: Boolean(b.isIncoming),
      sourceBranchId: b.sourceBranchId || null,
      sourceBranchName: b.sourceBranchName || "",
      sourceBranchCode: b.sourceBranchCode || "",
      sourceTransferOrderId: b.sourceTransferOrderId || null,
      sourceTransferOrderNo: b.sourceTransferOrderNo || "",
      category:
        resolvedSourceBin === "SCRAP_BROKEN"
          ? "broken"
          : resolvedSourceBin === "SCRAP_EXPIRED"
          ? "scrap_expired"
          : "fresh_return",
    };

    setItems((prev) => [newItem, ...prev]);
    setSelectedItemIds((prev) => [...prev, newItem.id]);
    setSearchQuery("");
    setShowSearchResults(false);
    uiToast.success(`Added ${b.productName} (${b.batchNo}) to return.`);
  };

  // Modify Staged Item
  const handleUpdateItem = (index, field, value) => {
    setItems((prev) => {
      const copy = [...prev];
      const item = { ...copy[index] };

      if (field === "returnQty") {
        if (value === "") {
          item.returnQty = "";
        } else {
          const parsed = parseInt(value, 10);
          if (isNaN(parsed)) return prev;
          const maxQty = Number(item.maxReturnable || item.availableQty || 999999);
          item.returnQty = Math.min(maxQty, Math.max(1, parsed));
        }
      } else if (field === "rate") {
        item.rate = Math.max(0, parseFloat(value) || 0);
      } else if (field === "schemeDiscountPct") {
        item.schemeDiscountPct = Math.min(100, Math.max(0, parseFloat(value) || 0));
      } else if (field === "discountPct") {
        item.discountPct = Math.min(100, Math.max(0, parseFloat(value) || 0));
      } else if (field === "conditionDiscountPct") {
        item.conditionDiscountPct = Math.min(100, Math.max(0, parseFloat(value) || 0));
      } else if (field === "gstPct") {
        item.gstPct = Math.min(100, Math.max(0, parseFloat(value) || 0));
      } else if (field === "sourceBin") {
        item.sourceBin = value;
        item.conditionDiscountPct = resolveConditionDiscountPct({ sourceBin: value });
      }

      copy[index] = item;
      return copy;
    });
  };

  // Remove Item
  const handleRemoveItem = (index) => {
    const itemToRemove = items[index];
    if (itemToRemove) {
      setSelectedItemIds((prev) => prev.filter((id) => id !== itemToRemove.id));
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Active items currently checked for return
  const activeItems = useMemo(() => {
    return items.filter((i) => selectedItemIds.includes(i.id));
  }, [items, selectedItemIds]);

  // Calculations
  const calculatedTotals = useMemo(() => {
    let grossTotal = 0;
    let schemeDiscountAmt = 0;
    let tradeDiscountAmt = 0;
    let conditionDiscountAmt = 0;
    let taxableSubtotal = 0;
    let totalGst = 0;

    activeItems.forEach((item) => {
      const calc = calculatePurchaseReturnLine(item);

      grossTotal += calc.lineGross;
      schemeDiscountAmt += calc.schemeDiscountAmt;
      tradeDiscountAmt += calc.tradeDiscountAmt;
      conditionDiscountAmt += calc.conditionDiscountAmt;
      taxableSubtotal += calc.lineTaxable;
      totalGst += calc.lineTax;
    });

    const rawGrandTotal = taxableSubtotal + totalGst;
    const grandTotal = Math.round(rawGrandTotal);
    const roundOff = grandTotal - rawGrandTotal;

    return {
      grossTotal: Number(grossTotal.toFixed(2)),
      schemeDiscountAmt: Number(schemeDiscountAmt.toFixed(2)),
      tradeDiscountAmt: Number(tradeDiscountAmt.toFixed(2)),
      conditionDiscountAmt: Number(conditionDiscountAmt.toFixed(2)),
      taxableSubtotal: Number(taxableSubtotal.toFixed(2)),
      totalGst: Number(totalGst.toFixed(2)),
      roundOff: Number(roundOff.toFixed(2)),
      grandTotal,
    };
  }, [activeItems]);

  // Multi-Supplier Grouping & Partitioning
  const [activeSupplierFilter, setActiveSupplierFilter] = useState("all");

  const supplierGroups = useMemo(() => {
    const groups = {};
    activeItems.forEach((item) => {
      const supId =
        item.supplierId ||
        item.supplier?._id ||
        (selectedSupplier?._id ? selectedSupplier._id : "unknown");
      const supName =
        item.supplierName ||
        item.supplier?.businessName ||
        item.supplier?.name ||
        (supId === selectedSupplier?._id
          ? selectedSupplier?.businessName || selectedSupplier?.name
          : "Unassigned Supplier");
      const supGst =
        item.supplierGst ||
        item.supplier?.gstNumber ||
        (supId === selectedSupplier?._id ? selectedSupplier?.gstNumber : "");

      if (!groups[supId]) {
        groups[supId] = {
          supplierId: supId,
          supplier:
            item.supplier ||
            (supId === selectedSupplier?._id
              ? selectedSupplier
              : { _id: supId, businessName: supName, gstNumber: supGst }),
          supplierName: supName,
          supplierGst: supGst,
          items: [],
          taxableSubtotal: 0,
          totalGst: 0,
          grandTotal: 0,
        };
      }
      groups[supId].items.push(item);

      const { lineTaxable, lineTax } = calculatePurchaseReturnLine(item);

      groups[supId].taxableSubtotal += lineTaxable;
      groups[supId].totalGst += lineTax;
    });

    Object.values(groups).forEach((g) => {
      g.taxableSubtotal = Number(g.taxableSubtotal.toFixed(2));
      g.totalGst = Number(g.totalGst.toFixed(2));
      g.grandTotal = Math.round(g.taxableSubtotal + g.totalGst);
    });

    return groups;
  }, [activeItems, selectedSupplier]);

  const supplierList = useMemo(() => Object.values(supplierGroups), [supplierGroups]);
  const isMultiSupplier = supplierList.length > 1;

  // Items to display based on supplier filter tab
  const displayedItems = useMemo(() => {
    if (activeSupplierFilter === "all") return items;
    return items.filter((item) => {
      const itemSupId =
        item.supplierId ||
        item.supplier?._id ||
        (selectedSupplier?._id ? selectedSupplier._id : "unknown");
      return itemSupId === activeSupplierFilter;
    });
  }, [items, activeSupplierFilter, selectedSupplier]);

  // Checkbox selection helpers for staged items
  const isAllSelected =
    displayedItems.length > 0 &&
    displayedItems.every((i) => selectedItemIds.includes(i.id));
  const isSomeSelected =
    displayedItems.some((i) => selectedItemIds.includes(i.id)) && !isAllSelected;

  const handleSelectAll = () => {
    if (isAllSelected) {
      const displayedItemIds = new Set(displayedItems.map((i) => i.id));
      setSelectedItemIds((prev) => prev.filter((id) => !displayedItemIds.has(id)));
    } else {
      const displayedItemIds = displayedItems.map((i) => i.id);
      setSelectedItemIds((prev) => Array.from(new Set([...prev, ...displayedItemIds])));
    }
  };

  const handleToggleItemSelection = (id) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const returnMotive = useMemo(() => {
    const targetItems = activeItems.length > 0 ? activeItems : items;
    if (targetItems.length === 0) return navReturnMotive || "SELLABLE";

    const motives = new Set(
      targetItems.map((item) => {
        if (item.sourceBin === "SCRAP_EXPIRED" || item.category === "scrap_expired") return "EXPIRED";
        if (item.sourceBin === "SCRAP_BROKEN" || item.category === "broken") return "BROKEN";
        return "SELLABLE";
      })
    );

    if (motives.size > 1) return "MIXED";
    return Array.from(motives)[0] || navReturnMotive || "SELLABLE";
  }, [activeItems, items, navReturnMotive]);

  // Submit Purchase Return (Create Single/Multi/CN or Update in Edit Mode)
  const handleSubmitReturn = async () => {
    if (isLoadingEditReturn) return;
    if (activeItems.length === 0) {
      uiToast.error("Please select at least one item to return.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditMode) {
        const updatePayload = {
          returnDate,
          returnMotive,
          items: activeItems.map((i) => ({
            productId: i.productId,
            productName: i.productName,
            pack: i.pack,
            batchId: i.batchId,
            batchNo: cleanBatchNo(i.batchNo),
            expiry: i.expiry,
            purchaseBillId: i.purchaseBillId || undefined,
            purchaseBillNo: i.purchaseBillNo || undefined,
            purchaseBillDate: i.purchaseBillDate || undefined,
            sourceBin: i.sourceBin,
            returnQty: Math.max(1, Number(i.returnQty) || 1),
            rate: i.rate,
            schemeDiscountPct: Number(i.schemeDiscountPct || 0),
            discountPct: i.discountPct,
            conditionDiscountPct: Number(i.conditionDiscountPct || 0),
            gstPct: i.gstPct,
            isIncoming: Boolean(i.isIncoming),
            sourceBranchId: i.sourceBranchId || undefined,
            sourceTransferOrderNo: i.sourceTransferOrderNo || undefined,
            sourceTransferOrderId: i.sourceTransferOrderId || undefined,
            subSupplierId: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierId || i.subSupplier?._id || undefined
              : undefined,
            subSupplierName: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierName || i.subSupplier?.businessName || i.subSupplier?.name || undefined
              : undefined,
            subSupplierGst: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierGst || i.subSupplier?.gstNumber || undefined
              : undefined,
          })),
          reason: editReturnDoc?.reason || reason || "",
          remarks,
        };

        const res = await purchaseReturnService.updatePurchaseReturn(editReturnId, updatePayload);
        const updated = res?.data?.data || res?.data;
        uiToast.success(
          `Updated Purchase Return #${updated?.debitNoteNo || updated?.creditNoteNo || updated?.returnNo || ""}`
        );
        navigate(ROUTES.PURCHASE_RETURNS);
        return;
      }

      if (isCreditNoteMode) {
        // Inter-Branch Credit Note Workflow
        const payload = {
          branchId: activeBranchId,
          sourceBranchId: sourceBranchId || activeItems[0]?.sourceBranchId || undefined,
          sourceTransferOrderId: sourceTransferOrderId || activeItems[0]?.sourceTransferOrderId || undefined,
          isInterBranch: true,
          returnDate,
          returnMotive,
          settlementType: "CREDIT_NOTE",
          items: activeItems.map((i) => ({
            productId: i.productId,
            productName: i.productName,
            pack: i.pack,
            batchId: i.batchId,
            batchNo: cleanBatchNo(i.batchNo),
            expiry: i.expiry,
            sourceBin: i.sourceBin,
            returnQty: Math.max(1, Number(i.returnQty) || 1),
            rate: i.rate,
            schemeDiscountPct: Number(i.schemeDiscountPct || 0),
            discountPct: i.discountPct,
            conditionDiscountPct: Number(i.conditionDiscountPct || 0),
            gstPct: i.gstPct,
            isIncoming: Boolean(i.isIncoming),
            sourceBranchId: i.sourceBranchId || undefined,
            sourceTransferOrderNo: i.sourceTransferOrderNo || undefined,
            sourceTransferOrderId: i.sourceTransferOrderId || undefined,
            subSupplierId: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierId || i.subSupplier?._id || undefined
              : undefined,
            subSupplierName: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierName || i.subSupplier?.businessName || i.subSupplier?.name || undefined
              : undefined,
            subSupplierGst: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierGst || i.subSupplier?.gstNumber || undefined
              : undefined,
          })),
          reason: reason || `Inter-branch return of incoming stock (${activeItems.length} items)`,
          remarks,
        };

        const res = await purchaseReturnService.createPurchaseReturn(payload);
        const created = res.data?.data || res.data;
        uiToast.success(
          `Successfully issued Inter-Branch Credit Note #${created?.creditNoteNo || created?.returnNo || "CN"}`
        );
        navigate(ROUTES.PURCHASE_RETURNS);
        return;
      }

      // Standard External Supplier Return (Debit Note)
      // Verify all items have an identified supplier
      const unassignedItem = activeItems.find(
        (i) => !i.supplierId && !i.supplier?._id && !selectedSupplier?._id
      );
      if (unassignedItem) {
        uiToast.error(`Please select a supplier for "${unassignedItem.productName}".`);
        return;
      }

      // Determine target groups (either all suppliers or selected supplier tab)
      const targetsToSubmit =
        activeSupplierFilter === "all"
          ? supplierList
          : supplierList.filter((g) => g.supplierId === activeSupplierFilter);

      const createdNotes = [];
      const failedSuppliers = [];

      for (const group of targetsToSubmit) {
        const payload = {
          branchId: activeBranchId,
          supplierId: group.supplierId !== "unknown" ? group.supplierId : selectedSupplier._id,
          returnDate,
          returnMotive,
          settlementType,
          items: group.items.map((i) => ({
            productId: i.productId,
            productName: i.productName,
            pack: i.pack,
            batchId: i.batchId,
            batchNo: cleanBatchNo(i.batchNo),
            expiry: i.expiry,
            purchaseBillId: i.purchaseBillId || undefined,
            purchaseBillNo: i.purchaseBillNo || undefined,
            sourceBin: i.sourceBin,
            returnQty: Math.max(1, Number(i.returnQty) || 1),
            rate: i.rate,
            schemeDiscountPct: Number(i.schemeDiscountPct || 0),
            discountPct: i.discountPct,
            conditionDiscountPct: Number(i.conditionDiscountPct || 0),
            gstPct: i.gstPct,
            isIncoming: Boolean(i.isIncoming),
            sourceBranchId: i.sourceBranchId || undefined,
            sourceTransferOrderNo: i.sourceTransferOrderNo || undefined,
            sourceTransferOrderId: i.sourceTransferOrderId || undefined,
            subSupplierId: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierId || i.subSupplier?._id || undefined
              : undefined,
            subSupplierName: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierName || i.subSupplier?.businessName || i.subSupplier?.name || undefined
              : undefined,
            subSupplierGst: isValidSubSupplier(i.subSupplierName, i.supplierName)
              ? i.subSupplierGst || i.subSupplier?.gstNumber || undefined
              : undefined,
          })),
          reason,
          remarks,
        };

        try {
          const res = await purchaseReturnService.createPurchaseReturn(payload);
          const created = res.data?.data || res.data;
          createdNotes.push(
            `#${created?.debitNoteNo || created?.returnNo} (${group.supplierName})`
          );
        } catch (subErr) {
          console.error(`Failed to create return for ${group.supplierName}:`, subErr);
          failedSuppliers.push(group.supplierName);
        }
      }

      if (createdNotes.length > 0) {
        uiToast.success(
          `Successfully issued ${createdNotes.length} Debit Note${createdNotes.length > 1 ? "s" : ""}: ${createdNotes.join(", ")}`
        );
        navigate(ROUTES.PURCHASE_RETURNS);
      } else {
        uiToast.error(`Failed to issue Debit Notes for: ${failedSuppliers.join(", ")}`);
      }
    } catch (err) {
      console.error("Failed to create purchase return:", err);
      uiToast.error(
        err.response?.data?.message || err.message || "Failed to create purchase return"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdjustQty = (index, delta) => {
    const item = items[index];
    if (!item) return;
    const nextQty = (Number(item.returnQty) || 1) + delta;
    handleUpdateItem(index, "returnQty", nextQty);
  };

  return (
    <section
      data-custom-typing="true"
      className="w-full h-[calc(100dvh-5.25rem)] min-h-[580px] bg-surface rounded-2xl border border-border shadow-2xs flex flex-col font-sans overflow-hidden"
    >
      {/* ── 1. POS TERMINAL HEADER BAR ── */}
      <div className="shrink-0 px-4 py-2.5 border-b border-border bg-surface-alt/40 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <UIIconButton
            icon={<ArrowLeft className="size-4" />}
            variant="outline"
            size="sm"
            aria-label="Back to Purchase Returns"
            onClick={() => navigate(ROUTES.PURCHASE_RETURNS)}
            disabled={isSubmitting}
          />
          <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20 shadow-2xs">
            <Receipt className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm font-extrabold text-text tracking-tight leading-tight">
                {isEditMode
                  ? `Edit Return · ${editReturnDoc?.debitNoteNo || editReturnDoc?.creditNoteNo || editReturnDoc?.returnNo || "..."}`
                  : isCreditNoteMode
                  ? "Inter-Branch Credit Note Terminal"
                  : "Purchase Return Terminal"}
              </h1>
              <UIBadge
                variant="soft"
                color={isCreditNoteMode ? "warning" : "primary"}
                size="xs"
              >
                {isCreditNoteMode ? "📦 Incoming Stock" : (currentBranch?.name || "Active Facility")}
              </UIBadge>
              <span className="rounded-full bg-surface border border-border px-2 py-0.5 text-[10.5px] font-mono font-bold text-text-muted">
                {activeItems.length}/{items.length} Staged
              </span>
            </div>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">
              {isCreditNoteMode
                ? "Issue an inter-branch Credit Note with purchase-bill rate & condition discounts"
                : "Scan or search batches to stage GST Debit Notes with purchase-bill rates"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Calendar className="size-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              aria-label="Return Date"
              className="h-8 pl-7 pr-2 border border-border rounded-lg bg-surface text-xs font-mono font-medium text-text focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
            />
          </div>

          <UIButton
            variant="outline"
            size="sm"
            onClick={() => setShowBoxLabelModal(true)}
            disabled={items.length === 0}
            startIcon={<Package className="size-3.5" />}
            className="text-xs font-semibold"
          >
            Box Label
          </UIButton>

          {items.length > 0 && (
            <UIButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setItems([]);
                setSelectedItemIds([]);
              }}
              className="text-error hover:bg-error-soft/30 gap-1 text-xs"
              startIcon={<Trash2 className="size-3.5" />}
            >
              Clear
            </UIButton>
          )}
        </div>
      </div>

      {/* ── 2. TWO-PANE POS BODY ── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* ── LEFT WORKSPACE: Counterparty Strip + Search + Scrollable Cart ── */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Counterparty & Filter Strip */}
          <div className="shrink-0 px-4 py-2.5 border-b border-border bg-surface flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {isCreditNoteMode ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 text-sm">
                    📦
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-text truncate">
                        {sourceBranchName || "Inter-Branch Originating Store"}
                      </span>
                      <UIBadge variant="soft" color="warning" size="xs">
                        Inter-Branch
                      </UIBadge>
                    </div>
                    <span className="text-[10.5px] text-text-muted block truncate font-mono">
                      {sourceTransferOrderNo ? `Transfer #${sourceTransferOrderNo}` : "Incoming Stock Return"}
                    </span>
                  </div>
                </div>
              ) : isMultiSupplier ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <UIBadge variant="soft" color="warning" size="sm" className="font-bold gap-1.5">
                    <Building2 className="size-3.5" />
                    {supplierList.length} Suppliers
                  </UIBadge>
                  <div className="flex items-center gap-1 bg-surface-alt p-0.5 rounded-lg border border-border">
                    <button
                      type="button"
                      onClick={() => setActiveSupplierFilter("all")}
                      className={cn(
                        "px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
                        activeSupplierFilter === "all"
                          ? "bg-surface text-text shadow-xs"
                          : "text-text-muted hover:text-text"
                      )}
                    >
                      All ({supplierList.length})
                    </button>
                    {supplierList.map((g) => (
                      <button
                        key={g.supplierId}
                        type="button"
                        onClick={() => setActiveSupplierFilter(g.supplierId)}
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
                          activeSupplierFilter === g.supplierId
                            ? "bg-surface text-text shadow-xs"
                            : "text-text-muted hover:text-text"
                        )}
                      >
                        {g.supplierName} ({g.items.length})
                      </button>
                    ))}
                  </div>
                </div>
              ) : selectedSupplier ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary">
                    <Truck className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-text truncate">
                        {selectedSupplier.businessName || selectedSupplier.name}
                      </span>
                      {selectedSupplier.gstNumber && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-alt border border-border text-text-muted">
                          GST: {selectedSupplier.gstNumber}
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] text-text-muted block truncate">
                      {selectedSupplier.mobile ? `Phone: ${selectedSupplier.mobile}` : "Auto-selected supplier"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSupplier(null)}
                    className="text-[11px] text-primary hover:underline font-semibold ml-1 cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="flex-1 max-w-md">
                  <SupplierSearchBar
                    selectedSupplier={selectedSupplier}
                    onSelectSupplier={(s) => {
                      setSelectedSupplier(s);
                      if (s) setTimeout(() => searchInputRef.current?.focus(), 60);
                    }}
                    placeholder="Select supplier (or scan medicine below to auto-select)..."
                    size="sm"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <GroupByDropdown
                value={groupBy}
                onChange={setGroupBy}
                size="xs"
                className="w-44"
              />
            </div>
          </div>

          {/* Spotlight Search Bar */}
          <div
            ref={searchContainerRef}
            className="relative z-20 shrink-0 px-4 py-2 border-b border-border bg-surface-alt/30 flex items-center justify-between gap-4"
          >
            <div className="relative flex-1 max-w-[600px]">
              <UISearchInput
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                isLoading={isSearchingBatches}
                placeholder="Scan barcode or type medicine name / batch number to stage for return..."
                size="md"
              />

              {/* Autocomplete Dropdown */}
              {showSearchResults && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-border rounded-xl shadow-2xl z-50 max-h-80 overflow-y-auto divide-y divide-border/60">
                  {searchResults.map((b) => (
                    <button
                      key={b.batchId}
                      type="button"
                      onClick={() => handleSelectBatch(b)}
                      className="w-full text-left p-3 hover:bg-surface-hover flex items-center justify-between transition-colors group cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0 pr-4">
                        <div className="font-semibold text-text text-xs sm:text-sm flex items-center gap-2">
                          <span className="truncate">{b.productName}</span>
                          {b.pack && (
                            <span className="text-[11px] font-normal text-text-muted shrink-0">
                              ({b.pack})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-text-muted flex items-center gap-2.5 flex-wrap">
                          <span>Batch: <strong className="font-mono text-text">{cleanBatchNo(b.batchNo)}</strong></span>
                          {b.expiry && <span>Exp: {b.expiry}</span>}
                          {b.purchaseBillNo && (
                            <span className="text-primary font-medium">Bill: #{b.purchaseBillNo}</span>
                          )}
                          {(Number(b.schemeDiscountPct) > 0 || Number(b.discountPct) > 0 || Number(b.gstPct) > 0) && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-alt border border-border">
                              Sch {b.schemeDiscountPct || 0}% · Disc {b.discountPct || 0}% · GST {b.gstPct || 0}%
                            </span>
                          )}
                          {(b.supplierName || b.supplier?.businessName) && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              {b.supplierName || b.supplier?.businessName}
                            </span>
                          )}
                          {isValidSubSupplier(b.subSupplierName, b.supplierName || b.supplier?.businessName) && (
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              Sub: {b.subSupplierName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right space-y-1 shrink-0">
                        <div className="text-xs sm:text-sm font-bold text-text font-mono tabular-nums">
                          {formatCurrency(b.rate)}
                        </div>
                        <div className="text-[11px] flex items-center gap-1 justify-end">
                          <UIBadge variant={b.availableShelfStock > 0 ? "soft" : "outline"} color="primary" size="xs">
                            Shelf: {b.availableShelfStock}
                          </UIBadge>
                          {b.availableScrapStock > 0 && (
                            <UIBadge variant="soft" color="warning" size="xs">
                              Scrap: {b.availableScrapStock}
                            </UIBadge>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="hidden xl:flex items-center gap-2 text-[11px] text-text-muted shrink-0">
              <span>Enter: Next field</span>
              <span>•</span>
              <span>Cond: Fresh 0% / Broken 10% / Exp 20%</span>
            </div>
          </div>

          {/* ── SCROLLABLE POS CART TABLE ── */}
          <div
            className="flex-1 overflow-y-auto overflow-x-auto min-h-0"
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "ArrowLeft") return;
              const fields = Array.from(
                event.currentTarget.querySelectorAll("input")
              ).filter((field) => !field.disabled && field.type !== "checkbox");
              const currentIndex = fields.indexOf(event.target);
              if (currentIndex === -1) return;
              const nextIndex = currentIndex + (event.key === "Enter" ? 1 : -1);
              const nextField = fields[nextIndex];
              if (nextField) {
                event.preventDefault();
                nextField.focus();
                nextField.select?.();
              } else if (event.key === "Enter" && currentIndex === fields.length - 1) {
                event.preventDefault();
                searchInputRef.current?.focus();
              }
            }}
          >
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full py-16 gap-4">
                <div className="size-16 rounded-2xl bg-surface-alt flex items-center justify-center border border-border">
                  <Barcode className="size-8 text-text-muted opacity-40" />
                </div>
                <div className="text-center space-y-1 max-w-sm px-4">
                  <p className="text-sm font-bold text-text-muted">Return terminal is empty</p>
                  <p className="text-xs text-text-muted/75">
                    Press <kbd className="px-1 py-0.5 rounded bg-surface-alt border border-border font-mono text-[10px]">/</kbd> or scan a medicine/batch above to auto-load Purchase Bill Rate, Sch%, Disc%, Cond%, and GST%.
                  </p>
                </div>
              </div>
            ) : (
              <UITable>
                <UITableHeader className="sticky top-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-2xs">
                  <UITableRow className="border-b border-border">
                    <UITableHead className="py-2 px-2.5 text-center w-9">
                      <div className="flex items-center justify-center">
                        <UICheckbox
                          checked={isAllSelected}
                          indeterminate={isSomeSelected}
                          onChange={handleSelectAll}
                          size="sm"
                          color="primary"
                          aria-label="Select all return items"
                        />
                      </div>
                    </UITableHead>
                    <UITableHead className="py-2 px-2 font-bold text-text-muted uppercase text-[10px] tracking-wider min-w-[155px]">
                      Medicine & Pack
                    </UITableHead>
                    <UITableHead className="py-2 px-2 font-bold text-text-muted uppercase text-[10px] tracking-wider min-w-[110px]">
                      Batch & Exp
                    </UITableHead>
                    <UITableHead className="py-2 px-2 font-bold text-text-muted uppercase text-[10px] tracking-wider min-w-[120px]">
                      {isCreditNoteMode ? "Source Facility" : "Supplier"}
                    </UITableHead>
                    <UITableHead className="py-2 px-1.5 font-bold text-text-muted uppercase text-[10px] tracking-wider text-center w-[104px]">
                      Qty
                    </UITableHead>
                    <UITableHead className="py-2 px-1.5 font-bold text-text-muted uppercase text-[10px] tracking-wider text-right w-22">
                      Rate (₹)
                    </UITableHead>
                    <UITableHead className="py-2 px-1.5 font-bold text-text-muted uppercase text-[10px] tracking-wider text-right w-16">
                      Sch %
                    </UITableHead>
                    <UITableHead className="py-2 px-1.5 font-bold text-text-muted uppercase text-[10px] tracking-wider text-right w-16">
                      Disc %
                    </UITableHead>
                    <UITableHead className="py-2 px-1.5 font-bold text-text-muted uppercase text-[10px] tracking-wider text-right w-16">
                      Cond %
                    </UITableHead>
                    <UITableHead className="py-2 px-1.5 font-bold text-text-muted uppercase text-[10px] tracking-wider text-right w-14">
                      GST %
                    </UITableHead>
                    <UITableHead className="py-2 px-2.5 font-bold text-text-muted uppercase text-[10px] tracking-wider text-right w-24">
                      Total
                    </UITableHead>
                    <UITableHead className="py-2 px-1.5 w-8 text-center" />
                  </UITableRow>
                </UITableHeader>

                <UITableBody>
                  {(() => {
                    const renderItemRow = (item) => {
                      const isSelected = selectedItemIds.includes(item.id);
                      const originalIdx = items.findIndex((i) => i.id === item.id);
                      const { lineTotal } = calculatePurchaseReturnLine(item);
                      const maxQty = Number(item.maxReturnable || item.availableQty || 999999);

                      return (
                        <tr
                          key={item.id}
                          className={cn(
                            "hover:bg-surface-hover/60 transition-colors border-b border-border/40 group",
                            isSelected ? "bg-surface" : "opacity-55 bg-surface-alt/30"
                          )}
                        >
                          <td className="py-1.5 px-2.5 text-center">
                            <div className="flex items-center justify-center">
                              <UICheckbox
                                checked={isSelected}
                                onChange={() => handleToggleItemSelection(item.id)}
                                size="sm"
                                color="primary"
                              />
                            </div>
                          </td>
                          <td className="py-1.5 px-2">
                            <span className="font-bold text-text text-xs block leading-tight truncate max-w-[175px]" title={item.productName}>
                              {item.productName}
                            </span>
                            <span className="text-[10px] text-text-muted block truncate">
                              {item.pack || "Pack"}{item.purchaseBillNo ? ` · #${item.purchaseBillNo}` : ""}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 font-mono text-xs">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="font-bold text-text leading-tight">
                                {cleanBatchNo(item.batchNo)}
                              </span>
                              {item.isIncoming && (
                                <IncomingItemBadge
                                  sourceBranchName={item.sourceBranchName || sourceBranchName}
                                  sourceBranchCode={item.sourceBranchCode}
                                  sourceTransferOrderNo={item.sourceTransferOrderNo || sourceTransferOrderNo}
                                />
                              )}
                            </div>
                            <span className="text-[10px] font-sans text-text-muted block">
                              {item.expiry ? `Exp: ${item.expiry}` : "No Exp"}{item.availableQty ? ` · Avl ${item.availableQty}` : ""}
                            </span>
                          </td>
                          <td className="py-1.5 px-2">
                            {isCreditNoteMode ? (
                              <div>
                                <span className="font-semibold text-[11px] text-amber-700 dark:text-amber-400 block leading-tight truncate max-w-[140px]">
                                  {item.sourceBranchName || sourceBranchName || "Inter-Branch"}
                                </span>
                                {(item.sourceTransferOrderNo || sourceTransferOrderNo) && (
                                  <span className="font-mono text-[10px] text-text-muted block mt-0.5 truncate max-w-[140px]">
                                    Ref: #{item.sourceTransferOrderNo || sourceTransferOrderNo}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span className="font-semibold text-[11px] text-text block leading-tight truncate max-w-[140px]">
                                  {item.supplierName || item.supplier?.businessName || selectedSupplier?.businessName || "Supplier"}
                                </span>
                                {isValidSubSupplier(item.subSupplierName, item.supplierName || item.supplier?.businessName || selectedSupplier?.businessName) && (
                                  <span className="text-[10px] font-medium text-primary block leading-tight truncate max-w-[140px]">
                                    Sub: {item.subSupplierName}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 px-1.5 text-center">
                            <div className="inline-flex items-center gap-0.5 bg-surface-alt rounded-lg border border-border p-0.5">
                              <button
                                type="button"
                                onClick={() => handleAdjustQty(originalIdx, -1)}
                                disabled={(Number(item.returnQty) || 1) <= 1}
                                className="size-5 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                              >
                                <Minus className="size-3" />
                              </button>
                              <input
                                type="number"
                                min="1"
                                max={maxQty}
                                value={item.returnQty}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => handleUpdateItem(originalIdx, "returnQty", e.target.value)}
                                onBlur={() => {
                                  if (!item.returnQty || Number(item.returnQty) < 1) {
                                    handleUpdateItem(originalIdx, "returnQty", 1);
                                  }
                                }}
                                aria-label="Return Quantity"
                                className="w-9 text-center bg-transparent border-0 font-mono font-bold text-[11px] text-text outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleAdjustQty(originalIdx, 1)}
                                disabled={(Number(item.returnQty) || 1) >= maxQty}
                                className="size-5 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                              >
                                <Plus className="size-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-1.5 px-1.5 text-right">
                            <input
                              type="number"
                              step="0.01"
                              value={item.rate}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                handleUpdateItem(originalIdx, "rate", e.target.value)
                              }
                              aria-label="Purchase Rate"
                              className="w-18 h-7 text-right px-1.5 border border-border/80 rounded-md bg-surface hover:border-primary/60 text-xs font-mono font-bold text-text focus:ring-1 focus:ring-primary focus:border-primary outline-hidden tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 text-right">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={item.schemeDiscountPct ?? 0}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                handleUpdateItem(originalIdx, "schemeDiscountPct", e.target.value)
                              }
                              aria-label="Scheme Discount Percentage"
                              className="w-13 h-7 text-right px-1 border border-border/80 rounded-md bg-surface hover:border-primary/60 text-xs font-mono text-text focus:ring-1 focus:ring-primary focus:border-primary outline-hidden tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 text-right">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={item.discountPct}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                handleUpdateItem(originalIdx, "discountPct", e.target.value)
                              }
                              aria-label="Discount Percentage"
                              className="w-13 h-7 text-right px-1 border border-border/80 rounded-md bg-surface hover:border-primary/60 text-xs font-mono text-text focus:ring-1 focus:ring-primary focus:border-primary outline-hidden tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 text-right">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={item.conditionDiscountPct ?? 0}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                handleUpdateItem(originalIdx, "conditionDiscountPct", e.target.value)
                              }
                              aria-label="Condition Discount Percentage"
                              title="Condition discount: Fresh 0%, Damaged 10%, Expired 20%"
                              className="w-13 h-7 text-right px-1 border border-border/80 rounded-md bg-surface hover:border-primary/60 text-xs font-mono text-text focus:ring-1 focus:ring-primary focus:border-primary outline-hidden tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono text-[11px] font-bold text-purple-600 dark:text-purple-400 tabular-nums">
                            {item.gstPct}%
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-black text-primary font-mono text-xs sm:text-[13px] tabular-nums">
                            {formatCurrency(lineTotal)}
                          </td>
                          <td className="py-1.5 px-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(originalIdx)}
                              className="size-6 inline-flex items-center justify-center rounded text-text-muted hover:text-error hover:bg-error-soft/30 transition-colors cursor-pointer opacity-70 group-hover:opacity-100"
                              title="Remove Item"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    };

                    if (groupBy === "none") {
                      return displayedItems.map((item) => renderItemRow(item));
                    }

                    const groupedSections = groupInventoryItems(displayedItems, groupBy);
                    return groupedSections.map((group) => {
                      const isCollapsed = collapsedGroups.has(group.key);
                      const groupItemIds = group.items.map((i) => i.id);
                      const isAllGroupSelected =
                        groupItemIds.length > 0 &&
                        groupItemIds.every((id) => selectedItemIds.includes(id));
                      const isSomeGroupSelected =
                        groupItemIds.some((id) => selectedItemIds.includes(id)) &&
                        !isAllGroupSelected;

                      return (
                        <React.Fragment key={group.key}>
                          <UITableRow className="bg-surface-alt/80 hover:bg-surface-alt border-y border-border sticky top-8 z-10">
                            <UITableCell className="py-1.5 px-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-center">
                                <UICheckbox
                                  checked={isAllGroupSelected}
                                  indeterminate={isSomeGroupSelected}
                                  onChange={() => {
                                    if (isAllGroupSelected) {
                                      setSelectedItemIds((prev) =>
                                        prev.filter((id) => !groupItemIds.includes(id))
                                      );
                                    } else {
                                      setSelectedItemIds((prev) =>
                                        Array.from(new Set([...prev, ...groupItemIds]))
                                      );
                                    }
                                  }}
                                  size="sm"
                                  color="primary"
                                  aria-label={`Select group ${group.title}`}
                                />
                              </div>
                            </UITableCell>
                            <UITableCell colSpan={11} className="py-1.5 px-2.5">
                              <div className="flex items-center justify-between">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCollapsedGroups((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(group.key)) next.delete(group.key);
                                      else next.add(group.key);
                                      return next;
                                    });
                                  }}
                                  className="flex items-center gap-2 font-bold text-xs text-text hover:text-primary transition-colors select-none text-left cursor-pointer"
                                >
                                  <ChevronRight
                                    className={cn(
                                      "size-3.5 transition-transform duration-200 shrink-0",
                                      !isCollapsed && "rotate-90"
                                    )}
                                  />
                                  <span>{group.title}</span>
                                  {group.subtitle && (
                                    <span className="text-[10.5px] font-normal text-text-muted">
                                      ({group.subtitle})
                                    </span>
                                  )}
                                </button>
                                <span className="text-[10.5px] font-mono font-medium text-text-muted bg-surface px-2 py-0.5 rounded-full border border-border">
                                  {group.itemCount} items · Qty: {group.totalQty}
                                </span>
                              </div>
                            </UITableCell>
                          </UITableRow>
                          {!isCollapsed && group.items.map((item) => renderItemRow(item))}
                        </React.Fragment>
                      );
                    });
                  })()}
                </UITableBody>
              </UITable>
            )}
          </div>

          {/* Compact Bottom Notes & Compliance Strip */}
          <div className="shrink-0 px-4 py-2 border-t border-border bg-surface-alt/30 flex items-center justify-between gap-3 flex-wrap">
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={
                isCreditNoteMode
                  ? "Reason / inter-branch transfer notes..."
                  : "Reason / courier / carton number notes..."
              }
              aria-label="Return Remarks"
              className="flex-1 min-w-[220px] h-8 px-3 border border-border rounded-lg bg-surface text-xs text-text placeholder:text-text-muted focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
            />
            <div className="flex items-center gap-1.5 text-[11px] text-text-muted shrink-0">
              <ShieldCheck className="size-3.5 text-primary shrink-0" />
              <span>
                {isCreditNoteMode
                  ? "Inter-Branch Settlement · Ledger updates on approval"
                  : "GST Sec. 34 · Supplier ledger updates on approval"}
              </span>
            </div>
          </div>
        </div>

        {/* ── RIGHT DOCKED CHECKOUT & SUMMARY RAIL (310px) ── */}
        <div className="w-[310px] shrink-0 h-full max-h-full flex flex-col border-l border-border bg-surface overflow-hidden">
          {/* Counterparty Summary Header */}
          <div className="px-4 pt-3.5 pb-2.5 border-b border-border/70 shrink-0">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                {isCreditNoteMode ? "Originating Branch" : "Return To Supplier"}
              </span>
              <UIBadge
                variant="soft"
                color={isCreditNoteMode ? "warning" : "primary"}
                size="xs"
              >
                {isCreditNoteMode ? "CREDIT NOTE" : "DEBIT NOTE"}
              </UIBadge>
            </div>
            <p className={cn(
              "font-extrabold text-sm leading-tight truncate",
              (isCreditNoteMode || selectedSupplier || isMultiSupplier) ? "text-text" : "text-text-muted/60 italic text-xs"
            )}>
              {isCreditNoteMode
                ? (sourceBranchName || "Inter-Branch Store")
                : isMultiSupplier
                ? `${supplierList.length} Suppliers Selected`
                : (selectedSupplier?.businessName || selectedSupplier?.name || "No supplier selected")}
            </p>
            {!isCreditNoteMode && !isMultiSupplier && selectedSupplier?.gstNumber && (
              <p className="text-[11px] font-mono text-text-muted mt-0.5">
                GST: {selectedSupplier.gstNumber}
              </p>
            )}
          </div>

          {/* Scrollable Summary Breakdown */}
          <div className="flex-1 overflow-y-auto min-h-0 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted">Selected Items</span>
              <span className="text-xs font-bold text-text font-mono">
                {activeItems.length} / {items.length}
              </span>
            </div>

            <div className="border-t border-border/60" />

            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted">Gross Amount</span>
              <span className="text-xs font-bold text-text font-mono tabular-nums">
                {formatCurrency(calculatedTotals.grossTotal)}
              </span>
            </div>

            {calculatedTotals.schemeDiscountAmt > 0 && (
              <div className="flex items-center justify-between py-0.5 text-emerald-600 dark:text-emerald-400">
                <span className="text-xs">Scheme Disc.</span>
                <span className="text-xs font-bold font-mono tabular-nums">
                  -{formatCurrency(calculatedTotals.schemeDiscountAmt)}
                </span>
              </div>
            )}

            {calculatedTotals.tradeDiscountAmt > 0 && (
              <div className="flex items-center justify-between py-0.5 text-emerald-600 dark:text-emerald-400">
                <span className="text-xs">Trade Disc.</span>
                <span className="text-xs font-bold font-mono tabular-nums">
                  -{formatCurrency(calculatedTotals.tradeDiscountAmt)}
                </span>
              </div>
            )}

            {calculatedTotals.conditionDiscountAmt > 0 && (
              <div className="flex items-center justify-between py-0.5 text-amber-600 dark:text-amber-400">
                <span className="text-xs">Condition Disc.</span>
                <span className="text-xs font-bold font-mono tabular-nums">
                  -{formatCurrency(calculatedTotals.conditionDiscountAmt)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted">Taxable Subtotal</span>
              <span className="text-xs font-bold text-text font-mono tabular-nums">
                {formatCurrency(calculatedTotals.taxableSubtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted">
                {isCreditNoteMode ? "Total GST" : "GST (ITC Reversal)"}
              </span>
              <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 font-mono tabular-nums">
                +{formatCurrency(calculatedTotals.totalGst)}
              </span>
            </div>

            {calculatedTotals.roundOff !== 0 && (
              <div className="flex items-center justify-between py-0.5">
                <span className="text-xs text-text-muted">Round Off</span>
                <span className="text-xs font-mono text-text-muted tabular-nums">
                  {calculatedTotals.roundOff > 0 ? "+" : ""}
                  {calculatedTotals.roundOff.toFixed(2)}
                </span>
              </div>
            )}

            <div className="border-t border-border/60 my-1" />

            {/* Grand Total Highlight Box */}
            <div className="bg-primary/8 rounded-xl border border-primary/15 p-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary/75">
                  {isCreditNoteMode ? "Credit Note Total" : "Debit Note Total"}
                </p>
                <p className="text-2xl font-black text-text tabular-nums font-mono leading-none mt-0.5">
                  {formatCurrency(calculatedTotals.grandTotal)}
                </p>
              </div>
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Receipt className="size-5 text-primary" />
              </div>
            </div>

            {/* Multi-Supplier Breakdown */}
            {isMultiSupplier && !isCreditNoteMode && (
              <div className="pt-1 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Vendor Split ({supplierList.length} Notes)
                </p>
                {supplierList.map((g, idx) => (
                  <div key={g.supplierId} className="flex items-center justify-between text-[11px] py-0.5">
                    <span className="text-text-muted truncate max-w-[165px]">
                      {idx + 1}. {g.supplierName}
                    </span>
                    <span className="font-mono font-bold text-text tabular-nums shrink-0">
                      {formatCurrency(g.grandTotal)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Items Preview */}
            {activeItems.length > 0 && (
              <div className="pt-1 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1">
                  Staged Items
                </p>
                {activeItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-[11px] py-0.5">
                    <span className="text-text-muted truncate max-w-[165px]">
                      {item.productName} <span className="font-mono">×{item.returnQty}</span>
                    </span>
                    <span className="font-mono font-bold text-text tabular-nums shrink-0 ml-2">
                      {formatCurrency(calculatePurchaseReturnLine(item).lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Permanent Bottom CTA */}
          <div className="p-3 border-t border-border/70 bg-surface shrink-0 space-y-2">
            <UIButton
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleSubmitReturn}
              disabled={isSubmitting || activeItems.length === 0}
              isLoading={isSubmitting}
              startIcon={!isSubmitting ? <ShieldCheck className="size-4" /> : undefined}
              className="font-bold shadow-xs"
            >
              {isSubmitting
                ? "Saving..."
                : isLoadingEditReturn
                ? "Loading return..."
                : activeItems.length === 0
                ? "Add items to proceed"
                : isEditMode
                ? `Save Return Changes · ${formatCurrency(calculatedTotals.grandTotal)}`
                : isCreditNoteMode
                ? `Issue Credit Note · ${formatCurrency(calculatedTotals.grandTotal)}`
                : isMultiSupplier
                ? `Issue ${supplierList.length} Debit Notes · ${formatCurrency(calculatedTotals.grandTotal)}`
                : `Issue Debit Note · ${formatCurrency(calculatedTotals.grandTotal)}`}
            </UIButton>
          </div>
        </div>
      </div>

      {/* Transport Box Labels Generator Modal */}
      {showBoxLabelModal && (
        <ReturnBoxLabelModal
          isOpen={showBoxLabelModal}
          onClose={() => setShowBoxLabelModal(false)}
          returnRecord={{
            debitNoteNo: isMultiSupplier ? `DN-MULTI (${supplierList.length} Notes)` : "DN-STAGED",
            returnNo: "PR-PENDING",
            returnDate,
            returnMotive,
            supplier: selectedSupplier || (supplierList[0] ? { businessName: supplierList[0].supplierName, gstNumber: supplierList[0].supplierGst } : null),
            branch: currentBranch,
            items: activeItems.length > 0 ? activeItems : items,
          }}
        />
      )}
    </section>
  );
};

export default CreatePurchaseReturnDesktopPage;
