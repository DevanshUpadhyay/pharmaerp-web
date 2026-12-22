// src/features/parties/customers/components/CustomerStatementLedgerDialog.jsx

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  UIModal,
  UIButton,
  UIBadge,
  UIAlert,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIScrollableTableCard,
} from "@/components/ui";
import {
  Wallet,
  CreditCard,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Receipt,
  CheckCircle2,
  PlusCircle,
  Printer,
  Phone,
  Mail,
  RefreshCw,
  Hash,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  FileSpreadsheet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import customerService from "../services/customerService";
import CustomerAdvanceReceiptDialog from "./CustomerAdvanceReceiptDialog";
import CustomerSettlementDialog from "./CustomerSettlementDialog";

const formatCurrency = (val) => {
  if (val === undefined || val === null || isNaN(Number(val))) return "0.00";
  return Number(val).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const CustomerStatementLedgerDialog = ({
  isOpen,
  onClose,
  customer: propCustomer,
  customerId: propCustomerId,
  onSuccess,
}) => {
  const resolvedCustomerId = propCustomer?._id || propCustomer?.id || propCustomerId;

  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState(propCustomer || null);
  const [data, setData] = useState({ summary: {}, advances: [], credits: [] });
  const [ledgerData, setLedgerData] = useState([]);
  const [activeTab, setActiveTab] = useState("credits"); // 'credits' | 'advances' | 'ledger'
  const [creditFilter, setCreditFilter] = useState("PENDING"); // 'ALL' | 'PENDING' | 'SETTLED'
  const [ledgerSortOrder, setLedgerSortOrder] = useState("desc"); // 'desc' | 'asc'
  const [error, setError] = useState(null);

  // Sub-dialog states for Receive Advance & Settle Credit inside Statement
  const [isAdvanceDialogOpen, setIsAdvanceDialogOpen] = useState(false);
  const [isSettlementDialogOpen, setIsSettlementDialogOpen] = useState(false);
  const [selectedInvoiceIdForSettle, setSelectedInvoiceIdForSettle] = useState(null);

  const fetchData = useCallback(async () => {
    if (!resolvedCustomerId || !isOpen) return;
    setLoading(true);
    setError(null);

    try {
      const [custRes, txRes, ledgerRes] = await Promise.all([
        customerService.getCustomerById(resolvedCustomerId),
        customerService.getCustomerTransactions(resolvedCustomerId),
        customerService.getCustomerLedger(resolvedCustomerId),
      ]);

      const custData = custRes?.data?.data || custRes?.data || propCustomer;
      setCustomer(custData);
      setData(txRes?.data?.data || txRes?.data || { summary: {}, advances: [], credits: [] });
      setLedgerData(
        ledgerRes?.data?.data?.entries ||
          ledgerRes?.data?.entries ||
          ledgerRes?.data ||
          []
      );
    } catch (err) {
      console.error("Failed to fetch customer statement & ledger:", err);
      setError("Failed to load customer transactions and statements.");
    } finally {
      setLoading(false);
    }
  }, [resolvedCustomerId, isOpen, propCustomer]);

  useEffect(() => {
    if (isOpen) {
      fetchData();
    } else {
      setData({ summary: {}, advances: [], credits: [] });
      setLedgerData([]);
      setActiveTab("credits");
      setCreditFilter("PENDING");
      setLedgerSortOrder("desc");
      setError(null);
    }
  }, [isOpen, fetchData]);

  const summary = data.summary || {};
  const creditOutstanding = Number(
    summary.creditOutstanding !== undefined
      ? summary.creditOutstanding
      : customer?.creditOutstanding || 0
  );
  const advanceBalance = Number(
    summary.advanceBalance !== undefined
      ? summary.advanceBalance
      : customer?.advanceBalance || 0
  );
  const overdueCount = Number(
    summary.overdueCount !== undefined
      ? summary.overdueCount
      : customer?.overdueCount || 0
  );
  const now = new Date();

  // Filtered credits
  const filteredCredits = useMemo(() => {
    const list = data.credits || [];
    if (creditFilter === "PENDING") {
      return list.filter((c) => ["PENDING", "PARTIAL"].includes(c.status));
    }
    if (creditFilter === "SETTLED") {
      return list.filter((c) => c.status === "SETTLED");
    }
    return list;
  }, [data.credits, creditFilter]);

  // Sorted General Ledger rows (latest-first by default, toggleable to oldest-first)
  const sortedLedgerData = useMemo(() => {
    const list = Array.isArray(ledgerData) ? ledgerData : [];
    const direction = ledgerSortOrder === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const aVoucherDate = new Date(a?.voucherDate || a?.date || a?.createdAt || 0).getTime() || 0;
      const bVoucherDate = new Date(b?.voucherDate || b?.date || b?.createdAt || 0).getTime() || 0;
      if (aVoucherDate !== bVoucherDate) {
        return (aVoucherDate - bVoucherDate) * direction;
      }
      const aCreated = new Date(a?.createdAt || a?.voucherDate || a?.date || 0).getTime() || 0;
      const bCreated = new Date(b?.createdAt || b?.voucherDate || b?.date || 0).getTime() || 0;
      if (aCreated !== bCreated) {
        return (aCreated - bCreated) * direction;
      }
      return String(a?._id || "").localeCompare(String(b?._id || "")) * direction;
    });
  }, [ledgerData, ledgerSortOrder]);

  const handleOpenSettleInvoice = (invoiceId) => {
    setSelectedInvoiceIdForSettle(invoiceId);
    setIsSettlementDialogOpen(true);
  };

  const handlePrintStatement = () => {
    window.print();
  };

  const handleSubActionSuccess = () => {
    fetchData();
    if (onSuccess) onSuccess();
  };

  if (!isOpen) return null;

  return (
    <>
      <UIModal
        isOpen={isOpen}
        onClose={onClose}
        size="3xl"
        className="w-[96vw] max-w-6xl lg:w-[1150px] h-[88vh] min-h-[620px] max-h-[88vh] flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
      >
        <div className="p-6 font-sans flex flex-col h-full w-full overflow-hidden">
          {/* ── 1. Modal Header Bar ────────────────────────────────────────── */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-xl bg-primary-soft text-primary flex items-center justify-center font-bold shrink-0">
                <FileSpreadsheet className="size-6 stroke-[2]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold tracking-tight text-text">
                    {customer?.name || "Customer Account Statement"}
                  </h2>
                  {customer?.customerCode && (
                    <UIBadge variant="soft" color="primary" className="font-mono text-xs font-semibold">
                      {customer.customerCode}
                    </UIBadge>
                  )}
                  <UIBadge
                    variant="soft"
                    color={
                      customer?.status === "active"
                        ? "success"
                        : customer?.status === "blocked"
                        ? "error"
                        : "neutral"
                    }
                    className="text-xs uppercase font-semibold"
                  >
                    {customer?.status || "active"}
                  </UIBadge>
                  <span className="text-[11px] font-semibold text-primary px-2 py-0.5 bg-primary/10 rounded-md">
                    {String(customer?.customerType || "B2C").toUpperCase()}
                    {customer?.customerCategory ? ` • ${String(customer.customerCategory).toUpperCase()}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-text-muted mt-1 flex-wrap">
                  {customer?.mobile && (
                    <span className="flex items-center gap-1 font-mono">
                      <Phone className="size-3 text-text-muted" /> {customer.mobile}
                    </span>
                  )}
                  {customer?.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="size-3 text-text-muted" /> {customer.email}
                    </span>
                  )}
                  <span className="text-text-muted/70">• Statement & Running Ledger</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <UIButton
                variant="outline"
                size="sm"
                startIcon={<RefreshCw className={cn("size-3.5 text-primary", loading && "animate-spin")} />}
                onClick={fetchData}
                disabled={loading}
              >
                Refresh
              </UIButton>
              <UIButton
                variant="outline"
                size="sm"
                startIcon={<Printer className="size-3.5" />}
                onClick={handlePrintStatement}
              >
                Print Statement
              </UIButton>
              <UIButton
                variant="outline"
                size="sm"
                startIcon={<PlusCircle className="size-3.5 text-primary" />}
                onClick={() => setIsAdvanceDialogOpen(true)}
              >
                Receive Advance
              </UIButton>
              <UIButton
                variant="primary"
                size="sm"
                startIcon={<CheckCircle2 className="size-3.5" />}
                onClick={() => {
                  setSelectedInvoiceIdForSettle(null);
                  setIsSettlementDialogOpen(true);
                }}
              >
                Settle Credit
              </UIButton>
            </div>
          </div>

          {error && (
            <div className="shrink-0 pt-2">
              <UIAlert variant="danger">{error}</UIAlert>
            </div>
          )}

          {/* ── 2. Compact 4-Card Financial Overview ──────────────────────── */}
          <div className="shrink-0 py-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Credit Outstanding */}
            <div className="rounded-xl border border-error/20 bg-error-soft/30 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
                <span className="text-error">Credit Outstanding</span>
                <div className="size-7 rounded-lg bg-error-soft text-error flex items-center justify-center">
                  <CreditCard className="size-3.5" />
                </div>
              </div>
              <div className="mt-1 text-xl sm:text-2xl font-bold font-mono text-error tabular-nums">
                ₹{formatCurrency(creditOutstanding)}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                {overdueCount > 0 ? (
                  <span className="flex items-center gap-1 text-warning font-semibold">
                    <AlertTriangle className="size-3 text-warning" /> {overdueCount} Overdue Invoices
                  </span>
                ) : (
                  <span className="text-text-muted">All credit within maturity term</span>
                )}
              </div>
            </div>

            {/* Advance Balance Held */}
            <div className="rounded-xl border border-primary/20 bg-primary-soft/30 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
                <span className="text-primary">Advance Balance Held</span>
                <div className="size-7 rounded-lg bg-primary-soft text-primary flex items-center justify-center">
                  <Wallet className="size-3.5" />
                </div>
              </div>
              <div className="mt-1 text-xl sm:text-2xl font-bold font-mono text-primary tabular-nums">
                ₹{formatCurrency(advanceBalance)}
              </div>
              <div className="mt-1 text-[11px] text-text-muted">
                Prepayment available for automatic billing offset
              </div>
            </div>

            {/* Credit Limit */}
            <div className="rounded-xl border border-border bg-surface p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
                <span>Credit Limit</span>
                <div className="size-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <ShieldCheck className="size-3.5" />
                </div>
              </div>
              <div className="mt-1 text-xl sm:text-2xl font-bold font-mono text-text tabular-nums">
                ₹{formatCurrency(customer?.creditLimit || 0)}
              </div>
              <div className="mt-1 text-[11px] text-text-muted font-mono">
                Avail: ₹{formatCurrency(Math.max(0, (customer?.creditLimit || 0) - creditOutstanding))}
              </div>
            </div>

            {/* Maturity Window & Net Receivable */}
            <div className="rounded-xl border border-border bg-surface p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
                <span>Maturity Window</span>
                <div className="size-7 rounded-lg bg-warning-soft text-warning flex items-center justify-center">
                  <Clock className="size-3.5" />
                </div>
              </div>
              <div className="mt-1 text-xl sm:text-2xl font-bold font-mono text-text">
                {customer?.creditDays || 0} <span className="text-xs font-normal text-text-muted">Days</span>
              </div>
              <div className="mt-1 text-[11px] text-text-muted font-mono">
                Net Receivable: ₹{formatCurrency(Math.max(0, creditOutstanding - advanceBalance))}
              </div>
            </div>
          </div>

          {/* ── 3. Tabs Navigation ─────────────────────────────────────────── */}
          <div className="shrink-0 border-b border-border">
            <div className="flex items-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => setActiveTab("credits")}
                className={cn(
                  "pb-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 select-none",
                  activeTab === "credits"
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text"
                )}
              >
                <CreditCard className="size-4" />
                <span>Credit Invoices ({data.credits?.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("advances")}
                className={cn(
                  "pb-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 select-none",
                  activeTab === "advances"
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text"
                )}
              >
                <Wallet className="size-4" />
                <span>Advance History ({data.advances?.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("ledger")}
                className={cn(
                  "pb-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 select-none",
                  activeTab === "ledger"
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text"
                )}
              >
                <Receipt className="size-4" />
                <span>General Ledger ({ledgerData?.length || 0})</span>
              </button>
            </div>
          </div>

          {/* ── 4. Fixed Tab Body Content Container ────────────────────────── */}
          <div className="flex-1 min-h-0 pt-3 flex flex-col overflow-hidden">
            {/* Tab 1: Credit Invoices */}
            {activeTab === "credits" && (
              <div className="flex flex-col h-full overflow-hidden">
                <div className="shrink-0 pb-2.5 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCreditFilter("PENDING")}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                        creditFilter === "PENDING"
                          ? "bg-primary text-primary-contrast shadow-xs"
                          : "bg-surface-alt text-text-muted hover:text-text"
                      )}
                    >
                      Outstanding ({data.credits?.filter((c) => ["PENDING", "PARTIAL"].includes(c.status)).length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreditFilter("SETTLED")}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                        creditFilter === "SETTLED"
                          ? "bg-primary text-primary-contrast shadow-xs"
                          : "bg-surface-alt text-text-muted hover:text-text"
                      )}
                    >
                      Settled ({data.credits?.filter((c) => c.status === "SETTLED").length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreditFilter("ALL")}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                        creditFilter === "ALL"
                          ? "bg-primary text-primary-contrast shadow-xs"
                          : "bg-surface-alt text-text-muted hover:text-text"
                      )}
                    >
                      All ({data.credits?.length || 0})
                    </button>
                  </div>
                </div>

                <UIScrollableTableCard className="flex-1 min-h-0 rounded-xl">
                  <UITableHeader sticky>
                    <UITableRow hoverable={false} className="border-b-0">
                      <UITableHead className="p-3 text-[11px]">Invoice No</UITableHead>
                      <UITableHead className="p-3 text-[11px]">Date</UITableHead>
                      <UITableHead align="right" className="p-3 text-[11px]">Bill Total</UITableHead>
                      <UITableHead align="right" className="p-3 text-[11px]">Settled Amount</UITableHead>
                      <UITableHead align="right" className="p-3 text-[11px]">Balance Due</UITableHead>
                      <UITableHead className="p-3 text-[11px]">Due Date</UITableHead>
                      <UITableHead align="center" className="p-3 text-[11px]">Status</UITableHead>
                      <UITableHead align="right" className="p-3 text-[11px]">Actions</UITableHead>
                    </UITableRow>
                  </UITableHeader>
                  <UITableBody>
                    {loading ? (
                      <UITableLoading colSpan={8} rows={5} />
                    ) : filteredCredits.length === 0 ? (
                      <UITableEmpty
                        colSpan={8}
                        title="No credit invoices found"
                        description="No credit invoices match the active status filter."
                      />
                    ) : (
                      filteredCredits.map((c) => {
                        const isOverdue = c.dueDate && new Date(c.dueDate) < now && c.status !== "SETTLED";

                        return (
                          <UITableRow key={c._id}>
                            <UITableCell mono className="p-3 text-xs font-bold text-primary">
                              {c.invoiceNo}
                            </UITableCell>
                            <UITableCell className="p-3 text-xs text-text-muted">
                              {new Date(c.invoiceDate || c.createdAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </UITableCell>
                            <UITableCell align="right" mono className="p-3 text-xs font-bold text-text">
                              ₹{formatCurrency(c.invoiceAmount)}
                            </UITableCell>
                            <UITableCell align="right" mono className="p-3 text-xs text-primary">
                              ₹{formatCurrency(c.paidAmount)}
                            </UITableCell>
                            <UITableCell align="right" mono className="p-3 text-xs font-bold text-error">
                              ₹{formatCurrency(c.balanceDue)}
                            </UITableCell>
                            <UITableCell className="p-3 text-xs">
                              <span
                                className={cn(
                                  "flex items-center gap-1 font-mono text-xs",
                                  isOverdue ? "text-warning font-bold" : "text-text-muted"
                                )}
                              >
                                {c.dueDate
                                  ? new Date(c.dueDate).toLocaleDateString("en-IN", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : "N/A"}
                                {isOverdue && <AlertTriangle className="size-3 text-warning" />}
                              </span>
                            </UITableCell>
                            <UITableCell align="center" className="p-3">
                              <UIBadge
                                variant="soft"
                                color={
                                  c.status === "SETTLED"
                                    ? "success"
                                    : isOverdue
                                    ? "warning"
                                    : c.status === "PARTIAL"
                                    ? "info"
                                    : "neutral"
                                }
                                className="font-semibold text-[10px]"
                              >
                                {isOverdue ? "OVERDUE" : c.status}
                              </UIBadge>
                            </UITableCell>
                            <UITableCell align="right" className="p-3">
                              {c.status !== "SETTLED" ? (
                                <UIButton
                                  variant="outline"
                                  size="xs"
                                  onClick={() => handleOpenSettleInvoice(c._id)}
                                >
                                  Settle
                                </UIButton>
                              ) : (
                                <span className="text-xs text-text-muted font-medium">Settled</span>
                              )}
                            </UITableCell>
                          </UITableRow>
                        );
                      })
                    )}
                  </UITableBody>
                </UIScrollableTableCard>
            </div>
          )}

          {/* ── 5. Tab 2: Advance Receipts ─────────────────────────────────── */}
          {activeTab === "advances" && (
            <div className="flex flex-col h-full overflow-hidden">
              <UIScrollableTableCard className="flex-1 min-h-0 rounded-xl">
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0">
                    <UITableHead className="p-3 text-[11px]">Date</UITableHead>
                    <UITableHead className="p-3 text-[11px]">Transaction Type</UITableHead>
                    <UITableHead align="right" className="p-3 text-[11px]">Amount</UITableHead>
                    <UITableHead align="right" className="p-3 text-[11px]">Balance After</UITableHead>
                    <UITableHead className="p-3 text-[11px]">Payment Mode</UITableHead>
                    <UITableHead className="p-3 text-[11px]">Reference No</UITableHead>
                    <UITableHead className="p-3 text-[11px]">Narration</UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {loading ? (
                    <UITableLoading colSpan={7} rows={5} />
                  ) : (data.advances || []).length === 0 ? (
                    <UITableEmpty
                      colSpan={7}
                      title="No advance payments found"
                      description="No advance payment history found for this customer."
                    />
                  ) : (
                    data.advances.map((adv) => (
                      <UITableRow key={adv._id}>
                        <UITableCell mono className="p-3 text-xs text-text-muted">
                          {new Date(adv.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </UITableCell>
                        <UITableCell className="p-3 text-xs">
                          <UIBadge
                            variant="soft"
                            color={
                              adv.type === "ADVANCE_RECEIVED"
                                ? "success"
                                : adv.type === "CREDIT_SETTLED"
                                ? "info"
                                : "warning"
                            }
                            className="font-semibold text-[10.5px]"
                          >
                            {adv.type}
                          </UIBadge>
                        </UITableCell>
                        <UITableCell align="right" mono className="p-3 text-xs font-bold">
                          <span
                            className={
                              adv.type === "ADVANCE_RECEIVED" ? "text-primary" : "text-text"
                            }
                          >
                            {adv.type === "ADVANCE_RECEIVED" ? "+" : "-"}₹
                            {formatCurrency(adv.amount)}
                          </span>
                        </UITableCell>
                        <UITableCell align="right" mono className="p-3 text-xs font-bold text-text">
                          ₹{formatCurrency(adv.balanceAfter)}
                        </UITableCell>
                        <UITableCell className="p-3 text-xs text-text-muted">
                          {adv.paymentMethod || "N/A"}
                        </UITableCell>
                        <UITableCell mono className="p-3 text-xs text-text-muted">
                          {adv.referenceNumber || "N/A"}
                        </UITableCell>
                        <UITableCell className="p-3 text-xs text-text-muted max-w-[200px] truncate">
                          {adv.narration || "-"}
                        </UITableCell>
                      </UITableRow>
                    ))
                  )}
                </UITableBody>
              </UIScrollableTableCard>
            </div>
          )}

          {/* ── 6. Tab 3: Customer General Ledger ─────────────────────────── */}
          {activeTab === "ledger" && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="shrink-0 pb-2.5 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLedgerSortOrder("desc")}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                      ledgerSortOrder === "desc"
                        ? "bg-primary text-white shadow-xs"
                        : "bg-surface-alt text-text-muted hover:text-text"
                    )}
                  >
                    Newest First
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerSortOrder("asc")}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                      ledgerSortOrder === "asc"
                        ? "bg-primary text-white shadow-xs"
                        : "bg-surface-alt text-text-muted hover:text-text"
                    )}
                  >
                    Oldest First
                  </button>
                </div>
                <span className="text-[11px] font-mono text-text-muted">
                  {sortedLedgerData.length} Entries
                </span>
              </div>
              <UIScrollableTableCard className="flex-1 min-h-0 rounded-xl">
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0">
                    <UITableHead className="p-3 text-[11px]">Date</UITableHead>
                    <UITableHead className="p-3 text-[11px]">Voucher Type</UITableHead>
                    <UITableHead className="p-3 text-[11px]">Voucher No</UITableHead>
                    <UITableHead align="right" className="p-3 text-[11px]">Debit (₹)</UITableHead>
                    <UITableHead align="right" className="p-3 text-[11px]">Credit (₹)</UITableHead>
                    <UITableHead align="right" className="p-3 text-[11px]">Balance (₹)</UITableHead>
                    <UITableHead className="p-3 text-[11px]">Narration</UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {loading ? (
                    <UITableLoading colSpan={7} rows={5} />
                  ) : sortedLedgerData.length === 0 ? (
                    <UITableEmpty
                      colSpan={7}
                      title="No ledger entries recorded"
                      description="No ledger entries recorded yet."
                    />
                  ) : (
                    sortedLedgerData.map((row, idx) => {
                      const rowDate = row.voucherDate || row.date || row.createdAt;
                      const rowVoucherType =
                        row.voucherId?.voucherType || row.voucherType || row.type || "SALE";
                      return (
                        <UITableRow key={row._id || idx}>
                          <UITableCell mono className="p-3 text-xs text-text-muted">
                            {rowDate ? new Date(rowDate).toLocaleDateString("en-IN") : "-"}
                          </UITableCell>
                          <UITableCell className="p-3 text-xs font-semibold text-text">
                            {rowVoucherType}
                          </UITableCell>
                          <UITableCell mono className="p-3 text-xs text-primary font-bold">
                            {row.voucherNumber || row.refNo || "-"}
                          </UITableCell>
                          <UITableCell align="right" mono className="p-3 text-xs text-error font-bold">
                            {row.debit ? `₹${formatCurrency(row.debit)}` : "-"}
                          </UITableCell>
                          <UITableCell align="right" mono className="p-3 text-xs text-primary font-bold">
                            {row.credit ? `₹${formatCurrency(row.credit)}` : "-"}
                          </UITableCell>
                          <UITableCell align="right" mono className="p-3 text-xs font-bold text-text">
                            {row.runningBalance !== undefined
                              ? `₹${formatCurrency(row.runningBalance)}`
                              : "-"}
                          </UITableCell>
                          <UITableCell className="p-3 text-xs text-text-muted max-w-[220px] truncate">
                            {row.narration || "-"}
                          </UITableCell>
                        </UITableRow>
                      );
                    })
                  )}
                </UITableBody>
              </UIScrollableTableCard>
            </div>
          )}
          </div>

          {/* ── 7. Modal Footer ────────────────────────────────────────────── */}
          <div className="shrink-0 flex items-center justify-end gap-2 pt-3 border-t border-border mt-3">
            <UIButton
              type="button"
              variant="ghost"
              size="md"
              onClick={onClose}
              className="px-5"
            >
              Close
            </UIButton>
          </div>
        </div>
      </UIModal>

      {/* Sub-modals for Receive Advance & Settle Credit directly from Statement */}
      {customer && (
        <>
          <CustomerAdvanceReceiptDialog
            isOpen={isAdvanceDialogOpen}
            onClose={() => setIsAdvanceDialogOpen(false)}
            customer={customer}
            onSuccess={handleSubActionSuccess}
          />

          <CustomerSettlementDialog
            isOpen={isSettlementDialogOpen}
            onClose={() => {
              setIsSettlementDialogOpen(false);
              setSelectedInvoiceIdForSettle(null);
            }}
            customer={customer}
            preselectedInvoiceId={selectedInvoiceIdForSettle}
            onSuccess={handleSubActionSuccess}
          />
        </>
      )}
    </>
  );
};

export default CustomerStatementLedgerDialog;
