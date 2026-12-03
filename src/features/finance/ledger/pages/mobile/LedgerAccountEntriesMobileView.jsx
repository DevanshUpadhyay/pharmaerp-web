import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Eye, FileSpreadsheet, RefreshCw } from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency, formatDate } from "@/utils";
import { useCompanyFilter, usePermission } from "@/hooks";
import { useWorkMode, WORK_MODES } from "@/contexts/WorkModeContext";
import useBranch from "@/features/branch/hooks/useBranch";
import useAccount from "@/features/finance/chart-of-accounts/accounts/hooks/useAccount";
import useAccountBalance from "@/features/finance/account-balances/hooks/useAccountBalance";
import AccountBalanceDetailsDialog from "@/features/finance/account-balances/components/AccountBalanceDetailsDialog";
import {
  UIButton,
  UIIconButton,
  UISearchInput,
  UIDatePicker,
  UISkeleton,
  uiToast,
} from "@/components/ui";

import useLedger from "../../hooks/useLedger";
import LedgerEntryDetailsDialog from "../../components/LedgerEntryDetailsDialog";
import { normalizeAccountNature } from "../../constants/accountNatureMeta";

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

const LedgerAccountEntriesMobileView = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { nature, groupId, accountId } = useParams();
  const normalizedNature = normalizeAccountNature(nature);

  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();
  const { workMode } = useWorkMode();

  const stateAccount = location.state?.account || null;

  const {
    ledgerEntries = [],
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
  const { getAccountBalanceByAccountId } = useAccountBalance();

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [isBalanceDialogOpen, setIsBalanceDialogOpen] = useState(false);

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
          limit: 10,
          append,
          search: searchQuery || undefined,
          startDate: toStartOfDayIso(startDate),
          endDate: toEndOfDayIso(endDate),
          branchId,
          companyId: effectiveCompanyId,
          sort: "-voucherDate -createdAt",
        });
      } catch (err) {
        if (!append) {
          uiToast.error("Failed to Load Ledger", typeof err === "string" ? err : undefined);
        }
      }
    },
    [accountId, getLedger, searchQuery, startDate, endDate, branchId, effectiveCompanyId],
  );

  useEffect(() => {
    fetchLedgerPage(1, false);
  }, [fetchLedgerPage]);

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

  const accountTitle =
    (currentAccount && String(currentAccount._id) === String(accountId) && currentAccount.accountName) ||
    stateAccount?.accountName ||
    "Account Ledger";

  const isLoading = getLedgerStatus === API_STATUS.LOADING;
  const isRecalculating = recalculateLedgerStatus === API_STATUS.LOADING;
  const backTarget =
    location.state?.backTo ||
    (normalizedNature && groupId && groupId !== "all"
      ? `${ROUTES.LEDGER}/${normalizedNature}/groups/${groupId}`
      : normalizedNature
        ? `${ROUTES.LEDGER}/${normalizedNature}`
        : ROUTES.LEDGER);

  return (
    <div className="p-3 pb-6 space-y-3 bg-bg min-h-full">
      {/* Header Summary Card */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <UIIconButton
              size="sm"
              variant="outline"
              icon={<ArrowLeft />}
              aria-label="Back to Accounts"
              onClick={() => navigate(backTarget)}
            />
            <div className="min-w-0">
              <span className="text-sm font-bold text-text block truncate">{accountTitle}</span>
              <span className="text-[11px] text-text-muted block">Ledger Statement</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!companyFilter.isWorkspaceLevel && (
              <UIIconButton
                size="sm"
                variant="outline"
                icon={<FileSpreadsheet />}
                aria-label="View balance sheet"
                onClick={() => setIsBalanceDialogOpen(true)}
              />
            )}
            {canRecalculate && (
              <UIIconButton
                size="sm"
                variant="primary"
                icon={<RefreshCw />}
                isLoading={isRecalculating}
                aria-label="Recalculate balances"
                onClick={handleRecalculate}
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
          <div>
            <span className="text-[10px] text-text-muted block">Period Debit</span>
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
              {formatCurrency(ledgerSummary.totalDebit ?? 0)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-text-muted block">Period Credit</span>
            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
              {formatCurrency(ledgerSummary.totalCredit ?? 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <UISearchInput
          size="sm"
          shortcut=""
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onSearch={(val) => setSearchQuery(val.trim())}
          placeholder="Search voucher # or narration..."
        />
        <div className="grid grid-cols-2 gap-2">
          <UIDatePicker
            size="sm"
            value={startDate}
            onChange={(val) => setStartDate(val || "")}
            placeholder="From Date"
          />
          <UIDatePicker
            size="sm"
            value={endDate}
            onChange={(val) => setEndDate(val || "")}
            placeholder="To Date"
          />
        </div>
      </div>

      {/* Entries */}
      {isLoading && ledgerEntries.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <UISkeleton key={idx} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : ledgerEntries.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-6 text-center space-y-2">
          <p className="text-sm font-bold text-text">No ledger entries recorded</p>
          <p className="text-xs text-text-muted">No voucher transactions matched your criteria.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {ledgerEntries.map((entry) => (
            <div
              key={entry._id}
              onClick={() => setSelectedEntry(entry)}
              className="bg-surface border border-border rounded-xl p-3 shadow-2xs space-y-2 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-mono font-bold text-text block">
                    {entry.voucherNumber || "-"}
                  </span>
                  <span className="text-[11px] text-text-muted block">
                    {formatDate(entry.voucherDate)}
                  </span>
                </div>
                <UIIconButton
                  size="xs"
                  variant="ghost"
                  icon={<Eye />}
                  aria-label="Inspect ledger entry"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEntry(entry);
                  }}
                />
              </div>

              <p className="text-xs text-text-muted line-clamp-2">
                {entry.narration || "Posted voucher entry"}
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs font-mono">
                <span className={entry.debit > 0 ? "text-sky-600 font-semibold" : "text-text-muted"}>
                  Dr {formatCurrency(entry.debit ?? 0)}
                </span>
                <span className={entry.credit > 0 ? "text-amber-600 font-semibold" : "text-text-muted"}>
                  Cr {formatCurrency(entry.credit ?? 0)}
                </span>
                <span className="font-bold text-text">
                  Bal {formatCurrency(entry.runningBalance ?? 0)}
                </span>
              </div>
            </div>
          ))}

          {ledgerHasMore && (
            <UIButton
              fullWidth
              size="sm"
              variant="outline"
              isLoading={ledgerIsLoadingMore}
              onClick={() => fetchLedgerPage((ledgerPage || 1) + 1, true)}
            >
              Load More Entries
            </UIButton>
          )}
        </div>
      )}

      <LedgerEntryDetailsDialog
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        entry={selectedEntry}
      />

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

export default LedgerAccountEntriesMobileView;
