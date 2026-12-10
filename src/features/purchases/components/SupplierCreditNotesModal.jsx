// src/features/purchases/components/SupplierCreditNotesModal.jsx

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIButton,
} from "@/components/ui";
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
  Receipt,
  X,
  RefreshCw,
  Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import creditNoteService from "@/features/sales/credit-notes/services/creditNoteService";
import CreditNoteDetailsDialog from "@/features/sales/credit-notes/components/CreditNoteDetailsDialog";

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  return isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const getStatusBadge = (note) => {
  const isRedeemed =
    note.status === "REDEEMED" ||
    note.status === "FULLY_REDEEMED" ||
    Number(note.balanceAmount || 0) <= 0;
  const isApproved = Boolean(note.isApproved || note.status === "APPROVED");

  if (isRedeemed) {
    return (
      <div className="flex flex-col items-center gap-1">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 whitespace-nowrap">
          <CheckCircle2 className="size-3" /> Redeemed
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      {isApproved ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
          <CheckCircle2 className="size-3" /> Approved
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 whitespace-nowrap">
          <Clock className="size-3" /> Not Approved
        </span>
      )}
      {note.status === "PARTIALLY_REDEEMED" && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-surface-alt text-text-muted border border-border whitespace-nowrap">
          Partially Used
        </span>
      )}
    </div>
  );
};

export const SupplierCreditNotesModal = ({
  isOpen,
  onClose,
  supplierId,
  supplierName = "Supplier",
  initialSelectedIds = [],
  initialSelectedNotes = [],
  onApply,
}) => {
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [creditNotes, setCreditNotes] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(null);

  // Search with debounce
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Status Filter
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Selection Map: Map<id, noteObject> ensures no selection amnesia across pages/filters
  const [selectedNotesMap, setSelectedNotesMap] = useState(new Map());
  const [viewingCreditNoteId, setViewingCreditNoteId] = useState(null);

  // Server-side Aggregated Counts & Total Balance
  const [counts, setCounts] = useState({
    total: 0,
    approved: 0,
    notApproved: 0,
    partiallyRedeemed: 0,
  });
  const [totalActiveBalance, setTotalActiveBalance] = useState(0);

  const sentinelRef = useRef(null);
  const hasSyncedInitialRef = useRef(false);

  // Sync initial selections when modal opens (only approved credit notes)
  useEffect(() => {
    if (isOpen) {
      hasSyncedInitialRef.current = false;
      const map = new Map();
      if (Array.isArray(initialSelectedNotes)) {
        initialSelectedNotes.forEach((n) => {
          if (n && (n._id || n.id) && (n.isApproved || n.status === "APPROVED")) {
            map.set(n._id || n.id, n);
          }
        });
      }
      setSelectedNotesMap(map);
      setSearch("");
      setDebouncedSearch("");
      setStatusFilter("ALL");
    }
  }, [isOpen, initialSelectedNotes]);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Server-side fetch: Page 1 (called on modal open, debouncedSearch change, or statusFilter change)
  const fetchPage1 = useCallback(async () => {
    if (!supplierId || !isOpen) return;
    setLoading(true);
    setError(null);
    try {
      const res = await creditNoteService.getSupplierCreditNotes(supplierId, {
        page: 1,
        limit: 15,
        search: debouncedSearch.trim() || undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      });

      const data = res.data?.data || res.data || {};
      const notes = data.creditNotes || data.activeNotes || (Array.isArray(data) ? data : []);
      const rawNotesList = Array.isArray(notes) ? notes : [];
      // Do not show fully redeemed credit notes (used notes with 0 balance)
      const notesList = rawNotesList.filter(
        (n) =>
          Number(n.balanceAmount || 0) > 0.001 &&
          n.status !== "FULLY_REDEEMED" &&
          n.status !== "REDEEMED"
      );
      setCreditNotes(notesList);
      setPage(1);

      if (data.pagination) {
        setHasMore(Boolean(data.pagination.hasMore));
      } else {
        setHasMore(false);
      }

      if (data.counts) {
        setCounts(data.counts);
      }
      if (data.totalActiveBalance !== undefined) {
        setTotalActiveBalance(data.totalActiveBalance);
      }

      // If initialSelectedIds were provided but initialSelectedNotes was empty, populate map from fetched items on initial load only
      if (!hasSyncedInitialRef.current && initialSelectedIds.length > 0) {
        hasSyncedInitialRef.current = true;
        setSelectedNotesMap((prev) => {
          const next = new Map(prev);
          const initialSet = new Set(initialSelectedIds);
          notesList.forEach((n) => {
            const id = n._id || n.id;
            if (initialSet.has(id) && !next.has(id)) {
              next.set(id, n);
            }
          });
          return next;
        });
      }
    } catch (err) {
      console.error("Failed to fetch supplier credit notes:", err);
      setError(err?.response?.data?.message || "Failed to load credit notes for this supplier.");
    } finally {
      setLoading(false);
    }
  }, [supplierId, isOpen, debouncedSearch, statusFilter, initialSelectedIds]);

  useEffect(() => {
    fetchPage1();
  }, [fetchPage1]);

  // Server-side fetch: Next Page for Infinite Scrolling
  const loadMore = useCallback(async () => {
    if (!supplierId || !isOpen || loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const res = await creditNoteService.getSupplierCreditNotes(supplierId, {
        page: nextPage,
        limit: 15,
        search: debouncedSearch.trim() || undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      });

      const data = res.data?.data || res.data || {};
      const newNotes = data.creditNotes || data.activeNotes || (Array.isArray(data) ? data : []);
      const rawNewNotesList = Array.isArray(newNotes) ? newNotes : [];
      // Do not show fully redeemed credit notes (used notes with 0 balance)
      const newNotesList = rawNewNotesList.filter(
        (n) =>
          Number(n.balanceAmount || 0) > 0.001 &&
          n.status !== "FULLY_REDEEMED" &&
          n.status !== "REDEEMED"
      );

      if (newNotesList.length > 0) {
        setCreditNotes((prev) => {
          const existingIds = new Set(prev.map((n) => n._id || n.id));
          const uniqueNew = newNotesList.filter((n) => !existingIds.has(n._id || n.id));
          return [...prev, ...uniqueNew];
        });
        setPage(nextPage);
        setHasMore(Boolean(data.pagination?.hasMore));
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error("Failed to load more credit notes:", err);
    } finally {
      setLoadingMore(false);
    }
  }, [supplierId, isOpen, loading, loadingMore, hasMore, page, debouncedSearch, statusFilter]);

  // IntersectionObserver on sentinel row for continuous infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loading || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore, hasMore, loading, loadingMore]);

  // Fallback scroll listener on the table container
  const handleContainerScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollHeight - (scrollTop + clientHeight) < 70) {
      if (hasMore && !loading && !loadingMore) {
        loadMore();
      }
    }
  };

  // Toggle single selection (only permitted for approved credit notes)
  const toggleSelect = (note) => {
    const isApproved = Boolean(note.isApproved || note.status === "APPROVED");
    if (!isApproved) return;

    const id = note._id || note.id;
    setSelectedNotesMap((prev) => {
      const next = new Map(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.set(id, note);
      }
      return next;
    });
  };

  // Only approved visible notes can be selected
  const approvedVisibleNotes = useMemo(
    () => creditNotes.filter((n) => Boolean(n.isApproved || n.status === "APPROVED")),
    [creditNotes]
  );
  const approvedVisibleIds = useMemo(
    () => approvedVisibleNotes.map((n) => n._id || n.id),
    [approvedVisibleNotes]
  );
  const isAllVisibleSelected =
    approvedVisibleIds.length > 0 &&
    approvedVisibleIds.every((id) => selectedNotesMap.has(id));

  const toggleSelectAll = () => {
    setSelectedNotesMap((prev) => {
      const next = new Map(prev);
      if (isAllVisibleSelected) {
        approvedVisibleIds.forEach((id) => next.delete(id));
      } else {
        approvedVisibleNotes.forEach((note) => {
          const id = note._id || note.id;
          next.set(id, note);
        });
      }
      return next;
    });
  };

  // Multi-page safe selected summary
  const selectedSummary = useMemo(() => {
    const selectedList = Array.from(selectedNotesMap.values());
    const totalBal = selectedList.reduce(
      (sum, note) => sum + Number(note.balanceAmount || 0),
      0
    );

    return {
      count: selectedList.length,
      totalAmount: Math.round(totalBal * 100) / 100,
      selectedNotes: selectedList,
    };
  }, [selectedNotesMap]);

  const handleConfirm = () => {
    onApply?.(selectedSummary.selectedNotes, selectedSummary.totalAmount);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      <UIModal isOpen={isOpen} onClose={onClose} size="xl">
        <UIModalHeader>
          <div className="flex items-center justify-between w-full">
            <div>
              <UIModalTitle className="flex items-center gap-2">
                <Receipt className="size-5 text-emerald-600 dark:text-emerald-400" />
                <span>Supplier Credit Notes</span>
              </UIModalTitle>
              <UIModalDescription>
                Select credit notes for{" "}
                <strong className="text-text font-semibold">{supplierName}</strong> to deduct from
                outstanding bills
              </UIModalDescription>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-text-muted hover:text-text hover:bg-surface-hover transition-colors"
            >
              <X className="size-5" />
            </button>
          </div>
        </UIModalHeader>

        <UIModalBody className="space-y-4">
          {/* Search, Server Filter & Actions Bar */}
          <div className="flex items-center justify-between gap-2.5 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-text-muted" />
              <input
                type="text"
                placeholder="Search Credit Note # or Return Ref (Server-side)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface pl-9 pr-3 py-2 text-xs text-text focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Filter className="size-3.5 text-text-muted shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-xl border border-border bg-surface text-text focus:border-primary focus:outline-none cursor-pointer font-medium"
              >
                <option value="ALL">All ({counts.total})</option>
                <option value="APPROVED">Approved ({counts.approved})</option>
                <option value="NOT_APPROVED">Not Approved ({counts.notApproved})</option>
                <option value="PARTIALLY_REDEEMED">Partially Used ({counts.partiallyRedeemed})</option>
              </select>
            </div>

            <UIButton
              size="sm"
              variant="outline"
              onClick={fetchPage1}
              disabled={loading}
              startIcon={<RefreshCw className={cn("size-3.5", loading && "animate-spin")} />}
              className="text-xs shrink-0"
            >
              Refresh
            </UIButton>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Table Container with Infinite Scroll */}
          <div
            onScroll={handleContainerScroll}
            className="border border-border rounded-xl overflow-hidden max-h-[340px] overflow-y-auto relative"
          >
            {loading ? (
              <div className="p-10 flex flex-col items-center justify-center text-text-muted gap-2">
                <Loader2 className="size-6 animate-spin text-primary" />
                <span className="text-xs font-medium">Loading credit notes...</span>
              </div>
            ) : creditNotes.length === 0 ? (
              <div className="p-10 text-center text-text-muted space-y-1.5">
                <FileText className="size-8 mx-auto opacity-30" />
                <div className="text-xs font-semibold text-text">No credit notes found</div>
                <div className="text-[11px]">
                  {counts.total === 0
                    ? "This supplier currently has no available credit notes."
                    : "No credit notes match the current search or status filter."}
                </div>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-surface-alt/95 backdrop-blur-xs border-b border-border z-1">
                  <tr className="text-[10.5px] font-bold text-text-muted uppercase select-none">
                    <th className="py-2.5 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={isAllVisibleSelected}
                        onChange={toggleSelectAll}
                        disabled={approvedVisibleNotes.length === 0}
                        className="size-3.5 rounded border-border text-emerald-600 focus:ring-emerald-500 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          approvedVisibleNotes.length === 0
                            ? "No approved credit notes visible to select"
                            : "Select/Deselect visible approved credit notes"
                        }
                      />
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[220px]">Credit Note #</th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[95px]">Date</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[130px]">
                      Status / Approval
                    </th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap min-w-[110px]">
                      Total Amount
                    </th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap min-w-[125px]">
                      Available Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {creditNotes.map((note) => {
                    const id = note._id || note.id;
                    const isSelected = selectedNotesMap.has(id);
                    const isApproved = Boolean(note.isApproved || note.status === "APPROVED");
                    const bal = Number(note.balanceAmount || 0);
                    const total = Number(note.totalAmount || 0);

                    return (
                      <tr
                        key={id}
                        onClick={() => {
                          if (isApproved) toggleSelect(note);
                        }}
                        className={cn(
                          isApproved
                            ? "hover:bg-surface-hover/60 cursor-pointer transition-colors"
                            : "opacity-60 cursor-not-allowed bg-surface-alt/20",
                          isSelected && "bg-emerald-500/10 dark:bg-emerald-500/15"
                        )}
                        title={!isApproved ? "Only approved credit notes can be applied" : undefined}
                      >
                        <td
                          className="py-2.5 px-3 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isApproved ? (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(note)}
                              className="size-3.5 rounded border-border text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          ) : (
                            <span
                              className="text-[11px] font-bold text-text-muted select-none"
                              title="Unapproved credit note cannot be selected"
                            >
                              —
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-text flex items-center gap-1.5 whitespace-nowrap">
                            <Receipt className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingCreditNoteId(id);
                              }}
                              className="whitespace-nowrap tracking-tight text-primary hover:underline hover:text-primary-hover focus:outline-none text-left cursor-pointer transition-colors"
                              title="Click to view full credit note details"
                            >
                              {note.creditNoteNo}
                            </button>
                          </div>
                          {note.sourceReturnNo && (
                            <div className="text-[10px] text-text-muted mt-0.5 whitespace-nowrap">
                              Ref: #{note.sourceReturnNo}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-text-muted text-[11px] whitespace-nowrap">
                          {formatDate(note.issueDate || note.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {getStatusBadge(note)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-text-muted text-[11px] whitespace-nowrap">
                          {formatCurrency(total)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatCurrency(bal)}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Sentinel Row for Infinite Scroll Observer */}
                  <tr ref={sentinelRef}>
                    <td colSpan={6} className="py-2.5 text-center text-text-muted bg-surface/50">
                      {loadingMore ? (
                        <div className="flex items-center justify-center gap-2 py-1 text-xs font-medium">
                          <Loader2 className="size-3.5 animate-spin text-primary" />
                          <span>Loading more credit notes...</span>
                        </div>
                      ) : !hasMore && creditNotes.length > 0 ? (
                        <span className="text-[10.5px] text-text-muted/60 font-medium">
                          All {creditNotes.length} credit notes loaded
                        </span>
                      ) : null}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          {/* Multi-Page Selected Summary Card */}
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0">
                {selectedSummary.count}
              </div>
              <div>
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  {selectedSummary.count === 0
                    ? "No credit notes selected"
                    : `${selectedSummary.count} Credit Note${selectedSummary.count === 1 ? "" : "s"} Selected`}
                </div>
                <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  {selectedSummary.count === 0
                    ? "Select checkboxes above to deduct credit note balances from bills"
                    : "Selection preserved across infinite scroll & filters"}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase font-bold text-emerald-700/80 dark:text-emerald-300/80 tracking-wider">
                Total Credit Selected
              </div>
              <div className="text-base font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                {formatCurrency(selectedSummary.totalAmount)}
              </div>
            </div>
          </div>
        </UIModalBody>

        <UIModalFooter className="justify-end bg-surface-alt/40 border-t border-border gap-2">
          <UIButton variant="outline" size="sm" onClick={onClose} className="font-bold text-xs">
            Cancel
          </UIButton>
          <UIButton
            variant="primary"
            size="sm"
            onClick={handleConfirm}
            disabled={selectedSummary.count === 0}
            className="font-bold text-xs bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white"
            leftIcon={<CheckCircle2 className="size-4" />}
          >
            Apply Credit Notes ({formatCurrency(selectedSummary.totalAmount)})
          </UIButton>
        </UIModalFooter>
      </UIModal>

      {/* Credit Note Detail View Dialog */}
      {viewingCreditNoteId && (
        <CreditNoteDetailsDialog
          isOpen={Boolean(viewingCreditNoteId)}
          creditNoteId={viewingCreditNoteId}
          onClose={() => setViewingCreditNoteId(null)}
        />
      )}
    </>
  );
};

export default SupplierCreditNotesModal;
