// src/pages/inventory/CreateTransferOrderPage.jsx

import { Fragment, useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Building2,
  Lock,
  Boxes,
  Trash2,
  AlertCircle,
  RefreshCw,
  Truck,
  Plus,
  Minus,
  ShieldCheck,
  AlertTriangle,
  Barcode,
  ArrowUpRight,
  Search,
  ChevronRight,
  RotateCcw,
  Package,
} from "lucide-react";
import {
  UIButton,
  UIIconButton,
  UIInput,
  UIBadge,
  UISelect,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UIConfirmDialog,
  uiToast as toast,
} from "@/components/ui";
import {
  GroupByDropdown,
  TRANSFER_GROUP_BY_OPTIONS,
  groupInventoryItems,
} from "@/components/common";
import { cn } from "@/lib/utils";
import useBranch from "../../features/branch/hooks/useBranch";
import useCompany from "../../features/company/hooks/useCompany";
import transferOrderService from "../../features/transfer-order/services/transferOrderService";
import workspaceProductService from "../../features/workspace-products/services/workspaceProductService";
import {
  WorkspaceProductSearchBar,
  WorkspaceProductBatchSelectorModal,
} from "@/features/workspace-products/components";
import { TransferPackLabelModal } from "@/features/transfer-order/components/TransferPackLabelModal";
import {
  buildTransferPackingPayload,
  resolveSafePackGroupBy,
} from "@/features/transfer-order/utils/packingUtils";

const QUARANTINE_BADGE_MAP = {
  FRESH_RETURN: { label: "Fresh Return", color: "primary" },
  fresh_return: { label: "Fresh Return", color: "primary" },
  BROKEN: { label: "Broken Return", color: "error" },
  broken: { label: "Broken Return", color: "error" },
  EXPIRED: { label: "Expired Return", color: "warning" },
  scrap_expired: { label: "Expired Return", color: "warning" },
};

const FILTER_OPTIONS = [
  { value: "all", label: "Filter: All Batches" },
  { value: "sellable", label: "Condition: Fresh / Sellable" },
  { value: "expired", label: "Condition: Expired" },
  { value: "broken", label: "Condition: Broken / Damaged" },
  { value: "low_stock", label: "Stock: Low Available (≤ 10)" },
];

const SORT_OPTIONS = [
  { value: "default", label: "Sort: Added Order" },
  { value: "name_asc", label: "Sort: Medicine (A → Z)" },
  { value: "name_desc", label: "Sort: Medicine (Z → A)" },
  { value: "company_asc", label: "Sort: Company (A → Z)" },
  { value: "supplier_asc", label: "Sort: Supplier (A → Z)" },
  { value: "rack_asc", label: "Sort: Rack (A → Z)" },
  { value: "expiry_asc", label: "Sort: Expiry (Earliest / FEFO)" },
  { value: "available_desc", label: "Sort: Available (High → Low)" },
  { value: "available_asc", label: "Sort: Available (Low → High)" },
  { value: "qty_desc", label: "Sort: Transfer Qty (High → Low)" },
  { value: "qty_asc", label: "Sort: Transfer Qty (Low → High)" },
  { value: "batch_asc", label: "Sort: Batch No (A → Z)" },
  { value: "batch_desc", label: "Sort: Batch No (Z → A)" },
];

const getQuarantineBadgeConfig = (item) => {
  return (
    QUARANTINE_BADGE_MAP[item.scrapType] ||
    QUARANTINE_BADGE_MAP[item.category] || {
      label: "Shelf Expired",
      color: "primary",
    }
  );
};

const resolveItemConditionKey = (item, isScrapOrder) => {
  const scrapType = String(item.scrapType || "").toUpperCase();
  const category = String(item.category || "").toLowerCase();
  const batchNo = String(item.batchNo || "").toUpperCase();

  if (
    scrapType === "BROKEN" ||
    category === "broken" ||
    batchNo.includes("[BROKEN]")
  ) {
    return "broken";
  }
  if (
    scrapType === "EXPIRED" ||
    category === "scrap_expired" ||
    category === "shelf_expired" ||
    batchNo.includes("[EXPIRED]")
  ) {
    return "expired";
  }
  if (
    scrapType === "FRESH_RETURN" ||
    category === "fresh_return" ||
    batchNo.includes("[FRESH_RETURN]") ||
    !isScrapOrder
  ) {
    return "sellable";
  }
  return "expired";
};

const parseExpiryTimestamp = (raw) => {
  if (!raw) return Number.MAX_SAFE_INTEGER;
  const str = String(raw).trim();
  if (!str) return Number.MAX_SAFE_INTEGER;

  if (str.includes("/")) {
    const parts = str.split("/");
    if (parts.length === 2) {
      const month = parseInt(parts[0], 10);
      let year = parseInt(parts[1], 10);
      if (!Number.isNaN(month) && !Number.isNaN(year)) {
        if (year < 100) year += 2000;
        return new Date(year, Math.max(0, month - 1), 1).getTime();
      }
    }
  }

  const parsed = new Date(str).getTime();
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
};

const compareTextEmptyLast = (aVal, bVal, desc = false) => {
  const a = String(aVal || "").trim();
  const b = String(bVal || "").trim();
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const cmp = a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
  return desc ? -cmp : cmp;
};

const CreateTransferOrderPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const { currentCompany } = useCompany();
  const { currentBranch, branches = [], getCompanyBranches } = useBranch();

  const prefilledState = location.state || null;
  const isPrefilledScrap = prefilledState?.transferType === "SCRAP";
  const hasValidPrefill = Boolean(
    !isEditMode &&
      prefilledState?.prefilledItems &&
      (!prefilledState.sourceBranchId ||
        !currentBranch?._id ||
        String(prefilledState.sourceBranchId) === String(currentBranch._id))
  );
  const [isScrapOrder, setIsScrapOrder] = useState(isPrefilledScrap);

  const [loadingOrder, setLoadingOrder] = useState(isEditMode);
  const [existingOrder, setExistingOrder] = useState(null);

  // Source facility is strictly locked to current active branch (or source branch of existing order)
  const originBranchObj = existingOrder?.sourceBranchId || currentBranch || null;
  const sourceBranchId =
    existingOrder?.sourceBranchId?._id || currentBranch?._id || "";
  const [selectedDestinationBranchId, setSelectedDestinationBranchId] =
    useState("");
  const [remarks, setRemarks] = useState(() => {
    if (hasValidPrefill && prefilledState?.transferType === "SCRAP") {
      return (
        prefilledState.remarks ||
        "Quarantined scrap & expired stock transfer to store"
      );
    }
    return "";
  });
  const [items, setItems] = useState(() =>
    hasValidPrefill ? prefilledState.prefilledItems : []
  );

  // Manifest Filter, Sort & Group By controls
  const [manifestFilter, setManifestFilter] = useState("");
  const [conditionFilter, setConditionFilter] = useState("all");
  const [sortBy, setSortBy] = useState("default");
  const [groupBy, setGroupBy] = useState("none");
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());

  const [submitting, setSubmitting] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [isPackModalOpen, setIsPackModalOpen] = useState(false);
  const [packingConfig, setPackingConfig] = useState(null);

  // Cache batch & product metadata from batch lookups so staged rows support Company / Rack / Supplier grouping
  const batchMetaByIdRef = useRef(new Map());

  // Notify or redirect for prefilled items from location.state (e.g. from Expired & Scrap Register)
  const prefilledLoadedRef = useRef(false);
  useEffect(() => {
    if (
      !isEditMode &&
      prefilledState?.prefilledItems &&
      !prefilledLoadedRef.current
    ) {
      prefilledLoadedRef.current = true;
      if (
        prefilledState.sourceBranchId &&
        currentBranch?._id &&
        String(prefilledState.sourceBranchId) !== String(currentBranch._id)
      ) {
        toast.error(
          "Items were prefilled for another branch. Transfer orders can only be created from your current active branch."
        );
        navigate("/inventory/transfer-orders");
        return;
      }
      toast.info(
        `Prefilled ${prefilledState.prefilledItems.length} quarantined items for transfer.`
      );
    }
  }, [isEditMode, prefilledState, currentBranch?._id, navigate]);

  // Search & Batch Modal State
  const [searchQuery, setSearchQuery] = useState("");
  const searchBarRef = useRef(null);
  const submitButtonRef = useRef(null);

  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [selectedProductForBatches, setSelectedProductForBatches] =
    useState(null);

  // Fetch branches on mount
  useEffect(() => {
    if (getCompanyBranches) {
      getCompanyBranches().catch(() => {});
    }
  }, [getCompanyBranches]);

  // Load existing order if in edit mode
  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    const loadOrder = async () => {
      try {
        setLoadingOrder(true);
        const res = await transferOrderService.getTransferOrderById(id);
        const order = res?.data?.data || res?.data;
        if (!isMounted) return;

        if (!order) {
          toast.error("Transfer order not found");
          navigate("/inventory/transfer-orders");
          return;
        }

        if (
          order.status !== "DRAFT" &&
          order.status !== "IN_TRANSIT" &&
          order.status !== "PENDING"
        ) {
          toast.error(
            `Cannot edit a transfer order with status: ${order.status}`
          );
          navigate("/inventory/transfer-orders");
          return;
        }

        setExistingOrder(order);
        setIsScrapOrder(order.transferType === "SCRAP");
        setSelectedDestinationBranchId(
          order.destinationBranchId?._id || order.destinationBranchId || ""
        );
        setRemarks(order.remarks || "");
        if (order.packingDetails) {
          setPackingConfig(order.packingDetails);
        }

        const mappedItems = (order.items || []).map((item) => ({
          product: item.product?._id || item.product,
          productName: item.product?.name || "Product",
          pack: item.product?.pack || "",
          companyName:
            item.companyName ||
            item.product?.manufacturer?.name ||
            item.product?.manufacturer ||
            item.product?.marketer ||
            "",
          rack: item.rack || item.product?.rack || "",
          supplierName: item.supplierName || "",
          batch: item.batch?._id || item.batch,
          batchNo: item.batchNo,
          originalBatchNo: item.originalBatchNo || item.batchNo,
          scrapType:
            item.scrapType ||
            (order.transferType === "SCRAP" ? "EXPIRED" : "NONE"),
          isScrap:
            order.transferType === "SCRAP" ||
            (item.scrapType && item.scrapType !== "NONE"),
          transferQty: item.transferQty,
          availableQty: 99999,
        }));
        setItems(mappedItems);
      } catch (err) {
        console.error("Failed to load transfer order:", err);
        toast.error("Failed to load transfer order details");
        navigate("/inventory/transfer-orders");
      } finally {
        if (isMounted) setLoadingOrder(false);
      }
    };

    loadOrder();
    return () => {
      isMounted = false;
    };
  }, [id, navigate]);

  // Destination facilities: strictly EXCLUDE current active branch
  const destinationBranches = useMemo(() => {
    if (!branches || !Array.isArray(branches)) return [];
    return branches.filter(
      (b) => b._id !== sourceBranchId && b.status !== "inactive"
    );
  }, [branches, sourceBranchId]);

  const destinationBranchOptions = useMemo(() => {
    return destinationBranches.map((b) => ({
      value: b._id,
      label: b.type ? `${b.name} (${b.type})` : b.name,
      description: b.code ? `Code: ${b.code}` : undefined,
      icon: <Truck className="size-3.5 text-primary" />,
    }));
  }, [destinationBranches]);

  // Derived destination branch ID so it never equals the current source branch
  const destinationBranchId =
    selectedDestinationBranchId &&
    selectedDestinationBranchId !== sourceBranchId
      ? selectedDestinationBranchId
      : "";

  // If user switches active branch from top header while drafting new order, reset items & destination
  const prevBranchRef = useRef(currentBranch?._id);
  useEffect(() => {
    if (
      !isEditMode &&
      prevBranchRef.current &&
      prevBranchRef.current !== currentBranch?._id
    ) {
      setItems([]);
      setSelectedDestinationBranchId("");
      toast.info(
        "Active facility changed. Staged products were reset to match new facility."
      );
    }
    prevBranchRef.current = currentBranch?._id;
  }, [currentBranch?._id, isEditMode]);

  const destinationBranch = useMemo(() => {
    return destinationBranches.find((b) => b._id === destinationBranchId);
  }, [destinationBranches, destinationBranchId]);

  // Total metrics across ALL staged items
  const totalItemsCount = items.length;
  const totalUnitsCount = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.transferQty) || 0), 0);
  }, [items]);

  // Filtered + Sorted manifest rows (preserving _sourceIndex for accurate mutations)
  const displayedItems = useMemo(() => {
    const query = manifestFilter.trim().toLowerCase();

    const filtered = items
      .map((item, sourceIndex) => ({ ...item, _sourceIndex: sourceIndex }))
      .filter((item) => {
        if (query) {
          const haystack = [
            item.productName,
            item.batchNo,
            item.companyName,
            item.brand,
            item.rack,
            item.supplierName,
            item.subSupplierName,
            item.pack,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }

        if (conditionFilter !== "all") {
          if (conditionFilter === "low_stock") {
            if (isEditMode && item.availableQty >= 99999) return false;
            if ((Number(item.availableQty) || 0) > 10) return false;
          } else {
            const cond = resolveItemConditionKey(item, isScrapOrder);
            if (cond !== conditionFilter) return false;
          }
        }

        return true;
      });

    if (sortBy === "default") return filtered;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "name_asc":
          return compareTextEmptyLast(a.productName, b.productName, false);
        case "name_desc":
          return compareTextEmptyLast(a.productName, b.productName, true);
        case "company_asc":
          return (
            compareTextEmptyLast(
              a.companyName || a.brand,
              b.companyName || b.brand,
              false
            ) || compareTextEmptyLast(a.productName, b.productName, false)
          );
        case "supplier_asc":
          return (
            compareTextEmptyLast(
              a.supplierName || a.supplier?.businessName || a.supplier?.name,
              b.supplierName || b.supplier?.businessName || b.supplier?.name,
              false
            ) || compareTextEmptyLast(a.productName, b.productName, false)
          );
        case "rack_asc":
          return (
            compareTextEmptyLast(a.rack, b.rack, false) ||
            compareTextEmptyLast(a.productName, b.productName, false)
          );
        case "expiry_asc":
          return (
            parseExpiryTimestamp(a.expiry) - parseExpiryTimestamp(b.expiry) ||
            compareTextEmptyLast(a.productName, b.productName, false)
          );
        case "available_desc":
          return (Number(b.availableQty) || 0) - (Number(a.availableQty) || 0);
        case "available_asc":
          return (Number(a.availableQty) || 0) - (Number(b.availableQty) || 0);
        case "qty_desc":
          return (Number(b.transferQty) || 0) - (Number(a.transferQty) || 0);
        case "qty_asc":
          return (Number(a.transferQty) || 0) - (Number(b.transferQty) || 0);
        case "batch_asc":
          return compareTextEmptyLast(a.batchNo, b.batchNo, false);
        case "batch_desc":
          return compareTextEmptyLast(a.batchNo, b.batchNo, true);
        default:
          return 0;
      }
    });
  }, [items, manifestFilter, conditionFilter, sortBy, isScrapOrder, isEditMode]);

  const groupedSections = useMemo(() => {
    if (groupBy === "none") return [];
    return groupInventoryItems(displayedItems, groupBy);
  }, [displayedItems, groupBy]);

  const hasActiveManifestControls =
    Boolean(manifestFilter.trim()) ||
    conditionFilter !== "all" ||
    sortBy !== "default" ||
    groupBy !== "none";

  const handleResetManifestControls = useCallback(() => {
    setManifestFilter("");
    setConditionFilter("all");
    setSortBy("default");
    setGroupBy("none");
    setCollapsedGroups(new Set());
  }, []);

  const handleHeaderSort = useCallback((column) => {
    const cycles = {
      name: ["name_asc", "name_desc", "default"],
      batch: ["batch_asc", "batch_desc", "default"],
      available: ["available_desc", "available_asc", "default"],
      qty: ["qty_desc", "qty_asc", "default"],
    };
    const sequence = cycles[column] || ["default"];
    setSortBy((prev) => {
      const idx = sequence.indexOf(prev);
      return sequence[(idx + 1) % sequence.length];
    });
  }, []);

  const getHeaderSortDirection = (column) => {
    if (sortBy === `${column}_asc`) return "asc";
    if (sortBy === `${column}_desc`) return "desc";
    return null;
  };

  // Global POS typing shortcut: typing outside inputs focuses product search bar
  useEffect(() => {
    const handleGlobalTyping = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isBatchModalOpen || isClearConfirmOpen || isPackModalOpen) return;

      const activeEl = document.activeElement;
      const activeTag = activeEl?.tagName?.toLowerCase();
      if (
        activeTag === "input" ||
        activeTag === "textarea" ||
        activeTag === "select" ||
        activeEl?.closest?.('[role="listbox"]')
      ) {
        return;
      }

      if (e.key === "/" || (e.key && e.key.length === 1 && /\S/.test(e.key))) {
        if (e.key === "/") e.preventDefault();
        searchBarRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleGlobalTyping);
    return () => window.removeEventListener("keydown", handleGlobalTyping);
  }, [isBatchModalOpen, isClearConfirmOpen, isPackModalOpen]);

  const handleSelectWorkspaceProduct = async (prod, details) => {
    const p = details || prod;
    if (!sourceBranchId) {
      toast.error(
        "Active facility not detected. Please select a facility first."
      );
      setSearchQuery("");
      searchBarRef.current?.clear?.();
      return;
    }

    // Fetch batches for this product specifically from the source branch
    try {
      const prodId = p._id || p.id;
      const res =
        await workspaceProductService.getProductFacilityBatchesByQueryV2({
          page: 1,
          limit: 50,
          filters: {
            facility: sourceBranchId,
            inStockOnly: true,
            product: prodId,
          },
        });
      const fetchedBatches =
        res?.data?.data?.batches || res?.data?.batches || res?.data?.data || [];

      if (fetchedBatches.length === 0) {
        toast.error(
          `No stock available for "${p.name || p.displayName}" in ${
            currentBranch?.name || "current facility"
          }.`
        );
        setSearchQuery("");
        searchBarRef.current?.clear?.();
        return;
      }

      const resolvedCompany =
        p.displayManufacturer ||
        (typeof p.manufacturer === "object"
          ? p.manufacturer?.name
          : p.manufacturer) ||
        p.marketer ||
        p.brand ||
        "";

      // Ensure properties align with what the BatchSelectorModal expects and cache extra metadata
      const mappedBatches = fetchedBatches.map((b) => {
        const bId = String(b._id || b.id || b.batchNo || "");
        if (bId) {
          batchMetaByIdRef.current.set(bId, {
            companyName: resolvedCompany,
            rack: b.rack || p.rack || "",
            expiry: b.expiry || b.expiryDate || b.expDate || "",
            supplierId: b.supplierId || b.supplier?._id || null,
            supplierName:
              b.supplierName ||
              b.supplier?.businessName ||
              b.supplier?.name ||
              "",
            supplierGst: b.supplierGst || b.supplier?.gstNumber || "",
            subSupplierName:
              b.subSupplierName ||
              b.subSupplier?.businessName ||
              b.subSupplier?.name ||
              "",
          });
        }
        return {
          ...b,
          productId: prodId,
          productName: p.name || p.displayName,
          stock: b.qty || b.stock,
        };
      });

      setSelectedProductForBatches({ ...p, facilityBatches: mappedBatches });
      setIsBatchModalOpen(true);
      setSearchQuery("");
      searchBarRef.current?.clear?.();
    } catch (err) {
      console.error(err);
      toast.error("Failed to load batches for the selected product.");
    }
  };

  const handleConfirmAddBatchToCart = (itemsToAdd) => {
    const list = Array.isArray(itemsToAdd) ? itemsToAdd : [itemsToAdd];
    if (list.length === 0) return;

    setItems((prev) => {
      const updatedItems = [...prev];
      list.forEach((item) => {
        if (updatedItems.find((i) => i.batch === item.batchId)) {
          toast.error(
            `Batch ${item.batch || item.batchNo} is already in the transfer list`
          );
          return;
        }
        const meta = batchMetaByIdRef.current.get(String(item.batchId || "")) || {};
        updatedItems.push({
          product: item.productId,
          productName: item.name || item.productName || "Unknown Product",
          pack: item.pack || "",
          companyName:
            meta.companyName ||
            (item.brand && item.brand !== "Pharma" ? item.brand : ""),
          brand: item.brand || meta.companyName || "",
          rack: item.rack || meta.rack || "",
          expiry: item.expiry || item.expDate || meta.expiry || "",
          supplierId: meta.supplierId || null,
          supplierName: meta.supplierName || "",
          supplierGst: meta.supplierGst || "",
          subSupplierName: meta.subSupplierName || "",
          batch: item.batchId,
          batchNo: item.batch || item.batchNo,
          availableQty: item.stock || item.qty || 0,
          transferQty: item.qty || 1,
        });
      });
      return updatedItems;
    });
  };

  const handleRemoveItem = useCallback((sourceIndex) => {
    setItems((prev) => prev.filter((_, i) => i !== sourceIndex));
  }, []);

  const handleConfirmClearAll = useCallback(() => {
    setItems([]);
    setIsClearConfirmOpen(false);
    setTimeout(() => searchBarRef.current?.focus(), 60);
  }, []);

  const handleQtyChange = useCallback((sourceIndex, rawVal) => {
    setItems((prev) => {
      const next = [...prev];
      const current = next[sourceIndex];
      if (!current) return prev;

      if (rawVal === "") {
        next[sourceIndex] = { ...current, transferQty: "" };
        return next;
      }

      const parsed = parseInt(rawVal, 10);
      if (Number.isNaN(parsed)) return prev;

      const clamped = Math.max(0, parsed);
      if (current.availableQty && clamped > current.availableQty) {
        toast.error(
          `Transfer quantity cannot exceed available stock (${current.availableQty})`
        );
        next[sourceIndex] = { ...current, transferQty: current.availableQty };
      } else {
        next[sourceIndex] = { ...current, transferQty: clamped };
      }
      return next;
    });
  }, []);

  const handleQtyBlur = useCallback((sourceIndex) => {
    setItems((prev) => {
      const next = [...prev];
      const current = next[sourceIndex];
      if (!current) return prev;

      const num = parseInt(current.transferQty, 10);
      if (Number.isNaN(num) || num < 1) {
        next[sourceIndex] = { ...current, transferQty: 1 };
      } else if (current.availableQty && num > current.availableQty) {
        next[sourceIndex] = { ...current, transferQty: current.availableQty };
      }
      return next;
    });
  }, []);

  const handleAdjustQty = useCallback((sourceIndex, delta) => {
    setItems((prev) => {
      const next = [...prev];
      const current = next[sourceIndex];
      if (!current) return prev;

      const base = Number(current.transferQty) || 1;
      const maxQty = current.availableQty || 99999;
      const target = Math.max(1, Math.min(maxQty, base + delta));
      next[sourceIndex] = { ...current, transferQty: target };
      return next;
    });
  }, []);

  const handleDispatchOrder = async (modalPackingConfig = null, targetStatus = null) => {
    const activePacking = modalPackingConfig || packingConfig;
    if (!sourceBranchId) {
      return toast.error(
        "Active facility not identified. Please refresh or select a facility."
      );
    }
    if (
      !isEditMode &&
      currentBranch?._id &&
      String(sourceBranchId) !== String(currentBranch._id)
    ) {
      return toast.error(
        "Transfer orders can only be dispatched from your current active branch."
      );
    }
    if (!destinationBranchId) {
      return toast.error("Please select a destination facility.");
    }
    if (sourceBranchId === destinationBranchId) {
      return toast.error("Source and destination facility cannot be the same.");
    }
    if (items.length === 0) {
      return toast.error("Add at least one product batch to transfer.");
    }

    if (items.some((i) => !i.transferQty || Number(i.transferQty) <= 0)) {
      return toast.error("All item quantities must be greater than 0.");
    }

    const isDraftOrder = existingOrder?.status === "DRAFT";
    const resolvedStatus =
      targetStatus || (isEditMode && isDraftOrder ? "IN_TRANSIT" : undefined);

    try {
      setSubmitting(true);
      const resolvedPackingDetails = buildTransferPackingPayload({
        items,
        packingMode: activePacking?.packingMode || "GROUPED",
        groupBy: activePacking?.groupBy || resolveSafePackGroupBy(groupBy),
        boxCount: activePacking?.boxCount || 1,
        includeMasterLabel:
          activePacking?.includeMasterLabel !== undefined
            ? activePacking.includeMasterLabel
            : true,
        courierName: activePacking?.courierName || "",
        packageNotes: activePacking?.packageNotes ?? remarks.trim(),
      });

      const payload = {
        destinationBranchId,
        transferType: isScrapOrder ? "SCRAP" : "STANDARD",
        remarks: remarks.trim(),
        packingDetails: resolvedPackingDetails,
        ...(resolvedStatus ? { status: resolvedStatus } : {}),
        items: items.map((i) => ({
          product: i.product,
          batch: i.batch,
          batchNo: i.batchNo,
          originalBatchNo: i.originalBatchNo || i.batchNo,
          scrapType: i.scrapType || (isScrapOrder ? "EXPIRED" : "NONE"),
          transferQty: Number(i.transferQty),
          supplierName:
            i.supplierName ||
            i.supplier?.businessName ||
            i.supplier?.name ||
            "",
          companyName: i.companyName || i.brand || "",
          rack: i.rack || "",
        })),
      };

      if (isEditMode) {
        await transferOrderService.updateTransferOrder(id, payload);
        toast.success(
          resolvedStatus === "DRAFT"
            ? "Draft transfer order saved!"
            : isDraftOrder
            ? "Draft transfer order dispatched!"
            : "Transfer order updated successfully!"
        );
      } else {
        await transferOrderService.createTransferOrder({
          companyId: currentCompany?._id,
          branchId: sourceBranchId,
          sourceBranchId,
          ...payload,
        });
        toast.success(
          resolvedStatus === "DRAFT"
            ? "Transfer order saved as draft!"
            : isScrapOrder
            ? "Quarantined scrap transfer order dispatched successfully!"
            : "Transfer order created successfully!"
        );
      }

      setIsPackModalOpen(false);
      navigate("/inventory/transfer-orders");
    } catch (error) {
      console.error(error);
      toast.error(
        error.response?.data?.message ||
          (isEditMode
            ? "Failed to update transfer order"
            : "Failed to create transfer order")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingOrder) {
    return (
      <section className="w-full lg:h-full bg-surface rounded-2xl border border-border shadow-2xs flex flex-col items-center justify-center gap-3 text-text-muted font-sans min-h-[420px]">
        <RefreshCw className="size-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading transfer order details...</p>
      </section>
    );
  }

  const isEditingDraft = existingOrder?.status === "DRAFT";
  const packCtaLabel = items.length === 0
    ? "Add batches to proceed"
    : `Pack & Generate Labels · ${totalUnitsCount} Units`;

  const dispatchActionLabel = submitting
    ? isEditingDraft
      ? "Dispatching Transfer..."
      : isEditMode
      ? "Updating Transfer Order..."
      : isScrapOrder
      ? "Dispatching Scrap Transfer..."
      : "Dispatching Transfer Order..."
    : isEditingDraft
    ? `Dispatch Transfer Order · ${totalUnitsCount} Units`
    : isEditMode
    ? `Save Changes · ${totalUnitsCount} Units`
    : isScrapOrder
    ? `Dispatch Scrap Transfer · ${totalUnitsCount} Units`
    : `Dispatch Transfer Order · ${totalUnitsCount} Units`;

  const renderManifestRow = (item, displayIndex) => {
    const sourceIndex = item._sourceIndex;
    const quarantineBadge = isScrapOrder ? getQuarantineBadgeConfig(item) : null;
    const hasKnownStock =
      item.availableQty !== undefined &&
      item.availableQty !== null &&
      !(isEditMode && item.availableQty >= 99999);
    const numericQty = Number(item.transferQty) || 0;
    const maxAllowed = item.availableQty || 99999;
    const companyLabel =
      item.companyName && item.companyName !== "—" && item.companyName !== "N/A"
        ? item.companyName
        : item.brand && item.brand !== "—" && item.brand !== "N/A"
        ? item.brand
        : "";
    const supplierLabel =
      item.supplierName ||
      item.supplier?.businessName ||
      item.supplier?.name ||
      "";
    const subSupplierLabel =
      item.subSupplierName &&
      item.subSupplierName.trim().toLowerCase() !==
        supplierLabel.trim().toLowerCase()
        ? item.subSupplierName
        : "";

    return (
      <UITableRow
        key={`${item.batch}-${sourceIndex}`}
        className="hover:bg-surface-hover/60 transition-colors border-b border-border/40 group"
      >
        <UITableCell className="py-2 px-2.5 text-center text-text-muted font-mono text-[11px]">
          {displayIndex + 1}
        </UITableCell>

        <UITableCell className="py-2 px-2.5">
          <div
            className="font-bold text-text text-xs leading-tight truncate max-w-[260px]"
            title={item.productName}
          >
            {item.productName}
          </div>
          <div className="text-[10.5px] text-text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
            {item.pack && <span>{item.pack}</span>}
            {companyLabel && (
              <span>
                {item.pack ? "· " : ""}
                {companyLabel}
              </span>
            )}
            {supplierLabel && (
              <span className="text-primary font-medium">
                {item.pack || companyLabel ? "· " : ""}
                {supplierLabel}
                {subSupplierLabel ? ` (${subSupplierLabel})` : ""}
              </span>
            )}
            {item.expiry && (
              <span>
                {item.pack || companyLabel || supplierLabel ? "· " : ""}Exp:{" "}
                {item.expiry}
              </span>
            )}
            {item.rack && (
              <span className="font-mono">· Rack {item.rack}</span>
            )}
            {!item.pack &&
              !companyLabel &&
              !supplierLabel &&
              !item.expiry &&
              !item.rack && (
                <span>
                  Batch ID:{" "}
                  <span className="font-mono">
                    {item.batch?.slice(-6) || "-"}
                  </span>
                </span>
              )}
          </div>
        </UITableCell>

        <UITableCell className="py-2 px-2.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-surface-alt border border-border text-text">
            {item.batchNo}
          </span>
        </UITableCell>

        {isScrapOrder && (
          <UITableCell className="py-2 px-2.5">
            <UIBadge variant="soft" color={quarantineBadge.color} size="xs">
              {quarantineBadge.label}
            </UIBadge>
          </UITableCell>
        )}

        <UITableCell className="py-2 px-2.5 text-right font-mono tabular-nums">
          {hasKnownStock ? (
            <span className="text-xs font-semibold text-text">
              {item.availableQty}{" "}
              <span className="text-[10px] font-sans text-text-muted font-normal">
                units
              </span>
            </span>
          ) : (
            <span className="text-xs text-text-muted">—</span>
          )}
        </UITableCell>

        <UITableCell className="py-2 px-2.5 text-center">
          <div className="inline-flex items-center justify-center gap-1.5">
            <div className="inline-flex items-center gap-0.5 bg-surface-alt rounded-lg border border-border p-0.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={() => handleAdjustQty(sourceIndex, -1)}
                disabled={numericQty <= 1}
                aria-label={`Decrease quantity for ${item.productName}`}
                className="size-6 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <Minus className="size-3" />
              </button>
              <input
                type="number"
                min="1"
                max={maxAllowed}
                value={item.transferQty}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleQtyChange(sourceIndex, e.target.value)}
                onBlur={() => handleQtyBlur(sourceIndex)}
                aria-label={`Transfer quantity for ${item.productName}`}
                className="w-12 text-center bg-transparent border-0 font-mono font-bold text-xs text-text outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => handleAdjustQty(sourceIndex, 1)}
                disabled={hasKnownStock && numericQty >= maxAllowed}
                aria-label={`Increase quantity for ${item.productName}`}
                className="size-6 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <Plus className="size-3" />
              </button>
            </div>

            {hasKnownStock && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() =>
                  handleQtyChange(sourceIndex, String(item.availableQty))
                }
                title="Set to maximum available stock"
                className="px-1.5 py-1 text-[10px] font-bold text-primary hover:bg-primary/10 rounded-md transition-colors cursor-pointer"
              >
                MAX
              </button>
            )}
          </div>
        </UITableCell>

        <UITableCell className="py-2 px-2 text-center">
          <button
            type="button"
            onClick={() => handleRemoveItem(sourceIndex)}
            aria-label={`Remove ${item.productName}`}
            title="Remove batch"
            className="size-7 inline-flex items-center justify-center rounded-lg text-text-muted hover:text-error hover:bg-error-soft/30 transition-colors cursor-pointer opacity-75 group-hover:opacity-100"
          >
            <Trash2 className="size-3.5" />
          </button>
        </UITableCell>
      </UITableRow>
    );
  };

  return (
    <section
      data-custom-typing="true"
      className="w-full lg:h-full lg:max-h-full bg-surface rounded-2xl border border-border shadow-2xs flex flex-col font-sans lg:overflow-hidden"
    >
      {/* ── 1. POS TERMINAL HEADER BAR ────────────────────────────────────── */}
      <div className="shrink-0 px-4 py-2.5 border-b border-border bg-surface-alt/40 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <UIIconButton
            icon={<ArrowLeft className="size-4" />}
            variant="outline"
            size="sm"
            aria-label="Back to Transfer Orders"
            onClick={() => navigate("/inventory/transfer-orders")}
            disabled={submitting}
          />
          <div
            className={cn(
              "size-9 rounded-xl flex items-center justify-center shrink-0 border shadow-2xs",
              isScrapOrder
                ? "bg-error/10 text-error border-error/20"
                : "bg-primary/10 text-primary border-primary/20"
            )}
          >
            {isScrapOrder ? (
              <Trash2 className="size-4.5" />
            ) : (
              <ArrowLeftRight className="size-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm font-extrabold text-text tracking-tight leading-tight">
                {isEditMode
                  ? `Edit Transfer · ${existingOrder?.transferNo || "..."}`
                  : isScrapOrder
                  ? "Scrap Transfer Terminal"
                  : "Stock Transfer Terminal"}
              </h1>
              <UIBadge
                variant="soft"
                color={isScrapOrder ? "error" : isEditingDraft ? "info" : "primary"}
                size="xs"
              >
                {isScrapOrder
                  ? "Quarantined Scrap"
                  : isEditingDraft
                  ? "Draft"
                  : isEditMode
                  ? "Edit Mode"
                  : "Inter-Facility"}
              </UIBadge>
              <span className="rounded-full bg-surface border border-border px-2 py-0.5 text-[10.5px] font-mono font-bold text-text-muted tabular-nums">
                {totalItemsCount} {totalItemsCount === 1 ? "Batch" : "Batches"} ·{" "}
                {totalUnitsCount} Units
              </span>
            </div>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">
              {isEditMode
                ? "Modify destination branch, remarks, or staged batch quantities"
                : isScrapOrder
                ? "Dispatch damaged or expired inventory directly to target facility scrap bin"
                : "Scan or search medicines to stage batches and dispatch inter-branch stock"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-surface border border-border text-xs text-text-muted shadow-2xs">
            <span className="size-1.5 rounded-full bg-primary animate-pulse" />
            <span>
              Origin:{" "}
              <strong className="text-text font-semibold">
                {originBranchObj?.name || "Active Facility"}
              </strong>
            </span>
          </div>

          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsPackModalOpen(true)}
            disabled={items.length === 0 || submitting}
            startIcon={<Package className="size-3.5 text-primary" />}
            className="text-xs font-semibold"
          >
            Pack & Labels
          </UIButton>

          {items.length > 0 && (
            <UIButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsClearConfirmOpen(true)}
              disabled={submitting}
              className="text-error hover:bg-error-soft/30 gap-1 text-xs"
              startIcon={<Trash2 className="size-3.5" />}
            >
              Clear
            </UIButton>
          )}
        </div>
      </div>

      {/* ── 2. TWO-PANE POS BODY ──────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 lg:overflow-hidden">
        {/* ── LEFT WORKSPACE: Route Strip + Search + Filter/Sort/Group + Manifest ── */}
        <div className="flex-1 flex flex-col min-h-0 lg:overflow-hidden">
          {/* Compact Route Transfer Strip */}
          <div className="relative z-30 shrink-0 px-4 py-2.5 border-b border-border bg-surface">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Locked Origin Facility Chip */}
              <div className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-surface-alt/70 border border-border">
                <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary">
                  <Building2 className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">
                      Origin
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9.5px] font-bold uppercase bg-primary-soft text-primary border border-primary/20">
                      <Lock className="size-2.5" />
                      Active Branch
                    </span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-xs text-text truncate">
                      {originBranchObj?.name || "Active Facility"}
                    </span>
                    {(originBranchObj?.branchCode || originBranchObj?.code) && (
                      <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-surface border border-border text-text-muted shrink-0">
                        {originBranchObj.branchCode || originBranchObj.code}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Directional Arrow */}
              <div
                aria-hidden="true"
                className="hidden sm:flex size-7 rounded-full bg-primary/10 text-primary border border-primary/20 items-center justify-center shrink-0"
              >
                <ArrowRight className="size-3.5" />
              </div>

              {/* Target Destination Branch Selector */}
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="destinationBranchSelect"
                  className="text-[10px] font-bold text-primary uppercase tracking-wider block mb-1"
                >
                  Destination Facility *
                </label>
                {destinationBranches.length > 0 ? (
                  <UISelect
                    id="destinationBranchSelect"
                    value={destinationBranchId}
                    onChange={(val) => {
                      setSelectedDestinationBranchId(val);
                      if (val) {
                        setTimeout(() => searchBarRef.current?.focus(), 60);
                      }
                    }}
                    options={destinationBranchOptions}
                    placeholder="Select target branch..."
                    isSearchable={destinationBranches.length > 4}
                    searchPlaceholder="Filter branches..."
                    size="sm"
                  />
                ) : (
                  <div className="h-8.5 px-2.5 rounded-lg bg-warning-soft border border-warning/25 text-xs text-warning flex items-center gap-2">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span className="truncate">
                      No other active facilities available to receive stock.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Compact Quarantined Scrap Notice Strip */}
          {isScrapOrder && (
            <div className="shrink-0 px-4 py-2 border-b border-warning/25 bg-warning-soft/60 text-xs text-warning flex items-center gap-2.5">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <p className="leading-snug text-text">
                <strong className="text-warning font-bold">
                  Quarantined Scrap Mode:
                </strong>{" "}
                Items route strictly to the destination branch&apos;s{" "}
                <strong>scrap bin</strong> and remain isolated from sellable
                inventory.
              </p>
            </div>
          )}

          {/* Spotlight Product Search Bar */}
          <div
            className="relative z-20 shrink-0 px-4 py-2 border-b border-border bg-surface-alt/30 flex items-center justify-between gap-4"
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.defaultPrevented &&
                event.target === searchBarRef.current?.input
              ) {
                event.preventDefault();
                submitButtonRef.current?.focus();
              }
            }}
          >
            <div className="flex-1 max-w-[580px]">
              <WorkspaceProductSearchBar
                ref={searchBarRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onSelectProduct={handleSelectWorkspaceProduct}
                branchId={sourceBranchId || null}
                showDetailsPreview
                showQuickCreateAction={false}
                placeholder={`Scan barcode or search medicine / SKU at ${
                  currentBranch?.name || "origin facility"
                }...`}
                size="md"
              />
            </div>

            <div className="hidden xl:flex items-center gap-2 text-[11px] text-text-muted shrink-0">
              <span>
                <kbd className="px-1 py-0.5 rounded bg-surface border border-border font-mono text-[10px]">
                  /
                </kbd>{" "}
                Search
              </span>
              <span>•</span>
              <span>Enter: Next qty</span>
              <span>•</span>
              <span>←: Prev qty</span>
            </div>
          </div>

          {/* ── MANIFEST FILTER, SORT & GROUP BY TOOLBAR ──────────────────── */}
          <div className="relative z-15 shrink-0 px-4 py-2 border-b border-border bg-surface-alt/20 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
              <div className="w-full sm:w-56 md:w-64">
                <UIInput
                  type="text"
                  size="sm"
                  value={manifestFilter}
                  onChange={(e) => setManifestFilter(e.target.value)}
                  onClear={() => setManifestFilter("")}
                  isClearable
                  startIcon={<Search className="size-3.5 text-text-muted" />}
                  placeholder="Filter staged (name, batch, rack)..."
                  aria-label="Filter staged manifest items"
                />
              </div>

              <div className="w-44">
                <UISelect
                  size="sm"
                  value={conditionFilter}
                  onChange={(val) => setConditionFilter(val || "all")}
                  options={FILTER_OPTIONS}
                  aria-label="Filter batches by condition or stock"
                />
              </div>

              <div className="w-48">
                <UISelect
                  size="sm"
                  value={sortBy}
                  onChange={(val) => setSortBy(val || "default")}
                  options={SORT_OPTIONS}
                  aria-label="Sort staged manifest items"
                />
              </div>

              <GroupByDropdown
                value={groupBy}
                onChange={(val) => {
                  setGroupBy(val);
                  setCollapsedGroups(new Set());
                }}
                options={TRANSFER_GROUP_BY_OPTIONS}
                size="sm"
                className="w-48"
              />

              {hasActiveManifestControls && (
                <UIButton
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleResetManifestControls}
                  startIcon={<RotateCcw className="size-3" />}
                  className="text-text-muted hover:text-text"
                >
                  Reset
                </UIButton>
              )}
            </div>

            {items.length > 0 && (
              <span className="text-[11px] font-mono text-text-muted shrink-0">
                Showing{" "}
                <strong className="text-text">{displayedItems.length}</strong> of{" "}
                <strong className="text-text">{items.length}</strong>
              </span>
            )}
          </div>

          {/* ── SCROLLABLE POS MANIFEST TABLE ─────────────────────────────── */}
          <div
            className="flex-1 overflow-y-auto overflow-x-auto min-h-0"
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "ArrowLeft") return;

              const fields = Array.from(
                event.currentTarget.querySelectorAll("input")
              ).filter((field) => !field.disabled && field.tabIndex !== -1);
              const currentIndex = fields.indexOf(event.target);
              if (currentIndex === -1) return;

              const nextIndex =
                currentIndex + (event.key === "Enter" ? 1 : -1);
              const nextField = fields[nextIndex];
              if (nextField) {
                event.preventDefault();
                nextField.focus();
                nextField.select?.();
              } else if (
                event.key === "Enter" &&
                currentIndex === fields.length - 1
              ) {
                event.preventDefault();
                searchBarRef.current?.focus();
              }
            }}
          >
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full py-14 gap-4">
                <div className="size-16 rounded-2xl bg-surface-alt flex items-center justify-center border border-border">
                  <Barcode className="size-8 text-text-muted opacity-40" />
                </div>
                <div className="text-center space-y-1 max-w-sm px-4">
                  <p className="text-sm font-bold text-text-muted">
                    Transfer terminal is empty
                  </p>
                  <p className="text-xs text-text-muted/75">
                    Select a destination facility above and press{" "}
                    <kbd className="px-1 py-0.5 rounded bg-surface-alt border border-border font-mono text-[10px]">
                      /
                    </kbd>{" "}
                    or scan medicines available at{" "}
                    <strong className="text-text">
                      {currentBranch?.name || "this branch"}
                    </strong>{" "}
                    to stage batches.
                  </p>
                </div>
              </div>
            ) : displayedItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full py-14 gap-3 px-4 text-center">
                <div className="size-12 rounded-2xl bg-surface-alt flex items-center justify-center border border-border text-text-muted">
                  <Search className="size-5 opacity-60" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <p className="text-sm font-bold text-text">
                    No staged batches match your filter
                  </p>
                  <p className="text-xs text-text-muted">
                    {items.length} staged{" "}
                    {items.length === 1 ? "batch is" : "batches are"} hidden by
                    the current search or condition filter.
                  </p>
                </div>
                <UIButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetManifestControls}
                  startIcon={<RotateCcw className="size-3.5" />}
                >
                  Reset Filters
                </UIButton>
              </div>
            ) : (
              <UITable containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent">
                <UITableHeader className="sticky top-0 z-10 bg-surface-alt/95 backdrop-blur-xs shadow-2xs">
                  <UITableRow className="border-b border-border/80 text-[10px] font-bold text-text-muted uppercase tracking-wider select-none whitespace-nowrap">
                    <UITableHead className="py-2 px-2.5 text-center w-10">
                      #
                    </UITableHead>
                    <UITableHead
                      sortable
                      sortDirection={getHeaderSortDirection("name")}
                      onSort={() => handleHeaderSort("name")}
                      className="py-2 px-2.5 min-w-[200px]"
                    >
                      Medicine & Meta
                    </UITableHead>
                    <UITableHead
                      sortable
                      sortDirection={getHeaderSortDirection("batch")}
                      onSort={() => handleHeaderSort("batch")}
                      className="py-2 px-2.5 font-mono min-w-[130px]"
                    >
                      Batch No
                    </UITableHead>
                    {isScrapOrder && (
                      <UITableHead className="py-2 px-2.5 min-w-[130px]">
                        Quarantine
                      </UITableHead>
                    )}
                    <UITableHead
                      sortable
                      align="right"
                      sortDirection={getHeaderSortDirection("available")}
                      onSort={() => handleHeaderSort("available")}
                      className="py-2 px-2.5 w-28"
                    >
                      Available
                    </UITableHead>
                    <UITableHead
                      sortable
                      align="center"
                      sortDirection={getHeaderSortDirection("qty")}
                      onSort={() => handleHeaderSort("qty")}
                      className="py-2 px-2.5 w-44"
                    >
                      Transfer Qty
                    </UITableHead>
                    <UITableHead className="py-2 px-2 text-center w-12" />
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {groupBy === "none"
                    ? displayedItems.map((item, idx) =>
                        renderManifestRow(item, idx)
                      )
                    : groupedSections.map((group) => {
                        const isCollapsed = collapsedGroups.has(group.key);
                        return (
                          <Fragment key={group.key}>
                            <UITableRow className="bg-surface-alt/80 hover:bg-surface-alt border-y border-border sticky top-10 z-10">
                              <UITableCell
                                colSpan={isScrapOrder ? 7 : 6}
                                className="py-1.5 px-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCollapsedGroups((prev) => {
                                        const next = new Set(prev);
                                        if (next.has(group.key))
                                          next.delete(group.key);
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
                                  <span className="text-[10.5px] font-mono font-medium text-text-muted bg-surface px-2 py-0.5 rounded-full border border-border shrink-0">
                                    {group.itemCount}{" "}
                                    {group.itemCount === 1 ? "batch" : "batches"}{" "}
                                    · {group.totalQty} units
                                  </span>
                                </div>
                              </UITableCell>
                            </UITableRow>
                            {!isCollapsed &&
                              group.items.map((item, idx) =>
                                renderManifestRow(item, idx)
                              )}
                          </Fragment>
                        );
                      })}
                </UITableBody>
              </UITable>
            )}
          </div>

          {/* Compact Bottom Compliance Strip */}
          <div className="shrink-0 px-4 py-2 border-t border-border bg-surface-alt/30 flex items-center justify-between gap-3 flex-wrap text-[11px] text-text-muted">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-success shrink-0" />
              <span>
                {isEditMode
                  ? "Item updates automatically reconcile source facility stock deltas."
                  : "Origin stock is deducted and moved to In-Transit immediately on dispatch."}
              </span>
            </div>
            <span className="hidden sm:inline font-mono text-[10.5px]">
              ⌘K / /: Focus Search
            </span>
          </div>
        </div>

        {/* ── RIGHT DOCKED DISPATCH & SUMMARY RAIL (320px) ────────────────── */}
        <div className="w-full lg:w-[320px] shrink-0 lg:h-full lg:max-h-full flex flex-col border-t lg:border-t-0 lg:border-l border-border bg-surface lg:overflow-hidden">
          {/* Route Summary Header */}
          <div className="px-4 pt-3.5 pb-3 border-b border-border/70 shrink-0 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                Dispatch Route
              </span>
              <UIBadge
                variant="soft"
                color={isScrapOrder ? "error" : "primary"}
                size="xs"
              >
                {isScrapOrder ? "SCRAP" : isEditMode ? "EDIT" : "STANDARD"}
              </UIBadge>
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border p-2.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-text-muted shrink-0">
                  From
                </span>
                <span className="font-bold text-text truncate text-right">
                  {currentBranch?.name || "Active Facility"}
                </span>
              </div>
              <div className="border-t border-border/60" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-text-muted shrink-0 flex items-center gap-1">
                  <ArrowUpRight className="size-3 text-primary" />
                  To
                </span>
                <span
                  className={cn(
                    "truncate text-right font-bold",
                    destinationBranch
                      ? "text-primary"
                      : "text-warning italic font-medium"
                  )}
                >
                  {destinationBranch
                    ? destinationBranch.name
                    : "Not selected"}
                </span>
              </div>
            </div>
          </div>

          {/* Scrollable Summary, Manifest Preview & Remarks */}
          <div className="flex-1 overflow-y-auto min-h-0 px-4 py-3 space-y-3">
            {/* Highlight Metric Box */}
            <div className="bg-primary/8 rounded-xl border border-primary/15 p-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary/75">
                  Total Units to Dispatch
                </p>
                <p className="text-2xl font-black text-text tabular-nums font-mono leading-none mt-1">
                  {totalUnitsCount}
                </p>
                <p className="text-[11px] text-text-muted font-mono mt-1">
                  {totalItemsCount} unique{" "}
                  {totalItemsCount === 1 ? "batch" : "batches"}
                </p>
              </div>
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Boxes className="size-5 text-primary" />
              </div>
            </div>

            {/* Staged Batches Quick Preview */}
            {items.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Staged Manifest
                </p>
                <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-surface-alt/30 px-2.5 py-1 max-h-40 overflow-y-auto">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.batch}-preview-${idx}`}
                      className="flex items-center justify-between text-[11px] py-1.5 gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-text block truncate">
                          {item.productName}
                        </span>
                        <span className="font-mono text-[10px] text-text-muted block truncate">
                          {item.batchNo}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-primary tabular-nums shrink-0">
                        ×{item.transferQty || 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Transfer Remarks */}
            <div className="space-y-1.5">
              <label
                htmlFor="transferRemarks"
                className="text-[10px] font-bold uppercase tracking-wider text-text-muted block"
              >
                Transfer Remarks & Notes
              </label>
              <textarea
                id="transferRemarks"
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g., Stock rebalancing, urgent replenishment, carton/courier ref..."
                className="w-full px-3 py-2 text-xs bg-surface-alt/50 border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition resize-none text-text placeholder:text-text-muted/65"
              />
            </div>
          </div>

          {/* Permanent Bottom Save Draft + Pack & Labels CTA */}
          <div className="p-3 border-t border-border/70 bg-surface shrink-0 space-y-2">
            {(!isEditMode || isEditingDraft) && (
              <UIButton
                type="button"
                variant="outline"
                size="md"
                fullWidth
                onClick={() => handleDispatchOrder(packingConfig, "DRAFT")}
                disabled={submitting || items.length === 0 || !destinationBranchId}
                className="font-bold"
              >
                {submitting ? "Saving Draft..." : isEditingDraft ? "Save Draft Changes" : "Save as Draft"}
              </UIButton>
            )}
            <UIButton
              ref={submitButtonRef}
              type="button"
              variant={isScrapOrder ? "danger" : "primary"}
              size="lg"
              fullWidth
              onClick={() => setIsPackModalOpen(true)}
              disabled={submitting || items.length === 0}
              startIcon={<Package className="size-4" />}
              className="font-bold shadow-xs"
            >
              {packCtaLabel}
            </UIButton>
          </div>
        </div>
      </div>

      {/* Batch Selection Modal (Reused from Sales POS) */}
      <WorkspaceProductBatchSelectorModal
        open={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        product={selectedProductForBatches}
        billingMode="B2B"
        branchName={originBranchObj?.name || "Current Facility"}
        onConfirmAddToCart={handleConfirmAddBatchToCart}
      />

      {/* Pack Boxes & Generate Labels Modal */}
      <TransferPackLabelModal
        isOpen={isPackModalOpen}
        onClose={() => setIsPackModalOpen(false)}
        items={items}
        activeGroupBy={groupBy}
        originBranch={originBranchObj}
        originCompany={currentCompany}
        destinationBranch={destinationBranch}
        transferNo={existingOrder?.transferNo || ""}
        isScrapOrder={isScrapOrder}
        remarks={remarks}
        initialPackingDetails={packingConfig}
        onPackingChange={setPackingConfig}
        onDispatch={(activePacking) =>
          handleDispatchOrder(activePacking, isEditingDraft ? "IN_TRANSIT" : null)
        }
        isSubmitting={submitting}
        dispatchLabel={dispatchActionLabel}
        canDispatch={Boolean(destinationBranchId && items.length > 0)}
      />

      {/* Clear All Confirmation Dialog */}
      <UIConfirmDialog
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        onConfirm={handleConfirmClearAll}
        intent="danger"
        title="Clear Staged Transfer Batches?"
        description="All staged products and entered transfer quantities will be removed from this terminal."
        confirmText="Clear List"
        cancelText="Keep Items"
        itemName={`${totalItemsCount} ${
          totalItemsCount === 1 ? "Batch" : "Batches"
        } (${totalUnitsCount} Units)`}
        itemDetails={
          destinationBranch
            ? `Destination: ${destinationBranch.name}`
            : `Origin: ${currentBranch?.name || "Active Facility"}`
        }
      />
    </section>
  );
};

export default CreateTransferOrderPage;
