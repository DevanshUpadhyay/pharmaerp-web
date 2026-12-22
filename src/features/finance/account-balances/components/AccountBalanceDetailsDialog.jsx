import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  BookOpen,
  RefreshCw,
  Copy,
  Check,
  Calendar,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Layers,
  Info,
  ReceiptText,
  Lock,
  ExternalLink,
  Pencil,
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
  UISkeleton,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIInfiniteScroll,
  UIScrollableTableCard,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/constants";
import {
  formatCurrency,
  formatISTDate,
  formatISTTime,
  formatISTDateTime,
} from "@/utils";
import accountBalanceService from "../services/accountBalanceService";
import ledgerService from "@/features/finance/ledger/services/ledgerService";
import {
  getAccountNatureMeta,
  resolveEntityId,
} from "@/features/finance/ledger/constants/accountNatureMeta";

const formatActor = (userObj, fallback = "System") => {
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

export const AccountBalanceDetailsDialog = ({
  isOpen,
  onClose,
  accountId,
  onRecalculateSuccess,
  onEditAccount,
}) => {
  const navigate = useNavigate();
  const { accountId: currentRouteAccountId } = useParams();

  const entriesScrollRef = useRef(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [balanceState, setBalanceState] = useState({
    targetId: null,
    data: null,
    error: null,
  });
  const [recentState, setRecentState] = useState({
    targetId: null,
    entries: [],
    total: 0,
    page: 1,
    hasMore: false,
    isLoadingMore: false,
  });
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadAccountOverview = useCallback(async (targetAccId) => {
    if (!targetAccId) return;
    try {
      const [balRes, ledgerRes] = await Promise.all([
        accountBalanceService.getAccountBalanceByAccountId(targetAccId),
        ledgerService
          .getLedger({
            accountId: targetAccId,
            page: 1,
            limit: 25,
            sort: "-updatedAt -createdAt",
          })
          .catch(() => null),
      ]);

      const balData = balRes.data?.data || balRes.data || null;
      setBalanceState({ targetId: targetAccId, data: balData, error: null });

      if (ledgerRes) {
        const lData = ledgerRes.data?.data || ledgerRes.data || {};
        const rows = Array.isArray(lData.entries) ? lData.entries : [];
        const total = Number(lData.total || rows.length);
        setRecentState({
          targetId: targetAccId,
          entries: rows,
          total,
          page: 1,
          hasMore: rows.length < total,
          isLoadingMore: false,
        });
      } else {
        setRecentState({
          targetId: targetAccId,
          entries: [],
          total: 0,
          page: 1,
          hasMore: false,
          isLoadingMore: false,
        });
      }
    } catch (err) {
      console.error("Failed to load account details:", err);
      const msg = err.response?.data?.message || "Failed to load account details.";
      setBalanceState({ targetId: targetAccId, data: null, error: msg });
    }
  }, []);

  const handleLoadMoreEntries = useCallback(async () => {
    if (
      !accountId ||
      recentState.targetId !== accountId ||
      recentState.isLoadingMore ||
      !recentState.hasMore
    ) {
      return;
    }
    const nextPage = (recentState.page || 1) + 1;
    setRecentState((prev) => ({ ...prev, isLoadingMore: true }));
    try {
      const res = await ledgerService.getLedger({
        accountId,
        page: nextPage,
        limit: 25,
        sort: "-updatedAt -createdAt",
      });
      const lData = res.data?.data || res.data || {};
      const nextRows = Array.isArray(lData.entries) ? lData.entries : [];
      const total = Number(lData.total || 0);
      setRecentState((prev) => {
        if (prev.targetId !== accountId) return prev;
        const merged = [...prev.entries, ...nextRows];
        return {
          ...prev,
          entries: merged,
          total: total || merged.length,
          page: nextPage,
          hasMore: nextRows.length > 0 && merged.length < (total || merged.length),
          isLoadingMore: false,
        };
      });
    } catch {
      setRecentState((prev) => ({ ...prev, isLoadingMore: false }));
    }
  }, [accountId, recentState]);

  useEffect(() => {
    if (!isOpen || !accountId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAccountOverview(accountId);
    });
    return () => {
      active = false;
    };
  }, [isOpen, accountId, loadAccountOverview]);

  const handleRecalculate = async () => {
    if (!accountId || isRecalculating) return;
    setIsRecalculating(true);
    setFeedback(null);
    try {
      await accountBalanceService.recalculateAccountBalance(accountId);
      await loadAccountOverview(accountId);
      setFeedback({
        type: "success",
        message: "Account balance & running ledger recalculated and verified in IST.",
      });
      onRecalculateSuccess?.(accountId);
    } catch (err) {
      console.error("Recalculate balance error:", err);
      const msg = err.response?.data?.message || "Failed to recalculate balance.";
      setFeedback({ type: "error", message: msg });
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleCopy = (val, key) => {
    if (!val || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(val));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleClose = () => {
    if (isRecalculating) return;
    setActiveTab("overview");
    setFeedback(null);
    onClose?.();
  };

  if (!isOpen) return null;

  const isLoading = Boolean(accountId && balanceState.targetId !== accountId);
  const balanceDetails = balanceState.targetId === accountId ? balanceState.data : null;
  const loadError = balanceState.targetId === accountId ? balanceState.error : null;

  const recentEntries = recentState.targetId === accountId ? recentState.entries : [];
  const totalTxns = recentState.targetId === accountId ? recentState.total : 0;
  const hasMoreEntries = recentState.targetId === accountId ? recentState.hasMore : false;
  const isLoadingMoreEntries =
    recentState.targetId === accountId ? recentState.isLoadingMore : false;

  const account =
    balanceDetails?.accountId && typeof balanceDetails.accountId === "object"
      ? balanceDetails.accountId
      : {};
  const accName = account.accountName || "Account Details";
  const accCode = account.accountCode || "—";
  const accNature = String(account.accountNature || "ASSET").toUpperCase();
  const natureMeta = getAccountNatureMeta(accNature);
  const NatureIcon = natureMeta.icon || BookOpen;
  const accCategory = account.accountCategory || "GENERAL";
  const accGroup =
    account.accountGroupId && typeof account.accountGroupId === "object"
      ? account.accountGroupId
      : null;
  const companyObj =
    balanceDetails?.companyId && typeof balanceDetails.companyId === "object"
      ? balanceDetails.companyId
      : null;

  const openingBal = Number(account.openingBalance || 0);
  const openingType = String(account.openingBalanceType || "dr").toLowerCase();
  const isSystemAccount = Boolean(account.isSystemAccount);
  const accountStatus = String(account.status || "active").toLowerCase();

  const debitTotal = Number(balanceDetails?.debitTotal || 0);
  const creditTotal = Number(balanceDetails?.creditTotal || 0);
  const balance = Number(balanceDetails?.balance || 0);
  const balanceType = String(balanceDetails?.balanceType || "dr").toLowerCase();
  const isDebit = balanceType === "dr";

  const resolvedGroupId = resolveEntityId(account.accountGroupId) || "all";
  const canOpenStatement = Boolean(
    accountId && String(accountId) !== String(currentRouteAccountId || "")
  );

  const handleOpenStatement = () => {
    if (!accountId) return;
    handleClose();
    navigate(ROUTES.LEDGER_ACCOUNT_ENTRIES(accNature, resolvedGroupId, accountId), {
      state: { account, group: accGroup },
    });
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={handleClose}
      closeOnBackdrop={!isRecalculating}
      closeOnEsc={!isRecalculating}
      showCloseButton={!isRecalculating}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {/* Header matching Employee & Salary Dialog proportions */}
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>{accName}</UIModalTitle>
          {accCode !== "—" && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {accCode}
            </span>
          )}
          <UIBadge size="xs" color={natureMeta.badgeColor} variant="soft">
            {accNature}
          </UIBadge>
          <UIBadge size="xs" color="neutral" variant="outline">
            {accCategory}
          </UIBadge>
          <UIBadge
            size="xs"
            color={accountStatus === "inactive" ? "error" : "success"}
            variant="dot"
          >
            {accountStatus === "inactive" ? "Inactive" : "Active"}
          </UIBadge>
        </div>
        <UIModalDescription>
          {accGroup?.groupName
            ? `Group: ${accGroup.groupName}${accGroup.groupCode ? ` (${accGroup.groupCode})` : ""}${
                companyObj?.name ? ` · ${companyObj.name}` : ""
              }`
            : `Live ledger standing, double-entry turnover & reconciliation${
                companyObj?.name ? ` · ${companyObj.name}` : ""
              }`}
        </UIModalDescription>
      </UIModalHeader>

      {/* Main 2-Column Landscape Body */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              <UISkeleton className="h-44 rounded-2xl" />
              <div className="grid grid-cols-2 gap-2.5">
                <UISkeleton className="h-16 rounded-xl" />
                <UISkeleton className="h-16 rounded-xl" />
              </div>
              <UISkeleton className="h-24 rounded-xl" />
            </div>
          ) : (
            <>
              {/* Account Identity Summary Card */}
              <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                    <NatureIcon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-text truncate leading-snug">
                      {accName}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                        {accCode}
                      </span>
                      {isSystemAccount && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-border bg-surface-alt text-[10px] font-semibold text-text-muted">
                          <Lock className="size-2.5" />
                          System
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Nature
                    </div>
                    <div className="font-semibold text-text truncate mt-0.5">{accNature}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Category
                    </div>
                    <div className="font-medium text-text truncate mt-0.5">{accCategory}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Group
                    </div>
                    <div className="font-medium text-text truncate mt-0.5">
                      {accGroup?.groupName || "General"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Entries
                    </div>
                    <div className="font-mono font-semibold text-text truncate mt-0.5">
                      {totalTxns || recentEntries.length} Txn(s)
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
                  <div className="text-[10.5px] font-medium text-text-muted">
                    Effective Closing Balance
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lg font-extrabold font-mono tabular-nums text-text">
                      {formatCurrency(balance)}
                    </span>
                    <UIBadge
                      size="xs"
                      variant="solid"
                      color={isDebit ? "info" : "warning"}
                    >
                      {isDebit ? "DR" : "CR"}
                    </UIBadge>
                  </div>
                </div>
              </div>

              {/* 2x2 Summary KPI Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Debit Turnover</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-primary">
                    {formatCurrency(debitTotal)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Credit Turnover</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-warning">
                    {formatCurrency(creditTotal)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Opening Bal</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                    {formatCurrency(openingBal)}{" "}
                    <span className="text-[10px] uppercase text-text-muted">{openingType}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Last Activity</div>
                  <div className="mt-1 text-xs font-semibold text-text truncate">
                    {balanceDetails?.lastTransactionAt
                      ? formatISTDate(balanceDetails.lastTransactionAt)
                      : "No postings"}
                  </div>
                </div>
              </div>

              {/* Quick Copy Details */}
              <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                  Quick Copy Details
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {accCode && accCode !== "—" && (
                    <button
                      type="button"
                      onClick={() => handleCopy(accCode, "accCode")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "accCode" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{accCode}</strong>
                    </button>
                  )}
                  {accountId && (
                    <button
                      type="button"
                      onClick={() => handleCopy(accountId, "accId")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "accId" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">ID: {String(accountId).slice(-6)}</strong>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </aside>

        {/* Right Fixed-Height Tab Column (Table tabs scroll strictly inside table) */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 h-full flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {feedback && (
            <div
              className={cn(
                "shrink-0 flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold",
                feedback.type === "success"
                  ? "bg-success-soft/60 border-success/30 text-success"
                  : "bg-error-soft/60 border-error/30 text-error"
              )}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {loadError && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft/50 p-3 text-xs text-error">
              {loadError}
            </div>
          )}

          {isLoading ? (
            <div className="space-y-4 flex-1 min-h-0 overflow-hidden">
              <UISkeleton className="h-10 w-80 rounded-xl" />
              <UISkeleton className="h-36 rounded-2xl" />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UISkeleton className="h-52 rounded-xl" />
                <UISkeleton className="h-52 rounded-xl" />
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden gap-4">
              <UITabs
                activeTab={activeTab}
                onChange={setActiveTab}
                size="sm"
                className="shrink-0"
                tabs={[
                  {
                    id: "overview",
                    label: "Balance Sheet & Classification",
                    icon: <Scale className="size-3.5" />,
                  },
                  {
                    id: "entries",
                    label: "Recent Ledger Entries",
                    icon: <ReceiptText className="size-3.5" />,
                    badge: totalTxns || recentEntries.length || undefined,
                  },
                ]}
              />

              {activeTab === "overview" ? (
                <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
                  {/* Hero Standing Banner */}
                  <div
                    className={cn(
                      "rounded-2xl p-4 sm:p-5 border shadow-2xs",
                      isDebit
                        ? "bg-primary-soft/35 border-primary/25"
                        : "bg-warning-soft/35 border-warning/25"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                          <Scale className="size-3.5" />
                          Verified Ledger Standing
                        </div>
                        <div className="flex items-baseline gap-2.5 mt-1.5">
                          <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-text tabular-nums">
                            {formatCurrency(balance)}
                          </span>
                          <UIBadge
                            variant="solid"
                            color={isDebit ? "info" : "warning"}
                            size="xs"
                          >
                            {isDebit ? "DEBIT (DR)" : "CREDIT (CR)"}
                          </UIBadge>
                        </div>
                        <p className="text-xs text-text-muted mt-1.5">
                          {accNature === "ASSET"
                            ? isDebit
                              ? "Asset balance held / Customer receivable (Dr)"
                              : "Credit position on asset account (over-received / contra)"
                            : accNature === "LIABILITY"
                              ? !isDebit
                                ? "Liability payable balance (Supplier or Tax owed Cr)"
                                : "Debit position on liability account (advance paid / debit note)"
                              : `${accNature} standing · Normal rule: ${natureMeta.normalLabel}`}
                        </p>
                      </div>

                      <div className="size-11 rounded-2xl border border-border bg-surface flex items-center justify-center shrink-0">
                        {isDebit ? (
                          <ArrowUpRight className="size-5 text-primary" />
                        ) : (
                          <ArrowDownRight className="size-5 text-warning" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Two-Column Metadata & Audit Grid (matching Employee/Salary Dialog) */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <UIKeyValueList
                      title="Chart of Accounts Model Details"
                      layout="bordered"
                      size="sm"
                      items={[
                        { label: "Account Name", value: accName },
                        { label: "Account Code", value: accCode, mono: true, copyable: accCode !== "—" },
                        {
                          label: "Account Group",
                          value: accGroup?.groupName
                            ? `${accGroup.groupName}${accGroup.groupCode ? ` (${accGroup.groupCode})` : ""}`
                            : "—",
                        },
                        { label: "Account Nature", value: accNature },
                        { label: "Account Category", value: accCategory },
                        {
                          label: "Opening Balance",
                          value: `${formatCurrency(openingBal)} ${openingType.toUpperCase()}`,
                          mono: true,
                        },
                        {
                          label: "Control Type",
                          value: isSystemAccount
                            ? "System Protected (Auto-Seeded)"
                            : "Custom Chart Account",
                        },
                        {
                          label: "Status",
                          value: accountStatus === "inactive" ? "Inactive" : "Active",
                        },
                      ]}
                    />

                    <UIKeyValueList
                      title="Turnover, Rule & IST Audit"
                      layout="bordered"
                      size="sm"
                      items={[
                        {
                          label: "Debit Turnover (Dr)",
                          value: formatCurrency(debitTotal),
                          mono: true,
                        },
                        {
                          label: "Credit Turnover (Cr)",
                          value: formatCurrency(creditTotal),
                          mono: true,
                        },
                        {
                          label: "Normal Standing",
                          value: natureMeta.normalLabel,
                        },
                        {
                          label: "Last Transaction (IST)",
                          value: balanceDetails?.lastTransactionAt
                            ? formatISTDateTime(balanceDetails.lastTransactionAt)
                            : "No transactions posted",
                          icon: <Clock className="size-3 text-text-muted" />,
                          mono: true,
                        },
                        {
                          label: "Last Recalculated (IST)",
                          value: balanceDetails?.updatedAt
                            ? formatISTDateTime(balanceDetails.updatedAt)
                            : "—",
                          icon: <Calendar className="size-3 text-text-muted" />,
                          mono: true,
                        },
                        {
                          label: "Created By",
                          value: formatActor(account.createdBy),
                        },
                        {
                          label: "Created At (IST)",
                          value: account.createdAt
                            ? formatISTDateTime(account.createdAt)
                            : "—",
                          mono: true,
                        },
                        {
                          label: "Account ID",
                          value: account._id || accountId || "—",
                          mono: true,
                          copyable: Boolean(account._id || accountId),
                        },
                      ]}
                    />
                  </div>

                  {/* Bookkeeping Explanation Callout */}
                  <div className="rounded-xl border border-border bg-surface-alt/35 p-4 flex items-start gap-3 text-xs text-text-muted">
                    <Info className="size-4 text-primary shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-semibold text-text flex items-center gap-1.5">
                        <Layers className="size-3.5 text-primary" />
                        Double-Entry Bookkeeping Rule
                      </div>
                      <p className="leading-relaxed">
                        {natureMeta.description}. Balances synchronize automatically from posted
                        Journal Vouchers and can be re-sequenced anytime in IST using Recalculate
                        Balance.
                      </p>
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-success font-medium pt-0.5">
                        <ShieldCheck className="size-3.5" />
                        <span>Verified against Ledger & AccountBalance collections</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <UIScrollableTableCard
                  scrollContainerRef={entriesScrollRef}
                  className="flex-1 min-h-0"
                  header={
                    <>
                      <span className="font-bold text-text flex items-center gap-2">
                        <ReceiptText className="size-4 text-primary" />
                        Latest Ledger Postings ({recentEntries.length}
                        {totalTxns > recentEntries.length ? ` of ${totalTxns}` : ""})
                      </span>
                      {canOpenStatement && (
                        <UIButton
                          size="xs"
                          variant="outline"
                          onClick={handleOpenStatement}
                          startIcon={<ExternalLink className="size-3" />}
                        >
                          Full Statement
                        </UIButton>
                      )}
                    </>
                  }
                  afterTable={
                    <UIInfiniteScroll
                      onLoadMore={handleLoadMoreEntries}
                      hasMore={hasMoreEntries}
                      isLoading={isLoadingMoreEntries}
                      rootRef={entriesScrollRef}
                      endMessage={
                        recentEntries.length > 0 ? (
                          <span className="font-mono text-[11px] text-text-muted select-none">
                            Showing {recentEntries.length} of {totalTxns || recentEntries.length} entry(ies)
                          </span>
                        ) : null
                      }
                    />
                  }
                >
                  <UITableHeader
                    sticky
                    className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs text-[10.5px]"
                  >
                    <UITableRow hoverable={false}>
                      <UITableHead sticky className="min-w-[115px]">Date (IST)</UITableHead>
                      <UITableHead sticky className="min-w-[130px]">Voucher #</UITableHead>
                      <UITableHead sticky className="min-w-[200px]">Narration</UITableHead>
                      <UITableHead sticky align="right" className="min-w-[110px]">Debit</UITableHead>
                      <UITableHead sticky align="right" className="min-w-[110px]">Credit</UITableHead>
                      <UITableHead sticky align="right" className="min-w-[125px]">Balance</UITableHead>
                    </UITableRow>
                  </UITableHeader>
                  <UITableBody>
                    {isLoading ? (
                      <UITableLoading colSpan={6} rows={6} />
                    ) : recentEntries.length === 0 ? (
                      <UITableEmpty
                        colSpan={6}
                        title="No transactions posted yet"
                        description="No ledger vouchers have been posted to this account."
                      />
                    ) : (
                      recentEntries.map((row) => (
                        <UITableRow key={row._id} className="hover:bg-surface-alt/40">
                          <UITableCell className="py-2.5 px-4 whitespace-nowrap text-text-muted font-mono text-xs">
                            <div>{formatISTDate(row.voucherDate)}</div>
                            <div className="text-[10px]">
                              {formatISTTime(row.voucherDate)}
                            </div>
                          </UITableCell>
                          <UITableCell className="py-2.5 px-4 whitespace-nowrap font-mono font-semibold text-text text-xs">
                            {row.voucherNumber || "—"}
                          </UITableCell>
                          <UITableCell className="py-2.5 px-4 max-w-[260px] text-xs">
                            <span className="line-clamp-2 text-text">
                              {row.narration || "Posted voucher entry"}
                            </span>
                          </UITableCell>
                          <UITableCell
                            align="right"
                            mono
                            className="py-2.5 px-4 text-primary font-semibold whitespace-nowrap text-xs"
                          >
                            {Number(row.debit) > 0 ? formatCurrency(row.debit) : "—"}
                          </UITableCell>
                          <UITableCell
                            align="right"
                            mono
                            className="py-2.5 px-4 text-warning font-semibold whitespace-nowrap text-xs"
                          >
                            {Number(row.credit) > 0 ? formatCurrency(row.credit) : "—"}
                          </UITableCell>
                          <UITableCell
                            align="right"
                            mono
                            className="py-2.5 px-4 font-bold text-text whitespace-nowrap text-xs"
                          >
                            {formatCurrency(row.runningBalance ?? 0)}
                          </UITableCell>
                        </UITableRow>
                      ))
                    )}
                  </UITableBody>
                </UIScrollableTableCard>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer matching Employee & Salary Dialog proportions */}
      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {canOpenStatement && (
            <UIButton
              variant="outline"
              size="sm"
              onClick={handleOpenStatement}
              startIcon={<BookOpen className="size-3.5 text-primary" />}
            >
              Open Ledger Statement
            </UIButton>
          )}
          {onEditAccount && account?._id && !isSystemAccount && (
            <UIButton
              variant="outline"
              size="sm"
              onClick={() => {
                handleClose();
                onEditAccount(account);
              }}
              startIcon={<Pencil className="size-3.5" />}
            >
              Edit Account
            </UIButton>
          )}
        </div>

        <div className="flex items-center gap-2">
          <UIButton
            variant="outline"
            size="sm"
            onClick={handleRecalculate}
            isLoading={isRecalculating}
            disabled={isLoading}
            startIcon={<RefreshCw className="size-3.5 text-primary" />}
          >
            Recalculate Balance
          </UIButton>
          <UIButton
            variant="primary"
            size="sm"
            onClick={handleClose}
            disabled={isRecalculating}
          >
            Close
          </UIButton>
        </div>
      </UIModalFooter>
    </UIModal>
  );
};

export default AccountBalanceDetailsDialog;
