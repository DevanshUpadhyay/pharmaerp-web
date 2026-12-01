// src/features/parties/customers/components/CustomerHistoryDialog.jsx

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  History,
  ShoppingBag,
  RotateCcw,
  RefreshCw,
  Search,
  ChevronRight,
  ChevronDown,
  Users,
  Phone,
  AlertCircle,
  Package,
  Eye,
} from "lucide-react";
import {
  UIModal,
  UIButton,
  UIBadge,
  UIInput,
  UIAlert,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UITableScrollArea,
  UIInfiniteScroll,
} from "@/components/ui";
import { API_STATUS } from "@/constants";
import { cn } from "@/lib/utils";
import invoiceService from "@/features/sales/services/invoiceService";
import { BillingInvoiceDetailsDrawer } from "@/features/billing/components/BillingInvoiceDetailsDrawer";
import { SalesReturnDetailsDrawer } from "@/features/sales-returns/components/SalesReturnDetailsDrawer";
import useCustomer from "../hooks/useCustomer";
import { formatPurchaseRowForInvoiceDrawer } from "../utils/customerHistoryFormatters";

const PAGE_LIMIT = 15;

const formatCurrency = (val) => {
  const num = Number(val);
  if (val === undefined || val === null || Number.isNaN(num)) return "0.00";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (val) => {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const renderPaymentBadge = (paymentMethod) => {
  const mode = String(paymentMethod || "Cash").trim();
  const upper = mode.toUpperCase();

  if (upper === "CASH") {
    return (
      <UIBadge variant="soft" color="success" size="sm" className="font-semibold">
        Cash
      </UIBadge>
    );
  }
  if (upper === "UPI") {
    return (
      <UIBadge variant="soft" color="info" size="sm" className="font-semibold">
        UPI
      </UIBadge>
    );
  }
  if (upper === "SPLIT") {
    return (
      <UIBadge variant="soft" color="warning" size="sm" className="font-semibold">
        Split
      </UIBadge>
    );
  }
  if (upper === "CREDIT") {
    return (
      <UIBadge variant="soft" color="danger" size="sm" className="font-semibold">
        Credit
      </UIBadge>
    );
  }
  if (upper === "ADVANCE") {
    return (
      <UIBadge variant="soft" color="primary" size="sm" className="font-semibold">
        Advance
      </UIBadge>
    );
  }
  if (upper === "CREDITNOTE" || upper === "CREDIT_NOTE" || upper === "CREDIT NOTE") {
    return (
      <UIBadge variant="soft" color="purple" size="sm" className="font-semibold">
        Credit Note
      </UIBadge>
    );
  }
  return (
    <UIBadge variant="soft" color="neutral" size="sm" className="font-semibold">
      {mode}
    </UIBadge>
  );
};

const renderRefundModeBadge = (returnType, refundMethod) => {
  const typeNorm = String(returnType || refundMethod || "").toLowerCase();
  if (typeNorm.includes("adv")) {
    return (
      <UIBadge variant="soft" color="info" size="sm" className="font-semibold">
        Advance Credit
      </UIBadge>
    );
  }
  if (typeNorm.includes("cred")) {
    return (
      <UIBadge variant="soft" color="warning" size="sm" className="font-semibold">
        Credit Note
      </UIBadge>
    );
  }
  if (typeNorm.includes("split")) {
    return (
      <UIBadge variant="soft" color="purple" size="sm" className="font-semibold">
        Split Refund
      </UIBadge>
    );
  }
  return (
    <UIBadge variant="soft" color="success" size="sm" className="font-semibold">
      Cash Refund
    </UIBadge>
  );
};

const renderPurchaseStatusBadge = (inv) => {
  const status = String(inv?.status || "Paid");
  if (status === "Cancelled") {
    return (
      <UIBadge variant="soft" color="danger" size="sm" className="font-semibold">
        Cancelled
      </UIBadge>
    );
  }
  if (inv?.isFullyReturned || inv?.returnStatus === "FULL") {
    return (
      <UIBadge variant="soft" color="purple" size="sm" className="font-semibold">
        Returned
      </UIBadge>
    );
  }
  if (inv?.returnStatus === "PARTIAL") {
    return (
      <UIBadge variant="soft" color="warning" size="sm" className="font-semibold">
        Partial Return
      </UIBadge>
    );
  }
  if (status === "Overdue") {
    return (
      <UIBadge variant="soft" color="danger" size="sm" className="font-semibold">
        Overdue
      </UIBadge>
    );
  }
  if (status === "Pending" || inv?.creditStatus === "PENDING" || inv?.creditStatus === "PARTIAL") {
    return (
      <UIBadge variant="soft" color="warning" size="sm" className="font-semibold">
        Pending
      </UIBadge>
    );
  }
  return (
    <UIBadge variant="soft" color="success" size="sm" className="font-semibold">
      {status}
    </UIBadge>
  );
};

const renderReturnStatusBadge = (ret) => {
  const status = String(ret?.status || "Completed");
  if (status === "Cancelled") {
    return (
      <UIBadge variant="soft" color="danger" size="sm" className="font-semibold">
        Cancelled
      </UIBadge>
    );
  }
  if (ret?.isApproved || status === "Approved") {
    return (
      <UIBadge variant="soft" color="success" size="sm" className="font-semibold">
        Approved
      </UIBadge>
    );
  }
  return (
    <UIBadge variant="soft" color="info" size="sm" className="font-semibold">
      {status}
    </UIBadge>
  );
};

function ExpandedItemsBreakdown({ items = [], isReturn = false, onOpenFullDetails }) {
  return (
    <div className="px-4 py-2.5 bg-surface-alt/35 border-t border-border/50 space-y-2">
      {!Array.isArray(items) || items.length === 0 ? (
        <div className="px-1 py-1 text-xs text-text-muted flex items-center gap-2">
          <Package className="size-3.5 opacity-60" />
          <span>No line item details recorded for this entry.</span>
        </div>
      ) : (
        <div className="rounded-lg border border-border/70 bg-surface overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/60 bg-surface-alt/70 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <th className="py-1.5 px-3 text-left">Medicine / Product</th>
                <th className="py-1.5 px-3 text-left">Batch</th>
                <th className="py-1.5 px-3 text-right">Qty</th>
                <th className="py-1.5 px-3 text-right">Rate</th>
                <th className="py-1.5 px-3 text-right">{isReturn ? "Refund" : "Total"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {items.map((item, idx) => {
                const qty = Number(item.qty || item.returnQty || 1);
                const rate = Number(item.rate ?? item.price ?? 0);
                const lineTotal =
                  item.amount !== undefined
                    ? Number(item.amount)
                    : qty * rate;

                return (
                  <tr key={item.id || item.productId || idx} className="hover:bg-surface-alt/30">
                    <td className="py-1.5 px-3 font-medium text-text">
                      <span>{item.name || item.productName || "Product"}</span>
                      {!isReturn && Number(item.returnedQty || 0) > 0 && (
                        <span className="ml-2 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                          (Returned: {item.returnedQty})
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 font-mono text-[11px] text-text-muted">
                      {item.batchNo || item.batch || "—"}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-text">
                      {qty}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-text-muted">
                      ₹{formatCurrency(rate)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono font-semibold tabular-nums text-text">
                      ₹{formatCurrency(lineTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {typeof onOpenFullDetails === "function" && (
        <div className="flex justify-end">
          <UIButton
            type="button"
            variant="outline"
            size="xs"
            startIcon={<Eye className="size-3.5 text-primary" />}
            onClick={onOpenFullDetails}
            className="text-[11px] font-semibold"
          >
            {isReturn ? "Open Full Return Dialog" : "Open Full Sale Bill"}
          </UIButton>
        </div>
      )}
    </div>
  );
}

function CustomerHistoryDialogContent({
  onClose,
  customer,
  customerId,
  customerName,
  customerCode,
  customerMobile,
}) {
  const {
    purchaseHistory,
    returnHistory,
    getCustomerPurchaseHistory,
    getCustomerReturnHistory,
    clearCustomerHistory,
  } = useCustomer();

  const [activeTab, setActiveTab] = useState("purchases"); // "purchases" | "returns"
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [includeFamily, setIncludeFamily] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [selectedInvoiceForDrawer, setSelectedInvoiceForDrawer] = useState(null);
  const [selectedReturnForDrawer, setSelectedReturnForDrawer] = useState(null);

  const tableContainerRef = useRef(null);
  const invoiceFetchSeqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Clear Redux history state on unmount or customer switch
  useEffect(() => {
    return () => {
      clearCustomerHistory();
    };
  }, [clearCustomerHistory]);

  const buildQueryParams = useCallback(
    (page = 1) => ({
      page,
      limit: PAGE_LIMIT,
      includeFamily,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
    }),
    [includeFamily, debouncedSearch],
  );

  // Fetch both tabs' page 1 on initial open / filter change
  const fetchInitialTabData = useCallback(
    (tab, searchVal = debouncedSearch) => {
      if (!customerId) return;
      const params = {
        page: 1,
        limit: PAGE_LIMIT,
        includeFamily,
        ...(searchVal ? { search: searchVal } : {}),
      };

      if (tab === "purchases") {
        getCustomerPurchaseHistory({ customerId, params, append: false }).catch(() => {});
      } else {
        getCustomerReturnHistory({ customerId, params, append: false }).catch(() => {});
      }
    },
    [customerId, includeFamily, debouncedSearch, getCustomerPurchaseHistory, getCustomerReturnHistory],
  );

  // Initial preload of both tabs when modal opens or family scope / search changes
  useEffect(() => {
    if (!customerId) return;
    fetchInitialTabData("purchases");
    fetchInitialTabData("returns");
  }, [customerId, includeFamily, debouncedSearch, fetchInitialTabData]);

  // Scroll to top when switching tabs
  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setExpandedRowId(null);
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTop = 0;
    }
  };

  const activeBucket = activeTab === "purchases" ? purchaseHistory : returnHistory;
  const isInitialLoading =
    activeBucket.status === API_STATUS.LOADING && activeBucket.items.length === 0;
  const isRefreshing = activeBucket.status === API_STATUS.LOADING;

  const familyMembers = useMemo(() => {
    if (Array.isArray(purchaseHistory.familyMembers) && purchaseHistory.familyMembers.length > 1) {
      return purchaseHistory.familyMembers;
    }
    if (Array.isArray(returnHistory.familyMembers) && returnHistory.familyMembers.length > 1) {
      return returnHistory.familyMembers;
    }
    return [];
  }, [purchaseHistory.familyMembers, returnHistory.familyMembers]);

  const handleLoadMore = useCallback(() => {
    if (!customerId) return;
    if (
      activeBucket.status === API_STATUS.LOADING ||
      activeBucket.isLoadingMore ||
      !activeBucket.hasMore
    ) {
      return;
    }

    const nextPage = (activeBucket.page || 1) + 1;
    const params = buildQueryParams(nextPage);

    if (activeTab === "purchases") {
      getCustomerPurchaseHistory({ customerId, params, append: true }).catch(() => {});
    } else {
      getCustomerReturnHistory({ customerId, params, append: true }).catch(() => {});
    }
  }, [
    customerId,
    activeTab,
    activeBucket.status,
    activeBucket.isLoadingMore,
    activeBucket.hasMore,
    activeBucket.page,
    buildQueryParams,
    getCustomerPurchaseHistory,
    getCustomerReturnHistory,
  ]);

  const handleRefresh = () => {
    setExpandedRowId(null);
    fetchInitialTabData("purchases");
    fetchInitialTabData("returns");
  };

  const handleSearchChange = (e) => {
    setExpandedRowId(null);
    setSearchQuery(e.target.value);
  };

  const handleToggleFamily = () => {
    setExpandedRowId(null);
    setIncludeFamily((prev) => !prev);
  };

  const toggleExpandRow = (id) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  const handleOpenInvoiceDialog = useCallback(
    (inv, e) => {
      if (e) e.stopPropagation();
      if (!inv) return;

      const seq = ++invoiceFetchSeqRef.current;
      setSelectedInvoiceForDrawer(formatPurchaseRowForInvoiceDrawer(inv, customer));

      const targetId = inv._id || inv.id || inv.invoiceNo;
      if (targetId) {
        invoiceService
          .getInvoiceById(targetId)
          .then((res) => {
            if (invoiceFetchSeqRef.current !== seq) return;
            const fullInv = res?.data?.data || res?.data;
            if (fullInv) {
              setSelectedInvoiceForDrawer(formatPurchaseRowForInvoiceDrawer(fullInv, customer));
            }
          })
          .catch(() => {});
      }
    },
    [customer],
  );

  const handleCloseInvoiceDialog = useCallback(() => {
    invoiceFetchSeqRef.current += 1;
    setSelectedInvoiceForDrawer(null);
  }, []);

  const handleCancelPurchaseInvoice = useCallback(
    async (invoiceId, cancelData = {}) => {
      await invoiceService.cancelCustomerSale(invoiceId, cancelData);
      setSelectedInvoiceForDrawer(null);
      fetchInitialTabData("purchases");
      fetchInitialTabData("returns");
    },
    [fetchInitialTabData],
  );

  const handleOpenReturnDialog = useCallback((ret, e) => {
    if (e) e.stopPropagation();
    if (!ret) return;
    setSelectedReturnForDrawer(ret);
  }, []);

  const handleCloseReturnDialog = useCallback(() => {
    setSelectedReturnForDrawer(null);
  }, []);

  return (
    <>
    <UIModal
      isOpen
      onClose={onClose}
      closeOnEsc={!selectedInvoiceForDrawer && !selectedReturnForDrawer}
      size="xl"
      className="w-[95vw] max-w-5xl h-[86vh] max-h-[88vh] flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      <div className="flex flex-col h-full w-full overflow-hidden">
        {/* ── Pinned Header ─────────────────────────────────────────────── */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3 shrink-0 pr-14">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center shrink-0">
              <History className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-text truncate">
                  Customer History — {customerName}
                </h2>
                {customerCode && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-surface-alt border border-border text-text-muted">
                    {customerCode}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-text-muted mt-0.5 flex-wrap">
                {customerMobile && (
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="size-3" /> {customerMobile}
                  </span>
                )}
                <span>Purchases & sales returns timeline</span>
              </div>
            </div>
          </div>

          <UIButton
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            startIcon={<RefreshCw className={cn("size-3.5", isRefreshing && "animate-spin")} />}
            className="shrink-0"
          >
            Refresh
          </UIButton>
        </div>

        {/* ── Tabs & Minimal Search Toolbar ─────────────────────────────── */}
        <div className="px-5 py-2.5 border-b border-border bg-surface-alt/30 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleTabChange("purchases")}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer",
                activeTab === "purchases"
                  ? "bg-primary text-primary-contrast border-primary shadow-2xs"
                  : "bg-surface text-text-muted border-border hover:text-text hover:bg-surface-alt"
              )}
            >
              <ShoppingBag className="size-3.5" />
              <span>Purchase History</span>
              <span
                className={cn(
                  "ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold",
                  activeTab === "purchases"
                    ? "bg-white/20 text-white"
                    : "bg-surface-alt text-text-muted"
                )}
              >
                {purchaseHistory.total || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("returns")}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer",
                activeTab === "returns"
                  ? "bg-rose-600 text-white border-rose-600 shadow-2xs"
                  : "bg-surface text-text-muted border-border hover:text-text hover:bg-surface-alt"
              )}
            >
              <RotateCcw className="size-3.5" />
              <span>Return History</span>
              <span
                className={cn(
                  "ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold",
                  activeTab === "returns"
                    ? "bg-white/20 text-white"
                    : "bg-surface-alt text-text-muted"
                )}
              >
                {returnHistory.total || 0}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end min-w-[220px]">
            {familyMembers.length > 1 && (
              <button
                type="button"
                onClick={handleToggleFamily}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0",
                  includeFamily
                    ? "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30"
                    : "bg-surface text-text-muted border-border hover:text-text"
                )}
                title="Toggle linked family members' history"
              >
                <Users className="size-3.5" />
                <span>{includeFamily ? `Family (${familyMembers.length})` : "Self Only"}</span>
              </button>
            )}

            <div className="w-full sm:w-56">
              <UIInput
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder={
                  activeTab === "purchases"
                    ? "Search invoice #..."
                    : "Search return # or bill #..."
                }
                startIcon={<Search className="size-3.5 text-text-muted" />}
                size="sm"
                variant="outline"
                isClearable
                onClear={() => {
                  setExpandedRowId(null);
                  setSearchQuery("");
                }}
              />
            </div>
          </div>
        </div>

        {/* ── Error Banner ──────────────────────────────────────────────── */}
        {activeBucket.error && (
          <div className="px-5 pt-3 shrink-0">
            <UIAlert variant="danger" icon={<AlertCircle className="size-4" />}>
              {activeBucket.error}
            </UIAlert>
          </div>
        )}

        {/* ── Minimal Infinite-Scroll Table Container ───────────────────── */}
        <div className="flex-1 min-h-0 p-4 sm:p-5 flex flex-col">
          <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative">
            <UITableScrollArea
              containerRef={tableContainerRef}
              className="divide-y divide-border/60"
            >
              <UITable
                stickyHeader
                containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
                className="w-full"
              >
                <UITableHeader
                  sticky
                  className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
                >
                  {activeTab === "purchases" ? (
                    <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
                      <UITableHead sticky className="min-w-[165px]">Invoice No</UITableHead>
                      <UITableHead sticky className="min-w-[130px]">Date</UITableHead>
                      <UITableHead sticky align="center" className="min-w-[90px]">Items</UITableHead>
                      <UITableHead sticky align="center" className="min-w-[110px]">Payment</UITableHead>
                      <UITableHead sticky align="right" className="min-w-[125px]">Amount</UITableHead>
                      <UITableHead sticky align="center" className="min-w-[105px]">Status</UITableHead>
                      <UITableHead sticky align="center" className="w-[72px]">View</UITableHead>
                    </UITableRow>
                  ) : (
                    <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
                      <UITableHead sticky className="min-w-[185px]">Return No</UITableHead>
                      <UITableHead sticky className="min-w-[130px]">Date</UITableHead>
                      <UITableHead sticky align="center" className="min-w-[90px]">Items</UITableHead>
                      <UITableHead sticky align="center" className="min-w-[130px]">Refund Mode</UITableHead>
                      <UITableHead sticky align="right" className="min-w-[125px]">Amount</UITableHead>
                      <UITableHead sticky align="center" className="min-w-[105px]">Status</UITableHead>
                      <UITableHead sticky align="center" className="w-[72px]">View</UITableHead>
                    </UITableRow>
                  )}
                </UITableHeader>

                <UITableBody>
                  {isInitialLoading ? (
                    <UITableLoading columns={7} rows={7} />
                  ) : activeBucket.items.length === 0 ? (
                    <UITableEmpty
                      colSpan={7}
                      title={
                        activeTab === "purchases"
                          ? "No purchase bills found"
                          : "No return records found"
                      }
                      description={
                        debouncedSearch
                          ? "No matching records found for your search."
                          : activeTab === "purchases"
                            ? "This customer has no recorded purchase invoices yet."
                            : "This customer has no recorded sales returns yet."
                      }
                      action={
                        debouncedSearch ? (
                          <UIButton
                            variant="secondary"
                            size="sm"
                            onClick={() => setSearchQuery("")}
                          >
                            Clear Search
                          </UIButton>
                        ) : undefined
                      }
                    />
                  ) : activeTab === "purchases" ? (
                    purchaseHistory.items.map((inv) => {
                      const rowId = String(inv._id || inv.invoiceNo);
                      const isExpanded = expandedRowId === rowId;
                      const itemsCount = Array.isArray(inv.items) ? inv.items.length : 0;
                      const invDate = inv.date || inv.createdAt;

                      return (
                        <React.Fragment key={rowId}>
                          <UITableRow
                            onClick={() => toggleExpandRow(rowId)}
                            className={cn(
                              "cursor-pointer transition-colors hover:bg-surface-hover/70",
                              isExpanded && "bg-primary/[0.04]"
                            )}
                          >
                            <UITableCell className="py-2.5 px-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                {isExpanded ? (
                                  <ChevronDown className="size-3.5 text-primary shrink-0" />
                                ) : (
                                  <ChevronRight className="size-3.5 text-text-muted shrink-0" />
                                )}
                                <div className="flex flex-col min-w-0">
                                  <span className="font-mono font-bold text-xs text-primary tracking-tight">
                                    {inv.invoiceNo}
                                  </span>
                                  {includeFamily && !inv.isSelf && inv.memberName && (
                                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-medium truncate">
                                      {inv.memberName} ({inv.memberRelation || "Family"})
                                    </span>
                                  )}
                                </div>
                              </div>
                            </UITableCell>

                            <UITableCell className="py-2.5 px-3.5 whitespace-nowrap">
                              <div className="text-xs font-medium text-text">
                                {formatDate(invDate)}
                              </div>
                              <div className="text-[10px] font-mono text-text-muted">
                                {formatTime(inv.createdAt || invDate)}
                              </div>
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-alt border border-border/70 text-[11px] font-mono font-semibold text-text-muted">
                                {itemsCount} {itemsCount === 1 ? "item" : "items"}
                              </span>
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-3.5 whitespace-nowrap">
                              {renderPaymentBadge(inv.paymentMethod)}
                            </UITableCell>

                            <UITableCell align="right" className="py-2.5 px-3.5 whitespace-nowrap">
                              <div className="font-mono font-bold text-xs text-text tabular-nums">
                                ₹{formatCurrency(inv.grandTotal)}
                              </div>
                              {Number(inv.totalReturnedAmount || 0) > 0 && (
                                <div className="text-[10px] font-mono text-rose-600 dark:text-rose-400">
                                  Ret: ₹{formatCurrency(inv.totalReturnedAmount)}
                                </div>
                              )}
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-3.5 whitespace-nowrap">
                              {renderPurchaseStatusBadge(inv)}
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-2 whitespace-nowrap">
                              <UIButton
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-text-muted hover:text-primary cursor-pointer"
                                title="View Full Sales Bill"
                                aria-label={`View full sales bill ${inv.invoiceNo}`}
                                onClick={(e) => handleOpenInvoiceDialog(inv, e)}
                              >
                                <Eye className="size-3.5" />
                              </UIButton>
                            </UITableCell>
                          </UITableRow>

                          {isExpanded && (
                            <tr>
                              <td colSpan={7} className="p-0">
                                <ExpandedItemsBreakdown
                                  items={inv.items}
                                  isReturn={false}
                                  onOpenFullDetails={(e) => handleOpenInvoiceDialog(inv, e)}
                                />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  ) : (
                    returnHistory.items.map((ret) => {
                      const rowId = String(ret._id || ret.returnNo);
                      const isExpanded = expandedRowId === rowId;
                      const itemsCount = Array.isArray(ret.items) ? ret.items.length : 0;
                      const retDate = ret.date || ret.createdAt;
                      const amount = Math.abs(Number(ret.grandTotal || ret.returnAmount || 0));

                      return (
                        <React.Fragment key={rowId}>
                          <UITableRow
                            onClick={() => toggleExpandRow(rowId)}
                            className={cn(
                              "cursor-pointer transition-colors hover:bg-surface-hover/70",
                              isExpanded && "bg-rose-500/[0.04]"
                            )}
                          >
                            <UITableCell className="py-2.5 px-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                {isExpanded ? (
                                  <ChevronDown className="size-3.5 text-rose-600 shrink-0" />
                                ) : (
                                  <ChevronRight className="size-3.5 text-text-muted shrink-0" />
                                )}
                                <div className="flex flex-col min-w-0">
                                  <span className="font-mono font-bold text-xs text-rose-600 dark:text-rose-400 tracking-tight">
                                    {ret.returnNo || ret.invoiceNo}
                                  </span>
                                  {ret.originalInvoiceNo && ret.originalInvoiceNo !== "—" && (
                                    <span className="text-[10px] font-mono text-text-muted truncate">
                                      Bill: {ret.originalInvoiceNo}
                                    </span>
                                  )}
                                  {includeFamily && !ret.isSelf && ret.memberName && (
                                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-medium truncate">
                                      {ret.memberName} ({ret.memberRelation || "Family"})
                                    </span>
                                  )}
                                </div>
                              </div>
                            </UITableCell>

                            <UITableCell className="py-2.5 px-3.5 whitespace-nowrap">
                              <div className="text-xs font-medium text-text">
                                {formatDate(retDate)}
                              </div>
                              <div className="text-[10px] font-mono text-text-muted">
                                {formatTime(ret.createdAt || retDate)}
                              </div>
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-alt border border-border/70 text-[11px] font-mono font-semibold text-text-muted">
                                {itemsCount} {itemsCount === 1 ? "item" : "items"}
                              </span>
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-3.5 whitespace-nowrap">
                              {renderRefundModeBadge(ret.returnType, ret.refundMethod)}
                            </UITableCell>

                            <UITableCell align="right" className="py-2.5 px-3.5 whitespace-nowrap">
                              <span className="font-mono font-bold text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                                ₹{formatCurrency(amount)}
                              </span>
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-3.5 whitespace-nowrap">
                              {renderReturnStatusBadge(ret)}
                            </UITableCell>

                            <UITableCell align="center" className="py-2.5 px-2 whitespace-nowrap">
                              <UIButton
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-text-muted hover:text-rose-600 cursor-pointer"
                                title="View Full Sales Return"
                                aria-label={`View full sales return ${ret.returnNo || ret.invoiceNo}`}
                                onClick={(e) => handleOpenReturnDialog(ret, e)}
                              >
                                <Eye className="size-3.5" />
                              </UIButton>
                            </UITableCell>
                          </UITableRow>

                          {isExpanded && (
                            <tr>
                              <td colSpan={7} className="p-0">
                                <ExpandedItemsBreakdown
                                  items={ret.items}
                                  isReturn
                                  onOpenFullDetails={(e) => handleOpenReturnDialog(ret, e)}
                                />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </UITableBody>
              </UITable>

              {!isInitialLoading && (
                <UIInfiniteScroll
                  onLoadMore={handleLoadMore}
                  hasMore={activeBucket.hasMore}
                  isLoading={activeBucket.isLoadingMore}
                  rootRef={tableContainerRef}
                  rootMargin="120px"
                  endMessage={
                    activeBucket.items.length > 0 ? (
                      <span className="font-mono text-[11px] text-text-muted select-none">
                        ✓ All {activeBucket.total} {activeTab === "purchases" ? "purchase bills" : "return records"} loaded
                      </span>
                    ) : null
                  }
                />
              )}
            </UITableScrollArea>
          </div>
        </div>

        {/* ── Pinned Footer Summary ─────────────────────────────────────── */}
        <div className="px-5 py-3 border-t border-border bg-surface-alt/25 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-text-muted font-mono">
            {activeTab === "purchases" ? (
              <span>
                Total Purchases:{" "}
                <strong className="text-text">
                  ₹{formatCurrency(purchaseHistory.totalAmount)}
                </strong>{" "}
                ({purchaseHistory.total || 0} bills)
              </span>
            ) : (
              <span>
                Total Returns:{" "}
                <strong className="text-rose-600 dark:text-rose-400">
                  ₹{formatCurrency(returnHistory.totalAmount)}
                </strong>{" "}
                ({returnHistory.total || 0} memos)
              </span>
            )}
          </div>

          <UIButton variant="outline" size="sm" onClick={onClose}>
            Close
          </UIButton>
        </div>
      </div>
    </UIModal>

    {/* Dedicated Full Sales Bill Dialog */}
    <BillingInvoiceDetailsDrawer
      invoice={selectedInvoiceForDrawer}
      isOpen={Boolean(selectedInvoiceForDrawer)}
      onClose={handleCloseInvoiceDialog}
      onCancelInvoice={handleCancelPurchaseInvoice}
    />

    {/* Dedicated Full Sales Return Dialog */}
    <SalesReturnDetailsDrawer
      open={Boolean(selectedReturnForDrawer)}
      onClose={handleCloseReturnDialog}
      returnItem={selectedReturnForDrawer}
      onUpdated={handleRefresh}
    />
    </>
  );
}

export const CustomerHistoryDialog = ({
  isOpen,
  onClose,
  customer,
}) => {
  const rawId = customer?._id || customer?.id || (typeof customer === "string" ? customer : null);
  const customerId = rawId ? String(rawId) : null;

  if (!isOpen || !customerId) return null;

  const customerName =
    customer?.displayName || customer?.name || customer?.customerName || "Customer";
  const customerCode = customer?.customerCode || customer?.displayCode || null;
  const customerMobile = customer?.mobile || customer?.displayMobile || customer?.phone || null;

  return (
    <CustomerHistoryDialogContent
      key={customerId}
      onClose={onClose}
      customer={customer}
      customerId={customerId}
      customerName={customerName}
      customerCode={customerCode}
      customerMobile={customerMobile}
    />
  );
};

export default CustomerHistoryDialog;
