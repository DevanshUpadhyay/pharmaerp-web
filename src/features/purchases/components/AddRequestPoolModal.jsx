// src/features/purchases/components/AddRequestPoolModal.jsx

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Loader2, Package, Sparkles, Plus } from "lucide-react";
import {
  UIModal,
  UIButton,
  UIInput,
  UISelect,
  UIAlert,
} from "@/components/ui";
import workspaceProductService from "@/features/workspace-products/services/workspaceProductService";
import supplierService from "@/features/parties/suppliers/services/supplierService";
import purchaseBillService from "../services/purchaseBillService";

const PRIORITY_OPTIONS = [
  { label: "Normal", value: "NORMAL" },
  { label: "Urgent", value: "URGENT" },
];

const normalizeKey = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const formatCurrency = (val) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const AddRequestPoolModal = ({
  isOpen,
  onClose,
  suppliers = [],
  onAdded,
}) => {
  const searchInputRef = useRef(null);
  const requestIdRef = useRef(0);

  const [productName, setProductName] = useState("");
  const [productId, setProductId] = useState("");
  const [sku, setSku] = useState("");
  const [pack, setPack] = useState("");
  const [hsn, setHsn] = useState("3004");
  const [requestedQty, setRequestedQty] = useState("10");
  const [rate, setRate] = useState("");
  const [mrp, setMrp] = useState("0");
  const [preferredSupplierId, setPreferredSupplierId] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [notes, setNotes] = useState("");

  const [searchOpen, setSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [rect, setRect] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const updateRect = () => {
    if (!searchInputRef.current) return;
    const r = searchInputRef.current.getBoundingClientRect();
    setRect({
      top: r.bottom + 4,
      left: r.left,
      width: Math.max(r.width, 320),
    });
  };

  useEffect(() => {
    if (!searchOpen) return undefined;
    updateRect();
    const onMove = () => updateRect();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const q = String(productName || "").trim();
    if (q.length < 2) {
      requestIdRef.current += 1;
      return undefined;
    }

    const timer = setTimeout(async () => {
      const reqId = ++requestIdRef.current;
      setIsSearching(true);
      const cleaned = q.replace(/[^a-zA-Z0-9]/g, "").trim() || q;

      try {
        const [supRes, wsRes, fuzzyRes] = await Promise.allSettled([
          supplierService.getPanelInventory({
            supplierId: preferredSupplierId || "all",
            search: q,
            limit: 10,
          }),
          workspaceProductService.getWorkspaceProducts({
            search: cleaned,
            limit: 10,
            summary: true,
          }),
          workspaceProductService.searchBeforeCreateWorkspaceProduct({ name: q }),
        ]);

        if (reqId !== requestIdRef.current) return;

        const merged = [];
        const seen = new Set();
        const pushUnique = (entry) => {
          const key = `${entry.source}-${normalizeKey(entry.productName)}-${entry.supplierId || ""}`;
          if (!normalizeKey(entry.productName) || seen.has(key)) return;
          seen.add(key);
          merged.push(entry);
        };

        if (supRes.status === "fulfilled") {
          const invItems = supRes.value?.data?.data?.items || [];
          for (const it of invItems) {
            pushUnique({
              id: `sup-${it.id}`,
              source: "SUPPLIER",
              productId: "",
              productName: it.productName,
              pack: it.pack || "",
              sku: it.sku || "",
              hsn: it.hsn || "3004",
              rate: Number(it.ptr) || 0,
              mrp: Number(it.mrp) || 0,
              availQty: Number(it.qty) || 0,
              supplierId: it.supplierId || "",
              supplierName: it.supplierName || "",
            });
          }
        }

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
              productId: p._id || p.id || "",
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

        if (fuzzyRes.status === "fulfilled") {
          const fData = fuzzyRes.value?.data?.data || {};
          const candidates = [
            ...(fData.matched && fData.productName
              ? [{ name: fData.productName, confidence: fData.confidence, productId: fData.productId }]
              : []),
            ...(Array.isArray(fData.suggestions) ? fData.suggestions : []),
          ];
          for (const s of candidates) {
            pushUnique({
              id: `fz-${s.productId || s.name}`,
              source: "FUZZY",
              productId: s.productId || "",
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

        setResults(merged.slice(0, 15));
        setHighlightedIdx(0);
      } finally {
        if (reqId === requestIdRef.current) setIsSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [productName, preferredSupplierId, searchOpen]);

  const supplierOptions = useMemo(
    () => [
      { value: "", label: "Auto-Match / Assign Later", description: "Matches connected supplier stock if available" },
      ...suppliers.map((s) => ({
        value: s.id,
        label: s.businessName,
        description: [s.supplierCode, s.mobile, "Panel Connected"].filter(Boolean).join(" • "),
      })),
    ],
    [suppliers]
  );

  const handleSelectProduct = (entry) => {
    setProductName(entry.productName || "");
    setProductId(entry.productId || "");
    setSku(entry.sku || "");
    setPack(entry.pack || "");
    setHsn(entry.hsn || "3004");
    if (entry.rate > 0) setRate(String(entry.rate));
    setMrp(String(entry.mrp || 0));
    if (entry.supplierId && !preferredSupplierId) {
      setPreferredSupplierId(entry.supplierId);
    }
    setSearchOpen(false);
    setResults([]);
  };

  const resetForm = () => {
    setProductName("");
    setProductId("");
    setSku("");
    setPack("");
    setHsn("3004");
    setRequestedQty("10");
    setRate("");
    setMrp("0");
    setPreferredSupplierId("");
    setPriority("NORMAL");
    setNotes("");
    setError("");
    setResults([]);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanName = productName.trim();
    if (!cleanName) {
      setError("Please enter or pick a medicine name.");
      return;
    }

    const qtyNum = Math.max(1, Math.round(Number(requestedQty) || 0));
    if (qtyNum < 1) {
      setError("Requested quantity must be at least 1.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await purchaseBillService.createRequestPoolItem({
        productId: productId || null,
        sku,
        productName: cleanName,
        pack: pack.trim(),
        hsn,
        requestedQty: qtyNum,
        rate: Math.max(0, Number(rate) || 0),
        mrp: Math.max(0, Number(mrp) || 0),
        preferredSupplierId: preferredSupplierId || null,
        priority,
        notes: notes.trim(),
      });
      const created = res?.data?.data;
      if (onAdded && created) onAdded(created);
      resetForm();
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.message || err?.message || "Failed to add item to request pool"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const dropdown =
    searchOpen && rect && String(productName || "").trim().length >= 2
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
            {isSearching ? (
              <div className="flex items-center gap-2 px-3 py-3 text-text-muted">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span>Searching supplier stock & fuzzy catalog...</span>
              </div>
            ) : results.length === 0 ? (
              <div className="px-3 py-3 text-text-muted">
                No close catalog match — keep <strong className="text-text">{productName}</strong> as a custom request.
              </div>
            ) : (
              <div className="max-h-[260px] overflow-y-auto divide-y divide-border/50">
                {results.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectProduct(item);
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
                        <span className="font-semibold text-text truncate">{item.productName}</span>
                      </div>
                      <div className="text-[10.5px] text-text-muted font-mono truncate mt-0.5 pl-4.5">
                        {[
                          item.supplierName,
                          item.pack,
                          item.source === "SUPPLIER" ? `Stock: ${item.availQty}` : "",
                          item.rate > 0 ? `PTR: ₹${formatCurrency(item.rate)}` : "",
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
    <UIModal
      isOpen={isOpen}
      onClose={handleClose}
      size="lg"
      title="Add Item to Request Pool"
      description="Stage a shortage or requested medicine. Assign a connected supplier now or auto-match from Supplier Panel stock."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <UIAlert type="error" message={error} />}

        <div className="space-y-1">
          <label className="text-xs font-semibold text-text">
            Medicine / Product Name *
          </label>
          <UIInput
            ref={searchInputRef}
            type="text"
            required
            size="md"
            autoComplete="off"
            value={productName}
            placeholder="Search fuzzy catalog or Supplier Panel stock..."
            startIcon={<Search className="size-4 text-text-muted" />}
            onFocus={() => {
              updateRect();
              setSearchOpen(true);
            }}
            onBlur={() => setTimeout(() => setSearchOpen(false), 120)}
            onChange={(e) => {
              const next = e.target.value;
              setProductName(next);
              if (next.trim().length < 2) {
                requestIdRef.current += 1;
                setResults([]);
                setIsSearching(false);
              }
              updateRect();
              setSearchOpen(true);
            }}
            onKeyDown={(e) => {
              if (!searchOpen || results.length === 0) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHighlightedIdx((p) => (p + 1) % results.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setHighlightedIdx((p) => (p - 1 + results.length) % results.length);
              } else if (e.key === "Enter" && results[highlightedIdx]) {
                e.preventDefault();
                handleSelectProduct(results[highlightedIdx]);
              } else if (e.key === "Escape") {
                e.stopPropagation();
                setSearchOpen(false);
              }
            }}
          />
          {dropdown}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <UIInput
            size="sm"
            label="Pack"
            placeholder="e.g. 15 Tabs"
            value={pack}
            onChange={(e) => setPack(e.target.value)}
          />
          <UIInput
            size="sm"
            type="number"
            min="1"
            required
            label="Request Qty *"
            value={requestedQty}
            onChange={(e) => setRequestedQty(e.target.value)}
            className="font-mono tabular-nums"
          />
          <UIInput
            size="sm"
            type="number"
            min="0"
            step="0.01"
            label="Est. Rate (₹)"
            placeholder="0.00"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="font-mono tabular-nums"
          />
          <UISelect
            size="sm"
            label="Priority"
            value={priority}
            onChange={(val) => setPriority(val)}
            options={PRIORITY_OPTIONS}
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-text">
            Preferred Connected Supplier (Supplier Panel)
          </label>
          <UISelect
            size="md"
            value={preferredSupplierId}
            onChange={(val) => setPreferredSupplierId(val)}
            options={supplierOptions}
            isSearchable
            searchPlaceholder="Search connected supplier..."
            placeholder="Auto-match or assign supplier..."
          />
        </div>

        <UIInput
          size="sm"
          label="Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Customer request, counter shortage, urgency remark..."
        />

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <UIButton type="button" variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            variant="primary"
            size="sm"
            loading={isSubmitting}
            disabled={isSubmitting}
            startIcon={<Plus className="size-3.5" />}
          >
            Add to Pool
          </UIButton>
        </div>
      </form>
    </UIModal>
  );
};

export default AddRequestPoolModal;

