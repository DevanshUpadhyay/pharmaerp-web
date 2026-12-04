import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ReceiptText,
  ArrowUpRight,
  ArrowDownLeft,
  Scale,
  Search,
  RefreshCw,
  RotateCcw,
  Eye,
  FileSpreadsheet,
} from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency, formatDate } from "@/utils";
import { cn } from "@/lib/utils";
import { useCompanyFilter, usePermission } from "@/hooks";
import { useWorkMode, WORK_MODES } from "@/contexts/WorkModeContext";
import useBranch from "@/features/branch/hooks/useBranch";
import useAccount from "@/features/finance/chart-of-accounts/accounts/hooks/useAccount";
import useAccountBalance from "@/features/finance/account-balances/hooks/useAccountBalance";
import AccountBalanceDetailsDialog from "@/features/finance/account-balances/components/AccountBalanceDetailsDialog";
import { CompanyFilterSelect } from "@/components/shared";
import {
  UIButton,
  UIIconButton,
  UIInput,
  UIDatePicker,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  uiToast,
} from "@/components/ui";

import useLedger from "../../hooks/useLedger";
import PyramidStatCards from "../../components/PyramidStatCards";
import PyramidTableShell from "../../components/PyramidTableShell";
import LedgerEntryDetailsDialog from "../../components/LedgerEntryDetailsDialog";
import {
  normalizeAccountNature,
  formatStandingType,
} from "../../constants/accountNatureMeta";

const toStartOfDayIso = (dateStr) => {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

const toEndOfDayIso = (dateStr) => {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setHours(23, 59, 59, 999);
  return d.toISOString();
};

const PAGE_LIMIT = 10;

const LedgerAccountEntriesDesktopPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { nature, groupId, accountId } = useParams();
  const normalizedNature = normalizeAccountNature(nature);

  const scrollContainerRef = useRef(null);
  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();
  const { workMode } = useWorkMode();

  const stateAccount = location.state?.account || null;
  const stateGroup = location.state?.group || null;

  const {
    ledgerEntries = [],
    ledgerTotal = 0,
    ledgerPage = 1,
    ledgerHasMore = false,
    ledgerIsLoadingMore = false,
    ledgerSummary = {},
    getLedgerStatus,
    recalculateLedgerStatus,
    getLedger,
    recalculateLedger,
  } = useLedger();

  const { currentAccount, getAccountById } = useAccount();
  const { currentAccountBalance, getAccountBalanceByAccountId } = useAccountBalance();

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [isBalanceDialogOpen, setIsBalanceDialogOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const stateCompanyId = useMemo(() => {
    const c = stateAccount?.companyId;
    if (!c) return undefined;
    return typeof c === "object" ? c._id || c.id : c;
  }, [stateAccount]);

  const queryCompanyId = companyFilter.queryCompanyId;
  const isWorkspaceLevel = companyFilter.isWorkspaceLevel;
  const branchId = currentBranch?._id;
  const effectiveCompanyId = queryCompanyId || (isWorkspaceLevel ? stateCompanyId : undefined);
  const canRecalculate =
    !isWorkspaceLevel &&
    workMode === WORK_MODES.OPERATION &&
    can("ledger:view");

  const fetchAccountMeta = useCallback(() => {
    if (!accountId || isWorkspaceLevel) return;
    getAccountById(accountId).catch(() => {});
    getAccountBalanceByAccountId(accountId).catch(() => {});
  }, [accountId, isWorkspaceLevel, getAccountById, getAccountBalanceByAccountId]);

  useEffect(() => {
    fetchAccountMeta();
  }, [fetchAccountMeta]);

  const fetchLedgerPage = useCallback(
    async (pageNum = 1, append = false) => {
      if (!accountId) return;
      try {
        await getLedger({
          accountId,
          page: pageNum,
          limit: PAGE_LIMIT,
          append,
          search: searchQuery || undefined,
          startDate: toStartOfDayIso(startDate),
          endDate: toEndOfDayIso(endDate),
          branchId,
          companyId: effectiveCompanyId,
          sort: "-voucherDate -createdAt",
        });
        if (!append && scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      } catch (err) {
        if (!append) {
          uiToast.error("Failed to Load Ledger Entries", typeof err === "string" ? err : undefined);
        }
      }
    },
    [
      accountId,
      getLedger,
      searchQuery,
      startDate,
      endDate,
      branchId,
      effectiveCompanyId,
    ],
  );

  useEffect(() => {
    fetchLedgerPage(1, false);
  }, [fetchLedgerPage]);

  const handleLoadMore = useCallback(() => {
    if (!ledgerHasMore || ledgerIsLoadingMore) return;
    fetchLedgerPage((ledgerPage || 1) + 1, true);
  }, [ledgerHasMore, ledgerIsLoadingMore, ledgerPage, fetchLedgerPage]);

  const handleRecalculate = useCallback(async () => {
    if (!accountId) return;
    try {
      await recalculateLedger({ accountId });
      uiToast.success("Ledger Recalculated", "Running balances have been re-sequenced.");
      fetchLedgerPage(1, false);
      fetchAccountMeta();
    } catch (err) {
      uiToast.error("Recalculation Failed", typeof err === "string" ? err : undefined);
    }
  }, [accountId, recalculateLedger, fetchLedgerPage, fetchAccountMeta]);

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
  }, []);

  const resolvedAccount = useMemo(() => {
    if (currentAccount && String(currentAccount._id) === String(accountId)) {
      return currentAccount;
    }
    if (stateAccount && String(stateAccount._id) === String(accountId)) {
      return stateAccount;
    }
    const firstEntryAccount = ledgerEntries[0]?.accountId;
    if (firstEntryAccount && typeof firstEntryAccount === "object") {
      return firstEntryAccount;
    }
    return null;
  }, [currentAccount, stateAccount, ledgerEntries, accountId]);

  const isLoading = getLedgerStatus === API_STATUS.LOADING;
  const isRecalculating = recalculateLedgerStatus === API_STATUS.LOADING;

  const statCards = useMemo(() => {
    const matchedBalance =
      currentAccountBalance &&
      String(currentAccountBalance.accountId?._id || currentAccountBalance.accountId) === String(accountId)
        ? currentAccountBalance
        : null;

    const rawClosing =
      matchedBalance?.balance ??
      stateAccount?.balance ??
      (ledgerEntries.length > 0 ? Math.abs(ledgerEntries[0]?.runningBalance ?? 0) : 0);

    const standing = formatStandingType(
      matchedBalance?.balanceType ||
        stateAccount?.balanceType ||
        resolvedAccount?.openingBalanceType ||
        "dr",
    );

    const accTitle = resolvedAccount?.accountName || "Account Statement";
    const accCode = String(resolvedAccount?.accountCode || "");
    const closingSubtitle = accCode.startsWith("BCASH-")
      ? "Opening, Day Close & Bank Slip ledger"
      : accCode === "SYS-COUNTER-CASH"
        ? "Daily drawer clearing (settles at Day Close)"
        : accCode === "INVENTORY-STOCK"
          ? "Perpetual medicine stock at purchase cost"
          : stateGroup?.groupName || "Live standing balance";

    return [
      {
        key: "entries",
        title: accTitle,
        value: `${ledgerTotal ?? ledgerEntries.length} Txns`,
        subtitle: resolvedAccount?.accountCode
          ? `Code: ${resolvedAccount.accountCode}`
          : "Chronological voucher entries",
        icon: ReceiptText,
        color: "primary",
      },
      {
        key: "debit",
        title: "Period Debit (Dr)",
        value: formatCurrency(ledgerSummary.totalDebit ?? 0),
        subtitle: "Total debits matching filter",
        icon: ArrowDownLeft,
        color: "info",
      },
      {
        key: "credit",
        title: "Period Credit (Cr)",
        value: formatCurrency(ledgerSummary.totalCredit ?? 0),
        subtitle: "Total credits matching filter",
        icon: ArrowUpRight,
        color: "warning",
      },
      {
        key: "closing",
        title: `Closing Balance (${standing})`,
        value: formatCurrency(rawClosing),
        subtitle: closingSubtitle,
        icon: Scale,
        color: standing === "DR" ? "success" : "purple",
      },
    ];
  }, [
    currentAccountBalance,
    accountId,
    stateAccount,
    stateGroup?.groupName,
    ledgerEntries,
    ledgerTotal,
    ledgerSummary,
    resolvedAccount,
  ]);

  const backTarget =
    location.state?.backTo ||
    (normalizedNature && groupId && groupId !== "all"
      ? `${ROUTES.LEDGER}/${normalizedNature}/groups/${groupId}`
      : normalizedNature
        ? `${ROUTES.LEDGER}/${normalizedNature}`
        : ROUTES.LEDGER);

  const hasFilters = Boolean(searchInput || searchQuery || startDate || endDate);

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── 1. Compact 4-Card Statistics Grid ── */}
      <PyramidStatCards
        cards={statCards}
        isLoading={isLoading && ledgerEntries.length === 0}
      />

      {/* ── 2. Streamlined Single-Row Filter Toolbar ── */}
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <UIButton
          type="button"
          variant="outline"
          size="md"
          onClick={() => navigate(backTarget)}
          className="h-10 px-2.5 text-text-muted hover:text-text shrink-0"
          title={
            location.state?.backTo === ROUTES.LEDGER_ACCOUNTS
              ? "Back to All Accounts"
              : "Back to Group Accounts"
          }
        >
          <ArrowLeft className="size-4" />
        </UIButton>

        <div className="flex-1 min-w-[220px] sm:min-w-[260px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search voucher # or narration..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => {
              setSearchInput("");
              setSearchQuery("");
            }}
            className="w-full"
          />
        </div>

        <CompanyFilterSelect
          value={companyFilter.selectedCompanyId || "all"}
          onChange={companyFilter.setSelectedCompanyId}
          size="md"
          className="w-[170px] sm:w-[195px]"
        />

        <div className="w-[140px]">
          <UIDatePicker
            size="md"
            value={startDate}
            onChange={(val) => setStartDate(val || "")}
            placeholder="From Date"
            isClearable
          />
        </div>

        <div className="w-[140px]">
          <UIDatePicker
            size="md"
            value={endDate}
            onChange={(val) => setEndDate(val || "")}
            placeholder="To Date"
            isClearable
          />
        </div>

        {hasFilters && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={handleResetFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-2.5 text-xs text-text-muted hover:text-text"
            title="Reset all filters"
          >
            Reset
          </UIButton>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            disabled={isLoading}
            onClick={() => fetchLedgerPage(1, false)}
            className="h-10 w-10 p-0 text-text-muted hover:text-text cursor-pointer"
            title="Refresh ledger entries"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary",
              )}
            />
          </UIButton>

          {!isWorkspaceLevel && (
            <UIButton
              type="button"
              variant="secondary"
              size="md"
              startIcon={<FileSpreadsheet className="size-4" />}
              onClick={() => setIsBalanceDialogOpen(true)}
              className="h-10 px-3 text-xs font-semibold shrink-0"
            >
              Balance Sheet
            </UIButton>
          )}

          {canRecalculate && (
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<RefreshCw className="size-4" />}
              onClick={handleRecalculate}
              isLoading={isRecalculating}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs shrink-0"
            >
              Recalculate
            </UIButton>
          )}
        </div>
      </div>

      {/* ── 3. Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <PyramidTableShell
        scrollContainerRef={scrollContainerRef}
        onLoadMore={handleLoadMore}
        hasMore={ledgerHasMore}
        isLoading={isLoading && ledgerEntries.length === 0}
        isLoadingMore={ledgerIsLoadingMore}
        total={ledgerTotal}
        loadedCount={ledgerEntries.length}
        entityLabel="ledger entries"
      >
        <UITableHeader
          sticky
          className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
        >
          <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt h-10">
            <UITableHead sticky className="min-w-[130px]">
              Voucher Date
            </UITableHead>
            <UITableHead sticky className="min-w-[160px]">
              Voucher #
            </UITableHead>
            <UITableHead sticky className="min-w-[260px]">
              Narration / Particulars
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[135px]">
              Debit (₹)
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[135px]">
              Credit (₹)
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[160px]">
              Running Balance
            </UITableHead>
            <UITableHead sticky align="right" className="w-[80px]">
              Details
            </UITableHead>
          </UITableRow>
        </UITableHeader>

        <UITableBody>
          {isLoading && ledgerEntries.length === 0 ? (
            <UITableLoading colSpan={7} rows={8} />
          ) : ledgerEntries.length === 0 ? (
            <UITableEmpty
              colSpan={7}
              title="No ledger entries recorded"
              description={
                hasFilters
                  ? "No transactions matched your date or search filter."
                  : "This account currently has zero posted ledger activity."
              }
              action={
                hasFilters ? (
                  <UIButton size="sm" variant="outline" onClick={handleResetFilters}>
                    Clear Filters
                  </UIButton>
                ) : (
                  <UIButton
                    size="sm"
                    variant="outline"
                    startIcon={<ArrowLeft className="size-4" />}
                    onClick={() => navigate(backTarget)}
                  >
                    Back to Accounts
                  </UIButton>
                )
              }
            />
          ) : (
            ledgerEntries.map((entry) => {
              const runningBal = Number(entry.runningBalance ?? 0);
              const debit = Number(entry.debit ?? 0);
              const credit = Number(entry.credit ?? 0);

              return (
                <UITableRow
                  key={entry._id}
                  onClick={() => setSelectedEntry(entry)}
                  className="group cursor-pointer transition-colors hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                >
                  <UITableCell className="py-2.5 px-3.5 text-xs font-medium text-text-muted whitespace-nowrap">
                    {formatDate(entry.voucherDate)}
                  </UITableCell>

                  <UITableCell mono className="py-2.5 px-3.5 text-xs font-bold text-text">
                    {entry.voucherNumber || "—"}
                  </UITableCell>

                  <UITableCell className="py-2.5 px-3.5 max-w-md">
                    <span className="text-xs sm:text-sm text-text line-clamp-1">
                      {entry.narration || "Posted voucher entry"}
                    </span>
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs">
                    {debit > 0 ? (
                      <span className="font-semibold text-sky-600 dark:text-sky-400">
                        {formatCurrency(debit)}
                      </span>
                    ) : (
                      <span className="text-text-muted/60">—</span>
                    )}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs">
                    {credit > 0 ? (
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {formatCurrency(credit)}
                      </span>
                    ) : (
                      <span className="text-text-muted/60">—</span>
                    )}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs sm:text-sm">
                    <span
                      className={cn(
                        "font-bold",
                        runningBal < 0 ? "text-rose-600 dark:text-rose-400" : "text-text",
                      )}
                    >
                      {formatCurrency(runningBal)}
                    </span>
                  </UITableCell>

                  <UITableCell align="right" className="py-2.5 px-3.5" onClick={(e) => e.stopPropagation()}>
                    <UIIconButton
                      size="xs"
                      variant="ghost"
                      icon={<Eye />}
                      tooltip="View Entry Breakdown"
                      onClick={() => setSelectedEntry(entry)}
                    />
                  </UITableCell>
                </UITableRow>
              );
            })
          )}
        </UITableBody>
      </PyramidTableShell>

      {/* Ledger Entry Detail Modal */}
      <LedgerEntryDetailsDialog
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        entry={selectedEntry}
      />

      {/* Account Balance Breakdown & Recalculation Modal */}
      <AccountBalanceDetailsDialog
        isOpen={isBalanceDialogOpen}
        onClose={() => setIsBalanceDialogOpen(false)}
        accountId={accountId}
        onRecalculateSuccess={() => {
          fetchLedgerPage(1, false);
          fetchAccountMeta();
        }}
      />
    </div>
  );
};

export default LedgerAccountEntriesDesktopPage;
