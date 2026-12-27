// src/features/purchases/pages/desktop/CreatePurchaseBillDesktopPage.jsx

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Receipt,
  Building2,
  FileSpreadsheet,
  ArrowLeft,
  X,
  Loader2,
  Sparkles,
  Calendar,
  Barcode,
  Truck,
  ShieldCheck,
} from "lucide-react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  UIButton,
  UIIconButton,
  UIBadge,
  WorkspaceProductSearchBar,
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter
} from "@/components";
import { cn } from "@/lib/utils";
import { getTodayISTString, toISTDateString } from "@/utils";
import supplierService from "@/features/parties/suppliers/services/supplierService";
import purchaseBillService from "@/features/purchases/services/purchaseBillService";
import { Popover } from "@mui/material";
import { SupplierSearchBar } from "@/components";
import workspaceProductService from "@/features/workspace-products/services/workspaceProductService";
import { PurchaseBillSchemeCheckModal } from "@/features/purchases/components/scheme-check/PurchaseBillSchemeCheckModal";
import { PurchaseBillRateCheckModal } from "@/features/purchases/components/rate-check/PurchaseBillRateCheckModal";
import { ImportPurchaseBillModal } from "@/features/purchases/components/ImportPurchaseBillModal";
import { IncomingPaymentBadge, formatPaymentModeLabel } from "@/features/purchases/components/IncomingStatusBadge";
import {
  InterCompanyHandshakeModal,
  InterCompanyInlineNotice,
} from "@/features/inter-company/components/InterCompanyHandshakeModal";
import {
  useInterCompanyLookup,
  useAutoInterCompanyPrompt,
  checkInterCompanyHandshakeGate,
} from "@/features/inter-company/hooks/useInterCompanyLookup";
import { computeRateCheckRow } from "@/features/purchases/utils/rateCheckUtils";
import useBranch from "@/features/branch/hooks/useBranch";

const BatchInputWithDropdown = ({ item, updateItemField, currentBranchId }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [batches, setBatches] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleFocus = async (e) => {
    setAnchorEl(e.currentTarget);
    setIsOpen(true);
    if (batches.length === 0 && !isLoading) {
      setIsLoading(true);
      try {
        const res = await workspaceProductService.getProductFacilityBatchesByQueryV2({
          filters: { product: item.productId },
          limit: 20,
        });
        const apiBatches = res.data?.data?.batches || res.data?.batches || res.data?.data || [];
        setBatches(apiBatches);
      } catch (err) {
        console.error("Failed to fetch batches:", err);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setAnchorEl(null);
  };

  const filteredBatches = batches.filter(b => {
    const bNo = b.batchNo || b.batchNumber || b.batch || "";
    return bNo.toLowerCase().includes((item.batch || "").toLowerCase());
  });

  return (
    <>
      <input
        id={`batch-input-${item.id}`}
        type="text"
        value={item.batch || ""}
        onChange={(e) => {
          updateItemField(item.id, "batch", e.target.value);
          setIsOpen(true);
          if (!anchorEl) setAnchorEl(e.currentTarget);
        }}
        onFocus={handleFocus}
        className="w-22 h-7 rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1.5 font-mono text-xs text-text focus:ring-1 focus:ring-primary focus:border-primary focus:outline-none"
        placeholder="Batch"
      />

      <Popover
        open={isOpen && Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        disableAutoFocus
        disableEnforceFocus
        disableRestoreFocus
        disableScrollLock
        PaperProps={{
          sx: {
            mt: 0.5,
            backgroundColor: 'transparent',
            boxShadow: 'none',
            overflow: 'visible'
          }
        }}
      >
        <div className="w-56 bg-surface border border-border rounded-lg shadow-xl max-h-48 overflow-y-auto">
          {isLoading ? (
            <div className="p-2 text-center text-[10px] text-text-muted flex items-center justify-center gap-2">
              <Loader2 className="size-3 animate-spin text-primary" /> Loading...
            </div>
          ) : filteredBatches.length > 0 ? (
            <div className="py-1">
              {filteredBatches.map(b => {
                const bNo = b.batchNo || b.batchNumber || b.batch;
                const bExp = b.expiry || b.expiryDate || b.expDate || "";
                const bScheme = b.schemeDiscountPercent || 0;
                const bStock = b.stock ?? b.batchQty ?? 0;
                const bBranchId = b.branchId || b.branch_id?._id || b.branch_id;
                const isCurrentBranch = !bBranchId || (currentBranchId && String(bBranchId) === String(currentBranchId));
                const bBranchName = b.branchName || "";

                return (
                  <div
                    key={b.id || b._id || bNo}
                    onClick={() => {
                      updateItemField(item.id, "batch", bNo);
                      updateItemField(item.id, "expiry", bExp);
                      updateItemField(item.id, "schPct", bScheme);
                      handleClose();
                    }}
                    className="px-2 py-1.5 hover:bg-surface-hover cursor-pointer border-b border-border/50 last:border-0"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-bold text-xs text-text truncate">{bNo}</span>
                        {!isCurrentBranch && bBranchName && (
                          <span className="text-[9px] px-1 py-0.5 rounded bg-warning-soft text-warning font-medium whitespace-nowrap">
                            {bBranchName}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-text-muted bg-surface-alt px-1 rounded font-mono shrink-0">
                        {isCurrentBranch ? `Qty: ${bStock}` : `${bStock} (other)`}
                      </span>
                    </div>
                    <div className="flex gap-2 mt-0.5 text-[10px] text-text-muted">
                      <span>Exp: {bExp || "N/A"}</span>
                      {bScheme > 0 && <span className="text-primary font-semibold">Sch: {bScheme}%</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-2 text-center text-[10px] text-text-muted">
              {item.batch ? "No matching batches" : "No existing batches"}
            </div>
          )}
        </div>
      </Popover>
    </>
  );
};

const QuickCreateProductModal = ({ open, onClose, defaultName, onSuccess }) => {
  const [name, setName] = useState(defaultName || "");
  const [productType, setProductType] = useState("medicine");
  const [pack, setPack] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setName(defaultName || "");
      setProductType("medicine");
      setPack("");
      setError(null);
    }
  }, [open, defaultName]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        productType,
        pack: pack.trim(),
        force: true
      };
      const res = await workspaceProductService.createWorkspaceProduct(payload);
      const newProduct = res.data?.data || res.data;
      onSuccess(newProduct);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to create product");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <UIModal isOpen={open} onClose={onClose} className="max-w-md">
      <form onSubmit={handleSubmit}>
        <UIModalHeader>
          <UIModalTitle>Create Quick Product</UIModalTitle>
          <UIModalDescription>Add a new workspace product on the fly.</UIModalDescription>
        </UIModalHeader>
        <UIModalBody className="space-y-4 p-5">
          {error && <div className="text-error text-sm font-semibold">{error}</div>}
          <div>
            <label className="text-xs font-bold text-text-muted">Product Name *</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Dolo 650 Tablet" required className="w-full mt-1 h-9 rounded-lg border border-border px-3 text-sm bg-surface-alt text-text" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-text-muted">Product Type *</label>
              <select value={productType} onChange={e => setProductType(e.target.value)} className="w-full mt-1 h-9 rounded-lg border border-border px-3 text-sm bg-surface-alt text-text">
                <option value="medicine">Medicine</option>
                <option value="otc">OTC</option>
                <option value="fmcg">FMCG</option>
                <option value="equipment">Equipment</option>
                <option value="general">General</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-text-muted">Pack</label>
              <input type="text" value={pack} onChange={e => setPack(e.target.value)} placeholder="e.g. 10's" className="w-full mt-1 h-9 rounded-lg border border-border px-3 text-sm bg-surface-alt text-text" />
            </div>
          </div>
        </UIModalBody>
        <UIModalFooter>
          <UIButton type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>Cancel</UIButton>
          <UIButton type="submit" variant="primary" disabled={isSubmitting || !name.trim()}>
            {isSubmitting ? "Creating..." : "Create Product"}
          </UIButton>
        </UIModalFooter>
      </form>
    </UIModal>
  );
};

const QuickCreateSupplierModal = ({ open, onClose, defaultName, onSuccess }) => {
  const [businessName, setBusinessName] = useState(defaultName || "");
  const [supplierType, setSupplierType] = useState("distributor");
  const [gstNumber, setGstNumber] = useState("");
  const [mobile, setMobile] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [handshakePrompt, setHandshakePrompt] = useState(null);

  const { lookupResult, isChecking, refreshLookup } = useInterCompanyLookup({
    phone: mobile,
    gstin: gstNumber,
    enabled: open,
  });

  useAutoInterCompanyPrompt({
    lookupResult,
    enabled: open,
    phone: mobile,
    gstin: gstNumber,
    onMatch: (data) => setHandshakePrompt({ data, submitAfter: false }),
  });

  useEffect(() => {
    if (open) {
      const trimmed = (defaultName || "").trim();
      const isProbablyPhone = /^[\d\s\+\-]{6,}$/.test(trimmed) || /^\d+$/.test(trimmed);
      if (isProbablyPhone) {
        setBusinessName("");
        setMobile(trimmed);
      } else {
        setBusinessName(trimmed);
        setMobile("");
      }
      setSupplierType("distributor");
      setGstNumber("");
      setError(null);
      setHandshakePrompt(null);
    }
  }, [open, defaultName]);

  const executeCreateSupplier = async () => {
    if (!businessName.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const payload = {
        businessName: businessName.trim(),
        supplierType,
      };
      if (gstNumber.trim()) payload.gstNumber = gstNumber.trim().toUpperCase();
      if (mobile.trim()) payload.mobile = mobile.trim();

      const res = await supplierService.createSupplier(payload);
      const newSupplier = res.data?.data || res.data;
      onSuccess(newSupplier);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to create supplier");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!businessName.trim()) return;
    const gateResult = await checkInterCompanyHandshakeGate({
      phone: mobile,
      gstin: gstNumber,
    });
    if (gateResult) {
      setHandshakePrompt({ data: gateResult, submitAfter: true });
      return;
    }
    await executeCreateSupplier();
  };

  return (
    <>
    <UIModal isOpen={open} onClose={onClose} className="max-w-md">
      <form onSubmit={handleSubmit}>
        <UIModalHeader>
          <UIModalTitle>Create Quick Supplier</UIModalTitle>
          <UIModalDescription>Add a new supplier on the fly.</UIModalDescription>
        </UIModalHeader>
        <UIModalBody className="space-y-4 p-5">
          {error && <div className="text-error text-sm font-semibold">{error}</div>}
          <div>
            <label className="text-xs font-bold text-text-muted">Business Name *</label>
            <input type="text" value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="e.g. Lupin Ltd" required className="w-full mt-1 h-9 rounded-lg border border-border px-3 text-sm bg-surface-alt text-text" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-text-muted">Supplier Type *</label>
              <select value={supplierType} onChange={e => setSupplierType(e.target.value)} className="w-full mt-1 h-9 rounded-lg border border-border px-3 text-sm bg-surface-alt text-text">
                <option value="distributor">Distributor</option>
                <option value="wholesaler">Wholesaler</option>
                <option value="manufacturer">Manufacturer</option>
                <option value="cfa">CFA</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-text-muted">GST Number</label>
              <input type="text" value={gstNumber} onChange={e => setGstNumber(e.target.value)} placeholder="Optional" className="w-full mt-1 h-9 rounded-lg border border-border px-3 text-sm bg-surface-alt text-text uppercase" />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-text-muted">Mobile Number</label>
            <input type="text" value={mobile} onChange={e => setMobile(e.target.value)} placeholder="Optional" className="w-full mt-1 h-9 rounded-lg border border-border px-3 text-sm bg-surface-alt text-text" />
          </div>
          <InterCompanyInlineNotice
            lookupResult={lookupResult}
            isChecking={isChecking}
            onUpdated={refreshLookup}
          />
        </UIModalBody>
        <UIModalFooter>
          <UIButton type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>Cancel</UIButton>
          <UIButton type="submit" variant="primary" disabled={isSubmitting || !businessName.trim()}>
            {isSubmitting ? "Creating..." : "Create Supplier"}
          </UIButton>
        </UIModalFooter>
      </form>
    </UIModal>
    <InterCompanyHandshakeModal
      isOpen={Boolean(handshakePrompt)}
      onClose={() => setHandshakePrompt(null)}
      lookupResult={handshakePrompt?.data || null}
      contextLabel="this supplier"
      continueLabel={handshakePrompt?.submitAfter ? "Create Supplier Locally" : "Continue Filling Form"}
      pendingContinueLabel={handshakePrompt?.submitAfter ? "Save Locally Anyway" : "Continue Filling Form"}
      onConnectionChange={refreshLookup}
      onContinue={() => {
        const shouldSubmit = Boolean(handshakePrompt?.submitAfter);
        setHandshakePrompt(null);
        if (shouldSubmit) executeCreateSupplier();
      }}
    />
    </>
  );
};

export const CreatePurchaseBillDesktopPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { billId } = useParams();
  const { currentBranch } = useBranch();
  const currentBranchId = currentBranch?._id || currentBranch?.id || null;
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSupplier, setSelectedSupplier] = useState(null);

  const [cart, setCart] = useState([]);
  const [toastMessage, setToastMessage] = useState(null);

  // Rate Basis
  const [rateBasis, setRateBasis] = useState("PTS"); // "PTS" or "PTR"

  // Invoice Details
  const [purchaseBillNo, setPurchaseBillNo] = useState("");
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() => getTodayISTString());

  // Inter-Company Sale Bill Auto-fill
  const [matchingSaleBills, setMatchingSaleBills] = useState([]);
  const [isSearchingSaleBills, setIsSearchingSaleBills] = useState(false);
  const [showSaleBillDropdown, setShowSaleBillDropdown] = useState(false);
  const [originSaleInvoiceId, setOriginSaleInvoiceId] = useState(null);
  const [originCompanyId, setOriginCompanyId] = useState(null);
  const [originCompanyName, setOriginCompanyName] = useState("");

  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isSchemeCheckModalOpen, setIsSchemeCheckModalOpen] = useState(false);
  const [isRateCheckModalOpen, setIsRateCheckModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isQuickCreateModalOpen, setIsQuickCreateModalOpen] = useState(false);
  const [quickCreateProductName, setQuickCreateProductName] = useState("");
  const [quickCreateItemTargetId, setQuickCreateItemTargetId] = useState(null);
  const [isQuickCreateSupplierModalOpen, setIsQuickCreateSupplierModalOpen] = useState(false);
  const [quickCreateSupplierName, setQuickCreateSupplierName] = useState("");

  // Extra Discount (applied on taxable subtotal in preview)
  const [extraDiscountPct, setExtraDiscountPct] = useState(0);

  // Amount Paid & Payment Mode
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentMode, setPaymentMode] = useState("CREDIT");
  const [paymentSplits, setPaymentSplits] = useState(null);
  const [cashDenominations, setCashDenominations] = useState([]);
  const [changeDenominations, setChangeDenominations] = useState([]);

  // Submit loading state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [billHandshakePrompt, setBillHandshakePrompt] = useState(null);

  const selectedSupplierPhone =
    selectedSupplier?.mobile || selectedSupplier?.alternateMobile || selectedSupplier?.phone;
  const selectedSupplierGstin =
    selectedSupplier?.gstNumber || selectedSupplier?.gstin;
  const isSupplierAutoLookupEnabled = Boolean(
    !billId && !originSaleInvoiceId && !isQuickCreateSupplierModalOpen && selectedSupplier
  );

  const {
    lookupResult: supplierInterCompanyLookup,
    refreshLookup: refreshSupplierInterCompanyLookup,
  } = useInterCompanyLookup({
    phone: selectedSupplierPhone,
    gstin: selectedSupplierGstin,
    enabled: isSupplierAutoLookupEnabled,
  });

  useAutoInterCompanyPrompt({
    lookupResult: supplierInterCompanyLookup,
    enabled: isSupplierAutoLookupEnabled,
    phone: selectedSupplierPhone,
    gstin: selectedSupplierGstin,
    onMatch: (data) => setBillHandshakePrompt({ data, submitAfter: false }),
  });

  const searchBarRef = useRef(null);
  const supplierSearchBarRef = useRef(null);
  const previewButtonRef = useRef(null);
  const consignmentDropdownRef = useRef(null);
  const prefilledConsignmentRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (consignmentDropdownRef.current && !consignmentDropdownRef.current.contains(e.target)) {
        setShowSaleBillDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load existing bill if billId is present (Edit Mode)
  useEffect(() => {
    const loadBill = async () => {
      if (!billId) return;
      try {
        const res = await purchaseBillService.getPurchaseBillById(billId);
        const bill = res.data?.data;
        if (bill) {
          if (bill.supplierId) {
            setSelectedSupplier({
              ...bill.supplierId,
              id: bill.supplierId._id,
              name: bill.supplierId.businessName
            });
          }
          setPurchaseBillNo(bill.purchaseBillNo || "");
          setSupplierInvoiceNo(bill.supplierInvoiceNo || "");
          setInvoiceDate(
            bill.invoiceDate
              ? String(bill.invoiceDate).slice(0, 10)
              : (bill.createdAt ? String(bill.createdAt).slice(0, 10) : "")
          );
          setRateBasis(bill.rateBasis || "PTS");
          setExtraDiscountPct(bill.extraDiscountPct || 0);
          setAmountPaid(bill.amountPaid || 0);
          setPaymentMode(bill.paymentMode || (Number(bill.amountPaid) > 0 ? "CASH" : "CREDIT"));
          setPaymentSplits(bill.paymentSplits || null);
          setCashDenominations(bill.cashDenominations || []);
          setChangeDenominations(bill.changeDenominations || []);
          setOriginSaleInvoiceId(bill.originSaleInvoiceId || null);
          setOriginCompanyId(bill.originCompanyId || null);

          if (bill.items && Array.isArray(bill.items)) {
            const loadedCart = bill.items.map((item) => {
              const resolvedSch = Number(
                item.saleScheme ||
                item.schPct ||
                item.schemeDiscountPercent ||
                0
              );
              return {
                ...item,
                id: item._id || item.id || `${Date.now()}-${Math.random()}`,
                schPct: resolvedSch,
                saleScheme: resolvedSch,
                schemeDiscountPercent: resolvedSch,
              };
            });
            setCart(loadedCart);
          }
        }
      } catch (err) {
        console.error("Failed to load bill", err);
        setToastMessage("❌ Failed to load purchase bill for editing");
        setTimeout(() => setToastMessage(null), 4000);
      }
    };
    loadBill();
  }, [billId]);

  // Debounced search for matching inter-company sale bills
  useEffect(() => {
    const trimmed = (supplierInvoiceNo || "").trim();
    if (!trimmed || trimmed.length < 1) {
      setMatchingSaleBills([]);
      setShowSaleBillDropdown(false);
      return;
    }

    // Skip auto-searching if we've already selected this exact bill
    if (originSaleInvoiceId) {
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingSaleBills(true);
      try {
        const res = await purchaseBillService.getIncomingConsignments({
          search: trimmed,
          status: "PENDING",
          limit: 5,
        });
        const raw = res.data?.data;
        const bills = Array.isArray(raw) ? raw : (raw?.data || []);
        setMatchingSaleBills(bills);
        setShowSaleBillDropdown(bills.length > 0);
      } catch (err) {
        console.error("Failed to search matching sale bills:", err);
      } finally {
        setIsSearchingSaleBills(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [supplierInvoiceNo, originSaleInvoiceId]);

  const handleSelectMatchingSaleBill = (bill) => {
    if (!bill) return;

    // 1. Supplier Invoice Number
    setSupplierInvoiceNo(bill.invoiceNo);

    // 2. Auto-fill Supplier (only when matched to an existing Supplier record)
    const hasMatchedSupplier = Boolean(bill.supplier?._id || bill.supplier?.id);
    if (hasMatchedSupplier) {
      setSelectedSupplier({
        ...bill.supplier,
        id: bill.supplier._id || bill.supplier.id,
        name: bill.supplier.businessName || bill.supplier.name,
      });
    } else {
      setSelectedSupplier(null);
    }

    // 3. Auto-fill Invoice Date
    if (bill.date) {
      const istStr = toISTDateString(bill.date);
      if (istStr) {
        setInvoiceDate(istStr);
      }
    }

    // 4. Auto-fill Items with rates, batches, expiries, quantities, schemes
    const rawItems = (bill.cartItems && bill.cartItems.length > 0)
      ? bill.cartItems
      : (bill.items || []);

    const itemsToLoad = rawItems.map((it) => {
      const qty = Number(it.qty || it.quantity || 0);
      const freeQty = Number(it.freeQty || 0);
      const rate = Number(it.rate || it.unitPrice || it.price || 0);
      const mrp = Number(it.mrp || rate);
      const gst = Number(it.gst !== undefined && it.gst !== null ? it.gst : (it.gstRate || it.hsnTaxpercent || 0));
      const disc = Number(it.disc || it.discount || it.itemDiscount || 0);
      const amount = Number(it.amount || it.total || qty * rate);

      const calculatedSch = (qty > 0 && freeQty > 0)
        ? Number(((freeQty / (qty + freeQty)) * 100).toFixed(2))
        : 0;
      const resolvedScheme = Number(
        it.schPct !== undefined && it.schPct !== null && it.schPct !== "" && Number(it.schPct) > 0
          ? it.schPct
          : (it.saleScheme || it.schemeDiscountPercent || it.schemePercent || it.schemeDisc || it.scheme || calculatedSch || 0)
      );

      const resolvedCRatePct = Number(
        it.cRatePct ||
        it.rateCPercentage ||
        it.workspaceProduct?.rateCPercentage ||
        0
      );

      return {
        id: it.id || `${it.productId || it._id || Date.now()}-${Math.random()}`,
        productId: it.productId || it.product_id || it.workspaceProductId || null,
        name: it.name || it.productName || it.displayName || "Medicine",
        pack: it.pack || it.packSize || "",
        batch: it.batch || it.batchNo || "",
        expiry: it.expiry || it.expDate || it.expiryDate || "",
        qty,
        freeQty,
        schPct: resolvedScheme,
        saleScheme: resolvedScheme,
        schemeDiscountPercent: resolvedScheme,
        disc,
        cRatePct: resolvedCRatePct,
        rateCPercentage: resolvedCRatePct,
        mrp,
        hsn: it.hsn ? String(it.hsn).trim() : (it.hsnCode ? String(it.hsnCode).trim() : "3004"),
        gst,
        rate,
        amount,
        rateA: Number(it.rateA || rate),
        rateB: Number(it.rateB || rate),
        rateC: Number(it.rateC || rate),
        retailerMarginPercent: Number(it.retailerMarginPercent) || 20,
        stockistMarginPercent: Number(it.stockistMarginPercent) || 10,
      };
    });

    setCart(itemsToLoad);

    // 5. Link origin metadata & payment breakdown
    setOriginSaleInvoiceId(bill._id);
    setOriginCompanyId(bill.originCompany?._id || bill.originCompany?.id);
    setOriginCompanyName(bill.originCompany?.name || "Sister Company");

    const incomingPaid = Number(bill.paidAmount || 0);
    const incomingMode = bill.paymentMode || (incomingPaid > 0 ? "CASH" : "CREDIT");
    setAmountPaid(incomingPaid);
    setPaymentMode(incomingMode);
    setPaymentSplits(bill.paymentSplits || null);
    setCashDenominations(bill.cashDenominations || []);
    setChangeDenominations(bill.changeDenominations || []);

    // 6. Dismiss dropdown and notify
    setShowSaleBillDropdown(false);
    const paymentNote =
      incomingPaid > 0
        ? ` · ${formatPaymentModeLabel(incomingMode)} paid ₹${incomingPaid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
        : "";
    setToastMessage(
      hasMatchedSupplier
        ? `⚡ Auto-filled ${itemsToLoad.length} items from ${bill.originCompany?.name || "Sale Bill"} (${bill.invoiceNo})${paymentNote}`
        : `⚡ Auto-filled ${itemsToLoad.length} items (${bill.invoiceNo})${paymentNote}. Please select supplier "${bill.supplier?.businessName || bill.originCompany?.name || ""}" before saving.`,
    );
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Auto-focus handler
  useEffect(() => {
    const handleGlobalTyping = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") return;

      if (e.key && e.key.length === 1) {
        if (!selectedSupplier) {
          supplierSearchBarRef.current?.focus();
        } else {
          searchBarRef.current?.focus();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalTyping);
    return () => window.removeEventListener("keydown", handleGlobalTyping);
  }, [selectedSupplier]);

  const getGstRate = (p) => {
    if (!p) return 0;
    const val = p.globalProduct?.gstRate ?? p.hsnTaxpercent ?? p.gstRate ?? p.gst ?? p.taxRate;
    return val !== undefined && val !== null && val !== "" ? Number(val) : 0;
  };

  const getHsnCode = (p) => {
    if (!p) return "3004";
    const val = p.globalProduct?.hsn || p.hsn || p.hsnCode;
    return val ? String(val) : "3004";
  };

  const formatExpiryInput = (val, prevVal = "") => {
    if (!val) return "";

    // Handle single-character backspace from end
    if (prevVal && prevVal.startsWith(val) && val.length === prevVal.length - 1) {
      if (prevVal.endsWith("/")) {
        const prefix = val.slice(0, -1);
        return prefix === "0" ? "" : prefix;
      }
      return val;
    }

    // If user typed slash or has slash
    if (val.includes("/")) {
      const parts = val.split("/");
      const rawMonth = parts[0].replace(/\D/g, "");
      const rawYear = parts.slice(1).join("").replace(/\D/g, "").slice(0, 2);

      if (rawMonth.length === 0) return "";
      if (rawMonth.length === 1) {
        if (rawMonth === "0") return "0";
        const m = `0${rawMonth}`;
        return rawYear ? `${m}/${rawYear}` : `${m}/`;
      }
      const monthNum = parseInt(rawMonth.slice(0, 2), 10);
      if (monthNum >= 1 && monthNum <= 12) {
        const m = String(monthNum).padStart(2, "0");
        return rawYear ? `${m}/${rawYear}` : `${m}/`;
      }
      return `12/${rawYear}`;
    }

    // Only digits entered without slash
    const digits = val.replace(/\D/g, "").slice(0, 4);
    if (digits.length === 0) return "";

    if (digits.length === 1) {
      if (digits >= "2") {
        return `0${digits}/`;
      }
      return digits;
    }

    if (digits.length === 2) {
      if (digits[0] === "0") {
        if (digits[1] >= "1") return `${digits}/`;
        return "0";
      }
      if (digits[0] === "1") {
        if (digits[1] <= "2") return `${digits}/`;
        return `01/${digits[1]}`;
      }
      return `0${digits[0]}/${digits[1]}`;
    }

    if (digits.length === 3) {
      if (digits[0] === "0") {
        return `${digits.slice(0, 2)}/${digits.slice(2)}`;
      }
      if (digits[0] === "1") {
        if (Number(digits.slice(0, 2)) <= 12) {
          return `${digits.slice(0, 2)}/${digits.slice(2)}`;
        }
        return `01/${digits.slice(1, 3)}`;
      }
      return `0${digits[0]}/${digits.slice(1, 3)}`;
    }

    // 4 digits
    if (digits[0] === "0") {
      return `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
    }
    if (digits[0] === "1") {
      if (Number(digits.slice(0, 2)) <= 12) {
        return `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
      }
      return `01/${digits.slice(1, 3)}`;
    }
    return `0${digits[0]}/${digits.slice(1, 3)}`;
  };

  const applyImportedPrefillData = (data) => {
    if (!data) return;

    // 1. Supplier
    if (data.matchedSupplier) {
      setSelectedSupplier({
        ...data.matchedSupplier,
        id: data.matchedSupplier._id || data.matchedSupplier.id,
        name: data.matchedSupplier.businessName || data.matchedSupplier.name,
      });
    } else if (data.suggestedSupplier) {
      setSelectedSupplier({
        _id: null,
        id: null,
        businessName: data.suggestedSupplier.businessName,
        name: data.suggestedSupplier.businessName,
        gstNumber: data.suggestedSupplier.gstNumber,
        mobile: data.suggestedSupplier.mobile,
      });
    }

    // 2. Invoice Details
    if (data.invoice?.invoiceNo) {
      setSupplierInvoiceNo(data.invoice.invoiceNo);
    }
    if (data.invoice?.date) {
      setInvoiceDate(data.invoice.date);
    }

    // 3. Extra Discount
    if (data.totals?.discount && data.totals?.subtotal && data.totals.subtotal > 0) {
      const discPct = Math.round((data.totals.discount / data.totals.subtotal) * 100 * 10) / 10;
      if (discPct > 0) setExtraDiscountPct(discPct);
    }

    // 4. Cart Items
    if (data.items && Array.isArray(data.items)) {
      const itemsToLoad = data.items.map((it, idx) => {
        const qty = Number(it.qty || 1);
        const freeQty = Number(it.freeQty || 0);
        const rate = Number(it.rate || it.pts || 0);
        const mrp = Number(it.mrp || rate);
        const gst = Number(it.gst !== undefined ? it.gst : 5);
        const disc = Number(it.disc || 0);
        const calculatedSch = (qty > 0 && freeQty > 0)
          ? Number(((freeQty / (qty + freeQty)) * 100).toFixed(2))
          : 0;
        const schPct = Number(it.schPct || it.schemeDiscountPercent || it.saleScheme || it.scheme || calculatedSch || 0);
        const amount = Number(it.amount || qty * rate);

        let rA = Number(it.rateA || rate);
        let rB = Number(it.rateB || mrp || rate);
        let rC = Number(it.rateC || rate);

        return {
          id: it.id || `${it.productId || idx}-${Date.now()}-${Math.random()}`,
          productId: it.productId || null,
          name: it.name || it.rawName || "Medicine",
          pack: it.pack || "10's",
          hsn: it.hsn ? String(it.hsn) : "3004",
          batch: it.batch || "",
          expiry: it.expiry ? formatExpiryInput(it.expiry) : "",
          qty,
          freeQty,
          schPct,
          disc,
          cRatePct: 0,
          mrp,
          gst,
          rate,
          amount,
          rateA: rA,
          rateB: rB,
          rateC: rC,
          retailerMarginPercent: 20,
          stockistMarginPercent: 10,
          isMatched: Boolean(it.isMatched),
          isNewProduct: Boolean(it.isNewProduct),
          matchedProductName: it.matchedProductName || null,
        };
      });

      setCart(itemsToLoad);
      setToastMessage(
        `⚡ Loaded ${itemsToLoad.length} items from imported bill (${data.invoice?.invoiceNo || "Invoice"})`
      );
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  useEffect(() => {
    if (location.state?.prefillData) {
      applyImportedPrefillData(location.state.prefillData);
      window.history.replaceState({}, document.title);
      return;
    }

    const incoming = location.state?.incomingConsignment;
    if (incoming && prefilledConsignmentRef.current !== incoming._id) {
      const timer = setTimeout(() => {
        if (prefilledConsignmentRef.current === incoming._id) return;
        prefilledConsignmentRef.current = incoming._id;
        handleSelectMatchingSaleBill(incoming);
        window.history.replaceState({}, document.title);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [location.state]);

  const handleSelectWorkspaceProduct = (prod, details) => {
    const p = details || prod;
    if (!p) return;

    const baseRate = Number(p.ptr || p.price || p.purchaseRate || p.rate || 0);
    const baseMrp = Number(p.mrp || p.MRP || 0);

    const newItem = {
      id: `${p._id || p.id || Date.now()}-${Date.now()}`,
      productId: p._id || p.id,
      name: p.name || p.productName || "Product",
      pack: p.pack || p.packaging || "Pack",
      batch: p.batchNo || p.batch || "",
      expiry: p.expiryDate || p.expiry || "",
      qty: 0,
      freeQty: 0,
      schPct: 0,
      disc: 0,
      cRatePct: Number(p.rateCPercentage || p.cRatePct || 0),
      mrp: baseMrp,
      hsn: getHsnCode(p),
      gst: getGstRate(p),
      rate: baseRate,
      retailerMarginPercent: Number(p.retailerMarginPercent || 20),
      stockistMarginPercent: Number(p.stockistMarginPercent || 10),
      workspaceProduct: p,
    };

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (i) => (i.productId === newItem.productId || i.id === newItem.id) && (!i.batch || i.batch === newItem.batch)
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          qty: updated[existingIdx].qty + 1,
        };
        return updated;
      }
      return [...prev, newItem];
    });

    setSearchQuery("");
    searchBarRef.current?.clear?.();
    setToastMessage(`✅ Added ${newItem.name} to Purchase Bill.`);

    setTimeout(() => {
      const batchInput = document.getElementById(`batch-input-${newItem.id}`);
      if (batchInput) {
        batchInput.focus();
      } else {
        searchBarRef.current?.focus();
      }
    }, 100);

    setTimeout(() => setToastMessage(null), 2500);
  };

  const updateItemField = (id, field, value) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  const handleFreeBlurOrTab = (item) => {
    const qty = Number(item.qty) || 0;
    const freeQty = Number(item.freeQty) || 0;
    if (qty > 0 && freeQty > 0) {
      const calculatedSch = Number(((freeQty / (qty + freeQty)) * 100).toFixed(2));
      updateItemField(item.id, "schPct", calculatedSch);
    }
  };

  const handleSchBlurOrTab = (item) => {
    const schPct = Number(item.schPct) || 0;
    const freeQty = Number(item.freeQty) || 0;
    const currentQty = Number(item.qty) || 0;

    if (schPct > 0 && freeQty > 0) {
      setCart((prev) =>
        prev.map((i) => {
          if (i.id === item.id) {
            return {
              ...i,
              qty: currentQty + freeQty,
              freeQty: 0,
            };
          }
          return i;
        })
      );
    }
  };

  const handleRemoveItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearCart = () => setCart([]);

  // Calculate item base amount (Qty * Rate)
  const getItemBaseAmount = (item) => {
    const rate = Number(item.rate) || 0;
    const qty = Number(item.qty) || 0;
    return rate * qty;
  };

  // Calculate item scheme discount amount
  const getItemSchemeDiscount = (item) => {
    const base = getItemBaseAmount(item);
    const schPct = Number(item.schPct) || 0;
    return (base * schPct) / 100;
  };

  // Calculate item trade discount amount (calculated after scheme discount)
  const getItemTradeDiscount = (item) => {
    const base = getItemBaseAmount(item);
    const schAmt = getItemSchemeDiscount(item);
    const afterScheme = base - schAmt;
    const discPct = Number(item.disc) || 0;
    return (afterScheme * discPct) / 100;
  };

  // Calculate item taxable amount: (Qty * Rate) - Scheme Disc - Trade Disc
  const getItemTaxableAmount = (item) => {
    const base = getItemBaseAmount(item);
    const schAmt = getItemSchemeDiscount(item);
    const discAmt = getItemTradeDiscount(item);
    return Math.max(0, base - schAmt - discAmt);
  };

  // Line amount for table line display: Gross Amount (Rate * Qty), discounts applied in summary
  const getItemAmount = (item) => getItemBaseAmount(item);

  const cartGrossTotal = cart.reduce((acc, item) => acc + getItemBaseAmount(item), 0);
  const cartSchemeDiscount = cart.reduce((acc, item) => acc + getItemSchemeDiscount(item), 0);
  const cartTradeDiscount = cart.reduce((acc, item) => acc + getItemTradeDiscount(item), 0);
  const cartTaxableSubtotal = cart.reduce((acc, item) => acc + getItemTaxableAmount(item), 0);
  const cartSubtotal = cartTaxableSubtotal;

  // Extra Discount on taxable subtotal
  const extraDiscountAmt = (cartTaxableSubtotal * (Number(extraDiscountPct) || 0)) / 100;
  const cartTaxableAfterExtra = Math.max(0, cartTaxableSubtotal - extraDiscountAmt);

  const estTax = cart.reduce((acc, item) => {
    const taxable = getItemTaxableAmount(item);
    const extraDiscFactor = 1 - (Number(extraDiscountPct) || 0) / 100;
    const adjustedTaxable = taxable * extraDiscFactor;
    const gstPct = item.gst !== undefined && item.gst !== null && item.gst !== "" ? Number(item.gst) : 0;
    return acc + (adjustedTaxable * gstPct) / 100;
  }, 0);

  const cartGrandTotal = Math.round(cartTaxableAfterExtra + estTax);
  const cartItemCount = cart.reduce((acc, item) => acc + (Number(item.qty) || 1), 0);
  const numericAmountPaid = Math.max(0, Number(amountPaid) || 0);
  const amountDue = Math.max(0, Number((cartGrandTotal - numericAmountPaid).toFixed(2)));
  const computedPaymentStatus =
    cartGrandTotal > 0 && amountDue <= 0.01 && numericAmountPaid > 0
      ? "PAID"
      : numericAmountPaid > 0
        ? "PARTIAL"
        : "UNPAID";

  const getTaxSlabBreakdown = () => {
    const slabs = {};
    cart.forEach((item) => {
      const gstPct = item.gst !== undefined && item.gst !== null && item.gst !== "" ? Number(item.gst) : 0;
      const lineTaxable = getItemTaxableAmount(item);
      const lineTax = (lineTaxable * gstPct) / 100;

      if (!slabs[gstPct]) {
        slabs[gstPct] = {
          gstPct,
          cgstPct: gstPct / 2,
          sgstPct: gstPct / 2,
          taxable: 0,
          cgstAmt: 0,
          sgstAmt: 0,
          totalTax: 0,
        };
      }

      slabs[gstPct].taxable += lineTaxable;
      slabs[gstPct].cgstAmt += lineTax / 2;
      slabs[gstPct].sgstAmt += lineTax / 2;
      slabs[gstPct].totalTax += lineTax;
    });

    return Object.values(slabs).sort((a, b) => a.gstPct - b.gstPct);
  };

  const handleOpenPreview = () => {
    if (!selectedSupplier) {
      setToastMessage("⚠️ Please select a supplier first.");
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }
    if (cart.length === 0) {
      setToastMessage("⚠️ Cannot submit an empty purchase bill.");
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }
    setIsPreviewModalOpen(true);
  };

  const handleRateCheck = () => {
    setIsRateCheckModalOpen(true);
  };

  const handleApplyRateCheck = (editedRows, computedRows = []) => {
    setCart((prev) =>
      prev.map((item) => {
        const pid = String(item.id || item.productId);
        const edit = editedRows[pid];
        const computed = computedRows.find(r => String(r.id || r.productId) === pid);

        if (edit || computed) {
          const newRateB = edit?.rateB ?? computed?.rateB ?? item.rateB;
          const newRateA = edit?.rateA ?? computed?.rateA ?? item.rateA;
          const newRateC = edit?.rateC ?? computed?.rateC ?? item.rateC;
          const derivedRetail = edit?.derivedRetail ?? computed?.retailerMarginPercent ?? item.retailerMarginPercent;
          const rateCPercentage = edit?.rateCPercentage ?? computed?.rateCPercentage ?? item.rateCPercentage;

          const newRate = rateBasis === "PTR" ? (newRateB ?? item.rate) : (newRateA ?? item.rate);
          return {
            ...item,
            rateA: newRateA,
            rateB: newRateB,
            rateC: newRateC,
            retailerMarginPercent: derivedRetail,
            rateCPercentage: rateCPercentage,
            cRatePct: rateCPercentage,
            rate: newRate,
          };
        }
        return item;
      })
    );
  };

  const handleSchemeCheck = () => {
    setIsSchemeCheckModalOpen(true);
  };

  const handleApplySchemeCheck = (updatedSaleSchemesMap) => {
    setCart(prev => prev.map(item => {
      const pid = String(item.id || "").split('-')[0] || String(item.productId);
      if (updatedSaleSchemesMap[pid] !== undefined) {
        return { ...item, saleScheme: updatedSaleSchemesMap[pid] };
      }
      return item;
    }));
    setToastMessage("✅ Sale schemes applied successfully.");
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleFinalSubmit = async (options = {}) => {
    const bypassHandshakeCheck = Boolean(options?.bypassHandshakeCheck);
    if (isSubmitting) return;

    if (!selectedSupplier?._id && !selectedSupplier?.id) {
      setToastMessage("⚠️ Please select a supplier before saving.");
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    if (!supplierInvoiceNo || supplierInvoiceNo.trim() === "") {
      setToastMessage("⚠️ Supplier Invoice No is mandatory.");
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    if (!cart || cart.length === 0) {
      setToastMessage("⚠️ Please add at least one item to the bill.");
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    // Validate cart items
    for (let i = 0; i < cart.length; i++) {
      const item = cart[i];
      if (!item.qty || Number(item.qty) < 1) {
        setToastMessage(`⚠️ Item ${item.name} must have at least 1 quantity.`);
        setTimeout(() => setToastMessage(null), 3000);
        return;
      }
      if (!item.batch || item.batch.trim() === "") {
        setToastMessage(`⚠️ Batch is required for item ${item.name}.`);
        setTimeout(() => setToastMessage(null), 3000);
        return;
      }
      if (!item.mrp || Number(item.mrp) <= 0) {
        setToastMessage(`⚠️ MRP is required and must be > 0 for item ${item.name}.`);
        setTimeout(() => setToastMessage(null), 3000);
        return;
      }
      if (!item.rate || Number(item.rate) <= 0) {
        setToastMessage(`⚠️ Purchase Rate is required and must be > 0 for item ${item.name}.`);
        setTimeout(() => setToastMessage(null), 3000);
        return;
      }
    }

    if (!bypassHandshakeCheck && !billId && !originSaleInvoiceId) {
      const gateResult = await checkInterCompanyHandshakeGate({
        phone: selectedSupplier?.mobile || selectedSupplier?.alternateMobile || selectedSupplier?.phone,
        gstin: selectedSupplier?.gstNumber || selectedSupplier?.gstin,
      });
      if (gateResult) {
        setBillHandshakePrompt({ data: gateResult, submitAfter: true });
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const payload = {
        branchId: currentBranchId || null,
        supplierId: selectedSupplier?._id || selectedSupplier?.id,
        purchaseBillNo,
        supplierInvoiceNo,
        invoiceDate,
        rateBasis,
        isInterCompany: Boolean(originSaleInvoiceId),
        originSaleInvoiceId: originSaleInvoiceId || null,
        originCompanyId: originCompanyId || null,
        items: cart.map((item) => {
          let rA = Number(item.rateA) || 0;
          let rB = Number(item.rateB) || 0;
          let rC = Number(item.rateC) || 0;
          
          if (!rA || !rB || !rC) {
            const computed = computeRateCheckRow(item, rateBasis);
            if (!rA) rA = computed.rateA || 0;
            if (!rB) rB = computed.rateB || 0;
            if (!rC) rC = computed.rateC || 0;
          }

          const qty = Number(item.qty) || 0;
          const freeQty = Number(item.freeQty) || 0;
          const calculatedFreeScheme = (qty > 0 && freeQty > 0)
            ? Number(((freeQty / (qty + freeQty)) * 100).toFixed(2))
            : 0;
          const resolvedScheme = Number(
            item.saleScheme !== undefined && item.saleScheme !== null && item.saleScheme !== "" && Number(item.saleScheme) > 0
              ? item.saleScheme
              : (item.schPct || calculatedFreeScheme || 0)
          );

          return {
            productId: item.productId || null,
            name: item.name,
            pack: item.pack,
            batch: item.batch,
            expiry: item.expiry,
            qty,
            freeQty,
            schPct: Number(item.schPct) || resolvedScheme,
            disc: Number(item.disc) || 0,
            cRatePct: Number(item.cRatePct) || 0,
            mrp: Number(item.mrp) || 0,
            hsn: item.hsn ? String(item.hsn).trim() : "3004",
            gst: item.gst !== undefined && item.gst !== null && item.gst !== "" ? Number(item.gst) : 0,
            rate: Number(item.rate) || 0,
            amount: getItemBaseAmount(item),
            rateA: rA,
            rateB: rB,
            rateC: rC,
            finalRateA: rA,
            finalRateB: rB,
            finalRateC: rC,
            saleScheme: resolvedScheme,
            schemeDiscountPercent: resolvedScheme,
          };
        }),
        extraDiscountPct: Number(extraDiscountPct) || 0,
        extraDiscountAmt: extraDiscountAmt,
        grossTotal: cartGrossTotal,
        schemeDiscount: cartSchemeDiscount,
        tradeDiscount: cartTradeDiscount,
        taxableSubtotal: cartTaxableSubtotal,
        taxableAfterExtraDisc: cartTaxableAfterExtra,
        totalGst: estTax,
        grandTotal: cartGrandTotal,
        amountPaid: numericAmountPaid,
        amountDue,
        paymentMode: numericAmountPaid > 0 ? paymentMode : "CREDIT",
        paymentStatus: computedPaymentStatus,
        paymentSplits: paymentMode === "SPLIT" ? paymentSplits : null,
        cashDenominations:
          numericAmountPaid > 0 && (paymentMode === "CASH" || paymentMode === "SPLIT")
            ? cashDenominations
            : [],
        changeDenominations:
          numericAmountPaid > 0 && (paymentMode === "CASH" || paymentMode === "SPLIT")
            ? changeDenominations
            : [],
        gstSlabs: getTaxSlabBreakdown(),
      };

      let savedBill = null;
      if (billId) {
        const updateRes = await purchaseBillService.updatePurchaseBill(billId, payload);
        savedBill = updateRes?.data?.data || null;
      } else {
        const createRes = await purchaseBillService.createPurchaseBill(payload);
        savedBill = createRes?.data?.data || null;
      }

      const savedBillId = savedBill?._id || savedBill?.id || billId || null;

      setIsPreviewModalOpen(false);
      setToastMessage(`✅ Purchase Bill ${purchaseBillNo || "saved"} successfully.`);
      setTimeout(() => {
        setToastMessage(null);
        navigate(
          "/purchases",
          !billId && originSaleInvoiceId && savedBillId
            ? { state: { previewBillId: savedBillId } }
            : undefined
        );
      }, 1200);
    } catch (error) {
      const msg = error?.response?.data?.message || error?.message || "Failed to save purchase bill";
      setToastMessage(`❌ ${msg}`);
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      data-custom-typing="true"
      className="w-full h-[calc(100dvh-5.25rem)] min-h-[580px] bg-surface rounded-2xl border border-border shadow-2xs flex flex-col font-sans overflow-hidden"
    >
      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2.5 rounded-2xl border border-primary/25 bg-surface/98 px-5 py-2.5 text-sm font-semibold text-text shadow-xl backdrop-blur-md whitespace-nowrap pointer-events-none"
          >
            <CheckCircle2 className="size-4 text-primary shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── 1. POS TERMINAL HEADER BAR ── */}
      <div className="shrink-0 px-4 py-2.5 border-b border-border bg-surface-alt/40 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <UIIconButton
            icon={<ArrowLeft className="size-4" />}
            variant="outline"
            size="sm"
            aria-label="Back to Purchases"
            onClick={() => navigate("/purchases")}
            disabled={isSubmitting}
          />
          <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20 shadow-2xs">
            <Receipt className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm font-extrabold text-text tracking-tight leading-tight">
                {billId ? `Edit Purchase Bill${purchaseBillNo ? ` · ${purchaseBillNo}` : ""}` : "Purchase Bill Terminal"}
              </h1>
              <UIBadge
                variant="soft"
                color={originSaleInvoiceId ? "success" : "primary"}
                size="xs"
              >
                {originSaleInvoiceId ? "⚡ Inter-Company Synced" : (currentBranch?.name || "Active Facility")}
              </UIBadge>
              <span className="rounded-full bg-surface border border-border px-2 py-0.5 text-[10.5px] font-mono font-bold text-text-muted tabular-nums">
                {cart.length} Lines · {cartItemCount} Qty
              </span>
            </div>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">
              {billId
                ? "Update supplier inwards bill, batches, rates & payment settlement"
                : "Scan or search medicines to record inwards stock, schemes, GST slabs & payment"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Rate Basis Switcher */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border shadow-2xs">
            {[
              { id: "PTS", label: "PTS" },
              { id: "PTR", label: "PTR" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRateBasis(opt.id)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                  rateBasis === opt.id
                    ? "bg-primary text-white shadow-xs"
                    : "text-text-muted hover:text-text hover:bg-surface-hover"
                )}
                title={opt.id === "PTS" ? "Price to Stockist" : "Price to Retailer"}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <UIButton
            type="button"
            variant="outline"
            size="sm"
            disabled={cart.length === 0}
            onClick={handleRateCheck}
            className="text-xs font-semibold"
          >
            Rate Check
          </UIButton>

          <UIButton
            type="button"
            variant="outline"
            size="sm"
            disabled={cart.length === 0}
            onClick={handleSchemeCheck}
            className="text-xs font-semibold"
          >
            Scheme Check
          </UIButton>

          <UIButton
            type="button"
            variant="outline"
            size="sm"
            startIcon={<Sparkles className="size-3.5 text-primary" />}
            onClick={() => setIsImportModalOpen(true)}
            className="text-xs font-semibold border-primary/40 text-primary hover:bg-primary-soft"
          >
            Import (OCR)
          </UIButton>

          {cart.length > 0 && (
            <UIButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearCart}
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
        {/* ── LEFT WORKSPACE: Counterparty & Bill Strip + Search + Scrollable Cart ── */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Counterparty & Invoice Metadata Strip */}
          <div className="relative z-25 shrink-0 px-4 py-2.5 border-b border-border bg-surface">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              {/* Supplier Picker / Chip */}
              <div className="flex-1 min-w-[260px] max-w-md">
                {selectedSupplier ? (
                  <div className="flex items-center gap-2.5 min-w-0 h-9">
                    <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary">
                      <Truck className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-text truncate">
                          {selectedSupplier.businessName || selectedSupplier.name}
                        </span>
                        {selectedSupplier.gstNumber && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-alt border border-border text-text-muted shrink-0">
                            GST: {selectedSupplier.gstNumber}
                          </span>
                        )}
                      </div>
                      <span className="text-[10.5px] text-text-muted block truncate">
                        {selectedSupplier.mobile || selectedSupplier.phone
                          ? `Phone: ${selectedSupplier.mobile || selectedSupplier.phone}`
                          : "Selected supplier"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSupplier(null);
                        setTimeout(() => supplierSearchBarRef.current?.focus(), 60);
                      }}
                      className="text-[11px] text-primary hover:underline font-semibold ml-1 cursor-pointer shrink-0"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider block mb-1">
                      Supplier *
                    </span>
                    <SupplierSearchBar
                      ref={supplierSearchBarRef}
                      selectedSupplier={selectedSupplier}
                      onSelectSupplier={(cust) => {
                        setSelectedSupplier(cust);
                        if (cust) {
                          setTimeout(() => {
                            searchBarRef.current?.focus();
                          }, 80);
                        }
                      }}
                      showAddNewAction={true}
                      onAddNewSupplier={(name) => {
                        setQuickCreateSupplierName(name);
                        setIsQuickCreateSupplierModalOpen(true);
                      }}
                      placeholder="Search supplier by name, GST, or phone..."
                      size="sm"
                    />
                  </div>
                )}
              </div>

              {/* Compact Invoice Metadata */}
              <div className="flex items-end gap-2.5 flex-wrap shrink-0">
                <div>
                  <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1">
                    Bill No
                  </span>
                  <input
                    type="text"
                    className="h-8.5 text-xs px-2.5 rounded-lg border border-border bg-surface-alt w-28 cursor-not-allowed font-mono text-text-muted"
                    placeholder="Auto"
                    value={purchaseBillNo}
                    disabled
                  />
                </div>

                <div ref={consignmentDropdownRef} className="relative">
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
                      Supplier Inv No *
                    </span>
                    {originSaleInvoiceId && (
                      <span className="text-[9px] font-semibold text-emerald-600 bg-emerald-500/10 px-1 rounded flex items-center gap-0.5">
                        <Sparkles className="size-2.5" /> Inter-Co
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      className={cn(
                        "h-8.5 text-xs px-2.5 rounded-lg border bg-surface w-40 font-mono text-text focus:outline-none focus:ring-1 transition-colors",
                        originSaleInvoiceId
                          ? "border-emerald-500/50 bg-emerald-500/5 focus:border-emerald-500 focus:ring-emerald-500"
                          : "border-border focus:border-primary focus:ring-primary"
                      )}
                      placeholder="Enter Invoice No"
                      value={supplierInvoiceNo}
                      onChange={(e) => {
                        setSupplierInvoiceNo(e.target.value);
                        if (originSaleInvoiceId) {
                          setOriginSaleInvoiceId(null);
                          setOriginCompanyId(null);
                          setOriginCompanyName("");
                          setPaymentMode("CREDIT");
                          setPaymentSplits(null);
                          setCashDenominations([]);
                          setChangeDenominations([]);
                        }
                      }}
                      onFocus={() => {
                        if (matchingSaleBills.length > 0) setShowSaleBillDropdown(true);
                      }}
                    />
                    {isSearchingSaleBills && (
                      <Loader2 className="size-3 animate-spin absolute right-2.5 top-2.5 text-primary pointer-events-none" />
                    )}
                  </div>

                  {!showSaleBillDropdown && matchingSaleBills.length > 0 && !originSaleInvoiceId && (
                    <button
                      type="button"
                      onClick={() => setShowSaleBillDropdown(true)}
                      className="mt-0.5 text-[10px] font-bold text-primary flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Sparkles className="size-2.5 text-primary animate-pulse" />
                      <span>Found {matchingSaleBills.length} matching sale bill{matchingSaleBills.length > 1 ? "s" : ""}</span>
                    </button>
                  )}

                  {/* Matching Sale Bill Autocomplete Dropdown */}
                  {showSaleBillDropdown && matchingSaleBills.length > 0 && (
                    <div className="absolute right-0 top-full mt-1.5 z-[100] w-80 bg-surface rounded-xl border border-primary/40 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="bg-primary/10 px-3 py-2 border-b border-primary/20 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                          <Sparkles className="size-3.5 text-primary" />
                          <span>Matching Sale Bill Found</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowSaleBillDropdown(false)}
                          className="text-text-muted hover:text-text p-0.5 rounded cursor-pointer"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>

                      <div className="p-1 divide-y divide-border/40 max-h-60 overflow-y-auto">
                        {matchingSaleBills.map((bill) => (
                          <div
                            key={bill._id}
                            onClick={() => handleSelectMatchingSaleBill(bill)}
                            className="p-2.5 hover:bg-primary/5 cursor-pointer rounded-lg transition-colors group space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-xs text-text group-hover:text-primary">
                                {bill.invoiceNo}
                              </span>
                              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                ₹{Number(bill.grandTotal || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                            <div className="text-[11px] text-text-muted flex items-center justify-between gap-2">
                              <span>
                                From: <strong className="text-text font-medium">{bill.originCompany?.name || "Sister Company"}</strong>
                              </span>
                              <span>{bill.itemCount || (bill.items || []).length} items</span>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[10px] font-semibold text-primary">
                                👉 Click to auto-fill items & payment
                              </span>
                              <IncomingPaymentBadge
                                paymentStatus={bill.paymentStatus}
                                paymentMode={bill.paymentMode}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1">
                    Invoice Date
                  </span>
                  <div className="relative">
                    <Calendar className="size-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      aria-label="Invoice Date"
                      className="h-8.5 pl-7 pr-2 border border-border rounded-lg bg-surface text-xs font-mono font-medium text-text focus:ring-1 focus:ring-primary focus:border-primary outline-hidden w-34"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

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
                previewButtonRef.current?.focus();
              }
            }}
          >
            <div className="flex-1 max-w-[580px]">
              <WorkspaceProductSearchBar
                ref={searchBarRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onSelectProduct={handleSelectWorkspaceProduct}
                onCreateProductClick={(query) => {
                  setQuickCreateProductName(query);
                  setIsQuickCreateModalOpen(true);
                }}
                placeholder="Scan barcode or search product / medicine by name, SKU, or brand..."
                size="md"
                showDetailsPreview
                showQuickCreateAction
              />
            </div>

            <div className="hidden xl:flex items-center gap-2 text-[11px] text-text-muted shrink-0">
              <span>Enter: Next field</span>
              <span>•</span>
              <span>←: Prev field</span>
              <span>•</span>
              <span>Free / Sch% auto-calculates Rate</span>
            </div>
          </div>

          {/* ── SCROLLABLE POS CART TABLE ── */}
          <div
            className="flex-1 overflow-y-auto overflow-x-auto min-h-0"
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "ArrowLeft") return;

              const fields = Array.from(
                event.currentTarget.querySelectorAll("input, select, textarea")
              ).filter((field) => !field.disabled && field.tabIndex !== -1);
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
                searchBarRef.current?.focus();
              }
            }}
          >
            {cart.length > 0 ? (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 shadow-2xs">
                  <tr className="bg-surface-alt/95 backdrop-blur-xs border-b border-border/80 text-[10px] font-bold text-text-muted uppercase tracking-wider select-none whitespace-nowrap">
                    <th className="py-2 px-2 text-center w-8">#</th>
                    <th className="py-2 px-2 min-w-[140px]">Product</th>
                    <th className="py-2 px-1.5 font-mono w-24">Batch</th>
                    <th className="py-2 px-1.5 font-mono w-16">Expiry</th>
                    <th className="py-2 px-1.5 font-mono text-center w-[98px]">Qty</th>
                    <th className="py-2 px-1.5 font-mono text-center w-14">Free</th>
                    <th className="py-2 px-1.5 font-mono text-center w-14">Sch%</th>
                    <th className="py-2 px-1.5 font-mono text-center w-14">Disc%</th>
                    <th className="py-2 px-1.5 font-mono text-right w-18">MRP</th>
                    <th className="py-2 px-1.5 font-mono w-16">HSN</th>
                    <th className="py-2 px-1.5 font-mono text-center w-14">GST%</th>
                    <th className="py-2 px-1.5 font-mono text-right w-20">Rate</th>
                    <th className="py-2 px-1.5 font-mono text-center w-14">CRate%</th>
                    <th className="py-2 px-2 font-mono text-right w-24">Amount</th>
                    <th className="py-2 px-1.5 w-8 text-center" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {cart.map((item, idx) => {
                    const lineAmt = getItemAmount(item);
                    return (
                      <tr key={item.id} className="hover:bg-surface-hover/60 transition-colors group">
                        {/* # */}
                        <td className="py-1.5 px-2 text-center text-text-muted font-mono text-[10px]">
                          {idx + 1}
                        </td>

                        {/* 1. Product */}
                        <td className="py-1.5 px-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-text text-xs block truncate max-w-[145px]" title={item.name}>
                              {item.name}
                            </span>
                            {!item.productId && (
                              <span
                                className="text-[9px] font-semibold text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300 px-1.5 py-0.2 rounded border border-amber-300 dark:border-amber-700 shrink-0 cursor-pointer hover:bg-amber-100"
                                title="New Product: Will auto-register in catalog on save, or click to customize"
                                onClick={() => {
                                  setQuickCreateProductName(item.name);
                                  setQuickCreateItemTargetId(item.id);
                                  setIsQuickCreateModalOpen(true);
                                }}
                              >
                                New
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-text-muted block truncate">
                            {item.pack || "Pack"}
                          </span>
                        </td>

                        {/* 2. Batch */}
                        <td className="py-1.5 px-1.5">
                          <BatchInputWithDropdown
                            item={item}
                            updateItemField={updateItemField}
                            currentBranchId={currentBranchId}
                          />
                        </td>

                        {/* 3. Expiry */}
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            placeholder="MM/YY"
                            maxLength={5}
                            value={item.expiry || ""}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "expiry", formatExpiryInput(e.target.value, item.expiry))}
                            className="w-14 h-7 text-center rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1 font-mono text-xs text-text font-semibold outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                          />
                        </td>

                        {/* 4. Qty Stepper */}
                        <td className="py-1.5 px-1.5 text-center">
                          <div className="inline-flex items-center gap-0.5 bg-surface-alt rounded-lg border border-border p-0.5">
                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => updateItemField(item.id, "qty", Math.max(1, (Number(item.qty) || 1) - 1))}
                              disabled={(Number(item.qty) || 1) <= 1}
                              className="size-5 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >
                              <Minus className="size-3" />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.qty === 0 ? "" : (item.qty ?? "")}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => updateItemField(item.id, "qty", e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))}
                              className="w-9 text-center bg-transparent border-0 font-mono font-bold text-[11px] text-text outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              placeholder="Qty"
                            />

                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => updateItemField(item.id, "qty", (Number(item.qty) || 0) + 1)}
                              className="size-5 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer transition-colors"
                            >
                              <Plus className="size-3" />
                            </button>
                          </div>
                        </td>

                        {/* 5. Free */}
                        <td className="py-1.5 px-1.5 text-center">
                          <input
                            type="number"
                            min="0"
                            value={item.freeQty === 0 ? "" : (item.freeQty ?? "")}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "freeQty", e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)))}
                            onBlur={() => handleFreeBlurOrTab(item)}
                            onKeyDown={(e) => {
                              if (e.key === "Tab" && !e.shiftKey) {
                                handleFreeBlurOrTab(item);
                              }
                            }}
                            className="w-12 h-7 text-center rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1 font-mono text-xs text-text-muted outline-none focus:ring-1 focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            placeholder="0"
                          />
                        </td>

                        {/* 6. SCH% */}
                        <td className="py-1.5 px-1.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            value={item.schPct === 0 ? "" : (item.schPct ?? "")}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "schPct", e.target.value === "" ? 0 : Number(e.target.value))}
                            onBlur={() => handleSchBlurOrTab(item)}
                            onKeyDown={(e) => {
                              if (e.key === "Tab" && !e.shiftKey) {
                                handleSchBlurOrTab(item);
                              }
                            }}
                            className="w-12 h-7 text-center rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1 font-mono text-xs text-text outline-none focus:ring-1 focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            placeholder="0"
                          />
                        </td>

                        {/* 7. Disc% */}
                        <td className="py-1.5 px-1.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            value={item.disc === 0 ? "" : (item.disc ?? "")}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "disc", e.target.value === "" ? 0 : Number(e.target.value))}
                            className="w-12 h-7 text-center rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1 font-mono text-xs text-text outline-none focus:ring-1 focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            placeholder="0"
                          />
                        </td>

                        {/* 8. MRP */}
                        <td className="py-1.5 px-1.5 font-mono text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.mrp === 0 ? "" : (item.mrp ?? "")}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "mrp", e.target.value === "" ? 0 : Number(e.target.value))}
                            className="w-16 h-7 text-right rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1.5 font-mono text-xs text-text outline-none focus:ring-1 focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </td>

                        {/* 9. HSN */}
                        <td className="py-1.5 px-1.5 font-mono text-xs text-text-muted">
                          <input
                            type="text"
                            value={item.hsn || ""}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "hsn", e.target.value)}
                            className="w-14 h-7 rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1.5 font-mono text-xs text-text outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                            placeholder="HSN"
                          />
                        </td>

                        {/* 10. GST% */}
                        <td className="py-1.5 px-1.5 font-mono text-center">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.gst ?? ""}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "gst", e.target.value === "" ? "" : Number(e.target.value))}
                            className="w-12 h-7 text-center rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1 font-mono text-xs font-bold text-purple-600 dark:text-purple-400 outline-none focus:ring-1 focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </td>

                        {/* 11. Rate */}
                        <td className="py-1.5 px-1.5 font-mono text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.rate === 0 ? "" : (item.rate ?? "")}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "rate", e.target.value === "" ? 0 : Number(e.target.value))}
                            className="w-18 h-7 text-right rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1.5 font-mono text-xs font-bold text-text outline-none focus:ring-1 focus:ring-primary focus:border-primary tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </td>

                        {/* 12. CRate% */}
                        <td className="py-1.5 px-1.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            value={item.cRatePct === 0 ? "" : (item.cRatePct ?? "")}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateItemField(item.id, "cRatePct", e.target.value === "" ? 0 : Number(e.target.value))}
                            className="w-12 h-7 text-center rounded-md border border-border/80 bg-surface hover:border-primary/60 px-1 font-mono text-xs text-text outline-none focus:ring-1 focus:ring-primary focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            placeholder="0"
                          />
                        </td>

                        {/* 13. Amount */}
                        <td className="py-1.5 px-2 font-mono text-right font-black text-primary text-xs sm:text-[13px] tabular-nums">
                          ₹{lineAmt.toFixed(2)}
                        </td>

                        {/* 14. Actions */}
                        <td className="py-1.5 px-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="size-6 inline-flex items-center justify-center rounded text-text-muted hover:text-error hover:bg-error-soft/30 transition-colors cursor-pointer opacity-70 group-hover:opacity-100"
                            title="Remove item"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="flex flex-col items-center justify-center h-full py-16 gap-4">
                <div className="size-16 rounded-2xl bg-surface-alt flex items-center justify-center border border-border">
                  <Barcode className="size-8 text-text-muted opacity-40" />
                </div>
                <div className="text-center space-y-1 max-w-sm px-4">
                  <p className="text-sm font-bold text-text-muted">Purchase terminal is empty</p>
                  <p className="text-xs text-text-muted/75">
                    Select a supplier, enter Supplier Inv No (or scan/search products above) to stage batches, schemes, and GST.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT DOCKED CHECKOUT & SUMMARY RAIL (320px) ── */}
        <div className="w-[320px] shrink-0 h-full max-h-full flex flex-col border-l border-border bg-surface overflow-hidden">
          {isSupplierAutoLookupEnabled && supplierInterCompanyLookup?.found && (
            <div className="px-4 pt-3 pb-2.5 border-b border-border/70 shrink-0">
              <InterCompanyInlineNotice
                lookupResult={supplierInterCompanyLookup}
                onUpdated={refreshSupplierInterCompanyLookup}
                className="p-2.5"
              />
            </div>
          )}

          {/* Scrollable Summary & Payment Controls */}
          <div className="flex-1 overflow-y-auto min-h-0 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted flex items-center gap-1.5">
                <ShoppingCart className="size-3.5" />
                Items / Qty
              </span>
              <span className="text-xs font-bold text-text font-mono tabular-nums">
                {cart.length} lines · {cartItemCount}
              </span>
            </div>

            <div className="border-t border-border/60" />

            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted">Gross Amount</span>
              <span className="text-xs font-bold text-text font-mono tabular-nums">
                ₹{cartGrossTotal.toFixed(2)}
              </span>
            </div>

            {cartSchemeDiscount > 0 && (
              <div className="flex items-center justify-between py-0.5 text-emerald-600 dark:text-emerald-400">
                <span className="text-xs">Scheme Disc.</span>
                <span className="text-xs font-bold font-mono tabular-nums">
                  -₹{cartSchemeDiscount.toFixed(2)}
                </span>
              </div>
            )}

            {cartTradeDiscount > 0 && (
              <div className="flex items-center justify-between py-0.5 text-emerald-600 dark:text-emerald-400">
                <span className="text-xs">Trade Disc.</span>
                <span className="text-xs font-bold font-mono tabular-nums">
                  -₹{cartTradeDiscount.toFixed(2)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted">Taxable Subtotal</span>
              <span className="text-xs font-bold text-text font-mono tabular-nums">
                ₹{cartTaxableSubtotal.toFixed(2)}
              </span>
            </div>

            {/* Inline Extra Disc / Charge */}
            <div className="flex items-center justify-between py-0.5 gap-2">
              <div className="flex items-center gap-1.5 text-xs text-text-muted">
                <span>Extra Disc %</span>
                <input
                  type="number"
                  step="0.1"
                  value={extraDiscountPct === 0 ? "" : extraDiscountPct}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setExtraDiscountPct(e.target.value === "" ? 0 : Number(e.target.value))}
                  aria-label="Extra Discount Percentage"
                  className="w-12 h-6 text-center rounded border border-border bg-surface-alt font-mono text-[11px] font-bold text-text outline-none focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder="0"
                />
              </div>
              <span
                className={cn(
                  "text-xs font-bold font-mono tabular-nums",
                  extraDiscountAmt > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : extraDiscountAmt < 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-text-muted"
                )}
              >
                {extraDiscountAmt >= 0 ? "-" : "+"}₹{Math.abs(extraDiscountAmt).toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between py-0.5">
              <span className="text-xs text-text-muted">Est. GST Tax</span>
              <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 font-mono tabular-nums">
                +₹{estTax.toFixed(2)}
              </span>
            </div>

            {/* Compact GST Slabs Pills */}
            {cart.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {getTaxSlabBreakdown().map((slab) => (
                  <span
                    key={slab.gstPct}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-alt border border-border text-[10px] font-mono text-text-muted"
                  >
                    <strong className="text-purple-600 dark:text-purple-400">{slab.gstPct}%</strong>
                    <span>₹{slab.totalTax.toFixed(2)}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="border-t border-border/60 my-1" />

            {/* Grand Total Highlight Box */}
            <div className="bg-primary/8 rounded-xl border border-primary/15 p-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary/75">
                  Bill Grand Total
                </p>
                <p className="text-2xl font-black text-text tabular-nums font-mono leading-none mt-0.5">
                  ₹{cartGrandTotal.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Receipt className="size-5 text-primary" />
              </div>
            </div>

            {/* Payment Settlement Block */}
            <div className="rounded-xl border border-border bg-surface-alt/40 p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Settlement Mode
                </span>
                <UIBadge
                  variant="soft"
                  color={
                    computedPaymentStatus === "PAID"
                      ? "success"
                      : computedPaymentStatus === "PARTIAL"
                      ? "warning"
                      : "neutral"
                  }
                  size="xs"
                >
                  {computedPaymentStatus}
                </UIBadge>
              </div>

              <div className="grid grid-cols-4 gap-1 bg-surface p-0.5 rounded-lg border border-border">
                {[
                  { id: "CREDIT", label: "Credit" },
                  { id: "CASH", label: "Cash" },
                  { id: "UPI", label: "UPI" },
                  { id: "BANK", label: "Bank" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPaymentMode(opt.id);
                      setPaymentSplits(null);
                      if (opt.id === "CREDIT") {
                        setAmountPaid(0);
                      } else if ((!amountPaid || Number(amountPaid) <= 0) && cartGrandTotal > 0) {
                        setAmountPaid(cartGrandTotal);
                      }
                    }}
                    className={cn(
                      "py-1 rounded-md text-[10.5px] font-bold transition-colors cursor-pointer",
                      paymentMode === opt.id
                        ? "bg-primary text-white shadow-xs"
                        : "text-text-muted hover:text-text"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {paymentMode === "SPLIT" && (
                <div className="text-[10.5px] font-semibold text-primary bg-primary/10 border border-primary/20 rounded-md px-2 py-1 flex items-center justify-between">
                  <span>Split Payment Synced</span>
                  <span className="font-mono">₹{numericAmountPaid.toFixed(2)}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex-1">
                  <span className="text-[10px] font-semibold text-text-muted block mb-0.5">
                    Paid Now (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="w-full h-8 text-xs px-2 rounded-lg border border-border bg-surface text-emerald-700 dark:text-emerald-400 font-mono font-bold outline-none focus:border-primary"
                    placeholder="0.00"
                    value={amountPaid === 0 ? "" : amountPaid}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setAmountPaid(val);
                      if (val > 0 && paymentMode === "CREDIT") {
                        setPaymentMode("CASH");
                      } else if (val === 0) {
                        setPaymentMode("CREDIT");
                        setPaymentSplits(null);
                      }
                    }}
                  />
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] font-semibold text-text-muted block mb-0.5">
                    Payable Due
                  </span>
                  <span className="font-mono font-bold text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                    ₹{amountDue.toFixed(2)}
                  </span>
                </div>
              </div>

              {Array.isArray(cashDenominations) && cashDenominations.length > 0 && (
                <div className="pt-1 border-t border-border/50 flex flex-wrap items-center gap-1">
                  <span className="text-[9.5px] font-bold text-text-muted uppercase mr-0.5">Notes:</span>
                  {cashDenominations.map((d, idx) => (
                    <span
                      key={`${d.denomination}-${idx}`}
                      className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-700 dark:text-emerald-400"
                    >
                      ₹{d.denomination}×{d.quantity ?? d.count ?? 0}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Permanent Bottom CTA */}
          <div className="p-3 border-t border-border/70 bg-surface shrink-0 space-y-1.5">
            <UIButton
              ref={previewButtonRef}
              variant="primary"
              size="lg"
              fullWidth
              disabled={cart.length === 0 || isSubmitting}
              isLoading={isSubmitting}
              onClick={handleOpenPreview}
              startIcon={!isSubmitting ? <ShieldCheck className="size-4" /> : undefined}
              className="font-bold shadow-xs"
            >
              {cart.length === 0
                ? "Add items to proceed"
                : billId
                ? `Review & Update · ₹${cartGrandTotal.toLocaleString("en-IN")}`
                : `Preview & Save Bill · ₹${cartGrandTotal.toLocaleString("en-IN")}`}
            </UIButton>
          </div>
        </div>
      </div>

      {/* Purchase Bill Preview Modal */}
      <UIModal
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        size="3xl"
      >
        <UIModalHeader>
          <div className="flex items-center justify-between w-full">
            <div>
              <UIModalTitle className="flex items-center gap-2">
                <FileSpreadsheet className="size-5 text-primary" />
                <span>{billId ? "Edit Purchase Bill Preview" : "Purchase Bill Preview"}</span>
              </UIModalTitle>
              <UIModalDescription>
                Review inwards bill details, rates, and scheme discounts before final submission
              </UIModalDescription>
            </div>
            <button
              onClick={() => setIsPreviewModalOpen(false)}
              className="p-1.5 rounded-full text-text-muted hover:text-text hover:bg-surface-hover transition-colors"
            >
              <X className="size-5" />
            </button>
          </div>
        </UIModalHeader>

        <UIModalBody className="space-y-4">
          {/* Summary Header */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 bg-surface-alt/70 p-3.5 rounded-2xl border border-border text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-text-muted block">Supplier</span>
              <span className="font-extrabold text-primary block truncate">
                {selectedSupplier?.name || "No Supplier Selected"}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-text-muted block">Bill Number</span>
              <span className="font-mono font-bold text-text block">{purchaseBillNo || "Auto-calculated"}</span>
              {supplierInvoiceNo && (
                <span className="text-[9px] font-medium text-text-muted block mt-0.5">Inv: {supplierInvoiceNo}</span>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-text-muted block">Invoice Date</span>
              <span className="font-mono font-bold text-text block">{invoiceDate || "Today"}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-text-muted block">Rate Basis</span>
              <span className="font-bold text-primary block">{rateBasis}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-success block">
                Amount Paid ({formatPaymentModeLabel(paymentMode)})
              </span>
              <span className="font-mono font-bold text-success block">₹{(numericAmountPaid || 0).toFixed(2)}</span>
              {Array.isArray(cashDenominations) && cashDenominations.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {cashDenominations.map((d, idx) => (
                    <span
                      key={`${d.denomination}-${idx}`}
                      className="inline-flex items-center px-1 py-0.5 rounded bg-success-soft border border-success/20 text-[9.5px] font-mono text-success"
                    >
                      ₹{d.denomination}×{d.quantity ?? d.count ?? 0}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-error block">Amount Due</span>
              <span className="font-mono font-bold text-error block">₹{(amountDue || 0).toFixed(2)}</span>
            </div>
          </div>

          {/* Main Content: Items Table (Left) + Summary & GST Slab (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Cart Items Table */}
            <div className="lg:col-span-8 overflow-x-auto rounded-xl border border-border bg-surface max-h-[380px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-alt/80 text-[10px] font-bold text-text-muted uppercase tracking-wider whitespace-nowrap">
                    <th className="py-2 px-2.5">Product</th>
                    <th className="py-2 px-2 font-mono">Batch</th>
                    <th className="py-2 px-2 font-mono">Expiry</th>
                    <th className="py-2 px-2 font-mono text-center">Qty</th>
                    <th className="py-2 px-2 font-mono text-center">Free</th>
                    <th className="py-2 px-2 font-mono text-center">SCH%</th>
                    <th className="py-2 px-2 font-mono text-center">Disc%</th>
                    <th className="py-2 px-2 font-mono text-right">MRP</th>
                    <th className="py-2 px-2 font-mono">HSN</th>
                    <th className="py-2 px-2 font-mono text-center">GST%</th>
                    <th className="py-2 px-2 font-mono text-right">Rate</th>
                    <th className="py-2 px-2 font-mono text-center">CRate%</th>
                    <th className="py-2 px-2.5 font-mono text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {cart.map((item) => (
                    <tr key={item.id} className="hover:bg-surface-hover/50">
                      <td className="py-2 px-2.5 font-bold text-text truncate max-w-[130px]">{item.name}</td>
                      <td className="py-2 px-2 font-mono text-[11px] text-text-muted">{item.batch || "-"}</td>
                      <td className="py-2 px-2 font-mono text-[11px] text-text-muted">{item.expiry || "-"}</td>
                      <td className="py-2 px-2 font-mono text-center font-bold text-text">{item.qty}</td>
                      <td className="py-2 px-2 font-mono text-center text-text-muted">{item.freeQty || 0}</td>
                      <td className="py-2 px-2 font-mono text-center text-text">{item.schPct || 0}%</td>
                      <td className="py-2 px-2 font-mono text-center text-text">{item.disc || 0}%</td>
                      <td className="py-2 px-2 font-mono text-right text-text">₹{Number(item.mrp || 0).toFixed(2)}</td>
                      <td className="py-2 px-2 font-mono text-[11px] text-text-muted">{item.hsn || "-"}</td>
                      <td className="py-2 px-2 font-mono text-center font-bold text-primary">{item.gst ?? 0}%</td>
                      <td className="py-2 px-2 font-mono text-right font-bold text-text">₹{Number((rateBasis === "PTR" ? (item.rateB || item.rate) : (item.rateA || item.rate)) || 0).toFixed(2)}</td>
                      <td className="py-2 px-2 font-mono text-center text-text">{item.cRatePct || 0}%</td>
                      <td className="py-2 px-2.5 font-mono text-right font-extrabold text-primary">
                        ₹{getItemBaseAmount(item).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Right: Bill Summary + GST Slab */}
            <div className="lg:col-span-4 space-y-4">
              {/* Bill Financial Summary */}
              <div className="space-y-2 flex flex-col justify-between bg-surface-alt/60 p-3.5 rounded-2xl border border-border">
                <span className="text-[11px] font-bold text-text uppercase tracking-wider block border-b border-border/60 pb-1">
                  Bill Financial Summary
                </span>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-text-muted">
                    <span>Gross Total:</span>
                    <span className="font-bold font-mono text-text">₹{cartGrossTotal.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center text-text-muted ">
                    <span>Scheme Disc:</span>
                    <span className="font-bold font-mono">-₹{cartSchemeDiscount.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center text-text-muted">
                    <span>Trade Disc:</span>
                    <span className="font-bold font-mono">-₹{cartTradeDiscount.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center text-text-muted">
                    <span className="flex items-center gap-1.5">
                      Extra Disc:
                      <input
                        type="number"
                        step="0.1"
                        value={extraDiscountPct === 0 ? "" : extraDiscountPct}
                        onChange={(e) => setExtraDiscountPct(e.target.value === "" ? 0 : Number(e.target.value))}
                        className="w-12 text-center rounded-none border-0 border-b border-text-muted bg-transparent px-1 py-0.5 font-mono text-xs font-bold text-text outline-none focus:border-primary"
                      />
                      <span className="text-[10px] font-bold">%</span>
                    </span>
                    <span className="font-bold font-mono">
                      {extraDiscountAmt >= 0 ? "-" : "+"}₹{Math.abs(extraDiscountAmt).toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-text font-semibold pt-1 border-t border-border/60">
                    <span>Taxable After Extra Disc:</span>
                    <span className="font-extrabold font-mono">₹{cartTaxableAfterExtra.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center text-primary">
                    <span>Est. GST Tax:</span>
                    <span className="font-bold font-mono">+₹{estTax.toFixed(2)}</span>
                  </div>

                  <div className="pt-2 border-t border-border flex justify-between items-center">
                    <span className="text-xs font-black text-text">Grand Total:</span>
                    <span className="text-lg font-black font-mono text-primary">
                      ₹{cartGrandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* GST Tax Slab Breakdown */}
              <div className="space-y-1.5 flex flex-col justify-between bg-surface-alt/40 p-3 rounded-2xl border border-border">
                <span className="text-[11px] font-bold text-text uppercase tracking-wider block">
                  GST Tax Slab Breakdown
                </span>
                <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-border bg-surface-alt/80 text-[10px] font-bold text-text-muted uppercase tracking-wider">
                        <th className="py-2 px-2.5">Slab</th>
                        <th className="py-2 px-2 font-mono text-right">Taxable</th>
                        <th className="py-2 px-2 font-mono text-right">CGST</th>
                        <th className="py-2 px-2 font-mono text-right">SGST</th>
                        <th className="py-2 px-2.5 font-mono text-right">Tax</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 font-mono text-[11px]">
                      {getTaxSlabBreakdown().map((slab) => (
                        <tr key={slab.gstPct} className="hover:bg-surface-hover/50">
                          <td className="py-1.5 px-2.5 font-bold text-primary font-sans">
                            {slab.gstPct}%
                          </td>
                          <td className="py-1.5 px-2 text-right font-medium text-text">
                            ₹{slab.taxable.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-2 text-right text-text-muted">
                            ₹{slab.cgstAmt.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-2 text-right text-text-muted">
                            ₹{slab.sgstAmt.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-bold text-primary">
                            ₹{slab.totalTax.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </UIModalBody>

        <UIModalFooter className="flex-col sm:flex-row justify-between items-center gap-3">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <UIButton
              variant="outline"
              size="sm"
              onClick={handleRateCheck}
              className="flex-1 sm:flex-none font-bold text-xs"
            >
              Rate Check
            </UIButton>
            <UIButton
              variant="outline"
              size="sm"
              onClick={handleSchemeCheck}
              className="flex-1 sm:flex-none font-bold text-xs"
            >
              Scheme Check
            </UIButton>
          </div>
          <UIButton
            variant="primary"
            size="sm"
            onClick={handleFinalSubmit}
            disabled={isSubmitting}
            className="w-full sm:w-auto font-bold text-xs"
            rightIcon={<CheckCircle2 className="size-4" />}
          >
            {isSubmitting
              ? "Saving..."
              : billId
                ? `Update & Submit (₹${cartGrandTotal.toFixed(2)})`
                : `Confirm & Submit (₹${cartGrandTotal.toFixed(2)})`}
          </UIButton>
        </UIModalFooter>
      </UIModal>

      {/* Scheme Check Modal */}
      <PurchaseBillSchemeCheckModal
        isOpen={isSchemeCheckModalOpen}
        onClose={() => setIsSchemeCheckModalOpen(false)}
        items={cart}
        onApply={handleApplySchemeCheck}
      />

      {/* Rate Check Modal */}
      <PurchaseBillRateCheckModal
        isOpen={isRateCheckModalOpen}
        onClose={() => setIsRateCheckModalOpen(false)}
        items={cart}
        onApply={handleApplyRateCheck}
        purchaseBillNo={purchaseBillNo || "New Bill"}
        supplierName={selectedSupplier?.businessName || "Unknown Supplier"}
        purchaseBillDate={invoiceDate}
        initialRateBasis={rateBasis}
      />

      <QuickCreateProductModal
        open={isQuickCreateModalOpen}
        onClose={() => {
          setIsQuickCreateModalOpen(false);
          setQuickCreateItemTargetId(null);
        }}
        defaultName={quickCreateProductName}
        onSuccess={(newProduct) => {
          if (quickCreateItemTargetId) {
            setCart((prev) =>
              prev.map((it) => {
                if (it.id === quickCreateItemTargetId) {
                  return {
                    ...it,
                    productId: newProduct._id || newProduct.id,
                    name: newProduct.name || it.name,
                    pack: newProduct.pack || it.pack,
                    isNewProduct: false,
                    isMatched: true,
                  };
                }
                return it;
              })
            );
            setQuickCreateItemTargetId(null);
          } else {
            handleSelectWorkspaceProduct(newProduct);
          }
        }}
      />

      <QuickCreateSupplierModal
        open={isQuickCreateSupplierModalOpen}
        onClose={() => setIsQuickCreateSupplierModalOpen(false)}
        defaultName={quickCreateSupplierName}
        onSuccess={(newSupplier) => {
          setSelectedSupplier(newSupplier);
          setTimeout(() => {
            searchBarRef.current?.focus();
          }, 100);
        }}
      />

      {/* Import Purchase Bill (OCR) Modal */}
      <ImportPurchaseBillModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onApplyPrefill={applyImportedPrefillData}
      />

      <InterCompanyHandshakeModal
        isOpen={Boolean(billHandshakePrompt)}
        onClose={() => setBillHandshakePrompt(null)}
        lookupResult={billHandshakePrompt?.data || null}
        contextLabel="this Purchase Bill"
        continueLabel={billHandshakePrompt?.submitAfter ? "Save Purchase Bill Locally" : "Continue Filling Bill"}
        pendingContinueLabel={billHandshakePrompt?.submitAfter ? "Save Locally Anyway" : "Continue Filling Bill"}
        onConnectionChange={refreshSupplierInterCompanyLookup}
        onContinue={() => {
          const shouldSubmit = Boolean(billHandshakePrompt?.submitAfter);
          setBillHandshakePrompt(null);
          if (shouldSubmit) handleFinalSubmit({ bypassHandshakeCheck: true });
        }}
      />
    </section>
  );
};

export default CreatePurchaseBillDesktopPage;
