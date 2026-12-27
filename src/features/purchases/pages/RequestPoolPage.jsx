// src/features/purchases/pages/RequestPoolPage.jsx

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Plus,
  Send,
  FilePlus2,
  Trash2,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Link2,
  ListTodo,
  PackageCheck,
  ChevronDown,
  ChevronRight,
  Truck,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UICheckbox,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIInfiniteScroll,
  UITableScrollArea,
  PermissionGate,
} from "@/components/ui";
import { BranchFilterSelect, BranchBadge } from "@/components/shared";
import { GroupByDropdown } from "@/components/common/GroupByDropdown";
import { useBranchFilter } from "@/hooks";
import useBranch from "@/features/branch/hooks/useBranch";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import purchaseBillService from "../services/purchaseBillService";
import { AddRequestPoolModal } from "../components/AddRequestPoolModal";
import { CreateTransferFromPoolModal } from "../components/CreateTransferFromPoolModal";

const PAGE_LIMIT = 40;

const STATUS_OPTIONS = [
  { label: "Open Requests", value: "OPEN" },
  { label: "All Statuses", value: "ALL" },
  { label: "Draft PO Created", value: "PO_DRAFTED" },
  { label: "Sent to Supplier Panel", value: "SENT" },
  { label: "Transfer Created", value: "TRANSFER_CREATED" },
  { label: "Cancelled", value: "CANCELLED" },
];

const PRIORITY_OPTIONS = [
  { label: "All Priorities", value: "ALL" },
  { label: "Urgent Only", value: "URGENT" },
  { label: "Normal", value: "NORMAL" },
];

const SOURCE_OPTIONS = [
  { label: "All Sources", value: "ALL" },
  { label: "Manual Request", value: "MANUAL" },
  { label: "Low Stock", value: "LOW_STOCK" },
  { label: "POS Shortage", value: "POS" },
];

const REQUEST_GROUP_BY_OPTIONS = [
  { label: "Group By: None", value: "none" },
  { label: "Group By: Supplier", value: "supplier" },
  { label: "Group By: Priority", value: "priority" },
  { label: "Group By: Status", value: "status" },
  { label: "Group By: Source", value: "source" },
  { label: "Group By: Branch", value: "branch" },
];

const STATUS_BADGE_MAP = {
  OPEN: { label: "Open", color: "warning" },
  PO_DRAFTED: { label: "Draft PO", color: "info" },
  SENT: { label: "Sent to Panel", color: "success" },
  TRANSFER_CREATED: { label: "Transfer Created", color: "primary" },
  CANCELLED: { label: "Cancelled", color: "error" },
};

const SOURCE_LABELS = {
  MANUAL: "Manual Request",
  LOW_STOCK: "Low Stock Alert",
  POS: "POS Shortage",
};

const formatCurrency = (val) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const RequestPoolPage = () => {
  const navigate = useNavigate();
  const { isBusinessLevel, selectedBranchId, setSelectedBranchId, queryBranchId } =
    useBranchFilter();
  const { currentBranch } = useBranch();
  const tableContainerRef = useRef(null);

  const [items, setItems] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    urgent: 0,
    ready: 0,
    sentOrDrafted: 0,
    transferred: 0,
  });
  const [suppliers, setSuppliers] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isImportingLowStock, setIsImportingLowStock] = useState(false);
  const [isConverting, setIsConverting] = useState(false);

  // Filters & Grouping
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("OPEN");
  const [selectedPriority, setSelectedPriority] = useState("ALL");
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState("ALL");
  const [selectedSourceFilter, setSelectedSourceFilter] = useState("ALL");
  const [groupBy, setGroupBy] = useState("supplier");
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());

  const [selectedIds, setSelectedIds] = useState([]);
  const [overrideSupplierId, setOverrideSupplierId] = useState("");
  const [expectedDelivery, setExpectedDelivery] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [transferModalIds, setTransferModalIds] = useState([]);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  }, []);

  useEffect(() => {
    let cancelled = false;
    purchaseBillService
      .getPurchaseOrderSuppliers()
      .then((res) => {
        if (!cancelled) {
          setSuppliers(Array.isArray(res?.data?.data) ? res.data.data : []);
        }
      })
      .catch(() => {
        // handled on submit if missing
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const buildFilterParams = useCallback(
    (page) => {
      const params = { page, limit: PAGE_LIMIT };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedStatus !== "ALL") params.status = selectedStatus;
      if (selectedPriority !== "ALL") params.priority = selectedPriority;
      if (selectedSupplierFilter !== "ALL") params.supplierId = selectedSupplierFilter;
      if (selectedSourceFilter !== "ALL") params.source = selectedSourceFilter;
      if (queryBranchId) params.branchId = queryBranchId;
      return params;
    },
    [
      searchQuery,
      selectedStatus,
      selectedPriority,
      selectedSupplierFilter,
      selectedSourceFilter,
      queryBranchId,
    ]
  );

  const fetchInitialPool = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await purchaseBillService.getRequestPool(buildFilterParams(1));
      const data = res?.data?.data || {};
      const list = Array.isArray(data.items) ? data.items : [];

      setItems(list);
      setTotalItems(data.total ?? list.length);
      setHasMore(Boolean(data.hasMore));
      setCurrentPage(1);
      if (data.stats) setStats(data.stats);
      setSelectedIds((prev) =>
        prev.filter((id) =>
          list.some((it) => it.id === id && (it.status === "OPEN" || it.isTransferEligible))
        )
      );
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to load request pool");
    } finally {
      setIsLoading(false);
    }
  }, [buildFilterParams, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInitialPool();
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchInitialPool]);

  const handleLoadMore = useCallback(async () => {
    if (isLoading || isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    const nextPage = currentPage + 1;
    try {
      const res = await purchaseBillService.getRequestPool(buildFilterParams(nextPage));
      const data = res?.data?.data || {};
      const nextList = Array.isArray(data.items) ? data.items : [];
      if (nextList.length > 0) {
        setItems((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...nextList.filter((i) => !seen.has(i.id))];
        });
        setCurrentPage(nextPage);
        setHasMore(Boolean(data.hasMore));
      } else {
        setHasMore(false);
      }
    } catch {
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoading, isLoadingMore, hasMore, currentPage, buildFilterParams]);

  const supplierOptions = useMemo(
    () => [
      { value: "", label: "Unassigned" },
      ...suppliers.map((s) => ({
        value: s.id,
        label: s.businessName,
        description: [s.supplierCode, s.mobile].filter(Boolean).join(" • "),
      })),
    ],
    [suppliers]
  );

  const supplierFilterOptions = useMemo(
    () => [
      { value: "ALL", label: "All Suppliers" },
      { value: "UNASSIGNED", label: "Unassigned Only" },
      ...suppliers.map((s) => ({
        value: s.id,
        label: s.businessName,
      })),
    ],
    [suppliers]
  );

  const selectableItems = useMemo(
    () => items.filter((it) => it.status === "OPEN" || it.isTransferEligible),
    [items]
  );

  const selectedItems = useMemo(
    () => selectableItems.filter((it) => selectedIds.includes(it.id)),
    [selectableItems, selectedIds]
  );

  const selectedOpenItems = useMemo(
    () => selectedItems.filter((it) => it.status === "OPEN"),
    [selectedItems]
  );

  const selectedTransferItems = useMemo(
    () => selectedItems.filter((it) => it.isTransferEligible),
    [selectedItems]
  );

  const selectedTransferBranchesCount = useMemo(() => {
    const set = new Set(selectedTransferItems.map((it) => it.branchId || "UNASSIGNED"));
    return set.size;
  }, [selectedTransferItems]);

  const selectedSupplierGroupsCount = useMemo(() => {
    if (overrideSupplierId) return 1;
    const set = new Set(
      selectedOpenItems.map((it) => it.preferredSupplierId).filter(Boolean)
    );
    return set.size;
  }, [selectedOpenItems, overrideSupplierId]);

  const hasMissingSupplier = useMemo(
    () =>
      selectedOpenItems.length === 0 ||
      (!overrideSupplierId &&
        selectedOpenItems.some((it) => !it.preferredSupplierId || !it.isSupplierPanelReady)),
    [selectedOpenItems, overrideSupplierId]
  );

  const groupedSections = useMemo(() => {
    if (groupBy === "none") return null;

    const map = new Map();
    for (const item of items) {
      let key = "OTHER";
      let title = "Other";
      let supplierId = "";
      let canSendGroup = false;

      if (groupBy === "supplier") {
        if (item.preferredSupplierId && item.preferredSupplier?.businessName) {
          key = `sup-${item.preferredSupplierId}`;
          title = item.preferredSupplier.businessName;
          supplierId = item.preferredSupplierId;
          canSendGroup = Boolean(item.isSupplierPanelReady);
        } else {
          key = "sup-unassigned";
          title = "Unassigned Supplier";
        }
      } else if (groupBy === "priority") {
        key = `prio-${item.priority || "NORMAL"}`;
        title = item.priority === "URGENT" ? "Urgent Priority" : "Normal Priority";
      } else if (groupBy === "status") {
        const st = item.status || "OPEN";
        key = `st-${st}`;
        title = (STATUS_BADGE_MAP[st] || {}).label || st;
      } else if (groupBy === "source") {
        const src = item.source || "MANUAL";
        key = `src-${src}`;
        title = SOURCE_LABELS[src] || src;
      } else if (groupBy === "branch") {
        key = item.branchId ? `br-${item.branchId}` : "br-hq";
        title = item.branch?.name || "Head Office / Default";
      }

      if (!map.has(key)) {
        map.set(key, {
          key,
          title,
          supplierId,
          canSendGroup,
          items: [],
          selectableIds: [],
          openIds: [],
          transferIds: [],
          totalQty: 0,
          estValue: 0,
        });
      }

      const grp = map.get(key);
      grp.items.push(item);
      if (item.status === "OPEN" || item.isTransferEligible) grp.selectableIds.push(item.id);
      if (item.status === "OPEN") grp.openIds.push(item.id);
      if (item.isTransferEligible) grp.transferIds.push(item.id);
      grp.totalQty += Number(item.requestedQty) || 0;
      grp.estValue += (Number(item.requestedQty) || 0) * (Number(item.rate) || 0);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (groupBy === "supplier") {
        if (a.key === "sup-unassigned") return 1;
        if (b.key === "sup-unassigned") return -1;
      }
      if (groupBy === "priority") {
        if (a.key === "prio-URGENT") return -1;
        if (b.key === "prio-URGENT") return 1;
      }
      return a.title.localeCompare(b.title);
    });
  }, [items, groupBy]);

  const toggleGroupCollapse = (key) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleGroupSelection = (targetIds = []) => {
    if (targetIds.length === 0) return;
    const allSelected = targetIds.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) => {
      if (allSelected) return prev.filter((id) => !targetIds.includes(id));
      const set = new Set(prev);
      targetIds.forEach((id) => set.add(id));
      return Array.from(set);
    });
  };

  const toggleSelectAllOpen = () => {
    if (selectableItems.length === 0) return;
    if (selectedItems.length === selectableItems.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(selectableItems.map((it) => it.id));
    }
  };

  const toggleRowSelection = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const patchPoolItem = async (id, patch) => {
    try {
      const res = await purchaseBillService.updateRequestPoolItem(id, patch);
      const updated = res?.data?.data;
      if (updated) {
        setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));
      }
      if (patch.preferredSupplierId !== undefined) {
        fetchInitialPool();
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to update request item");
    }
  };

  const handleDeleteItem = async (id) => {
    try {
      await purchaseBillService.deleteRequestPoolItem(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      showToast("Removed item from request pool");
      fetchInitialPool();
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to remove item");
    }
  };

  const handleImportLowStock = async () => {
    setIsImportingLowStock(true);
    try {
      const res = await purchaseBillService.importLowStockToPool({
        branchId: queryBranchId || undefined,
      });
      const added = Number(res?.data?.data?.addedCount || 0);
      showToast(
        added > 0
          ? `Imported ${added} low-stock item${added === 1 ? "" : "s"} into Request Pool`
          : "All current low-stock items are already in Request Pool"
      );
      fetchInitialPool();
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to import low stock");
    } finally {
      setIsImportingLowStock(false);
    }
  };

  const handleConvertSelected = async (sendImmediately, targetIds = selectedOpenItems.map((it) => it.id)) => {
    if (!Array.isArray(targetIds) || targetIds.length === 0) return;
    setIsConverting(true);
    try {
      const res = await purchaseBillService.convertRequestPoolToPOs({
        requestIds: targetIds,
        supplierId: overrideSupplierId || undefined,
        sendImmediately,
        expectedDelivery,
      });
      const data = res?.data?.data || {};
      const poList = (data.orders || []).map((o) => o.poNumber).join(", ");
      showToast(
        sendImmediately
          ? `Sent ${data.orderCount || 1} PO${data.orderCount > 1 ? "s" : ""} (${poList}) to Supplier Panel`
          : `Created Draft PO${data.orderCount > 1 ? "s" : ""}: ${poList}`
      );
      setSelectedIds((prev) => prev.filter((id) => !targetIds.includes(id)));
      setOverrideSupplierId("");
      fetchInitialPool();
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to convert request pool items to PO");
    } finally {
      setIsConverting(false);
    }
  };

  const openTransferModal = (targetIds = []) => {
    if (!Array.isArray(targetIds) || targetIds.length === 0) return;
    setTransferModalIds(targetIds);
    setIsTransferModalOpen(true);
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    selectedStatus !== "OPEN" ||
    selectedPriority !== "ALL" ||
    selectedSupplierFilter !== "ALL" ||
    selectedSourceFilter !== "ALL" ||
    groupBy !== "supplier";

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedStatus("OPEN");
    setSelectedPriority("ALL");
    setSelectedSupplierFilter("ALL");
    setSelectedSourceFilter("ALL");
    setGroupBy("supplier");
  };

  const colCount = isBusinessLevel ? 9 : 8;

  const renderItemRow = (item) => {
    const isOpenRow = item.status === "OPEN";
    const isSelectableRow = isOpenRow || Boolean(item.isTransferEligible);
    const isChecked = selectedIds.includes(item.id);
    const badgeMeta = STATUS_BADGE_MAP[item.status] || {
      label: item.status,
      color: "neutral",
    };

    return (
      <UITableRow
        key={item.id}
        className={cn(
          "transition-colors hover:bg-surface-hover/60",
          isChecked && "bg-primary-soft/25"
        )}
      >
        <UITableCell className="text-center">
          <UICheckbox
            checked={isChecked}
            disabled={!isSelectableRow}
            onChange={() => toggleRowSelection(item.id)}
            aria-label={`Select ${item.productName}`}
          />
        </UITableCell>

        <UITableCell>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-text">{item.productName}</span>
            {item.source === "LOW_STOCK" && (
              <UIBadge variant="soft" color="warning" size="xs">
                Low Stock
              </UIBadge>
            )}
          </div>
          <div className="text-[10.5px] font-mono text-text-muted mt-0.5 truncate max-w-[260px]">
            {[item.pack, item.sku, item.notes].filter(Boolean).join(" • ") || "—"}
          </div>
        </UITableCell>

        {isBusinessLevel && (
          <UITableCell className="whitespace-nowrap">
            <BranchBadge branch={item.branch} />
          </UITableCell>
        )}

        <UITableCell>
          <button
            type="button"
            disabled={!isOpenRow}
            onClick={() =>
              patchPoolItem(item.id, {
                priority: item.priority === "URGENT" ? "NORMAL" : "URGENT",
              })
            }
            className={cn(
              "text-left",
              isOpenRow && "cursor-pointer hover:opacity-80"
            )}
            title={isOpenRow ? "Click to toggle priority" : undefined}
          >
            <UIBadge
              variant="soft"
              color={item.priority === "URGENT" ? "error" : "neutral"}
              size="xs"
            >
              {item.priority === "URGENT" ? "Urgent" : "Normal"}
            </UIBadge>
          </button>
        </UITableCell>

        <UITableCell align="center">
          {isOpenRow ? (
            <input
              type="number"
              min="1"
              defaultValue={item.requestedQty}
              key={`qty-${item.id}-${item.requestedQty}`}
              onBlur={(e) => {
                const next = Math.max(1, Math.round(Number(e.target.value) || 1));
                if (next !== item.requestedQty) {
                  patchPoolItem(item.id, { requestedQty: next });
                }
              }}
              className="w-16 h-8 rounded-md border border-border bg-bg px-1.5 text-center font-mono font-bold text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          ) : (
            <span className="font-mono font-bold tabular-nums">
              {item.requestedQty}
            </span>
          )}
        </UITableCell>

        <UITableCell align="right">
          {isOpenRow ? (
            <input
              type="number"
              min="0"
              step="0.01"
              defaultValue={item.rate}
              key={`rate-${item.id}-${item.rate}`}
              onBlur={(e) => {
                const next = Math.max(0, Number(e.target.value) || 0);
                if (next !== item.rate) {
                  patchPoolItem(item.id, { rate: next });
                }
              }}
              className="w-22 h-8 rounded-md border border-border bg-bg px-1.5 text-right font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          ) : (
            <span className="font-mono tabular-nums text-text-muted">
              ₹{formatCurrency(item.rate)}
            </span>
          )}
        </UITableCell>

        <UITableCell>
          {isOpenRow ? (
            <UISelect
              size="sm"
              value={item.preferredSupplierId || ""}
              onChange={(val) =>
                patchPoolItem(item.id, { preferredSupplierId: val || "" })
              }
              options={supplierOptions}
              isSearchable
              searchPlaceholder="Assign supplier..."
              placeholder="Assign supplier..."
            />
          ) : (
            <span className="font-semibold text-text">
              {item.preferredSupplier?.businessName || "—"}
            </span>
          )}
        </UITableCell>

        <UITableCell>
          <div className="flex flex-col items-start gap-1">
            <UIBadge variant="soft" color={badgeMeta.color} size="xs">
              {badgeMeta.label}
            </UIBadge>
            {item.poNumber && (
              <button
                type="button"
                onClick={() => navigate(ROUTES.PURCHASE_ORDERS)}
                className="font-mono text-[10.5px] font-bold text-primary hover:underline cursor-pointer"
                title="View Purchase Orders"
              >
                {item.poNumber}
              </button>
            )}
            {item.transferNo && (
              <button
                type="button"
                onClick={() => navigate(ROUTES.TRANSFER_ORDERS)}
                className="font-mono text-[10.5px] font-bold text-info hover:underline cursor-pointer flex items-center gap-1"
                title="View Transfer Orders"
              >
                <Truck className="size-3" />
                {item.transferNo}
              </button>
            )}
          </div>
        </UITableCell>

        <UITableCell align="right">
          <div className="flex items-center justify-end gap-1">
            {isOpenRow && item.isSupplierPanelReady && (
              <PermissionGate permission="purchase:create">
                <UIButton
                  type="button"
                  size="xs"
                  variant="primary"
                  disabled={isConverting}
                  startIcon={<Send className="size-3" />}
                  onClick={() => handleConvertSelected(true, [item.id])}
                >
                  Send PO
                </UIButton>
              </PermissionGate>
            )}
            {item.isTransferEligible && (
              <PermissionGate permission="transfer-order:create">
                <UIButton
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={isConverting}
                  startIcon={<Truck className="size-3" />}
                  onClick={() => openTransferModal([item.id])}
                  title="Transfer stock from source branch to requesting branch"
                >
                  Transfer
                </UIButton>
              </PermissionGate>
            )}
            {(isOpenRow || item.status === "CANCELLED") && (
              <PermissionGate permission="purchase:delete">
                <UIButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => handleDeleteItem(item.id)}
                  className="text-text-muted hover:text-error"
                  title="Remove from pool"
                >
                  <Trash2 className="size-3.5" />
                </UIButton>
              </PermissionGate>
            )}
          </div>
        </UITableCell>
      </UITableRow>
    );
  };

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans overflow-hidden">
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 right-8 z-[9999] flex items-center gap-2.5 rounded-2xl border border-primary/30 bg-surface/95 px-4 py-3 text-sm font-semibold text-text shadow-xl backdrop-blur-md"
          >
            <CheckCircle2 className="size-5 text-primary shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── 1. Compact 4-Card KPI Strip ───────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-info-soft text-info flex items-center justify-center shrink-0">
            <ListTodo className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">Open Requests</div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {stats.open}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              Awaiting PO conversion
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-error-soft text-error flex items-center justify-center shrink-0">
            <AlertTriangle className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-error truncate">Urgent Items</div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {stats.urgent}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              Critical restock priority
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Link2 className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-primary truncate">Ready for Panel</div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {stats.ready}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              Connected supplier assigned
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
            <PackageCheck className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-success truncate">PO / Transferred</div>
            <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums">
              {stats.sentOrDrafted + (stats.transferred || 0)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {stats.sentOrDrafted} PO • {stats.transferred || 0} transferred to branch
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Filters & Group By Toolbar ─────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <div className="w-[210px] sm:w-[240px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search medicine, SKU, PO #..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => setSearchQuery("")}
            className="w-full"
          />
        </div>

        <BranchFilterSelect
          value={selectedBranchId}
          onChange={setSelectedBranchId}
          size="md"
          className="w-[155px]"
        />

        <div className="w-[155px]">
          <UISelect
            value={selectedStatus}
            onChange={(val) => setSelectedStatus(val)}
            options={STATUS_OPTIONS}
            size="md"
          />
        </div>

        <div className="w-[180px]">
          <UISelect
            value={selectedSupplierFilter}
            onChange={(val) => setSelectedSupplierFilter(val)}
            options={supplierFilterOptions}
            isSearchable
            searchPlaceholder="Filter supplier..."
            size="md"
          />
        </div>

        <div className="w-[130px]">
          <UISelect
            value={selectedPriority}
            onChange={(val) => setSelectedPriority(val)}
            options={PRIORITY_OPTIONS}
            size="md"
          />
        </div>

        <div className="w-[140px]">
          <UISelect
            value={selectedSourceFilter}
            onChange={(val) => setSelectedSourceFilter(val)}
            options={SOURCE_OPTIONS}
            size="md"
          />
        </div>

        <GroupByDropdown
          value={groupBy}
          onChange={setGroupBy}
          options={REQUEST_GROUP_BY_OPTIONS}
          size="md"
          className="w-[175px]"
        />

        {hasActiveFilters && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={handleResetFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-2 text-xs text-text-muted hover:text-text"
          >
            Reset
          </UIButton>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            disabled={isLoading}
            onClick={fetchInitialPool}
            className="h-10 w-10 p-0 text-text-muted hover:text-text"
            title="Refresh request pool"
          >
            <RefreshCw
              className={cn("size-4 text-text-muted hover:text-primary", isLoading && "animate-spin text-primary")}
            />
          </UIButton>

          <UIButton
            type="button"
            variant="outline"
            size="md"
            loading={isImportingLowStock}
            disabled={isImportingLowStock}
            startIcon={<Sparkles className="size-3.5 text-primary" />}
            onClick={handleImportLowStock}
            className="h-10 px-3 text-xs font-semibold border-primary/35 text-primary hover:bg-primary-soft"
          >
            Import Low Stock
          </UIButton>

          <PermissionGate permission="purchase:create">
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-3.5" />}
              onClick={() => setIsAddOpen(true)}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs"
            >
              Add to Pool
            </UIButton>
          </PermissionGate>
        </div>
      </div>

      {/* ── 3. Selection Conversion Action Strip ──────────────────────── */}
      {selectedItems.length > 0 && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-primary/35 bg-primary-soft/45 px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-primary font-mono">
              {selectedItems.length} item{selectedItems.length === 1 ? "" : "s"} selected
            </span>
            {selectedOpenItems.length > 0 && selectedSupplierGroupsCount > 0 && (
              <span className="text-text-muted">
                • <strong className="text-text">{selectedSupplierGroupsCount}</strong>{" "}
                PO{selectedSupplierGroupsCount === 1 ? "" : "s"}
              </span>
            )}
            {selectedTransferItems.length > 0 && (
              <span className="text-text-muted">
                • <strong className="text-text">{selectedTransferBranchesCount}</strong>{" "}
                branch transfer{selectedTransferBranchesCount === 1 ? "" : "s"}
              </span>
            )}
            {selectedOpenItems.length > 0 && hasMissingSupplier && (
              <span className="text-warning font-semibold">
                • Assign supplier for PO (or dispatch directly via Transfer Orders) →
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedOpenItems.length > 0 && (
              <>
                <div className="w-[200px]">
                  <UISelect
                    size="sm"
                    value={overrideSupplierId}
                    onChange={(val) => setOverrideSupplierId(val)}
                    isSearchable
                    searchPlaceholder="Override supplier..."
                    placeholder="Keep row suppliers"
                    options={[
                      { value: "", label: "Keep Row Suppliers" },
                      ...suppliers.map((s) => ({ value: s.id, label: s.businessName })),
                    ]}
                  />
                </div>

                <input
                  type="date"
                  value={expectedDelivery}
                  onChange={(e) => setExpectedDelivery(e.target.value)}
                  title="Expected delivery date"
                  className="h-8.5 rounded-lg border border-border bg-surface px-2 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                />

                <PermissionGate permission="purchase:create">
                  <UIButton
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={isConverting}
                    disabled={isConverting || hasMissingSupplier}
                    startIcon={<FilePlus2 className="size-3.5" />}
                    onClick={() => handleConvertSelected(false)}
                  >
                    Create Draft PO
                  </UIButton>

                  <UIButton
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={isConverting}
                    disabled={isConverting || hasMissingSupplier}
                    startIcon={<Send className="size-3.5" />}
                    onClick={() => handleConvertSelected(true)}
                  >
                    Create &amp; Send PO
                  </UIButton>
                </PermissionGate>
              </>
            )}

            {selectedTransferItems.length > 0 && (
              <PermissionGate permission="transfer-order:create">
                <UIButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isConverting}
                  startIcon={<Truck className="size-3.5 text-primary" />}
                  onClick={() =>
                    openTransferModal(selectedTransferItems.map((it) => it.id))
                  }
                >
                  Create Transfer Orders ({selectedTransferItems.length})
                </UIButton>
              </PermissionGate>
            )}
          </div>
        </div>
      )}

      {/* ── 4. Request Pool Table ─────────────────────────────────────── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative">
        <UITableScrollArea containerRef={tableContainerRef} className="divide-y divide-border/60">
          <UITable
            stickyHeader
            containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
            className="w-full text-xs font-sans"
          >
            <UITableHeader sticky className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs">
              <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
                <UITableHead sticky className="w-10 text-center">
                  <UICheckbox
                    checked={
                      selectableItems.length > 0 &&
                      selectedItems.length === selectableItems.length
                    }
                    indeterminate={
                      selectedItems.length > 0 &&
                      selectedItems.length < selectableItems.length
                    }
                    onChange={toggleSelectAllOpen}
                    aria-label="Select all eligible requests"
                  />
                </UITableHead>
                <UITableHead sticky className="min-w-[230px]">Medicine / Item</UITableHead>
                {isBusinessLevel && <UITableHead sticky className="min-w-[115px]">Branch</UITableHead>}
                <UITableHead sticky className="min-w-[95px]">Priority</UITableHead>
                <UITableHead sticky align="center" className="w-24">Qty</UITableHead>
                <UITableHead sticky align="right" className="w-28">Est. Rate (₹)</UITableHead>
                <UITableHead sticky className="min-w-[230px]">Connected Supplier (Panel)</UITableHead>
                <UITableHead sticky className="min-w-[130px]">Status / Ref #</UITableHead>
                <UITableHead sticky align="right" className="min-w-[180px]">Actions</UITableHead>
              </UITableRow>
            </UITableHeader>

            <UITableBody>
              {isLoading ? (
                <UITableLoading colSpan={colCount} rows={6} />
              ) : items.length === 0 ? (
                <UITableEmpty
                  colSpan={colCount}
                  title="Request Pool is empty"
                  description="Add out-of-stock or customer-requested medicines here (or import low stock) to group by supplier and send Purchase Orders straight to the Supplier Panel."
                  action={
                    <div className="flex items-center gap-2">
                      <UIButton
                        variant="outline"
                        size="sm"
                        startIcon={<Sparkles className="size-3.5" />}
                        onClick={handleImportLowStock}
                      >
                        Import Low Stock
                      </UIButton>
                      <UIButton
                        variant="primary"
                        size="sm"
                        startIcon={<Plus className="size-3.5" />}
                        onClick={() => setIsAddOpen(true)}
                      >
                        Add to Pool
                      </UIButton>
                    </div>
                  }
                />
              ) : groupedSections ? (
                groupedSections.map((group) => {
                  const isCollapsed = collapsedGroups.has(group.key);
                  const allGroupOpenSelected =
                    group.selectableIds.length > 0 &&
                    group.selectableIds.every((id) => selectedIds.includes(id));
                  const someGroupOpenSelected =
                    !allGroupOpenSelected &&
                    group.selectableIds.some((id) => selectedIds.includes(id));

                  return (
                    <Fragment key={group.key}>
                      <UITableRow hoverable={false} className="bg-surface-alt/80 border-y border-border/80">
                        <UITableCell className="text-center">
                          <UICheckbox
                            checked={allGroupOpenSelected}
                            indeterminate={someGroupOpenSelected}
                            disabled={group.selectableIds.length === 0}
                            onChange={() => toggleGroupSelection(group.selectableIds)}
                            aria-label={`Select group ${group.title}`}
                          />
                        </UITableCell>
                        <UITableCell colSpan={colCount - 1}>
                          <div className="flex flex-wrap items-center justify-between gap-2 py-0.5">
                            <button
                              type="button"
                              onClick={() => toggleGroupCollapse(group.key)}
                              className="flex items-center gap-2 font-bold text-text hover:text-primary cursor-pointer"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="size-4 text-text-muted" />
                              ) : (
                                <ChevronDown className="size-4 text-text-muted" />
                              )}
                              <span className="text-xs sm:text-[13px]">{group.title}</span>
                              <UIBadge variant="soft" color="neutral" size="xs">
                                {group.items.length} item{group.items.length === 1 ? "" : "s"}
                              </UIBadge>
                              <span className="font-mono text-[11px] font-medium text-text-muted">
                                Qty: {group.totalQty} • Est. ₹{formatCurrency(group.estValue)}
                              </span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              {group.canSendGroup && group.openIds.length > 0 && (
                                <PermissionGate permission="purchase:create">
                                  <UIButton
                                    type="button"
                                    size="xs"
                                    variant="primary"
                                    disabled={isConverting}
                                    startIcon={<Send className="size-3" />}
                                    onClick={() => handleConvertSelected(true, group.openIds)}
                                  >
                                    Send Group PO ({group.openIds.length})
                                  </UIButton>
                                </PermissionGate>
                              )}
                              {group.transferIds.length > 0 && (
                                <PermissionGate permission="transfer-order:create">
                                  <UIButton
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    disabled={isConverting}
                                    startIcon={<Truck className="size-3 text-primary" />}
                                    onClick={() => openTransferModal(group.transferIds)}
                                  >
                                    Transfer Stock ({group.transferIds.length})
                                  </UIButton>
                                </PermissionGate>
                              )}
                            </div>
                          </div>
                        </UITableCell>
                      </UITableRow>
                      {!isCollapsed && group.items.map((item) => renderItemRow(item))}
                    </Fragment>
                  );
                })
              ) : (
                items.map((item) => renderItemRow(item))
              )}
            </UITableBody>
          </UITable>

          {!isLoading && items.length > 0 && (
            <UIInfiniteScroll
              onLoadMore={handleLoadMore}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              rootRef={tableContainerRef}
              rootMargin="160px"
              endMessage={
                !hasMore && items.length > 0 ? (
                  <span className="font-mono text-[11px] text-text-muted select-none">
                    ✓ All {totalItems} request pool items loaded
                  </span>
                ) : null
              }
            />
          )}
        </UITableScrollArea>
      </div>

      <AddRequestPoolModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        suppliers={suppliers}
        onAdded={(created) => {
          showToast(`Added "${created.productName}" to Request Pool`);
          fetchInitialPool();
        }}
      />

      <CreateTransferFromPoolModal
        isOpen={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false);
          setTransferModalIds([]);
        }}
        requestIds={transferModalIds}
        isBusinessLevel={isBusinessLevel}
        activeBranchId={currentBranch?._id || ""}
        onDispatched={(result) => {
          const transferNos = (result?.orders || []).map((o) => o.transferNo).join(", ");
          const isDraft = result?.status === "DRAFT";
          setSelectedIds((prev) => prev.filter((id) => !transferModalIds.includes(id)));
          setTransferModalIds([]);
          if (isDraft && result?.orders?.length === 1) {
            navigate(`/inventory/transfer-orders/${result.orders[0].id}/edit`);
            return;
          }
          showToast(
            `${isDraft ? "Created Draft" : "Dispatched"} ${result?.orderCount || 1} Transfer Order${
              result?.orderCount === 1 ? "" : "s"
            }${transferNos ? ` (${transferNos})` : ""}`
          );
          fetchInitialPool();
        }}
      />
    </div>
  );
};

export default RequestPoolPage;
