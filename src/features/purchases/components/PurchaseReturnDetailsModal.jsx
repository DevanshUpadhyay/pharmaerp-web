// src/features/purchases/components/PurchaseReturnDetailsModal.jsx

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Printer,
  Receipt,
  Package,
  CheckCircle2,
  Loader2,
  Sparkles,
  ArrowUpRight,
  Edit2,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIBadge,
  UIStatusIndicator,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  uiToast,
} from "@/components/ui";
import { ReturnBoxLabelModal } from "./ReturnBoxLabelModal";
import { printPurchaseReturnDebitNote } from "../utils/printDebitNote";
import purchaseReturnService from "../services/purchaseReturnService";
import useBranch from "@/features/branch/hooks/useBranch";
import { ROUTES } from "@/constants";
import { isPurchaseReturnEditLocked } from "../utils/purchaseReturnCalc";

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
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const cleanBatchNo = (val) =>
  String(val || "")
    .replace(/\s*\[(EXPIRED|BROKEN|SCRAP|FRESH_RETURN|IN|INCOMING)\]/gi, "")
    .trim();

export const PurchaseReturnDetailsModal = ({
  isOpen,
  onClose,
  purchaseReturn,
  onUpdated,
}) => {
  const navigate = useNavigate();
  const { currentBranch, activeBranchId } = useBranch();
  const [showBoxLabelModal, setShowBoxLabelModal] = useState(false);
  const [isIngesting, setIsIngesting] = useState(false);
  const [showIngestConfirm, setShowIngestConfirm] = useState(false);

  // Enriched return record cached by ID when subSupplierName is missing
  const [detailedReturn, setDetailedReturn] = useState(null);

  useEffect(() => {
    if (!isOpen || !purchaseReturn?._id) return;

    const hasMissingSub = (purchaseReturn.items || []).some((i) => !i.subSupplierName);
    if (!hasMissingSub) return;

    let cancelled = false;
    purchaseReturnService
      .getPurchaseReturnById(purchaseReturn._id)
      .then((res) => {
        if (cancelled) return;
        const fresh = res.data?.data || res.data;
        if (fresh?._id) {
          setDetailedReturn(fresh);
          if (onUpdated) onUpdated(fresh);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isOpen, purchaseReturn, onUpdated]);

  if (!isOpen || !purchaseReturn) return null;

  const activeReturn =
    detailedReturn && detailedReturn._id === purchaseReturn._id
      ? detailedReturn
      : purchaseReturn;
  const supplier = activeReturn.supplierId || {};
  const branch = activeReturn.branchId || {};
  const items = activeReturn.items || [];

  const isCreationBranch =
    Boolean(branch._id || branch) &&
    (String(branch._id || branch) === String(activeBranchId) ||
      String(branch._id || branch) === String(currentBranch?._id));
  const isOtherBranch = !isCreationBranch;

  const isAlreadyIngested = Boolean(activeReturn.ingestionDetails?.ingestedToStore);
  const isIncomingBranchView =
    isOtherBranch &&
    String(
      activeReturn.shippingDetails?.destinationBranchId?._id ||
        activeReturn.shippingDetails?.destinationBranchId ||
        ""
    ) === String(activeBranchId || currentBranch?._id || "");
  const isEditLocked = isPurchaseReturnEditLocked(activeReturn);
  const canEditReturn = !isIncomingBranchView && !isEditLocked;

  const freshItems = items.filter((item) => {
    const isBroken =
      item.sourceBin === "SCRAP_BROKEN" ||
      activeReturn.returnMotive === "BROKEN" ||
      (item.batchNo && item.batchNo.includes("[BROKEN]"));
    const isExpired =
      item.sourceBin === "SCRAP_EXPIRED" ||
      activeReturn.returnMotive === "EXPIRED" ||
      (item.batchNo && item.batchNo.includes("[EXPIRED]"));
    return !isBroken && !isExpired;
  });

  const hasFreshItems = freshItems.length > 0;
  const totalFreshQty = freshItems.reduce(
    (acc, i) => acc + (Number(i.returnQty) || 0),
    0
  );
  const totalReturnQty = items.reduce(
    (acc, i) => acc + (Number(i.returnQty) || 0),
    0
  );

  const handleIngestFreshStock = async () => {
    setIsIngesting(true);
    try {
      const res = await purchaseReturnService.ingestFreshStockToStore(
        activeReturn._id,
        activeBranchId || currentBranch?._id
      );
      const updated = res.data?.data || res.data;
      uiToast.success(
        `Successfully ingested ${totalFreshQty} fresh unit(s) into store shelf inventory!`
      );
      setShowIngestConfirm(false);
      if (updated?._id) {
        setDetailedReturn(updated);
        if (onUpdated) onUpdated(updated);
      }
    } catch (err) {
      console.error("Failed to ingest fresh stock:", err);
      uiToast.error(
        err.response?.data?.message ||
          err.message ||
          "Failed to ingest fresh stock into store"
      );
    } finally {
      setIsIngesting(false);
    }
  };

  const handlePrintDebitNote = () => {
    printPurchaseReturnDebitNote(activeReturn, {
      originBranch: branch,
      mode: "DEBIT_NOTE",
    });
  };

  const handlePrintCreditNote = () => {
    printPurchaseReturnDebitNote(activeReturn, {
      originBranch: branch,
      mode: "CREDIT_NOTE",
    });
  };

  return (
    <>
      <UIModal isOpen={isOpen} onClose={onClose} size="xl">
        {/* ── 1. Compact Header ── */}
        <UIModalHeader className="px-5 pt-4 pb-3 border-b border-border bg-surface-alt/35">
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
              <Receipt className="size-4.5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <UIModalTitle className="text-base sm:text-lg font-extrabold text-text font-mono tracking-tight">
                  Debit Note #{activeReturn.debitNoteNo || activeReturn.returnNo}
                </UIModalTitle>
                <UIStatusIndicator
                  status={
                    activeReturn.status === "CONFIRMED"
                      ? "success"
                      : activeReturn.status === "CANCELLED"
                      ? "error"
                      : "draft"
                  }
                  label={activeReturn.status}
                  variant="badge"
                  size="xs"
                />
                <UIBadge
                  variant="soft"
                  color={
                    activeReturn.returnMotive === "SELLABLE"
                      ? "primary"
                      : activeReturn.returnMotive === "EXPIRED"
                      ? "warning"
                      : activeReturn.returnMotive === "MIXED"
                      ? "info"
                      : "error"
                  }
                  size="xs"
                >
                  {activeReturn.returnMotive || "SELLABLE"}
                </UIBadge>
                {activeReturn.isApproved && (
                  <UIBadge
                    variant="soft"
                    color="success"
                    size="xs"
                    className="inline-flex items-center gap-1 font-bold"
                  >
                    <CheckCircle2 className="size-3" />
                    Approved
                  </UIBadge>
                )}
                {activeReturn.creditNoteNo && (
                  <UIBadge variant="soft" color="success" size="xs" className="font-mono font-bold">
                    CN #{activeReturn.creditNoteNo}
                  </UIBadge>
                )}
              </div>

              <UIModalDescription className="text-xs text-text-muted">
                Issued {formatDate(activeReturn.returnDate)}
                {activeReturn.returnNo && activeReturn.returnNo !== activeReturn.debitNoteNo
                  ? ` · Memo: ${activeReturn.returnNo}`
                  : ""}
                {branch?.name ? ` · Facility: ${branch.name}` : ""}
              </UIModalDescription>
            </div>
          </div>
        </UIModalHeader>

        {/* ── 2. Compact Body ── */}
        <UIModalBody className="px-5 py-3.5 space-y-3.5 max-h-[72vh] overflow-y-auto">
          {/* Flat Financial Strip */}
          <div className="grid grid-cols-3 gap-3 px-3.5 py-2.5 rounded-lg bg-surface-alt/50">
            <div>
              <span className="text-[11px] text-text-muted block">Total Debit</span>
              <span className="text-base font-extrabold font-mono text-primary tabular-nums">
                {formatCurrency(activeReturn.grandTotal)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-text-muted block">Taxable Subtotal</span>
              <span className="text-sm font-bold font-mono text-text tabular-nums">
                {formatCurrency(activeReturn.taxableSubtotal)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-text-muted block">
                GST Reversal ({items.length} {items.length === 1 ? "item" : "items"} · {totalReturnQty} qty)
              </span>
              <span className="text-sm font-bold font-mono text-text tabular-nums">
                {formatCurrency(activeReturn.totalGst)}
              </span>
            </div>
          </div>

          {/* Simple Supplier & Facility Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border/60 text-xs">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-text">
                  {supplier.businessName || "Unknown Supplier"}
                </span>
                {(supplier._id || activeReturn.supplierId) && (
                  <button
                    type="button"
                    onClick={() => {
                      const suppId =
                        supplier._id || activeReturn.supplierId?._id || activeReturn.supplierId;
                      onClose?.();
                      navigate(`/finance/reports/supplier-ledger?supplierId=${suppId}`);
                    }}
                    className="text-[11px] text-primary hover:underline font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    View Ledger <ArrowUpRight className="size-3" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-text-muted">
                <span>
                  GSTIN: <strong className="font-mono text-text">{supplier.gstNumber || "Unregistered"}</strong>
                </span>
                {supplier.mobile && <span className="font-mono">{supplier.mobile}</span>}
                {supplier.drugLicenseNumber && (
                  <span className="font-mono">DL: {supplier.drugLicenseNumber}</span>
                )}
                <span>Facility: {branch.name || "Main Facility"}</span>
              </div>
            </div>
            {activeReturn.remarks && (
              <span className="text-[11px] text-text-muted italic max-w-xs truncate">
                {activeReturn.remarks}
              </span>
            )}
          </div>

          {/* Compact Store Ingestion Notice (only when already ingested) */}
          {isAlreadyIngested && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs">
                <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-semibold text-text">
                  Ingested into Store Shelf Stock (
                  {activeReturn.ingestionDetails?.ingestedBranchId?.name ||
                    currentBranch?.name ||
                    branch?.name ||
                    "Store"}
                  )
                </span>
              </div>
              <UIBadge variant="soft" color="success" size="xs" className="font-bold">
                Stock Matrix Active
              </UIBadge>
            </div>
          )}

          {/* Compact Line Items Table */}
          <div className="rounded-xl border border-border bg-surface overflow-hidden">
            <UITable containerClassName="rounded-none border-0 shadow-none">
              <UITableHeader className="bg-surface-alt/70">
                <UITableRow className="border-b border-border text-[10.5px] uppercase font-bold text-text-muted">
                  <UITableHead className="py-2 px-2.5 text-center w-9">#</UITableHead>
                  <UITableHead className="py-2 px-2.5">Medicine &amp; Pack</UITableHead>
                  <UITableHead className="py-2 px-2.5">Batch / Exp</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-center">Qty</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-right">Rate</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-center">Discounts</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-right">GST</UITableHead>
                  <UITableHead className="py-2 px-2.5 text-right">Amount</UITableHead>
                </UITableRow>
              </UITableHeader>

              <UITableBody>
                {items.map((item, idx) => {
                  const sch = Number(item.schemeDiscountPct || 0);
                  const disc = Number(item.discountPct || 0);
                  const cond = Number(item.conditionDiscountPct || 0);
                  const discountParts = [
                    sch > 0 ? `Sch ${sch}%` : null,
                    disc > 0 ? `Disc ${disc}%` : null,
                    cond > 0 ? `Cond ${cond}%` : null,
                  ].filter(Boolean);

                  return (
                    <UITableRow key={item._id || idx} className="hover:bg-surface-hover/60">
                      <UITableCell className="py-2 px-2.5 text-center text-text-muted font-mono text-[11px]">
                        {idx + 1}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-xs">
                        <div className="font-semibold text-text leading-tight">
                          {item.productName}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          {item.pack && (
                            <span className="text-[10.5px] text-text-muted">{item.pack}</span>
                          )}
                          {item.purchaseBillNo && (
                            <span className="text-[10px] font-mono text-primary">
                              Bill #{item.purchaseBillNo}
                            </span>
                          )}
                          {item.subSupplierName &&
                            item.subSupplierName.toLowerCase() !==
                              String(branch?.companyId?.name || currentBranch?.companyId?.name || "")
                                .trim()
                                .toLowerCase() &&
                            item.subSupplierName.toLowerCase() !==
                              String(supplier?.businessName || supplier?.name || "")
                                .trim()
                                .toLowerCase() && (
                              <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400">
                                Sub: {item.subSupplierName}
                              </span>
                            )}
                        </div>
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 whitespace-nowrap">
                        <div className="font-mono font-semibold text-xs text-text">
                          {cleanBatchNo(item.batchNo) || item.batchNo}
                        </div>
                        <div className="text-[10.5px] text-text-muted font-mono">
                          Exp: {item.expiry || "—"}
                        </div>
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-center font-mono font-bold text-xs tabular-nums">
                        {item.returnQty}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-right font-mono text-xs tabular-nums">
                        {formatCurrency(item.rate)}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-center text-[10.5px] font-mono text-text-muted whitespace-nowrap">
                        {discountParts.length > 0 ? discountParts.join(" · ") : "—"}
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-right font-mono text-xs text-text-muted tabular-nums">
                        {item.gstPct || 0}%
                      </UITableCell>
                      <UITableCell className="py-2 px-2.5 text-right font-mono font-bold text-xs text-text tabular-nums whitespace-nowrap">
                        {formatCurrency(item.totalAmount)}
                      </UITableCell>
                    </UITableRow>
                  );
                })}
              </UITableBody>
            </UITable>
          </div>
        </UIModalBody>

        {/* ── 3. Compact Footer ── */}
        <UIModalFooter className="px-5 py-3 border-t border-border bg-surface-alt/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 w-full">
            <div className="flex items-center gap-2 flex-wrap">
              <UIButton
                variant="outline"
                size="sm"
                onClick={() => setShowBoxLabelModal(true)}
                startIcon={<Package className="size-3.5 text-primary" />}
              >
                Print Box Labels
              </UIButton>

              {canEditReturn && (
                <UIButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose?.();
                    navigate(ROUTES.EDIT_PURCHASE_RETURN(activeReturn._id), {
                      state: { editReturn: activeReturn },
                    });
                  }}
                  startIcon={<Edit2 className="size-3.5 text-primary" />}
                  className="font-semibold"
                >
                  Edit Return
                </UIButton>
              )}

              {hasFreshItems && !isAlreadyIngested && isOtherBranch && (
                <UIButton
                  variant="outline"
                  size="sm"
                  onClick={() => setShowIngestConfirm(true)}
                  disabled={isIngesting}
                  startIcon={<Sparkles className="size-3.5 text-emerald-600 dark:text-emerald-400" />}
                  className="font-semibold border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20"
                >
                  Ingest Fresh Stock
                </UIButton>
              )}
            </div>

            <div className="flex items-center gap-2 justify-end">
              <UIButton variant="ghost" size="sm" onClick={onClose}>
                Close
              </UIButton>
              <UIButton
                variant={activeReturn.creditNoteNo ? "outline" : "primary"}
                size="sm"
                onClick={handlePrintDebitNote}
                startIcon={<Printer className="size-3.5" />}
                className="font-semibold"
              >
                Print Debit Note
              </UIButton>
              {activeReturn.creditNoteNo && (
                <UIButton
                  variant="success"
                  size="sm"
                  onClick={handlePrintCreditNote}
                  startIcon={<Printer className="size-3.5" />}
                  className="font-bold"
                >
                  Print Credit Note
                </UIButton>
              )}
            </div>
          </div>
        </UIModalFooter>
      </UIModal>

      {/* Confirmation Modal for Ingesting Fresh General Stock */}
      {showIngestConfirm && (
        <UIModal isOpen={showIngestConfirm} onClose={() => setShowIngestConfirm(false)} size="md">
          <UIModalHeader className="px-5 pt-4 pb-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Sparkles className="size-4" />
              </div>
              <div>
                <UIModalTitle className="text-base font-bold text-text">
                  Ingest Fresh Stock into Store
                </UIModalTitle>
                <UIModalDescription className="text-xs text-text-muted">
                  Add fresh return items directly to shelf inventory
                </UIModalDescription>
              </div>
            </div>
          </UIModalHeader>

          <UIModalBody className="px-5 py-3.5 space-y-3">
            <div className="p-3 bg-surface-alt/50 border border-border rounded-xl text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-text-muted">Target Facility:</span>
                <span className="font-bold text-text">
                  {currentBranch?.name || branch?.name || "Active Facility"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Eligible Fresh Items:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {freshItems.length} {freshItems.length === 1 ? "item" : "items"} ({totalFreshQty} units)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Debit Note:</span>
                <span className="font-mono font-medium text-text">
                  #{activeReturn.debitNoteNo || activeReturn.returnNo}
                </span>
              </div>
            </div>

            <div className="border border-border rounded-xl overflow-hidden max-h-48 overflow-y-auto">
              <UITable containerClassName="rounded-none border-0 shadow-none">
                <UITableHeader>
                  <UITableRow className="bg-surface-alt/60">
                    <UITableHead className="py-2 px-2.5 text-[11px]">Product</UITableHead>
                    <UITableHead className="py-2 px-2.5 text-[11px] font-mono">Batch</UITableHead>
                    <UITableHead className="py-2 px-2.5 text-[11px] text-center">Exp</UITableHead>
                    <UITableHead className="py-2 px-2.5 text-[11px] text-right">Qty</UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {freshItems.map((item, idx) => (
                    <UITableRow key={item._id || idx}>
                      <UITableCell className="py-1.5 px-2.5 text-xs font-medium text-text">
                        {item.productName}
                        {item.pack && (
                          <span className="text-[10px] text-text-muted block">({item.pack})</span>
                        )}
                      </UITableCell>
                      <UITableCell className="py-1.5 px-2.5 text-xs font-mono">
                        {cleanBatchNo(item.batchNo)}
                      </UITableCell>
                      <UITableCell className="py-1.5 px-2.5 text-xs text-center text-text-muted">
                        {item.expiry || "—"}
                      </UITableCell>
                      <UITableCell className="py-1.5 px-2.5 text-xs font-bold text-right">
                        {item.returnQty}
                      </UITableCell>
                    </UITableRow>
                  ))}
                </UITableBody>
              </UITable>
            </div>

            <p className="text-[11px] text-text-muted leading-relaxed">
              These units will be credited immediately to the active store&apos;s sellable shelf stock.
            </p>
          </UIModalBody>

          <UIModalFooter className="px-5 py-3 border-t border-border">
            <div className="flex items-center justify-end gap-2 w-full">
              <UIButton
                variant="outline"
                size="sm"
                onClick={() => setShowIngestConfirm(false)}
                disabled={isIngesting}
              >
                Cancel
              </UIButton>
              <UIButton
                variant="success"
                size="sm"
                onClick={handleIngestFreshStock}
                disabled={isIngesting}
                startIcon={
                  isIngesting ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )
                }
                className="font-bold"
              >
                {isIngesting ? "Ingesting..." : "Confirm & Ingest"}
              </UIButton>
            </div>
          </UIModalFooter>
        </UIModal>
      )}

      {/* Transport Box Labels Generator Modal */}
      {showBoxLabelModal && (
        <ReturnBoxLabelModal
          isOpen={showBoxLabelModal}
          onClose={() => setShowBoxLabelModal(false)}
          returnRecord={activeReturn}
          onDispatched={(updated) => {
            if (onUpdated) onUpdated(updated);
          }}
        />
      )}
    </>
  );
};

export default PurchaseReturnDetailsModal;
