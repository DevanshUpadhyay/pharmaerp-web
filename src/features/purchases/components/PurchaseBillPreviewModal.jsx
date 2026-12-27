import { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  X,
  Printer,
  Edit2,
  PackagePlus,
  Loader2,
  Truck,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIButton,
  UIModalFooter,
  UIAlert,
  UIBadge,
  PermissionGate,
} from "@/components/ui";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants";
import purchaseBillService from "../services/purchaseBillService";
import useCompany from "@/features/company/hooks/useCompany";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import { IncomingPaymentBadge, formatPaymentModeLabel } from "./IncomingStatusBadge";
import { CreateTransferFromPoolModal } from "./CreateTransferFromPoolModal";

export const PurchaseBillPreviewModal = ({
  bill,
  isOpen,
  onClose,
  onRefresh,
  hideEdit = false,
}) => {
  return (
    <UIModal isOpen={isOpen} onClose={onClose} size="3xl">
      {isOpen && bill && (
        <PurchaseBillPreviewContent
          key={bill._id || bill.id}
          initialBill={bill}
          onClose={onClose}
          onRefresh={onRefresh}
          hideEdit={hideEdit}
        />
      )}
    </UIModal>
  );
};

const PurchaseBillPreviewContent = ({
  initialBill,
  onClose,
  onRefresh,
  hideEdit = false,
}) => {
  const navigate = useNavigate();
  const [bill, setBill] = useState(initialBill);
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestError, setIngestError] = useState("");
  const [transferCandidates, setTransferCandidates] = useState(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [dispatchedResult, setDispatchedResult] = useState(null);

  const { currentCompany } = useCompany();
  const { currentLevel } = useNavigationPipeline();
  const { currentBranch } = useBranch();
  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const isIngested =
    ["RECEIVED", "PARTIALLY_PAID", "PAID"].includes(bill.status) ||
    Boolean(bill.inventoryMaterialized);

  const billId = bill._id || bill.id;

  useEffect(() => {
    if (!billId || !isIngested || dispatchedResult) return undefined;
    let cancelled = false;
    purchaseBillService
      .getPurchaseBillTransferRequests(billId)
      .then((res) => {
        if (!cancelled) {
          setTransferCandidates(res?.data?.data || null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [billId, isIngested, dispatchedResult]);

  const companyGstin = currentCompany?.gstin || "";
  const supplierGstin = bill?.supplierId?.gstNumber || bill?.supplierId?.gstin || "";
  const isIgst = Boolean(companyGstin && supplierGstin && companyGstin.substring(0, 2) !== supplierGstin.substring(0, 2));

  const handlePrint = () => {
    window.print();
  };

  const handleIngest = async () => {
    try {
      setIsIngesting(true);
      setIngestError("");
      const res = await purchaseBillService.ingestPurchaseBill(billId);
      const ingested = res?.data?.data || null;
      if (ingested) {
        setBill((prev) => ({
          ...prev,
          ...ingested,
          supplierId: prev.supplierId,
          status: ingested.status || "RECEIVED",
          inventoryMaterialized: true,
        }));
      }

      if (onRefresh) onRefresh();

      let candidates = ingested?.transferCandidates || null;
      if (!candidates && billId) {
        try {
          const tcRes = await purchaseBillService.getPurchaseBillTransferRequests(billId);
          candidates = tcRes?.data?.data || null;
        } catch {
          candidates = null;
        }
      }

      if (candidates?.requestIds?.length > 0) {
        setTransferCandidates(candidates);
      } else {
        onClose();
      }
    } catch (error) {
      console.error("Failed to ingest stock", error);
      setIngestError(error?.response?.data?.message || "Failed to ingest stock. Please try again.");
    } finally {
      setIsIngesting(false);
    }
  };

  const hasTransferCandidates = Boolean(
    isIngested && transferCandidates?.requestIds?.length > 0 && !dispatchedResult
  );

  const sourceBranchForTransfer =
    transferCandidates?.sourceBranchId ||
    bill?.branchId?._id ||
    bill?.branchId ||
    currentBranch?._id ||
    "";

  return (
    <>
      <UIModalHeader>
        <div className="flex items-center justify-between w-full">
          <div>
            <UIModalTitle className="flex items-center gap-2 flex-wrap">
              <FileSpreadsheet className="size-5 text-primary" />
              <span>Purchase Bill Preview</span>
              {isIngested && (
                <UIBadge variant="soft" color="success" size="xs">
                  Stock Ingested
                </UIBadge>
              )}
              <IncomingPaymentBadge
                paymentStatus={
                  bill.paymentStatus ||
                  (Number(bill.amountPaid) > 0
                    ? Number(bill.amountDue) <= 0.01
                      ? "PAID"
                      : "PARTIAL"
                    : "UNPAID")
                }
                paymentMode={bill.paymentMode}
              />
            </UIModalTitle>
            <UIModalDescription>
              View inwards bill details, rates, and scheme discounts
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
        {ingestError && (
          <UIAlert variant="error" title="Stock Ingestion Failed">
            {ingestError}
          </UIAlert>
        )}

        {hasTransferCandidates && (
          <div className="rounded-2xl border border-primary/35 bg-primary-soft/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>
                  Stock Ingested — {transferCandidates.requestCount} Request Pool item
                  {transferCandidates.requestCount === 1 ? "" : "s"} Ready to Transfer Back
                </span>
                {transferCandidates.poNumber && (
                  <UIBadge variant="soft" color="primary" size="xs">
                    {transferCandidates.poNumber}
                  </UIBadge>
                )}
              </div>
              <p className="text-xs text-text-muted">
                Pending branch requests:{" "}
                <span className="font-semibold text-text">
                  {(transferCandidates.branches || [])
                    .map((b) => `${b.name} (${b.itemCount})`)
                    .join(", ")}
                </span>
              </p>
            </div>

            <PermissionGate permission="transfer-order:create">
              <UIButton
                type="button"
                variant="primary"
                size="sm"
                startIcon={<Truck className="size-4" />}
                onClick={() => setIsTransferModalOpen(true)}
                className="shrink-0 font-bold"
              >
                Generate Transfer Orders ({transferCandidates.requestCount})
              </UIButton>
            </PermissionGate>
          </div>
        )}

        {dispatchedResult && (
          <div className="rounded-2xl border border-success/35 bg-success-soft/50 p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-success">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>
                    {dispatchedResult.status === "DRAFT"
                      ? `Created ${dispatchedResult.orderCount || 1} Draft Transfer Order${
                          dispatchedResult.orderCount === 1 ? "" : "s"
                        } (Ready to Edit / Add Products)`
                      : `Dispatched ${dispatchedResult.orderCount || 1} Transfer Order${
                          dispatchedResult.orderCount === 1 ? "" : "s"
                        } from Ingested Stock`}
                  </span>
                </div>
                <p className="text-text-muted font-mono">
                  {(dispatchedResult.orders || [])
                    .map((o) => `${o.transferNo} → ${o.destinationBranchName} (${o.totalQty} units)`)
                    .join(" • ")}
                </p>
              </div>
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                endIcon={<ArrowUpRight className="size-3.5" />}
                onClick={() => {
                  onClose();
                  navigate(ROUTES.TRANSFER_ORDERS);
                }}
                className="shrink-0 font-bold"
              >
                View Transfer Orders
              </UIButton>
            </div>
            {dispatchedResult.status === "DRAFT" && (dispatchedResult.orders || []).length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1 border-t border-success/20">
                {(dispatchedResult.orders || []).map((o) => (
                  <UIButton
                    key={o.id}
                    type="button"
                    variant="primary"
                    size="xs"
                    endIcon={<Edit2 className="size-3" />}
                    onClick={() => {
                      onClose();
                      navigate(`/inventory/transfer-orders/${o.id}/edit`);
                    }}
                  >
                    Edit / Add Products · {o.transferNo} ({o.destinationBranchName})
                  </UIButton>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Summary Header */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 bg-surface-alt/70 p-3.5 rounded-2xl border border-border text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-text-muted block">Supplier</span>
            <span className="font-extrabold text-primary block truncate">
              {bill.supplierId?.businessName || bill.supplierId?.name || "-"}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-text-muted block">Bill Number</span>
            <span className="font-mono font-bold text-text block">{bill.purchaseBillNo || "-"}</span>
            {bill.supplierInvoiceNo && (
              <span className="text-[9px] font-medium text-text-muted block mt-0.5">Inv: {bill.supplierInvoiceNo}</span>
            )}
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-text-muted block">Invoice Date</span>
            <span className="font-mono font-bold text-text block">
              {bill.invoiceDate || new Date(bill.createdAt).toLocaleDateString()}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-text-muted block">Rate Basis</span>
            <span className="font-bold text-primary block">{bill.rateBasis || "PTS"}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-success block">
              Amount Paid{bill.paymentMode ? ` (${formatPaymentModeLabel(bill.paymentMode)})` : ""}
            </span>
            <span className="font-mono font-bold text-success block">₹{(bill.amountPaid || 0).toFixed(2)}</span>
            {Array.isArray(bill.cashDenominations) && bill.cashDenominations.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {bill.cashDenominations.map((d, idx) => (
                  <span
                    key={`${d.denomination}-${idx}`}
                    className="inline-flex items-center px-1.5 py-0.5 rounded bg-success-soft border border-success/20 text-[10px] font-mono text-success"
                  >
                    ₹{d.denomination}×{d.quantity ?? d.count ?? 0}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-error block">Amount Due</span>
            <span className="font-mono font-bold text-error block">₹{(bill.amountDue || 0).toFixed(2)}</span>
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
                {(bill.items || []).map((item) => (
                  <tr key={item._id || item.id} className="hover:bg-surface-hover/50">
                    <td className="py-2 px-2.5 font-bold text-text truncate max-w-[130px]">{item.name}</td>
                    <td className="py-2 px-2 font-mono text-[11px] text-text-muted">{item.batch || "-"}</td>
                    <td className="py-2 px-2 font-mono text-[11px] text-text-muted">{item.expiry || "-"}</td>
                    <td className="py-2 px-2 font-mono text-center font-bold text-text">{item.qty}</td>
                    <td className="py-2 px-2 font-mono text-center text-text-muted">{item.freeQty || 0}</td>
                    <td className="py-2 px-2 font-mono text-center text-text">{item.schPct || 0}%</td>
                    <td className="py-2 px-2 font-mono text-center text-text">{item.disc || 0}%</td>
                    <td className="py-2 px-2 font-mono text-right text-text">₹{Number(item.mrp || 0).toFixed(2)}</td>
                    <td className="py-2 px-2 font-mono text-[11px] text-text-muted">{item.hsn || "-"}</td>
                    <td className="py-2 px-2 font-mono text-center font-bold text-primary">{(item.gst ?? 0)}%</td>
                    <td className="py-2 px-2 font-mono text-right font-bold text-text">₹{Number((bill.rateBasis === "PTR" ? (item.rateB || item.finalRateB || item.rate) : (item.rateA || item.finalRateA || item.rate)) || 0).toFixed(2)}</td>
                    <td className="py-2 px-2 font-mono text-center text-text">{item.cRatePct || 0}%</td>
                    <td className="py-2 px-2.5 font-mono text-right font-extrabold text-primary">
                      ₹{Number(item.amount || 0).toFixed(2)}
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
                  <span className="font-bold font-mono text-text">₹{(bill.grossTotal || 0).toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-text-muted ">
                  <span>Scheme Disc:</span>
                  <span className="font-bold font-mono">-₹{(bill.schemeDiscount || 0).toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-text-muted">
                  <span>Trade Disc:</span>
                  <span className="font-bold font-mono">-₹{(bill.tradeDiscount || 0).toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-text-muted">
                  <span className="flex items-center gap-1.5">
                    Extra Disc ({bill.extraDiscountPct || 0}%):
                  </span>
                  <span className="font-bold font-mono">-₹{(bill.extraDiscountAmt || 0).toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-text font-semibold pt-1 border-t border-border/60">
                  <span>Taxable After Extra Disc:</span>
                  <span className="font-extrabold font-mono">₹{(bill.taxableAfterExtraDisc || bill.taxableSubtotal || 0).toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-primary">
                  <span>Total GST Tax:</span>
                  <span className="font-bold font-mono">+₹{(bill.totalGst || 0).toFixed(2)}</span>
                </div>

                <div className="pt-2 border-t border-border flex justify-between items-center">
                  <span className="text-xs font-black text-text">Grand Total:</span>
                  <span className="text-lg font-black font-mono text-primary">
                    ₹{(bill.grandTotal || 0).toFixed(2)}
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
                      {!isIgst && (
                        <>
                          <th className="py-2 px-2 font-mono text-right">CGST</th>
                          <th className="py-2 px-2 font-mono text-right">SGST</th>
                        </>
                      )}
                      {isIgst && <th className="py-2 px-2 font-mono text-right">IGST</th>}
                      <th className="py-2 px-2.5 font-mono text-right">Tax</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 font-mono text-[11px]">
                    {(bill.gstSlabs || []).map((slab) => (
                      <tr key={slab.gstPct} className="hover:bg-surface-hover/50">
                        <td className="py-1.5 px-2.5 font-bold text-primary font-sans">
                          {slab.gstPct}%
                        </td>
                        <td className="py-1.5 px-2 text-right font-medium text-text">
                          ₹{Number(slab.taxable || 0).toFixed(2)}
                        </td>
                        {!isIgst && (
                          <>
                            <td className="py-1.5 px-2 text-right text-text-muted">
                              ₹{Number(slab.cgstAmt || slab.totalTax / 2 || 0).toFixed(2)}
                            </td>
                            <td className="py-1.5 px-2 text-right text-text-muted">
                              ₹{Number(slab.sgstAmt || slab.totalTax / 2 || 0).toFixed(2)}
                            </td>
                          </>
                        )}
                        {isIgst && (
                          <td className="py-1.5 px-2 text-right text-text-muted">
                            ₹{Number(slab.totalTax || 0).toFixed(2)}
                          </td>
                        )}
                        <td className="py-1.5 px-2.5 text-right font-bold text-primary">
                          ₹{Number(slab.totalTax || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                    {(!bill.gstSlabs || bill.gstSlabs.length === 0) && (
                      <tr>
                        <td colSpan={isIgst ? 4 : 5} className="py-2 text-center text-text-muted font-sans text-xs">
                          No tax slabs available
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </UIModalBody>
      <UIModalFooter className="justify-end bg-surface-alt/40 border-t border-border gap-2">
        <UIButton variant="outline" size="sm" onClick={onClose} className="font-bold text-xs" disabled={isIngesting}>
          Close Preview
        </UIButton>
        
        {!hideEdit && (bill.status === "CONFIRMED" || bill.status === "DRAFT") && (
          <UIButton
            variant="outline"
            size="sm"
            onClick={() => {
              onClose();
              navigate(ROUTES.EDIT_PURCHASE_BILL(bill._id || bill.id));
            }}
            className="font-bold text-xs hover:text-primary"
            leftIcon={<Edit2 className="size-4" />}
            disabled={isIngesting}
          >
            Edit Bill
          </UIButton>
        )}

        {(bill.status === "CONFIRMED" || bill.status === "DRAFT") && !isIngested && (
          <UIButton
            variant="primary"
            size="sm"
            onClick={handleIngest}
            className="font-bold text-xs bg-primary hover:bg-primary-hover border-primary/25 hover:border-primary/25 text-primary-contrast"
            leftIcon={isIngesting ? <Loader2 className="size-4 animate-spin" /> : <PackagePlus className="size-4" />}
            disabled={isIngesting}
          >
            {isIngesting ? "Ingesting..." : "Ingest Stock"}
          </UIButton>
        )}

        {hasTransferCandidates && (
          <PermissionGate permission="transfer-order:create">
            <UIButton
              variant="primary"
              size="sm"
              onClick={() => setIsTransferModalOpen(true)}
              className="font-bold text-xs"
              startIcon={<Truck className="size-4" />}
            >
              Generate Transfer Orders ({transferCandidates.requestCount})
            </UIButton>
          </PermissionGate>
        )}

        <UIButton variant="outline" size="sm" onClick={handlePrint} className="font-bold text-xs" leftIcon={<Printer className="size-4" />} disabled={isIngesting}>
          Print Bill
        </UIButton>
      </UIModalFooter>

      <CreateTransferFromPoolModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        requestIds={transferCandidates?.requestIds || []}
        isBusinessLevel={isBusinessLevel}
        activeBranchId={currentBranch?._id || ""}
        initialSourceBranchId={sourceBranchForTransfer}
        onDispatched={(result) => {
          setTransferCandidates(null);
          if (onRefresh) onRefresh();
          if (result?.status === "DRAFT" && result?.orders?.length === 1) {
            onClose();
            navigate(`/inventory/transfer-orders/${result.orders[0].id}/edit`);
            return;
          }
          setDispatchedResult(result);
        }}
      />
    </>
  );
};
