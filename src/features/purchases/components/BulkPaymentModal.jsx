import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Layers,
  X,
  CreditCard,
  Building,
  Building2,
  Banknote,
  CheckCircle2,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Receipt,
  Search,
  Split,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIButton,
  UIModalFooter,
  uiToast,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils";
import {
  useNavigationPipeline,
  PIPELINE_LEVELS,
} from "@/contexts/NavigationPipelineContext";
import { useCompanyFilter } from "@/hooks";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import expenseService from "@/features/finance/expenses/services/expenseService";
import { CompanyCashDenominationPicker } from "@/features/finance/treasury/cash-management/company-cash/components/CompanyCashDenominationPicker";
import {
  COMPANY_CASH_DENOMINATIONS,
  buildDenominationPayload,
} from "@/features/finance/treasury/cash-management/company-cash/constants/companyCash.constant";
import purchaseBillService from "../services/purchaseBillService";
import supplierService from "../../parties/suppliers/services/supplierService";
import SupplierCreditNotesModal from "./SupplierCreditNotesModal";

const buildEmptyQtyMap = () =>
  Object.fromEntries(COMPANY_CASH_DENOMINATIONS.map((d) => [d, 0]));

export const BulkPaymentModal = ({ isOpen, onClose, onRefresh }) => {
  const { currentLevel, currentBranch } = useNavigationPipeline();
  const companyFilter = useCompanyFilter();
  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [supplierOutstanding, setSupplierOutstanding] = useState(null);
  const [supplierBalances, setSupplierBalances] = useState({});
  const [unpaidBills, setUnpaidBills] = useState([]);
  const [isLoadingBills, setIsLoadingBills] = useState(false);

  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [bankAccountId, setBankAccountId] = useState("");
  const [companyCashQtyMap, setCompanyCashQtyMap] = useState(buildEmptyQtyMap);
  const [paymentSources, setPaymentSources] = useState(null);
  const [isLoadingSources, setIsLoadingSources] = useState(false);
  const [localError, setLocalError] = useState("");
  const [reference, setReference] = useState("");
  const [isCreditNoteModalOpen, setIsCreditNoteModalOpen] = useState(false);
  const [selectedCreditNotes, setSelectedCreditNotes] = useState([]);

  const resolvedBranchId = extractEntityId(currentBranch);
  const resolvedCompanyId =
    extractEntityId(companyFilter?.queryCompanyId) ||
    extractEntityId(companyFilter?.activeCompanyId);

  useEffect(() => {
    if (!isOpen) return;
    if (!resolvedBranchId && !(isBusinessLevel && resolvedCompanyId)) return;
    let cancelled = false;
    setIsLoadingSources(true);
    expenseService
      .getPaymentSources({
        ...(resolvedBranchId ? { branchId: resolvedBranchId } : {}),
        ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
      })
      .then((res) => {
        if (cancelled) return;
        const data = res.data?.data ?? null;
        setPaymentSources(data);
        const banks = data?.bankAccounts || [];
        const primary = banks.find((b) => b.isPrimary) || banks[0];
        if (primary?._id) {
          setBankAccountId((prev) => prev || String(primary._id));
        }
      })
      .catch(() => {
        if (!cancelled) setPaymentSources(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSources(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, resolvedBranchId, resolvedCompanyId, isBusinessLevel]);

  const allowCompanyCash = Boolean(
    isBusinessLevel && paymentSources?.allowCompanyCash,
  );
  const companyCash = paymentSources?.companyCash || null;
  const bankAccounts = paymentSources?.bankAccounts || [];

  const companyCashAvailableMap = useMemo(
    () =>
      Object.fromEntries(
        COMPANY_CASH_DENOMINATIONS.map((d) => [
          d,
          Number(
            (companyCash?.denominations || []).find(
              (r) => Number(r.denomination) === d,
            )?.quantity || 0,
          ),
        ]),
      ),
    [companyCash?.denominations],
  );

  const companyCashDenomTotal = useMemo(
    () =>
      COMPANY_CASH_DENOMINATIONS.reduce(
        (sum, d) =>
          sum + d * Math.max(0, Math.floor(Number(companyCashQtyMap[d]) || 0)),
        0,
      ),
    [companyCashQtyMap],
  );

  // Freshly fetch suppliers and their live balances
  const fetchSuppliersFresh = useCallback((searchQuery = "") => {
    supplierService
      .getSuppliers({ limit: 10, search: searchQuery.trim() || undefined })
      .then((res) => {
        const suppliersData = res.data?.data?.suppliers || res.data?.data || [];
        const list = Array.isArray(suppliersData) ? suppliersData : [];
        setSuppliers(list);
        
        // Re-fetch live outstanding balances for all returned suppliers
        list.forEach((s) => {
          const id = s._id || s.id;
          supplierService
            .getSupplierOutstanding(id)
            .then((outRes) => {
              setSupplierBalances((prev) => ({
                ...prev,
                [id]: outRes.data?.data || { outstandingAmount: 0, balanceType: "cr" },
              }));
            })
            .catch(() => {
              setSupplierBalances((prev) => ({
                ...prev,
                [id]: { outstandingAmount: 0, balanceType: "cr" },
              }));
            });
        });
      })
      .catch(console.error);
  }, []);

  // Re-fetch suppliers and fresh balances whenever modal opens or search query changes
  useEffect(() => {
    if (isOpen) {
      const delay = setTimeout(() => {
        fetchSuppliersFresh(supplierSearch);
      }, supplierSearch ? 300 : 0);
      return () => clearTimeout(delay);
    }
  }, [isOpen, supplierSearch, fetchSuppliersFresh]);

  useEffect(() => {
    if (selectedSupplierId) {
      setIsLoadingBills(true);
      // Fetch unpaid bills (max 10 for now)
      purchaseBillService.getPurchaseBills({ supplierId: selectedSupplierId, limit: 10 })
        .then(res => {
          const allBills = res.data?.data?.bills || res.data?.data || [];
          const pending = (Array.isArray(allBills) ? allBills : []).filter(b => b.amountDue > 0 && b.status !== "CANCELLED");
          pending.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
          setUnpaidBills(pending);
        })
        .catch(console.error)
        .finally(() => setIsLoadingBills(false));
        
      // Fetch outstanding balance
      supplierService.getSupplierOutstanding(selectedSupplierId).then(res => {
         setSupplierOutstanding(res.data?.data || { outstandingAmount: 0, balanceType: "cr" });
      }).catch(console.error);

    } else {
      setUnpaidBills([]);
      setSupplierOutstanding(null);
      setSelectedCreditNotes([]);
      setPaymentAmount("");
    }
  }, [selectedSupplierId]);

  // Payment split amounts state
  const [isSplitMode, setIsSplitMode] = useState(false);
  const [splitAmounts, setSplitAmounts] = useState({
    cash: "",
    upi: "",
    bank: "",
  });

  const resetForm = () => {
    setSelectedSupplierId("");
    setSupplierSearch("");
    setSupplierOutstanding(null);
    setSupplierBalances({});
    setUnpaidBills([]);
    setPaymentAmount("");
    setPaymentMode("CASH");
    setBankAccountId("");
    setCompanyCashQtyMap(buildEmptyQtyMap());
    setLocalError("");
    setReference("");
    setSelectedCreditNotes([]);
    setIsCreditNoteModalOpen(false);
    setIsSplitMode(false);
    setSplitAmounts({ cash: "", upi: "", bank: "" });
  };

  // Reset form to clean empty state whenever modal closes
  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleToggleSplit = (enableSplit) => {
    setIsSplitMode(enableSplit);
    if (enableSplit) {
      // Prepopulate the active mode with remaining balance if any
      const currentPayAmt = Number(paymentAmount) || 0;
      const nonCn = Math.max(0, currentPayAmt - creditNoteTotal);
      if (nonCn > 0) {
        if (paymentMode === "UPI") {
          setSplitAmounts({ cash: "", upi: nonCn.toString(), bank: "" });
        } else if (paymentMode === "BANK") {
          setSplitAmounts({ cash: "", upi: "", bank: nonCn.toString() });
        } else {
          setSplitAmounts({ cash: nonCn.toString(), upi: "", bank: "" });
        }
      }
    } else {
      // Sync back to paymentAmount
      const splitSum =
        Number(splitAmounts.cash || 0) +
        Number(splitAmounts.upi || 0) +
        Number(splitAmounts.bank || 0) +
        creditNoteTotal;
      if (splitSum > 0) {
        setPaymentAmount(splitSum.toString());
      }
    }
  };

  const updateSplitAmount = (channel, value) => {
    setSplitAmounts((prev) => ({
      ...prev,
      [channel]: value,
    }));
  };

  // Fill remaining unpaid balance into a specific channel
  const fillSplitRemaining = (channel) => {
    const otherChannelsTotal =
      (channel === "cash" ? 0 : Number(splitAmounts.cash || 0)) +
      (channel === "upi" ? 0 : Number(splitAmounts.upi || 0)) +
      (channel === "bank" ? 0 : Number(splitAmounts.bank || 0)) +
      creditNoteTotal;
    const remaining = Math.max(0, Math.round((totalDue - otherChannelsTotal) * 100) / 100);
    setSplitAmounts((prev) => ({
      ...prev,
      [channel]: remaining > 0 ? remaining.toString() : "",
    }));
  };

  // Handle Payment Mode Click
  const handlePaymentModeClick = (modeId) => {
    setLocalError("");
    setPaymentMode(modeId);
    if (modeId !== "COMPANY_CASH") {
      setCompanyCashQtyMap(buildEmptyQtyMap());
    }
    if (isSplitMode) {
      setIsSplitMode(false);
    }
    if (modeId === "CREDIT_NOTE") {
      if (!selectedSupplierId) {
        const msg = "Please select a supplier first to view and select credit notes.";
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
      if (creditNoteTotal > 0 && Number(paymentAmount) <= 0) {
        setPaymentAmount(creditNoteTotal.toString());
      }
      setIsCreditNoteModalOpen(true);
    }
  };

  // Handle applied credit notes from modal
  const handleApplyCreditNotes = (notes, totalAmount) => {
    setSelectedCreditNotes(notes);
    if (notes.length > 0) {
      if (!isSplitMode && (paymentMode === "CREDIT_NOTE" || Number(paymentAmount) <= 0 || Number(paymentAmount) < totalAmount)) {
        setPaymentAmount(totalAmount.toString());
      }
      const refNumbers = notes.map((n) => n.creditNoteNo).join(", ");
      if (refNumbers && !reference) {
        setReference(refNumbers);
      }
    } else {
      if (!isSplitMode && paymentMode === "CREDIT_NOTE") {
        setPaymentAmount("");
      }
    }
  };

  // Total credit from applied credit notes
  const creditNoteTotal = useMemo(() => {
    return selectedCreditNotes.reduce((sum, n) => sum + Number(n.balanceAmount || 0), 0);
  }, [selectedCreditNotes]);

  // Total entered bulk amount
  const totalEntered = Number(paymentAmount) || 0;

  // Split sum when in split mode
  const splitTotal = useMemo(() => {
    const c = Number(splitAmounts.cash || 0);
    const u = Number(splitAmounts.upi || 0);
    const b = Number(splitAmounts.bank || 0);
    return Math.round((c + u + b + creditNoteTotal) * 100) / 100;
  }, [splitAmounts, creditNoteTotal]);

  // Effective total (Single Mode vs Split Mode)
  const effectiveTotal = useMemo(() => {
    if (isSplitMode) return splitTotal;
    if (totalEntered > 0) return totalEntered;
    if (paymentMode === "CREDIT_NOTE" && creditNoteTotal > 0) return creditNoteTotal;
    return 0;
  }, [isSplitMode, splitTotal, totalEntered, paymentMode, creditNoteTotal]);

  // Method Breakdown (UPI, Cash, Cheque/Bank, Credit Note, Final Payment)
  const methodBreakdown = useMemo(() => {
    if (isSplitMode) {
      return {
        upi: Number(splitAmounts.upi || 0),
        cash: Number(splitAmounts.cash || 0),
        bank: Number(splitAmounts.bank || 0),
        creditNote: creditNoteTotal,
        finalPayment: splitTotal,
      };
    }

    const cnAmt = Math.min(effectiveTotal, creditNoteTotal);
    const nonCnBalance = Math.max(0, effectiveTotal - cnAmt);

    let upi = 0;
    let cash = 0;
    let bank = 0;
    let creditNote =
      selectedCreditNotes.length > 0
        ? paymentMode === "CREDIT_NOTE" && (effectiveTotal === 0 || effectiveTotal === creditNoteTotal)
          ? creditNoteTotal
          : cnAmt
        : 0;

    if (paymentMode === "UPI") {
      upi = nonCnBalance;
    } else if (paymentMode === "CASH") {
      cash = nonCnBalance;
    } else if (paymentMode === "BANK") {
      bank = nonCnBalance;
    } else if (paymentMode === "CREDIT_NOTE") {
      creditNote = Math.min(effectiveTotal, creditNoteTotal) || creditNoteTotal;
      if (effectiveTotal > creditNoteTotal) {
        cash = effectiveTotal - creditNoteTotal;
      }
    }

    return {
      upi,
      cash,
      bank,
      creditNote,
      finalPayment: effectiveTotal,
    };
  }, [isSplitMode, splitAmounts, splitTotal, paymentMode, effectiveTotal, creditNoteTotal, selectedCreditNotes.length]);

  // Calculate Auto Allocation
  const allocations = useMemo(() => {
    const list = [];
    let remaining = effectiveTotal;

    unpaidBills.forEach((b) => {
      if (remaining > 0) {
        const allocate = Math.min(b.amountDue, remaining);
        list.push({
          billId: b._id || b.id,
          purchaseBillNo: b.purchaseBillNo,
          amountDue: b.amountDue,
          amountAllocated: allocate,
        });
        remaining -= allocate;
      }
    });

    return { list, unallocated: Math.max(0, remaining) };
  }, [unpaidBills, effectiveTotal]);

  const totalDue = unpaidBills.reduce((sum, b) => sum + (b.amountDue || 0), 0);

  const remainingToCover = useMemo(() => {
    return Math.max(0, Math.round((totalDue - effectiveTotal) * 100) / 100);
  }, [totalDue, effectiveTotal]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    if (!selectedSupplierId) {
      const msg = "Please select a supplier.";
      setLocalError(msg);
      uiToast.error(msg);
      return;
    }
    const payAmt = effectiveTotal;
    if (payAmt <= 0) {
      const msg = "Payment amount must be greater than zero.";
      setLocalError(msg);
      uiToast.error(msg);
      return;
    }
    if (allocations.list.length === 0) {
      const msg = "No bills to allocate this payment to.";
      setLocalError(msg);
      uiToast.error(msg);
      return;
    }

    const isCompanyCashBulk = !isSplitMode && paymentMode === "COMPANY_CASH";
    if (isCompanyCashBulk) {
      if (!allowCompanyCash) {
        const msg = "Company Cash is only available at Business HQ level.";
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
      if (!companyCash?.isInitialized) {
        const msg =
          "Company Cash vault is not initialized yet. Initialize Company Cash or choose another payment mode.";
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
      if (payAmt > Number(companyCash.totalBalance || 0) + 0.005) {
        const msg = `Insufficient Company Cash balance (${formatCurrency(companyCash.totalBalance || 0)}).`;
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
      if (Math.abs(companyCashDenomTotal - payAmt) >= 0.01) {
        const msg = `Note breakdown (${formatCurrency(companyCashDenomTotal)}) must equal total payment (${formatCurrency(payAmt)}).`;
        setLocalError(msg);
        uiToast.error(msg);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const hasCreditNotes = !isCompanyCashBulk && selectedCreditNotes.length > 0;
      const shouldSendBankId =
        Boolean(bankAccountId) &&
        ((!isSplitMode && (paymentMode === "BANK" || paymentMode === "UPI")) ||
          (isSplitMode &&
            (Number(splitAmounts.bank || 0) > 0 || Number(splitAmounts.upi || 0) > 0)));
      await purchaseBillService.bulkPayPurchaseBills({
        supplierId: selectedSupplierId,
        totalAmount: payAmt,
        paymentMode: isSplitMode ? "SPLIT" : paymentMode,
        ...(isCompanyCashBulk
          ? {
              paymentSource: "COMPANY_CASH",
              denominations: buildDenominationPayload(companyCashQtyMap),
            }
          : {}),
        ...(shouldSendBankId ? { bankAccountId } : {}),
        splitPayments: isSplitMode
          ? {
              cash: Number(splitAmounts.cash || 0),
              upi: Number(splitAmounts.upi || 0),
              bank: Number(splitAmounts.bank || 0),
              creditNote: creditNoteTotal,
            }
          : undefined,
        referenceNumber: reference,
        narration: isSplitMode
          ? `Bulk Split Payment (Cash: ₹${Number(splitAmounts.cash || 0)}, UPI: ₹${Number(splitAmounts.upi || 0)}, Bank: ₹${Number(splitAmounts.bank || 0)}, CN: ₹${creditNoteTotal})`
          : isCompanyCashBulk
            ? `Bulk Paid via Company Cash (HQ)${reference ? ` - Ref: ${reference}` : ""}`
            : hasCreditNotes
              ? `Bulk Paid via ${paymentMode} + Credit Note (${selectedCreditNotes.map((n) => n.creditNoteNo).join(", ")})`
              : `Bulk Paid via ${paymentMode} - Ref: ${reference}`,
        creditNoteIds: hasCreditNotes ? selectedCreditNotes.map((n) => n._id || n.id) : undefined,
        allocations: allocations.list.map((a) => ({
          billId: a.billId,
          amountPaid: a.amountAllocated,
          purchaseBillNo: a.purchaseBillNo,
        })),
      });
      uiToast.success(
        "Bulk Payment Recorded",
        `${formatCurrency(payAmt)} allocated across ${allocations.list.length} bill(s).`,
      );
      resetForm();
      if (onRefresh) onRefresh();
      onClose();
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to process bulk payment. Please try again.";
      setLocalError(msg);
      uiToast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <UIModal isOpen={isOpen} onClose={handleClose} size="xl">
        <UIModalHeader className="border-b border-border/50 pb-3">
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Layers className="size-4" />
              </div>
              <div>
                <UIModalTitle className="text-base font-bold text-text">
                  Bulk Supplier Payment
                </UIModalTitle>
                <UIModalDescription className="text-xs text-text-muted">
                  Auto-allocate a single or multi-method payment to oldest unpaid bills via FIFO.
                </UIModalDescription>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-1 rounded-lg text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </UIModalHeader>

        <UIModalBody className="p-4 sm:p-5 font-sans space-y-4">
          {localError && (
            <div className="rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{localError}</span>
            </div>
          )}
          <form id="bulk-payment-form" onSubmit={handleSubmit} className="space-y-4">
            {/* 2-Column Balanced Sleek Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
              
              {/* Left Column (7 cols): Payment Setup */}
              <div className="lg:col-span-7 space-y-3.5">
                
                {/* 1. Supplier Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-text">Supplier</label>
                    {selectedSupplierId && supplierOutstanding !== null && (
                      <span className="text-[11px] text-text-muted">
                        Balance:{" "}
                        <strong className="font-mono text-text">
                          ₹{(supplierOutstanding.outstandingAmount || 0).toFixed(2)}
                        </strong>{" "}
                        {supplierOutstanding.balanceType?.toUpperCase() || "CR"}
                      </span>
                    )}
                  </div>

                  {!selectedSupplierId ? (
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-text-muted" />
                      <input
                        type="text"
                        placeholder="Search supplier by name or code..."
                        value={supplierSearch}
                        onChange={(e) => setSupplierSearch(e.target.value)}
                        className="w-full rounded-xl border border-border bg-surface pl-9 pr-3 py-2 text-xs text-text placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary/20 focus:outline-none transition-all"
                      />
                      {suppliers.length > 0 && (
                        <div className="mt-1 max-h-[160px] overflow-y-auto border border-border rounded-xl bg-surface shadow-md absolute w-full z-10">
                          {suppliers.map((s) => (
                            <div
                              key={s._id || s.id}
                              onClick={() => {
                                setSelectedSupplierId(s._id || s.id);
                                setSupplierSearch("");
                              }}
                              className="px-3 py-2 text-xs hover:bg-surface-hover cursor-pointer border-b border-border/50 last:border-b-0 transition-colors"
                            >
                              <div className="flex justify-between items-start">
                                <div className="font-bold text-text">
                                  {s.businessName || s.name || "Unknown"}
                                </div>
                                {supplierBalances[s._id || s.id] !== undefined && (
                                  <div className="text-[10px] font-mono font-bold text-text-muted">
                                    ₹
                                    {(
                                      supplierBalances[s._id || s.id].outstandingAmount || 0
                                    ).toFixed(2)}{" "}
                                    {supplierBalances[s._id || s.id].balanceType?.toUpperCase() ||
                                      "CR"}
                                  </div>
                                )}
                              </div>
                              <div className="text-[10px] text-text-muted">
                                {s.supplierCode || ""}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-surface-alt/50">
                      <div className="flex items-center gap-2">
                        <div className="size-2 rounded-full bg-emerald-500" />
                        <div>
                          <div className="text-xs font-bold text-text">
                            {suppliers.find((s) => (s._id || s.id) === selectedSupplierId)
                              ?.businessName || "Selected Supplier"}
                          </div>
                          <div className="text-[10px] text-text-muted font-mono">
                            {suppliers.find((s) => (s._id || s.id) === selectedSupplierId)
                              ?.supplierCode || ""}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSupplierId("")}
                        className="text-[11px] font-medium text-text-muted hover:text-text px-2 py-1 rounded-md hover:bg-surface transition-colors cursor-pointer"
                      >
                        Change
                      </button>
                    </div>
                  )}
                </div>

                {/* 2. Unified Payment Method Section */}
                <div className="rounded-2xl border border-border bg-surface p-3.5 space-y-3 shadow-2xs">
                  {/* Mode Header with Pill Switch */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-text">Payment Method</span>

                    <div className="flex items-center p-0.5 rounded-lg bg-surface-alt border border-border">
                      <button
                        type="button"
                        onClick={() => handleToggleSplit(false)}
                        className={cn(
                          "px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer",
                          !isSplitMode
                            ? "bg-surface text-text shadow-2xs border border-border/50 font-bold"
                            : "text-text-muted hover:text-text"
                        )}
                      >
                        Single
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSplit(true)}
                        className={cn(
                          "px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1",
                          isSplitMode
                            ? "bg-primary text-primary-contrast shadow-2xs font-bold"
                            : "text-text-muted hover:text-text"
                        )}
                      >
                        <Split className="size-3" /> Split
                      </button>
                    </div>
                  </div>

                  {/* SINGLE MODE */}
                  {!isSplitMode ? (
                    <div className="space-y-3">
                      {/* Mode Buttons (adds Company Cash HQ strictly at Business Level) */}
                      <div className={cn("grid gap-2", allowCompanyCash ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-4")}>
                        {[
                          ...(allowCompanyCash
                            ? [
                                {
                                  id: "COMPANY_CASH",
                                  label: "Company Cash",
                                  icon: <Building2 className="size-3.5" />,
                                },
                              ]
                            : []),
                          { id: "CASH", label: "Cash", icon: <Banknote className="size-3.5" /> },
                          { id: "UPI", label: "UPI", icon: <CreditCard className="size-3.5" /> },
                          { id: "BANK", label: "Bank / Cheque", icon: <Building className="size-3.5" /> },
                          {
                            id: "CREDIT_NOTE",
                            label: `Credit Note${
                              selectedCreditNotes.length > 0
                                ? ` (${selectedCreditNotes.length})`
                                : ""
                            }`,
                            icon: <Receipt className="size-3.5" />,
                          },
                        ].map((m) => {
                          const isSelected = paymentMode === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handlePaymentModeClick(m.id)}
                              className={cn(
                                "flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-xs transition-all cursor-pointer",
                                isSelected
                                  ? "bg-primary/10 border-primary text-primary font-bold shadow-2xs"
                                  : "bg-surface-alt/40 border-border text-text-muted hover:text-text hover:border-text-muted/40"
                              )}
                            >
                              {m.icon}
                              <span className="text-[10px] text-center truncate w-full">
                                {m.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {paymentMode === "COMPANY_CASH" && allowCompanyCash && (
                        <div className="space-y-2">
                          {!companyCash?.isInitialized ? (
                            <div className="rounded-xl border border-warning/30 bg-warning-soft p-2.5 text-xs text-warning flex items-start gap-2">
                              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                              <span>
                                Company Cash vault is not initialized yet. Initialize Company Cash first, or pick Bank / Branch Cash.
                              </span>
                            </div>
                          ) : (
                            <>
                              <div className="rounded-xl border border-success/20 bg-success-soft px-3 py-1.5 text-[11px] text-success flex items-center gap-2">
                                <CheckCircle2 className="size-3.5 shrink-0" />
                                <span>
                                  Company Cash HQ Pool · Available:{" "}
                                  <strong className="font-mono">
                                    {formatCurrency(companyCash.totalBalance || 0)}
                                  </strong>
                                </span>
                              </div>
                              <CompanyCashDenominationPicker
                                qtyMap={companyCashQtyMap}
                                availableMap={companyCashAvailableMap}
                                targetAmount={effectiveTotal}
                                onChange={(nextMap) => {
                                  setLocalError("");
                                  setCompanyCashQtyMap(nextMap);
                                }}
                                disabled={isSubmitting}
                                compact
                              />
                            </>
                          )}
                        </div>
                      )}

                      {(paymentMode === "BANK" || paymentMode === "UPI") && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-text-muted">
                            Company Bank Account
                          </label>
                          {isLoadingSources ? (
                            <div className="text-[11px] text-text-muted">Loading accounts...</div>
                          ) : bankAccounts.length > 0 ? (
                            <select
                              value={bankAccountId}
                              onChange={(e) => setBankAccountId(e.target.value)}
                              className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-text focus:border-primary focus:outline-none"
                            >
                              {bankAccounts.map((acct) => (
                                <option key={acct._id} value={String(acct._id)}>
                                  {acct.accountName} ({acct.maskedAccountNumber}) —{" "}
                                  {formatCurrency(acct.balance || 0)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div className="text-[11px] text-text-muted">
                              Uses default {paymentMode} ledger account.
                            </div>
                          )}
                        </div>
                      )}

                      {/* Payment Amount */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-text-muted">
                            Amount to Pay
                          </label>
                          {totalDue > 0 && (
                            <button
                              type="button"
                              onClick={() => setPaymentAmount(totalDue.toString())}
                              className="text-[10px] font-semibold text-primary hover:underline cursor-pointer"
                            >
                              Pay Full Due (₹{totalDue.toFixed(2)})
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-text-muted">
                            ₹
                          </span>
                          <input
                            type="number"
                            required
                            min="0.01"
                            step="0.01"
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(e.target.value)}
                            placeholder="0.00"
                            className="w-full rounded-xl border border-border bg-surface pl-8 pr-3 py-2 text-sm font-mono font-bold text-text focus:border-primary focus:ring-1 focus:ring-primary/20 focus:outline-none transition-all"
                            disabled={!selectedSupplierId || unpaidBills.length === 0}
                          />
                        </div>
                      </div>

                      {/* Credit Note Summary in Single Mode */}
                      {selectedCreditNotes.length > 0 && (
                        <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs">
                          <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-200">
                            <Receipt className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>
                              <strong className="font-mono">₹{creditNoteTotal.toFixed(2)}</strong>{" "}
                              from {selectedCreditNotes.length} Credit Note
                              {selectedCreditNotes.length === 1 ? "" : "s"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsCreditNoteModalOpen(true)}
                            className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                          >
                            Change
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* SPLIT MODE - Clean Compact Channel Rows */
                    <div className="space-y-2">
                      {/* UPI */}
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-surface-alt/40 border border-border">
                        <div className="flex items-center gap-1.5 w-24 shrink-0 text-xs font-semibold text-text">
                          <CreditCard className="size-3.5 text-primary" />
                          <span>UPI</span>
                        </div>
                        <div className="relative flex-1">
                          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-muted">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={splitAmounts.upi}
                            onChange={(e) => updateSplitAmount("upi", e.target.value)}
                            placeholder="0.00"
                            className="w-full rounded-lg border border-border bg-surface pl-6 pr-2 py-1 text-xs font-mono font-bold text-text focus:border-primary focus:outline-none"
                          />
                        </div>
                        {remainingToCover > 0 && (
                          <button
                            type="button"
                            onClick={() => fillSplitRemaining("upi")}
                            className="text-[10px] font-semibold text-primary hover:underline px-1.5 py-0.5 rounded hover:bg-primary/10 cursor-pointer"
                          >
                            Fill
                          </button>
                        )}
                      </div>

                      {/* Cash */}
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-surface-alt/40 border border-border">
                        <div className="flex items-center gap-1.5 w-24 shrink-0 text-xs font-semibold text-text">
                          <Banknote className="size-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Cash</span>
                        </div>
                        <div className="relative flex-1">
                          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-muted">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={splitAmounts.cash}
                            onChange={(e) => updateSplitAmount("cash", e.target.value)}
                            placeholder="0.00"
                            className="w-full rounded-lg border border-border bg-surface pl-6 pr-2 py-1 text-xs font-mono font-bold text-text focus:border-primary focus:outline-none"
                          />
                        </div>
                        {remainingToCover > 0 && (
                          <button
                            type="button"
                            onClick={() => fillSplitRemaining("cash")}
                            className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 hover:underline px-1.5 py-0.5 rounded hover:bg-amber-500/10 cursor-pointer"
                          >
                            Fill
                          </button>
                        )}
                      </div>

                      {/* Cheque / Bank */}
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-surface-alt/40 border border-border">
                        <div className="flex items-center gap-1.5 w-24 shrink-0 text-xs font-semibold text-text">
                          <Building className="size-3.5 text-blue-600 dark:text-blue-400" />
                          <span>Bank</span>
                        </div>
                        <div className="relative flex-1">
                          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-text-muted">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={splitAmounts.bank}
                            onChange={(e) => updateSplitAmount("bank", e.target.value)}
                            placeholder="0.00"
                            className="w-full rounded-lg border border-border bg-surface pl-6 pr-2 py-1 text-xs font-mono font-bold text-text focus:border-primary focus:outline-none"
                          />
                        </div>
                        {remainingToCover > 0 && (
                          <button
                            type="button"
                            onClick={() => fillSplitRemaining("bank")}
                            className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline px-1.5 py-0.5 rounded hover:bg-blue-500/10 cursor-pointer"
                          >
                            Fill
                          </button>
                        )}
                      </div>

                      {/* Credit Notes Row */}
                      <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-200">
                          <Receipt className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Credit Notes</span>
                          {selectedCreditNotes.length > 0 && (
                            <span className="text-[10px] bg-emerald-500/20 px-1.5 py-0.2 rounded-full font-bold">
                              {selectedCreditNotes.length}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                            ₹{creditNoteTotal.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsCreditNoteModalOpen(true)}
                            className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline px-1.5 py-0.5 rounded hover:bg-emerald-500/20 cursor-pointer"
                          >
                            {selectedCreditNotes.length > 0 ? "Change" : "Select"}
                          </button>
                        </div>
                      </div>

                      {/* Bank Account selector for Split Bank / UPI */}
                      {(Number(splitAmounts.bank || 0) > 0 || Number(splitAmounts.upi || 0) > 0) &&
                        bankAccounts.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <label className="text-[10.5px] font-medium text-text-muted">
                              Bank / UPI Account
                            </label>
                            <select
                              value={bankAccountId}
                              onChange={(e) => setBankAccountId(e.target.value)}
                              className="w-full rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text focus:border-primary focus:outline-none"
                            >
                              {bankAccounts.map((acct) => (
                                <option key={acct._id} value={String(acct._id)}>
                                  {acct.accountName} ({acct.maskedAccountNumber}) —{" "}
                                  {formatCurrency(acct.balance || 0)}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                      {/* Split Status Line */}
                      <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs">
                        <div className="text-text-muted text-[11px]">
                          {remainingToCover > 0.005 ? (
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              ₹{remainingToCover.toFixed(2)} remaining to cover
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              ✓ Balanced with total due
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs">
                          <span className="text-text-muted">Total Split: </span>
                          <strong className="text-text font-bold">₹{splitTotal.toFixed(2)}</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Reference Input */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-text-muted">
                    Reference / Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="e.g., UTR / Cheque # / Notes"
                    className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* Right Column (5 cols): FIFO Allocation Preview */}
              <div className="lg:col-span-5 rounded-2xl border border-border bg-surface-alt/30 p-4 space-y-3 flex flex-col h-full min-h-[360px]">
                <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-text">
                    <Layers className="size-3.5 text-primary" />
                    <span>FIFO Bill Allocation</span>
                  </div>
                  {unpaidBills.length > 0 && (
                    <span className="text-[10px] font-mono text-text-muted">
                      Total Due:{" "}
                      <strong className="text-rose-600 font-bold">₹{totalDue.toFixed(2)}</strong>
                    </span>
                  )}
                </div>

                {/* Bills List */}
                <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[300px] pr-1">
                  {selectedSupplierId ? (
                    unpaidBills.length > 0 ? (
                      unpaidBills.map((bill) => {
                        const alloc = allocations.list.find(
                          (a) => a.billId === (bill._id || bill.id)
                        );
                        const isAllocated = Boolean(alloc);
                        const isFullyPaid = isAllocated && alloc.amountAllocated >= bill.amountDue;

                        return (
                          <div
                            key={bill._id || bill.id}
                            className={cn(
                              "flex items-center justify-between p-2 rounded-xl border text-xs transition-colors",
                              isAllocated
                                ? "bg-emerald-500/10 border-emerald-500/25 text-text"
                                : "bg-surface border-border/60 text-text-muted"
                            )}
                          >
                            <div>
                              <div className="font-mono font-bold text-[11px] text-text">
                                {bill.purchaseBillNo}
                              </div>
                              <div className="text-[10px] text-text-muted">
                                Due: ₹{bill.amountDue.toFixed(2)}
                              </div>
                            </div>

                            <div className="text-right">
                              {isAllocated ? (
                                <>
                                  <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                                    -₹{alloc.amountAllocated.toFixed(2)}
                                  </div>
                                  <span
                                    className={cn(
                                      "text-[9px] font-bold px-1 py-0.2 rounded uppercase",
                                      isFullyPaid
                                        ? "text-emerald-700 bg-emerald-500/20"
                                        : "text-amber-700 bg-amber-500/20"
                                    )}
                                  >
                                    {isFullyPaid ? "Paid" : "Partial"}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[10px] text-text-muted font-mono">₹0.00</span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center text-xs text-text-muted text-center py-10 gap-1.5">
                        <CheckCircle2 className="size-5 text-emerald-500/50" />
                        <span>No unpaid bills for this supplier.</span>
                      </div>
                    )
                  ) : (
                    <div className="flex flex-col items-center justify-center text-xs text-text-muted text-center py-10 gap-1.5">
                      <Search className="size-5 text-text-muted/40" />
                      <span>Select a supplier to preview FIFO allocation.</span>
                    </div>
                  )}
                </div>

                {/* Allocation summary row */}
                {allocations.list.length > 0 && (
                  <div className="pt-2 border-t border-border/50 text-[11px] text-text-muted flex items-center justify-between">
                    <span>
                      Settling <strong>{allocations.list.length}</strong> of {unpaidBills.length}{" "}
                      bill{unpaidBills.length === 1 ? "" : "s"}
                    </span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{Math.min(totalDue, effectiveTotal).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </form>
        </UIModalBody>

        {/* Footer: Clean, spacious */}
        <UIModalFooter className="flex items-center justify-between border-t border-border/60 bg-surface-alt/20 px-5 py-3">
          <div>
            <div className="text-[10px] uppercase font-semibold text-text-muted">
              Total Settlement
            </div>
            <div className="text-base font-mono font-bold text-emerald-600 dark:text-emerald-400">
              ₹{effectiveTotal.toFixed(2)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <UIButton
              variant="outline"
              size="sm"
              onClick={handleClose}
              disabled={isSubmitting}
              className="text-xs"
            >
              Cancel
            </UIButton>
            <UIButton
              type="submit"
              form="bulk-payment-form"
              variant="primary"
              size="sm"
              className="text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              leftIcon={
                isSubmitting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )
              }
              disabled={
                isSubmitting ||
                !selectedSupplierId ||
                effectiveTotal <= 0 ||
                unpaidBills.length === 0
              }
            >
              {isSubmitting ? "Processing..." : `Confirm Payment (₹${effectiveTotal.toFixed(2)})`}
            </UIButton>
          </div>
        </UIModalFooter>
      </UIModal>

    {isCreditNoteModalOpen && (
      <SupplierCreditNotesModal
        isOpen={isCreditNoteModalOpen}
        onClose={() => setIsCreditNoteModalOpen(false)}
        supplierId={selectedSupplierId}
        supplierName={
          suppliers.find((s) => (s._id || s.id) === selectedSupplierId)?.businessName ||
          "Selected Supplier"
        }
        initialSelectedIds={selectedCreditNotes.map((n) => n._id || n.id)}
        initialSelectedNotes={selectedCreditNotes}
        onApply={handleApplyCreditNotes}
      />
    )}
  </>
  );
};
