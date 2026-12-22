import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  Printer,
  AlertCircle,
  CreditCard,
  Trash2,
  Tag,
  ShieldCheck,
  Edit2,
  Banknote,
  QrCode,
  ArrowLeftRight,
  Receipt,
  Stethoscope,
  Lock,
  Unlock,
  Check,
  Copy,
  Landmark,
  RotateCcw,
  Wallet,
  Package,
  Truck,
  Scale,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
  UITabs,
  UIKeyValueList,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UIScrollableTableCard,
} from "@/components/ui";
import { PermissionGate } from "@/components/common/PermissionGate";
import useBranch from "@/features/branch/hooks/useBranch";
import shiftService from "@/features/operations/shifts/services/shiftService";
import invoiceService from "@/features/sales/services/invoiceService";
import { OrderInvoiceModal } from "@/features/sales/components";
import CancelInvoiceRefundModal from "./CancelInvoiceRefundModal";
import { cn } from "@/lib/utils";
import {
  formatCurrency,
  formatISTDate,
  formatISTTime,
  formatISTTransactionTime,
  formatISTDateTime,
} from "@/utils";

const DENOM_CONFIG = {
  500: { label: "₹500", color: "text-primary bg-primary-soft border-primary/20" },
  200: { label: "₹200", color: "text-primary bg-primary-soft border-primary/20" },
  100: { label: "₹100", color: "text-primary bg-primary-soft border-primary/20" },
  50: { label: "₹50", color: "text-primary bg-primary-soft border-primary/20" },
  20: { label: "₹20", color: "text-warning bg-warning-soft border-warning/20" },
  10: { label: "₹10", color: "text-warning bg-warning-soft border-warning/20" },
  5: { label: "₹5", color: "text-error bg-error-soft border-error/20" },
  2: { label: "₹2", color: "text-text-muted bg-surface-alt border-border" },
  1: { label: "₹1", color: "text-text-muted bg-surface-alt border-border" },
};

const getInitials = (name = "") => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatAddress = (addr) => {
  if (!addr) return "—";
  if (typeof addr === "string") return addr.trim() || "—";
  const parts = [
    addr.addressLine1 || addr.street || addr.line1,
    addr.addressLine2 || addr.line2,
    addr.city,
    addr.district,
    addr.state,
    addr.pincode,
  ]
    .map((v) => (v ? String(v).trim() : ""))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
};

const formatActor = (actor, fallbackName, fallbackEmail) => {
  if (actor && typeof actor === "object") {
    return actor.fullName || actor.name || actor.email || fallbackName || fallbackEmail || "—";
  }
  return fallbackName || fallbackEmail || "—";
};

const normalizeDenominations = (denoms) => {
  if (!denoms) return [];
  if (Array.isArray(denoms)) {
    return denoms
      .map((d) => {
        const note = Number(d.denomination || d.note || d.val || 0);
        const count = Number(d.quantity || d.count || d.qty || 0);
        return { note, count, total: note * count };
      })
      .filter((d) => d.note > 0 && d.count > 0);
  }
  if (typeof denoms === "object") {
    return Object.entries(denoms)
      .map(([k, v]) => {
        const note = Number(k);
        const count = Number(v);
        return { note, count, total: note * count };
      })
      .filter((d) => d.note > 0 && d.count > 0);
  }
  return [];
};

const resolveUpiAccount = (sourceObj) => {
  if (!sourceObj) return null;
  const qr =
    sourceObj.paymentQr ||
    (typeof sourceObj.paymentQrId === "object" ? sourceObj.paymentQrId : null);

  const bankName =
    qr?.bankName ||
    qr?.bankAccountId?.bankMasterId?.bankName ||
    qr?.bankAccountId?.accountName ||
    sourceObj.bankName ||
    "";

  const label = qr?.label || sourceObj.label || "";
  const upiId = qr?.upiId || sourceObj.upiId || "";
  const provider = qr?.provider || sourceObj.provider || "";

  const mainTitle =
    bankName && label && !label.toLowerCase().includes(bankName.toLowerCase())
      ? `${bankName} (${label})`
      : bankName || label || provider || "UPI Linked Account";

  return {
    bankName,
    label,
    upiId,
    provider,
    mainTitle,
  };
};

// Global in-memory cache for shift statuses across invoice dialog opens
const shiftStatusCache = new Map();

const STATUS_BADGE_MAP = {
  Paid: { color: "success", label: "Paid" },
  Pending: { color: "warning", label: "Pending" },
  Overdue: { color: "error", label: "Overdue" },
  Cancelled: { color: "error", label: "Cancelled" },
};

const BillingInvoiceDetailsContent = ({
  invoice: propInvoice,
  onClose,
  onCancelInvoice,
  isCancelling,
  showConfirmCancel,
  isPrintModalOpen,
  onOpenConfirmCancel,
  onCloseConfirmCancel,
  onOpenPrintModal,
  onClosePrintModal,
  onConfirmCancel,
}) => {
  const navigate = useNavigate();
  const reduxActiveShift = useSelector((state) => state.shift?.activeShift);
  const { currentBranch } = useBranch();

  const [activeTab, setActiveTab] = useState("items");
  const [copiedKey, setCopiedKey] = useState("");
  const [hydratedState, setHydratedState] = useState({ forId: null, data: null });
  const [shiftFetchState, setShiftFetchState] = useState({ forId: null, data: null });

  const lookupId = propInvoice?._id || propInvoice?.id || propInvoice?.invoiceNo || null;

  // Background fetch complete backend SalesInvoice doc (doctor, GST/PAN, returns, credit tx, audit)
  useEffect(() => {
    if (!lookupId) return;
    let isSubscribed = true;

    invoiceService
      .getInvoiceById(lookupId)
      .then((res) => {
        if (!isSubscribed) return;
        const fullDoc = res?.data?.data || res?.data || null;
        if (fullDoc) {
          setHydratedState({ forId: lookupId, data: fullDoc });
        }
      })
      .catch(() => {
        // Keep passed prop summary cleanly if fetch fails
      });

    return () => {
      isSubscribed = false;
    };
  }, [lookupId]);

  const doc = useMemo(() => {
    if (!propInvoice) return null;
    const hydrated =
      hydratedState.forId === lookupId && hydratedState.data ? hydratedState.data : null;
    if (!hydrated) return propInvoice;
    return {
      ...propInvoice,
      ...hydrated,
      // Respect optimistic immediate Cancelled state when user cancels inside dialog
      status: propInvoice.status === "Cancelled" ? "Cancelled" : hydrated.status || propInvoice.status,
      id: hydrated._id || propInvoice.id || propInvoice._id,
      _id: hydrated._id || propInvoice._id || propInvoice.id,
      amount: hydrated.grandTotal ?? propInvoice.amount ?? propInvoice.grandTotal ?? 0,
    };
  }, [propInvoice, hydratedState, lookupId]);

  const invShiftObj =
    doc?.shiftId && typeof doc.shiftId === "object"
      ? doc.shiftId
      : doc?.shift && typeof doc.shift === "object"
        ? doc.shift
        : null;
  const invShiftId = invShiftObj?._id || doc?.shiftId || doc?.shift?._id || null;

  const immediateShiftStatus = useMemo(() => {
    if (!doc) return null;
    if (invShiftObj?.status) return invShiftObj.status;
    if (doc.shiftStatus) return doc.shiftStatus;
    if (invShiftId && shiftStatusCache.has(String(invShiftId))) {
      return shiftStatusCache.get(String(invShiftId)).status;
    }
    if (reduxActiveShift && invShiftId) {
      if (String(invShiftId) === String(reduxActiveShift._id)) {
        return reduxActiveShift.status || "open";
      }
      if (reduxActiveShift._id) {
        return "closed";
      }
    }
    return null;
  }, [doc, invShiftObj, invShiftId, reduxActiveShift]);

  useEffect(() => {
    if (!invShiftId) return;
    if (immediateShiftStatus) {
      shiftStatusCache.set(String(invShiftId), {
        status: immediateShiftStatus,
        _id: invShiftId,
      });
      return;
    }
    if (shiftStatusCache.has(String(invShiftId))) return;

    let isSubscribed = true;
    shiftService
      .getShiftById(invShiftId)
      .then((res) => {
        if (!isSubscribed) return;
        const s = res.data?.data;
        const entry = s
          ? { ...s, status: s.status || "closed", _id: invShiftId }
          : { status: "closed", _id: invShiftId };
        shiftStatusCache.set(String(invShiftId), entry);
        setShiftFetchState({ forId: String(invShiftId), data: entry });
      })
      .catch(() => {
        if (!isSubscribed) return;
        const fallback = { status: "closed", _id: invShiftId };
        shiftStatusCache.set(String(invShiftId), fallback);
        setShiftFetchState({ forId: String(invShiftId), data: fallback });
      });

    return () => {
      isSubscribed = false;
    };
  }, [invShiftId, immediateShiftStatus]);

  const resolvedShiftStatus =
    (invShiftId && shiftFetchState.forId === String(invShiftId) && shiftFetchState.data?.status) ||
    immediateShiftStatus ||
    null;
  const isShiftOpen = resolvedShiftStatus === "open";
  const canEditOrCancel = Boolean(doc && doc.status !== "Cancelled" && isShiftOpen);

  // Normalized entities from backend populated objects + fallback snapshots
  const customerObj =
    doc?.customerId && typeof doc.customerId === "object"
      ? doc.customerId
      : doc?.customerObj || null;
  const customerName =
    customerObj?.name || doc?.customerName || doc?.customer || "Walk-in Retail Customer";
  const customerPhone =
    customerObj?.mobile ||
    customerObj?.phone ||
    customerObj?.alternateMobile ||
    doc?.customerPhone ||
    (doc?.phone && doc.phone !== "—" ? doc.phone : "") ||
    "—";

  const branchObj =
    doc?.branchId && typeof doc.branchId === "object" ? doc.branchId : doc?.branch || null;
  const branchName = branchObj?.name || doc?.branchName || currentBranch?.name || "Main Branch";
  const companyObj = doc?.companyId && typeof doc.companyId === "object" ? doc.companyId : null;
  const doctorObj =
    doc?.doctorId && typeof doc.doctorId === "object" ? doc.doctorId : doc?.doctorObj || null;
  const doctorDisplayName = doctorObj?.name || doc?.doctor || doc?.doctorName || null;
  const businessDayObj =
    doc?.businessDayId && typeof doc.businessDayId === "object" ? doc.businessDayId : null;
  const creditTxObj =
    doc?.creditTransactionId && typeof doc.creditTransactionId === "object"
      ? doc.creditTransactionId
      : null;
  const destCompanyObj =
    doc?.destinationCompanyId && typeof doc.destinationCompanyId === "object"
      ? doc.destinationCompanyId
      : null;

  // Payment & denomination parser
  const paymentBreakdown = useMemo(() => {
    if (!doc) {
      return {
        isB2B: false,
        items: [],
        cashTotal: 0,
        upiTotal: 0,
        creditNoteTotal: 0,
        advanceTotal: 0,
        creditTotal: 0,
        cardTotal: 0,
        otherTotal: 0,
        cashDenoms: [],
        returnedDenoms: [],
        customerChangeDenoms: [],
        upiDetails: [],
        creditNoteAllocations: [],
        isSplit: false,
        cashTendered: 0,
        changeDue: 0,
        paymentMethodUpper: "",
      };
    }

    const isB2B = doc.billingMode === "B2B";
    const items = Array.isArray(doc.items) ? doc.items : [];
    const paymentMethodUpper = String(doc.paymentMode || doc.paymentMethod || "")
      .trim()
      .toUpperCase();
    const rawPayments = Array.isArray(doc.payments) ? doc.payments : [];
    const billGrand = Number(doc.grandTotal ?? doc.amount ?? 0);

    let cashTotal = 0;
    let upiTotal = 0;
    let creditNoteTotal = Number(doc.creditNoteTotal || 0);
    let advanceTotal = 0;
    let creditTotal = 0;
    let cardTotal = 0;
    let otherTotal = 0;
    let cashDenoms = normalizeDenominations(doc.denominations);
    let returnedDenoms = normalizeDenominations(doc.returnedDenominations);
    const customerChangeDenoms = normalizeDenominations(doc.customerChangeDenominations);
    const upiDetails = [];
    let creditNoteAllocations = Array.isArray(doc.creditNoteAllocations)
      ? doc.creditNoteAllocations
      : [];

    const invoiceQrAccount = resolveUpiAccount(doc);

    if (rawPayments.length > 0) {
      for (const p of rawPayments) {
        const type = String(p.paymentType || p.paymentMode || p.type || "")
          .toUpperCase()
          .replace(/[\s_-]/g, "");
        const amt = Number(p.amount || 0);
        if (type.includes("UPI") || type.includes("QR")) {
          upiTotal += amt;
          const pQrAccount = resolveUpiAccount(p) || invoiceQrAccount;
          upiDetails.push({
            amount: amt,
            ref: p.txnRefNo || p.referenceNo || p.transactionId || null,
            account: pQrAccount,
          });
        } else if (type.includes("CASH")) {
          cashTotal += amt;
          if (p.denominations?.length > 0 && cashDenoms.length === 0) {
            cashDenoms = normalizeDenominations(p.denominations);
          }
          if (p.returnedDenominations?.length > 0 && returnedDenoms.length === 0) {
            returnedDenoms = normalizeDenominations(p.returnedDenominations);
          }
        } else if (type.includes("CREDITNOTE")) {
          creditNoteTotal += amt;
          if (Array.isArray(p.creditNoteAllocations) && p.creditNoteAllocations.length > 0) {
            creditNoteAllocations = p.creditNoteAllocations;
          }
        } else if (type.includes("ADVANCE")) {
          advanceTotal += amt;
        } else if (type.includes("CREDIT") || type.includes("UDHAR")) {
          creditTotal += amt;
        } else if (type.includes("CARD")) {
          cardTotal += amt;
        } else {
          otherTotal += amt;
        }
      }
    } else if (paymentMethodUpper === "SPLIT") {
      const tendered = Number(doc.cashTendered || 0);
      if (tendered > 0) {
        cashTotal = Math.min(billGrand, tendered);
        upiTotal = Math.max(0, billGrand - cashTotal);
      }
      if (upiTotal > 0) {
        upiDetails.push({
          amount: upiTotal,
          ref: doc.txnRefNo || doc.referenceNo || null,
          account: invoiceQrAccount,
        });
      }
    } else if (paymentMethodUpper === "UPI") {
      upiTotal = billGrand;
      upiDetails.push({
        amount: upiTotal,
        ref: doc.txnRefNo || doc.referenceNo || null,
        account: invoiceQrAccount,
      });
    } else if (paymentMethodUpper === "CASH") {
      cashTotal = billGrand;
    } else if (paymentMethodUpper.replace(/[\s_-]/g, "") === "CREDITNOTE") {
      creditNoteTotal = billGrand;
    } else if (paymentMethodUpper === "ADVANCE") {
      advanceTotal = billGrand;
    } else if (paymentMethodUpper === "CREDIT") {
      creditTotal = billGrand;
    } else if (paymentMethodUpper === "CARD") {
      cardTotal = billGrand;
    } else {
      otherTotal = billGrand;
    }

    if (upiTotal > 0 && upiDetails.length === 0) {
      upiDetails.push({
        amount: upiTotal,
        ref: doc.txnRefNo || doc.referenceNo || null,
        account: invoiceQrAccount,
      });
    }

    const activeModes = [
      cashTotal,
      upiTotal,
      creditNoteTotal,
      advanceTotal,
      creditTotal,
      cardTotal,
      otherTotal,
    ].filter((a) => a > 0);
    const isSplit =
      paymentMethodUpper === "SPLIT" || rawPayments.length > 1 || activeModes.length > 1;

    const cashTendered = Number(
      doc.cashTendered || doc.paidAmount || (cashTotal > 0 ? cashTotal : 0)
    );
    const changeDue = Number(doc.changeDue || 0);

    return {
      isB2B,
      items,
      cashTotal,
      upiTotal,
      creditNoteTotal,
      advanceTotal,
      creditTotal,
      cardTotal,
      otherTotal,
      cashDenoms,
      returnedDenoms,
      customerChangeDenoms,
      upiDetails,
      creditNoteAllocations,
      isSplit,
      cashTendered,
      changeDue,
      paymentMethodUpper,
    };
  }, [doc]);

  const {
    isB2B,
    items,
    cashTotal,
    upiTotal,
    creditNoteTotal,
    advanceTotal,
    creditTotal,
    cardTotal,
    otherTotal,
    cashDenoms,
    returnedDenoms,
    customerChangeDenoms,
    upiDetails,
    creditNoteAllocations,
    isSplit,
    cashTendered,
    changeDue,
    paymentMethodUpper,
  } = paymentBreakdown;

  const gstSlabEntries = useMemo(() => {
    if (!items || items.length === 0) return [];
    const slabs = {};
    for (const item of items) {
      const gstRate = Number(item.gst ?? item.gstRate ?? 5);
      const qty = Number(item.qty || 1);
      const unitRate = Number(item.price || item.rate || item.unitPrice || 0);
      const lineTaxable =
        item.taxableAmount !== undefined && item.taxableAmount !== null
          ? Number(item.taxableAmount)
          : qty * unitRate;
      const lineTax =
        item.gstAmount !== undefined && item.gstAmount !== null
          ? Number(item.gstAmount)
          : (lineTaxable * gstRate) / 100;
      if (!slabs[gstRate]) {
        slabs[gstRate] = { taxableAmount: 0, taxAmount: 0 };
      }
      slabs[gstRate].taxableAmount += lineTaxable;
      slabs[gstRate].taxAmount += lineTax;
    }
    return Object.entries(slabs).sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [items]);

  const handleCopy = (key, value) => {
    if (!value || value === "—" || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  if (!doc) return null;

  const grandTotal = Number(doc.grandTotal ?? doc.amount ?? 0);
  const subtotal = Number(doc.subtotal ?? grandTotal);
  const totalTax = Number(doc.tax ?? 0);
  const itemDiscAmt = Number(doc.itemDiscount || 0);
  const schemeDiscAmt = Number(doc.schemeDiscount || 0);
  const extraDiscAmt = Number(doc.extraDiscount || 0);
  const flatDiscAmt = Number(doc.discount || 0);
  const totalSavings =
    itemDiscAmt + schemeDiscAmt + extraDiscAmt > 0
      ? itemDiscAmt + schemeDiscAmt + extraDiscAmt
      : flatDiscAmt;
  const totalUnits = items.reduce((sum, it) => sum + Number(it.qty || 1), 0);
  const totalReturnedAmount = Number(doc.totalReturnedAmount || 0);
  const netAfterReturns = Math.max(0, grandTotal - totalReturnedAmount);
  const returnInvoices = Array.isArray(doc.returnInvoices) ? doc.returnInvoices : [];
  const returnStatus =
    doc.returnStatus && doc.returnStatus !== "NONE"
      ? doc.returnStatus
      : doc.isFullyReturned
        ? "FULL"
        : returnInvoices.length > 0 || totalReturnedAmount > 0
          ? "PARTIAL"
          : "NONE";

  const creditStatus = doc.creditStatus || creditTxObj?.status || "NA";
  const creditPaidAmount = Number(creditTxObj?.paidAmount ?? doc.creditPaidAmount ?? 0);
  const creditBalanceDue = Number(
    creditTxObj?.balanceDue ??
      (creditStatus === "PENDING" || creditStatus === "PARTIAL"
        ? Math.max(0, (creditTotal || grandTotal) - creditPaidAmount)
        : 0)
  );

  const statusMeta = STATUS_BADGE_MAP[doc.status] || {
    color: "neutral",
    label: doc.status || "Paid",
  };
  const shiftLabel =
    invShiftObj?.shiftNo ||
    (invShiftObj?.shiftNumber ? `SHF-${invShiftObj.shiftNumber}` : doc.shiftNo || "POS Shift");
  const billedBy = formatActor(null, doc.createdByName, doc.createdByEmail);
  const realCreatedAt = doc.createdAt || null;
  const displayDate = doc.date
    ? formatISTDate(doc.date)
    : doc.issueDate || (realCreatedAt ? formatISTDate(realCreatedAt) : "—");
  const displayTime = formatISTTransactionTime(realCreatedAt, doc.date);
  const isEdited = Boolean(
    doc.updatedAt &&
      realCreatedAt &&
      new Date(doc.updatedAt).getTime() - new Date(realCreatedAt).getTime() > 2000
  );

  return (
    <>
      {/* Header matching Salary & Employee Dialogs */}
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <UIModalTitle>Sales Invoice</UIModalTitle>
          {doc.invoiceNo && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {doc.invoiceNo}
            </span>
          )}
          <UIBadge size="xs" color={isB2B ? "info" : "success"} variant="soft">
            {isB2B ? "B2B TAX INVOICE" : "B2C RETAIL BILL"}
          </UIBadge>
          <UIBadge size="xs" color={statusMeta.color} variant="dot">
            {statusMeta.label}
          </UIBadge>
          {returnStatus !== "NONE" && (
            <UIBadge size="xs" color="warning" variant="soft">
              <RotateCcw className="size-3" />
              {returnStatus === "FULL" ? "Full Return" : "Partial Return"}
            </UIBadge>
          )}
          {doc.isInterCompany && (
            <UIBadge size="xs" color="info" variant="outline">
              <Truck className="size-3" />
              Inter-Company
            </UIBadge>
          )}
          {doc.isSalesClearing && (
            <UIBadge size="xs" color="neutral" variant="outline">
              Sales Clearing
            </UIBadge>
          )}
          {doc.isHistoricalImport && (
            <UIBadge size="xs" color="neutral" variant="soft">
              Imported
            </UIBadge>
          )}
        </div>
        <UIModalDescription>
          {`${customerName}${customerObj?.customerCode ? ` (${customerObj.customerCode})` : ""} · ${displayDate}${
            displayTime ? ` ${displayTime}` : ""
          }${isEdited ? ` (Edited ${formatISTTime(doc.updatedAt)})` : ""} · ${branchName}`}
        </UIModalDescription>
      </UIModalHeader>

      {/* Main 2-Column Landscape Body */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {/* Customer & Invoice Card */}
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast font-bold text-base tracking-wide shadow-2xs">
                {getInitials(customerName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-text truncate" title={customerName}>
                  {customerName}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                    {customerPhone}
                  </span>
                  {customerObj?.customerCode && (
                    <UIBadge size="xs" color="neutral" variant="soft">
                      {customerObj.customerCode}
                    </UIBadge>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Payment Mode
                </div>
                <div className="font-semibold text-text truncate mt-0.5">
                  {isSplit ? "Split (Multi-Mode)" : doc.paymentMode || doc.paymentMethod || "Cash"}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Branch
                </div>
                <div className="font-medium text-text truncate mt-0.5">{branchName}</div>
              </div>
              {doctorDisplayName && (
                <div className="col-span-2 min-w-0">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                    Prescribing Doctor
                  </div>
                  <div className="font-medium text-text truncate mt-0.5 inline-flex items-center gap-1 max-w-full">
                    <Stethoscope className="size-3 shrink-0 text-primary" />
                    <span className="truncate">{doctorDisplayName}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Primary Financial Highlight */}
            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-muted">Grand Total</span>
                <span className="text-base font-bold font-mono tabular-nums text-primary">
                  {formatCurrency(grandTotal)}
                </span>
              </div>
              {totalReturnedAmount > 0 && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
                  <span className="text-warning font-medium">Returned (-Net)</span>
                  <span className="font-mono font-semibold text-text">
                    {formatCurrency(netAfterReturns)}
                  </span>
                </div>
              )}
              {creditStatus !== "NA" && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
                  <span className="text-text-muted font-medium">Credit ({creditStatus})</span>
                  <span
                    className={cn(
                      "font-mono font-bold",
                      creditBalanceDue > 0 ? "text-error" : "text-success"
                    )}
                  >
                    {creditBalanceDue > 0 ? `Due ${formatCurrency(creditBalanceDue)}` : "Settled"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 2x2 Summary KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Medicines / Qty</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {items.length} · {totalUnits}u
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Total GST Tax</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-primary">
                {formatCurrency(totalTax)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Discounts</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-success">
                {formatCurrency(totalSavings)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Shift Session</div>
              <div className="mt-1 flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold font-mono text-text truncate">{shiftLabel}</span>
              </div>
            </div>
          </div>

          {/* Quick Copy Identifiers */}
          <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
              Quick Copy Details
            </div>
            <div className="flex flex-wrap gap-1.5">
              {doc.invoiceNo && (
                <button
                  type="button"
                  onClick={() => handleCopy("invNo", doc.invoiceNo)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "invNo" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{doc.invoiceNo}</strong>
                </button>
              )}
              {customerPhone && customerPhone !== "—" && (
                <button
                  type="button"
                  onClick={() => handleCopy("phone", customerPhone)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "phone" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{customerPhone}</strong>
                </button>
              )}
              {customerObj?.gstNumber && (
                <button
                  type="button"
                  onClick={() => handleCopy("gst", customerObj.gstNumber)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "gst" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{customerObj.gstNumber}</strong>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Right Detail Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {doc.status === "Cancelled" && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft/60 p-3 text-xs text-error flex items-start gap-2.5">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-semibold">
                  Invoice Cancelled
                  {doc.cancelledAt ? ` on ${formatISTDateTime(doc.cancelledAt)}` : ""}
                  {doc.cancelledBy ? ` by ${formatActor(doc.cancelledBy)}` : ""}
                </div>
                {doc.cancelReason && <div className="mt-0.5">Reason: {doc.cancelReason}</div>}
              </div>
            </div>
          )}

          <div className="shrink-0">
            <UITabs
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
              tabs={[
                {
                  id: "items",
                  label: "Purchased Items & Totals",
                  icon: <Package className="size-3.5" />,
                  badge: items.length || undefined,
                },
                {
                  id: "settlement",
                  label: "Settlement & GST Tax",
                  icon: <Wallet className="size-3.5" />,
                },
                {
                  id: "returns",
                  label: "Returns & Inward",
                  icon: <RotateCcw className="size-3.5" />,
                  badge: returnInvoices.length || undefined,
                },
                {
                  id: "audit",
                  label: "Customer, Doctor & Audit",
                  icon: <ShieldCheck className="size-3.5" />,
                },
              ]}
            />
          </div>

          {activeTab === "items" ? (
            <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
              <UIScrollableTableCard
                className="flex-1 min-h-0"
                header={
                  <>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Package className="size-3.5 text-primary" />
                      <span>Purchased Medicines &amp; Products</span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-text">
                      {items.length} item(s) · {totalUnits} unit(s)
                    </span>
                  </>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0 text-[10.5px]">
                    <UITableHead align="center" className="py-2.5 px-2.5 w-10">
                      #
                    </UITableHead>
                    <UITableHead className="py-2.5 px-3">Item Name &amp; Brand</UITableHead>
                    <UITableHead className="py-2.5 px-2.5">Batch &amp; Exp</UITableHead>
                    <UITableHead align="center" className="py-2.5 px-2">
                      Qty
                    </UITableHead>
                    <UITableHead align="right" className="py-2.5 px-2.5">
                      MRP
                    </UITableHead>
                    <UITableHead align="right" className="py-2.5 px-2.5">
                      Rate
                    </UITableHead>
                    <UITableHead align="center" className="py-2.5 px-2">
                      Disc / Sch
                    </UITableHead>
                    <UITableHead align="center" className="py-2.5 px-2">
                      GST %
                    </UITableHead>
                    <UITableHead align="right" className="py-2.5 px-3">
                      Amount
                    </UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {items.length === 0 ? (
                    <UITableEmpty
                      colSpan={9}
                      title="No line items found"
                      description="No line items recorded for this invoice."
                    />
                  ) : (
                    items.map((item, idx) => {
                      const soldQty = Number(item.qty || 1);
                      const returnedQty = Number(item.returnedQty || 0);
                      const mrp = Number(item.mrp || item.price || 0);
                      const unitRate = Number(item.price || item.rate || item.unitPrice || 0);
                      const itemDisc = Number(item.disc || item.discount || item.itemDiscount || 0);
                      const schemePct = Number(
                        item.schemeDiscountPercent || item.schemePercent || item.saleScheme || 0
                      );
                      const gstRate = Number(
                        item.gst !== undefined && item.gst !== null
                          ? item.gst
                          : item.gstRate ?? 5
                      );
                      const grossLineAmt = Number(
                        item.totalAmount ?? item.total ?? soldQty * unitRate
                      );

                      return (
                        <UITableRow key={item._id || item.id || idx}>
                          <UITableCell align="center" mono className="py-2.5 px-2.5 text-xs text-text-muted">
                            {idx + 1}
                          </UITableCell>
                          <UITableCell className="py-2.5 px-3 text-xs">
                            <div className="font-bold text-text">{item.name || item.productName}</div>
                            <div className="text-[10.5px] text-text-muted">
                              {[
                                item.brand || "Pharma",
                                item.category,
                                item.pack ? `Pk:${item.pack}` : null,
                                item.rack ? `Rk:${item.rack}` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          </UITableCell>
                          <UITableCell className="py-2.5 px-2.5 text-[11px] font-mono whitespace-nowrap">
                            <div className="font-semibold text-text">
                              {item.batch || item.batchNo || "—"}
                            </div>
                            <div className="text-[10px] text-text-muted">
                              Exp: {item.expiry || item.expiryDate || item.expDate || "—"}
                            </div>
                          </UITableCell>
                          <UITableCell align="center" mono className="py-2.5 px-2 text-xs whitespace-nowrap">
                            <span className="inline-block px-1.5 py-0.5 rounded border bg-surface-alt border-border/80 font-bold text-text">
                              {soldQty}
                            </span>
                            {returnedQty > 0 && (
                              <span className="block text-[9.5px] font-semibold text-warning mt-0.5">
                                Ret: {returnedQty}
                              </span>
                            )}
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2.5 px-2.5 text-[11px] text-text-muted">
                            ₹{mrp.toFixed(2)}
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2.5 px-2.5 text-xs font-bold text-text">
                            ₹{unitRate.toFixed(2)}
                          </UITableCell>
                          <UITableCell align="center" mono className="py-2.5 px-2 text-[10.5px]">
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              {itemDisc > 0 && (
                                <span className="text-success font-bold">{itemDisc}%</span>
                              )}
                              {schemePct > 0 && (
                                <span className="font-bold text-primary bg-primary-soft px-1.5 py-0.5 rounded border border-primary/20">
                                  Sch {schemePct}%
                                </span>
                              )}
                              {itemDisc === 0 && schemePct === 0 && (
                                <span className="text-text-muted/50">—</span>
                              )}
                            </div>
                          </UITableCell>
                          <UITableCell align="center" mono className="py-2.5 px-2 text-xs font-bold text-primary">
                            {gstRate}%
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2.5 px-3 text-xs font-bold text-primary">
                            ₹{grossLineAmt.toFixed(2)}
                          </UITableCell>
                        </UITableRow>
                      );
                    })
                  )}
                </UITableBody>
                {items.length > 0 && (
                  <tfoot className="sticky bottom-0 z-10 font-semibold text-xs">
                    <tr>
                      <td colSpan={3} className="py-2.5 px-3 border-t border-border bg-surface-alt text-text-muted">
                        Totals ({items.length} items)
                      </td>
                      <td className="py-2.5 px-2 border-t border-border bg-surface-alt text-center font-mono text-text">
                        {totalUnits}
                      </td>
                      <td colSpan={4} className="py-2.5 px-2 border-t border-border bg-surface-alt" />
                      <td className="py-2.5 px-3 border-t border-border bg-surface-alt text-right font-mono font-bold text-primary">
                        {formatCurrency(grandTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </UIScrollableTableCard>

              {/* Compact Pinned Calculation Strip */}
              <div className="shrink-0 rounded-2xl border border-border bg-surface-alt/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px]">
                  <span className="text-text-muted">
                    Subtotal: <strong className="text-text">{formatCurrency(subtotal)}</strong>
                  </span>
                  {itemDiscAmt > 0 && (
                    <span className="text-primary">
                      Item Disc: <strong>-{formatCurrency(itemDiscAmt)}</strong>
                    </span>
                  )}
                  {schemeDiscAmt > 0 && (
                    <span className="text-primary inline-flex items-center gap-1">
                      <Tag className="size-3" />
                      Scheme: <strong>-{formatCurrency(schemeDiscAmt)}</strong>
                    </span>
                  )}
                  {flatDiscAmt > 0 && !itemDiscAmt && !schemeDiscAmt && (
                    <span className="text-primary">
                      Discount: <strong>-{formatCurrency(flatDiscAmt)}</strong>
                    </span>
                  )}
                  {extraDiscAmt > 0 && (
                    <span className="text-primary">
                      Extra Disc: <strong>-{formatCurrency(extraDiscAmt)}</strong>
                    </span>
                  )}
                  {doc.taxableAmount !== undefined && doc.taxableAmount !== null && (
                    <span className="text-text-muted">
                      Taxable: <strong className="text-text">{formatCurrency(doc.taxableAmount)}</strong>
                    </span>
                  )}
                  <span className="text-primary">
                    GST: <strong>{formatCurrency(totalTax)}</strong>
                  </span>
                  {doc.roundOff !== undefined && Number(doc.roundOff || 0) !== 0 && (
                    <span className="text-text-muted">
                      Round Off:{" "}
                      <strong className="text-text">
                        {Number(doc.roundOff) > 0 ? "+" : "-"}
                        {formatCurrency(Math.abs(Number(doc.roundOff)))}
                      </strong>
                    </span>
                  )}
                </div>
                <div className="font-mono text-sm font-extrabold text-text ml-auto">
                  Grand Total:{" "}
                  <span className="text-primary text-base">{formatCurrency(grandTotal)}</span>
                </div>
              </div>
            </div>
          ) : activeTab === "settlement" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
              {/* Dedicated Payment & Denominations Breakdown Card */}
              <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between pb-2.5 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-surface-alt border border-border">
                      {isSplit ? (
                        <ArrowLeftRight className="size-4 text-warning" />
                      ) : paymentMethodUpper === "UPI" ? (
                        <QrCode className="size-4 text-info" />
                      ) : (
                        <Banknote className="size-4 text-primary" />
                      )}
                    </span>
                    <div>
                      <h3 className="font-bold text-xs uppercase tracking-wider text-text">
                        {isSplit ? "Split Payment Allocation" : "Payment & Settlement Details"}
                      </h3>
                      <span className="text-[11px] text-text-muted font-medium">
                        Method:{" "}
                        <strong className="text-text">
                          {isSplit ? "Split (Multi-Mode)" : doc.paymentMode || doc.paymentMethod}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10.5px] text-text-muted block">Bill Value</span>
                    <span className="text-base font-bold font-mono text-primary tabular-nums">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                </div>

                {isSplit ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {cashTotal > 0 && (
                      <div className="p-3 rounded-xl bg-surface-alt/40 border border-primary/20 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                            <Banknote className="size-4" /> Cash Portion
                          </span>
                          <span className="font-mono font-bold text-sm text-text">
                            {formatCurrency(cashTotal)}
                          </span>
                        </div>
                        {cashDenoms.length > 0 ? (
                          <div className="pt-2 border-t border-border/60 flex flex-wrap gap-1.5">
                            {cashDenoms.map((d, i) => {
                              const cfg = DENOM_CONFIG[d.note] || {
                                label: `₹${d.note}`,
                                color: "text-text bg-surface border-border",
                              };
                              return (
                                <span
                                  key={i}
                                  className={cn(
                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono",
                                    cfg.color
                                  )}
                                >
                                  <strong>{cfg.label}</strong>×{d.count}
                                </span>
                              );
                            })}
                          </div>
                        ) : cashTendered > 0 ? (
                          <div className="text-[11px] text-text-muted font-mono">
                            Tendered: {formatCurrency(cashTendered)}
                            {changeDue > 0 ? ` · Change: ${formatCurrency(changeDue)}` : ""}
                          </div>
                        ) : null}
                        {returnedDenoms.length > 0 && (
                          <div className="pt-1.5 border-t border-border/60 flex flex-wrap gap-1">
                            <span className="text-[10px] font-semibold text-warning mr-1">
                              Change Returned:
                            </span>
                            {returnedDenoms.map((d, i) => (
                              <span
                                key={i}
                                className="px-1.5 py-0.5 rounded border border-warning/20 bg-warning-soft text-warning text-[10px] font-mono"
                              >
                                ₹{d.note}×{d.count}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {upiTotal > 0 && (
                      <div className="p-3 rounded-xl bg-surface-alt/40 border border-info/20 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-info">
                            <QrCode className="size-4" /> UPI / QR Portion
                          </span>
                          <span className="font-mono font-bold text-sm text-text">
                            {formatCurrency(upiTotal)}
                          </span>
                        </div>
                        {upiDetails.map((u, i) => (
                          <div
                            key={i}
                            className="p-2 rounded-lg bg-surface border border-border/60 text-[11px] space-y-0.5"
                          >
                            <div className="font-semibold text-text truncate">
                              {u.account?.mainTitle || "UPI Merchant QR"}
                            </div>
                            <div className="font-mono text-text-muted flex flex-wrap gap-x-3">
                              {u.account?.upiId && <span>VPA: {u.account.upiId}</span>}
                              {u.ref && <span>Ref: {u.ref}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {creditNoteTotal > 0 && (
                      <div className="p-3 rounded-xl bg-surface-alt/40 border border-primary/20 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                            <Receipt className="size-4" /> Credit Note Portion
                          </span>
                          <span className="font-mono font-bold text-sm text-text">
                            {formatCurrency(creditNoteTotal)}
                          </span>
                        </div>
                        {creditNoteAllocations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {creditNoteAllocations.map((cna, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 rounded border border-primary/20 bg-primary-soft text-primary text-[11px] font-mono"
                              >
                                {cna.creditNoteNumber || cna.creditNoteNo || `CN #${i + 1}`}:{" "}
                                {formatCurrency(cna.amountApplied || cna.amount || 0)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {advanceTotal > 0 && (
                      <div className="p-3 rounded-xl bg-surface-alt/40 border border-warning/20 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-warning">
                          <Wallet className="size-4" /> Customer Advance
                        </span>
                        <span className="font-mono font-bold text-sm text-text">
                          {formatCurrency(advanceTotal)}
                        </span>
                      </div>
                    )}

                    {creditTotal > 0 && (
                      <div className="p-3 rounded-xl bg-surface-alt/40 border border-error/20 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-error">
                            <CreditCard className="size-4" /> Credit (Udhar)
                          </span>
                          <span className="font-mono font-bold text-sm text-text">
                            {formatCurrency(creditTotal)}
                          </span>
                        </div>
                        {doc.creditDueDate && (
                          <div className="text-[11px] font-mono text-text-muted">
                            Due: {formatISTDate(doc.creditDueDate)}
                          </div>
                        )}
                      </div>
                    )}

                    {(cardTotal > 0 || otherTotal > 0) && (
                      <div className="p-3 rounded-xl bg-surface-alt/40 border border-border flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-text">
                          <CreditCard className="size-4 text-primary" /> Card / Other
                        </span>
                        <span className="font-mono font-bold text-sm text-text">
                          {formatCurrency(cardTotal || otherTotal)}
                        </span>
                      </div>
                    )}
                  </div>
                ) : paymentMethodUpper === "CASH" ? (
                  <div className="p-3.5 rounded-xl bg-surface-alt/40 border border-border space-y-2.5">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div>
                        <span className="text-[10px] font-bold text-text-muted uppercase block">
                          Cash Tendered
                        </span>
                        <span className="font-mono font-bold text-primary text-sm">
                          {formatCurrency(cashTendered)}
                        </span>
                      </div>
                      {changeDue > 0 && (
                        <div>
                          <span className="text-[10px] font-bold text-warning uppercase block">
                            Change Returned
                          </span>
                          <span className="font-mono font-bold text-warning text-sm">
                            {formatCurrency(changeDue)}
                          </span>
                        </div>
                      )}
                    </div>
                    {cashDenoms.length > 0 && (
                      <div className="pt-2 border-t border-border/70 flex flex-wrap gap-1.5">
                        {cashDenoms.map((d, i) => {
                          const cfg = DENOM_CONFIG[d.note] || {
                            label: `₹${d.note}`,
                            color: "text-text bg-surface border-border",
                          };
                          return (
                            <span
                              key={i}
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono",
                                cfg.color
                              )}
                            >
                              <strong>{cfg.label}</strong>×{d.count} = ₹
                              {d.total.toLocaleString("en-IN")}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {returnedDenoms.length > 0 && (
                      <div className="pt-2 border-t border-border/70 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-bold text-warning uppercase mr-1">
                          Change Notes:
                        </span>
                        {returnedDenoms.map((d, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded border border-warning/20 bg-warning-soft text-warning text-[11px] font-mono"
                          >
                            ₹{d.note}×{d.count} = ₹{d.total}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : paymentMethodUpper === "UPI" ||
                  (upiTotal > 0 &&
                    cashTotal === 0 &&
                    creditNoteTotal === 0 &&
                    advanceTotal === 0 &&
                    creditTotal === 0) ? (
                  <div className="p-3.5 rounded-xl bg-surface-alt/40 border border-info/30 space-y-2.5">
                    {upiDetails.map((u, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Landmark className="size-4 text-info" />
                          <div>
                            <div className="font-bold text-text">
                              {u.account?.mainTitle || "UPI Merchant Account"}
                            </div>
                            <div className="font-mono text-[11px] text-text-muted">
                              {u.account?.upiId ? `UPI: ${u.account.upiId}` : "Dynamic QR Settlement"}
                              {u.ref ? ` · Ref: ${u.ref}` : ""}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-sm text-primary">
                          {formatCurrency(u.amount || grandTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : creditNoteTotal > 0 && cashTotal === 0 && upiTotal === 0 ? (
                  <div className="p-3.5 rounded-xl bg-surface-alt/40 border border-primary/25 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-text flex items-center gap-2">
                        <Receipt className="size-4 text-primary" /> Credit Note Redemption
                      </span>
                      <span className="font-mono font-bold text-primary">
                        {formatCurrency(creditNoteTotal)}
                      </span>
                    </div>
                    {creditNoteAllocations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {creditNoteAllocations.map((cna, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded border border-primary/20 bg-primary-soft text-primary font-mono text-[11px]"
                          >
                            {cna.creditNoteNumber || cna.creditNoteNo || `CN #${i + 1}`}:{" "}
                            {formatCurrency(cna.amountApplied || cna.amount || 0)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-surface-alt/40 border border-border flex items-center justify-between text-xs">
                    <span className="font-semibold text-text">
                      {doc.paymentMode || doc.paymentMethod || "Standard Settlement"}
                    </span>
                    <span className="font-mono font-bold text-primary">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                )}

                {customerChangeDenoms.length > 0 && (
                  <div className="pt-2 border-t border-border/60 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-[10.5px] font-bold text-text-muted uppercase mr-1">
                      Customer Change Denoms:
                    </span>
                    {customerChangeDenoms.map((d, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded border border-border bg-surface-alt font-mono text-[11px]"
                      >
                        ₹{d.note}×{d.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Live Credit / Udhar Receivable Ledger Snapshot */}
              {(creditStatus !== "NA" || creditTxObj) && (
                <UIKeyValueList
                  title="Customer Credit / Udhar Receivable Status"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Credit Status", value: creditStatus },
                    {
                      label: "Credit Principal",
                      value: formatCurrency(creditTxObj?.invoiceAmount ?? (creditTotal || grandTotal)),
                      mono: true,
                    },
                    {
                      label: "Settled / Recovered",
                      value: formatCurrency(creditPaidAmount),
                      mono: true,
                    },
                    {
                      label: "Remaining Balance Due",
                      value: formatCurrency(creditBalanceDue),
                      mono: true,
                    },
                    {
                      label: "Credit Due Date",
                      value:
                        doc.creditDueDate || creditTxObj?.dueDate
                          ? formatISTDate(doc.creditDueDate || creditTxObj?.dueDate)
                          : "—",
                      mono: true,
                    },
                  ]}
                />
              )}

              {/* GST Tax Slab Breakdown */}
              <UIScrollableTableCard
                bounded={false}
                scrollClassName="max-h-[240px]"
                header={
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Scale className="size-3.5 text-primary" />
                    <span>GST Tax Slab Breakdown</span>
                  </div>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0 text-[10.5px]">
                    <UITableHead className="py-2 px-3">GST Slab</UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      Taxable Value
                    </UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      CGST
                    </UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      SGST
                    </UITableHead>
                    <UITableHead align="right" className="py-2 px-3">
                      Total Tax
                    </UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {gstSlabEntries.length === 0 ? (
                    <UITableEmpty
                      colSpan={5}
                      title="No GST breakdown"
                      description="No line items available for GST calculation."
                    />
                  ) : (
                    gstSlabEntries.map(([rate, data]) => {
                      const halfTax = data.taxAmount / 2;
                      return (
                        <UITableRow key={rate}>
                          <UITableCell className="py-2 px-3 text-xs font-bold text-primary">
                            {rate}% Slab
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2 px-3 text-xs text-text">
                            {formatCurrency(data.taxableAmount)}
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2 px-3 text-xs text-text-muted">
                            {formatCurrency(halfTax)} ({Number(rate) / 2}%)
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2 px-3 text-xs text-text-muted">
                            {formatCurrency(halfTax)} ({Number(rate) / 2}%)
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2 px-3 text-xs font-bold text-primary">
                            {formatCurrency(data.taxAmount)}
                          </UITableCell>
                        </UITableRow>
                      );
                    })
                  )}
                </UITableBody>
              </UIScrollableTableCard>
            </div>
          ) : activeTab === "returns" ? (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
              {doc.isInterCompany && (
                <div className="shrink-0">
                  <UIKeyValueList
                    title="Inter-Company Purchase Inward Tracking"
                    layout="bordered"
                    size="sm"
                    items={[
                      {
                        label: "Destination Company",
                        value: destCompanyObj?.name
                          ? `${destCompanyObj.name}${destCompanyObj.companyCode ? ` (${destCompanyObj.companyCode})` : ""}`
                          : "—",
                      },
                      { label: "Inward Status", value: doc.inwardStatus || "PENDING" },
                      {
                        label: "Purchase Bill #",
                        value: doc.inwardPurchaseBillNo || "—",
                        mono: Boolean(doc.inwardPurchaseBillNo),
                        copyable: Boolean(doc.inwardPurchaseBillNo),
                      },
                      ...(doc.inwardAcceptedAt
                        ? [
                            {
                              label: "Accepted At (IST)",
                              value: formatISTDateTime(doc.inwardAcceptedAt),
                              mono: true,
                            },
                          ]
                        : []),
                      ...(doc.inwardRejectedAt
                        ? [
                            {
                              label: "Rejected At (IST)",
                              value: formatISTDateTime(doc.inwardRejectedAt),
                              mono: true,
                            },
                            {
                              label: "Rejection Reason",
                              value: doc.inwardRejectionReason || "—",
                            },
                          ]
                        : []),
                    ]}
                  />
                </div>
              )}

              <UIScrollableTableCard
                className="flex-1 min-h-0"
                header={
                  <>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <RotateCcw className="size-3.5 text-warning" />
                      <span>Linked Sales Returns ({returnStatus})</span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-text">
                      Returned: {formatCurrency(totalReturnedAmount)}
                    </span>
                  </>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0 text-[10.5px]">
                    <UITableHead className="py-2.5 px-4">Return Memo #</UITableHead>
                    <UITableHead className="py-2.5 px-4">Date (IST)</UITableHead>
                    <UITableHead className="py-2.5 px-4">Return Type</UITableHead>
                    <UITableHead className="py-2.5 px-4">Refund Method</UITableHead>
                    <UITableHead align="center" className="py-2.5 px-4">
                      Items
                    </UITableHead>
                    <UITableHead align="right" className="py-2.5 px-4">
                      Return Amount
                    </UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {returnInvoices.length === 0 ? (
                    <UITableEmpty
                      colSpan={6}
                      title="No sales returns linked"
                      description="No return memos or credit notes have been raised against this invoice."
                    />
                  ) : (
                    returnInvoices.map((ret, idx) => (
                      <UITableRow key={ret.returnId || ret._id || idx}>
                        <UITableCell mono className="py-2.5 px-4 text-xs font-bold text-primary">
                          {ret.returnNo || ret.invoiceNo || `RET #${idx + 1}`}
                        </UITableCell>
                        <UITableCell mono className="py-2.5 px-4 text-xs text-text-muted">
                          {ret.date ? formatISTDate(ret.date) : "—"}
                        </UITableCell>
                        <UITableCell className="py-2.5 px-4 text-xs">
                          <UIBadge size="xs" color="warning" variant="soft">
                            {ret.returnType || "Return"}
                          </UIBadge>
                        </UITableCell>
                        <UITableCell className="py-2.5 px-4 text-xs text-text">
                          {ret.refundMethod || "—"}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 text-xs text-text">
                          {Array.isArray(ret.items) ? ret.items.length : "—"}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-error">
                          {formatCurrency(ret.returnAmount ?? ret.grandTotal ?? 0)}
                        </UITableCell>
                      </UITableRow>
                    ))
                  )}
                </UITableBody>
              </UIScrollableTableCard>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 content-start">
                <UIKeyValueList
                  title="Customer Profile & Credit Standing"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Customer Name", value: customerName },
                    {
                      label: "Customer Code",
                      value: customerObj?.customerCode || "—",
                      mono: Boolean(customerObj?.customerCode),
                    },
                    { label: "Category", value: customerObj?.customerType || doc.billingMode || "B2C" },
                    {
                      label: "Mobile / Alternate",
                      value:
                        [customerObj?.mobile || customerPhone, customerObj?.alternateMobile]
                          .filter((v) => v && v !== "—")
                          .join(" / ") || "—",
                      mono: true,
                    },
                    {
                      label: "GSTIN / PAN",
                      value:
                        [customerObj?.gstNumber, customerObj?.panNumber].filter(Boolean).join(" · ") ||
                        "—",
                      mono: true,
                    },
                    {
                      label: "Billing Address",
                      value: formatAddress(customerObj?.billingAddress),
                    },
                    ...(customerObj
                      ? [
                          {
                            label: "Advance Balance",
                            value: formatCurrency(customerObj.advanceBalance || 0),
                            mono: true,
                          },
                          {
                            label: "Credit Limit / Outstanding",
                            value: `${formatCurrency(customerObj.creditLimit || 0)} · Out: ${formatCurrency(
                              customerObj.creditOutstanding || 0
                            )}`,
                            mono: true,
                          },
                        ]
                      : []),
                  ]}
                />

                <UIKeyValueList
                  title="Prescribing Doctor & Clinical Reference"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Doctor Name", value: doctorDisplayName || "Walk-in / Self" },
                    {
                      label: "Doctor Code",
                      value: doctorObj?.doctorCode || "—",
                      mono: Boolean(doctorObj?.doctorCode),
                    },
                    { label: "Specialty", value: doctorObj?.specialty || "—" },
                    { label: "Hospital / Clinic", value: doctorObj?.hospitalName || "—" },
                    {
                      label: "Registration #",
                      value: doctorObj?.registrationNumber || "—",
                      mono: Boolean(doctorObj?.registrationNumber),
                    },
                    { label: "Doctor Contact", value: doctorObj?.mobile || "—", mono: true },
                  ]}
                />

                <UIKeyValueList
                  title="Shift, Business Day & Operational Audit"
                  layout="bordered"
                  size="sm"
                  className="xl:col-span-2"
                  items={[
                    {
                      label: "Branch",
                      value: `${branchName}${branchObj?.branchCode ? ` (${branchObj.branchCode})` : ""}`,
                    },
                    {
                      label: "Company",
                      value: companyObj?.name
                        ? `${companyObj.name}${companyObj.gstin ? ` · GSTIN ${companyObj.gstin}` : ""}`
                        : "—",
                    },
                    {
                      label: "Business Day (IST)",
                      value: businessDayObj
                        ? `${businessDayObj.istDate || formatISTDate(businessDayObj.businessDate)} · ${
                            businessDayObj.businessDayNo || ""
                          } (${businessDayObj.status || "—"})`
                        : displayDate,
                      mono: true,
                    },
                    {
                      label: "Shift Session",
                      value: `${shiftLabel} (${
                        resolvedShiftStatus === "open"
                          ? "Open"
                          : resolvedShiftStatus === "closing"
                            ? "Closing"
                            : "Closed"
                      })`,
                    },
                    { label: "Billed By", value: billedBy },
                    {
                      label: "Created At (IST)",
                      value: doc.createdAt ? formatISTDateTime(doc.createdAt) : "—",
                      mono: true,
                    },
                    {
                      label: "Last Updated (IST)",
                      value: doc.updatedAt
                        ? `${formatISTDateTime(doc.updatedAt)}${
                            doc.updatedByName ? ` · ${doc.updatedByName}` : ""
                          }`
                        : "—",
                      mono: true,
                    },
                    ...(doc.importSource || doc.migrationId
                      ? [
                          {
                            label: "Import Source",
                            value: `${doc.importSource || "Legacy"}${
                              doc.migrationId ? ` (${doc.migrationId})` : ""
                            }`,
                            mono: true,
                          },
                        ]
                      : []),
                    { label: "Invoice Notes", value: doc.notes || "—" },
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Action Bar */}
      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            variant="outline"
            size="sm"
            onClick={onOpenPrintModal}
            disabled={isCancelling}
            startIcon={<Printer className="size-4" />}
          >
            Print Invoice
          </UIButton>

          {isShiftOpen ? (
            <span className="text-[11px] font-medium text-primary flex items-center gap-1.5 bg-primary-soft px-2.5 py-1.5 rounded-lg border border-primary/20">
              <Unlock className="size-3.5 text-primary" /> Shift Open (Editable)
            </span>
          ) : resolvedShiftStatus === "closing" ? (
            <span className="text-[11px] font-medium text-warning flex items-center gap-1.5 bg-warning-soft px-2.5 py-1.5 rounded-lg border border-warning/20">
              <Lock className="size-3.5 text-warning" /> Shift Closing (Locked)
            </span>
          ) : doc.status === "Cancelled" ? (
            <span className="text-[11px] text-error font-medium flex items-center gap-1.5 bg-error-soft px-2.5 py-1.5 rounded-lg border border-error/30">
              <AlertCircle className="size-3.5 text-error" /> Bill Cancelled
            </span>
          ) : (
            <span className="text-[11px] text-text-muted italic flex items-center gap-1.5 bg-surface-alt px-2.5 py-1.5 rounded-lg border border-border/60">
              <Lock className="size-3.5 text-text-muted" /> Shift closed (Edit &amp; Cancel locked)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEditOrCancel && (
            <>
              <PermissionGate permission="bill:update">
                <UIButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const targetId = doc._id || doc.id || doc.invoiceNo;
                    navigate(`/sales/edit/${targetId}`, { state: { invoice: doc } });
                  }}
                  disabled={isCancelling}
                  startIcon={<Edit2 className="size-4 text-primary" />}
                >
                  Edit Bill
                </UIButton>
              </PermissionGate>

              {typeof onCancelInvoice === "function" && (
                <PermissionGate permission="bill:delete">
                  <UIButton
                    variant="outline"
                    size="sm"
                    onClick={onOpenConfirmCancel}
                    disabled={isCancelling}
                    isLoading={isCancelling}
                    loadingText="Cancelling..."
                    className="text-error hover:bg-error-soft hover:border-error/30"
                    startIcon={<Trash2 className="size-4" />}
                  >
                    Cancel Bill
                  </UIButton>
                </PermissionGate>
              )}
            </>
          )}

          <UIButton variant="primary" size="sm" onClick={onClose} disabled={isCancelling}>
            Close
          </UIButton>
        </div>
      </UIModalFooter>

      {showConfirmCancel && (
        <CancelInvoiceRefundModal
          isOpen={showConfirmCancel}
          onClose={() => !isCancelling && onCloseConfirmCancel()}
          onConfirm={onConfirmCancel}
          invoice={doc}
          isCancelling={isCancelling}
        />
      )}

      {isPrintModalOpen && (
        <OrderInvoiceModal
          isOpen={isPrintModalOpen}
          onClose={onClosePrintModal}
          saleData={doc}
        />
      )}
    </>
  );
};

export const BillingInvoiceDetailsDrawer = ({
  invoice,
  isOpen,
  onClose,
  onCancelInvoice,
}) => {
  const [isCancelling, setIsCancelling] = useState(false);
  const [showConfirmCancel, setShowConfirmCancel] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const handleConfirmCancel = async (cancelData = {}) => {
    const targetId = invoice?._id || invoice?.id;
    if (isCancelling || !targetId || typeof onCancelInvoice !== "function") return;
    setIsCancelling(true);
    try {
      await onCancelInvoice(targetId, cancelData);
      setShowConfirmCancel(false);
    } catch (err) {
      console.error("Cancel invoice error:", err);
    } finally {
      setIsCancelling(false);
    }
  };

  const modalKey = invoice
    ? `${invoice._id || invoice.id || invoice.invoiceNo || "inv"}`
    : "closed";

  return (
    <UIModal
      isOpen={Boolean(isOpen && invoice)}
      onClose={isCancelling ? undefined : onClose}
      closeOnBackdrop={!isCancelling}
      closeOnEsc={!isCancelling && !showConfirmCancel && !isPrintModalOpen}
      showCloseButton={!isCancelling}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && invoice && (
        <BillingInvoiceDetailsContent
          key={modalKey}
          invoice={invoice}
          onClose={onClose}
          onCancelInvoice={onCancelInvoice}
          isCancelling={isCancelling}
          showConfirmCancel={showConfirmCancel}
          isPrintModalOpen={isPrintModalOpen}
          onOpenConfirmCancel={() => setShowConfirmCancel(true)}
          onCloseConfirmCancel={() => setShowConfirmCancel(false)}
          onOpenPrintModal={() => setIsPrintModalOpen(true)}
          onClosePrintModal={() => setIsPrintModalOpen(false)}
          onConfirmCancel={handleConfirmCancel}
        />
      )}
    </UIModal>
  );
};

export default BillingInvoiceDetailsDrawer;
