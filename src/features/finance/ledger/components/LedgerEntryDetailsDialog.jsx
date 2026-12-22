import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIBadge,
  UIButton,
  UITabs,
  UIKeyValueList,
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
  Calendar,
  Clock,
  Copy,
  Check,
  TrendingUp,
  TrendingDown,
  Scale,
  Layers,
  ShieldCheck,
  BookOpen,
  FileText,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/constants";
import {
  formatCurrency,
  formatISTDate,
  formatISTTime,
  formatISTDateTime,
} from "@/utils";
import journalVoucherService from "@/features/finance/journal-vouchers/services/journalVoucherService";
import {
  getAccountNatureMeta,
  resolveEntityId,
} from "../constants/accountNatureMeta";

const VOUCHER_TYPE_META = {
  SALE: { label: "Sales", color: "success" },
  SALES: { label: "Sales", color: "success" },
  SALE_RETURN: { label: "Sales Return", color: "warning" },
  PURCHASE: { label: "Purchase", color: "info" },
  PURCHASE_RETURN: { label: "Purchase Return", color: "warning" },
  RECEIPT: { label: "Receipt", color: "primary" },
  CUSTOMER_RECEIPT: { label: "Customer Receipt", color: "primary" },
  PAYMENT: { label: "Payment", color: "error" },
  CONTRA: { label: "Contra Transfer", color: "info" },
  EXPENSE: { label: "Expense", color: "error" },
  CREDIT_NOTE: { label: "Credit Note", color: "warning" },
  OPENING_BALANCE: { label: "Opening Balance", color: "neutral" },
  JOURNAL: { label: "Journal", color: "neutral" },
};

const VOUCHER_STATUS_META = {
  POSTED: { label: "POSTED", color: "success" },
  APPROVED: { label: "APPROVED", color: "info" },
  PENDING_APPROVAL: { label: "PENDING", color: "warning" },
  DRAFT: { label: "DRAFT", color: "neutral" },
  CANCELLED: { label: "CANCELLED", color: "error" },
  REVERSED: { label: "REVERSED", color: "warning" },
};

const formatActorLabel = (userObj, fallback = "System") => {
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

export const LedgerEntryDetailsDialog = ({ isOpen, onClose, entry }) => {
  const navigate = useNavigate();
  const { accountId: currentRouteAccountId } = useParams();

  const [activeTab, setActiveTab] = useState("lines");
  const [copiedKey, setCopiedKey] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [voucherFetchState, setVoucherFetchState] = useState({
    voucherId: null,
    data: null,
    error: null,
  });

  const voucherId = useMemo(() => {
    if (!entry) return null;
    if (entry.voucherId && typeof entry.voucherId === "object") {
      return entry.voucherId._id || null;
    }
    return entry.voucherId || null;
  }, [entry]);

  useEffect(() => {
    if (!isOpen || !voucherId) return;

    let isMounted = true;
    journalVoucherService
      .getJournalVoucherById(voucherId)
      .then((res) => {
        if (!isMounted) return;
        const data = res.data?.data || res.data || null;
        setVoucherFetchState({ voucherId, data, error: null });
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error("Failed to load journal voucher lines:", err);
        setVoucherFetchState({
          voucherId,
          data: null,
          error: "Could not retrieve full voucher balancing lines.",
        });
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, voucherId]);

  if (!isOpen || !entry) return null;

  const isLoadingVoucher = Boolean(
    voucherId && voucherFetchState.voucherId !== voucherId
  );
  const voucherDetails =
    voucherFetchState.voucherId === voucherId ? voucherFetchState.data : null;
  const fetchError =
    voucherFetchState.voucherId === voucherId ? voucherFetchState.error : null;

  const debitVal = Number(entry.debit) || 0;
  const creditVal = Number(entry.credit) || 0;
  const runningBal = Number(entry.runningBalance) || 0;
  const isDebitBal = runningBal >= 0;
  const isDebitEntry = debitVal > 0;
  const entryAmount = isDebitEntry ? debitVal : creditVal;

  const accountObj =
    entry.accountId && typeof entry.accountId === "object"
      ? entry.accountId
      : null;
  const voucherObj =
    voucherDetails ||
    (entry.voucherId && typeof entry.voucherId === "object"
      ? entry.voucherId
      : null);
  const companyObj =
    (voucherObj?.companyId && typeof voucherObj.companyId === "object"
      ? voucherObj.companyId
      : null) ||
    (entry.companyId && typeof entry.companyId === "object"
      ? entry.companyId
      : null);

  const vNumber = entry.voucherNumber || voucherObj?.voucherNumber || "VCH-ENTRY";
  const rawVoucherType = String(voucherObj?.voucherType || "JOURNAL").toUpperCase();
  const voucherTypeMeta =
    VOUCHER_TYPE_META[rawVoucherType] || { label: rawVoucherType, color: "neutral" };
  const voucherStatus = String(voucherObj?.status || "POSTED").toUpperCase();
  const voucherStatusMeta =
    VOUCHER_STATUS_META[voucherStatus] || { label: voucherStatus, color: "neutral" };

  const referenceNo = voucherObj?.referenceNumber || null;
  const voucherNarration = voucherObj?.narration || null;
  const entryNarration = entry.narration || null;
  const natureMeta = getAccountNatureMeta(accountObj?.accountNature || "ASSET");

  const linesList = Array.isArray(voucherDetails?.lines) ? voucherDetails.lines : [];
  const totalDebit =
    linesList.length > 0
      ? linesList.reduce((acc, l) => acc + (Number(l.debit) || 0), 0)
      : Number(voucherObj?.totalDebit || 0);
  const totalCredit =
    linesList.length > 0
      ? linesList.reduce((acc, l) => acc + (Number(l.credit) || 0), 0)
      : Number(voucherObj?.totalCredit || 0);
  const isBalanced =
    (linesList.length > 0 || totalDebit > 0 || totalCredit > 0) &&
    Math.abs(totalDebit - totalCredit) < 0.01;

  const targetAccountId = resolveEntityId(accountObj || entry.accountId);
  const canOpenTargetAccount = Boolean(
    targetAccountId && String(targetAccountId) !== String(currentRouteAccountId || "")
  );

  const handleNavigateAccount = (acc) => {
    const accId = resolveEntityId(acc);
    if (!accId) return;
    const nat = (typeof acc === "object" && acc.accountNature) || "ASSET";
    const grpId = (typeof acc === "object" && resolveEntityId(acc.accountGroupId)) || "all";
    onClose?.();
    navigate(ROUTES.LEDGER_ACCOUNT_ENTRIES(nat, grpId, accId), {
      state: { account: typeof acc === "object" ? acc : { _id: accId } },
    });
  };

  const handleCopy = (e, text, key) => {
    e?.stopPropagation();
    if (!text || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleCopySummary = () => {
    if (!navigator?.clipboard) return;
    const lines = [
      `General Ledger Entry: ${vNumber}`,
      `Date (IST): ${formatISTDateTime(entry.voucherDate)}`,
      `Account: ${accountObj?.accountName || "Account"} (${accountObj?.accountCode || "—"})`,
      `Type: ${rawVoucherType} | Status: ${voucherStatus}`,
      `Posting: ${isDebitEntry ? "Debit (Dr)" : "Credit (Cr)"} ${formatCurrency(entryAmount)}`,
      `Running Balance: ${formatCurrency(Math.abs(runningBal))} ${isDebitBal ? "DR" : "CR"}`,
      referenceNo ? `Reference: ${referenceNo}` : null,
      entryNarration ? `Narration: ${entryNarration}` : null,
    ].filter(Boolean);

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 1800);
  };

  const handleClose = () => {
    setActiveTab("lines");
    onClose?.();
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={handleClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {/* Header matching Employee & Salary Dialog proportions */}
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>General Ledger Entry</UIModalTitle>
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
            {vNumber}
          </span>
          <UIBadge size="xs" color={voucherTypeMeta.color} variant="soft">
            {voucherTypeMeta.label}
          </UIBadge>
          <UIBadge size="xs" color={voucherStatusMeta.color} variant="dot">
            {voucherStatusMeta.label}
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${accountObj?.accountName || "Ledger Account"}${
            accountObj?.accountCode ? ` (${accountObj.accountCode})` : ""
          } · ${formatISTDate(entry.voucherDate)}${
            companyObj?.name ? ` · ${companyObj.name}` : ""
          }`}
        </UIModalDescription>
      </UIModalHeader>

      {/* Main 2-Column Landscape Body */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {/* Identity & Posting Card */}
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                <BookOpen className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm font-bold text-text truncate leading-snug"
                  title={accountObj?.accountName || "Ledger Account"}
                >
                  {accountObj?.accountName || "Ledger Account"}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                    {accountObj?.accountCode || "LEDGER"}
                  </span>
                  <UIBadge size="xs" color={natureMeta.badgeColor} variant="soft">
                    {natureMeta.shortLabel}
                  </UIBadge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Date (IST)
                </div>
                <div className="font-mono font-semibold text-text truncate mt-0.5 inline-flex items-center gap-1">
                  <Calendar className="size-3 shrink-0 text-text-muted" />
                  <span>{formatISTDate(entry.voucherDate)}</span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Time (IST)
                </div>
                <div className="font-mono font-medium text-text truncate mt-0.5 inline-flex items-center gap-1">
                  <Clock className="size-3 shrink-0 text-text-muted" />
                  <span>{formatISTTime(entry.voucherDate) || "Recorded"}</span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Flow Side
                </div>
                <div
                  className={cn(
                    "font-semibold truncate mt-0.5 inline-flex items-center gap-1",
                    isDebitEntry ? "text-primary" : "text-warning"
                  )}
                >
                  {isDebitEntry ? (
                    <TrendingUp className="size-3 shrink-0" />
                  ) : (
                    <TrendingDown className="size-3 shrink-0" />
                  )}
                  <span>{isDebitEntry ? "Debit (Dr)" : "Credit (Cr)"}</span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Category
                </div>
                <div className="font-medium text-text truncate mt-0.5">
                  {accountObj?.accountCategory || "GENERAL"}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-muted">
                  {isDebitEntry ? "Entry Debit (Dr)" : "Entry Credit (Cr)"}
                </span>
                <span
                  className={cn(
                    "text-base font-bold font-mono tabular-nums shrink-0",
                    isDebitEntry ? "text-primary" : "text-warning"
                  )}
                >
                  {formatCurrency(entryAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60 text-[11px]">
                <span className="text-text-muted font-medium">Running Balance</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono font-bold tabular-nums text-text">
                    {formatCurrency(Math.abs(runningBal))}
                  </span>
                  <UIBadge
                    size="xs"
                    variant="soft"
                    color={isDebitBal ? "info" : "warning"}
                  >
                    {isDebitBal ? "DR" : "CR"}
                  </UIBadge>
                </div>
              </div>
            </div>
          </div>

          {/* 2x2 Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Debit (Dr)</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-primary">
                {formatCurrency(debitVal)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Credit (Cr)</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-warning">
                {formatCurrency(creditVal)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Voucher Total</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {formatCurrency(Math.max(totalDebit, totalCredit, entryAmount))}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Journal Lines</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {isLoadingVoucher ? "..." : `${linesList.length} Row(s)`}
              </div>
            </div>
          </div>

          {/* Quick Copy Identifiers */}
          <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
              Quick Copy Details
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={(e) => handleCopy(e, vNumber, "voucherNo")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
              >
                {copiedKey === "voucherNo" ? (
                  <Check className="size-3 text-success" />
                ) : (
                  <Copy className="size-3" />
                )}
                <strong className="font-mono text-text">{vNumber}</strong>
              </button>
              {referenceNo && (
                <button
                  type="button"
                  onClick={(e) => handleCopy(e, referenceNo, "refNo")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "refNo" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{referenceNo}</strong>
                </button>
              )}
              {accountObj?.accountCode && (
                <button
                  type="button"
                  onClick={(e) => handleCopy(e, accountObj.accountCode, "accCode")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                >
                  {copiedKey === "accCode" ? (
                    <Check className="size-3 text-success" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  <strong className="font-mono text-text">{accountObj.accountCode}</strong>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Right Detail Column — tabs/banner pinned, tables scroll internally */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {/* Cancellation Warning Banner if Cancelled */}
          {voucherStatus === "CANCELLED" && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft/60 p-3 text-xs text-error flex items-start gap-2.5">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  Voucher Cancelled
                  {voucherObj?.cancelledAt
                    ? ` on ${formatISTDateTime(voucherObj.cancelledAt)}`
                    : ""}
                </div>
                {voucherObj?.cancellationReason && (
                  <div className="mt-0.5">{voucherObj.cancellationReason}</div>
                )}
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
                  id: "lines",
                  label: "Double-Entry Journal",
                  icon: <Layers className="size-3.5" />,
                  badge: linesList.length || undefined,
                },
                {
                  id: "context",
                  label: "Voucher Context & Audit",
                  icon: <FileText className="size-3.5" />,
                },
              ]}
            />
          </div>

          {activeTab === "lines" ? (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
              {/* Narration Card */}
              <div className="shrink-0 rounded-2xl border border-border bg-surface p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                    <FileText className="size-3.5" />
                    Entry & Voucher Narration
                  </span>
                  {referenceNo && (
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-alt border border-border text-text">
                      Ref: {referenceNo}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-[13px] text-text leading-relaxed bg-surface-alt/40 border border-border/60 rounded-xl px-3.5 py-2.5">
                  {entryNarration || voucherNarration || "Direct General Ledger posting."}
                </p>
                {voucherNarration && entryNarration && voucherNarration !== entryNarration && (
                  <div className="text-[11.5px] text-text-muted pt-1">
                    <span className="font-semibold text-text">Voucher Memo: </span>
                    <span>{voucherNarration}</span>
                  </div>
                )}
              </div>

              {/* Balanced Double-Entry Journal Lines (scrolls inside table with floating overlay scrollbar) */}
              <UIScrollableTableCard
                className="flex-1 min-h-0"
                header={
                  <>
                    <div className="flex items-center gap-2 min-w-0">
                      <Scale className="size-4 text-primary shrink-0" />
                      <span className="font-bold text-text">
                        Complete Double-Entry Journal Lines
                      </span>
                      <span className="text-text-muted font-mono hidden sm:inline">
                        ({vNumber})
                      </span>
                    </div>
                    {isBalanced && (
                      <UIBadge size="xs" color="success" variant="soft">
                        <ShieldCheck className="size-3" />
                        Balanced (Dr = Cr)
                      </UIBadge>
                    )}
                  </>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0">
                    <UITableHead align="center" className="w-12 py-2.5 px-4 text-[10.5px]">
                      #
                    </UITableHead>
                    <UITableHead className="py-2.5 px-4 text-[10.5px]">
                      Ledger Account
                    </UITableHead>
                    <UITableHead align="right" className="w-32 py-2.5 px-4 text-[10.5px]">
                      Debit (₹ Dr)
                    </UITableHead>
                    <UITableHead align="right" className="w-32 py-2.5 px-4 text-[10.5px]">
                      Credit (₹ Cr)
                    </UITableHead>
                    <UITableHead className="min-w-[160px] py-2.5 px-4 text-[10.5px]">
                      Line Memo
                    </UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {isLoadingVoucher ? (
                    <UITableLoading colSpan={5} rows={4} />
                  ) : fetchError ? (
                    <UITableRow hoverable={false}>
                      <UITableCell colSpan={5} className="py-8 text-center text-xs text-warning">
                        {fetchError}
                      </UITableCell>
                    </UITableRow>
                  ) : linesList.length === 0 ? (
                    <UITableEmpty
                      colSpan={5}
                      title="No journal lines found"
                      description="No separate journal lines available for this entry."
                    />
                  ) : (
                    linesList.map((line, idx) => {
                      const lAcc =
                        line.accountId && typeof line.accountId === "object"
                          ? line.accountId
                          : null;
                      const lDebit = Number(line.debit) || 0;
                      const lCredit = Number(line.credit) || 0;
                      const lineAccId = resolveEntityId(line.accountId);
                      const isCurrentAccount =
                        Boolean(targetAccountId) &&
                        String(lineAccId) === String(targetAccountId);
                      const isNavigable = Boolean(
                        lineAccId && String(lineAccId) !== String(currentRouteAccountId || "")
                      );

                      return (
                        <UITableRow
                          key={line._id || idx}
                          selected={isCurrentAccount}
                          className={cn(isCurrentAccount && "font-semibold")}
                        >
                          <UITableCell align="center" mono className="py-2.5 px-4 text-xs text-text-muted">
                            {idx + 1}
                          </UITableCell>
                          <UITableCell className="py-2.5 px-4 text-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {isNavigable ? (
                                <button
                                  type="button"
                                  onClick={() => handleNavigateAccount(lAcc || lineAccId)}
                                  className="inline-flex items-center gap-1.5 text-left group cursor-pointer"
                                  title="Open Ledger Statement for this account"
                                >
                                  <span className="font-semibold text-text group-hover:text-primary group-hover:underline">
                                    {lAcc?.accountName || "Account"}
                                  </span>
                                  {lAcc?.accountCode && (
                                    <span className="font-mono text-[10.5px] text-text-muted font-normal">
                                      ({lAcc.accountCode})
                                    </span>
                                  )}
                                  <ExternalLink className="size-3 text-primary opacity-70 group-hover:opacity-100" />
                                </button>
                              ) : (
                                <>
                                  <span className="font-semibold text-text">
                                    {lAcc?.accountName || "Account"}
                                  </span>
                                  {lAcc?.accountCode && (
                                    <span className="font-mono text-[10.5px] text-text-muted font-normal">
                                      ({lAcc.accountCode})
                                    </span>
                                  )}
                                </>
                              )}
                              {isCurrentAccount && (
                                <UIBadge size="xs" color="primary" variant="soft">
                                  Active Row
                                </UIBadge>
                              )}
                            </div>
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2.5 px-4 text-xs">
                            {lDebit > 0 ? (
                              <span className="font-semibold text-primary">
                                {formatCurrency(lDebit)}
                              </span>
                            ) : (
                              <span className="text-text-muted/50">—</span>
                            )}
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2.5 px-4 text-xs">
                            {lCredit > 0 ? (
                              <span className="font-semibold text-warning">
                                {formatCurrency(lCredit)}
                              </span>
                            ) : (
                              <span className="text-text-muted/50">—</span>
                            )}
                          </UITableCell>
                          <UITableCell className="py-2.5 px-4 text-text-muted text-[11px] max-w-[240px]">
                            <span className="line-clamp-2">{line.narration || "—"}</span>
                          </UITableCell>
                        </UITableRow>
                      );
                    })
                  )}
                </UITableBody>
                {!isLoadingVoucher && !fetchError && linesList.length > 0 && (
                  <tfoot className="sticky bottom-0 z-10 font-semibold text-xs">
                    <tr>
                      <td colSpan={2} className="py-2.5 px-4 border-t border-border bg-surface-alt text-text-muted">
                        Voucher Totals
                      </td>
                      <td className="py-2.5 px-4 border-t border-border bg-surface-alt text-right font-mono tabular-nums text-primary">
                        {formatCurrency(totalDebit)}
                      </td>
                      <td className="py-2.5 px-4 border-t border-border bg-surface-alt text-right font-mono tabular-nums text-warning">
                        {formatCurrency(totalCredit)}
                      </td>
                      <td className="py-2.5 px-4 border-t border-border bg-surface-alt text-[11px] text-text-muted">
                        {isBalanced ? "Balanced (Dr = Cr)" : "Check totals"}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </UIScrollableTableCard>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5 grid grid-cols-1 xl:grid-cols-2 gap-4 content-start">
              <UIKeyValueList
                title="Ledger Entry & Classification"
                layout="bordered"
                size="sm"
                items={[
                  { label: "Voucher Number", value: vNumber, mono: true, copyable: true },
                  { label: "Voucher Type", value: `${voucherTypeMeta.label} (${rawVoucherType})` },
                  {
                    label: "Reference Document",
                    value: referenceNo || "Direct Ledger Posting",
                    mono: Boolean(referenceNo),
                    copyable: Boolean(referenceNo),
                  },
                  { label: "Posting Status", value: voucherStatus },
                  {
                    label: "Target Account",
                    value: canOpenTargetAccount ? (
                      <button
                        type="button"
                        onClick={() => handleNavigateAccount(accountObj || targetAccountId)}
                        className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium cursor-pointer text-left"
                      >
                        <span>
                          {accountObj?.accountName || "Account"} (
                          {accountObj?.accountCode || "—"})
                        </span>
                        <ExternalLink className="size-3 shrink-0" />
                      </button>
                    ) : (
                      `${accountObj?.accountName || "Account"} (${
                        accountObj?.accountCode || "—"
                      })`
                    ),
                  },
                  {
                    label: "Nature / Category",
                    value: `${accountObj?.accountNature || "—"} · ${
                      accountObj?.accountCategory || "GENERAL"
                    }`,
                  },
                  {
                    label: "Company Scope",
                    value: companyObj?.name
                      ? `${companyObj.name}${companyObj.code ? ` (${companyObj.code})` : ""}`
                      : "—",
                  },
                  {
                    label: "Voucher Date (IST)",
                    value: formatISTDateTime(entry.voucherDate),
                    icon: <Calendar className="size-3 text-text-muted" />,
                    mono: true,
                  },
                ]}
              />

              <UIKeyValueList
                title="Workflow Audit & Identifiers"
                layout="bordered"
                size="sm"
                items={[
                  {
                    label: "Created By",
                    value: formatActorLabel(voucherObj?.createdBy),
                  },
                  {
                    label: "Voucher Created (IST)",
                    value: voucherObj?.createdAt
                      ? formatISTDateTime(voucherObj.createdAt)
                      : formatISTDateTime(entry.createdAt),
                    mono: true,
                  },
                  {
                    label: "Posted By",
                    value: formatActorLabel(voucherObj?.postedBy, "Auto-Posted"),
                  },
                  {
                    label: "Posted At (IST)",
                    value: voucherObj?.postedAt
                      ? formatISTDateTime(voucherObj.postedAt)
                      : "—",
                    mono: true,
                  },
                  ...(voucherObj?.cancelledAt || voucherObj?.cancelledBy
                    ? [
                        {
                          label: "Cancelled By / At",
                          value: `${formatActorLabel(voucherObj.cancelledBy)} · ${formatISTDateTime(
                            voucherObj.cancelledAt
                          )}`,
                        },
                      ]
                    : []),
                  ...(voucherObj?.reversedFromVoucherId
                    ? [
                        {
                          label: "Reversed From Voucher",
                          value:
                            typeof voucherObj.reversedFromVoucherId === "object"
                              ? `${voucherObj.reversedFromVoucherId.voucherNumber} (${formatISTDate(
                                  voucherObj.reversedFromVoucherId.voucherDate
                                )})`
                              : String(voucherObj.reversedFromVoucherId),
                          mono: true,
                        },
                      ]
                    : []),
                  {
                    label: "Ledger Entry ID",
                    value: entry._id || "—",
                    mono: true,
                    copyable: Boolean(entry._id),
                  },
                  {
                    label: "Voucher ID",
                    value: voucherId || "—",
                    mono: true,
                    copyable: Boolean(voucherId),
                  },
                ]}
              />
            </div>
          )}
        </div>
      </div>

      {/* Footer matching Employee & Salary Dialog proportions */}
      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            variant="outline"
            size="sm"
            onClick={handleCopySummary}
            startIcon={
              copiedSummary ? (
                <Check className="size-3.5 text-success" />
              ) : (
                <Copy className="size-3.5" />
              )
            }
          >
            {copiedSummary ? "Copied Summary" : "Copy Summary"}
          </UIButton>

          {canOpenTargetAccount && (
            <UIButton
              variant="outline"
              size="sm"
              onClick={() => handleNavigateAccount(accountObj || targetAccountId)}
              startIcon={<BookOpen className="size-3.5 text-primary" />}
            >
              Open Account Statement
            </UIButton>
          )}
        </div>

        <UIButton variant="primary" size="sm" onClick={handleClose}>
          Close
        </UIButton>
      </UIModalFooter>
    </UIModal>
  );
};

export default LedgerEntryDetailsDialog;
