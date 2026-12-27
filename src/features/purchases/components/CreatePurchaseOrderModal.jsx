// src/features/purchases/components/CreatePurchaseOrderModal.jsx

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Trash2,
  Truck,
  Info,
  Search,
  Loader2,
  Sparkles,
  Package,
} from "lucide-react";
import {
  UIModal,
  UIButton,
  UISelect,
  UIInput,
  UIBadge,
  UIAlert,
} from "@/components/ui";
import { PermissionGate } from "@/components/common/PermissionGate";
import workspaceProductService from "@/features/workspace-products/services/workspaceProductService";
import supplierService from "@/features/parties/suppliers/services/supplierService";
import purchaseBillService from "../services/purchaseBillService";

const EMPTY_ITEM = () => ({
  productName: "",
  pack: "",
  sku: "",
  hsn: "3004",
  orderedQty: "10",
  rate: "",
  mrp: 0,
});

const formatCurrency = (val) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const normalizeKey = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const FuzzyProductSearchInput = ({
  value,
  supplierId,
  onChangeText,
  onSelectProduct,
  placeholder = "Type medicine name to search...",
}) => {
  const inputRef = useRef(null);
  const requestIdRef = useRef(0);

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [rect, setRect] = useState(null);

  const updateRect = () => {
    if (!inputRef.current) return;
    const r = inputRef.current.getBoundingClientRect();
    setRect({
      top: r.bottom + 4,
      left: r.left,
      width: Math.max(r.width, 320),
    });
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    updateRect();
    const handleMove = () => updateRect();
    window.addEventListener("scroll", handleMove, true);
    window.addEventListener("resize", handleMove);
    return () => {
      window.removeEventListener("scroll", handleMove, true);
      window.removeEventListener("resize", handleMove);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const q = String(value || "").trim();
    if (q.length < 2) {
      requestIdRef.current += 1;
      return undefined;
    }

    const timer = setTimeout(async () => {
      const reqId = ++requestIdRef.current;
      setIsLoading(true);
      const cleaned = q.replace(/[^a-zA-Z0-9]/g, "").trim() || q;

      try {
        const [wsRes, fuzzyRes, supRes] = await Promise.allSettled([
          workspaceProductService.getWorkspaceProducts({
            search: cleaned,
            limit: 10,
            summary: true,
          }),
          workspaceProductService.searchBeforeCreateWorkspaceProduct({
            name: q,
          }),
          supplierId
            ? supplierService.getPanelInventory({
                supplierId,
                search: q,
                limit: 8,
              })
            : Promise.resolve(null),
        ]);

        if (reqId !== requestIdRef.current) return;

        const merged = [];
        const seen = new Set();
        const pushUnique = (entry) => {
          const key = normalizeKey(entry.productName);
          if (!key || seen.has(key)) return;
          seen.add(key);
          merged.push(entry);
        };

        // 1. Connected Supplier's live stock matches
        if (supRes.status === "fulfilled" && supRes.value) {
          const invItems = supRes.value?.data?.data?.items || [];
          for (const it of invItems) {
            pushUnique({
              id: `sup-${it.id}`,
              source: "SUPPLIER",
              productName: it.productName,
              pack: it.pack || "",
              sku: it.sku || "",
              hsn: it.hsn || "3004",
              rate: Number(it.ptr) || 0,
              mrp: Number(it.mrp) || 0,
              availQty: Number(it.qty) || 0,
            });
          }
        }

        // 2. Workspace catalog matches (flexible pattern search)
        if (wsRes.status === "fulfilled") {
          const data = wsRes.value?.data?.data;
          const wsList = Array.isArray(data?.products)
            ? data.products
            : Array.isArray(data)
              ? data
              : [];
          for (const p of wsList) {
            pushUnique({
              id: `ws-${p._id || p.id}`,
              source: "WORKSPACE",
              productName: p.name || p.productName || "",
              pack: p.pack || p.packaging || "",
              sku: p.productCode || p.sku || "",
              hsn:
                (typeof p.hsn === "object" ? p.hsn?.code : p.hsn) ||
                p.hsnCode ||
                "3004",
              rate: Number(p.ptr || p.purchaseRate || p.price || p.rate || 0),
              mrp: Number(p.mrp || 0),
            });
          }
        }

        // 3. Fuse.js fuzzy suggestions across Global + Workspace catalog
        if (fuzzyRes.status === "fulfilled") {
          const fData = fuzzyRes.value?.data?.data || {};
          const candidates = [
            ...(fData.matched && fData.productName
              ? [
                  {
                    name: fData.productName,
                    confidence: fData.confidence,
                    productSource: fData.productSource,
                  },
                ]
              : []),
            ...(Array.isArray(fData.suggestions) ? fData.suggestions : []),
          ];
          for (const s of candidates) {
            pushUnique({
              id: `fz-${s.productId || s.name}`,
              source: "FUZZY",
              productName: s.name || s.productName || "",
              pack: s.pack || s.packaging || "",
              sku: s.productCode || s.sku || "",
              hsn: s.hsnCode || "3004",
              rate: Number(s.ptr || s.purchaseRate || s.rate || 0),
              mrp: Number(s.mrp || 0),
              confidence: Number(s.confidence) || 0,
            });
          }
        }

        setResults(merged.slice(0, 14));
        setHighlightedIdx(0);
      } finally {
        if (reqId === requestIdRef.current) setIsLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [value, supplierId, isOpen]);

  const handleSelect = (item) => {
    onSelectProduct(item);
    setIsOpen(false);
    setResults([]);
  };

  const handleKeyDown = (e) => {
    if (!isOpen || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      const choice = results[highlightedIdx];
      if (choice) {
        e.preventDefault();
        handleSelect(choice);
      }
    } else if (e.key === "Escape") {
      e.stopPropagation();
      setIsOpen(false);
    }
  };

  const dropdown =
    isOpen && rect && String(value || "").trim().length >= 2
      ? createPortal(
          <div
            style={{
              position: "fixed",
              top: `${Math.min(rect.top, window.innerHeight - 280)}px`,
              left: `${Math.min(rect.left, window.innerWidth - rect.width - 12)}px`,
              width: `${Math.min(rect.width, window.innerWidth - 24)}px`,
              zIndex: 10050,
            }}
            onMouseDown={(e) => e.stopPropagation()}
            className="rounded-xl border border-border bg-surface shadow-2xl overflow-hidden text-xs font-sans"
          >
            {isLoading ? (
              <div className="flex items-center gap-2 px-3 py-3 text-text-muted">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span>Searching products & supplier stock...</span>
              </div>
            ) : results.length === 0 ? (
              <div className="px-3 py-3 text-text-muted">
                No close catalog matches for <strong className="text-text">{value}</strong>. You can keep this name as a custom item.
              </div>
            ) : (
              <div className="max-h-[260px] overflow-y-auto divide-y divide-border/50">
                {results.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(item);
                    }}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    className={
                      idx === highlightedIdx
                        ? "w-full text-left px-3 py-2 bg-primary-soft/70 flex items-center justify-between gap-2 cursor-pointer"
                        : "w-full text-left px-3 py-2 hover:bg-surface-hover/70 flex items-center justify-between gap-2 cursor-pointer"
                    }
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {item.source === "SUPPLIER" ? (
                          <Package className="size-3 text-success shrink-0" />
                        ) : item.source === "FUZZY" ? (
                          <Sparkles className="size-3 text-primary shrink-0" />
                        ) : (
                          <Search className="size-3 text-text-muted shrink-0" />
                        )}
                        <span className="font-semibold text-text truncate">
                          {item.productName}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-text-muted font-mono truncate mt-0.5 pl-4.5">
                        {[
                          item.pack,
                          item.source === "SUPPLIER" ? `Stock: ${item.availQty}` : "",
                          item.rate > 0 ? `Rate: ₹${formatCurrency(item.rate)}` : "",
                          item.source === "FUZZY" && item.confidence > 0
                            ? `${Math.round(item.confidence)}% match`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" • ") || "Catalog match"}
                      </div>
                    </div>
                    <span
                      className={
                        item.source === "SUPPLIER"
                          ? "shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-success-soft text-success"
                          : item.source === "FUZZY"
                            ? "shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-primary-soft text-primary"
                            : "shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-surface-alt text-text-muted"
                      }
                    >
                      {item.source === "SUPPLIER"
                        ? "Supplier"
                        : item.source === "FUZZY"
                          ? "Fuzzy"
                          : "Catalog"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative w-full">
      <UIInput
        ref={inputRef}
        type="text"
        required
        size="sm"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        startIcon={<Search className="size-3.5 text-text-muted" />}
        onFocus={() => {
          updateRect();
          setIsOpen(true);
        }}
        onBlur={() => {
          setTimeout(() => setIsOpen(false), 120);
        }}
        onChange={(e) => {
          const next = e.target.value;
          onChangeText(next);
          if (String(next || "").trim().length < 2) {
            requestIdRef.current += 1;
            setResults([]);
            setIsLoading(false);
          }
          updateRect();
          setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />
      {dropdown}
    </div>
  );
};

export const CreatePurchaseOrderModal = ({
  isOpen,
  onClose,
  onCreated,
  onUpdated,
  editingPO = null,
}) => {
  const isEditing = Boolean(editingPO?.id);
  const [suppliers, setSuppliers] = useState([]);
  const [isLoadingSuppliers, setIsLoadingSuppliers] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [expectedDelivery, setExpectedDelivery] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([EMPTY_ITEM()]);
  const [visibleItemsCount, setVisibleItemsCount] = useState(25);
  const itemsScrollRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;

    const load = async () => {
      setIsLoadingSuppliers(true);
      setError("");

      if (editingPO) {
        setSupplierId(editingPO.supplierId || editingPO.supplier?.id || "");
        setExpectedDelivery(editingPO.expectedDelivery || "");
        setNotes(editingPO.notes || "");
        setItems(
          Array.isArray(editingPO.items) && editingPO.items.length > 0
            ? editingPO.items.map((it) => ({
                productName: it.productName || "",
                pack: it.pack || "",
                sku: it.sku || "",
                hsn: it.hsn || "3004",
                orderedQty: String(it.orderedQty ?? 1),
                rate: it.rate > 0 ? String(it.rate) : "",
                mrp: Number(it.mrp) || 0,
              }))
            : [EMPTY_ITEM()]
        );
      } else {
        setExpectedDelivery("");
        setNotes("");
        setItems([EMPTY_ITEM()]);
      }

      try {
        const res = await purchaseBillService.getPurchaseOrderSuppliers();
        if (cancelled) return;
        const list = Array.isArray(res?.data?.data) ? res.data.data : [];
        setSuppliers(list);
        if (editingPO) {
          const existingId = editingPO.supplierId || editingPO.supplier?.id || "";
          setSupplierId(existingId || list[0]?.id || "");
        } else {
          setSupplierId((prev) =>
            prev && list.some((s) => s.id === prev) ? prev : list[0]?.id || ""
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.message || err?.message || "Failed to load suppliers"
          );
        }
      } finally {
        if (!cancelled) setIsLoadingSuppliers(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, editingPO]);

  const supplierOptions = useMemo(
    () =>
      suppliers.map((s) => ({
        value: s.id,
        label: s.businessName,
        description: [s.supplierCode, s.mobile, s.gstNumber, "Panel Connected"]
          .filter(Boolean)
          .join(" • "),
      })),
    [suppliers]
  );

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === supplierId) || null,
    [suppliers, supplierId]
  );

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, it) =>
          sum + Math.max(0, Number(it.orderedQty) || 0) * Math.max(0, Number(it.rate) || 0),
        0
      ),
    [items]
  );

  const handleAddItem = () => {
    setItems((prev) => {
      const next = [...prev, EMPTY_ITEM()];
      setVisibleItemsCount((c) => Math.max(c, next.length));
      return next;
    });
    setTimeout(() => {
      if (itemsScrollRef.current) {
        itemsScrollRef.current.scrollTop = itemsScrollRef.current.scrollHeight;
      }
    }, 30);
  };

  const handleItemsScroll = useCallback(() => {
    const el = itemsScrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
      setVisibleItemsCount((prev) => Math.min(items.length, prev + 25));
    }
  }, [items.length]);

  const handleUpdateItem = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const handleSelectFuzzyProduct = (index, product) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...item,
              productName: product.productName || item.productName,
              pack: product.pack || item.pack,
              sku: product.sku || item.sku,
              hsn: product.hsn || item.hsn || "3004",
              rate: product.rate > 0 ? String(product.rate) : item.rate,
              mrp: Number(product.mrp) || item.mrp || 0,
            }
          : item
      )
    );
  };

  const handleRemoveItem = (index) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const resetForm = () => {
    setExpectedDelivery("");
    setNotes("");
    setItems([EMPTY_ITEM()]);
    setError("");
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!supplierId) {
      setError("Please select a supplier.");
      return;
    }

    const cleanItems = items
      .map((it) => ({
        productName: String(it.productName || "").trim(),
        pack: String(it.pack || "").trim(),
        sku: String(it.sku || "").trim().toUpperCase(),
        hsn: String(it.hsn || "3004").trim() || "3004",
        orderedQty: Number(it.orderedQty) || 0,
        rate: Math.max(0, Number(it.rate) || 0),
        mrp: Math.max(0, Number(it.mrp) || 0),
        gstPercent: 0,
      }))
      .filter((it) => it.productName.length > 0);

    if (cleanItems.length === 0) {
      setError("Add at least one medicine item with a product name.");
      return;
    }

    if (cleanItems.some((it) => it.orderedQty < 1)) {
      setError("Every item must have an ordered quantity of at least 1.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        supplierId,
        expectedDelivery,
        notes: notes.trim(),
        items: cleanItems,
      };
      if (isEditing) {
        const res = await purchaseBillService.updatePurchaseOrder(editingPO.id, payload);
        const updated = res?.data?.data;
        if (onUpdated && updated) onUpdated(updated);
      } else {
        const res = await purchaseBillService.createPurchaseOrder(payload);
        const created = res?.data?.data;
        if (onCreated && created) onCreated(created);
      }
      resetForm();
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          (isEditing ? "Failed to update draft purchase order" : "Failed to save draft purchase order")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <UIModal isOpen={isOpen} onClose={handleClose} size="xl">
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 font-sans space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Truck className="size-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-text leading-tight">
                {isEditing ? `Edit Draft PO • ${editingPO.poNumber}` : "Create Draft Purchase Order"}
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Saved as Draft first — review and click Send to Supplier when ready
              </p>
            </div>
          </div>
          <UIBadge variant="soft" color="neutral" size="sm">
            Draft
          </UIBadge>
        </div>

        {error && <UIAlert type="error" message={error} />}

        {/* Draft Notice */}
        {selectedSupplier && (
          <div className="flex items-start gap-2 rounded-xl border border-border bg-surface-alt/60 px-3 py-2 text-xs text-text-muted">
            <Info className="size-3.5 shrink-0 mt-0.5 text-primary" />
            <span>
              This order will be saved as a <strong className="text-text">Draft</strong> first and will{" "}
              <strong className="text-text">not</strong> appear in{" "}
              <strong>{selectedSupplier.businessName}</strong>&apos;s Sales Orders until you click{" "}
              <strong className="text-text">Send to Supplier</strong>.
            </span>
          </div>
        )}

        {!isLoadingSuppliers && suppliers.length === 0 && !error && (
          <UIAlert
            type="warning"
            message="No suppliers are connected to your Supplier Panel yet. Send a panel invite from Supplier Profile and have the supplier accept it before creating a PO."
          />
        )}

        {/* Supplier & Delivery */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-semibold text-text">
              Supplier (Panel Connected) *
            </label>
            <UISelect
              value={supplierId}
              onChange={(val) => setSupplierId(val)}
              options={supplierOptions}
              placeholder={
                isLoadingSuppliers
                  ? "Loading connected suppliers..."
                  : suppliers.length === 0
                    ? "No connected suppliers found"
                    : "Select connected supplier"
              }
              searchPlaceholder="Search supplier by name, code, phone or GST..."
              isSearchable
              disabled={isLoadingSuppliers || suppliers.length === 0}
              size="md"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-text">Expected Delivery</label>
            <UIInput
              type="date"
              value={expectedDelivery}
              onChange={(e) => setExpectedDelivery(e.target.value)}
              size="md"
            />
          </div>
        </div>

        {/* Line Items Repeater */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Order Line Items ({items.length})
            </label>
            <UIButton
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleAddItem}
              startIcon={<Plus className="size-3.5" />}
              className="text-primary hover:bg-primary-soft font-semibold"
            >
              Add Item
            </UIButton>
          </div>

          <div className="border border-border/80 rounded-xl overflow-hidden bg-surface">
            <div className="hidden sm:grid grid-cols-12 gap-2 px-3 py-2 bg-surface-alt border-b border-border text-[10.5px] font-semibold uppercase tracking-wider text-text-muted sticky top-0 z-10">
              <span className="col-span-6">Medicine / Product Name *</span>
              <span className="col-span-2">Pack</span>
              <span className="col-span-1 text-center">Qty *</span>
              <span className="col-span-2 text-right">Est. Rate (₹)</span>
              <span className="col-span-1" />
            </div>

            <div
              ref={itemsScrollRef}
              onScroll={handleItemsScroll}
              className="space-y-2 max-h-[260px] overflow-y-auto p-2"
            >
              {items.slice(0, visibleItemsCount).map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-surface-alt/40 border border-border/70"
              >
                <div className="col-span-12 sm:col-span-6">
                  <FuzzyProductSearchInput
                    value={it.productName}
                    supplierId={supplierId}
                    onChangeText={(val) => handleUpdateItem(idx, "productName", val)}
                    onSelectProduct={(prod) => handleSelectFuzzyProduct(idx, prod)}
                    placeholder="Search medicine (fuzzy / supplier stock)..."
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <UIInput
                    type="text"
                    size="sm"
                    placeholder="15 Tabs"
                    value={it.pack}
                    onChange={(e) => handleUpdateItem(idx, "pack", e.target.value)}
                  />
                </div>
                <div className="col-span-3 sm:col-span-1">
                  <UIInput
                    type="number"
                    min="1"
                    required
                    size="sm"
                    placeholder="Qty"
                    value={it.orderedQty}
                    onChange={(e) => handleUpdateItem(idx, "orderedQty", e.target.value)}
                    className="font-mono text-center tabular-nums"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <UIInput
                    type="number"
                    min="0"
                    step="0.01"
                    size="sm"
                    placeholder="0.00"
                    value={it.rate}
                    onChange={(e) => handleUpdateItem(idx, "rate", e.target.value)}
                    className="font-mono text-right tabular-nums"
                  />
                </div>
                <div className="col-span-1 flex justify-end sm:justify-center">
                  <button
                    type="button"
                    disabled={items.length === 1}
                    onClick={() => handleRemoveItem(idx)}
                    className="p-1.5 rounded-lg text-text-muted hover:text-error hover:bg-error-soft disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
              ))}
              {visibleItemsCount < items.length && (
                <div className="text-center py-2 text-[11px] font-mono text-primary">
                  Showing {visibleItemsCount} of {items.length} items — scroll to load more
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-1">
          <label className="text-xs font-semibold text-text">Notes / Delivery Instructions</label>
          <UIInput
            type="text"
            size="sm"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional urgency, scheme expectations, or batch notes for supplier..."
          />
        </div>

        {/* Totals Summary (no GST) */}
        <div className="rounded-xl border border-border bg-surface-alt/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-text-muted font-mono tabular-nums">
            Items: <strong className="text-text">{items.length}</strong>
          </span>
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span className="text-text-muted">Estimated Total:</span>
            <span className="text-base font-extrabold text-primary">
              ₹{formatCurrency(totalAmount)}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <UIButton type="button" variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </UIButton>

          <PermissionGate
            permission="purchase:create"
            fallback={
              <UIButton type="button" variant="primary" size="sm" disabled>
                Create PO (Requires purchase:create)
              </UIButton>
            }
          >
            <UIButton
              type="submit"
              variant="primary"
              size="sm"
              loading={isSubmitting}
              disabled={isSubmitting || isLoadingSuppliers || !supplierId}
            >
              {isEditing ? "Save Draft Changes" : "Save as Draft"}
            </UIButton>
          </PermissionGate>
        </div>
      </form>
    </UIModal>
  );
};

export default CreatePurchaseOrderModal;
