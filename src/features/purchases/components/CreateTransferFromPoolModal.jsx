// src/features/purchases/components/CreateTransferFromPoolModal.jsx

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Truck,
  ArrowRight,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Boxes,
  RefreshCw,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UIAlert,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UILoadingState,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import purchaseBillService from "../services/purchaseBillService";

const ALLOCATION_BADGE_MAP = {
  READY: { label: "Ready", color: "success" },
  PARTIAL: { label: "Partial Stock", color: "warning" },
  OUT_OF_STOCK: { label: "Out of Stock", color: "error" },
  UNLINKED_PRODUCT: { label: "Unlinked Product", color: "error" },
};

export const CreateTransferFromPoolModal = ({
  isOpen,
  onClose,
  requestIds = [],
  isBusinessLevel = true,
  activeBranchId = "",
  initialSourceBranchId = "",
  onDispatched,
}) => {
  return (
    <UIModal isOpen={isOpen} onClose={onClose} size="2xl">
      <UIModalHeader onClose={onClose}>
        <div className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Truck className="size-4.5" />
          </div>
          <div>
            <UIModalTitle>Create Transfer Orders from Request Pool</UIModalTitle>
            <UIModalDescription>
              Groups selected requests by requesting branch and auto-allocates sellable FEFO batches from the source store.
            </UIModalDescription>
          </div>
        </div>
      </UIModalHeader>

      {isOpen && (
        <CreateTransferFromPoolBody
          key={`${requestIds.join(",")}:${initialSourceBranchId}`}
          onClose={onClose}
          requestIds={requestIds}
          isBusinessLevel={isBusinessLevel}
          activeBranchId={activeBranchId}
          initialSourceBranchId={initialSourceBranchId}
          onDispatched={onDispatched}
        />
      )}
    </UIModal>
  );
};

const CreateTransferFromPoolBody = ({
  onClose,
  requestIds = [],
  isBusinessLevel = true,
  activeBranchId = "",
  initialSourceBranchId = "",
  onDispatched,
}) => {
  const latestPreviewReqRef = useRef(0);
  const initialSource =
    initialSourceBranchId || (!isBusinessLevel && activeBranchId ? activeBranchId : "");

  const [sourceBranchId, setSourceBranchId] = useState(initialSource);
  const [fallbackDestinationBranchId, setFallbackDestinationBranchId] = useState("");
  const [itemQuantities, setItemQuantities] = useState({});
  const [remarks, setRemarks] = useState("");

  const [preview, setPreview] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState(null);
  const isSubmitting = Boolean(submittingStatus);
  const [error, setError] = useState("");

  const fetchPreview = useCallback(
    async ({ srcId, fallbackId, quantities } = {}) => {
      if (!Array.isArray(requestIds) || requestIds.length === 0) return;

      const reqSeq = ++latestPreviewReqRef.current;
      setIsLoadingPreview(true);
      setError("");

      try {
        const res = await purchaseBillService.previewRequestPoolTransfer({
          requestIds,
          sourceBranchId: srcId || undefined,
          fallbackDestinationBranchId: fallbackId || undefined,
          itemQuantities: quantities && Object.keys(quantities).length > 0 ? quantities : undefined,
        });
        if (latestPreviewReqRef.current !== reqSeq) return;

        const data = res?.data?.data || null;
        setPreview(data);
        if (data?.sourceBranch?.id && !srcId) {
          setSourceBranchId(data.sourceBranch.id);
        }
      } catch (err) {
        if (latestPreviewReqRef.current !== reqSeq) return;
        setPreview(null);
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to calculate FEFO batch allocation for transfer"
        );
      } finally {
        if (latestPreviewReqRef.current === reqSeq) {
          setIsLoadingPreview(false);
        }
      }
    },
    [requestIds]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPreview({ srcId: initialSource });
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchPreview, initialSource]);

  const branchOptions = useMemo(
    () =>
      (preview?.branches || []).map((b) => ({
        value: b.id,
        label: b.branchCode ? `${b.name} (${b.branchCode})` : b.name,
      })),
    [preview?.branches]
  );

  const fallbackBranchOptions = useMemo(
    () => [
      { value: "", label: "Keep unassigned items skipped" },
      ...(preview?.branches || [])
        .filter((b) => String(b.id) !== String(sourceBranchId))
        .map((b) => ({
          value: b.id,
          label: b.branchCode ? `${b.name} (${b.branchCode})` : b.name,
        })),
    ],
    [preview?.branches, sourceBranchId]
  );

  const handleSourceBranchChange = (nextSourceId) => {
    const resolved = nextSourceId || "";
    setSourceBranchId(resolved);
    if (resolved && resolved === fallbackDestinationBranchId) {
      setFallbackDestinationBranchId("");
    }
    fetchPreview({
      srcId: resolved,
      fallbackId: resolved === fallbackDestinationBranchId ? "" : fallbackDestinationBranchId,
      quantities: itemQuantities,
    });
  };

  const handleFallbackDestChange = (nextFallbackId) => {
    const resolved = nextFallbackId || "";
    setFallbackDestinationBranchId(resolved);
    fetchPreview({
      srcId: sourceBranchId,
      fallbackId: resolved,
      quantities: itemQuantities,
    });
  };

  const handleQtyCommit = (requestId, nextVal, currentVal) => {
    const clean = Math.max(1, Math.round(Number(nextVal) || 1));
    if (clean === currentVal) return;
    const nextMap = { ...itemQuantities, [requestId]: clean };
    setItemQuantities(nextMap);
    fetchPreview({
      srcId: sourceBranchId,
      fallbackId: fallbackDestinationBranchId,
      quantities: nextMap,
    });
  };

  const handleCreateTransfer = async (targetStatus = "DRAFT") => {
    if (!preview?.sourceBranch?.id || !preview?.summary?.totalAllocatedUnits) return;
    setSubmittingStatus(targetStatus);
    setError("");
    try {
      const res = await purchaseBillService.convertRequestPoolToTransferOrders({
        requestIds,
        sourceBranchId: preview.sourceBranch.id,
        fallbackDestinationBranchId: fallbackDestinationBranchId || undefined,
        remarks: remarks.trim() || undefined,
        itemQuantities:
          Object.keys(itemQuantities).length > 0 ? itemQuantities : undefined,
        status: targetStatus,
      });
      const result = res?.data?.data || {};
      onDispatched?.(result);
      onClose?.();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to create transfer orders"
      );
    } finally {
      setSubmittingStatus(null);
    }
  };

  const summary = preview?.summary || {};
  const canDispatch =
    !isLoadingPreview &&
    !isSubmitting &&
    Number(summary.branchOrderCount || 0) > 0 &&
    Number(summary.totalAllocatedUnits || 0) > 0;

  return (
    <>
      <UIModalBody className="space-y-4 max-h-[68vh] overflow-y-auto">
        {error && (
          <UIAlert variant="error" title="Transfer Preview / Dispatch Error">
            {error}
          </UIAlert>
        )}

        {/* Source Branch + Remarks Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-xl border border-border bg-surface-alt/50 p-3">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
              Source Branch (Dispatch From)
            </label>
            <UISelect
              size="md"
              value={sourceBranchId}
              onChange={handleSourceBranchChange}
              options={branchOptions}
              disabled={!isBusinessLevel || isLoadingPreview || branchOptions.length === 0}
              isSearchable
              searchPlaceholder="Search supplying branch..."
              placeholder="Select source branch..."
            />
          </div>

          <div className="md:col-span-7">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
              Transfer Remarks (Optional)
            </label>
            <UIInput
              size="md"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Store replenishment from Request Pool"
            />
          </div>

          {(preview?.unassignedItems?.length > 0 || fallbackDestinationBranchId) && (
            <div className="md:col-span-12 pt-1 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs text-warning font-medium flex items-center gap-1.5">
                <AlertTriangle className="size-3.5 shrink-0" />
                {preview?.unassignedItems?.length || 0} selected request(s) had no branch assigned. Choose a fallback destination branch:
              </span>
              <div className="w-full sm:w-64 shrink-0">
                <UISelect
                  size="sm"
                  value={fallbackDestinationBranchId}
                  onChange={handleFallbackDestChange}
                  options={fallbackBranchOptions}
                  isSearchable
                  placeholder="Route unassigned requests to..."
                />
              </div>
            </div>
          )}
        </div>

        {/* Loading State */}
        {isLoadingPreview && !preview && (
          <UILoadingState
            message="Calculating FEFO batch availability across requesting branches..."
          />
        )}

        {/* Summary Strip & Destination Branch Groups */}
        {preview && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 font-semibold text-text">
                  <Boxes className="size-4 text-primary" />
                  <span className="font-mono tabular-nums">{summary.branchOrderCount || 0}</span>{" "}
                  Transfer Order{summary.branchOrderCount === 1 ? "" : "s"}
                </span>
                <span className="text-text-muted">|</span>
                <span className="text-text-muted">
                  Allocated:{" "}
                  <strong className="font-mono tabular-nums text-text">
                    {summary.totalAllocatedUnits || 0}
                  </strong>{" "}
                  /{" "}
                  <span className="font-mono tabular-nums">
                    {summary.totalRequestedUnits || 0}
                  </span>{" "}
                  units
                </span>
                {summary.outOfStockCount > 0 && (
                  <UIBadge variant="soft" color="warning" size="xs">
                    {summary.outOfStockCount} out of stock (kept in pool)
                  </UIBadge>
                )}
                {summary.skippedSameBranchCount > 0 && (
                  <UIBadge variant="soft" color="neutral" size="xs">
                    {summary.skippedSameBranchCount} already in source branch
                  </UIBadge>
                )}
              </div>

              <UIButton
                type="button"
                size="xs"
                variant="ghost"
                disabled={isLoadingPreview}
                startIcon={
                  <RefreshCw
                    className={cn("size-3.5", isLoadingPreview && "animate-spin")}
                  />
                }
                onClick={() =>
                  fetchPreview({
                    srcId: sourceBranchId,
                    fallbackId: fallbackDestinationBranchId,
                    quantities: itemQuantities,
                  })
                }
              >
                Re-check Stock
              </UIButton>
            </div>

            {preview.skippedSameBranchItems?.length > 0 && (
              <UIAlert variant="info" title="Same-Branch Requests Excluded">
                {preview.skippedSameBranchItems.length} request(s) already belong to{" "}
                <strong>{preview.sourceBranch?.name}</strong> and will not be self-transferred.
              </UIAlert>
            )}

            {preview.groups?.length === 0 ? (
              <UIAlert variant="warning" title="No Destination Branches Ready">
                Selected items do not have an eligible destination branch different from{" "}
                <strong>{preview.sourceBranch?.name}</strong>.
              </UIAlert>
            ) : (
              <div className="space-y-3">
                {preview.groups.map((group) => {
                  const hasTransferable = group.allocatedUnits > 0;
                  return (
                    <div
                      key={group.destinationBranchId}
                      className={cn(
                        "rounded-xl border overflow-hidden",
                        hasTransferable
                          ? "border-border bg-surface"
                          : "border-border/70 bg-surface-alt/30 opacity-85"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-alt/80 px-3.5 py-2.5 border-b border-border/80">
                        <div className="flex items-center gap-2 text-xs font-bold text-text">
                          <Building2 className="size-4 text-primary shrink-0" />
                          <span>{preview.sourceBranch?.name}</span>
                          <ArrowRight className="size-3.5 text-text-muted shrink-0" />
                          <span className="text-primary">{group.destinationBranch?.name}</span>
                          {group.destinationBranch?.branchCode && (
                            <UIBadge variant="outline" color="neutral" size="xs">
                              {group.destinationBranch.branchCode}
                            </UIBadge>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <UIBadge
                            variant="soft"
                            color={hasTransferable ? "success" : "error"}
                            size="xs"
                          >
                            {hasTransferable
                              ? `${group.transferableRequestIds.length} item(s) • ${group.allocatedUnits} units`
                              : "No stock available"}
                          </UIBadge>
                        </div>
                      </div>

                      <UITable className="w-full text-xs">
                        <UITableHeader>
                          <UITableRow className="bg-bg/70 text-[10.5px] uppercase tracking-wider text-text-muted">
                            <UITableHead>Medicine</UITableHead>
                            <UITableHead align="center" className="w-24">
                              Req Qty
                            </UITableHead>
                            <UITableHead align="center" className="w-24">
                              Source Stock
                            </UITableHead>
                            <UITableHead>FEFO Batches Selected</UITableHead>
                            <UITableHead align="center" className="w-28">
                              Dispatch Qty
                            </UITableHead>
                            <UITableHead align="right" className="w-28">
                              Status
                            </UITableHead>
                          </UITableRow>
                        </UITableHeader>
                        <UITableBody>
                          {group.items.map((item) => {
                            const statusMeta = ALLOCATION_BADGE_MAP[item.allocationStatus] || {
                              label: item.allocationStatus,
                              color: "neutral",
                            };
                            return (
                              <UITableRow key={item.requestId}>
                                <UITableCell>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold text-text">
                                      {item.productName}
                                    </span>
                                    {item.priority === "URGENT" && (
                                      <UIBadge variant="soft" color="error" size="xs">
                                        Urgent
                                      </UIBadge>
                                    )}
                                  </div>
                                  <div className="text-[10.5px] font-mono text-text-muted">
                                    {[item.pack, item.sku, item.poNumber]
                                      .filter(Boolean)
                                      .join(" • ") || "—"}
                                  </div>
                                </UITableCell>

                                <UITableCell align="center">
                                  <input
                                    type="number"
                                    min="1"
                                    defaultValue={item.desiredQty}
                                    key={`tr-qty-${item.requestId}-${item.desiredQty}`}
                                    onBlur={(e) =>
                                      handleQtyCommit(
                                        item.requestId,
                                        e.target.value,
                                        item.desiredQty
                                      )
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.currentTarget.blur();
                                      }
                                    }}
                                    className="w-16 h-8 rounded-md border border-border bg-bg px-1.5 text-center font-mono font-bold text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
                                  />
                                </UITableCell>

                                <UITableCell align="center">
                                  <span className="font-mono tabular-nums text-text-muted">
                                    {item.availableInSource}
                                  </span>
                                </UITableCell>

                                <UITableCell>
                                  {item.allocations?.length > 0 ? (
                                    <div className="flex flex-wrap gap-1">
                                      {item.allocations.map((alloc) => (
                                        <span
                                          key={`${item.requestId}-${alloc.batch}`}
                                          className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-alt px-1.5 py-0.5 font-mono text-[10.5px] text-text"
                                        >
                                          <span className="font-bold">{alloc.batchNo}</span>
                                          {alloc.expiryDate && (
                                            <span className="text-text-muted">
                                              ({alloc.expiryDate})
                                            </span>
                                          )}
                                          <span className="text-primary font-bold">
                                            ×{alloc.transferQty}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-error font-medium">
                                      {item.allocationStatus === "UNLINKED_PRODUCT"
                                        ? "Not matched to workspace catalog product"
                                        : `No sellable stock in ${preview.sourceBranch?.name}`}
                                    </span>
                                  )}
                                </UITableCell>

                                <UITableCell align="center">
                                  <span
                                    className={cn(
                                      "font-mono font-bold tabular-nums",
                                      item.allocatedQty > 0 ? "text-primary" : "text-error"
                                    )}
                                  >
                                    {item.allocatedQty}
                                  </span>
                                </UITableCell>

                                <UITableCell align="right">
                                  <UIBadge
                                    variant="soft"
                                    color={statusMeta.color}
                                    size="xs"
                                  >
                                    {statusMeta.label}
                                  </UIBadge>
                                </UITableCell>
                              </UITableRow>
                            );
                          })}
                        </UITableBody>
                      </UITable>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </UIModalBody>

      <UIModalFooter className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-text-muted flex items-center gap-1.5">
          {canDispatch ? (
            <>
              <CheckCircle2 className="size-4 text-primary shrink-0" />
              <span>
                Ready to dispatch{" "}
                <strong className="text-text">{summary.branchOrderCount}</strong> branch
                transfer order{summary.branchOrderCount === 1 ? "" : "s"}.
              </span>
            </>
          ) : (
            <span>Adjust source branch or quantities to allocate stock.</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </UIButton>
          <UIButton
            type="button"
            variant="outline"
            size="md"
            loading={submittingStatus === "IN_TRANSIT"}
            disabled={!canDispatch}
            startIcon={<Truck className="size-4" />}
            onClick={() => handleCreateTransfer("IN_TRANSIT")}
          >
            Dispatch Now
          </UIButton>
          <UIButton
            type="button"
            variant="primary"
            size="md"
            loading={submittingStatus === "DRAFT"}
            disabled={!canDispatch}
            startIcon={<Truck className="size-4" />}
            onClick={() => handleCreateTransfer("DRAFT")}
          >
            {Number(summary.branchOrderCount || 0) === 1
              ? "Create Draft & Edit Products"
              : `Create ${summary.branchOrderCount || 0} Draft Orders`}
          </UIButton>
        </div>
      </UIModalFooter>
    </>
  );
};

export default CreateTransferFromPoolModal;
