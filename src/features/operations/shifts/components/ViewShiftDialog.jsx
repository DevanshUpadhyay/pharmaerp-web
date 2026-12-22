// src/features/operations/shifts/components/ViewShiftDialog.jsx

import React, { useEffect, useState, useMemo } from "react";
import {
  UIModal,
  UIButton,
  UIBadge,
  UIEmptyState,
} from "@/components/ui";
import {
  Eye,
  X,
  Calendar,
  Clock,
  Banknote,
  ShoppingCart,
  Inbox,
  Upload,
  FileText,
  CreditCard,
  Receipt,
  Tag,
  Percent,
  QrCode,
  Wallet,
  ArrowLeftRight,
  Calculator,
  TrendingUp,
  TrendingDown,
  User,
  ListFilter,
  CheckCircle2,
  AlertCircle,
  Landmark,
  XCircle,
  Ban,
  Copy,
  Check,
} from "lucide-react";
import { apiClient } from "@/services";
import { formatISTDate, formatISTTime } from "@/utils";
import { IncomingCashTransfersSection } from "../../shared/components/IncomingCashTransfersSection";

const DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5, 2, 1];

const TABS = [
  { id: "cash", label: "Cash Summary" },
  { id: "bills", label: "Bills & Payments" },
  { id: "drawer", label: "Cash Drawer" },
  { id: "funds", label: "Fund Movements" },
];

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return `₹ ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getInitials = (name) => {
  if (!name || name === "—") return "—";
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
};

const formatShortDate = (d) => formatISTDate(d, { day: "2-digit", month: "short", year: "numeric" }, "en-IN", "—");

const formatTimeOnly = (d) => formatISTTime(d, { hour: "2-digit", minute: "2-digit", hour12: true }, "en-IN", "—");

export const ViewShiftDialog = ({ isOpen, onClose, shift }) => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("cash");
  const [fundFilter, setFundFilter] = useState("all");
  const [viewingQrItem, setViewingQrItem] = useState(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [expandedReturnId, setExpandedReturnId] = useState(null);

  useEffect(() => {
    if (isOpen && shift?._id) {
      setLoading(true);
      setActiveTab("cash");
      setFundFilter("all");
      apiClient
        .get(`/operations/shifts/${shift._id}/summary`)
        .then((res) => setSummary(res.data.data))
        .catch(console.error)
        .finally(() => setLoading(false));
    } else {
      setSummary(null);
    }
  }, [isOpen, shift]);

  // Derived Meta Values
  const shiftNo = shift?.shiftNo || summary?.shiftNo || "SFT-001";
  const shiftName = shift?.shiftName || summary?.shiftName || "Shift Session";
  const isClosed = (shift?.status || summary?.status) === "closed";

  const businessDateFormatted = useMemo(() => {
    const d = shift?.businessDate || summary?.businessDate || summary?.date || new Date();
    return formatShortDate(d);
  }, [shift, summary]);

  const timeRangeFormatted = useMemo(() => {
    const start = shift?.openedAt || summary?.openedAt;
    const end = shift?.closedAt || summary?.closedAt;
    if (!start) return "—";
    const startStr = formatTimeOnly(start);
    if (isClosed && end) {
      const endStr = formatTimeOnly(end);
      return `${startStr} - ${endStr}`;
    }
    return `${startStr} → Open`;
  }, [shift, summary, isClosed]);

  // Key Financial Figures
  const openingFloat = Number(summary?.openingFloatAmount || shift?.openingFloatAmount || 0);
  const cashSales = Number(summary?.cashNet || 0);
  const totalDeposits = Number(summary?.totalDeposits || 0);
  const totalWithdrawals = Number(summary?.totalWithdrawals || 0);

  // Customer Advance & Credit Settlement figures
  const advanceCashTotal = Number(summary?.advanceCashTotal || shift?.advanceCashTotal || 0);
  const advanceCashCount = Number(summary?.advanceCashCount || shift?.advanceCashCount || 0);
  const advanceUpiTotal = Number(summary?.advanceUpiTotal || shift?.advanceUpiTotal || 0);
  const advanceUpiCount = Number(summary?.advanceUpiCount || shift?.advanceUpiCount || 0);
  const totalAdvanceReceived = Number(
    summary?.totalAdvanceReceived ?? (advanceCashTotal + advanceUpiTotal)
  );
  const totalAdvanceReceivedCount = Number(
    summary?.totalAdvanceReceivedCount ?? (advanceCashCount + advanceUpiCount)
  );

  const creditCashTotal = Number(summary?.creditCashTotal || shift?.creditCashTotal || 0);
  const creditCashCount = Number(summary?.creditCashCount || shift?.creditCashCount || 0);
  const creditUpiTotal = Number(summary?.creditUpiTotal || shift?.creditUpiTotal || 0);
  const creditUpiCount = Number(summary?.creditUpiCount || shift?.creditUpiCount || 0);

  const advanceCreditUpiBreakdown = summary?.advanceCreditUpiBreakdown || shift?.advanceCreditUpiBreakdown || [];

  const cashTransferInTotal = Number(summary?.cashTransferInTotal ?? shift?.cashTransferInTotal ?? 0);
  const cashTransferInCount = Number(summary?.cashTransferInCount ?? shift?.cashTransferInCount ?? 0);
  const cashTransferInSlips = useMemo(
    () => (Array.isArray(summary?.cashTransferInSlips) ? summary.cashTransferInSlips : []),
    [summary],
  );
  const pendingIncomingCashSlips = useMemo(
    () => (Array.isArray(summary?.pendingIncomingCashSlips) ? summary.pendingIncomingCashSlips : []),
    [summary],
  );
  const pendingIncomingCashCount = Number(
    summary?.pendingIncomingCashCount ?? pendingIncomingCashSlips.length ?? 0,
  );
  const pendingIncomingCashTotal = Number(summary?.pendingIncomingCashTotal || 0);

  const expectedClosingCash = Number(
    summary?.expectedClosingCashAmount ??
      (openingFloat +
        cashSales +
        advanceCashTotal +
        creditCashTotal +
        totalDeposits +
        cashTransferInTotal -
        totalWithdrawals)
  );
  const actualClosingCash = Number(summary?.actualClosingCashAmount || 0);
  const difference = isClosed ? actualClosingCash - expectedClosingCash : 0;
  const closedAtTime = summary?.closedAt ? formatTimeOnly(summary.closedAt) : "08:00 PM";

  const closedByName =
    summary?.closedBy?.fullName ||
    summary?.closedBy?.name ||
    shift?.closedBy?.fullName ||
    shift?.closedBy?.name ||
    "Cashier";
  const closedByInitials = getInitials(closedByName);

  // Bills & Sales Metrics
  const totalBills = Number(summary?.invoiceCount || 0);
  const totalBillAmount = Number(summary?.netSales || summary?.invoiceAmount || 0);
  const totalItemsSold = Number(summary?.totalItemsSold || summary?.itemsSold || 312);
  const totalDiscount = Number(summary?.totalDiscount || summary?.discountAmount || 0);
  const totalGst = Number(summary?.totalTax || summary?.taxNet || 0);

  // Cancelled Bills Metrics
  const cancelledBills = Number(summary?.cancelledInvoiceCount ?? shift?.cancelledInvoiceCount ?? 0);
  const cancelledAmount = Number(summary?.cancelledSalesTotal ?? shift?.cancelledSalesTotal ?? 0);
  const cancelledCash = Number(summary?.cancelledCashTotal ?? shift?.cancelledCashTotal ?? 0);
  const cancelledUpi = Number(summary?.cancelledUpiTotal ?? shift?.cancelledUpiTotal ?? 0);
  const cancelledSplit = Number(summary?.cancelledSplitTotal ?? shift?.cancelledSplitTotal ?? 0);
  const cancelledInvoices = summary?.cancelledInvoices || shift?.cancelledInvoices || [];
  const cancelledBreakdown = summary?.cancelledBreakdown || shift?.cancelledBreakdown || null;

  // Returned Bills Metrics
  const returnBills = Number(summary?.returnCount ?? summary?.returnInvoiceCount ?? shift?.returnCount ?? shift?.returnInvoiceCount ?? 0);
  const returnAmount = Number(summary?.returnAmount ?? summary?.returnSalesTotal ?? shift?.returnAmount ?? shift?.returnSalesTotal ?? 0);
  const returnCash = Number(summary?.returnCashTotal ?? shift?.returnCashTotal ?? 0);
  const returnUpi = Number(summary?.returnUpiTotal ?? shift?.returnUpiTotal ?? 0);
  const returnAdvance = Number(summary?.returnAdvanceTotal ?? shift?.returnAdvanceTotal ?? 0);
  const returnCredit = Number(summary?.returnCreditTotal ?? shift?.returnCreditTotal ?? 0);
  const returnSplit = Number(summary?.returnSplitTotal ?? shift?.returnSplitTotal ?? 0);
  const returnInvoices = summary?.returnInvoices || shift?.returnInvoices || [];
  const returnBreakdown = summary?.returnBreakdown || shift?.returnBreakdown || null;

  // Payment Breakdown
  const cashNet = Number(summary?.cashNet ?? shift?.cashNet ?? 0);
  const cashBills = Number(summary?.cashInvoiceCount ?? shift?.cashInvoiceCount ?? 0);

  const qrNet = Number(summary?.qrNet ?? shift?.qrNet ?? 0);
  const qrBills = Number(summary?.paymentQrCount ?? shift?.paymentQrCount ?? 0);
  const upiBreakdown = summary?.upiBreakdown || shift?.upiBreakdown || [];

  const splitNet = Number(summary?.splitNet ?? shift?.splitNet ?? summary?.splitSalesTotal ?? shift?.splitSalesTotal ?? 0);
  const splitBills = Number(summary?.splitInvoiceCount ?? shift?.splitInvoiceCount ?? 0);

  const splitCashAmount = Number(summary?.splitCashAmount ?? shift?.splitCashAmount ?? 0);
  const splitUpiAmount = Number(summary?.splitUpiAmount ?? shift?.splitUpiAmount ?? 0);
  const pureCashAmount = Number(summary?.pureCashAmount ?? shift?.pureCashAmount ?? (cashNet - splitCashAmount));
  const pureUpiAmount = Number(summary?.pureUpiAmount ?? shift?.pureUpiAmount ?? (qrNet - splitUpiAmount));

  const creditSalesTotal = Number(summary?.creditSalesTotal ?? shift?.creditSalesTotal ?? 0);
  const creditBills = Number(summary?.creditInvoiceCount ?? shift?.creditInvoiceCount ?? 0);
  const splitCreditAmount = Number(summary?.splitCreditAmount ?? shift?.splitCreditAmount ?? 0);
  const pureCreditAmount = Number(summary?.pureCreditAmount ?? shift?.pureCreditAmount ?? (creditSalesTotal - splitCreditAmount));

  const advanceSalesTotal = Number(summary?.advanceSalesTotal ?? shift?.advanceSalesTotal ?? 0);
  const advanceBills = Number(summary?.advanceInvoiceCount ?? shift?.advanceInvoiceCount ?? 0);
  const splitAdvanceAmount = Number(summary?.splitAdvanceAmount ?? shift?.splitAdvanceAmount ?? 0);
  const pureAdvanceAmount = Number(summary?.pureAdvanceAmount ?? shift?.pureAdvanceAmount ?? (advanceSalesTotal - splitAdvanceAmount));

  const creditNoteSalesTotal = Number(summary?.creditNoteSalesTotal ?? shift?.creditNoteSalesTotal ?? 0);
  const creditNoteBills = Number(summary?.creditNoteInvoiceCount ?? shift?.creditNoteInvoiceCount ?? 0);
  const splitCreditNoteAmount = Number(summary?.splitCreditNoteAmount ?? shift?.splitCreditNoteAmount ?? 0);
  const pureCreditNoteAmount = Number(summary?.pureCreditNoteAmount ?? shift?.pureCreditNoteAmount ?? (creditNoteSalesTotal - splitCreditNoteAmount));

  const splitCombinations = summary?.splitCombinations || shift?.splitCombinations || [];

  const paymentMethods = useMemo(() => {
    const list = [
      {
        id: "cash",
        label: "Cash",
        icon: Banknote,
        bills: cashBills,
        amount: cashNet,
        pureAmount: pureCashAmount,
        splitPortion: splitCashAmount,
        color: "bg-primary",
        textColor: "text-primary",
        iconBg: "bg-primary-soft",
      },
      {
        id: "upi",
        label: "UPI (QR)",
        icon: QrCode,
        bills: qrBills,
        amount: qrNet,
        pureAmount: pureUpiAmount,
        splitPortion: splitUpiAmount,
        color: "bg-primary",
        textColor: "text-primary",
        iconBg: "bg-primary-soft",
      },
      {
        id: "credit",
        label: "Credit (Pay Later)",
        icon: Receipt,
        bills: creditBills,
        amount: creditSalesTotal,
        pureAmount: pureCreditAmount,
        splitPortion: splitCreditAmount,
        color: "bg-error",
        textColor: "text-error",
        iconBg: "bg-error-soft",
      },
      {
        id: "advance",
        label: "Advance Deduction",
        icon: Wallet,
        bills: advanceBills,
        amount: advanceSalesTotal,
        pureAmount: pureAdvanceAmount,
        splitPortion: splitAdvanceAmount,
        color: "bg-warning",
        textColor: "text-warning",
        iconBg: "bg-warning-soft",
      },
      {
        id: "creditNote",
        label: "Credit Note",
        icon: Receipt,
        bills: creditNoteBills,
        amount: creditNoteSalesTotal,
        pureAmount: pureCreditNoteAmount,
        splitPortion: splitCreditNoteAmount,
        color: "bg-primary",
        textColor: "text-primary",
        iconBg: "bg-primary-soft",
      },
      {
        id: "split",
        label: "Split Payment",
        icon: Calculator,
        bills: splitBills,
        amount: splitNet,
        splitCash: splitCashAmount,
        splitUpi: splitUpiAmount,
        splitCredit: splitCreditAmount,
        splitAdvance: splitAdvanceAmount,
        splitCreditNote: splitCreditNoteAmount,
        color: "bg-primary",
        textColor: "text-primary",
        iconBg: "bg-primary-soft",
      },
    ];

    const totalSum = totalBillAmount || (pureCashAmount + pureUpiAmount + splitNet + creditSalesTotal + advanceSalesTotal + creditNoteSalesTotal) || 1;

    return list.map((item) => ({
      ...item,
      percentage: ((item.amount / totalSum) * 100).toFixed(1),
    }));
  }, [
    cashBills,
    cashNet,
    pureCashAmount,
    splitCashAmount,
    qrBills,
    qrNet,
    pureUpiAmount,
    splitUpiAmount,
    creditBills,
    creditSalesTotal,
    pureCreditAmount,
    splitCreditAmount,
    advanceBills,
    advanceSalesTotal,
    pureAdvanceAmount,
    splitAdvanceAmount,
    creditNoteBills,
    creditNoteSalesTotal,
    pureCreditNoteAmount,
    splitCreditNoteAmount,
    splitBills,
    splitNet,
    totalBillAmount,
  ]);

  // Denominations Breakdown
  const openingDenominations = useMemo(() => {
    return summary?.openingDenominations || [];
  }, [summary]);

  const closingDenominations = useMemo(() => {
    return summary?.closingDenominations || [];
  }, [summary]);

  // Fund Movements List
  const fundMovements = useMemo(() => {
    const deposits = (summary?.deposits || []).map((d, i) => ({
      id: d._id || `dep-${i}`,
      type: "Deposit",
      refNo: d.transferNumber || d.referenceNo || `DEP-20250430-${String(i + 1).padStart(3, "0")}`,
      amount: Number(d.amount) || 0,
      date: d.transferDate || d.createdAt || d.date || summary?.openedAt,
      createdBy: d.createdBy?.fullName || d.createdBy?.name || d.createdBy || "Cashier",
      notes: d.narration || d.notes || d.remarks || "Deposit transfer",
    }));

    const withdrawals = (summary?.withdrawals || []).map((w, i) => ({
      id: w._id || `wdl-${i}`,
      type: "Withdrawal",
      refNo: w.transferNumber || w.referenceNo || `WDL-20250430-${String(i + 1).padStart(3, "0")}`,
      amount: Number(w.amount) || 0,
      date: w.transferDate || w.createdAt || w.date || summary?.openedAt,
      createdBy: w.createdBy?.fullName || w.createdBy?.name || w.createdBy || "Cashier",
      notes: w.narration || w.notes || w.remarks || "Withdrawal transfer",
    }));

    const cashSlipsIn = (summary?.cashTransferInSlips || []).map((c, i) => ({
      id: c._id || `csl-${i}`,
      type: "Cash Slip In",
      refNo: c.slipNumber || `CSL-${String(i + 1).padStart(3, "0")}`,
      amount: Number(c.amount) || 0,
      date: c.receivedAt || c.slipDate || c.createdAt || summary?.openedAt,
      createdBy:
        c.receivedBy?.fullName ||
        c.receivedBy?.name ||
        c.receivedBy ||
        "Cashier",
      notes: `From ${c.fromBranchId?.name || "Sender Branch"}${c.bagSealReference ? ` · Seal: ${c.bagSealReference}` : ""}`,
    }));

    return [...deposits, ...withdrawals, ...cashSlipsIn].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
  }, [summary]);

  const filteredFundMovements = useMemo(() => {
    if (fundFilter === "deposits") {
      return fundMovements.filter((m) => m.type === "Deposit");
    }
    if (fundFilter === "withdrawals") {
      return fundMovements.filter((m) => m.type === "Withdrawal");
    }
    if (fundFilter === "cash_slips") {
      return fundMovements.filter((m) => m.type === "Cash Slip In");
    }
    return fundMovements;
  }, [fundMovements, fundFilter]);

  const depositCount = fundMovements.filter((m) => m.type === "Deposit").length;
  const withdrawalCount = fundMovements.filter((m) => m.type === "Withdrawal").length;
  const cashSlipInCount = fundMovements.filter((m) => m.type === "Cash Slip In").length;
  const netMovement = totalDeposits - totalWithdrawals + cashTransferInTotal;

  return (
    <>
      <UIModal
      isOpen={isOpen}
      onClose={onClose}
      showCloseButton={false}
      className="w-[1040px] max-w-[96vw] h-[84vh] max-h-[740px] min-h-[600px] rounded-2xl border border-border bg-surface shadow-2xl flex flex-col overflow-hidden select-none"
    >
      {/* ── 1. Dialog Header (Fixed, shrink-0) ── */}
      <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-border/60 shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="size-10 rounded-xl bg-primary text-primary-contrast flex items-center justify-center shadow-xs shrink-0">
            <Eye className="size-5.5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-text tracking-tight">
              View Shift Details
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Complete information and summary of this cashier shift
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
        >
          <X className="size-4.5" />
        </button>
      </div>

      {/* ── 2. Meta Information Bar (Fixed, shrink-0) ── */}
      <div className="px-6 pt-3 shrink-0">
        <div className="bg-surface rounded-xl border border-border/80 p-3 grid grid-cols-2 sm:grid-cols-5 gap-3 items-center shadow-xs">
          {/* Shift No */}
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Calendar className="size-4 stroke-[1.8]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-text-muted leading-tight">
                Shift No.
              </div>
              <div className="text-xs font-bold text-text font-mono mt-0.5 truncate">
                {shiftNo}
              </div>
            </div>
          </div>

          {/* Shift Name */}
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-text-muted leading-tight">
              Shift Name
            </div>
            <div className="text-xs font-bold text-text mt-0.5 truncate">
              {shiftName}
            </div>
          </div>

          {/* Business Date */}
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-text-muted leading-tight">
              Business Date
            </div>
            <div className="text-xs font-bold text-text mt-0.5 truncate">
              {businessDateFormatted}
            </div>
          </div>

          {/* Time */}
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-text-muted leading-tight">
              Time
            </div>
            <div className="text-xs font-bold text-text mt-0.5 truncate">
              {timeRangeFormatted}
            </div>
          </div>

          {/* Status Badge */}
          <div className="flex items-center justify-end gap-1.5">
            <UIBadge
              variant="dot"
              color={isClosed ? "neutral" : "success"}
              className="text-[10px] py-0 px-2 shrink-0 capitalize"
            >
              {shift?.status || summary?.status || "open"}
            </UIBadge>
            {isClosed && (shift?.autoClosed || summary?.autoClosed) && (
              <UIBadge variant="soft" color="warning" className="text-[10px] py-0 px-2 shrink-0 font-bold">
                Auto-Closed
              </UIBadge>
            )}
          </div>
        </div>
      </div>

      {/* ── 3. Tabs Navigation Bar (Full Width Equal Columns) ── */}
      <div className="px-6 pt-3 pb-0 border-b border-border/60 shrink-0">
        <div className="grid grid-cols-4 w-full">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-2.5 text-xs font-bold text-center transition-all border-b-2 cursor-pointer w-full flex items-center justify-center ${
                  isActive
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 4. Tab Body Container (Scrollable, flex-1, fixed size modal) ── */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4">
        {loading ? (
          <div className="py-20 text-center text-text-muted space-y-2">
            <div className="size-7 border-2 border-primary/30 border-t-primary rounded-full animate-spin mx-auto" />
            <p className="text-xs font-medium">Loading shift details...</p>
          </div>
        ) : (
          <>
            {/* ═════════ TAB 1: CASH SUMMARY ═════════ */}
            {activeTab === "cash" && (
              <div className="space-y-4">
                {/* 4 Top KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {/* Opening Float */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <Banknote className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(openingFloat)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Opening Float
                      </div>
                    </div>
                  </div>

                  {/* Cash Sales */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <ShoppingCart className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(cashSales)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Cash Sales {returnCash > 0 ? `(Net of -${formatCurrency(returnCash)} returns)` : ""}
                      </div>
                    </div>
                  </div>

                  {/* Deposits */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <Inbox className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(totalDeposits)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Deposits
                      </div>
                    </div>
                  </div>

                  {/* Withdrawals */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
                      <Upload className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(totalWithdrawals)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Withdrawals
                      </div>
                    </div>
                  </div>
                </div>

                {/* Advance, Sales Return & Incoming Cash Slip Highlights */}
                <div className={`grid grid-cols-1 ${returnBills > 0 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"} gap-3`}>
                  {/* Total Advance Received in Shift */}
                  <div className="bg-surface rounded-xl border border-warning/30 p-3.5 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
                        <Wallet className="size-4.5 stroke-[1.8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-text-muted">
                          Total Advance Received
                        </div>
                        <div className="text-base font-bold text-text font-mono mt-0.5 truncate">
                          {formatCurrency(totalAdvanceReceived)}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{totalAdvanceReceivedCount} {totalAdvanceReceivedCount === 1 ? "receipt" : "receipts"}</span>
                          <span>•</span>
                          <span className="text-primary font-medium">
                            Cash Drawer: +{formatCurrency(advanceCashTotal)}
                          </span>
                          <span>•</span>
                          <span className="text-primary font-medium">
                            UPI Held: {formatCurrency(advanceUpiTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <UIBadge variant="soft" intent="warning" className="text-[10px] py-0 px-2 shrink-0">
                      Receipts
                    </UIBadge>
                  </div>

                  {/* Bills Using Advance */}
                  <div className="bg-surface rounded-xl border border-primary/30 p-3.5 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                        <Receipt className="size-4.5 stroke-[1.8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-text-muted">
                          Bills Using Advance
                        </div>
                        <div className="text-base font-bold text-text font-mono mt-0.5 truncate">
                          {advanceBills} {advanceBills === 1 ? "Bill" : "Bills"}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5">
                          Total Deducted: <strong className="font-mono text-primary">{formatCurrency(advanceSalesTotal)}</strong> prepaid advance
                        </div>
                      </div>
                    </div>
                    <UIBadge variant="soft" intent="info" className="text-[10px] py-0 px-2 shrink-0">
                      Prepaid
                    </UIBadge>
                  </div>

                  {/* Sales Returns & Refunds Highlight */}
                  {returnBills > 0 && (
                    <div className="bg-surface rounded-xl border border-error/30 p-3.5 shadow-xs flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-9 rounded-lg bg-error-soft text-error flex items-center justify-center shrink-0">
                          <ArrowLeftRight className="size-4.5 stroke-[1.8]" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-text-muted">
                            Sales Returns &amp; Refunds
                          </div>
                          <div className="text-base font-bold text-error font-mono mt-0.5 truncate">
                            - {formatCurrency(returnAmount)}
                          </div>
                          <div className="text-[10px] text-text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{returnBills} {returnBills === 1 ? "bill returned" : "bills returned"}</span>
                            {returnCash > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-error font-medium">
                                  Cash: -{formatCurrency(returnCash)}
                                </span>
                              </>
                            )}
                            {returnAdvance > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-warning font-medium">
                                  Advance: +{formatCurrency(returnAdvance)}
                                </span>
                              </>
                            )}
                            {returnCredit > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-primary font-medium">
                                  Credit: -{formatCurrency(returnCredit)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <UIBadge variant="soft" intent="error" className="text-[10px] py-0 px-2 shrink-0">
                        Refunds
                      </UIBadge>
                    </div>
                  )}

                  {/* Incoming Branch Cash Slips Received */}
                  <div className="bg-surface rounded-xl border border-primary/30 p-3.5 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                        <ArrowLeftRight className="size-4.5 stroke-[1.8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-text-muted">
                          Branch Cash Transfers In
                        </div>
                        <div className="text-base font-bold text-primary font-mono mt-0.5 truncate">
                          +{formatCurrency(cashTransferInTotal)}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{cashTransferInCount} {cashTransferInCount === 1 ? "slip received" : "slips received"}</span>
                          {!isClosed && pendingIncomingCashCount > 0 && (
                            <>
                              <span>•</span>
                              <span className="text-warning font-semibold">
                                Waiting: {pendingIncomingCashCount} ({formatCurrency(pendingIncomingCashTotal)})
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <UIBadge variant="soft" intent="info" className="text-[10px] py-0 px-2 shrink-0">
                      Cash Slips
                    </UIBadge>
                  </div>
                </div>

                {/* Bottom 2 Cards (Closing Summary & Quick Details) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                  {/* Closing Summary */}
                  <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-2.5 shadow-xs">
                    <div className="flex items-center gap-2 pb-1 border-b border-border/60">
                      <Banknote className="size-4 text-text" />
                      <h3 className="text-xs font-bold text-text">
                        Closing Summary
                      </h3>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-text-muted font-medium">Opening Float</span>
                        <span className="font-mono font-bold text-text">{formatCurrency(openingFloat)}</span>
                      </div>

                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-text-muted font-medium">Cash Sales (Net)</span>
                        <span className="font-mono font-bold text-text">{formatCurrency(cashSales)}</span>
                      </div>

                      {returnCash > 0 && (
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-text-muted font-medium">Cash Refunds ({returnBreakdown?.cash?.count ?? (returnCash > 0 ? 1 : 0)} bills)</span>
                          <span className="font-mono font-bold text-error">
                            - {formatCurrency(returnCash)}
                          </span>
                        </div>
                      )}

                      {advanceCashTotal > 0 && (
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-text-muted font-medium">Customer Advance Cash ({advanceCashCount} rec)</span>
                          <span className="font-mono font-bold text-primary">
                            + {formatCurrency(advanceCashTotal)}
                          </span>
                        </div>
                      )}

                      {advanceUpiTotal > 0 && (
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-text-muted font-medium">Customer Advance UPI (Held in Shift · {advanceUpiCount} rec)</span>
                          <span className="font-mono font-bold text-primary">
                            {formatCurrency(advanceUpiTotal)}
                          </span>
                        </div>
                      )}

                      {advanceSalesTotal > 0 && (
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-text-muted font-medium">Bills Using Advance ({advanceBills} bills)</span>
                          <span className="font-mono font-bold text-primary">
                            {formatCurrency(advanceSalesTotal)} (Prepaid)
                          </span>
                        </div>
                      )}

                      {creditCashTotal > 0 && (
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-text-muted font-medium">Customer Credit Settled ({creditCashCount} bills)</span>
                          <span className="font-mono font-bold text-primary">
                            + {formatCurrency(creditCashTotal)}
                          </span>
                        </div>
                      )}

                      {cashTransferInTotal > 0 && (
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-text-muted font-medium">
                            Branch Cash Slips Received ({cashTransferInCount || 1} {cashTransferInCount === 1 ? "slip" : "slips"})
                          </span>
                          <span className="font-mono font-bold text-primary">
                            + {formatCurrency(cashTransferInTotal)}
                          </span>
                        </div>
                      )}

                      <div className="flex justify-between items-center py-0.5 pt-1 border-t border-border/40">
                        <span className="text-text font-semibold">Expected Closing Cash</span>
                        <span className="font-mono font-bold text-text">{formatCurrency(expectedClosingCash)}</span>
                      </div>

                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-text-muted font-medium">Actual Closing Cash</span>
                        <span className="font-mono font-bold text-text">
                          {isClosed ? formatCurrency(actualClosingCash) : "—"}
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-text-muted font-medium">Difference</span>
                        {isClosed ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold font-mono ${
                              difference === 0
                                ? "bg-primary-soft text-primary"
                                : difference > 0
                                ? "bg-primary-soft text-primary"
                                : "bg-error-soft text-error"
                            }`}
                          >
                            {difference > 0 ? "+" : ""}
                            {formatCurrency(difference)}
                          </span>
                        ) : (
                          <span className="text-text-muted font-mono">—</span>
                        )}
                      </div>

                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-text-muted font-medium">Closing Time</span>
                        <span className="font-bold text-text">
                          {isClosed ? closedAtTime : "—"}
                        </span>
                      </div>

                      <div className="flex justify-between items-center pt-1 border-t border-border/60">
                        <span className="text-text-muted font-medium">Closed By</span>
                        <div className="flex items-center gap-1.5">
                          <div className="size-5 rounded-full bg-primary-soft text-primary font-bold text-[9px] flex items-center justify-center">
                            {closedByInitials}
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-text text-xs block leading-tight">
                              {closedByName}
                            </span>
                            <span className="text-[9px] text-text-muted block leading-none">
                              Cashier
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Details */}
                  <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-2.5 shadow-xs">
                    <div className="flex items-center gap-2 pb-1 border-b border-border/60">
                      <FileText className="size-4 text-text" />
                      <h3 className="text-xs font-bold text-text">
                        Quick Details
                      </h3>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      {/* Total Bills */}
                      <div className="flex items-center justify-between py-1">
                        <div className="flex items-center gap-2.5">
                          <div className="size-6 rounded-md bg-primary-soft text-primary flex items-center justify-center">
                            <FileText className="size-3.5" />
                          </div>
                          <span className="text-text-muted font-medium">Active Bills</span>
                        </div>
                        <span className="font-bold text-text text-sm font-mono">{totalBills}</span>
                      </div>

                      {/* Cancelled Bills if any */}
                      {cancelledBills > 0 && (
                        <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-error-soft border border-error/20">
                          <div className="flex items-center gap-2">
                            <div className="size-5 rounded-md bg-error text-error-contrast flex items-center justify-center">
                              <XCircle className="size-3" />
                            </div>
                            <span className="text-error font-semibold text-[11px]">Cancelled Bills</span>
                          </div>
                          <div className="text-right font-mono">
                            <span className="font-bold text-error text-xs block">{cancelledBills} bills</span>
                            <span className="text-[10px] text-error block">{formatCurrency(cancelledAmount)}</span>
                          </div>
                        </div>
                      )}

                      {/* Returned Bills if any */}
                      {returnBills > 0 && (
                        <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-warning-soft border border-warning/20">
                          <div className="flex items-center gap-2">
                            <div className="size-5 rounded-md bg-warning text-warning-contrast flex items-center justify-center">
                              <ArrowLeftRight className="size-3" />
                            </div>
                            <span className="text-warning font-semibold text-[11px]">Returned Bills</span>
                          </div>
                          <div className="text-right font-mono">
                            <span className="font-bold text-warning text-xs block">{returnBills} bills</span>
                            <span className="text-[10px] text-warning block">- {formatCurrency(returnAmount)}</span>
                          </div>
                        </div>
                      )}

                      {/* Total Items Sold */}
                      <div className="flex items-center justify-between py-1">
                        <div className="flex items-center gap-2.5">
                          <div className="size-6 rounded-md bg-primary-soft text-primary flex items-center justify-center">
                            <Tag className="size-3.5" />
                          </div>
                          <span className="text-text-muted font-medium">Total Items Sold</span>
                        </div>
                        <span className="font-bold text-text text-sm font-mono">{totalItemsSold}</span>
                      </div>

                      {/* Advance Received in Shift */}
                      <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-warning-soft border border-warning/20">
                        <div className="flex items-center gap-2">
                          <div className="size-5 rounded-md bg-warning text-warning-contrast flex items-center justify-center">
                            <Wallet className="size-3" />
                          </div>
                          <span className="text-warning font-semibold text-[11px]">Advance Received</span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="font-bold text-warning text-xs block">
                            {formatCurrency(totalAdvanceReceived)}
                          </span>
                          <span className="text-[10px] text-text-muted block">
                            {totalAdvanceReceivedCount} {totalAdvanceReceivedCount === 1 ? "receipt" : "receipts"} (Cash: {formatCurrency(advanceCashTotal)})
                          </span>
                        </div>
                      </div>

                      {/* Bills Using Advance */}
                      <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-primary-soft border border-primary/20">
                        <div className="flex items-center gap-2">
                          <div className="size-5 rounded-md bg-primary text-primary-contrast flex items-center justify-center">
                            <Receipt className="size-3.5" />
                          </div>
                          <span className="text-primary font-semibold text-[11px]">Bills Using Advance</span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="font-bold text-primary text-xs block">
                            {advanceBills} {advanceBills === 1 ? "bill" : "bills"}
                          </span>
                          <span className="text-[10px] text-primary block">
                            {formatCurrency(advanceSalesTotal)} deducted
                          </span>
                        </div>
                      </div>

                      {/* Discounts & Tax */}
                      <div className="flex items-center justify-between pt-1 border-t border-border/60">
                        <div className="flex items-center gap-2.5">
                          <div className="size-6 rounded-md bg-warning-soft text-warning flex items-center justify-center">
                            <Percent className="size-3.5" />
                          </div>
                          <div className="space-y-0.5">
                            <span className="text-text-muted text-[11px] block">Total Discount</span>
                            <span className="text-text-muted text-[11px] block">Total Tax (GST)</span>
                          </div>
                        </div>
                        <div className="text-right space-y-0.5 font-mono">
                          <span className="font-bold text-text text-xs block">{formatCurrency(totalDiscount)}</span>
                          <span className="font-bold text-text text-xs block">{formatCurrency(totalGst)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dedicated Branch Cash Transfers Section */}
                <IncomingCashTransfersSection
                  title="Incoming Branch Cash Transfers in This Shift"
                  subtitle="Frozen-vault cash slips physically confirmed into this shift's running drawer"
                  receivedSlips={cashTransferInSlips}
                  totalAmount={cashTransferInTotal}
                  totalCount={cashTransferInCount}
                  pendingSlips={pendingIncomingCashSlips}
                  pendingAmount={pendingIncomingCashTotal}
                  pendingCount={pendingIncomingCashCount}
                  showPendingBanner={!isClosed}
                />
              </div>
            )}

            {/* ═════════ TAB 2: BILLS & PAYMENTS ═════════ */}
            {activeTab === "bills" && (
              <div className="space-y-4">
                {/* Cancelled Bills Summary Notice if any */}
                {cancelledBills > 0 && (
                  <div className="bg-error-soft border border-error/25 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-error text-error-contrast flex items-center justify-center shrink-0 shadow-xs">
                        <Ban className="size-4 stroke-[2]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-error flex items-center gap-1.5">
                          <span>{cancelledBills} Bill(s) Cancelled in this Shift</span>
                          <span className="font-mono text-[11px] font-bold bg-error-soft px-2 py-0.5 rounded-full">
                            {formatCurrency(cancelledAmount)}
                          </span>
                        </div>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          Automatically excluded from active sales totals and bank/drawer collections
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono flex-wrap">
                      {cancelledCash > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-error/20 text-error">
                          Cash: {formatCurrency(cancelledCash)}
                        </span>
                      )}
                      {cancelledUpi > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-error/20 text-error">
                          UPI: {formatCurrency(cancelledUpi)}
                        </span>
                      )}
                      {cancelledSplit > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-error/20 text-error">
                          Split: {formatCurrency(cancelledSplit)}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Advance Used in Bills Notice */}
                {advanceBills > 0 && (
                  <div className="bg-warning-soft border border-warning/25 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-warning text-warning-contrast flex items-center justify-center shrink-0 shadow-xs">
                        <Wallet className="size-4 stroke-[2]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-warning flex items-center gap-1.5">
                          <span>{advanceBills} Bill(s) Using Customer Advance</span>
                          <span className="font-mono text-[11px] font-bold bg-warning-soft px-2 py-0.5 rounded-full">
                            {formatCurrency(advanceSalesTotal)}
                          </span>
                        </div>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          Paid using prepaid customer advance balances (deducted from customer ledger)
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <UIBadge variant="soft" intent="warning" className="text-[10px] py-0 px-2 font-mono">
                        {((advanceSalesTotal / (totalBillAmount || 1)) * 100).toFixed(1)}% of Sales
                      </UIBadge>
                    </div>
                  </div>
                )}

                {/* Returned Bills & Refunds Summary Notice if any */}
                {returnBills > 0 && (
                  <div className="bg-warning-soft border border-warning/25 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-warning text-warning-contrast flex items-center justify-center shrink-0 shadow-xs">
                        <ArrowLeftRight className="size-4 stroke-[2]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-warning flex items-center gap-1.5">
                          <span>{returnBills} Return Memo(s) in this Shift</span>
                          <span className="font-mono text-[11px] font-bold bg-warning-soft px-2 py-0.5 rounded-full text-error">
                            - {formatCurrency(returnAmount)}
                          </span>
                        </div>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          Stock replenished in inventory and refunds settled via cash drawer, advance wallet, or credit note
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono flex-wrap">
                      {returnCash > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-error/20 text-error">
                          Cash Refunded: -{formatCurrency(returnCash)}
                        </span>
                      )}
                      {returnAdvance > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-warning/20 text-warning">
                          Advance Credit: +{formatCurrency(returnAdvance)}
                        </span>
                      )}
                      {returnCredit > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-primary/20 text-primary">
                          Credit Note: -{formatCurrency(returnCredit)}
                        </span>
                      )}
                      {returnUpi > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-primary/20 text-primary">
                          UPI Refund: -{formatCurrency(returnUpi)}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* 5 Top KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {/* Total Bills */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <FileText className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {totalBills}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Active Bills {cancelledBills > 0 || returnBills > 0 ? `(${[cancelledBills > 0 && `${cancelledBills} cancl`, returnBills > 0 && `${returnBills} ret`].filter(Boolean).join(", ")})` : ""}
                      </div>
                    </div>
                  </div>

                  {/* Total Bill Amount */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <Banknote className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(totalBillAmount)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Total Bill Amount
                      </div>
                    </div>
                  </div>

                  {/* Bills Using Advance */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <Receipt className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {advanceBills} {advanceBills === 1 ? "Bill" : "Bills"}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        {formatCurrency(advanceSalesTotal)} advance used
                      </div>
                    </div>
                  </div>

                  {/* Total Discount */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <Tag className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(totalDiscount)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Total Discount
                      </div>
                    </div>
                  </div>

                  {/* Total GST */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
                      <Percent className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(totalGst)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Total GST
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Method Breakdown Card */}
                <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 pb-1 border-b border-border/60">
                    <CreditCard className="size-4 text-text" />
                    <h3 className="text-xs font-bold text-text">
                      Payment Method Breakdown
                    </h3>
                  </div>

                  <div className="overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-border/60 text-text-muted font-semibold text-[11px]">
                          <th className="py-2 px-3">Payment Method</th>
                          <th className="py-2 px-3 text-center">No. of Bills</th>
                          <th className="py-2 px-3 text-right">Amount</th>
                          <th className="py-2 px-3 w-48 text-left">Percentage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {paymentMethods.map((method) => {
                          const Icon = method.icon;
                          return (
                            <tr key={method.id} className="hover:bg-surface-alt/40 transition-colors">
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2">
                                  <div className={`size-6 rounded-md ${method.iconBg} ${method.textColor} flex items-center justify-center shrink-0`}>
                                    <Icon className="size-3.5" />
                                  </div>
                                  <div>
                                    <span className="font-semibold text-text">{method.label}</span>
                                    {method.id === "split" && method.bills > 0 && (
                                      <div className="text-[10px] text-primary font-medium">
                                        Multi-tender across Cash, UPI, Credit, Advance & Credit Note
                                      </div>
                                    )}
                                    {method.id === "creditNote" && method.bills > 0 && (
                                      <div className="text-[10px] text-primary font-medium">
                                        Redeemed against return credit notes
                                      </div>
                                    )}
                                    {method.id === "credit" && method.bills > 0 && (
                                      <div className="text-[10px] text-error font-medium">
                                        Billed on credit · Receivable
                                      </div>
                                    )}
                                    {method.id === "advance" && method.bills > 0 && (
                                      <div className="text-[10px] text-warning font-medium">
                                        Prepaid customer advance deduction
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-2.5 px-3 text-center font-mono font-medium text-text">
                                {method.bills}
                              </td>

                              <td className="py-2.5 px-3 text-right">
                                {method.id === "split" ? (
                                  <div>
                                    <div className="font-mono font-bold text-primary">
                                      {formatCurrency(method.amount)}
                                    </div>
                                    <div className="flex items-center justify-end gap-1.5 mt-0.5 text-[10px] flex-wrap">
                                      {method.splitCash > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-primary-soft text-primary font-semibold font-mono">
                                          Cash: {formatCurrency(method.splitCash)}
                                        </span>
                                      )}
                                      {method.splitUpi > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-info-soft text-info font-semibold font-mono">
                                          UPI: {formatCurrency(method.splitUpi)}
                                        </span>
                                      )}
                                      {method.splitCreditNote > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-primary-soft text-primary font-semibold font-mono">
                                          CN: {formatCurrency(method.splitCreditNote)}
                                        </span>
                                      )}
                                      {method.splitCredit > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-error-soft text-error font-semibold font-mono">
                                          Credit: {formatCurrency(method.splitCredit)}
                                        </span>
                                      )}
                                      {method.splitAdvance > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-warning-soft text-warning font-semibold font-mono">
                                          Adv: {formatCurrency(method.splitAdvance)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <div className="font-mono font-bold text-text">
                                      {formatCurrency(method.amount)}
                                    </div>
                                    {method.splitPortion > 0 && (
                                      <div className="text-[10px] text-text-muted font-normal mt-0.5">
                                        ({formatCurrency(method.splitPortion)} from Split)
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>

                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2.5">
                                  <span className="font-mono text-[11px] font-semibold text-text-muted w-10 text-right">
                                    {method.percentage}%
                                  </span>
                                  <div className="flex-1 bg-surface-alt rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${method.color}`}
                                      style={{ width: `${Math.min(100, Math.max(0, method.percentage))}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Split Combinations Breakdown Card */}
                {(splitBills > 0 || (Array.isArray(splitCombinations) && splitCombinations.length > 0)) && (
                  <div className="bg-surface rounded-xl border border-primary/30 p-4 space-y-3 shadow-xs animate-in fade-in">
                    <div className="flex items-center justify-between pb-1 border-b border-border/60">
                      <div className="flex items-center gap-2">
                        <Calculator className="size-4 text-primary" />
                        <div>
                          <h3 className="text-xs font-bold text-text">
                            Split Payment Combinations
                          </h3>
                          <p className="text-[11px] text-text-muted">
                            Breakdown of multi-tender bill combinations during this shift
                          </p>
                        </div>
                      </div>
                      <UIBadge variant="soft" color="purple" className="text-[10px] font-bold">
                        {splitBills} {splitBills === 1 ? "Split Bill" : "Split Bills"} · {formatCurrency(splitNet)}
                      </UIBadge>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                      {(splitCombinations && splitCombinations.length > 0 ? splitCombinations : [
                        { combination: "Cash + UPI", count: splitBills, totalAmount: splitNet }
                      ]).map((comb, cIdx) => (
                        <div
                          key={comb.combination || cIdx}
                          className="p-2.5 rounded-xl border border-border/70 bg-surface-alt/40 flex items-center justify-between gap-3 shadow-2xs"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-text truncate">
                              {comb.combination}
                            </div>
                            <div className="text-[10.5px] text-text-muted mt-0.5">
                              {comb.count} {comb.count === 1 ? "invoice" : "invoices"}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono font-bold text-xs text-primary block">
                              {formatCurrency(comb.totalAmount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dedicated UPI / QR Terminal & Bank Breakdown Card */}
                {(qrNet > 0 || upiBreakdown.length > 0) && (
                  <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between pb-1 border-b border-border/60">
                      <div className="flex items-center gap-2">
                        <QrCode className="size-4 text-primary" />
                        <div>
                          <h3 className="text-xs font-bold text-text">
                            UPI & QR Terminal Collections (Bank Breakdown)
                          </h3>
                          <p className="text-[11px] text-text-muted">
                            {isClosed
                              ? "Shift finalized — All amounts transferred and credited to respective bank accounts"
                              : "Shift active — Amounts held until shift lock, then credited to respective bank accounts"}
                          </p>
                        </div>
                      </div>
                      <UIBadge
                        variant="soft"
                        color={isClosed ? "success" : "warning"}
                        className="text-[10px] font-bold"
                      >
                        {isClosed ? "Transferred to Bank" : "Held in Shift"}
                      </UIBadge>
                    </div>

                    <div className="overflow-hidden">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-border/60 text-text-muted font-semibold text-[11px]">
                            <th className="py-2 px-3 text-center w-16">QR Code</th>
                            <th className="py-2 px-3">UPI ID / Terminal</th>
                            <th className="py-2 px-3">Destination Bank Account</th>
                            <th className="py-2 px-3 text-center">Bills Created</th>
                            <th className="py-2 px-3 text-right">Total Collected</th>
                            <th className="py-2 px-3 text-center">Transfer Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {(upiBreakdown.length > 0
                            ? upiBreakdown
                            : [
                                {
                                  paymentQrId: null,
                                  upiId: "UPI Direct",
                                  label: "Primary Counter QR",
                                  bankName: "Primary Bank Account",
                                  accountName: "Main Account",
                                  accountNumber: "",
                                  billCount: qrBills + (splitBills > 0 ? splitBills : 0),
                                  pureBillCount: qrBills,
                                  splitBillCount: splitBills,
                                  totalAmount: qrNet,
                                },
                              ]
                          ).map((item, idx) => {
                            const displayBillCount = Number(
                              item.billCount ||
                              ((item.pureBillCount || 0) + (item.splitBillCount || 0)) ||
                              (qrBills + (splitBills > 0 ? splitBills : 0)) ||
                              item.transactionCount ||
                              0
                            );
                            const displaySplitCount = Number(
                              item.splitBillCount !== undefined
                                ? item.splitBillCount
                                : (splitBills > 0 ? splitBills : 0)
                            );
                            const displayPureCount = Number(
                              item.pureBillCount !== undefined
                                ? item.pureBillCount
                                : Math.max(0, displayBillCount - displaySplitCount)
                            );
                            const qrSrc =
                              item.qrImageUrl ||
                              `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=4&data=${encodeURIComponent(
                                `upi://pay?pa=${item.upiId || "store@upi"}&pn=${encodeURIComponent(
                                  item.label || "Store"
                                )}&cu=INR`
                              )}`;

                            return (
                              <tr key={item.paymentQrId || idx} className="hover:bg-surface-alt/40 transition-colors">
                                <td className="py-2.5 px-3 text-center">
                                  <div
                                    className="inline-flex items-center justify-center size-9 rounded-lg bg-white p-1 border border-border shadow-2xs hover:shadow-sm hover:scale-105 transition-all cursor-pointer group"
                                    onClick={() => setViewingQrItem(item)}
                                    title="Click to view full UPI QR Code"
                                  >
                                    <img
                                      src={qrSrc}
                                      alt="UPI QR"
                                      className="size-full object-contain"
                                    />
                                  </div>
                                </td>

                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-2">
                                    <div className="size-7 rounded-md bg-primary-soft text-primary flex items-center justify-center shrink-0">
                                      <QrCode className="size-3.5" />
                                    </div>
                                    <div>
                                      <div className="font-semibold text-text">{item.label || item.upiId}</div>
                                      {item.upiId && item.label && item.label !== item.upiId && (
                                        <div className="text-[10px] text-text-muted font-mono">{item.upiId}</div>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-2">
                                    <Landmark className="size-3.5 text-text-muted shrink-0" />
                                    <div>
                                      <div className="font-medium text-text">{item.bankName || "Linked Bank"}</div>
                                      <div className="text-[10px] text-text-muted font-mono">
                                        {item.accountName} {item.accountNumber && `(${item.accountNumber})`}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-2.5 px-3 text-center">
                                  <div className="font-mono font-bold text-text text-xs">
                                    {displayBillCount} {displayBillCount === 1 ? "bill" : "bills"}
                                  </div>
                                  {displaySplitCount > 0 ? (
                                    <div className="text-[10px] text-text-muted mt-0.5 whitespace-nowrap">
                                      ({displayPureCount} UPI + {displaySplitCount} Split)
                                    </div>
                                  ) : (
                                    <div className="text-[10px] text-text-muted mt-0.5 whitespace-nowrap">
                                      ({displayPureCount || displayBillCount} UPI bills)
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 text-right font-mono font-bold text-text">
                                  {formatCurrency(item.totalAmount)}
                                </td>

                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isClosed
                                        ? "bg-primary-soft text-primary"
                                        : "bg-warning-soft text-warning"
                                    }`}
                                  >
                                    {isClosed ? "Transferred" : "Held"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ── Customer Advance & Credit Receipts 4-Stat Card & Audit Table ── */}
                <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between pb-1 border-b border-border/60">
                    <div className="flex items-center gap-2">
                      <Wallet className="size-4 text-primary" />
                      <div>
                        <h3 className="text-xs font-bold text-text">
                          Customer Counter Receipts (Advance &amp; Credit Settlements)
                        </h3>
                        <p className="text-[11px] text-text-muted">
                          Advance prepayments received and credit dues collected at this shift counter
                        </p>
                      </div>
                    </div>
                    <UIBadge variant="soft" color="success" className="text-[10px] font-bold">
                      Drawer Cash: +{formatCurrency(advanceCashTotal + creditCashTotal)}
                    </UIBadge>
                  </div>

                  {/* 4 Mini Stat Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-lg border border-primary/20 bg-primary-soft">
                      <div className="text-[10px] uppercase font-bold text-primary">
                        Advance Cash
                      </div>
                      <div className="text-sm font-bold font-mono text-text mt-0.5">
                        {formatCurrency(advanceCashTotal)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        {advanceCashCount} {advanceCashCount === 1 ? "receipt" : "receipts"} (in Drawer)
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg border border-primary/20 bg-primary-soft">
                      <div className="text-[10px] uppercase font-bold text-primary">
                        Advance UPI
                      </div>
                      <div className="text-sm font-bold font-mono text-text mt-0.5">
                        {formatCurrency(advanceUpiTotal)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        {advanceUpiCount} {advanceUpiCount === 1 ? "receipt" : "receipts"} (Bank QR)
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg border border-primary/20 bg-primary-soft">
                      <div className="text-[10px] uppercase font-bold text-primary">
                        Credit Settled Cash
                      </div>
                      <div className="text-sm font-bold font-mono text-text mt-0.5">
                        {formatCurrency(creditCashTotal)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        {creditCashCount} {creditCashCount === 1 ? "bill" : "bills"} (in Drawer)
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg border border-primary/20 bg-primary-soft">
                      <div className="text-[10px] uppercase font-bold text-primary">
                        Credit Settled UPI
                      </div>
                      <div className="text-sm font-bold font-mono text-text mt-0.5">
                        {formatCurrency(creditUpiTotal)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        {creditUpiCount} {creditUpiCount === 1 ? "bill" : "bills"} (Bank QR)
                      </div>
                    </div>
                  </div>

                  {/* Advance & Credit UPI Breakdown Table if any */}
                  {advanceCreditUpiBreakdown.length > 0 && (
                    <div className="pt-2">
                      <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-2">
                        Bank Allocation Breakdown for Customer Advance &amp; Credit UPI
                      </div>
                      <div className="overflow-hidden rounded-lg border border-border/60">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-surface-alt/60 text-text-muted font-semibold text-[11px]">
                              <th className="py-2 px-3">UPI ID / QR</th>
                              <th className="py-2 px-3">Destination Bank</th>
                              <th className="py-2 px-3 text-center">Receipts</th>
                              <th className="py-2 px-3 text-right">Amount</th>
                              <th className="py-2 px-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40">
                            {advanceCreditUpiBreakdown.map((item, idx) => (
                              <tr key={item.paymentQrId || idx} className="hover:bg-surface-alt/30 transition-colors">
                                <td className="py-2 px-3">
                                  <div className="font-semibold text-text">{item.label || item.upiId}</div>
                                  <div className="text-[10px] font-mono text-text-muted">{item.upiId}</div>
                                </td>
                                <td className="py-2 px-3">
                                  <div className="text-text font-medium">{item.bankName || "Bank Account"}</div>
                                  {item.accountNumber && (
                                    <div className="text-[10px] font-mono text-text-muted">{item.accountNumber}</div>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-center font-mono">
                                  {item.transactionCount || 1}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-text">
                                  {formatCurrency(item.totalAmount)}
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isClosed
                                        ? "bg-primary-soft text-primary"
                                        : "bg-warning-soft text-warning"
                                    }`}
                                  >
                                    {isClosed ? "Transferred" : "Held in Shift"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* ── Returned Bills & Refunds Breakdown Section ── */}
                <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between pb-1 border-b border-border/60">
                    <div className="flex items-center gap-2">
                      <ArrowLeftRight className="size-4 text-warning" />
                      <div>
                        <h3 className="text-xs font-bold text-text">
                          Returned Bills &amp; Refunds Breakdown
                        </h3>
                        <p className="text-[11px] text-text-muted">
                          Detailed audit log of all sales return memos, customer advance conversions, and refunds in this shift
                        </p>
                      </div>
                    </div>
                    <UIBadge
                      variant="soft"
                      color={returnBills > 0 ? "warning" : "neutral"}
                      className="text-[10px] font-bold"
                    >
                      {returnBills > 0
                        ? `${returnBills} Returned · -${formatCurrency(returnAmount)}`
                        : "0 Returned"}
                    </UIBadge>
                  </div>

                  {/* 4 Mini Stat Cards */}
                  {returnBills > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="p-2.5 rounded-lg border border-error/20 bg-error-soft">
                        <div className="text-[10px] uppercase font-bold text-error">
                          Cash Refunded
                        </div>
                        <div className="text-sm font-bold font-mono text-error mt-0.5">
                          -{formatCurrency(returnCash)}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5">
                          {returnBreakdown?.cash?.count ?? (returnCash > 0 ? 1 : 0)} bills (from Drawer)
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg border border-warning/20 bg-warning-soft">
                        <div className="text-[10px] uppercase font-bold text-warning">
                          Advance Credit
                        </div>
                        <div className="text-sm font-bold font-mono text-warning mt-0.5">
                          +{formatCurrency(returnAdvance)}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5">
                          {returnBreakdown?.advance?.count ?? (returnAdvance > 0 ? 1 : 0)} bills (Customer Wallet)
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg border border-primary/20 bg-primary-soft">
                        <div className="text-[10px] uppercase font-bold text-primary">
                          Credit Note Issued
                        </div>
                        <div className="text-sm font-bold font-mono text-primary mt-0.5">
                          -{formatCurrency(returnCredit)}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5">
                          {returnBreakdown?.credit?.count ?? (returnCredit > 0 ? 1 : 0)} bills (Receivable Adj)
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg border border-primary/20 bg-primary-soft">
                        <div className="text-[10px] uppercase font-bold text-primary">
                          UPI / Split Refund
                        </div>
                        <div className="text-sm font-bold font-mono text-primary mt-0.5">
                          -{formatCurrency(returnUpi + returnSplit)}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5">
                          {(returnBreakdown?.upi?.count || 0) + (returnBreakdown?.split?.count || 0)} bills
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Audit Table */}
                  {returnInvoices.length > 0 ? (
                    <div className="overflow-hidden">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-border/60 text-text-muted font-semibold text-[11px]">
                            <th className="py-2 px-3">Return Memo No</th>
                            <th className="py-2 px-3">Original Invoice</th>
                            <th className="py-2 px-3">Date &amp; Time</th>
                            <th className="py-2 px-3">Customer</th>
                            <th className="py-2 px-3">Refund Settlement</th>
                            <th className="py-2 px-3 text-center">Items</th>
                            <th className="py-2 px-3 text-right">Refund Amount</th>
                            <th className="py-2 px-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {returnInvoices.map((inv, idx) => {
                            const isExpanded = expandedReturnId === (inv.invoiceId || inv.invoiceNo || idx);
                            const retType = String(inv.returnType || "").toLowerCase();
                            const pMethod = String(inv.paymentMethod || "").toUpperCase();
                            const isAdvance = retType === "advance_credit" || pMethod.includes("ADVANCE");
                            const isCredit = retType === "credit_note" || pMethod.includes("CREDIT");
                            const isSplit = pMethod.includes("SPLIT");

                            return (
                              <React.Fragment key={inv.invoiceId || inv.invoiceNo || idx}>
                                <tr
                                  onClick={() =>
                                    setExpandedReturnId(isExpanded ? null : (inv.invoiceId || inv.invoiceNo || idx))
                                  }
                                  className="hover:bg-warning-soft transition-colors cursor-pointer group"
                                >
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-warning">
                                        {inv.invoiceNo}
                                      </span>
                                      {inv.items?.length > 0 && (
                                        <span className="text-[10px] text-text-muted group-hover:text-warning transition-colors">
                                          {isExpanded ? "▲" : "▼"}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-text-muted">
                                    {inv.originalInvoiceNo || "—"}
                                  </td>
                                  <td className="py-2.5 px-3 text-text-muted font-mono text-[11px]">
                                    {formatShortDate(inv.returnedAt)} {formatTimeOnly(inv.returnedAt)}
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-text">
                                    <div>{inv.customerName || "Walk-in Customer"}</div>
                                    {inv.customerPhone && (
                                      <div className="text-[10px] font-mono text-text-muted">{inv.customerPhone}</div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {isAdvance ? (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning-soft text-warning">
                                        Advance Credit
                                      </span>
                                    ) : isCredit ? (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-soft text-primary">
                                        Credit Note
                                      </span>
                                    ) : isSplit ? (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-soft text-primary">
                                        Split Refund
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-error-soft text-error">
                                        Cash Refund
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono">
                                    <span className="px-1.5 py-0.5 rounded bg-surface-alt text-text text-[11px] font-semibold">
                                      {inv.itemsCount || inv.items?.length || 0}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold text-error">
                                    -{formatCurrency(inv.grandTotal)}
                                  </td>
                                  <td className="py-2.5 px-3 text-center">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning-soft text-warning">
                                      Returned
                                    </span>
                                  </td>
                                </tr>
                                {isExpanded && inv.items?.length > 0 && (
                                  <tr className="bg-surface-alt/40">
                                    <td colSpan={8} className="py-2.5 px-4">
                                      <div className="space-y-1.5 text-[11px]">
                                        <div className="font-semibold text-text-muted text-[10px] uppercase tracking-wider">
                                          Returned Items Detail
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                          {inv.items.map((item, itemIdx) => (
                                            <div
                                              key={itemIdx}
                                              className="flex items-center justify-between p-2 rounded-lg bg-surface border border-border/60"
                                            >
                                              <div>
                                                <div className="font-medium text-text">{item.itemName || "Product"}</div>
                                                <div className="text-[10px] font-mono text-text-muted">
                                                  Batch: {item.batchNumber || "—"} · Qty: {item.quantity}
                                                </div>
                                              </div>
                                              <div className="text-right font-mono font-semibold text-error">
                                                -{formatCurrency(item.total || item.price * item.quantity)}
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-text-muted text-xs">
                      <CheckCircle2 className="size-6 text-primary mx-auto mb-1 opacity-70" />
                      No bills were returned during this shift session.
                    </div>
                  )}
                </div>

                {/* ── Cancelled Bills Breakdown Table ── */}
                <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between pb-1 border-b border-border/60">
                    <div className="flex items-center gap-2">
                      <Ban className="size-4 text-error" />
                      <div>
                        <h3 className="text-xs font-bold text-text">
                          Cancelled Bills Breakdown
                        </h3>
                        <p className="text-[11px] text-text-muted">
                          Detailed audit log of all bills cancelled in this shift session
                        </p>
                      </div>
                    </div>
                    <UIBadge
                      variant="soft"
                      color={cancelledBills > 0 ? "error" : "neutral"}
                      className="text-[10px] font-bold"
                    >
                      {cancelledBills > 0 ? `${cancelledBills} Cancelled · ${formatCurrency(cancelledAmount)}` : "0 Cancelled"}
                    </UIBadge>
                  </div>

                  {cancelledInvoices.length > 0 ? (
                    <div className="overflow-hidden">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-border/60 text-text-muted font-semibold text-[11px]">
                            <th className="py-2 px-3">Invoice No</th>
                            <th className="py-2 px-3">Cancelled At</th>
                            <th className="py-2 px-3">Customer</th>
                            <th className="py-2 px-3">Payment Method</th>
                            <th className="py-2 px-3 text-right">Bill Amount</th>
                            <th className="py-2 px-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {cancelledInvoices.map((inv, idx) => {
                            const isSplit = inv.paymentMethod === "Split";
                            return (
                              <tr key={inv.invoiceId || inv.invoiceNo || idx} className="hover:bg-error-soft transition-colors">
                                <td className="py-2.5 px-3">
                                  <span className="font-mono font-bold text-error">
                                    {inv.invoiceNo}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-text-muted font-mono text-[11px]">
                                  {formatShortDate(inv.cancelledAt)} {formatTimeOnly(inv.cancelledAt)}
                                </td>
                                <td className="py-2.5 px-3 font-medium text-text">
                                  {inv.customerName || "Walk-in Customer"}
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex flex-col gap-0.5">
                                    <span className="font-semibold text-text">
                                      {inv.paymentMethod || "Cash"}
                                    </span>
                                    {isSplit && Array.isArray(inv.payments) && inv.payments.length > 0 && (
                                      <span className="text-[10px] text-text-muted font-mono">
                                        {inv.payments.map((p) => `${p.paymentType || p.mode}: ₹${p.amount}`).join(" + ")}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-error">
                                  <span className="line-through text-text-muted mr-1.5 text-[10px]">
                                    {formatCurrency(inv.grandTotal)}
                                  </span>
                                  {formatCurrency(inv.grandTotal)}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-error-soft text-error">
                                    Cancelled
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-text-muted text-xs">
                      <CheckCircle2 className="size-6 text-primary mx-auto mb-1 opacity-70" />
                      No bills were cancelled during this shift session.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ═════════ TAB 3: CASH DRAWER ═════════ */}
            {activeTab === "drawer" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                {/* Left Table: Opening Denominations */}
                <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 pb-1 border-b border-border/60">
                    <div className="size-5 rounded-full bg-primary text-primary-contrast flex items-center justify-center shrink-0 text-[10px]">
                      <Banknote className="size-3" />
                    </div>
                    <h3 className="text-xs font-bold text-text">
                      Opening Denominations (From Drawer)
                    </h3>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-border/60">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-surface-alt/70 border-b border-border/60 text-text font-semibold text-[11px]">
                          <th className="py-1.5 px-3">Denomination</th>
                          <th className="py-1.5 px-3 text-center">Count</th>
                          <th className="py-1.5 px-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {DENOMINATIONS.map((note) => {
                          const item = openingDenominations.find(
                            (d) => Number(d.denomination) === note
                          );
                          const count = Number(item?.count ?? item?.quantity) || 0;
                          const amount = count * note;

                          return (
                            <tr key={note} className="hover:bg-surface-alt/30 transition-colors">
                              <td className="py-1.5 px-3 font-mono font-bold text-text">
                                ₹ {note}
                              </td>
                              <td className="py-1.5 px-3 text-center font-mono text-text-muted">
                                {count}
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono font-semibold text-text">
                                {formatCurrency(amount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Total Opening Float Card */}
                  <div className="bg-primary-soft border border-primary/20 rounded-xl p-2.5 px-3.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-text">
                      Total Opening Float
                    </span>
                    <span className="text-sm font-bold text-primary font-mono tabular-nums">
                      {formatCurrency(openingFloat)}
                    </span>
                  </div>
                </div>

                {/* Right Table: Closing Denominations */}
                <div className="bg-surface rounded-xl border border-border/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 pb-1 border-b border-border/60">
                    <div className="size-5 rounded-full bg-primary text-primary-contrast flex items-center justify-center shrink-0 text-[10px]">
                      <Banknote className="size-3" />
                    </div>
                    <h3 className="text-xs font-bold text-text">
                      Closing Denominations (Counted)
                    </h3>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-border/60">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-surface-alt/70 border-b border-border/60 text-text font-semibold text-[11px]">
                          <th className="py-1.5 px-3">Denomination</th>
                          <th className="py-1.5 px-3 text-center">Count</th>
                          <th className="py-1.5 px-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {DENOMINATIONS.map((note) => {
                          const item = closingDenominations.find(
                            (d) => Number(d.denomination) === note
                          );
                          const count = Number(item?.count ?? item?.quantity) || 0;
                          const amount = count * note;

                          return (
                            <tr key={note} className="hover:bg-surface-alt/30 transition-colors">
                              <td className="py-1.5 px-3 font-mono font-bold text-text">
                                ₹ {note}
                              </td>
                              <td className="py-1.5 px-3 text-center font-mono text-text-muted">
                                {isClosed ? count : "—"}
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono font-semibold text-text">
                                {isClosed ? formatCurrency(amount) : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Total Closing Cash Card */}
                  <div className="bg-info-soft border border-info/20 rounded-xl p-2.5 px-3.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-text">
                      Total Closing Cash
                    </span>
                    <span className="text-sm font-bold text-primary font-mono tabular-nums">
                      {isClosed ? formatCurrency(actualClosingCash) : "Pending Close"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* ═════════ TAB 4: FUND MOVEMENTS ═════════ */}
            {activeTab === "funds" && (
              <div className="space-y-4">
                {/* 3 Top KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Total Deposits */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <Inbox className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(totalDeposits)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Total Deposits · {depositCount} Transactions
                      </div>
                    </div>
                  </div>

                  {/* Total Withdrawals */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
                      <Upload className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(totalWithdrawals)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Total Withdrawals · {withdrawalCount} Transactions
                      </div>
                    </div>
                  </div>

                  {/* Net Movement */}
                  <div className="bg-surface rounded-xl border border-border/80 p-3 shadow-xs flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <ArrowLeftRight className="size-4 stroke-[1.8]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-text font-mono">
                        {formatCurrency(netMovement)}
                      </div>
                      <div className="text-[10px] text-text-muted mt-0.5">
                        Net Movement · Deposits - Withdrawals
                      </div>
                    </div>
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFundFilter("all")}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      fundFilter === "all"
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-surface-alt text-text-muted hover:text-text border border-border"
                    }`}
                  >
                    All ({fundMovements.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setFundFilter("deposits")}
                    className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      fundFilter === "deposits"
                        ? "bg-primary text-primary-contrast shadow-xs"
                        : "bg-surface-alt text-text-muted hover:text-text border border-border"
                    }`}
                  >
                    <span className="size-1.5 rounded-full bg-primary" />
                    Deposits ({depositCount})
                  </button>

                  <button
                    type="button"
                    onClick={() => setFundFilter("withdrawals")}
                    className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      fundFilter === "withdrawals"
                        ? "bg-warning text-warning-contrast shadow-xs"
                        : "bg-surface-alt text-text-muted hover:text-text border border-border"
                    }`}
                  >
                    <span className="size-1.5 rounded-full bg-warning" />
                    Withdrawals ({withdrawalCount})
                  </button>

                  <button
                    type="button"
                    onClick={() => setFundFilter("cash_slips")}
                    className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      fundFilter === "cash_slips"
                        ? "bg-primary text-primary-contrast shadow-xs"
                        : "bg-surface-alt text-text-muted hover:text-text border border-border"
                    }`}
                  >
                    <span className="size-1.5 rounded-full bg-primary" />
                    Cash Slips In ({cashSlipInCount})
                  </button>
                </div>

                {/* Transactions Table */}
                <div className="bg-surface rounded-xl border border-border/80 overflow-hidden shadow-xs">
                  {filteredFundMovements.length === 0 ? (
                    <div className="py-12 text-center text-text-muted text-xs">
                      No fund transfers or movements recorded for this filter.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-surface-alt/70 border-b border-border/60 text-text-muted font-semibold text-[11px]">
                          <th className="py-2.5 px-3 w-8 text-center">#</th>
                          <th className="py-2.5 px-3">Date & Time</th>
                          <th className="py-2.5 px-3">Type</th>
                          <th className="py-2.5 px-3">Reference No.</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3">Created By</th>
                          <th className="py-2.5 px-3">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {filteredFundMovements.map((item, index) => {
                          const isDep = item.type === "Deposit" || item.type === "Cash Slip In";
                          const creatorInitials = getInitials(item.createdBy);

                          return (
                            <tr key={item.id} className="hover:bg-surface-alt/30 transition-colors">
                              <td className="py-2.5 px-3 text-center text-text-muted font-mono text-[11px]">
                                {index + 1}
                              </td>

                              <td className="py-2.5 px-3">
                                <div className="text-text font-medium leading-tight">
                                  {formatShortDate(item.date)}
                                </div>
                                <div className="text-text-muted text-[10px] mt-0.5">
                                  {formatTimeOnly(item.date)}
                                </div>
                              </td>

                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isDep
                                      ? "bg-primary-soft text-primary"
                                      : "bg-error-soft text-error"
                                  }`}
                                >
                                  {item.type}
                                </span>
                              </td>

                              <td className="py-2.5 px-3 font-mono font-semibold text-text text-[11px]">
                                {item.refNo}
                              </td>

                              <td className="py-2.5 px-3 text-right font-mono font-bold text-text">
                                {formatCurrency(item.amount)}
                              </td>

                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1.5">
                                  <div className="size-5 rounded-full bg-primary-soft text-primary font-bold text-[9px] flex items-center justify-center shrink-0">
                                    {creatorInitials}
                                  </div>
                                  <span className="font-medium text-text truncate max-w-[120px]">
                                    {item.createdBy}
                                  </span>
                                </div>
                              </td>

                              <td className="py-2.5 px-3 text-text-muted text-[11px] truncate max-w-[180px]">
                                {item.notes}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── 5. Dialog Footer (Fixed, shrink-0) ── */}
      <div className="px-6 py-3 border-t border-border/60 bg-surface flex items-center justify-end shrink-0">
        <UIButton
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="h-9 px-5 text-xs font-semibold"
        >
          Close
        </UIButton>
      </div>
    </UIModal>

    {/* ── 6. QR Code Preview Modal ── */}
    {viewingQrItem && (
      <UIModal
        isOpen={Boolean(viewingQrItem)}
        onClose={() => setViewingQrItem(null)}
        showCloseButton={true}
        className="w-[360px] max-w-[92vw] rounded-2xl border border-border bg-surface shadow-2xl p-5 select-none"
      >
        <div className="flex flex-col items-center text-center space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <QrCode className="size-4.5" />
            </div>
            <div className="text-left min-w-0">
              <h3 className="text-sm font-bold text-text truncate">
                {viewingQrItem.label || "UPI Terminal QR"}
              </h3>
              <p className="text-[11px] text-text-muted truncate">
                {viewingQrItem.bankName || "Destination Bank"}
              </p>
            </div>
          </div>

          {/* QR Code Card */}
          <div className="size-52 bg-white rounded-2xl p-3 border border-border shadow-md flex items-center justify-center">
            <img
              src={
                viewingQrItem.qrImageUrl ||
                `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(
                  `upi://pay?pa=${viewingQrItem.upiId || "store@upi"}&pn=${encodeURIComponent(
                    viewingQrItem.label || "Store"
                  )}&cu=INR`
                )}`
              }
              alt="UPI QR Code"
              className="size-full object-contain"
            />
          </div>

          {/* UPI ID + 1-Click Copy */}
          <div className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-surface-alt border border-border text-xs">
            <span className="font-mono font-semibold text-text truncate">
              {viewingQrItem.upiId || "—"}
            </span>
            <button
              type="button"
              onClick={() => {
                if (viewingQrItem.upiId) {
                  navigator.clipboard.writeText(viewingQrItem.upiId);
                  setCopiedUpi(true);
                  setTimeout(() => setCopiedUpi(false), 2000);
                }
              }}
              className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline ml-2 cursor-pointer shrink-0"
            >
              {copiedUpi ? (
                <>
                  <Check className="size-3.5 text-primary" />
                  <span className="text-primary">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {viewingQrItem.accountName && (
            <div className="text-[11px] text-text-muted">
              Crediting to: <strong className="text-text">{viewingQrItem.accountName}</strong>{" "}
              {viewingQrItem.accountNumber && `(${viewingQrItem.accountNumber})`}
            </div>
          )}
        </div>
      </UIModal>
    )}
  </>
  );
};

export default ViewShiftDialog;
