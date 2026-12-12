import React, { useEffect, useMemo, useState } from "react";
import { Archive, Loader2, Sparkles } from "lucide-react";
import {
  UIBadge,
  UIButton,
  UICheckbox,
  UIModal,
  UIModalBody,
  UIModalFooter,
  UIModalHeader,
  UIModalTitle,
  UITable,
  UITableBody,
  UITableCell,
  UITableHead,
  UITableHeader,
  UITableRow,
  UITabs,
} from "@/components/ui";
import { cn } from "@/lib/utils";

const cleanBatchNo = (val) =>
  String(val || "")
    .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
    .trim();

export const FreshStockIngestModal = ({
  isOpen,
  onClose,
  destination = "STOCK_MATRIX",
  onChangeDestination,
  facilityName = "Active Facility",
  referenceNo = "",
  items = [],
  ingestedItemKeys = [],
  itemDestinations = [],
  isSubmitting = false,
  onConfirm,
}) => {
  const destLookup = useMemo(
    () => new Map((itemDestinations || []).map((d) => [String(d.itemKey), d.destination])),
    [itemDestinations]
  );

  const normalizedItems = useMemo(() => {
    const ingestedSet = new Set((ingestedItemKeys || []).map((k) => String(k)));
    return (items || []).map((item, idx) => {
      const batch = cleanBatchNo(item.batch || item.batchNo) || "—";
      const fallbackKey = `item-${idx}:${item.productId || ""}:${batch === "—" ? "" : batch}`;
      const key = String(item._id || item.id || fallbackKey);
      const alreadyDone =
        ingestedSet.has(key) ||
        (item._id && ingestedSet.has(String(item._id))) ||
        (item.id && ingestedSet.has(String(item.id)));
      const doneDestination =
        destLookup.get(key) ||
        (item._id && destLookup.get(String(item._id))) ||
        null;

      return {
        key,
        name: item.name || item.productName || "Product",
        batch,
        expiry: item.expiry || "—",
        qty: Number(item.qty ?? item.returnQty ?? 0),
        alreadyDone: Boolean(alreadyDone),
        doneDestination,
      };
    });
  }, [items, ingestedItemKeys, destLookup]);

  const selectableKeys = useMemo(
    () => normalizedItems.filter((it) => !it.alreadyDone).map((it) => it.key),
    [normalizedItems]
  );

  const [selectedKeys, setSelectedKeys] = useState([]);

  useEffect(() => {
    if (isOpen) {
      setSelectedKeys(selectableKeys);
    }
  }, [isOpen, selectableKeys]);

  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const selectedItems = normalizedItems.filter((it) => selectedSet.has(it.key));
  const selectedUnits = selectedItems.reduce((sum, it) => sum + it.qty, 0);

  const isAllSelected =
    selectableKeys.length > 0 && selectableKeys.every((k) => selectedSet.has(k));
  const isSomeSelected =
    selectableKeys.some((k) => selectedSet.has(k)) && !isAllSelected;

  const toggleAll = () => {
    if (isAllSelected) setSelectedKeys([]);
    else setSelectedKeys(selectableKeys);
  };

  const toggleItem = (key) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const isScrap = destination === "SCRAP_BIN";

  return (
    <UIModal
      isOpen={isOpen}
      onClose={() => !isSubmitting && onClose?.()}
      size="md"
    >
      <UIModalHeader className="px-4 py-2.5 border-b border-border">
        <div className="flex items-center justify-between gap-2 pr-6">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={cn(
                "size-7 rounded-lg flex items-center justify-center shrink-0",
                isScrap
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              )}
            >
              {isScrap ? <Archive className="size-3.5" /> : <Sparkles className="size-3.5" />}
            </span>
            <div className="min-w-0">
              <UIModalTitle className="text-sm font-bold text-text truncate">
                Import Fresh Stock
              </UIModalTitle>
              <div className="text-[11px] text-text-muted truncate">
                {facilityName}
                {referenceNo ? ` • #${referenceNo}` : ""}
              </div>
            </div>
          </div>
          <UIBadge variant="soft" color={isScrap ? "warning" : "success"} size="xs">
            {selectedItems.length}/{selectableKeys.length} selected · +{selectedUnits}
          </UIBadge>
        </div>
      </UIModalHeader>

      <UIModalBody className="px-4 py-3 space-y-2.5">
        <div className="space-y-1.5">
          <UITabs
            variant="segmented"
            size="sm"
            fullWidth
            activeTab={destination}
            onChange={(val) => !isSubmitting && onChangeDestination?.(val)}
            tabs={[
              {
                id: "STOCK_MATRIX",
                label: "Keep in Current",
                icon: Sparkles,
                disabled: isSubmitting,
              },
              {
                id: "SCRAP_BIN",
                label: "Move to Scrap Bin",
                icon: Archive,
                disabled: isSubmitting,
              },
            ]}
          />
          <p className="text-[11px] text-text-muted px-0.5 leading-snug">
            {isScrap
              ? "Quarantines checked items in Scrap Bin ([FRESH_RETURN]), isolated from billing."
              : "Adds checked items to active shelf inventory in Stock Matrix for immediate billing."}
          </p>
        </div>

        <div className="border border-border rounded-lg overflow-hidden max-h-44 overflow-y-auto">
          <UITable containerClassName="rounded-none border-0 shadow-none">
            <UITableHeader>
              <UITableRow className="bg-surface-alt/70">
                <UITableHead className="py-1.5 px-2.5 w-8 text-center">
                  <div className="flex items-center justify-center">
                    <UICheckbox
                      checked={isAllSelected}
                      indeterminate={isSomeSelected}
                      onChange={toggleAll}
                      disabled={isSubmitting || selectableKeys.length === 0}
                      size="sm"
                      color={isScrap ? "warning" : "primary"}
                      aria-label="Select all fresh items"
                    />
                  </div>
                </UITableHead>
                <UITableHead className="py-1.5 px-2 text-[10.5px]">Product</UITableHead>
                <UITableHead className="py-1.5 px-2 text-[10.5px] font-mono">Batch</UITableHead>
                <UITableHead className="py-1.5 px-2 text-[10.5px] text-center">Exp</UITableHead>
                <UITableHead className="py-1.5 px-2.5 text-[10.5px] text-right">Qty</UITableHead>
              </UITableRow>
            </UITableHeader>
            <UITableBody>
              {normalizedItems.map((item) => {
                const isChecked = selectedSet.has(item.key);
                return (
                  <UITableRow
                    key={item.key}
                    onClick={() => !item.alreadyDone && !isSubmitting && toggleItem(item.key)}
                    className={cn(
                      "transition-colors",
                      item.alreadyDone
                        ? "opacity-55 bg-surface-alt/30"
                        : "hover:bg-surface-hover/50 cursor-pointer"
                    )}
                  >
                    <UITableCell
                      className="py-1.5 px-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-center">
                        <UICheckbox
                          checked={item.alreadyDone ? false : isChecked}
                          onChange={() => toggleItem(item.key)}
                          disabled={item.alreadyDone || isSubmitting}
                          size="sm"
                          color={isScrap ? "warning" : "primary"}
                          aria-label={`Select ${item.name}`}
                        />
                      </div>
                    </UITableCell>
                    <UITableCell className="py-1.5 px-2 text-xs font-medium text-text">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate max-w-[165px]" title={item.name}>
                          {item.name}
                        </span>
                        {item.alreadyDone && (
                          <UIBadge
                            variant="soft"
                            color={item.doneDestination === "SCRAP_BIN" ? "warning" : "success"}
                            size="xs"
                          >
                            {item.doneDestination === "SCRAP_BIN" ? "Scrap" : "Matrix"}
                          </UIBadge>
                        )}
                      </div>
                    </UITableCell>
                    <UITableCell className="py-1.5 px-2 text-[11px] font-mono text-text-muted">
                      {item.batch}
                    </UITableCell>
                    <UITableCell className="py-1.5 px-2 text-[11px] font-mono text-center text-text-muted">
                      {item.expiry}
                    </UITableCell>
                    <UITableCell
                      className={cn(
                        "py-1.5 px-2.5 text-xs font-mono font-bold text-right",
                        item.alreadyDone
                          ? "text-text-muted"
                          : isScrap
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      )}
                    >
                      +{item.qty}
                    </UITableCell>
                  </UITableRow>
                );
              })}
            </UITableBody>
          </UITable>
        </div>
      </UIModalBody>

      <UIModalFooter className="px-4 py-2.5 border-t border-border">
        <div className="flex items-center justify-end gap-2 w-full">
          <UIButton
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </UIButton>
          <UIButton
            variant={isScrap ? "warning" : "success"}
            size="sm"
            onClick={() => onConfirm?.(selectedKeys)}
            disabled={isSubmitting || selectedKeys.length === 0}
            startIcon={
              isSubmitting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : isScrap ? (
                <Archive className="size-3.5" />
              ) : (
                <Sparkles className="size-3.5" />
              )
            }
            className="font-bold"
          >
            {isSubmitting
              ? isScrap
                ? "Moving..."
                : "Importing..."
              : isScrap
              ? `Move to Scrap Bin (${selectedItems.length})`
              : `Keep in Current (${selectedItems.length})`}
          </UIButton>
        </div>
      </UIModalFooter>
    </UIModal>
  );
};

export default FreshStockIngestModal;
